// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { openapi } from '@elysiajs/openapi';

/** Serves the OpenAPI document at `/openapi/json` and the Scalar UI at `/openapi`. */
export function createApiDocumentation() {
  return openapi({
    scalar: { version: '1.75.1' },
    documentation: {
      info: {
        title: 'CN Quickstart Backend API',
        version: '0.0.0',
        description: 'HTTP API for the CN Quickstart licensing application.',
      },
      tags: [{ name: 'System', description: 'Server health and operational endpoints.' }],
    },
  });
}
