// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { expect, test } from 'vitest';
import { loadConfig } from '../src/config/env.ts';

test('PORT defaults to 8081 and accepts only an integer from 1 to 65535', () => {
  expect(loadConfig({}).port).toBe(8081);
  expect(loadConfig({ PORT: '8082' }).port).toBe(8082);

  for (const port of ['', 'abc', '8081x', '0', '1.5', '70000']) {
    expect(() => loadConfig({ PORT: port })).toThrow('PORT must be an integer between 1 and 65535');
  }
});

test('API docs follow NODE_ENV unless API_DOCS_ENABLED is set', () => {
  expect(loadConfig({}).apiDocsEnabled).toBe(true);
  expect(loadConfig({ NODE_ENV: 'production' }).apiDocsEnabled).toBe(false);
  expect(loadConfig({ NODE_ENV: 'production', API_DOCS_ENABLED: 'true' }).apiDocsEnabled).toBe(
    true,
  );
  expect(loadConfig({ API_DOCS_ENABLED: 'false' }).apiDocsEnabled).toBe(false);
  expect(loadConfig({ API_DOCS_ENABLED: 'TRUE' }).apiDocsEnabled).toBe(false);
});
