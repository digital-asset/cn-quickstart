// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { Runner } from './exec.ts';
import type { PromptIo } from './prompts.ts';

/**
 * Everything `setup` and `doctor` need from the process and the parser.
 * `runner` is real, or a fake supplied by tests.
 */
export type CommandContext = {
  /** Stdout for prompts and stderr for progress. */
  io: PromptIo;
  /** Environment used for defaults and passed to children. Defaults to `process.env`. */
  env: Record<string, string | undefined>;
  cwd: string;
  /** CLI source directory, used when the working directory is not a project. */
  cliDir: string;
  /** `--project`, when the user passed one. Relative paths are resolved against `cwd`. */
  project?: string;
  runner: Runner;
};
