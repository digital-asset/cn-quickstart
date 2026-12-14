// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type { ComponentPropsWithoutRef, ReactNode } from 'react';

/** How a button reads: the main action, a neutral one, one that declines something, or one that removes something. */
export type ButtonVariant = 'primary' | 'secondary' | 'warning' | 'danger';

const BASE =
  'inline-flex cursor-pointer items-center justify-center rounded-lg border font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover',
  secondary: 'border-border-strong bg-background text-foreground-secondary hover:bg-muted',
  warning: 'border-warning bg-warning text-warning-foreground hover:bg-warning-hover',
  danger: 'border-danger bg-danger text-danger-foreground hover:bg-danger-hover',
};

type ButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'className'> & {
  variant?: ButtonVariant;
};

/** A button in one of the app's variants. It defaults to `type="button"`, so it submits a form only when asked to. */
export function Button({ variant = 'secondary', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`${BASE} px-4 py-2 text-sm ${VARIANT[variant]}`}
    />
  );
}

/** A link that looks like a large button, for navigation that leaves the app, such as a sign-in redirect. */
export function ButtonLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className={`${BASE} px-6 py-2.5 text-base ${VARIANT.secondary}`}
    >
      {children}
    </a>
  );
}
