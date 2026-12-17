// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';

test('GET /health returns OK as JSON', async () => {
  const app = createApp();
  const response = await app.handle(new Request('http://localhost/health'));

  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain('application/json');
  expect(await response.json()).toEqual({ status: 'ok' });
});
