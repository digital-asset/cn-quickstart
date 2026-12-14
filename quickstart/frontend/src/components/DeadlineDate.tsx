// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

/** A mark after a date whose deadline has passed. */
export function OverdueMark() {
  return (
    <span
      role="img"
      aria-label="Deadline passed"
      className="ml-1 font-bold text-danger-solid"
    >
      !
    </span>
  );
}

/** A formatted date that truncates to fit its container, with the overdue mark kept visible. */
export function DeadlineDate({ date, passed }: { date: string; passed: boolean }) {
  return (
    <div className="flex items-center">
      <span className="min-w-0 truncate">{date}</span>
      {passed && <OverdueMark />}
    </div>
  );
}
