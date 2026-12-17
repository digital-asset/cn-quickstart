// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, test } from 'vitest';
import { runCli } from '../src/cli.ts';
import { scriptedIo } from './io.ts';
import { projectCleaner, tempProject } from './project-fixture.ts';

const cleaner = projectCleaner();

afterEach(() => cleaner.cleanup());

describe('runCli', () => {
  test('no command prints help and exits 0', async () => {
    const io = scriptedIo([]);
    expect(await runCli([], io.io)).toBe(0);
    // Commander writes this help with { error: true }, so it follows usage text to stderr.
    expect(io.noted()).toContain('setup');
    expect(io.noted()).toContain('doctor');
    expect(io.noted()).toContain('Configure auth, party hint, and test mode');
    expect(io.output()).toBe('');
  });

  test('--help lists setup', async () => {
    const io = scriptedIo([]);
    expect(await runCli(['--help'], io.io)).toBe(0);
    expect(io.output()).toContain('setup');
    expect(io.output()).toContain('doctor');
    expect(io.output()).toContain('Configure auth, party hint, and test mode');
  });

  test('--version prints the package version', async () => {
    const io = scriptedIo([]);
    expect(await runCli(['--version'], io.io)).toBe(0);
    expect(io.output()).toBe('0.1.0\n');
  });

  test('an unknown command exits 2', async () => {
    const io = scriptedIo([]);
    expect(await runCli(['nope'], io.io)).toBe(2);
    expect(io.noted()).toContain("unknown command 'nope'");
    expect(io.output()).toContain('setup');
  });

  test('a setup flag without the setup command exits 2', async () => {
    const io = scriptedIo([]);
    expect(await runCli(['--auth-mode', 'oauth2'], io.io)).toBe(2);
    expect(io.noted()).toContain("unknown option '--auth-mode'");
    expect(io.output()).toBe('');
  });

  test('a bad party hint exits 2 and writes nothing', async () => {
    const dir = await tempProject(cleaner.dirs);
    const io = scriptedIo([]);
    expect(
      await runCli(['setup', '--party-hint', 'bad', '--project', dir], io.io, { cwd: dir }),
    ).toBe(2);
    expect(io.noted()).toContain('organisation-function-number');
    await expect(readFile(join(dir, '.env.local'), 'utf8')).rejects.toThrow();
  });

  test('a bad test mode exits 2', async () => {
    const io = scriptedIo([]);
    expect(await runCli(['setup', '--test-mode', 'maybe'], io.io)).toBe(2);
  });

  test('an unknown flag exits 2', async () => {
    const io = scriptedIo([]);
    expect(await runCli(['setup', '--nope'], io.io)).toBe(2);
  });

  test('setup --help does not write .env.local', async () => {
    const dir = await tempProject(cleaner.dirs);
    const io = scriptedIo([]);
    expect(await runCli(['setup', '--help', '--project', dir], io.io)).toBe(0);
    expect(io.output()).toContain('--auth-mode');
    await expect(readFile(join(dir, '.env.local'), 'utf8')).rejects.toThrow();
  });

  test('piped answers are all read', async () => {
    const dir = await tempProject(cleaner.dirs);
    const { stdout, stderr, status } = spawnSync(
      process.execPath,
      [fileURLToPath(new URL('../src/main.ts', import.meta.url)), 'setup', '--project', dir],
      {
        env: { ...process.env, USER: '', USERNAME: '' },
        input: 'n\nApp-User-1\nn\n',
        encoding: 'utf8',
        // spawnSync blocks the worker, so Vitest's own test timeout cannot stop a hung qs.
        timeout: 5_000,
      },
    );
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(stdout).toContain('Wrote .env.local');
    expect(await readFile(join(dir, '.env.local'), 'utf8')).toBe(
      'AUTH_MODE=shared-secret\nPARTY_HINT=App-User-1\nTEST_MODE=off',
    );
  });

  test('piped answers end qs while the pipe stays open', async () => {
    const dir = await tempProject(cleaner.dirs);
    /** qs on a stdin pipe that stays open. The abort signal stops a qs that waits for the pipe to close. */
    const qs = spawn(
      process.execPath,
      [fileURLToPath(new URL('../src/main.ts', import.meta.url)), 'setup', '--project', dir],
      {
        env: { ...process.env, USER: '', USERNAME: '' },
        stdio: ['pipe', 'ignore', 'ignore'],
        signal: AbortSignal.timeout(4_000),
      },
    );
    qs.stdin.write('n\nApp-User-1\nn\n');
    /** Exit code. `once` rejects with an AbortError when qs is still running at the timeout. */
    const [status] = await once(qs, 'exit');
    qs.stdin.destroy();
    expect(status).toBe(0);
  });

  test('shared flags before the command name reach setup', async () => {
    const dir = await tempProject(cleaner.dirs);
    const io = scriptedIo([]);
    const code = await runCli(['--project', dir, 'setup', '--yes', '--dry-run'], io.io, {
      cwd: dir,
      env: { USER: 'erin' },
    });
    expect(code).toBe(0);
    expect(io.output()).toContain('AUTH_MODE=oauth2\nPARTY_HINT=quickstart-erin-1\nTEST_MODE=off');
    expect(io.output()).toContain('Dry run. .env.local was not written.');
    await expect(readFile(join(dir, '.env.local'), 'utf8')).rejects.toThrow();
  });

  test('setup --yes writes .env.local from --project', async () => {
    const dir = await tempProject(cleaner.dirs);
    const io = scriptedIo([]);
    const code = await runCli(['setup', '--yes', '--project', dir], io.io, {
      cwd: dir,
      env: { USER: 'dana' },
    });
    expect(code).toBe(0);
    expect(await readFile(join(dir, '.env.local'), 'utf8')).toBe(
      'AUTH_MODE=oauth2\nPARTY_HINT=quickstart-dana-1\nTEST_MODE=off',
    );
  });
});
