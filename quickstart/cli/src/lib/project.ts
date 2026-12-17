// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseDotEnv } from './env.ts';
import { isMissing } from './fs.ts';

/**
 * Values `qs doctor` reports. `LOCALNET_DIR` follows the Makefile: an explicit value, or the
 * Splice cache `.cache/splice-<SPLICE_VERSION>/localnet`.
 */
export type Settings = {
  /** Party hint from the files or the environment. Undefined when setup has not been run. */
  partyHint: string | undefined;
  /** `SPLICE_VERSION`. Empty when neither the files nor the environment set it. */
  splice: string;
  /** Absolute LocalNet directory. The Makefile default is the Splice version cache. */
  localnetDir: string;
  /** True when `LOCALNET_DIR` is set, so the directory is not the cache Make fetches into. */
  localnetDirExplicit: boolean;
};

/** A quickstart checkout plus the settings read from it. */
export type Project = {
  /** Absolute quickstart directory. */
  dir: string;
  /** True when `.env.local` exists. */
  hasEnvLocal: boolean;
  settings: Settings;
};

/** Read a text file. A missing file is null. Any other error is rethrown. */
function readOptional(path: string): string | null {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

/**
 * Read the checkout at `dir`. Does not require `SPLICE_VERSION`.
 * A non-empty value in `env` wins, so `KEY=value qs doctor` overrides the files. Then
 * `.env.local`, then `.env`. An empty value counts as unset. Values are taken literally:
 * `${NAME}` is not expanded. A relative `LOCALNET_DIR` is resolved against `dir`.
 */
export function readProject(dir: string, env: Record<string, string | undefined>): Project {
  /** The project marker guarantees `.env` exists. */
  const files = parseDotEnv(readOptional(join(dir, '.env')) ?? '');
  const localText = readOptional(join(dir, '.env.local'));
  if (localText !== null) {
    for (const [key, value] of parseDotEnv(localText)) files.set(key, value);
  }
  const pick = (key: string) => env[key] || files.get(key) || undefined;

  const splice = pick('SPLICE_VERSION') ?? '';
  const explicitLocalnet = pick('LOCALNET_DIR');
  return {
    dir,
    hasEnvLocal: localText !== null,
    settings: {
      partyHint: pick('PARTY_HINT'),
      splice,
      localnetDir: resolve(dir, explicitLocalnet ?? join('.cache', `splice-${splice}`, 'localnet')),
      localnetDirExplicit: explicitLocalnet !== undefined,
    },
  };
}
