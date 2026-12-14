// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { ComponentPropsWithoutRef } from 'react';

type TableProps = Omit<ComponentPropsWithoutRef<'table'>, 'className'> & {
  /** `fixed` takes the column widths from the header cells, and long values do not widen a column. */
  layout?: 'auto' | 'fixed';
};

/** A data table. It scrolls sideways when its columns are wider than its container. */
export function Table({ layout = 'auto', ...props }: TableProps) {
  return (
    <div className="overflow-x-auto">
      <table
        {...props}
        className={`w-full text-sm ${layout === 'fixed' ? 'table-fixed' : 'table-auto'}`}
      />
    </div>
  );
}

/** A header cell. A label wider than its column wraps, and a word wider than the column is clipped. */
export function Th(props: Omit<ComponentPropsWithoutRef<'th'>, 'className'>) {
  return (
    <th
      {...props}
      className="overflow-hidden border-b border-border-strong px-2 py-2 text-left font-semibold"
    />
  );
}

type TdProps = Omit<ComponentPropsWithoutRef<'td'>, 'className'> & {
  /** Keeps the value on one line. In a `fixed` table, a value wider than its column ends with an ellipsis. */
  truncate?: boolean;
};

/** A body cell. Its value wraps unless `truncate` is set. */
export function Td({ truncate, ...props }: TdProps) {
  return (
    <td
      {...props}
      className={`border-b border-border px-2 py-2 ${truncate ? 'truncate' : ''}`}
    />
  );
}
