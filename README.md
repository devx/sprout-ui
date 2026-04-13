# Sprout UI

Operational web UI for Sprout bare-metal lifecycle management.

This repo is a Bun-based TanStack Start app on the Solid 2 beta stack. It renders the approved Sprout overview, sites, machines, and workflows surfaces, uses OpenAPI-generated types from `openapi/openapi.yaml`, and defaults to MSW-backed mocks in local development.

## Stack

- Bun
- TanStack Start `2.0.0-beta.12`
- Solid `solid-js@2.0.0-beta.6`
- Solid web runtime `@solidjs/web@2.0.0-beta.6`
- TanStack Router and TanStack Query
- `openapi-typescript` + `openapi-fetch`
- MSW for transport-level mocks in development

## Current Product Scope

- `/overview`
- `/sites`
- `/sites/$siteId`
- `/machines`
- `/machines/$machineId`
- `/workflows`
- `/workflows/$workflowId`

Implemented write flows in this slice:

- `createSite`
- machine workflow actions:
  - `commission`
  - `provision`
  - `image`
  - `power-on`
  - `power-off`
  - `power-cycle`
  - `boot-source`
  - `release`
- day-2 executions through `/v1/action-executions`

Login is intentionally deferred. The app assumes an existing bearer token in browser session storage.

## Requirements

- Bun `1.2+`
- A modern browser

## Install

```sh
bun install
```

## Runtime Configuration

The app reads two Vite runtime variables:

```sh
VITE_SPROUT_API_BASE_URL=http://localhost:8080
VITE_SPROUT_USE_MOCKS=true
```

Defaults when unset:

- `VITE_SPROUT_API_BASE_URL`: `http://localhost:8080`
- `VITE_SPROUT_USE_MOCKS`: `true`

Recommended local `.env.local`:

```sh
VITE_SPROUT_API_BASE_URL=http://localhost:8080
VITE_SPROUT_USE_MOCKS=true
```

Behavior:

- `VITE_SPROUT_USE_MOCKS=true`: the UI uses MSW mocks in the browser, so you do not need a live Sprout API to explore the app
- `VITE_SPROUT_USE_MOCKS=false`: the UI calls the real API at `VITE_SPROUT_API_BASE_URL`

## Running The Dev Site

Start the dev server with:

```sh
bun run dev
```

The app runs at [http://localhost:3000](http://localhost:3000).

Important notes:

- Development defaults to mocks, so the app is usable locally without the real backend
- The app still requires a browser session token before protected queries run
- The token gate appears after hydration if `sessionStorage["sprout.auth.token"]` is missing

## Providing A Token

Session storage key:

```txt
sprout.auth.token
```

You have two ways to provide it.

### 1. Use the token screen

1. Open [http://localhost:3000](http://localhost:3000)
2. Paste a bearer token into the token screen
3. Click `Save token`

### 2. Set it manually in the browser console

```js
sessionStorage.setItem('sprout.auth.token', 'dev-token')
location.reload()
```

To clear it:

```js
sessionStorage.removeItem('sprout.auth.token')
location.reload()
```

Token guidance:

- In mock mode, any non-empty string is enough
- In real API mode, use a valid Sprout bearer token
- The token is stored only for the current browser session

## Development Modes

### Mock mode

This is the default local path.

- MSW intercepts browser requests
- the UI consumes the same typed API shapes as real mode
- seeded data includes healthy and degraded sites, machine lifecycle coverage, workflows, approvals, policy decisions, and evidence

### Real API mode

Use real mode when you want to hit a live Sprout backend:

```sh
VITE_SPROUT_USE_MOCKS=false bun run dev
```

Or set it in `.env.local`:

```sh
VITE_SPROUT_USE_MOCKS=false
VITE_SPROUT_API_BASE_URL=http://localhost:8080
```

## Useful Commands

Run the dev server:

```sh
bun run dev
```

Run tests:

```sh
bun run test
```

Run a production build:

```sh
bun run build
```

Run a strict typecheck:

```sh
bunx tsc --noEmit
```

Regenerate OpenAPI types:

```sh
bun run codegen:openapi
```

## Project References

- API contract: [openapi/openapi.yaml](openapi/openapi.yaml)
- generated schema: [src/api/generated/schema.ts](src/api/generated/schema.ts)
- typed API layer: [src/api/sprout.ts](src/api/sprout.ts)
- mock handlers: [src/mocks/handlers.ts](src/mocks/handlers.ts)
- runtime env parsing: [src/lib/env.ts](src/lib/env.ts)
- session/token logic: [src/lib/session.tsx](src/lib/session.tsx)

## Troubleshooting

### `bun run dev` fails with `EADDRINUSE ... 42069`

TanStack Devtools opens an event bus on port `42069`. If another Vite dev server is already running, startup can fail before the app binds `3000`.

Find the process:

```sh
lsof -nP -iTCP:42069 -sTCP:LISTEN
```

Stop it:

```sh
kill <PID>
```

Then start the app again:

```sh
bun run dev
```

### The app loads but stays on the token-required screen

The token is missing from `sessionStorage["sprout.auth.token"]`.

Fix it by either:

- pasting a token into the UI
- setting it manually in the browser console

### The app loads but queries fail

Check these first:

- `VITE_SPROUT_USE_MOCKS` is set how you expect
- `VITE_SPROUT_API_BASE_URL` points at the correct backend in real mode
- the browser session contains a valid token in real mode

## Verification Status

Current repo verification commands:

```sh
bunx tsc --noEmit
bun run test
bun run build
```

These should all pass on the current Solid 2 beta stack.
