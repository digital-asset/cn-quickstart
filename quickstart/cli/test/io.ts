// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { PromptIo } from '../src/lib/prompts.ts';

/**
 * Build a `PromptIo` that answers from `lines` in order and records every `write`.
 * After the last line, `readLine` returns null, which prompts treat as end of input.
 */
export function scriptedIo(lines: readonly string[]): {
  io: PromptIo;
  /** Everything written so far, in order, with no extra separators. */
  output(): string;
  /** Everything sent through `note`, which the real terminal writes to stderr. */
  noted(): string;
} {
  const queue = [...lines];
  let written = '';
  let notes = '';
  return {
    output: () => written,
    noted: () => notes,
    io: {
      write(text: string) {
        written += text;
      },
      note(text: string) {
        notes += text;
      },
      readLine() {
        if (queue.length === 0) return Promise.resolve(null);
        return Promise.resolve(queue.shift() ?? '');
      },
    },
  };
}
