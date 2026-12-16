// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { PassThrough, Writable } from 'node:stream';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { createStdioPrompt } from '../src/lib/prompts.ts';

/** A terminal stdin and stdout, so readline would pick terminal mode if the reader let it. */
function fakeTerminal() {
  const stdin = Object.assign(new PassThrough(), {
    isTTY: true,
    setRawMode: vi.fn(),
  });
  const stdout = Object.assign(new Writable({ write: (_chunk, _enc, done) => done() }), {
    isTTY: true,
    columns: 80,
  });
  vi.spyOn(process, 'stdin', 'get').mockReturnValue(stdin as unknown as typeof process.stdin);
  vi.spyOn(process, 'stdout', 'get').mockReturnValue(stdout as unknown as typeof process.stdout);
  return stdin;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createStdioPrompt', () => {
  test('reads nothing from stdin before the first question', () => {
    const stdin = fakeTerminal();
    const io = createStdioPrompt();
    expect(stdin.readableFlowing).toBeNull();
    io.close();
  });

  test('keeps a terminal stdin out of raw mode, so Ctrl-C stays SIGINT', async () => {
    const stdin = fakeTerminal();
    const io = createStdioPrompt();
    const answer = io.readLine();
    stdin.write('yes\n');
    expect(await answer).toBe('yes');
    expect(stdin.setRawMode).not.toHaveBeenCalledWith(true);
    io.close();
  });

  test('pauses stdin between questions and resumes it for the next one', async () => {
    const stdin = fakeTerminal();
    const io = createStdioPrompt();
    const answer = io.readLine();
    stdin.write('yes\n');
    await answer;
    expect(stdin.isPaused()).toBe(true);
    const next = io.readLine();
    stdin.write('no\n');
    expect(await next).toBe('no');
    io.close();
  });
});
