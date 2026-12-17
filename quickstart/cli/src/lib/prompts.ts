// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { createInterface, type Interface } from 'node:readline';
import { askMark, bad, paint, warn } from './style.ts';

/**
 * Terminal used by prompts. Tests supply a scripted implementation; the real process uses stdin and stdout.
 */
export type PromptIo = {
  /** Write prompt text exactly. Does not add a newline of its own. */
  write(text: string): void;
  /**
   * Progress and check results. The real terminal writes these to stderr,
   * so a command's stdout stays usable in a pipe.
   */
  note(text: string): void;
  /**
   * Next answer without its line terminator.
   * Null means end of input. A prompt that has a default accepts it. One that does not fails.
   */
  readLine(): Promise<string | null>;
};

/**
 * Move to the next line after an answer when stdin is not a terminal.
 * A terminal already does this when the user presses enter. A pipe does not,
 * so the next line would continue on the end of the prompt.
 */
function finishAnswer(io: PromptIo) {
  if (process.stdin.isTTY !== true) io.write('\n');
}

const YES = new Set(['y', 'yes', 'true', 't', '1']);

const NO = new Set(['n', 'no', 'false', 'f', '0']);

/**
 * Ask a yes/no question until the answer is recognised.
 * Empty input returns `defaultYes`. The prompt shows `Y/n` when the default is yes and `y/N` when it is no.
 * Unrecognised input prints `Enter yes or no.` and asks again.
 * End of input returns `defaultYes`, which is what an empty answer does.
 */
export async function askYesNo(
  io: PromptIo,
  prompt: string,
  defaultYes: boolean,
): Promise<boolean> {
  const optionsText = defaultYes ? 'Y/n' : 'y/N';
  for (;;) {
    io.write(`${askMark()} ${prompt} ${paint('dim', `(${optionsText})`)} `);
    const input = await io.readLine();
    finishAnswer(io);
    if (input === null) return defaultYes;
    const trimmed = input.trim();
    if (trimmed.length === 0) return defaultYes;
    const answer = trimmed.toLowerCase();
    if (YES.has(answer)) return true;
    if (NO.has(answer)) return false;
    io.write(`${bad('Enter yes or no.')}\n`);
  }
}

/**
 * Ask for a free-text value until `validate` accepts it.
 * A non-empty `defaultValue` is shown in brackets and used when the answer is empty.
 * An empty answer with no default prints `emptyMessage` and asks again.
 * `validate` returns an error string to print, or null to accept the candidate.
 * End of input uses `defaultValue` when it is non-empty, and throws `emptyMessage` when it is not.
 */
export async function askText(
  io: PromptIo,
  prompt: string,
  options: {
    /** Value used for an empty answer. An empty string means there is no default. */
    defaultValue: string;
    /** Printed when the answer and the default are both empty. */
    emptyMessage: string;
    /** Null accepts the candidate. A string is printed and the question is asked again. */
    validate: (value: string) => string | null;
  },
): Promise<string> {
  const shown = options.defaultValue.length > 0 ? `${prompt} [${options.defaultValue}]` : prompt;
  for (;;) {
    io.write(`${askMark()} ${shown} `);
    const input = await io.readLine();
    finishAnswer(io);
    if (input === null) {
      if (options.defaultValue.length === 0) throw new Error(options.emptyMessage);
      const defaultError = options.validate(options.defaultValue);
      if (defaultError !== null) throw new Error(defaultError);
      return options.defaultValue;
    }
    const trimmed = input.trim();
    const candidate = trimmed.length === 0 ? options.defaultValue : trimmed;
    if (candidate.length === 0) {
      io.write(`${warn(options.emptyMessage)}\n`);
      continue;
    }
    const error = options.validate(candidate);
    if (error !== null) {
      io.write(`${bad(error)}\n`);
      continue;
    }
    return candidate;
  }
}

/**
 * Read answers from the process terminal. `close` must be called so stdin does not keep the process alive.
 * Nothing reads stdin before the first `readLine`.
 * Between questions the reader pauses stdin, so a line is not consumed until the next question asks for it.
 * The reader stays in line mode. In raw mode, the terminal sends no SIGINT on Ctrl-C.
 * Lines are queued by a listener that stays attached for the whole session. Subscribing once per question
 * drops lines that readline has already buffered from a pipe.
 */
export function createStdioPrompt(): PromptIo & { close(): void } {
  let reader: Interface | undefined;
  /** Includes a trailing null once the stream has closed. */
  const queued: Array<string | null> = [];
  const waiting: Array<(line: string | null) => void> = [];
  let closed = false;

  const push = (line: string | null) => {
    const resolve = waiting.shift();
    if (resolve) resolve(line);
    else queued.push(line);
  };

  const open = (): Interface => {
    /** `terminal: false` keeps stdin out of raw mode. */
    const rl = createInterface({ input: process.stdin, terminal: false });
    rl.on('line', (line: string) => {
      push(line);
      // Pause between questions: if a child reads the terminal input first, qs blocks in read().
      if (waiting.length === 0) rl.pause();
    });
    rl.on('close', () => {
      if (closed) return;
      closed = true;
      push(null);
    });
    return rl;
  };

  return {
    write(text: string) {
      process.stdout.write(text);
    },
    note(text: string) {
      process.stderr.write(text);
    },
    /**
     * Return the next queued line. With no line queued, read stdin until the next line arrives.
     * After close, further calls resolve to null instead of waiting forever.
     */
    readLine() {
      const next = queued.shift();
      if (next !== undefined) return Promise.resolve(next);
      if (closed) return Promise.resolve(null);
      reader ??= open();
      reader.resume();
      return new Promise((resolve) => {
        waiting.push(resolve);
      });
    },
    close() {
      if (closed) return;
      closed = true;
      // Resume first: readline's close() pauses stdin only when readline is not paused.
      // Without that pause, an open stdin pipe keeps qs alive.
      reader?.resume();
      reader?.close();
    },
  };
}
