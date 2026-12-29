// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import type React from 'react';
import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useUserStore } from '../stores/userStore';
import { retryUntilSuccess } from '../utils/retry';

const NAV_LINK =
  'flex flex-col items-center gap-1 rounded-lg py-2 text-center text-xs transition-colors lg:flex-row lg:gap-3 lg:px-3 lg:py-2.5 lg:text-base';

function navLinkClass({ isActive }: { isActive: boolean }) {
  return isActive
    ? `${NAV_LINK} bg-primary font-medium text-primary-foreground`
    : `${NAV_LINK} text-foreground-secondary hover:bg-sidebar-hover hover:text-foreground`;
}

/**
 * The app shell's navigation, with the signed-in user at the bottom. Below the `lg` breakpoint it
 * narrows to a rail, with each label under its icon.
 */
const Sidebar: React.FC = () => {
  const { user, loading, fetchUser, logout } = useUserStore();

  useEffect(() => retryUntilSuccess(fetchUser), [fetchUser]);

  return (
    <aside className="sticky top-0 flex h-screen w-20 shrink-0 flex-col overflow-y-auto border-r border-border bg-sidebar px-2 py-4 lg:w-64 lg:px-4 lg:py-7">
      <Link
        to="/"
        className="px-3 text-center text-2xl font-extrabold tracking-tight lg:text-left"
      >
        <span
          aria-hidden="true"
          className="lg:hidden"
        >
          Q
        </span>
        <span className="sr-only lg:not-sr-only">Quickstart</span>
      </Link>
      {user && (
        <nav
          aria-label="Main"
          className="mt-4 flex flex-col gap-1 lg:mt-10"
        >
          <NavLink
            to="/app-installs"
            className={navLinkClass}
          >
            <LayersIcon />
            App Installs
          </NavLink>
          <NavLink
            to="/licenses"
            className={navLinkClass}
          >
            <LicenseIcon />
            Licenses
          </NavLink>
          {user.isAdmin && (
            <NavLink
              to="/tenants"
              className={navLinkClass}
            >
              <TenantsIcon />
              Tenants
            </NavLink>
          )}
        </nav>
      )}
      <div className="mt-auto text-center lg:px-2 lg:text-left">
        {user ? (
          <div className="flex items-center gap-3">
            <span className="hidden size-10 shrink-0 items-center justify-center rounded-full border-2 border-current text-label lg:flex">
              <PersonIcon />
            </span>
            <div className="w-full min-w-0">
              <p
                id="user-name"
                className="text-xs font-semibold leading-tight wrap-break-word lg:text-base"
              >
                {user.name}
              </p>
              <p className="text-xs text-muted-foreground lg:text-sm">
                {user.isAdmin ? 'App Provider' : 'App User'}
              </p>
              <button
                type="button"
                className="mt-1 cursor-pointer text-sm text-primary underline hover:text-primary-hover"
                onClick={logout}
              >
                Log out
              </button>
            </div>
          </div>
        ) : (
          !loading && (
            <Link
              to="/login"
              className="font-medium text-primary hover:text-primary-hover"
            >
              Log in
            </Link>
          )
        )}
      </div>
    </aside>
  );
};

/** A decorative stroke icon. The text next to it gives its meaning. */
const Icon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const LayersIcon: React.FC = () => (
  <Icon>
    <path d="M12 3 2 8l10 5 10-5-10-5Z" />
    <path d="m2 13 10 5 10-5" />
  </Icon>
);

const LicenseIcon: React.FC = () => (
  <Icon>
    <rect
      x="3"
      y="5"
      width="18"
      height="14"
      rx="2"
    />
    <path d="M8 5v14" />
  </Icon>
);

const TenantsIcon: React.FC = () => (
  <Icon>
    <circle
      cx="9"
      cy="8"
      r="3.5"
    />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5" />
  </Icon>
);

const PersonIcon: React.FC = () => (
  <Icon>
    <circle
      cx="12"
      cy="8"
      r="4"
    />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </Icon>
);

export default Sidebar;
