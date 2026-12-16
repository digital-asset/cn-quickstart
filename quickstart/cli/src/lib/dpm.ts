// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

/**
 * `dpm` executable for this environment.
 * `DPM_PATH`, when set and non-empty, replaces the `PATH` lookup. Otherwise the command is `dpm`.
 */
export function dpmExecutable(env: Record<string, string | undefined>): string {
  const configured = env.DPM_PATH;
  return configured !== undefined && configured.length > 0 ? configured : 'dpm';
}
