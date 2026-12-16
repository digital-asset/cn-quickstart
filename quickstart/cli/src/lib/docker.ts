// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { CommandContext } from './context.ts';
import { type Captured, PROBE_TIMEOUT_MS } from './exec.ts';

/** Oldest Docker client `qs doctor` accepts. */
export const MIN_DOCKER = '27.0.0';

/** Oldest Docker Compose `qs doctor` accepts. */
export const MIN_COMPOSE = '2.27.0';

/**
 * Compare two dotted versions. A `-suffix` is ignored, and a missing part counts as 0.
 * Returns a negative number when `left` is older, 0 when they are equal, and positive when `left` is newer.
 */
export function compareVersions(left: string, right: string): number {
  const parts = (value: string) =>
    value
      .split('-')[0]
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0);
  const a = parts(left);
  const b = parts(right);
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const da = a[index] ?? 0;
    const db = b[index] ?? 0;
    if (da !== db) return da < db ? -1 : 1;
  }
  return 0;
}

/** Version string with a trailing newline and any `-suffix` removed. */
export function plainVersion(raw: string): string {
  return raw.trim().split('-')[0] ?? '';
}

/** What `docker info` showed. `detail` is the checklist line doctor prints. */
export type DockerStatus = { ok: true } | { ok: false; detail: string };

const DOCKER_CLI_MISSING = 'CLI not found. See https://docs.docker.com/engine/install/';

/**
 * Ask `docker info` whether the CLI and the daemon are available.
 * Does not print.
 */
export async function dockerStatus(ctx: CommandContext): Promise<DockerStatus> {
  /** Status 127 means the CLI is not installed. */
  const result = await ctx.runner.capture(['docker', 'info'], {
    cwd: ctx.cwd,
    timeoutMs: PROBE_TIMEOUT_MS,
  });
  if (result.code === 0) return { ok: true };
  if (result.code === 127) return { ok: false, detail: DOCKER_CLI_MISSING };
  /**
   * Docker's own error, such as a stopped daemon or a denied socket. Guessing the cause from its
   * text gets it wrong, because Docker prints "permission denied" for other problems too.
   */
  return { ok: false, detail: result.stderr.trim() || `docker info failed (exit ${result.code})` };
}

/**
 * Read the Docker and Compose versions.
 * Each call uses `capture`, so a dry run still reports the real versions.
 */
export async function dockerVersions(
  ctx: CommandContext,
): Promise<{ docker: Captured; compose: Captured }> {
  /** Docker client version, from the Go template the Makefile uses. */
  const docker = await ctx.runner.capture(
    ['docker', 'version', '--format', '{{.Client.Version}}'],
    { cwd: ctx.cwd, timeoutMs: PROBE_TIMEOUT_MS },
  );
  /** `--short` prints the number only. */
  const compose = await ctx.runner.capture(['docker', 'compose', 'version', '--short'], {
    cwd: ctx.cwd,
    timeoutMs: PROBE_TIMEOUT_MS,
  });
  return { docker, compose };
}
