// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { PromptIo } from './prompts.ts';
import { bad, ok, paint } from './style.ts';

/**
 * Format a duration for a finished step.
 * Under a minute is shown in seconds with one decimal. Longer runs use minutes and seconds.
 */
export function formatDuration(ms: number): string {
  /**
   * Tenths of a second. Rounding happens before the unit is chosen, so 59.96 s
   * becomes a minute instead of printing `60.0 s`.
   */
  const tenths = Math.round(ms / 100);
  if (tenths < 600) return `${(tenths / 10).toFixed(1)} s`;
  /** Leftover seconds stay under 60 because the total was rounded first. */
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}m ${total % 60}s`;
}

/**
 * Print a heading, run `action`, then print how long it took.
 * A non-zero status prints a failure line and is returned unchanged.
 * Both lines go through `note`, so they stay off stdout.
 */
export async function step(
  io: PromptIo,
  doing: string,
  done: string,
  action: () => Promise<number>,
): Promise<number> {
  io.note(`${paint(['bold', 'cyan'], '▸')} ${doing}\n`);
  const started = Date.now();
  const status = await action();
  const elapsed = formatDuration(Date.now() - started);
  if (status !== 0) {
    io.note(`${bad(`✗ ${doing} failed (exit ${status})`)}\n`);
    return status;
  }
  io.note(`${ok(`${done} (${elapsed})`)}\n`);
  return 0;
}
