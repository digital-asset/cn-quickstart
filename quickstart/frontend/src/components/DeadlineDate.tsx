// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { hasPassed } from '../utils/deadline';
import { formatDateTime } from '../utils/format';

/** A date that truncates to fit its container. Once it has passed, a mark follows it and stays visible. */
export function DeadlineDate({ deadline }: { deadline: string }) {
  return (
    <div className="flex items-center">
      <span className="min-w-0 truncate">{formatDateTime(deadline)}</span>
      {hasPassed(deadline) && (
        <span
          role="img"
          aria-label="Deadline passed"
          className="ml-1 font-bold text-danger-solid"
        >
          !
        </span>
      )}
    </div>
  );
}
