// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { realRunner } from '../src/lib/exec.ts';

const dirs: string[] = [];

afterEach(async () => {
  for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true });
});

async function tempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'qs-exec-'));
  dirs.push(dir);
  return dir;
}

describe('realRunner capture', () => {
  test('returns the status and both streams of a failing child', async () => {
    const dir = await tempDir();
    expect(
      await realRunner().capture(['sh', '-c', 'echo out; echo err >&2; exit 3'], { cwd: dir }),
    ).toEqual({ code: 3, stdout: 'out\n', stderr: 'err\n' });
  });

  test('closes stdin, so a child that reads it does not wait', async () => {
    const dir = await tempDir();
    expect(await realRunner().capture(['cat'], { cwd: dir, timeoutMs: 2_000 })).toEqual({
      code: 0,
      stdout: '',
      stderr: '',
    });
  });

  test('rejects with ETIMEDOUT when the child exceeds timeoutMs', async () => {
    const dir = await tempDir();
    await expect(
      realRunner().capture(['sleep', '5'], { cwd: dir, timeoutMs: 200 }),
    ).rejects.toMatchObject({ code: 'ETIMEDOUT', message: 'sleep timed out after 0s' });
  });

  test('times out a child that ignores SIGTERM', async () => {
    const dir = await tempDir();
    const started = Date.now();
    await expect(
      realRunner().capture(['sh', '-c', "trap '' TERM; sleep 5"], { cwd: dir, timeoutMs: 200 }),
    ).rejects.toMatchObject({ code: 'ETIMEDOUT' });
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test('maps a missing executable to status 127', async () => {
    const dir = await tempDir();
    expect((await realRunner().capture(['qs-missing-binary-xyz'], { cwd: dir })).code).toBe(127);
  });

  test('rejects when the child cannot start', async () => {
    const dir = await tempDir();
    /** Not executable, so the spawn fails with EACCES, an error other than a missing tool. */
    const tool = join(dir, 'tool');
    await writeFile(tool, '#!/bin/sh\n', { mode: 0o644 });
    await expect(realRunner().capture([tool], { cwd: dir })).rejects.toMatchObject({
      code: 'EACCES',
    });
  });
});
