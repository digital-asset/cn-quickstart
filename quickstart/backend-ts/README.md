# TypeScript backend

TypeScript backend scaffold for the CN Quickstart licensing application, running on
Node.js with [Elysia](https://elysiajs.com). Currently under development: it serves
`GET /health` and its generated API documentation, and nothing else yet.

The Java backend in [`../backend`](../backend) stays the default. Quickstart does not
start this backend, so run it by hand as described below.

## Local development

Use the Node.js version in [`.nvmrc`](../../.nvmrc) and the pnpm version in the
`packageManager` field of the root `package.json`. Install the dependencies from the
repository root:

```bash
pnpm install --frozen-lockfile
```

Start the backend with automatic restarts when source files change:

```bash
cd quickstart/backend-ts
pnpm run dev
```

To start without watching files:

```bash
pnpm run start
```

The server defaults to port `8081`. Set `PORT` to override it, or copy `.env.example` to
`.env`, which both commands load when it exists:

```bash
PORT=8082 pnpm run start
```

Stop either command with `Ctrl+C`.

Check that it runs:

```bash
curl http://localhost:8081/health
```

The response is `{"status":"ok"}`.

## API documentation

Outside production, the backend serves the OpenAPI document at `/openapi/json` and the
Scalar UI at `/openapi`. Set `NODE_ENV=production` to turn them off, or
`API_DOCS_ENABLED=true` to keep them on. Any other value of `API_DOCS_ENABLED` turns
them off.

## Build and checks

Run these commands from `quickstart/backend-ts`:

| Command                | Purpose                                               |
| ---------------------- | ----------------------------------------------------- |
| `pnpm run build`       | Check types. Node.js runs the TypeScript source.      |
| `pnpm run test`        | Run the Vitest tests.                                 |
| `pnpm run typecheck`   | Check TypeScript without generating files.            |
| `pnpm run lint`        | Check lint rules, formatting, and imports with Biome. |
| `pnpm run lint:fix`    | Apply Biome's safe fixes.                             |
| `pnpm run format`      | Format files.                                         |
| `pnpm run format:check` | Check formatting without modifying files.             |
