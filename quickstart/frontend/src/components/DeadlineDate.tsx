// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { hasPassed } from '../utils/deadline';
import { formatDateTime } from '../utils/format';

/** A date that wraps to fit its container. Once it has passed, a mark follows it. */
export function DeadlineDate({ deadline }: { deadline: string }) {
  return (
    <div>
      {formatDateTime(deadline)}
      {hasPassed(deadline) && (
        <span
          role="img"
          aria-label="Deadline passed"
          className="ml-1 font-bold text-danger"
        >
          !
        </span>
      )}
    </div>
  );
}
