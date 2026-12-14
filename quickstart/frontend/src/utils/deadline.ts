// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

/** Whether a deadline has passed. The deadline itself counts as passed, as on the ledger. */
export function hasPassed(deadline: string): boolean {
  return Date.parse(deadline) <= Date.now();
}
