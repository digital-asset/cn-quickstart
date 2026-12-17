// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { serve } from 'srvx';
import { createApp } from './app.ts';
import { loadConfig } from './config/env.ts';

/** Lets in-flight requests finish on shutdown, then closes the remaining connections. */
const SHUTDOWN_GRACE_MS = 5_000;

/** Environment for this process, read once as the process starts. */
const config = loadConfig();
const app = createApp(config);

// srvx directly, not `app.listen`, so a listen error such as EADDRINUSE rejects `ready()`.
// The hostname keeps srvx from reading `HOST`. `shutdown` alone handles the signals.
const server = serve({
  fetch: (request) => app.fetch(request),
  hostname: '0.0.0.0',
  port: config.port,
  silent: true,
  gracefulShutdown: false,
});

try {
  await server.ready();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Backend startup failed');
  process.exit(1);
}

console.info(`Backend listening on port ${config.port}`);

/**
 * True once shutdown has begun. A second signal while the server closes must not start
 * another shutdown.
 */
let stopping = false;

/**
 * Closes the listener, waits for in-flight requests, then exits 0.
 * A call made after shutdown has started returns without doing anything.
 * Handles SIGTERM, which process managers send, and
 * SIGINT from Ctrl+C.
 */
async function shutdown(signal: 'SIGTERM' | 'SIGINT') {
  if (stopping) return;
  stopping = true;
  console.info(`Received ${signal}, shutting down`);
  let exitCode = 0;
  // Node's close() waits even for a connection that never sent a request.
  const forceClose = setTimeout(() => void server.close(true), SHUTDOWN_GRACE_MS);
  try {
    await server.close();
  } catch {
    console.error('Backend shutdown failed');
    exitCode = 1;
  } finally {
    clearTimeout(forceClose);
  }
  process.exit(exitCode);
}

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
