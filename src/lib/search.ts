import { stripSearchParams } from '@tanstack/solid-router'

type Direction = 'asc' | 'desc'
type ViewMode = 'table' | 'cards'
type OverviewSort = 'exceptions' | 'lastConfirmed' | 'name'
type SitesSort = 'name' | 'trust' | 'readiness' | 'lastConfirmed'
type MachinesSort = 'site' | 'hostname' | 'lifecycle' | 'updatedAt'
type WorkflowsSort = 'updatedAt' | 'startedAt' | 'status'
type SiteFocus = 'trust' | 'services' | 'machines' | 'workflows' | 'audit' | 'actions'
type SitePanel = 'evidence' | 'workflow' | 'none'
type WorkflowPanel = 'evidence' | 'logs' | 'none'
type SiteRange = '1h' | '6h' | '24h' | '7d'

type SearchRoute =
  | 'overview'
  | 'sites'
  | 'site-detail'
  | 'machines'
  | 'workflows'
  | 'workflow-detail'

export type OverviewSearch = {
  view: ViewMode
  q: string
  trust: string[]
  readiness: string[]
  degraded: boolean
  hasActiveWork: boolean
  sort: OverviewSort
  dir: Direction
  page: number
  pageSize: 25 | 50 | 100
}

export type SitesSearch = {
  q: string
  environment: string[]
  trust: string[]
  readiness: string[]
  degraded: boolean
  sort: SitesSort
  dir: Direction
  page: number
  pageSize: 25 | 50 | 100
}

export type SiteDetailSearch = {
  focus: SiteFocus
  panel: SitePanel
  eventId?: string
  workflowId?: string
  range: SiteRange
}

export type MachinesSearch = {
  q: string
  site: string[]
  lifecycle: string[]
  status: string[]
  hasActiveWorkflow: boolean
  sort: MachinesSort
  dir: Direction
  page: number
  pageSize: 25 | 50 | 100
}

export type WorkflowsSearch = {
  q: string
  site: string[]
  type: string[]
  status: string[]
  actor: string[]
  from?: string
  to?: string
  sort: WorkflowsSort
  dir: Direction
  page: number
  pageSize: 25 | 50 | 100
}

export type WorkflowDetailSearch = {
  panel: WorkflowPanel
  eventId?: string
}

const PAGE_SIZES = [25, 50, 100] as const

const DEFAULTS = {
  overview: {
    view: 'table',
    q: '',
    trust: [],
    readiness: [],
    degraded: false,
    hasActiveWork: false,
    sort: 'exceptions',
    dir: 'desc',
    page: 1,
    pageSize: 25,
  } satisfies OverviewSearch,
  sites: {
    q: '',
    environment: [],
    trust: [],
    readiness: [],
    degraded: false,
    sort: 'name',
    dir: 'asc',
    page: 1,
    pageSize: 25,
  } satisfies SitesSearch,
  'site-detail': {
    focus: 'trust',
    panel: 'none',
    eventId: undefined,
    workflowId: undefined,
    range: '24h',
  } satisfies SiteDetailSearch,
  machines: {
    q: '',
    site: [],
    lifecycle: [],
    status: [],
    hasActiveWorkflow: false,
    sort: 'updatedAt',
    dir: 'asc',
    page: 1,
    pageSize: 25,
  } satisfies MachinesSearch,
  workflows: {
    q: '',
    site: [],
    type: [],
    status: [],
    actor: [],
    from: undefined,
    to: undefined,
    sort: 'updatedAt',
    dir: 'desc',
    page: 1,
    pageSize: 25,
  } satisfies WorkflowsSearch,
  'workflow-detail': {
    panel: 'none',
    eventId: undefined,
  } satisfies WorkflowDetailSearch,
} as const

export const defaultOverviewSearch: OverviewSearch = { ...DEFAULTS.overview }
export const defaultSitesSearch: SitesSearch = { ...DEFAULTS.sites }
export const defaultSiteDetailSearch: SiteDetailSearch = { ...DEFAULTS['site-detail'] }
export const defaultMachinesSearch: MachinesSearch = { ...DEFAULTS.machines }
export const defaultWorkflowsSearch: WorkflowsSearch = { ...DEFAULTS.workflows }
export const defaultWorkflowDetailSearch: WorkflowDetailSearch = {
  ...DEFAULTS['workflow-detail'],
}

export function stripSearchDefaults<TSearch extends object>(defaults: TSearch) {
  return stripSearchParams<TSearch>(defaults as never)
}

function firstValue(input: unknown): string | undefined {
  if (Array.isArray(input)) {
    return typeof input[0] === 'string' ? input[0] : undefined
  }

  return typeof input === 'string' ? input : undefined
}

function arrayValue(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.filter((value): value is string => typeof value === 'string')
    : typeof input === 'string'
      ? [input]
      : []

  return [...new Set(raw.filter(Boolean))].sort()
}

function booleanValue(input: unknown, fallback = false): boolean {
  if (input === true || input === 'true') {
    return true
  }

  if (input === false || input === 'false') {
    return false
  }

  return fallback
}

function numericValue(input: unknown, fallback: number): number {
  const raw = firstValue(input)
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

function pageSizeValue(input: unknown): 25 | 50 | 100 {
  const parsed = numericValue(input, 25)
  return PAGE_SIZES.includes(parsed as 25 | 50 | 100)
    ? (parsed as 25 | 50 | 100)
    : 25
}

function enumValue<T extends string>(
  input: unknown,
  valid: readonly T[],
  fallback: T,
): T {
  const raw = firstValue(input)
  return raw && valid.includes(raw as T) ? (raw as T) : fallback
}

function isoValue(input: unknown): string | undefined {
  const raw = firstValue(input)
  return raw && !Number.isNaN(Date.parse(raw)) ? raw : undefined
}

export function normalizeOverviewSearch(input: Record<string, unknown>): OverviewSearch {
  return {
    view: enumValue(input.view, ['table', 'cards'], DEFAULTS.overview.view),
    q: firstValue(input.q) || '',
    trust: arrayValue(input.trust),
    readiness: arrayValue(input.readiness),
    degraded: booleanValue(input.degraded, DEFAULTS.overview.degraded),
    hasActiveWork: booleanValue(
      input.hasActiveWork,
      DEFAULTS.overview.hasActiveWork,
    ),
    sort: enumValue(
      input.sort,
      ['exceptions', 'lastConfirmed', 'name'],
      DEFAULTS.overview.sort,
    ),
    dir: enumValue(input.dir, ['asc', 'desc'], DEFAULTS.overview.dir),
    page: numericValue(input.page, DEFAULTS.overview.page),
    pageSize: pageSizeValue(input.pageSize),
  }
}

export function normalizeSitesSearch(input: Record<string, unknown>): SitesSearch {
  return {
    q: firstValue(input.q) || '',
    environment: arrayValue(input.environment),
    trust: arrayValue(input.trust),
    readiness: arrayValue(input.readiness),
    degraded: booleanValue(input.degraded, DEFAULTS.sites.degraded),
    sort: enumValue(
      input.sort,
      ['name', 'trust', 'readiness', 'lastConfirmed'],
      DEFAULTS.sites.sort,
    ),
    dir: enumValue(input.dir, ['asc', 'desc'], DEFAULTS.sites.dir),
    page: numericValue(input.page, DEFAULTS.sites.page),
    pageSize: pageSizeValue(input.pageSize),
  }
}

export function normalizeSiteDetailSearch(
  input: Record<string, unknown>,
): SiteDetailSearch {
  return {
    focus: enumValue(
      input.focus,
      ['trust', 'services', 'machines', 'workflows', 'audit', 'actions'],
      DEFAULTS['site-detail'].focus,
    ),
    panel: enumValue(
      input.panel,
      ['evidence', 'workflow', 'none'],
      DEFAULTS['site-detail'].panel,
    ),
    eventId: firstValue(input.eventId),
    workflowId: firstValue(input.workflowId),
    range: enumValue(
      input.range,
      ['1h', '6h', '24h', '7d'],
      DEFAULTS['site-detail'].range,
    ),
  }
}

export function normalizeMachinesSearch(input: Record<string, unknown>): MachinesSearch {
  return {
    q: firstValue(input.q) || '',
    site: arrayValue(input.site),
    lifecycle: arrayValue(input.lifecycle),
    status: arrayValue(input.status),
    hasActiveWorkflow: booleanValue(
      input.hasActiveWorkflow,
      DEFAULTS.machines.hasActiveWorkflow,
    ),
    sort: enumValue(
      input.sort,
      ['site', 'hostname', 'lifecycle', 'updatedAt'],
      DEFAULTS.machines.sort,
    ),
    dir: enumValue(input.dir, ['asc', 'desc'], DEFAULTS.machines.dir),
    page: numericValue(input.page, DEFAULTS.machines.page),
    pageSize: pageSizeValue(input.pageSize),
  }
}

export function normalizeWorkflowsSearch(
  input: Record<string, unknown>,
): WorkflowsSearch {
  return {
    q: firstValue(input.q) || '',
    site: arrayValue(input.site),
    type: arrayValue(input.type),
    status: arrayValue(input.status),
    actor: arrayValue(input.actor),
    from: isoValue(input.from),
    to: isoValue(input.to),
    sort: enumValue(
      input.sort,
      ['updatedAt', 'startedAt', 'status'],
      DEFAULTS.workflows.sort,
    ),
    dir: enumValue(input.dir, ['asc', 'desc'], DEFAULTS.workflows.dir),
    page: numericValue(input.page, DEFAULTS.workflows.page),
    pageSize: pageSizeValue(input.pageSize),
  }
}

export function normalizeWorkflowDetailSearch(
  input: Record<string, unknown>,
): WorkflowDetailSearch {
  return {
    panel: enumValue(
      input.panel,
      ['evidence', 'logs', 'none'],
      DEFAULTS['workflow-detail'].panel,
    ),
    eventId: firstValue(input.eventId),
  }
}

export function toCanonicalSearch(
  input:
    | OverviewSearch
    | SitesSearch
    | SiteDetailSearch
    | MachinesSearch
    | WorkflowsSearch
    | WorkflowDetailSearch,
  route: SearchRoute,
): Record<string, unknown> {
  const defaults = DEFAULTS[route] as Record<string, unknown>
  const output: Record<string, unknown> = {}

  for (const [key, value] of Object.entries(input)) {
    const defaultValue = defaults[key]

    if (
      value === undefined ||
      value === '' ||
      value === false ||
      (Array.isArray(value) && value.length === 0)
    ) {
      continue
    }

    if (JSON.stringify(value) === JSON.stringify(defaultValue)) {
      continue
    }

    output[key] = value
  }

  return output
}
