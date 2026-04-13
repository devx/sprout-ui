# Sprout Web Product Spec

## TanStack + Solid 2.0 Baseline

## Document Status

* **Status:** Engineering-ready product specification
* **Date:** 2026-04-12
* **Audience:** Product, engineering, design
* **Scope:** Sprout web application
* **Baseline:** TanStack Start + TanStack Router + TanStack Query + TanStack Table + TanStack Virtual on Solid 2.0

## 1. Technical Baseline

This spec assumes **TanStack Start** as the Solid app shell. Start relies on **TanStack Router** and adds full-document SSR, streaming, server/API routes, server functions, middleware/context, and full-stack bundling. TanStack Router recommends **file-based routing**, supports nested and pathless layouts, route loaders, automatic prefetching, and treats search params as first-class, type-safe state. **Solid Query** is the first-class Solid adapter for TanStack Query. **TanStack Table** should be paired with **TanStack Virtual** for large tables and timelines because Table does not ship with virtualization built in. TanStack Router, Start, and Query now support the **Solid 2.0 beta**, so the project should pin a known-good version matrix and freeze it through the first shipped operational slice. ([TanStack][1])

### Baseline stack

* **App framework:** TanStack Start
* **Routing:** TanStack Router, file-based
* **Server state:** TanStack Query
* **Tables and dense grids:** TanStack Table
* **Large lists and event streams:** TanStack Virtual
* **Forms:** TanStack Form only where typed validation is useful; not required for every CRUD surface
* **Styling / component system:** implementation choice, but all major state-heavy surfaces must remain headless enough to express Sprout’s domain model cleanly

### Architecture intent

The web app is a **thin operational client** over stable platform APIs.

That means:

* no UI-only workflow states
* no UI-only domain models
* no server-function orchestration that duplicates control-plane logic
* no “wizard” abstractions that hide execution boundaries the backend cannot represent

### Server-side usage rule

Use TanStack Start server functions and server/API routes only where they add real value:

* session/auth integration
* secure token exchange
* request signing
* response shaping for UI convenience
* light aggregation when it does not invent new domain semantics

Do **not** move lifecycle orchestration, workflow truth, or trust decisions into the web tier.

---

## 2. Product Model and Resource Alignment

The UI must map directly to these stable backend resources:

* `sites`
* `machines`
* `workflows`
* `agents`
* `audit-events`
* `policies / access rules`

The UI interaction model remains:

`overview -> boundary -> object -> evidence -> action`

Sprout is a **site-first** product. Global views summarize. Site routes operationalize.

---

## 3. State Ownership Model

This is the core implementation rule.

### 3.1 URL state

Put state in the URL when it should survive:

* refresh
* back/forward navigation
* deep-linking
* operator handoff
* shared investigation context

URL state includes:

* filters
* sort
* pagination
* time range
* selected comparison mode
* deep-linked evidence panel
* focused event or workflow within an investigation flow

### 3.2 Query cache state

Put state in TanStack Query when it represents:

* server truth
* cached server truth
* background refresh state
* mutation state tied to API resources

Query cache includes:

* overview posture data
* site status
* machine detail
* workflow detail
* audit streams
* readiness summaries
* workflow pressure counts

### 3.3 Local UI state

Keep state local when it is transient and not worth sharing:

* drawer open/close for non-shareable panels
* confirmation modal visibility
* hover state
* row focus
* temporary inline expansion
* unsaved form input
* optimistic transitional microstate that should not be bookmarkable

### 3.4 Hard rule

A state value may live in only **one primary owner**:

* URL for shareable route context
* Query for server state
* local state for ephemeral UI

Do not mirror the same filter set into both URL and component store.

---

## 4. Route Architecture

### 4.1 Routing conventions

Use **TanStack Router file-based routing**. File-based routing is the recommended path, `__root.tsx` is the required root route, `$` denotes dynamic params, and `_` denotes pathless layout routes. ([TanStack][2])

### 4.2 Route tree

```text
src/routes/
  __root.tsx

  login.tsx

  _app.tsx
  _app/index.tsx                    -> redirect to /overview

  _app/overview.tsx

  _app/sites/
    index.tsx
    $siteId/
      route.tsx
      index.tsx
      machines.tsx
      workflows.tsx
      audit.tsx

  _app/machines/
    index.tsx
    $machineId.tsx

  _app/workflows/
    index.tsx
    $workflowId.tsx

  _app/audit.tsx

  _app/policies/
    index.tsx
    roles.tsx
    approvals.tsx
```

### 4.3 Layout route responsibilities

#### `__root.tsx`

Owns:

* document shell
* query client provider
* top-level error boundary
* not-found boundary
* router provider
* global theme / tokens / layout frame bootstrap

#### `_app.tsx`

Owns:

* authenticated application shell
* primary navigation
* breadcrumb region
* top-level pending indicator
* toast / mutation feedback region
* route outlet

Use route-level auth protection here. TanStack Router’s `beforeLoad` is the correct place for access checks and redirects. ([TanStack][3])

#### `_app/sites/$siteId/route.tsx`

Owns the **site shell**:

* persistent site header
* site status strip
* site sub-navigation
* current site scope badge
* outlet for site child routes

This route is responsible for validating:

* site existence
* site access permission
* site context hydration for child routes

### 4.4 Redirect rules

* `/` redirects to `/overview`
* unauthenticated access redirects to `/login`
* invalid site, machine, or workflow detail routes resolve through not-found, not blank state
* invalid search params are normalized and rewritten to canonical URL form

---

## 5. Route-Level Data Loading Rules

### 5.1 Route `beforeLoad`

Use `beforeLoad` for:

* auth checks
* route-scoped access checks
* simple route guards
* redirect decisions

Do not fetch heavy business data in `beforeLoad`.

### 5.2 Route `loader`

Use route loaders for:

* param validation
* canonical breadcrumb context
* critical above-the-fold prefetch
* SSR-first page data hydration

### 5.3 Component queries

Use TanStack Query inside page modules for:

* subordinate panels
* lists and tables
* polling / freshness management
* detail side panels
* continuously updating workflow and audit content

### 5.4 Prefetching

Prefetch detail routes and critical detail queries from:

* table row hover
* keyboard row focus
* obvious drill-down links
* site child navigation

Do not prefetch everything indiscriminately.

---

## 6. Shared Query Key Conventions

Normalize all search/filter objects before they reach query keys.

### Query key patterns

* `['overview', normalizedSearch]`
* `['sites', normalizedSearch]`
* `['site', siteId]`
* `['site', siteId, 'machines', normalizedSearch]`
* `['site', siteId, 'workflows', normalizedSearch]`
* `['site', siteId, 'audit', normalizedSearch]`
* `['machines', normalizedSearch]`
* `['machine', machineId]`
* `['workflows', normalizedSearch]`
* `['workflow', workflowId]`
* `['audit', normalizedSearch]`
* `['policies', normalizedSearch]`

### Normalization rules

* sort array values before serialization
* omit default values from URL and normalized key object
* coerce invalid enums to defaults
* coerce invalid page values to `1`
* coerce invalid page size to default

---

## 7. URL State Rules

TanStack Router treats search params as first-class URL state, so this spec uses typed search schemas on every list and investigation route. ([TanStack][4])

### 7.1 Common parameter vocabulary

Use these names consistently across the app:

| Param          | Meaning                           |
| -------------- | --------------------------------- |
| `q`            | free-text search                  |
| `sort`         | sort field                        |
| `dir`          | `asc` or `desc`                   |
| `page`         | 1-based page index                |
| `pageSize`     | page size                         |
| `from`         | ISO timestamp lower bound         |
| `to`           | ISO timestamp upper bound         |
| `site`         | site filter                       |
| `status`       | workflow or generic status filter |
| `trust`        | trust-state filter                |
| `readiness`    | readiness-state filter            |
| `lifecycle`    | machine lifecycle filter          |
| `actor`        | actor / operator filter           |
| `resourceType` | audit resource type               |
| `action`       | audit or policy action            |
| `result`       | audit or policy result            |
| `type`         | workflow type                     |
| `panel`        | route-addressable panel           |
| `focus`        | focused module anchor             |
| `eventId`      | selected audit event              |
| `workflowId`   | selected workflow                 |
| `machineId`    | selected machine                  |

### 7.2 What belongs in the URL

Always in URL:

* filters
* sort
* page / page size
* time range
* current comparison view
* route-addressable evidence drawer
* focused record for investigation handoff

Never in URL:

* destructive confirmation modal visibility
* temporary unsaved form values
* toast state
* row hover
* ephemeral inline expansion that is not meant to be shared

### 7.3 Canonicalization rules

* omit defaults from the final URL
* filter changes reset `page=1`
* route detail pages should keep relevant investigative context in search params
* invalid params are corrected, not ignored silently
* list routes allow only one primary sort field in v1
* all timestamps use ISO 8601 UTC strings

---

## 8. Page Contracts

## 8.1 `/overview`

### Purpose

Cross-site operational posture and triage.

### Modules

* `FleetStatusHeader`
* `OpenExceptionSummary`
* `WorkflowPressureSummary`
* `SitePostureTable`
* `TrustedAgentSummary`
* `OverviewFilterBar`

### Data

* fleet posture summary
* site posture list
* active workflow counts by site
* unresolved exceptions
* trusted/degraded agent counts

### Mutations

* none from the main surface
* overview is triage-first, not action-first

### Refresh policy

* default: 30 seconds
* manual refresh always available
* changed rows should show subtle freshness change indicators

### URL search schema

```ts
{
  view?: 'table' | 'cards'
  q?: string
  trust?: string[]
  readiness?: string[]
  degraded?: boolean
  hasActiveWork?: boolean
  sort?: 'exceptions' | 'lastConfirmed' | 'name'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
}
```

### Rules

* default to `view=table`
* cards are secondary, not primary
* no direct risky actions here
* each row must drill into site detail without losing filter state

---

## 8.2 `/sites`

### Purpose

Operational directory of sites.

### Modules

* `SitesPageHeader`
* `SitesFilterBar`
* `SitesTable`
* `SitesBulkStatusSummary`
* `CreateSiteEntryPoint`

### Data

* site list
* trust state
* readiness state
* service health summary
* active workflow count
* last confirmed update

### Mutations

* `createSite` only if supported by API
* no UI-only onboarding workflow

### Refresh policy

* 30 seconds
* manual refresh
* preserve row position and filters during updates

### URL search schema

```ts
{
  q?: string
  environment?: string[]
  trust?: string[]
  readiness?: string[]
  degraded?: boolean
  sort?: 'name' | 'trust' | 'readiness' | 'lastConfirmed'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
}
```

---

## 8.3 `/sites/$siteId`

### Purpose

Primary operational workspace for a single site.

### Modules

Tier 1:

* `SiteHeader`
* `SiteTrustReadinessStrip`
* `SiteBlockersPanel`
* `SiteActiveWorkflowPanel`
* `LastConfirmedIndicator`

Tier 2:

* `SiteServicesPanel`
* `SiteMachineLifecycleSummary`
* `SiteRecentFailuresPanel`

Tier 3:

* `SiteAuditPreview`
* `WorkflowTimelinePreview`
* `EvidenceDrawer`

Tier 4:

* `SiteContextActionsPanel`
* `SiteMetadataPanel`

### Data

* site detail
* agent trust and health
* service readiness
* artifact cache status
* machine lifecycle counts
* active workflows
* recent failures
* recent audit events

### Mutations

Only site-scoped actions already supported by the backend API.

### Refresh policy

* 10 seconds when active workflows exist
* 30 seconds otherwise
* explicit stale badge if latest successful fetch exceeds threshold

### URL search schema

```ts
{
  focus?: 'trust' | 'services' | 'machines' | 'workflows' | 'audit' | 'actions'
  panel?: 'evidence' | 'workflow' | 'none'
  eventId?: string
  workflowId?: string
  range?: '1h' | '6h' | '24h' | '7d'
}
```

### Rules

* site context stays persistent
* evidence drawer may be route-addressable
* confirmation drawers are not route-addressable
* blockers must name failure domain explicitly: control plane, site, agent, or machine

---

## 8.4 `/sites/$siteId/machines`

### Purpose

Site-scoped machine inventory with operational context preserved.

### Modules

* `SiteMachinesHeader`
* `SiteMachinesFilterBar`
* `SiteMachinesTable`
* `MachineStateSummary`
* `MachineEvidenceSidePanel`

### Data

* site-scoped machine list
* lifecycle states
* machine health / last observed state
* active workflow indicator
* last update time

### Mutations

* row-level machine actions route to machine detail or action drawer
* no destructive bulk action in v1

### Refresh policy

* 15 seconds when rows in active lifecycle transitions are visible
* otherwise 30 seconds

### URL search schema

```ts
{
  q?: string
  lifecycle?: string[]
  status?: string[]
  hasActiveWorkflow?: boolean
  sort?: 'hostname' | 'lifecycle' | 'updatedAt'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
  panel?: 'evidence' | 'none'
  machineId?: string
}
```

### Rules

* site scope is fixed by pathname, not search param
* panel state may deep-link to investigation, not to destructive action

---

## 8.5 `/sites/$siteId/workflows`

### Purpose

Site-scoped delegated work monitoring.

### Modules

* `SiteWorkflowsHeader`
* `SiteWorkflowsFilterBar`
* `SiteWorkflowsTable`
* `WorkflowEvidencePanel`

### Data

* site-scoped workflow list
* status, type, actor, target, updated time
* execution boundary status
* failure domain summary

### Mutations

Only backend-supported workflow actions.

### Refresh policy

* 5 seconds for queued/running data
* 30 seconds for fully terminal filtered views

### URL search schema

```ts
{
  type?: string[]
  status?: string[]
  actor?: string[]
  target?: string
  from?: string
  to?: string
  sort?: 'startedAt' | 'updatedAt' | 'status'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
  panel?: 'evidence' | 'none'
  workflowId?: string
}
```

---

## 8.6 `/sites/$siteId/audit`

### Purpose

Site-scoped attribution and evidence review.

### Modules

* `SiteAuditHeader`
* `SiteAuditFilterBar`
* `SiteAuditTable`
* `AuditNarrativePanel`
* `EvidenceDrawer`

### Data

* audit events
* actors
* actions
* resources
* results
* timestamps
* links to related workflow / machine / site resources

### Refresh policy

* 15 seconds on recent time windows
* manual refresh for older historical windows

### URL search schema

```ts
{
  q?: string
  actor?: string[]
  action?: string[]
  resourceType?: string[]
  result?: string[]
  from?: string
  to?: string
  sort?: 'timestamp'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
  panel?: 'evidence' | 'none'
  eventId?: string
}
```

---

## 8.7 `/machines`

### Purpose

Global machine inventory with site context preserved.

### Modules

* `MachinesHeader`
* `MachinesFilterBar`
* `MachinesTable`
* `MachinesScopeSummary`

### Data

* machine list
* site association
* lifecycle
* workflow presence
* last observed state

### Rules

* site column is mandatory
* machines must never appear detached from site boundary
* direct machine action should usually hand off to machine detail

### URL search schema

```ts
{
  q?: string
  site?: string[]
  lifecycle?: string[]
  status?: string[]
  hasActiveWorkflow?: boolean
  sort?: 'site' | 'hostname' | 'lifecycle' | 'updatedAt'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
}
```

---

## 8.8 `/machines/$machineId`

### Purpose

Canonical machine detail and action surface.

### Modules

* `MachineHeader`
* `MachineIdentityPanel`
* `MachineLifecyclePanel`
* `MachineObservedStatePanel`
* `MachineWorkflowHistory`
* `MachineAuditPreview`
* `MachineActionsDrawer`
* `EvidenceDrawer`

### Data

* machine identity
* site association
* authoritative lifecycle state
* last observed machine state
* recent workflows
* recent audit evidence
* current blockers

### Mutations

* `commission`
* `provision`
* `reprovision`
* `reboot`
* `release`
* `prepareMaintenance`

Only expose actions present in the platform API.

### Refresh policy

* 10 seconds during non-terminal machine transitions
* 30 seconds otherwise

### URL search schema

```ts
{
  panel?: 'evidence' | 'history' | 'none'
  eventId?: string
  workflowId?: string
}
```

### Rules

* site reference is always visible
* consequence must be shown before confirmation
* blocker messaging must identify exact missing prerequisite

---

## 8.9 `/workflows`

### Purpose

Global delegated work queue and history.

### Modules

* `WorkflowsHeader`
* `WorkflowsFilterBar`
* `WorkflowsTable`
* `WorkflowStatusSummary`

### Data

* workflow list
* site
* target
* actor
* type
* status
* last updated
* failure domain summary

### URL search schema

```ts
{
  q?: string
  site?: string[]
  type?: string[]
  status?: string[]
  actor?: string[]
  from?: string
  to?: string
  sort?: 'updatedAt' | 'startedAt' | 'status'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
}
```

---

## 8.10 `/workflows/$workflowId`

### Purpose

Workflow truth surface.

### Modules

* `WorkflowHeader`
* `WorkflowIntentPanel`
* `WorkflowExecutionBoundaryPanel`
* `WorkflowTimeline`
* `WorkflowEvidencePanel`
* `WorkflowRecoveryActionsPanel`

### Data

* initiating actor
* target site
* target machine
* timeline of intent -> delegation -> execution -> evidence -> authoritative completion
* returned evidence
* current safe next actions

### Mutations

Only backend-supported workflow actions. No UI-only retry semantics.

### Refresh policy

* 5 seconds while workflow is non-terminal
* 30 seconds after terminal state

### URL search schema

```ts
{
  panel?: 'evidence' | 'logs' | 'none'
  eventId?: string
}
```

---

## 8.11 `/audit`

### Purpose

Global evidence and attribution surface.

### Modules

* `AuditHeader`
* `AuditFilterBar`
* `AuditTable`
* `AuditNarrativePanel`
* `EvidenceDrawer`

### Data

* cross-site audit events
* actor attribution
* resource links
* site links
* result and evidence

### URL search schema

```ts
{
  q?: string
  site?: string[]
  actor?: string[]
  action?: string[]
  resourceType?: string[]
  result?: string[]
  from?: string
  to?: string
  sort?: 'timestamp'
  dir?: 'asc' | 'desc'
  page?: number
  pageSize?: 25 | 50 | 100
  panel?: 'evidence' | 'none'
  eventId?: string
}
```

---

## 8.12 `/policies`, `/policies/roles`, `/policies/approvals`

### Purpose

Access, approval, and site-scoped permission clarity.

### `/policies` modules

* `PoliciesOverviewHeader`
* `PolicyScopeSummary`
* `ApprovalBoundarySummary`
* `RecentPolicyEvents`

### `/policies/roles` modules

* `RolesTable`
* `RoleScopeMatrix`
* `RoleExplanationPanel`

### `/policies/approvals` modules

* `ApprovalRulesTable`
* `ApprovalEvidencePanel`
* `PolicyEventPreview`

### URL search schema

```ts
{
  q?: string
  scope?: 'global' | 'site'
  site?: string[]
  actor?: string[]
  action?: string[]
  result?: string[]
  page?: number
  pageSize?: 25 | 50 | 100
}
```

---

## 9. Table and Virtualization Rules

TanStack Table is headless and intended to compose with TanStack Virtual for large datasets and scrolling surfaces. This is mandatory for Sprout’s global machines, workflows, and audit views. ([TanStack][5])

### Use virtualization on

* global machine inventory
* global workflows
* global audit views
* site audit views when event volume is high
* long evidence / timeline streams where row count is unbounded

### Do not virtualize by default on

* small summary panels
* site overview cards
* compact recent-activity previews capped to a small row count

### Table rules

* every major table has explicit sort state
* every major table is keyboard reachable
* every major table has visible site scope where relevant
* row click and action click must be distinct targets
* destructive actions never fire directly from row click

---

## 10. Refresh, Freshness, and Authority Rules

### Freshness labels

Every state-heavy surface must expose:

* authoritative state
* last observed state, when distinct
* last updated / last confirmed timestamp
* stale indication when data age exceeds route threshold

### Route freshness thresholds

| Route                      |          Default refresh |
| -------------------------- | -----------------------: |
| `/overview`                |                      30s |
| `/sites`                   |                      30s |
| `/sites/$siteId`           |    10s active / 30s idle |
| `/sites/$siteId/workflows` | 5s active / 30s terminal |
| `/machines/$machineId`     |    10s active / 30s idle |
| `/workflows/$workflowId`   | 5s active / 30s terminal |
| `/audit`                   |    15s on recent windows |

### Rules

* background refresh must not destroy scroll position
* background refresh must not clear current filters
* background refresh must not silently remove evidence context panel state
* action safety changes caused by fresh data must explain why controls changed

---

## 11. Mutation and Invalidation Rules

### After a machine action

Invalidate:

* machine detail
* site summary
* site machines list
* workflows list
* site workflows list
* audit previews
* overview rollups

### After a site-scoped action

Invalidate:

* site detail
* sites list
* overview
* relevant workflows
* relevant audit feeds

### After workflow state transition

Invalidate:

* workflow detail
* workflow lists
* target machine detail
* related site detail
* overview pressure counts
* audit previews

### Hard rule

Never rely on optimistic UI to invent authoritative lifecycle transitions.

Use optimistic state only for:

* pending button feedback
* queued local intent acknowledgement
* non-authoritative progress affordances

---

## 12. Error and Empty-State Contract

### Every failure surface must answer

* what failed
* where it failed
* what evidence exists
* what state is now authoritative
* what the next safe action is

### Failure domains

* control plane
* site readiness
* agent execution
* target machine

### Empty-state rules

Empty states must mention current scope and filters.

Examples:

* `No workflows match the current site and status filters`
* `No trusted agent connected to this site`
* `No audit events in the selected time range`
* `No machines assigned to this site`

---

## 13. Accessibility and Interaction Rules

### Required

* full keyboard navigation for filters, tables, and primary workflows
* visible focus states
* no status communicated by color alone
* tables remain usable at 200% zoom
* evidence drawers trap focus correctly and restore focus on close
* destructive confirmations require deliberate secondary action

### Nice-to-have later

* command palette
* operator hotkeys
* saved filter presets
* user-specific workspace preferences

These are phase-2 concerns, not release blockers.

---

## 14. Delivery Order

### Phase 1

* app shell
* `/overview`
* `/sites`
* `/sites/$siteId`

### Phase 2

* `/machines`
* `/machines/$machineId`
* `/workflows`
* `/workflows/$workflowId`

### Phase 3

* `/audit`
* `/sites/$siteId/audit`
* `/policies`

### Phase 4

* saved views
* deeper investigation links
* hotkeys
* operator accelerators
* route-addressable advanced evidence panels

---

## 15. Final Engineering Rules

1. **Sites remain the primary operational boundary.**
2. **URL state is the source of truth for shareable context.**
3. **TanStack Query owns server state, not local stores.**
4. **File-based TanStack Router is the default routing model.**
5. **Table + Virtual is mandatory for large operational lists.**
6. **No UI-only domain abstractions.**
7. **No destructive action without explicit scope, consequence, and attribution.**
8. **Evidence remains adjacent to action.**
9. **Freshness and authority are always visible.**
10. **Site context must survive drill-down.**

The next useful artifact is a concrete **TanStack route/search-schema TypeScript skeleton** that matches this spec exactly.

[1]: https://tanstack.com/start/latest/docs/framework/solid/overview "TanStack Start Overview | TanStack Start Solid Docs"
[2]: https://tanstack.com/router/latest/docs/framework/solid/routing/file-based-routing "File-Based Routing | TanStack Router Docs"
[3]: https://tanstack.com/router/latest/docs/guide/authenticated-routes.md?utm_source=chatgpt.com "tanstack.com"
[4]: https://tanstack.com/router/latest/docs/overview "Overview | TanStack Router Docs"
[5]: https://tanstack.com/table/latest/docs/guide/virtualization "Virtualization Guide | TanStack Table Docs"