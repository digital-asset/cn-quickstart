// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

const RETRY_DELAY_MS = 5000;

/**
 * Runs `query` until it resolves to `true`, with a pause after each failure. `query` handles its
 * own errors. Returns a function that stops the retries, to use as the cleanup of an effect.
 */
export function retryUntilSuccess(query: () => Promise<boolean>): () => void {
    let stopped = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
        const succeeded = await query();
        if (!succeeded && !stopped) {
            timeoutId = setTimeout(run, RETRY_DELAY_MS);
        }
    };
    run();

    return () => {
        stopped = true;
        clearTimeout(timeoutId);
    };
}
