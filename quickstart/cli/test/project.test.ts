// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { readProject } from '../src/lib/project.ts';
import { projectCleaner, tempProject } from './project-fixture.ts';

const cleaner = projectCleaner();

afterEach(() => cleaner.cleanup());

describe('readProject', () => {
  test('lets a non-empty shell value win, then .env.local, then .env', async () => {
    const dir = await tempProject(cleaner.dirs, 'PARTY_HINT=App-User-1\n');
    await writeFile(join(dir, '.env'), 'SPLICE_VERSION=0.8.4\nPARTY_HINT=From-Env-1\n', 'utf8');
    const shell = readProject(dir, { SPLICE_VERSION: '9.9.9', PARTY_HINT: 'Shell-User-1' });
    expect(shell.settings.splice).toBe('9.9.9');
    expect(shell.settings.partyHint).toBe('Shell-User-1');
    const files = readProject(dir, { SPLICE_VERSION: '', PARTY_HINT: '' });
    expect(files.settings.splice).toBe('0.8.4');
    expect(files.settings.partyHint).toBe('App-User-1');
    expect(files.hasEnvLocal).toBe(true);
  });

  test('defaults LOCALNET_DIR to the Splice cache named with the Splice version', async () => {
    /** A links.csv must not change the Makefile default. */
    const dir = await tempProject(cleaner.dirs);
    await writeFile(
      join(dir, 'links.csv'),
      'https://github.com/canton-network/splice.git,e214318836feb7cee420dee33e85c7a6abbc7c04,cluster/compose/localnet,docker/modules\n',
    );
    expect(readProject(dir, {}).settings.localnetDir).toBe(
      join(dir, '.cache', 'splice-0.10.2', 'localnet'),
    );
    expect(readProject(dir, { SPLICE_VERSION: '9.9.9' }).settings.localnetDir).toBe(
      join(dir, '.cache', 'splice-9.9.9', 'localnet'),
    );
  });

  test('treats an empty value in a file or the shell as unset', async () => {
    const dir = await tempProject(cleaner.dirs, 'LOCALNET_DIR=\n');
    const project = readProject(dir, { LOCALNET_DIR: '' });
    expect(project.settings.localnetDirExplicit).toBe(false);
    expect(project.settings.localnetDir).toBe(join(dir, '.cache', 'splice-0.10.2', 'localnet'));
    expect(readProject(dir, { LOCALNET_DIR: '/from/shell' }).settings.localnetDir).toBe(
      '/from/shell',
    );
  });

  test('uses a shell SPLICE_VERSION when the env files do not set one', async () => {
    const dir = await tempProject(cleaner.dirs);
    await writeFile(join(dir, '.env'), 'DOCKER_NETWORK=quickstart\n');
    const project = readProject(dir, { SPLICE_VERSION: '0.9.0' });
    expect(project.settings.splice).toBe('0.9.0');
    expect(project.settings.localnetDir).toBe(join(dir, '.cache', 'splice-0.9.0', 'localnet'));
  });

  test('explicit LOCALNET_DIR overrides the Makefile default', async () => {
    const dir = await tempProject(cleaner.dirs);
    const project = readProject(dir, { LOCALNET_DIR: '/offline/localnet' });
    expect(project.settings.localnetDir).toBe('/offline/localnet');
    expect(project.settings.localnetDirExplicit).toBe(true);
    expect(readProject(dir, {}).settings.localnetDirExplicit).toBe(false);
  });

  test('takes LOCALNET_DIR literally and resolves it against the checkout', async () => {
    const dir = await tempProject(cleaner.dirs, `LOCALNET_DIR=${'$'}{HOME}/localnet\n`);
    expect(readProject(dir, {}).settings.localnetDir).toBe(join(dir, `${'$'}{HOME}`, 'localnet'));
    const shell = await tempProject(cleaner.dirs);
    expect(readProject(shell, { LOCALNET_DIR: 'vendor/localnet' }).settings.localnetDir).toBe(
      join(shell, 'vendor', 'localnet'),
    );
  });

  test('leaves SPLICE_VERSION empty when .env does not set it', async () => {
    const dir = await tempProject(cleaner.dirs);
    await writeFile(join(dir, '.env'), 'DOCKER_NETWORK=quickstart\n');
    expect(readProject(dir, {}).settings.splice).toBe('');
    expect(readProject(dir, {}).settings.localnetDir).toBe(
      join(dir, '.cache', 'splice-', 'localnet'),
    );
  });
});
