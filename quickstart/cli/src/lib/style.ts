// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { styleText } from 'node:util';

type Style = Parameters<typeof styleText>[0];

/**
 * Color `text` when stdout is a color terminal. Otherwise return `text` unchanged.
 * Node's `styleText` decides from the terminal and the `NO_COLOR` and `FORCE_COLOR` variables.
 */
export function paint(style: Style, text: string): string {
  return styleText(style, text);
}

/** Dim indented note. Does not add a newline. */
export function aside(text: string): string {
  return `  ${paint('dim', text)}`;
}

/** Cyan question mark that starts an interactive prompt. */
export function askMark(): string {
  return paint(['bold', 'cyan'], '?');
}

/** Green success text, including the tick. Does not add a newline. */
export function ok(text: string): string {
  return paint('green', `✓ ${text}`);
}

/** Yellow text. Does not add a newline. */
export function warn(text: string): string {
  return paint('yellow', text);
}

/** Red text. Does not add a newline. */
export function bad(text: string): string {
  return paint('red', text);
}
