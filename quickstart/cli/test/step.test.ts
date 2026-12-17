// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { describe, expect, test } from 'vitest';
import { formatDuration } from '../src/lib/step.ts';

describe('formatDuration', () => {
  test('rounds across the minute boundary before choosing a unit', () => {
    expect(formatDuration(59940)).toBe('59.9 s');
    expect(formatDuration(59960)).toBe('1m 0s');
    expect(formatDuration(119600)).toBe('2m 0s');
    expect(formatDuration(0)).toBe('0.0 s');
  });
});
