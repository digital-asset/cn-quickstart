// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { type ExecFileException, execFile } from 'node:child_process';
import { constants } from 'node:os';
import { promisify } from 'node:util';
import { isMissing } from './fs.ts';

/** How long a doctor probe may run before it is reported as timed out. */
export const PROBE_TIMEOUT_MS = 10_000;

/** Where a child process runs, and the environment it inherits. */
export type SpawnOptions = {
  cwd: string;
  /** Environment for the child. Undefined values are dropped by the caller. */
  env?: Record<string, string>;
  /** Kill the child after this many milliseconds and reject with `ETIMEDOUT`. */
  timeoutMs?: number;
};

/** Text captured from a child that was not attached to the terminal. */
export type Captured = {
  /** Exit status. 127 means the executable could not be found. */
  code: number;
  stdout: string;
  /** Decoded standard error. `java -version` writes its version here. */
  stderr: string;
};

/** Runs host commands. Tests replace it. */
export type Runner = {
  /** Run `cmd` and collect both streams. Does not attach them to the terminal. */
  capture(cmd: string[], opts: SpawnOptions): Promise<Captured>;
};

const execFileText = promisify(execFile);

/**
 * Run `cmd` and collect both streams. Stdin is closed, so a child that reads it sees end of input.
 * ENOENT becomes status 127. A child killed by a signal gives 128 plus the signal number, as in a shell.
 * Past `timeoutMs` the child gets SIGKILL and this rejects with code `ETIMEDOUT`.
 * Any other spawn error, such as EACCES, is rethrown.
 */
async function captureText(cmd: string[], opts: SpawnOptions): Promise<Captured> {
  const [file = '', ...args] = cmd;
  const pending = execFileText(file, args, {
    cwd: opts.cwd,
    env: opts.env,
    encoding: 'utf8',
    maxBuffer: Number.POSITIVE_INFINITY,
    timeout: opts.timeoutMs ?? 0,
    /** SIGKILL, so a child that ignores or handles SIGTERM cannot outlive the timeout or exit 0. */
    killSignal: 'SIGKILL',
  });
  pending.child.stdin?.end();
  try {
    return { code: 0, ...(await pending) };
  } catch (error) {
    const failed = error as ExecFileException & { stdout?: string; stderr?: string };
    const output = { stdout: failed.stdout ?? '', stderr: failed.stderr ?? '' };
    if (failed.killed === true && opts.timeoutMs !== undefined) {
      const seconds = Math.round(opts.timeoutMs / 1000);
      throw Object.assign(new Error(`${file} timed out after ${seconds}s`), { code: 'ETIMEDOUT' });
    }
    if (typeof failed.code === 'number') return { code: failed.code, ...output };
    if (failed.signal) return { code: 128 + constants.signals[failed.signal], ...output };
    if (isMissing(error)) return { code: 127, stdout: '', stderr: '' };
    throw error;
  }
}

/** Runner that executes commands and collects both streams. */
export function realRunner(): Runner {
  return { capture: captureText };
}
