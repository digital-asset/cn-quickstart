// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type InputProps = Omit<ComponentPropsWithoutRef<'input'>, 'className'>;
type FieldProps = Omit<InputProps, 'id'> & { label: string; name: string };

const CONTROL =
  'w-full rounded-lg border border-border-strong bg-background px-3 py-2 text-sm focus:border-ring focus:outline-2 focus:outline-ring/30';

/** The text of a form control, tied to it through `htmlFor`. */
export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label
      htmlFor={htmlFor}
      className="text-sm font-medium text-label"
    >
      {children}
    </label>
  );
}

/** A text or number input. It fills its container, so the container sets its width. */
export function Input(props: InputProps) {
  return (
    <input
      {...props}
      className={CONTROL}
    />
  );
}

/** A select. It fills its container, so the container sets its width. */
export function Select(props: Omit<ComponentPropsWithoutRef<'select'>, 'className'>) {
  return (
    <select
      {...props}
      className={CONTROL}
    />
  );
}

/** A label above an input. `name` is also the id of the input. */
export function Field({ label, name, ...props }: FieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={name}>{label}</Label>
      <Input
        {...props}
        id={name}
        name={name}
      />
    </div>
  );
}
