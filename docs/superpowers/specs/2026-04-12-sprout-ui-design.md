# Sprout UI Design Spec

## Status

- Status: Approved design, ready for implementation planning
- Date: 2026-04-12
- Product: Sprout UI
- Scope: Phase 1 and Phase 2 routes for the Sprout web application

## Goal

Build the first operational Sprout UI as a TanStack Start Solid v2 application that reflects the site-first product model, uses the real Sprout API contract, and remains usable in development through contract-aligned mocks.

This first cut includes:

- app shell
- `/overview`
- `/sites`
- `/sites/$siteId`
- `/machines`
- `/machines/$machineId`
- `/workflows`
- `/workflows/$workflowId`

This first cut explicitly excludes:

- real login flow
- audit and policies routes
- saved views
- advanced operator accelerators
- site-scoped child routes such as `/sites/$siteId/machines`, `/sites/$siteId/workflows`, and `/sites/$siteId/audit`
- UI-defined workflow semantics that are not represented by the API

## Inputs

This design is derived from:

- `docs/sprout-web-product-spec.md`
- `docs/sprout-ux-ui-design-strategy.md`
- `openapi/openapi.yaml`
- TanStack blog guidance for Solid 2 beta support in Start, Router, and Query, published April 10, 2026: [Solid 2.0 Beta Support in TanStack Router, Start, and Query](https://tanstack.com/blog/tanstack-start-solid-v2)

## Product Direction

Sprout is a site-first operations product for distributed physical infrastructure. The UI must make execution boundaries legible, keep evidence adjacent to action, and preserve shareable investigation context in the URL.

The product should feel like an operational control surface rather than a generic admin console. Global surfaces compare posture. Site surfaces operationalize. Detail views explain authoritative truth, observed state, recent evidence, and the next safe action.

## Technical Baseline

## Framework and Runtime

- Runtime and package manager: `bun`
- App framework: `@tanstack/solid-start@^2.0.0-beta.12`
- Routing: `@tanstack/solid-router@^2.0.0-beta.11`
- Router devtools: `@tanstack/solid-router-devtools@^2.0.0-beta.8`
- Solid core: `solid-js@^2.0.0-beta.5`
- Solid web: `@solidjs/web@^2.0.0-beta.5`
- Solid Vite plugin: `vite-plugin-solid@^3.0.0-next.4`
- Server state: `@tanstack/solid-query@^6.0.0-beta.3`
- Query devtools: `@tanstack/solid-query-devtools@^6.0.0-beta.3`
- Router SSR query integration: `@tanstack/solid-router-ssr-query@^2.0.0-beta.12`

These versions should be pinned during the first delivery slice to avoid drift while Solid 2 remains in beta.

## Supporting Libraries

- TanStack Table for dense operational tables
- TanStack Virtual for large tables and event streams where row counts justify virtualization
- MSW for local mock transport
- Vitest and Testing Library for unit, route, and integration testing
- Zod for search-param validation and normalization if TanStack route validation alone is not sufficient

## Architecture Principles

- The UI is a thin operational client over stable backend resources.
- Route state that must survive refresh, navigation, and handoff belongs in the URL.
- Server truth belongs in TanStack Query.
- Ephemeral UI behavior belongs in local state.
- The web tier may reshape data for display, but it must not invent new domain semantics.
- Actions must remain explicit about scope, consequence, attribution, and evidence.

## Resource Alignment

The UI must align directly to backend resources and actions defined in the API contract:

- sites
- machines
- workflows
- agents
- audit events
- approvals
- action executions
- policy decisions

This release focuses on the product areas that best express those resources:

- fleet posture
- site execution boundaries
- machine lifecycle operations
- delegated workflow visibility

## Authentication and Session Model

Real login is deferred. The application assumes an existing bearer token and API base URL are available in client-side configuration.

## Rules

- The app reads the API base URL from runtime config.
- The app reads the bearer token from `sessionStorage`.
- Protected data queries remain disabled until client hydration completes and a token is available.
- If the token is missing, the app renders a dedicated token-required screen instead of a fake login form.
- No SSR path should assume authenticated data is available when the token exists only in browser session storage.

This model is intentionally minimal and is a temporary integration boundary, not a long-term auth design.

## Route Architecture

Use TanStack Router file-based routing.

```text
src/routes/
  __root.tsx

  _app.tsx
  _app/index.tsx

  _app/overview.tsx

  _app/sites/
    index.tsx
    $siteId/
      route.tsx
      index.tsx

  _app/machines/
    index.tsx
    $machineId.tsx

  _app/workflows/
    index.tsx
    $workflowId.tsx
```

## Route Responsibilities

### `__root.tsx`

Owns:

- document shell
- query client provider
- router provider
- app-wide theme tokens
- global error boundary
- not-found boundary
- development-only router and query devtools

### `_app.tsx`

Owns:

- authenticated application shell
- hydration gate
- token-required gate
- primary navigation rail
- breadcrumb and route context bar
- global freshness and environment indicators
- route outlet

### `_app/sites/$siteId/route.tsx`

Owns the site boundary shell:

- site identity
- trust state
- readiness summary
- active blockers
- site-local navigation context
- child outlet for site detail surfaces

For this release, site detail remains a single page under `/sites/$siteId`. Site-scoped machine and workflow exploration links into the global `/machines` and `/workflows` routes with `siteId` preserved in URL search state rather than introducing nested child routes in Phase 1 and Phase 2.

## URL and State Ownership

## URL State

The URL owns shareable operational context:

- filters
- sort
- pagination
- time range
- view mode
- selected evidence focus
- selected workflow focus where relevant

Each route must define a typed search schema and normalize invalid parameters into canonical values.

## Query State

TanStack Query owns:

- resource fetching
- freshness state
- background refetch state
- mutation state tied to API resources
- invalidation after actions

## Local State

Local component state owns only transient UI:

- drawer visibility
- confirmation modal visibility
- hovered rows
- inline expansion
- unsaved form fields

The same filter or scope value must never be mirrored into multiple primary owners.

## Search Schema Direction

Initial search parameter contracts:

- `/overview`
  - `view`
  - `status`
  - `trust`
  - `sort`
  - `period`
- `/sites`
  - `q`
  - `status`
  - `trust`
  - `readiness`
  - `sort`
  - `page`
- `/machines`
  - `siteId`
  - `state`
  - `power`
  - `q`
  - `sort`
  - `page`
- `/workflows`
  - `siteId`
  - `status`
  - `type`
  - `q`
  - `sort`
  - `page`

Canonical defaults should be written back into the URL rather than inferred invisibly.

## API Integration Design

## Contract Strategy

The API layer should be contract-first and generated from `openapi/openapi.yaml`.

Implementation shape:

- generated request and schema types
- a thin fetch client with bearer token injection
- resource-focused modules for API calls
- page-level query hooks that compose API resources into UI-ready data

The fetch layer must stay close to the OpenAPI contract so drift is obvious and cheap to correct.

## Resource Modules

Organize API access by domain resource:

- `api/sites`
- `api/machines`
- `api/workflows`
- `api/agents`
- `api/audit`
- `api/actions`
- `api/approvals`
- `api/policy`

These modules are responsible for request construction and basic response typing, not page presentation concerns.

## Query Composition

Page-level query helpers may combine resources for display:

- overview may combine sites, site health, workflows, and agents
- site detail may combine site, health, machines, workflows, and audit summaries
- machine detail may combine machine, workflows, action executions, evidence, and audit
- workflow detail may combine workflow, workflow events, evidence, and related resource lookups

These helpers may reshape data for presentation but must not create new workflow truth or UI-only lifecycle states.

## Mock Strategy

The app must support real API contract usage with mocks behind the same client interface.

## Rules

- Mocking is a transport concern, not a second API design.
- The UI must not branch on "real versus mock" data structure.
- Local development should be able to run with mocked responses for all Phase 1 and Phase 2 surfaces.
- Mock data must be cross-linked and operationally realistic.

## Mock Dataset Requirements

Seed mock scenarios that cover:

- healthy and degraded sites
- trusted and impaired agents
- sites that are ready, blocked, or degraded
- machines in discovered, commissioning, ready, provisioning, provisioned, maintenance, releasing, failed, and retired states
- workflows in pending, running, succeeded, failed, and cancelled states
- machine power states including unknown, on, off, and cycling
- approvals, action executions, and evidence records for risky actions
- recent audit trails with attribution

The mock dataset should be designed to make the product narrative visible, not merely to satisfy schemas.

## UI Composition

## Visual System

Sprout should look like an infrastructure operations surface:

- blue family for infrastructure framing and site boundaries
- green family for trusted, ready, and authoritative states
- amber and red for degraded, blocked, and failed states
- restrained neutral slates for base surfaces

Use CSS custom properties for all major tokens from the first implementation.

Typography should use:

- a distinctive display face for route titles and major posture values
- a highly legible sans-serif for dense operational labels, tables, and timelines

The design should avoid generic SaaS card grids. Priority surfaces should be built from layout bands, tables, split panes, status strips, timelines, and evidence drawers.

## Shell

The application shell should include:

- a left navigation rail with the Sprout mark and core routes
- a top context bar with breadcrumbs, scoped site context, and freshness state
- a wide operational content area rather than a centered marketing container
- persistent framing so the product feels stable as route content changes

## Motion

Motion should be restrained and structural:

- subtle page-enter reveal for route content
- noticeable but calm transitions for state changes
- consistent drawer and panel motion for evidence and actions

Motion should clarify hierarchy and investigation depth, never act as decoration.

## Page Contracts

## `/overview`

Purpose:

- compare fleet posture quickly
- identify sites needing intervention
- show workflow pressure and trust degradation

Primary layout:

- posture summary band
- dense comparison table as the default primary surface
- secondary exception and activity panels

Primary answers:

- which sites are healthy
- which sites are degraded or blocked
- where active work is happening
- which site needs attention now

## `/sites`

Purpose:

- present site inventory as operational boundaries, not generic records

Primary layout:

- dense sortable table with trust, readiness, agent health, workflow pressure, exceptions, and last confirmed time
- compact filter controls with URL-backed state

## `/sites/$siteId`

Purpose:

- make a single site understandable as an execution boundary
- keep evidence and actions in the same frame

Primary layout:

- persistent site header with identity, trust, readiness, blockers, and last confirmed state
- posture band for immediate safety and readiness
- operational modules for services, cache, machine distribution, and active workflows
- recent evidence and event surfaces without losing site context

## `/machines`

Purpose:

- provide dense inventory visibility with site context preserved

Primary layout:

- dense machine table with lifecycle, power, site, hostname, and hardware identifiers
- filters for site, lifecycle, power, and search

## `/machines/$machineId`

Purpose:

- make machine truth, site placement, recent evidence, and next safe action obvious

Primary layout:

- identity and status header
- authoritative versus observed framing
- evidence-adjacent action panel
- recent workflow history
- recent audit and evidence summary

## `/workflows`

Purpose:

- understand queue pressure, active work, and failures across sites

Primary layout:

- primary workflow table with status, type, site, machine, operator, agent, and timing
- secondary failure concentration and active queue support surfaces

## `/workflows/$workflowId`

Purpose:

- reconstruct delegated execution from intent through evidence

Primary layout:

- timeline-first view
- clear segmentation of intent, delegation, local execution, evidence return, and final authoritative state
- linked machine and site context nearby

## Component Strategy

The component model should favor small, testable, domain-shaped units:

- shell and navigation components
- status chips and freshness indicators
- posture summary modules
- dense data tables
- evidence drawers
- activity and workflow timelines
- action confirmation surfaces
- route-scoped empty and error states

Each unit should have one clear responsibility and communicate through explicit props and typed data contracts.

## Error and Empty State Strategy

Every operational failure surface should answer:

- what failed
- where it failed
- whether current data is still authoritative
- what the operator can safely do next

Empty states should remain domain-specific. They should never look like generic missing-data placeholders if the route can explain why no records exist or what prerequisite is missing.

## Testing Strategy

Implementation should begin with TDD after planning is complete.

## Required Test Layers

- unit tests for search param validation and normalization
- unit tests for status mapping and data-shaping helpers
- route and component tests for token-required and hydrated-shell states
- route and component tests for major layout contracts on overview, site detail, machine detail, and workflow detail
- mocked integration tests covering real query flows through MSW

## High-Value First Tests

- `_app` blocks protected queries until token hydration completes
- `_app` renders the token-required state when no session token exists
- route search schemas normalize invalid params into canonical URLs
- overview query composition maps multi-resource API data into correct posture summaries
- site detail preserves site context while rendering posture, services, workflows, and evidence
- machine detail keeps risky actions adjacent to evidence and authoritative state
- workflow detail separates intent, delegation, execution, evidence, and completion

## Delivery Order

Implementation should proceed in this order:

1. scaffold TanStack Start Solid v2 app on `bun`
2. install and pin the approved dependency matrix
3. build config, token gate, generated types, and fetch client
4. add mock transport and realistic seeded data
5. implement shell, route tree, and search-schema infrastructure
6. implement `/overview`, `/sites`, and `/sites/$siteId`
7. implement `/machines` and `/machines/$machineId`
8. implement `/workflows` and `/workflows/$workflowId`
9. verify behavior against the product spec and design strategy

## Non-Goals

This release must not become:

- a generic CRUD admin shell
- a card-heavy dashboard that hides comparison density
- a UI that invents new lifecycle semantics
- a fake-auth experience that implies a finished login model
- an SSR data path that assumes browser-only tokens are available on the server

## Risks and Controls

- Solid 2 beta churn
  - Control: pin the version matrix from the TanStack guidance and avoid opportunistic upgrades during the first slice
- Contract gaps between current API and desired view composition
  - Control: keep composition helpers thin and isolated so API changes are localized
- Mock drift from real backend behavior
  - Control: derive mocks from the same generated types and endpoint shapes as production calls
- Overbuilding the design system before shipping operational pages
  - Control: focus first on route contracts, tables, status language, and evidence surfaces

## Implementation Readiness

This design is ready for implementation planning once the written spec is reviewed and accepted. The first implementation plan should preserve TDD, keep route and API boundaries explicit, and treat the API contract as the source of truth for domain behavior.
