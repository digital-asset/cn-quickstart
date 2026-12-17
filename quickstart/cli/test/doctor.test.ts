// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { chmod, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { runDoctor } from '../src/commands/doctor.ts';
import type { CommandContext } from '../src/lib/context.ts';
import { dpmExecutable } from '../src/lib/dpm.ts';
import { type Runner, realRunner } from '../src/lib/exec.ts';
import { scriptedIo } from './io.ts';
import { projectCleaner, tempProject } from './project-fixture.ts';
import { fakeRunner } from './runner.ts';

const cleaner = projectCleaner();

/** `dpm version -o json` listing one active, installed SDK. */
function installedJson(version: string): { stdout: string } {
  return { stdout: `[{"version":"${version}","installed":true,"active":true}]\n` };
}

afterEach(() => cleaner.cleanup());

/** Pin Node.js and pnpm in the workspace root above the checkout. */
async function writePins(dir: string): Promise<void> {
  /** Parent of the checkout. `findWorkspaceRoot` stops here once the workspace file exists. */
  const root = join(dir, '..');
  await writeFile(join(root, 'pnpm-workspace.yaml'), 'packages:\n  - quickstart/cli\n');
  await writeFile(join(root, '.nvmrc'), '24\n');
  await writeFile(join(root, 'package.json'), '{ "packageManager": "pnpm@12.25.1+sha512.abc" }\n');
}

/**
 * Context whose captures come from `script`.
 * The checkout is a real temp directory so `.env` can be read.
 */
async function ctx(script: Parameters<typeof fakeRunner>[0]): Promise<{
  context: CommandContext;
  noted(): string;
}> {
  const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
  await writePins(dir);
  const io = scriptedIo([]);
  const { runner } = fakeRunner(script);
  return {
    noted: io.noted,
    context: {
      io: io.io,
      env: {},
      cwd: dir,
      cliDir: dir,
      project: dir,
      runner,
    },
  };
}

describe('runDoctor', () => {
  test('passes when Docker, Compose, Node.js, pnpm, dpm, and the JDK are in range', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\nbuild: abc\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    expect(await runDoctor(context)).toBe(0);
    expect(noted()).toContain('✓ Docker');
    expect(noted()).toContain('✓ Compose');
    expect(noted()).toContain('0.10.2');
    expect(noted()).toContain('✓ Daml SDK');
    expect(noted()).toContain('3.7.1');
    expect(noted()).toContain('✓ dpm CLI');
    expect(noted()).toContain('1.0.21');
    expect(noted()).not.toContain('pinned');
    expect(noted()).toContain('✓ JDK');
    expect(noted()).toContain(
      `✓ LocalNet      ${join(context.project ?? '', '.cache', 'splice-0.10.2', 'localnet')}`,
    );
  });

  test('passes a LocalNet cache that Make has not fetched yet', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\nbuild: abc\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    await rm(join(context.project ?? '', '.cache'), { recursive: true });
    expect(await runDoctor(context)).toBe(0);
    expect(noted()).toContain('✓ LocalNet      not fetched yet. make start fetches it');
  });

  test('fails an explicit LOCALNET_DIR that has no compose.yaml', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\nbuild: abc\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    context.env = { LOCALNET_DIR: '/offline/localnet' };
    expect(await runDoctor(context)).toBe(1);
    expect(noted()).toContain('✗ LocalNet      /offline/localnet has no compose.yaml');
    expect(noted()).toContain('✓ JDK');
  });

  test('passes an explicit LOCALNET_DIR that contains compose.yaml', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\nbuild: abc\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    /** Directory the shell points at. It is inside the temp checkout so cleanup removes it. */
    const offline = join(context.project ?? '', 'offline');
    await mkdir(offline, { recursive: true });
    await writeFile(join(offline, 'compose.yaml'), 'name: localnet\n');
    context.env = { LOCALNET_DIR: offline };
    expect(await runDoctor(context)).toBe(0);
    expect(noted()).toContain(`✓ LocalNet      ${offline}`);
  });

  test('probes DPM_PATH when it is set', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    const io = scriptedIo([]);
    const fake = fakeRunner([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    expect(dpmExecutable({ DPM_PATH: '/opt/dpm' })).toBe('/opt/dpm');
    expect(
      await runDoctor({
        io: io.io,
        env: { DPM_PATH: '/opt/dpm' },
        cwd: dir,
        cliDir: dir,
        project: dir,
        runner: fake.runner,
      }),
    ).toBe(0);
    const dpmCalls = fake.calls.filter((call) => call.cmd[0] === '/opt/dpm');
    expect(dpmCalls.map((call) => call.cmd)).toEqual([
      ['/opt/dpm', 'version', '-o', 'json'],
      ['/opt/dpm', '--version'],
    ]);
    expect(dpmCalls[0]?.cwd).toBe(join(dir, 'daml', 'licensing'));
    expect(io.noted()).toContain('✓ Daml SDK');
    expect(io.noted()).toContain('3.7.1');
  });

  test('fails when the Docker CLI is missing, and reports pnpm as not on PATH', async () => {
    const { context, noted } = await ctx([
      { code: 127 },
      { code: 127 },
      { code: 127 },
      { code: 127 },
      { code: 127 },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    expect(await runDoctor(context)).toBe(1);
    expect(noted()).toContain('CLI not found');
    expect(noted()).toContain('! pnpm          not found on PATH');
  });

  test('fails when the daemon is stopped', async () => {
    const { context, noted } = await ctx([
      { code: 1 },
      { code: 127 },
      { code: 127 },
      { code: 127 },
      { code: 127 },
    ]);
    expect(await runDoctor(context)).toBe(1);
    expect(noted()).toContain('docker info failed (exit 1)');
  });

  test("shows Docker's own error when the daemon does not answer", async () => {
    const stderr = [
      'WARNING: Error loading config file: open /home/me/.docker/config.json: permission denied',
      'Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?',
    ].join('\n');
    const { context, noted } = await ctx([{ code: 1, stderr }]);
    expect(await runDoctor(context)).toBe(1);
    expect(noted()).toContain(stderr);
  });

  test('reports why an installed JDK failed, and skips LocalNet without a Splice version', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
      { code: 1, stderr: 'Error: could not find libjvm.so\n' },
    ]);
    await writeFile(join(context.project ?? '', '.env'), 'DOCKER_NETWORK=quickstart\n');
    expect(await runDoctor(context)).toBe(1);
    expect(noted()).toContain('! JDK           could not find libjvm.so');
    expect(noted()).toContain('✗ Splice');
    expect(noted()).not.toContain('LocalNet');
  });

  test('warns for JDK 27 and off-pin Node.js and pnpm, and still succeeds', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v22.12.0\n' },
      { stdout: '11.0.0\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "27.0.1"\n' },
    ]);
    expect(await runDoctor(context)).toBe(0);
    expect(noted()).toContain('outside 21–22');
    expect(noted()).toContain('v22.12.0 (pinned 24 in .nvmrc)');
    expect(noted()).toContain('11.0.0 (pinned 12.25.1 in package.json)');
  });

  test('warns when the active SDK is not installed and still succeeds', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      { stdout: '[{"version":"3.7.1","active":true}]\n' },
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    expect(await runDoctor(context)).toBe(0);
    expect(noted()).toContain('! Daml SDK');
    expect(noted()).toContain('3.7.1 is not installed. Run dpm install 3.7.1');
    expect(noted()).not.toContain('not found on PATH');
    expect(noted()).toContain('✓ JDK');
  });

  test('reports a pnpm error instead of a missing binary', async () => {
    /** What pnpm prints when an older Corepack installed it with the wrong entry point. */
    const crash = [
      'node:internal/modules/cjs/loader:1408',
      '  throw err;',
      '  ^',
      '',
      "Error: Cannot find module '/home/dev/.cache/node/corepack/v1/pnpm/12.25.1/bin/pnpm.cjs'",
      '    at Module._resolveFilename (node:internal/modules/cjs/loader:1405:15)',
      '',
      'Node.js v24.11.1',
    ].join('\n');
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { code: 1, stderr: crash },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    expect(await runDoctor(context)).toBe(0);
    expect(noted()).toContain(
      "! pnpm          Cannot find module '/home/dev/.cache/node/corepack/v1/pnpm/12.25.1/bin/pnpm.cjs'\n",
    );
  });

  test('warns when the SDK listing cannot be started and still prints the other checks', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    await writePins(dir);
    const io = scriptedIo([]);
    const fake = fakeRunner([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    /** Listing spawn. A non-ENOENT startup error is what `capture` rethrows. */
    const runner: Runner = {
      ...fake.runner,
      capture(cmd, opts) {
        if (cmd.includes('-o')) {
          return Promise.reject(Object.assign(new Error('spawn EACCES'), { code: 'EACCES' }));
        }
        return fake.runner.capture(cmd, opts);
      },
    };
    expect(
      await runDoctor({
        io: io.io,
        env: {},
        cwd: dir,
        cliDir: dir,
        project: dir,
        runner,
      }),
    ).toBe(0);
    expect(io.noted()).toContain('! Daml SDK      could not run dpm (EACCES)');
    expect(io.noted()).toContain('✓ Docker');
    expect(io.noted()).toContain('✓ JDK');
    expect(io.noted()).toContain('✓ dpm CLI');
  });

  test('fails a Docker probe that times out and still prints the other checks', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    await writePins(dir);
    const io = scriptedIo([]);
    const fake = fakeRunner([
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    const runner: Runner = {
      ...fake.runner,
      capture(cmd, opts) {
        if (cmd[0] === 'docker') {
          const error = new Error('docker timed out after 10s');
          return Promise.reject(Object.assign(error, { code: 'ETIMEDOUT' }));
        }
        return fake.runner.capture(cmd, opts);
      },
    };
    const context = {
      io: io.io,
      env: {},
      cwd: dir,
      cliDir: dir,
      project: dir,
      runner,
    };
    expect(await runDoctor(context)).toBe(1);
    expect(io.noted()).toContain('✗ Docker        docker timed out after 10s');
    expect(io.noted()).toContain('✓ JDK');
  });

  test('warns when the SDK listing fails or has no active SDK', async () => {
    /** Failed command, malformed JSON, and a list with no active row. */
    const listings = [
      { code: 1, stderr: 'Error: boom\n' },
      { stdout: 'not-json\n' },
      { stdout: '[{"version":"9.9.9","installed":true}]\n' },
    ];
    for (const listing of listings) {
      const { context, noted } = await ctx([
        { code: 0 },
        { stdout: '29.8.2\n' },
        { stdout: '5.5.0\n' },
        { stdout: 'v24.23.0\n' },
        { stdout: '12.25.1\n' },
        listing,
        { stdout: 'version: 1.0.21\n' },
        { stderr: 'openjdk version "21.0.2"\n' },
      ]);
      expect(await runDoctor(context)).toBe(0);
      expect(noted()).toContain('! Daml SDK');
      expect(noted()).toMatch(/! Daml SDK {6}could not list SDKs \(exit [01]\)/);
      expect(noted()).not.toContain('not found on PATH');
      expect(noted()).toContain('✓ JDK');
    }
  });

  test('warns when DPM_PATH is not executable and still prints the other checks', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    await writePins(dir);
    /** File `DPM_PATH` names. Mode 644 makes the spawn fail with EACCES. */
    const dpmPath = join(dir, 'dpm');
    await writeFile(dpmPath, '');
    await chmod(dpmPath, 0o644);
    const io = scriptedIo([]);
    const fake = fakeRunner([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    /** Live spawn for dpm only, so the test sees the real EACCES. */
    const real = realRunner();
    const runner: Runner = {
      ...fake.runner,
      capture(cmd, opts) {
        if (cmd[0] === dpmPath) return real.capture(cmd, opts);
        return fake.runner.capture(cmd, opts);
      },
    };
    expect(
      await runDoctor({
        io: io.io,
        env: { DPM_PATH: dpmPath },
        cwd: dir,
        cliDir: dir,
        project: dir,
        runner,
      }),
    ).toBe(0);
    expect(io.noted()).toContain('! Daml SDK');
    expect(io.noted()).toContain('! dpm CLI');
    expect(io.noted()).toContain(`could not run ${dpmPath} (EACCES)`);
    expect(io.noted()).not.toContain('not found on PATH');
    expect(io.noted()).toContain('✓ Docker');
    expect(io.noted()).toContain('✓ JDK');
  });

  test('records a Docker spawn error and still prints the other checks', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    await writePins(dir);
    const io = scriptedIo([]);
    const fake = fakeRunner([
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    const runner: Runner = {
      ...fake.runner,
      capture(cmd, opts) {
        if (cmd[0] === 'docker' && cmd[1] === 'info') {
          return Promise.reject(Object.assign(new Error('spawn EACCES'), { code: 'EACCES' }));
        }
        return fake.runner.capture(cmd, opts);
      },
    };
    expect(
      await runDoctor({
        io: io.io,
        env: {},
        cwd: dir,
        cliDir: dir,
        project: dir,
        runner,
      }),
    ).toBe(1);
    expect(io.noted()).toContain('✗ Docker');
    expect(io.noted()).toContain('could not run docker (EACCES)');
    expect(io.noted()).toContain('✓ Node.js');
    expect(io.noted()).toContain('✓ JDK');
  });

  test('warns when Node.js or the JDK cannot be started and still prints the other checks', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    await writePins(dir);
    const io = scriptedIo([]);
    const fake = fakeRunner([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: '12.25.1\n' },
      installedJson('3.7.1'),
      { stdout: 'version: 1.0.21\n' },
    ]);
    const runner: Runner = {
      ...fake.runner,
      capture(cmd, opts) {
        if (cmd[0] === 'node' || cmd[0] === 'java') {
          return Promise.reject(Object.assign(new Error('spawn EACCES'), { code: 'EACCES' }));
        }
        return fake.runner.capture(cmd, opts);
      },
    };
    expect(
      await runDoctor({
        io: io.io,
        env: {},
        cwd: dir,
        cliDir: dir,
        project: dir,
        runner,
      }),
    ).toBe(0);
    expect(io.noted()).toContain('! Node.js');
    expect(io.noted()).toContain('could not run node (EACCES)');
    expect(io.noted()).toContain('! JDK');
    expect(io.noted()).toContain('could not run java (EACCES)');
    expect(io.noted()).toContain('✓ Docker');
    expect(io.noted()).toContain('✓ pnpm');
  });

  test('warns when starting dpm throws without a code and still prints the other checks', async () => {
    const { context, noted } = await ctx([
      { code: 0 },
      { stdout: '29.8.2\n' },
      { stdout: '5.5.0\n' },
      { stdout: 'v24.23.0\n' },
      { stdout: '12.25.1\n' },
      { stderr: 'openjdk version "21.0.2"\n' },
    ]);
    /** Spawn that rejects before a status exists. Both dpm probes hit it. */
    const runner: Runner = {
      ...context.runner,
      capture(cmd, opts) {
        if (cmd[0] === 'dpm') return Promise.reject(new Error('spawn failed'));
        return context.runner.capture(cmd, opts);
      },
    };
    expect(await runDoctor({ ...context, runner })).toBe(0);
    expect(noted()).toContain('could not run dpm');
    expect(noted()).not.toContain('not found on PATH');
    expect(noted()).toContain('! Daml SDK');
    expect(noted()).toContain('! dpm CLI');
    expect(noted()).toContain('✓ JDK');
  });
});
