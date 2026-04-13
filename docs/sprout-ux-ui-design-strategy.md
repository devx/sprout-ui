```markdown
# Sprout UX/UI Design Strategy

## Document Status

- **Status:** Updated concept direction, ready to guide product and implementation planning
- **Version:** Revised after framework and implementation review
- **Date:** 2026-04-12
- **Audience:** Product, engineering, design, and stakeholder review
- **Scope:** Full future Sprout web product, not only the first shipped UI slice

---

## Purpose

This document defines the UX and UI strategy for the future Sprout web product.

It is intended to do two jobs at the same time:

1. give engineering and product teams a concrete interaction model that can be implemented against the API-first platform
2. give stakeholders a clear product narrative that highlights what makes Sprout distinct from a generic hardware inventory console

The approved product direction is:

- topology-led product model
- hybrid operator audience
- site-first information architecture
- green for control-plane intent and trusted state
- blue for infrastructure and physical execution boundaries

---

## Product Context

Sprout is an API-first bare-metal lifecycle platform for discovering, commissioning, provisioning, operating, and retiring physical infrastructure across one or more sites.

The architecture matters to the UX:

- the control plane owns intent, lifecycle state, workflow state, policy hooks, and audit history
- site-local services own hardware-facing execution, boot services, metadata delivery, BMC actions, and artifact caching
- a site is an execution boundary, not just a label
- the web UI must follow stable API and CLI workflows rather than invent UI-only abstractions

This means the web product should not feel like a flat CRUD console. It should make delegated execution legible.

---

## Design Outcome

Sprout should feel like the control surface for distributed physical infrastructure operations:

- calm at the global level
- precise at the site level
- evidence-driven before risky actions
- explicit about trust, execution path, and failure domain

The UI should communicate:

- where work will happen
- which agent boundary will execute it
- whether the site is ready
- what lifecycle state is authoritative
- what the next safe action is

---

## Primary Audience

The primary audience is a hybrid operator who moves between central oversight and local intervention.

This user needs to:

- compare multiple sites from one control plane
- drill into one site quickly when readiness degrades
- launch delegated workflows without losing site context
- understand whether a failure belongs to the control plane, the site, the agent, or the machine
- prove attribution for sensitive actions

Secondary audiences:

- platform engineering teams building internal operational workflows on top of Sprout
- local site operators who care more about one location than the full fleet
- stakeholders evaluating whether Sprout has a coherent product story and a differentiated UI model

---

## Product Design Principles

### 1. Sites are the primary navigation object

Sprout should be structured around sites first, then agents, services, machines, workflows, and evidence within that site.

### 2. The UI must show execution boundaries clearly

Operators should know whether a workflow is central intent, delegated work, blocked work, or confirmed local execution.

### 3. Evidence comes before risky action

Actions such as reprovision, release, reboot, and maintenance preparation should sit next to trust state, workflow state, and recent evidence. Dangerous actions should not feel casual.

### 4. Cross-site views stay comparative, not cluttered

Global views should summarize posture and exceptions. Dense operational detail belongs inside the site workspace.

### 5. The UI should reflect the API, not replace it

The product should visualize stable backend resources and lifecycle transitions. It should not create concepts that the API cannot represent.

### 6. Trust and audit are product features

Agent trust, authorization boundaries, and operator attribution should be visible and understandable in the interface, not hidden in backend assumptions.

### 7. URLs are part of the workflow model

Operators must be able to preserve and share operational context. Filters, scopes, and investigation state should survive refresh, navigation, and handoff.

### 8. State vocabulary must be explicit and reused consistently

The same operational concepts must appear with the same language across overview, site, machine, workflow, audit, and confirmation surfaces.

### 9. Live data must be legible, not merely fast

The interface should distinguish fresh data, stale data, observed state, and authoritative state. Operators must know what changed, when it changed, and whether they need to intervene.

---

## Information Architecture

### Top-Level Navigation

- `Overview`
- `Sites`
- `Machines`
- `Workflows`
- `Audit`
- `Policies / Access`

### Navigation Roles

#### Overview

Cross-site operational posture for hybrid operators. This is the landing view for understanding:

- site health
- trusted versus degraded agents
- workflow pressure across sites
- provisioning readiness
- unresolved exceptions

This screen should not default to a machine table.

It should default to a **comparative fleet posture view** and support two presentation modes:

- **summary mode** for smaller fleets or executive scanning
- **row/table mode** for medium and large fleets, where comparison density matters more than visual storytelling

At larger scale, row/table mode should become the default.

#### Sites

The main operational workspace and the most opinionated part of the product.

Site pages should present a complete execution boundary, including:

- agent trust and health
- boot and metadata service readiness
- artifact/cache readiness
- machine lifecycle distribution
- active workflows
- recent audit events
- safe local actions

#### Machines

Global or site-scoped machine inventory. This area should support fast filtering and lifecycle inspection, but site context must remain visible so machines do not appear detached from execution reality.

#### Workflows

A product area for understanding active, queued, completed, and failed work. Workflows should always retain site context, machine target, operator attribution, and returned evidence.

#### Audit

An evidence surface, not only a compliance log. Operators should be able to understand who acted, on what resource, in which site, with what result.

#### Policies / Access

Role-aware access, approval boundaries, and site-scoped permissions. The product should explain who can act where.

---

## State Vocabulary

The product must use a consistent state language. These terms should be visible in UI labels, status chips, timelines, tooltips, and evidence surfaces.

| Term | Meaning | UX Expectation |
| --- | --- | --- |
| `authoritative` | The state currently owned by the control plane or canonical backend resource | Display prominently as the current truth |
| `observed` | State reported from the site, agent, or machine | Always show source and timestamp |
| `stale` | Information may no longer reflect current reality | Visible badge and refresh affordance |
| `last confirmed` | Most recent timestamp when observed state was verified | Show on site, machine, and workflow surfaces |
| `delegated` | Work has been accepted and is expected to run at the site boundary | Show execution boundary and target site |
| `blocked` | Work cannot safely proceed because prerequisites are missing | Show exact blocker, not generic failure |
| `degraded` | Service or trust condition is impaired but not necessarily hard-failed | Use with evidence and recommended next action |
| `ready` | Required prerequisites are satisfied for the current class of action | Always context-specific: ready for provisioning, ready for maintenance, etc. |

Rules:

- never substitute ambiguous labels like `unknown issue` when a precise state exists
- always pair non-authoritative state with a source and timestamp where possible
- do not treat freshness as purely visual polish; it is part of operational truth

---

## Core Screen Architecture

### 1. Cross-Site Overview

**Purpose:**

- compare site posture across the fleet
- surface degraded trust or capacity
- identify where intervention is required

**Primary content:**

- site rows or cards with trust, agent health, and readiness state
- global workflow pressure
- unresolved exceptions
- drill-down pathways into site detail

**This screen should answer:**

- Which sites are healthy?
- Which sites are blocked or degraded?
- Where is active work happening?
- Which site needs attention now?

**Implementation direction:**

- use summary cards only when fleet size is small enough that cards remain scannable
- provide a dense row/table presentation with sortable columns for:
  - trust state
  - agent health
  - readiness
  - active workflows
  - unresolved exceptions
  - last confirmed update
- preserve filters and sorting in the URL
- allow saved views such as:
  - `degraded sites`
  - `sites with active workflows`
  - `sites blocked for provisioning`

### 2. Site Detail

**Purpose:**

- make a single site understandable as an execution boundary
- support both central review and local intervention

This is the center of the product and should be the densest operational screen.

**Module priority order:**

#### Tier 1: Immediate posture and safety
Shown at the top and always visible without deep scrolling.

- site identity and environment metadata
- trust state
- agent connectivity and health
- readiness summary
- active blockers
- active delegated workflows
- last confirmed time

#### Tier 2: Operational execution context
Visible in the primary body layout.

- boot service and metadata service health
- artifact cache status
- machine lifecycle summary
- queued and in-progress work
- recent site-scoped failures

#### Tier 3: Evidence and history
Accessible within the same page without losing site context.

- recent audit evidence
- evidence drawer access
- workflow timeline previews
- site-level event stream

#### Tier 4: Secondary administration
Lower on the page or behind tabs/sections if needed.

- lower-frequency site metadata
- advanced configuration references
- links to policy/access controls
- operator notes or future annotations if added later

**Layout guidance:**

- keep site scope persistent at the top of the screen
- keep risky actions contextually adjacent to the evidence they depend on
- do not allow low-priority metadata to displace readiness, trust, or active work

### 3. Machine Detail

**Purpose:**

- make machine identity, lifecycle, site placement, recent activity, and next safe action obvious

**Primary content:**

- hardware facts and identifiers
- site association
- lifecycle state
- recent workflow history
- recent audit trail
- action drawer for commission, provision, reboot, reprovision, release, and maintenance-related operations

**Required context framing:**

- persistent site reference
- authoritative lifecycle state
- last observed machine state
- current blockers
- recent evidence
- safe next action

### 4. Workflow Detail

**Purpose:**

- show operator intent, delegated execution path, evidence returned, current authoritative state, and failure location

**Primary content:**

- initiating user or system actor
- target machine and site
- workflow timeline
- execution updates from the site agent
- success or failure evidence
- current safe recovery actions

**The workflow view must clearly separate:**

- intent creation
- delegation
- local execution
- evidence return
- authoritative completion or failure state

### 5. Audit and Access Views

**Purpose:**

- keep attribution and authorization understandable
- connect policy decisions to real actions and outcomes

**Primary content:**

- event stream with filtering by site, actor, resource, and action type
- readable action narratives
- permission and role explanation
- approval or denial evidence where applicable

**Audit UX rule:**

Audit is not a dead-end log. Every relevant event should support navigation to the corresponding site, machine, workflow, or policy context.

---

## Primary Product Flows

### Flow A: Register and Trust a New Site

**Goal:**

- create a site
- connect a site agent
- confirm trust and readiness

The UI should guide the operator through:

1. site creation
2. agent connection and trust validation
3. service readiness checks
4. clear next steps if boot or metadata dependencies are missing

**Success state:**

- site appears as healthy and trusted
- the operator can safely target future workflows there

**Required state handling:**

- show whether trust is pending, verified, rejected, or stale
- show readiness separately from trust so these do not collapse into one status

### Flow B: Assess a Site Before Action

**Goal:**

- determine whether the site is safe for provisioning or maintenance work

The site detail page should let the operator inspect:

- agent health
- service readiness
- active work
- recent failures
- machine distribution and current state

Before the user launches work, the UI should make scope and readiness explicit.

### Flow C: Launch and Monitor Delegated Work

**Goal:**

- trigger commission, provision, reboot, reprovision, release, or maintenance-oriented actions
- monitor progress through delegated execution

The UI should always display:

- target resource
- target site
- responsible execution path
- live or recent workflow state
- evidence and errors as they arrive

**Required monitoring behavior:**

- show when the data was last refreshed
- indicate whether updates are live, polling, or manual
- preserve the operator’s current filter and route state while new evidence arrives

### Flow D: Investigate Failure and Prove Attribution

**Goal:**

- move from a failed workflow or suspicious action to the right evidence quickly

The interface should make it easy to move between:

- workflow detail
- machine detail
- site detail
- audit event history

without losing filters or context.

**Critical requirement:**

Investigation views must preserve navigation state so an operator can go deep and return without rebuilding their working context.

---

## Interaction Model

Sprout should use a consistent interaction pattern:

`overview -> boundary -> object -> evidence -> action`

This model means:

- users enter through summary views
- they move into a site boundary before acting
- they inspect the affected machine or workflow object
- they review evidence and current state
- they then take a safe next action

This interaction model should be visible across the full product.

---

## Layout Strategy

### Global Views

Global screens should optimize for scanning and comparison:

- concise cards, rows, tables, and summary modules
- strong filters
- limited action density
- obvious site drill-down paths

Design rules:

- for small fleets, summary cards may be used
- for medium and large fleets, dense rows/tables should dominate
- actions in global views should be limited to triage and drill-down, not deep site intervention

### Site Views

Site detail should optimize for operational density:

- multiple modules on one screen
- fixed site context
- compact but readable status blocks
- nearby actions with clear safety framing

Design rules:

- top-of-page content must prioritize trust, readiness, blockers, active workflows, and last confirmed state
- lower-value administrative details should not interrupt active operational scanning

### Detail Views

Machine and workflow detail should optimize for narrative clarity:

- important facts first
- timeline or evidence stream second
- risky actions last and contextual

Design rules:

- show context before evidence
- show evidence before action
- show consequence before confirmation

---

## Filter, Search, and URL-State Strategy

Saved and shareable operator context is a product requirement.

### Required capabilities

- all major filters must be URL-backed
- sorting state must be URL-backed for tables and investigative lists
- site scope must persist across drill-down where relevant
- users must be able to share a filtered operational view directly
- the product should support saved views in later phases

### Initial filter dimensions

#### Overview
- site
- trust state
- readiness state
- active workflow presence
- degraded status
- exception count

#### Machines
- site
- lifecycle state
- hardware profile or class if available
- workflow status
- last updated range

#### Workflows
- site
- workflow type
- status
- actor
- target machine
- time range

#### Audit
- site
- actor
- action type
- resource type
- result
- time range

### Filter UX rules

- filters should be visible, not hidden behind advanced mode by default
- active filters must be easy to clear individually
- filters should survive page refresh and back navigation
- empty states should reflect the current filter set and explain why nothing matches

---

## Component Strategy

Core reusable primitives should include:

- site cards
- site readiness banners
- agent health blocks
- machine lifecycle tables
- workflow timelines
- audit event streams
- evidence drawers
- confirmation drawers for risky actions
- freshness badges
- execution-boundary indicators
- blocker callouts

Every state-heavy component should expose these fields when relevant:

- current state
- last update time
- site scope
- authoritative source
- next safe action

Every state-heavy component should also support:

- a stale or freshness indicator
- a clear source label for observed state
- direct navigation to evidence where applicable

### Empty states

Empty states should be instructional, not decorative.

Examples:

- `No trusted agent connected to this site`
- `Metadata service not configured for provisioning`
- `No machines assigned to this site`
- `No recent audit events for this filter`
- `No workflows match the current site and status filters`

---

## Live Data and Refresh Behavior

Freshness is part of trust. The UI must make update behavior explicit.

### Core rules

- distinguish `authoritative state` from `last observed state`
- show `last updated` or `last confirmed` timestamps on operational surfaces
- do not silently overwrite operator understanding with background updates that change action safety
- when data is stale, say so explicitly

### Update modes

#### Passive refresh
For lower-risk overviews and lists.

- periodic refresh
- visible last updated timestamp
- subtle change indication for modified rows

#### Active monitoring
For workflow detail, site detail, and in-flight operations.

- higher-frequency polling or streaming where supported
- visible indicator that the page is actively updating
- event/timeline entries should appear in chronological order with source attribution

#### Manual refresh fallback
For degraded or unsupported live conditions.

- explicit refresh control
- stale indicator if data age exceeds expectation
- clear language when auto-refresh is unavailable

### Action interaction rules

- after sensitive actions, show pending state immediately
- do not present completion as authoritative until the backend declares it authoritative
- if the user is viewing a page while state changes in the background, preserve their current scroll, filters, and route context
- if a refresh changes action eligibility, explain why rather than simply disabling controls without context

---

## Visual System

### Color Tokens

#### Core Palette

| Token | Hex | Usage |
| --- | --- | --- |
| `sprout.green.primary` | `#3CAF5F` | Sprout identity, growth, highlight, trusted positive state |
| `sprout.green.layer` | `#3E8E6F` | Top slab, control-plane layer surfaces, approved active state |
| `sprout.blue.primary` | `#2169B7` | Bottom slab, infrastructure layer, site boundary surfaces |
| `sprout.blue.dark` | `#174A82` | Depth, hover, dense infrastructure chrome, dark mode anchor |
| `sprout.gray.900` | `#1F2933` | Primary text and dark UI text |
| `sprout.gray.100` | `#F5F7FA` | Background canvas |

The previously incorrect `sprout.green.secondary` token should not be used.

### Semantic Color Rules

- green = growth, control plane, trust, approvals, progress, successful lifecycle transitions
- blue = infrastructure, physical layer, site boundary, hardware-facing context
- never swap meanings
- neutrals carry most layout weight so green and blue remain semantic, not decorative

### Surface Hierarchy

- blue surfaces: site navigation, topology panels, infrastructure summaries, hardware context regions
- green accents: trusted state, action confirmations, active approvals, lifecycle progress
- neutral surfaces: content background, tables, evidence areas, forms, empty states

### Status Use

Avoid using green and blue as generic substitutes for all statuses.

Warnings, degraded states, stale data, and destructive actions should use separate semantic status tokens at implementation time.

Do not overload the brand colors with meanings they do not own.

---

## Typography Direction

Typography should balance product trust and operational density.

Guidance:

- use a clean, modern sans-serif for primary UI copy
- use a monospaced style selectively for machine identifiers, workflow IDs, timestamps, and technical evidence
- keep visual hierarchy strong enough for stakeholder-facing overview screens but compact enough for operational use

Typography should support:

- fast scanning in dense tables
- clear differentiation between operator-facing labels and infrastructure identifiers
- restrained visual polish rather than marketing-style flourish

---

## Spacing Rules

### Clear Space Definition

Use `X` as the height of the Sprout leaf.

Minimum spacing:

- all sides: `>= 1X`
- tight UI: `0.5X`, never less

### Layout Rules

Correct:

- icon left, text right
- center-aligned vertically
- consistent internal padding

Incorrect:

- icon floating without alignment
- uneven spacing between icon and text
- inconsistent horizontal rhythm across modules

---

## Logo Usage Rules

### Do

- use official colors only
- maintain proportions
- use SVG whenever possible
- use the simplified icon for very small sizes

### Do Not

- stretch or compress
- rotate the logo
- add shadows, gradients, or effects
- change colors arbitrarily
- place it on low-contrast backgrounds

---

## Safety, Trust, and Confirmation UX

Before any sensitive action, the UI should show:

- target resource
- target site
- responsible execution boundary
- expected effect
- operator attribution
- current blockers or readiness issues
- current authoritative state
- last confirmed observed state when relevant

If a trust prerequisite is missing, the action should be blocked with a precise reason.

Examples:

- agent not trusted
- site services degraded
- machine metadata incomplete
- workflow already active for this target

Risky actions should require confirmation with:

- repeated scope
- repeated site context
- clear consequence statement
- operator attribution capture if required by workflow
- confirmation that the current data is fresh enough to act on

### Blocking rules

- disabled actions must explain why
- blocked actions should show whether the blocker is control-plane, site, agent, or machine-local
- when available, the UI should show the next safe remediation path rather than only the blocker

---

## Error Handling Strategy

Sprout should distinguish between four failure domains:

1. control-plane failure
2. site readiness issue
3. agent execution failure
4. target machine problem

The UI should never collapse these into a single generic failure message.

Each failure surface should answer:

- what failed
- where it failed
- what evidence was returned
- what state is now authoritative
- what the operator can safely do next

### Error-writing rules

- name the failed boundary explicitly
- avoid passive, generic messages
- include timestamps and source where relevant
- preserve operator context during investigation

Good examples:

- `Provisioning blocked: metadata service is unavailable at Site ATL-2`
- `Workflow delegated but not executed: site agent trust expired before handoff`
- `Reboot command issued successfully, but machine heartbeat has not returned in the last 4 minutes`

---

## Accessibility and Readability Expectations

The product should be designed for long-running operational use, not only first impressions.

Requirements:

- strong contrast on all data-bearing surfaces
- keyboard-usable navigation and primary workflows
- visible focus states
- status communication that does not depend on color alone
- plain-language error and empty-state copy
- readable dense tables and evidence streams
- clear differentiation between active focus, selected row, and hovered row

Readable operational UX is a product requirement, not a refinement pass.

---

## Implementation Guidance

### API Alignment

The future UI should follow stable API resources and actions:

- sites
- machines
- workflows
- agents
- audit events

The UI should visualize existing backend concepts clearly and avoid UI-only domain models that create translation gaps with the API and CLI.

### Routing and State Preservation

Implementation should preserve the interaction model across routes and route state.

Required behavior:

- site context should remain visible or recoverable during drill-down
- filter and sort state should be preserved in URLs
- investigation paths should support backtracking without rebuilding working context
- evidence and confirmation drawers should not destroy route context when opened

### Delivery Sequencing

Recommended implementation order:

1. cross-site overview and site detail
2. machine detail and workflow detail
3. audit and access views
4. saved filters, shareable views, and advanced operational affordances
5. higher-polish summaries and additional operator accelerators

This sequencing preserves the product narrative while aligning with the architecture and current API-first strategy.

### What The UI Should Not Become

Sprout should avoid becoming:

- a generic CMDB-style inventory console
- an overstuffed infrastructure admin panel
- a UI that hides delegated execution boundaries
- a design system that treats brand colors as decoration only
- a dashboard that prioritizes visual ornament over evidence and action safety

---

## Validation Checklist

Every major screen should pass these checks:

- Does the user understand the current site scope?
- Is the execution boundary visible before action?
- Is the authoritative lifecycle or workflow state obvious?
- Is the last observed or last confirmed state visible when relevant?
- Are trust blockers or readiness issues explicit?
- Can the user move to evidence without losing context?
- Are filters and scope preserved in the URL?
- Are risky actions framed with consequence and attribution?
- Does the screen reinforce the site-first product model?
- Does the screen make freshness and staleness understandable?

---

## Conclusion

The Sprout web product should be a topology-led operational interface that makes multi-site delegated execution visible, trustworthy, and understandable.

It should not imitate a generic hardware inventory product.

Its differentiation comes from:

- treating sites as real execution boundaries
- making trust and evidence visible
- preserving operator context across investigation and action
- using explicit state vocabulary
- making freshness and authority legible
- giving hybrid operators one coherent product that supports both fleet oversight and local intervention
```