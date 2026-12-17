// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Command } from 'commander';
import type { CommandContext } from '../lib/context.ts';
import {
  compareVersions,
  dockerStatus,
  dockerVersions,
  MIN_COMPOSE,
  MIN_DOCKER,
  plainVersion,
} from '../lib/docker.ts';
import { dpmExecutable } from '../lib/dpm.ts';
import { type Captured, PROBE_TIMEOUT_MS } from '../lib/exec.ts';
import { isMissing } from '../lib/fs.ts';
import { findWorkspaceRoot, resolveProjectRoot } from '../lib/paths.ts';
import { readProject, type Settings } from '../lib/project.ts';
import type { CommandDeps } from '../lib/register.ts';
import { step } from '../lib/step.ts';
import { paint } from '../lib/style.ts';

/** One doctor line: a required failure, a warning, or a pass. */
type Check = {
  /** `bad` fails the command. `warn` does not. */
  kind: 'ok' | 'warn' | 'bad';
  /** Short name, padded so the details line up. */
  name: string;
  /** What was found, or what to do next. */
  detail: string;
};

/**
 * Print one aligned check. The mark and the name are coloured. The detail stays plain.
 */
function report(ctx: CommandContext, check: Check) {
  const label = check.name.padEnd(14);
  const painted =
    check.kind === 'ok'
      ? paint('green', `✓ ${label}`)
      : check.kind === 'warn'
        ? paint('yellow', `! ${label}`)
        : paint('red', `✗ ${label}`);
  ctx.io.note(`${painted}${check.detail}\n`);
}

/**
 * Major Java version from `java -version` output, which is written to stderr.
 * Returns null when the text has no `version "N"` field.
 */
export function javaMajor(text: string): number | null {
  const match = /version "(\d+)/.exec(text);
  if (!match?.[1]) return null;
  return Number.parseInt(match[1], 10);
}

/** A tool version pinned in the workspace root, and the file that pins it. */
type Pin = { version: string; file: string };

/**
 * Nearest directory that contains `pnpm-workspace.yaml`.
 * The search starts at the quickstart directory, then at the CLI directory.
 * Null when neither walk finds a workspace, which skips the Node and pnpm pins.
 */
function workspaceRoot(projectDir: string, cliDir: string): string | null {
  return findWorkspaceRoot(projectDir) ?? findWorkspaceRoot(cliDir);
}

/**
 * Read `file` from the workspace root.
 * Returns null when the workspace or the file is absent.
 */
function readRootFile(root: string | null, file: string): string | null {
  if (root === null) return null;
  try {
    return readFileSync(join(root, file), 'utf8');
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

/** Node.js version from `.nvmrc`. Null when the file is absent. */
function pinnedNode(root: string | null): Pin | null {
  const version = readRootFile(root, '.nvmrc')?.trim();
  return version ? { version, file: '.nvmrc' } : null;
}

/**
 * pnpm version from `packageManager` in `package.json`, without a `+sha` suffix.
 * Null when the file is absent or pins another package manager.
 */
function pinnedPnpm(root: string | null): Pin | null {
  const manifest = readRootFile(root, 'package.json');
  if (manifest === null) return null;
  const packageManager = (JSON.parse(manifest) as { packageManager?: unknown }).packageManager;
  const match = typeof packageManager === 'string' ? /^pnpm@([^+]+)/.exec(packageManager) : null;
  return match?.[1] ? { version: match[1], file: 'package.json' } : null;
}

/**
 * True when `have` is the pinned version or a release under it.
 * `24` from `.nvmrc` covers `v24.23.0`, and `12.25.1` from `packageManager` covers only that release.
 * A leading `v` on either side is ignored.
 */
function matchesPin(have: string, pinned: string): boolean {
  const version = have.replace(/^v/, '');
  const pin = pinned.replace(/^v/, '');
  return version === pin || version.startsWith(`${pin}.`);
}

/**
 * Check Docker, Compose, the Splice version, the LocalNet directory, and the advisory tools.
 * Required failures return 1. Warnings return 0. Every check is printed either way.
 */
export async function runDoctor(ctx: CommandContext): Promise<number> {
  return step(ctx.io, 'Quickstart doctor', 'Checks finished', () => collectChecks(ctx));
}

/**
 * Probe every check, print the list, and return 1 when a required check failed.
 * Warnings are printed and still return 0. The step heading is printed by `runDoctor`.
 */
async function collectChecks(ctx: CommandContext): Promise<number> {
  /** A missing project still throws, because there is nothing to check. */
  const dir = resolveProjectRoot(ctx.cwd, ctx.cliDir, ctx.project);
  /** Lines to print after the probes finish, so a slow Docker call does not split the list. */
  const checks: Check[] = [];
  const { settings, hasEnvLocal } = readProject(dir, ctx.env);

  /** A spawn error is a required failure, and the other checks still run. */
  try {
    const docker = await dockerStatus(ctx);
    if (!docker.ok) {
      checks.push({ kind: 'bad', name: 'Docker', detail: docker.detail });
    } else {
      const versions = await dockerVersions(ctx);
      checks.push(versionCheck('Docker', versions.docker, MIN_DOCKER));
      checks.push(versionCheck('Compose', versions.compose, MIN_COMPOSE));
    }
  } catch (error) {
    checks.push({ kind: 'bad', name: 'Docker', detail: spawnFailure('docker', error) });
  }

  if (settings.splice.length === 0) {
    checks.push({ kind: 'bad', name: 'Splice', detail: 'SPLICE_VERSION is not set in .env' });
  } else {
    checks.push({ kind: 'ok', name: 'Splice', detail: settings.splice });
  }

  /** Without a version there is no cache path to check, and the Splice line already fails. */
  if (settings.splice.length > 0 || settings.localnetDirExplicit) {
    checks.push(localnetCheck(settings));
  }

  if (!hasEnvLocal) {
    checks.push({ kind: 'warn', name: '.env.local', detail: 'missing. Run qs setup' });
  } else if (!settings.partyHint) {
    checks.push({ kind: 'warn', name: '.env.local', detail: 'has no PARTY_HINT. Run qs setup' });
  } else {
    checks.push({ kind: 'ok', name: '.env.local', detail: settings.partyHint });
  }

  const root = workspaceRoot(dir, ctx.cliDir);
  checks.push(await toolVersion(ctx, 'Node.js', ['node', '--version'], pinnedNode(root)));
  checks.push(await toolVersion(ctx, 'pnpm', ['pnpm', '--version'], pinnedPnpm(root)));
  checks.push(await dpmSdkCheck(ctx, dir));
  checks.push(await dpmCliCheck(ctx));
  checks.push(await javaCheck(ctx));

  for (const check of checks) report(ctx, check);
  return checks.some((check) => check.kind === 'bad') ? 1 : 0;
}

/**
 * Passes when the LocalNet directory contains `compose.yaml`.
 * An empty default cache also passes, because Make fetches it before the first Compose command.
 * An explicit `LOCALNET_DIR` without `compose.yaml` fails, as it does in Make. Nothing is fetched.
 */
function localnetCheck(settings: Settings): Check {
  const dir = settings.localnetDir;
  if (existsSync(join(dir, 'compose.yaml'))) {
    return { kind: 'ok', name: 'LocalNet', detail: dir };
  }
  if (!settings.localnetDirExplicit) {
    return { kind: 'ok', name: 'LocalNet', detail: 'not fetched yet. make start fetches it' };
  }
  return { kind: 'bad', name: 'LocalNet', detail: `${dir} has no compose.yaml` };
}

/**
 * Compare a captured version with `minimum`. A failed probe becomes a required failure.
 * The displayed version has any `-suffix` removed.
 */
function versionCheck(name: string, captured: Captured, minimum: string): Check {
  if (captured.code !== 0) {
    return { kind: 'bad', name, detail: `could not read the version (exit ${captured.code})` };
  }
  const have = plainVersion(captured.stdout);
  if (compareVersions(have, minimum) < 0) {
    return { kind: 'bad', name, detail: `${have} is older than ${minimum}` };
  }
  return { kind: 'ok', name, detail: have };
}

/**
 * Advisory version probe. A missing tool is a warning, and so is a tool that fails, with its reason.
 * When `pin` is set, an installed version that `matchesPin` rejects is also a warning.
 */
async function toolVersion(
  ctx: CommandContext,
  name: string,
  cmd: string[],
  pin: Pin | null,
): Promise<Check> {
  /** Status 127 means the executable is not on `PATH`. */
  let result: Captured;
  try {
    result = await ctx.runner.capture(cmd, { cwd: ctx.cwd, timeoutMs: PROBE_TIMEOUT_MS });
  } catch (error) {
    return { kind: 'warn', name, detail: spawnFailure(cmd[0] ?? name, error) };
  }
  if (result.code === 127) {
    return { kind: 'warn', name, detail: 'not found on PATH' };
  }
  if (result.code !== 0) {
    return { kind: 'warn', name, detail: failureReason(result, 'version') };
  }
  /** Node.js and pnpm print the number alone. */
  const have = (result.stdout || result.stderr).trim().split(/\r?\n/)[0] ?? '';
  if (pin !== null && !matchesPin(have, pin.version)) {
    return { kind: 'warn', name, detail: `${have} (pinned ${pin.version} in ${pin.file})` };
  }
  return { kind: 'ok', name, detail: have };
}

/**
 * Advisory Daml SDK check. Inside `daml/licensing`, dpm's active SDK is that package's `sdk-version`.
 * Passes when `dpm version -o json` lists the active SDK as installed. A missing dpm, a listing that
 * fails, times out, or cannot be read, and an SDK that is not installed are warnings.
 */
async function dpmSdkCheck(ctx: CommandContext, projectDir: string): Promise<Check> {
  const name = 'Daml SDK';
  const bin = dpmExecutable(ctx.env);
  let result: Captured;
  try {
    result = await ctx.runner.capture([bin, 'version', '-o', 'json'], {
      cwd: join(projectDir, 'daml', 'licensing'),
      timeoutMs: PROBE_TIMEOUT_MS,
    });
  } catch (error) {
    return { kind: 'warn', name, detail: spawnFailure(bin, error) };
  }
  if (result.code === 127) return { kind: 'warn', name, detail: 'not found on PATH' };
  const active = result.code === 0 ? activeSdk(result.stdout) : undefined;
  if (active === undefined) {
    return { kind: 'warn', name, detail: `could not list SDKs (exit ${result.code})` };
  }
  if (!active.installed) {
    return {
      kind: 'warn',
      name,
      detail: `${active.version} is not installed. Run dpm install ${active.version}`,
    };
  }
  return { kind: 'ok', name, detail: active.version };
}

/**
 * Active row of `dpm version -o json`. A row without `installed: true` is not installed.
 * Undefined when the text is not a JSON list or no row is active.
 */
function activeSdk(json: string): { version: string; installed: boolean } | undefined {
  try {
    const rows: unknown = JSON.parse(json);
    if (!Array.isArray(rows)) return undefined;
    const row = rows.find((item) => item?.active === true);
    if (typeof row?.version !== 'string') return undefined;
    return { version: row.version, installed: row.installed === true };
  } catch {
    return undefined;
  }
}

/**
 * Checklist text for a probe that timed out or could not start.
 * The code is kept, so EACCES is not reported as a missing binary.
 */
function spawnFailure(bin: string, error: unknown): string {
  if (error instanceof Error && 'code' in error && error.code === 'ETIMEDOUT') return error.message;
  const code =
    error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : '';
  return code.length > 0 ? `could not run ${bin} (${code})` : `could not run ${bin}`;
}

/**
 * Reason a probe failed: its first line that names an error, else its first line, without a
 * leading `Error:`. Node.js prints the location of an uncaught throw before the `Error:` line.
 * With no output, the reason is that the `what` could not be read.
 */
function failureReason(result: Captured, what: string): string {
  /** stderr first. A usage dump on stdout is not the reason. */
  const lines = (result.stderr || result.stdout).trim().split(/\r?\n/);
  const line = lines.find((text) => /^\w*Error\b/.test(text)) ?? lines[0] ?? '';
  const text = line.replace(/^Error:\s*/, '');
  if (text.length === 0) return `could not read the ${what} (exit ${result.code})`;
  return text;
}

/**
 * Advisory dpm CLI check.
 * `dpm --version` prints the CLI, a different number from the Daml SDK.
 * A spawn error is a warning, with the same detail as the SDK check.
 */
async function dpmCliCheck(ctx: CommandContext): Promise<Check> {
  const name = 'dpm CLI';
  const bin = dpmExecutable(ctx.env);
  let result: Captured;
  try {
    result = await ctx.runner.capture([bin, '--version'], {
      cwd: ctx.cwd,
      timeoutMs: PROBE_TIMEOUT_MS,
    });
  } catch (error) {
    return { kind: 'warn', name, detail: spawnFailure(bin, error) };
  }
  if (result.code === 127) return { kind: 'warn', name, detail: 'not found on PATH' };
  if (result.code !== 0) return { kind: 'warn', name, detail: failureReason(result, 'version') };
  const have = dpmCliVersion(`${result.stdout}\n${result.stderr}`);
  if (have.length === 0) return { kind: 'warn', name, detail: 'could not read the version' };
  return { kind: 'ok', name, detail: have };
}

/**
 * CLI version from `dpm --version`.
 * The first line is `version:` followed by the number. A line without that prefix is unchanged.
 */
function dpmCliVersion(text: string): string {
  /** Later lines are the build id and the build date. */
  const line = text.trim().split(/\r?\n/)[0] ?? '';
  const match = /^version:\s*(\S+)/.exec(line);
  return match?.[1] ?? line;
}

/**
 * Advisory JDK check. Gradle 8.8 is supported on 21 and 22.
 * Anything else, including a missing JDK, is a warning.
 */
async function javaCheck(ctx: CommandContext): Promise<Check> {
  /** `java -version` writes to stderr and usually exits 0. */
  let result: Captured;
  try {
    result = await ctx.runner.capture(['java', '-version'], {
      cwd: ctx.cwd,
      timeoutMs: PROBE_TIMEOUT_MS,
    });
  } catch (error) {
    return { kind: 'warn', name: 'JDK', detail: spawnFailure('java', error) };
  }
  if (result.code === 127) return { kind: 'warn', name: 'JDK', detail: 'not found on PATH' };
  if (result.code !== 0) {
    return { kind: 'warn', name: 'JDK', detail: failureReason(result, 'version') };
  }
  const major = javaMajor(`${result.stderr}\n${result.stdout}`);
  if (major === null) return { kind: 'warn', name: 'JDK', detail: 'could not read the version' };
  if (major < 21 || major > 22) {
    return {
      kind: 'warn',
      name: 'JDK',
      detail: `${major} is outside 21–22, which Gradle 8.8 supports`,
    };
  }
  return { kind: 'ok', name: 'JDK', detail: String(major) };
}

/** Register `qs doctor`. The checks run against the real tools. */
export function registerDoctor(program: Command, deps: CommandDeps): void {
  deps
    .addSharedOptions(program.command('doctor'))
    .description('Check Docker, Compose, and the local tools')
    .action(async (_local: unknown, command: Command) => {
      await deps.run(command, runDoctor);
    });
}
