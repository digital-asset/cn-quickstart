// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { Runner } from '../src/lib/exec.ts';

/** One recorded spawn, in the order the command issued it. */
export type Call = {
  /** Executable and arguments. */
  cmd: string[];
  /** Working directory the command requested. */
  cwd: string;
  /** Environment the command requested, when the caller passed one. */
  env?: Record<string, string>;
};

/** A scripted `capture` result. Omitted fields are an empty string or status 0. */
type Scripted = {
  code?: number;
  stdout?: string;
  stderr?: string;
};

/**
 * A runner that records every call and never spawns.
 * `capture` replies come from `script` in order. Further captures succeed with empty output.
 * `timeoutMs` is ignored, so a fake probe does not hang the test.
 */
export function fakeRunner(script: readonly Scripted[] = []): {
  runner: Runner;
  /** Every `capture`, in call order. */
  calls: Call[];
} {
  const calls: Call[] = [];
  let captureAt = 0;
  return {
    calls,
    runner: {
      capture(cmd, opts) {
        calls.push({ cmd, cwd: opts.cwd, ...(opts.env !== undefined ? { env: opts.env } : {}) });
        const next = script[captureAt] ?? {};
        captureAt += 1;
        return Promise.resolve({
          code: next.code ?? 0,
          stdout: next.stdout ?? '',
          stderr: next.stderr ?? '',
        });
      },
    },
  };
}
