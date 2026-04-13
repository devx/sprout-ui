# Sprout UI

Operational web UI for Sprout bare-metal lifecycle management.

This repo is a Bun-based TanStack Start app on the Solid 2 beta stack. The UI now uses a server-side OpenID Connect session with HTTP-only cookies and a same-origin backend-for-frontend proxy at `/api/sprout/*`.

## Stack

- Bun
- TanStack Start `2.0.0-beta.12`
- Solid `solid-js@2.0.0-beta.6`
- TanStack Router and TanStack Query
- `openapi-typescript` + `openapi-fetch`
- `openid-client` for OIDC discovery and authorization code flow
- MSW for transport-level mocks in development
- Playwright for browser E2E

## Current Product Scope

- `/overview`
- `/sites`
- `/sites/$siteId`
- `/machines`
- `/machines/$machineId`
- `/workflows`
- `/workflows/$workflowId`
- `/login`
- `/auth/login`
- `/auth/callback`
- `/logout`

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

## Auth Model

- Browser access to `/_app/*` routes is protected by TanStack Router `beforeLoad` guards.
- The browser never stores Sprout bearer tokens in `sessionStorage`.
- The server stores OIDC-derived access and refresh tokens in an HTTP-only session cookie.
- Browser API traffic goes to `/api/sprout/*`.
- The server-side proxy reads the session, injects the upstream bearer token, and forwards requests to Sprout.
- MSW still works in local development because the browser talks to same-origin routes.

The OIDC client uses Authorization Code + PKCE and OIDC discovery. Rauthy is the primary local provider. Keycloak should work as a compatibility target with env-only changes. Kanidm is expected to work once the issuer metadata and client setup match its stricter defaults.

## Requirements

- Bun `1.2+`
- A modern browser
- Podman for local Rauthy and Playwright OIDC verification

## Install

```sh
bun install
```

## Runtime Configuration

Public browser config:

```sh
VITE_SPROUT_USE_MOCKS=true
```

Server-side config:

```sh
SPROUT_API_BASE_URL=http://localhost:8080
AUTH_SESSION_SECRET=replace-with-a-long-random-secret
OIDC_ISSUER_URL=https://localhost:9443/auth/v1/
OIDC_CLIENT_ID=sprout-ui
OIDC_CLIENT_SECRET=replace-with-provider-client-secret
OIDC_SCOPES="openid profile email"
OIDC_REDIRECT_URI=http://localhost:3101/auth/callback
OIDC_POST_LOGOUT_REDIRECT_URI=http://localhost:3101/login
```

Defaults when unset:

- `SPROUT_API_BASE_URL`: `http://localhost:8080`
- `VITE_SPROUT_USE_MOCKS`: `true`
- `OIDC_SCOPES`: `openid profile email`
- `OIDC_REDIRECT_URI`: `http://localhost:3000/auth/callback`
- `OIDC_POST_LOGOUT_REDIRECT_URI`: `http://localhost:3000/login`

Minimum required auth env:

- `AUTH_SESSION_SECRET`
- `OIDC_ISSUER_URL`
- `OIDC_CLIENT_ID`

Recommended local `.env.local` for manual provider testing:

```sh
SPROUT_API_BASE_URL=http://localhost:8080
VITE_SPROUT_USE_MOCKS=true
AUTH_SESSION_SECRET=sprout-session-secret-for-local-oidc-testing-123456
OIDC_ISSUER_URL=https://localhost:9443/auth/v1/
OIDC_CLIENT_ID=sprout-ui
OIDC_CLIENT_SECRET=sproutuilocalsecret000000000000000000000000000000000000000000000
OIDC_REDIRECT_URI=http://localhost:3101/auth/callback
OIDC_POST_LOGOUT_REDIRECT_URI=http://localhost:3101/login
```

## Running The Dev Site

Default dev server:

```sh
bun run dev
```

OIDC-focused local dev server with the expected Rauthy defaults:

```sh
bun run dev:oidc
```

That script sets `NODE_TLS_REJECT_UNAUTHORIZED=0` for the local self-signed Rauthy certificate only.

The app runs at [http://localhost:3000](http://localhost:3000).
The isolated OIDC dev script runs at [http://localhost:3101](http://localhost:3101).

Important notes:

- Protected application routes redirect to `/login` when no authenticated session exists.
- In mock mode, the browser still uses MSW for `/api/sprout/*`.
- In real API mode, the BFF forwards to `SPROUT_API_BASE_URL`.
- If auth env is incomplete, the login and session-required screens surface the configuration error.

## Local Rauthy

The repo includes a local Rauthy stack and deterministic bootstrap data:

- compose file: [dev/rauthy/compose.yaml](dev/rauthy/compose.yaml)
- client bootstrap: [dev/rauthy/bootstrap/clients.json](dev/rauthy/bootstrap/clients.json)
- user bootstrap: [dev/rauthy/bootstrap/users.json](dev/rauthy/bootstrap/users.json)

Start the provider:

```sh
bun run rauthy:up
```

Stop it:

```sh
bun run rauthy:down
```

Then start the app:

```sh
bun run dev:oidc
```

Manual login flow:

1. Open [http://localhost:3101/login](http://localhost:3101/login).
2. Click `Continue with OIDC`.
3. Authenticate against the local provider.
4. Confirm you are redirected back into the protected route.
5. Use `Sign out` to verify logout and session cleanup.

## Development Modes

### Mock mode

This is the default local path.

- The browser talks to `/api/sprout/*`
- MSW intercepts those same-origin requests
- The UI consumes the same typed API shapes as real mode
- Seeded data includes healthy and degraded sites, machine lifecycle coverage, workflows, approvals, policy decisions, and evidence

### Real API mode

Use real mode when you want the BFF to hit a live Sprout backend:

```sh
VITE_SPROUT_USE_MOCKS=false bun run dev
```

Or set it in `.env.local`:

```sh
VITE_SPROUT_USE_MOCKS=false
SPROUT_API_BASE_URL=http://localhost:8080
```

Important backend dependency:

- Sprout, or a gateway in front of it, must trust the issuer, audience, and scopes of the chosen IdP.
- If Sprout cannot validate provider-issued access tokens directly, the BFF needs a token-exchange step before calling the upstream API.

## Useful Commands

Run the dev server:

```sh
bun run dev
```

Run the OIDC dev server:

```sh
bun run dev:oidc
```

Run unit and integration tests:

```sh
bun run test
```

Run Playwright E2E:

```sh
bun run test:e2e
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
- BFF proxy: [src/routes/api/sprout/$.tsx](src/routes/api/sprout/$.tsx)
- auth server implementation: [src/lib/auth.server.ts](src/lib/auth.server.ts)
- session query provider: [src/lib/session.tsx](src/lib/session.tsx)
- mock handlers: [src/mocks/handlers.ts](src/mocks/handlers.ts)
- workflow walkthroughs: [docs/workflows/README.md](docs/workflows/README.md)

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

Then start the app again.

### The app redirects to `/login` and stays there

Check these first:

- `AUTH_SESSION_SECRET`, `OIDC_ISSUER_URL`, and `OIDC_CLIENT_ID` are set
- the provider is reachable at `OIDC_ISSUER_URL`
- the configured redirect URI matches the OIDC client
- the browser accepted the session cookie

### The login screen shows an auth configuration error

The server-side OIDC env is incomplete or invalid. Start with the minimum required keys and verify the issuer URL exposes discovery metadata.

### `bun run rauthy:up` fails with a `podman` or port binding error

Podman is required for the bundled Rauthy workflow and Playwright OIDC verification. Make sure `podman` and `podman compose` are available on `PATH`, and that ports `9443` and `3101` are not already in use.

### The app loads but upstream queries fail in real mode

Check these first:

- `SPROUT_API_BASE_URL` points at the correct backend
- Sprout trusts the configured OIDC issuer and client audience
- the authenticated user actually has the scopes and roles expected by the backend

## Verification Status

Current repo verification commands:

```sh
bunx tsc --noEmit
bun run test
bun run build
```

Browser OIDC verification:

```sh
bun run rauthy:up
bun run test:e2e
```

The browser flow depends on Podman because the bundled local IdP is Rauthy.
