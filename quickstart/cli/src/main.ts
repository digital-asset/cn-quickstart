// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

// Runs `qs` on the process terminal. Importers use `cli.ts`, so this file needs no
// `import.meta.main` check, which is never true for a `.ts` entry before Node.js 24.3.
import { runCli } from './cli.ts';
import { createStdioPrompt } from './lib/prompts.ts';

/** Real terminal. Closed in `finally` so a prompt error still releases stdin. */
const io = createStdioPrompt();
try {
  process.exitCode = await runCli(process.argv.slice(2), io);
} finally {
  io.close();
}
