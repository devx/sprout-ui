import createClient from 'openapi-fetch'
import type { components, paths } from './generated/schema'
import type {
  MachinesSearch,
  OverviewSearch,
  SiteDetailSearch,
  SitesSearch,
  WorkflowDetailSearch,
  WorkflowsSearch,
} from '~/lib/search'

export type Site = components['schemas']['Site']
export type SiteHealth = components['schemas']['SiteHealth']
export type Agent = components['schemas']['Agent']
export type Machine = components['schemas']['Machine']
export type WorkflowRun = components['schemas']['WorkflowRun']
export type WorkflowEvent = components['schemas']['WorkflowEvent']
export type ActionExecution = components['schemas']['ActionExecution']
export type Approval = components['schemas']['Approval']
export type ApprovalRequest = components['schemas']['ApprovalRequest']
export type EvidenceRecord = components['schemas']['EvidenceRecord']
export type PolicyDecision = components['schemas']['PolicyDecision']
export type AuditEvent = components['schemas']['AuditEvent']
export type Day2Action = components['schemas']['Day2Action']
export type OSFamily = components['schemas']['OSFamily']
export type UpstreamSpec = components['schemas']['UpstreamSpec']
export type Artifact = components['schemas']['Artifact']
export type CreateArtifactRequest = components['schemas']['CreateArtifactRequest']
export type Image = components['schemas']['Image']
export type CreateImageRequest = components['schemas']['CreateImageRequest']
export type ImagePreset = components['schemas']['ImagePreset']
export type TalosExtension = components['schemas']['TalosExtension']
export type Profile = components['schemas']['Profile']
export type CreateProfileRequest = components['schemas']['CreateProfileRequest']
export type SyncJob = components['schemas']['SyncJob']
export type CreateSyncJobRequest = components['schemas']['CreateSyncJobRequest']
export type CreateSiteRequest = components['schemas']['CreateSiteRequest']
export type ActionRequest = components['schemas']['ActionRequest']
export type ProvisionMachineRequest = components['schemas']['ProvisionMachineRequest']
export type ImageMachineRequest = components['schemas']['ImageMachineRequest']
export type BootSourceRequest = components['schemas']['BootSourceRequest']
export type ExecuteActionRequest = components['schemas']['ExecuteActionRequest']
export type MachineActionName =
  | 'commission'
  | 'provision'
  | 'image'
  | 'power-on'
  | 'power-off'
  | 'power-cycle'
  | 'boot-source'
  | 'release'

type SproutClient = ReturnType<typeof createClient<paths>>

type OverviewRow = {
  site: Site
  health: SiteHealth | null
  trustState: 'trusted' | 'degraded' | 'pending'
  readinessState: 'ready' | 'blocked' | 'degraded'
  activeWorkflows: number
  unresolvedExceptions: number
  lastConfirmed?: string
}

type SiteServicesView = {
  label: string
  value: string
  tone: 'good' | 'warn' | 'danger'
}

export type OverviewScreenData = {
  rows: OverviewRow[]
  totalRows: number
  summary: {
    totalSites: number
    degradedSites: number
    activeWorkflows: number
    unresolvedExceptions: number
  }
  recentWorkflows: WorkflowRun[]
}

export type SitesScreenData = {
  rows: OverviewRow[]
  totalRows: number
}

export type SiteWorkspaceData = {
  site: Site
  health: SiteHealth | null
  agents: Agent[]
  machines: Machine[]
  workflows: WorkflowRun[]
  recentAudit: AuditEvent[]
  services: SiteServicesView[]
  blockers: string[]
  artifacts: Artifact[]
  images: Image[]
  profiles: Profile[]
  syncJobs: SyncJob[]
  imagePresets: ImagePreset[]
}

export type MachineRow = {
  machine: Machine
  site: Site | null
  activeWorkflowCount: number
  lastUpdated?: string
}

export type MachinesScreenData = {
  rows: MachineRow[]
  totalRows: number
}

export type MachineWorkspaceData = {
  machine: Machine
  site: Site | null
  workflows: WorkflowRun[]
  actionExecutions: ActionExecution[]
  approvals: Approval[]
  policyDecisions: PolicyDecision[]
  auditEvents: AuditEvent[]
  evidence: EvidenceRecord[]
  day2Actions: Day2Action[]
  images: Image[]
  profiles: Profile[]
  artifacts: Artifact[]
  blockers: string[]
}

export type WorkflowRow = {
  workflow: WorkflowRun
  site: Site | null
  machine: Machine | null
  failureDomain: 'control-plane' | 'site' | 'machine' | 'none'
}

export type WorkflowsScreenData = {
  rows: WorkflowRow[]
  totalRows: number
  summary: {
    queued: number
    running: number
    failed: number
  }
}

export type WorkflowWorkspaceData = {
  workflow: WorkflowRun
  events: WorkflowEvent[]
  site: Site | null
  machine: Machine | null
  execution: ActionExecution | null
  evidence: EvidenceRecord[]
  approvals: Approval[]
  policyDecisions: PolicyDecision[]
}

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

function createSproutClient() {
  const origin =
    typeof window !== 'undefined' &&
    window.location?.origin &&
    window.location.origin !== 'null'
      ? window.location.origin
      : 'http://localhost'
  return createClient<paths>({
    baseUrl: `${origin}/api/sprout`,
  })
}

async function requireData<T>(
  request: Promise<{
    data?: T
    error?: { message?: string; code?: string }
    response: Response
  }>,
  fallbackMessage: string,
) {
  const { data, error, response } = await request

  if (error) {
    throw new ApiError(error.message || fallbackMessage, response.status, error.code)
  }

  if (!data) {
    throw new ApiError(fallbackMessage, response.status)
  }

  return data
}

function sortStrings(values: string[]) {
  return [...values].sort((left, right) => left.localeCompare(right))
}

function textMatches(value: string, query: string) {
  if (!query) return true
  return value.toLowerCase().includes(query.toLowerCase())
}

function latestTimestamp(...values: Array<string | null | undefined>) {
  return values
    .filter((value): value is string => Boolean(value))
    .sort((left, right) => new Date(right).getTime() - new Date(left).getTime())[0]
}

function toTime(value?: string | null) {
  return value ? new Date(value).getTime() : 0
}

function paginate<T>(items: T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize
  return items.slice(start, start + pageSize)
}

function mapTrustState(site: Site, health: SiteHealth | null): OverviewRow['trustState'] {
  if (!health) return 'pending'
  if (site.status === 'degraded' || health.staleAgents > 0) return 'degraded'
  if (health.activeAgents > 0) return 'trusted'
  return 'pending'
}

function mapReadinessState(
  site: Site,
  health: SiteHealth | null,
  activeWorkflows: number,
): OverviewRow['readinessState'] {
  if (site.status === 'disabled') return 'blocked'
  if (!health) return 'degraded'
  if (site.status === 'degraded' || health.staleAgents > 0) return 'degraded'
  if (health.pendingDiscoveries > 0 && activeWorkflows === 0) return 'blocked'
  return 'ready'
}

function computeOverviewRows(
  sites: Site[],
  siteHealths: SiteHealth[],
  workflows: WorkflowRun[],
): OverviewRow[] {
  return sites.map((site) => {
    const health = siteHealths.find((candidate) => candidate.siteId === site.id) || null
    const siteWorkflows = workflows.filter((workflow) => workflow.siteId === site.id)
    const activeWorkflows = siteWorkflows.filter((workflow) =>
      ['pending', 'running'].includes(workflow.status),
    ).length
    const unresolvedExceptions =
      siteWorkflows.filter((workflow) => workflow.status === 'failed').length +
      (health?.staleAgents || 0)

    return {
      site,
      health,
      trustState: mapTrustState(site, health),
      readinessState: mapReadinessState(site, health, activeWorkflows),
      activeWorkflows,
      unresolvedExceptions,
      lastConfirmed: health?.lastHeartbeatAt,
    }
  })
}

function sortOverviewRows(
  rows: OverviewRow[],
  sort: OverviewSearch['sort'] | SitesSearch['sort'],
  dir: 'asc' | 'desc',
) {
  const direction = dir === 'asc' ? 1 : -1
  return [...rows].sort((left, right) => {
    let result = 0

    switch (sort) {
      case 'exceptions':
        result = left.unresolvedExceptions - right.unresolvedExceptions
        break
      case 'trust':
        result = left.trustState.localeCompare(right.trustState)
        break
      case 'readiness':
        result = left.readinessState.localeCompare(right.readinessState)
        break
      case 'lastConfirmed':
        result =
          new Date(left.lastConfirmed || 0).getTime() -
          new Date(right.lastConfirmed || 0).getTime()
        break
      case 'name':
      default:
        result = left.site.name.localeCompare(right.site.name)
    }

    return result * direction
  })
}

async function getSiteHealths(client: SproutClient, sites: Site[]) {
  return Promise.all(
    sites.map(async (site) => {
      try {
        return await requireData(
          client.GET('/v1/sites/{siteId}/health', {
            params: { path: { siteId: site.id } },
          }),
          `Failed to load health for ${site.name}`,
        )
      } catch {
        return null
      }
    }),
  ).then((items) => items.filter((item): item is SiteHealth => Boolean(item)))
}

async function listSites(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/sites'),
    'Failed to load sites',
  )
  return result.items as Site[]
}

async function listMachines(client: SproutClient, siteId?: string) {
  const result = await requireData(
    client.GET('/v1/machines', {
      params: siteId ? { query: { siteId } } : undefined,
    }),
    'Failed to load machines',
  )

  return result.items as Machine[]
}

async function listWorkflows(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/workflows'),
    'Failed to load workflows',
  )

  return result.items as WorkflowRun[]
}

async function listAgents(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/agents'),
    'Failed to load agents',
  )

  return result.items as Agent[]
}

async function listAuditEvents(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/audit-events'),
    'Failed to load audit events',
  )

  return result.items as AuditEvent[]
}

async function listActionExecutions(client: SproutClient, machineId?: string) {
  const result = await requireData(
    client.GET('/v1/action-executions', {
      params: machineId ? { query: { machineId } } : undefined,
    }),
    'Failed to load action executions',
  )

  return result.items as ActionExecution[]
}

async function listApprovals(client: SproutClient, machineId?: string) {
  const result = await requireData(
    client.GET('/v1/approvals', {
      params: machineId ? { query: { machineId } } : undefined,
    }),
    'Failed to load approvals',
  )

  return result.items as Approval[]
}

async function listPolicyDecisions(client: SproutClient, machineId?: string) {
  const result = await requireData(
    client.GET('/v1/policy-decisions', {
      params: machineId ? { query: { machineId } } : undefined,
    }),
    'Failed to load policy decisions',
  )

  return result.items as PolicyDecision[]
}

async function listWorkflowEvents(client: SproutClient, workflowId: string) {
  const result = await requireData(
    client.GET('/v1/workflows/{workflowId}/events', {
      params: { path: { workflowId } },
    }),
    'Failed to load workflow events',
  )

  return result.items as WorkflowEvent[]
}

async function listDay2Actions(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/day2-actions'),
    'Failed to load day-2 actions',
  )

  return result.items as Day2Action[]
}

async function listArtifacts(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/artifacts'),
    'Failed to load artifact sources',
  )

  return result.items as Artifact[]
}

async function listImages(client: SproutClient) {
  const result = await requireData(client.GET('/v1/images'), 'Failed to load images')
  return result.items as Image[]
}

async function listImagePresets(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/image-presets'),
    'Failed to load image presets',
  )
  return result.items as ImagePreset[]
}

async function listSyncJobs(client: SproutClient, siteId?: string) {
  const result = await requireData(
    client.GET('/v1/sync-jobs', {
      params: siteId ? { query: { siteId } } : undefined,
    }),
    'Failed to load artifact sync jobs',
  )
  return result.items as SyncJob[]
}

async function listProfiles(client: SproutClient) {
  const result = await requireData(
    client.GET('/v1/profiles'),
    'Failed to load profiles',
  )
  return result.items as Profile[]
}

export async function fetchOverviewData(search: OverviewSearch) {
  const client = createSproutClient()
  const sites = await listSites(client)
  const [healths, workflows] = await Promise.all([
    getSiteHealths(client, sites),
    listWorkflows(client),
  ])

  const filtered = sortOverviewRows(
    computeOverviewRows(sites, healths, workflows).filter((row) => {
      if (!textMatches(row.site.name, search.q) && !textMatches(row.site.slug, search.q)) {
        return false
      }

      if (search.trust.length > 0 && !search.trust.includes(row.trustState)) {
        return false
      }

      if (
        search.readiness.length > 0 &&
        !search.readiness.includes(row.readinessState)
      ) {
        return false
      }

      if (search.degraded && row.trustState !== 'degraded') {
        return false
      }

      if (search.hasActiveWork && row.activeWorkflows === 0) {
        return false
      }

      return true
    }),
    search.sort,
    search.dir,
  )

  return {
    rows: paginate(filtered, search.page, search.pageSize),
    totalRows: filtered.length,
    summary: {
      totalSites: sites.length,
      degradedSites: filtered.filter((row) => row.trustState === 'degraded').length,
      activeWorkflows: workflows.filter((workflow) =>
        ['pending', 'running'].includes(workflow.status),
      ).length,
      unresolvedExceptions: filtered.reduce(
        (total, row) => total + row.unresolvedExceptions,
        0,
      ),
    },
    recentWorkflows: [...workflows]
      .sort(
        (left, right) =>
          toTime(right.startedAt) - toTime(left.startedAt),
      )
      .slice(0, 6),
  } satisfies OverviewScreenData
}

export async function fetchSitesData(search: SitesSearch) {
  const client = createSproutClient()
  const sites = await listSites(client)
  const [healths, workflows] = await Promise.all([
    getSiteHealths(client, sites),
    listWorkflows(client),
  ])

  const rows = sortOverviewRows(
    computeOverviewRows(sites, healths, workflows).filter((row) => {
      const environment = row.site.labels.environment || 'unknown'

      if (!textMatches(row.site.name, search.q) && !textMatches(row.site.slug, search.q)) {
        return false
      }
      if (search.environment.length > 0 && !search.environment.includes(environment)) {
        return false
      }
      if (search.trust.length > 0 && !search.trust.includes(row.trustState)) {
        return false
      }
      if (
        search.readiness.length > 0 &&
        !search.readiness.includes(row.readinessState)
      ) {
        return false
      }
      if (search.degraded && row.trustState !== 'degraded') {
        return false
      }
      return true
    }),
    search.sort,
    search.dir,
  )

  return {
    rows: paginate(rows, search.page, search.pageSize),
    totalRows: rows.length,
  } satisfies SitesScreenData
}

export async function fetchSiteWorkspace(
  siteId: string,
  _search: SiteDetailSearch,
) {
  const client = createSproutClient()
  const [site, health, agents, machines, workflows, auditEvents, artifacts, images, profiles, syncJobs, imagePresets] =
    await Promise.all([
      requireData(
        client.GET('/v1/sites/{siteId}', { params: { path: { siteId } } }),
        'Failed to load site',
      ) as Promise<Site>,
      requireData(
        client.GET('/v1/sites/{siteId}/health', { params: { path: { siteId } } }),
        'Failed to load site health',
      ).catch(() => null) as Promise<SiteHealth | null>,
      listAgents(client),
      listMachines(client, siteId),
      listWorkflows(client),
      listAuditEvents(client),
      listArtifacts(client),
      listImages(client),
      listProfiles(client),
      listSyncJobs(client, siteId).catch(() => [] as SyncJob[]),
      listImagePresets(client).catch(() => [] as ImagePreset[]),
    ])

  const siteAgents = agents.filter((agent) => agent.siteId === siteId)
  const siteWorkflows = workflows.filter((workflow) => workflow.siteId === siteId)
  const siteAudit = auditEvents
    .filter(
      (event) =>
        event.resourceId === siteId ||
        event.metadata?.siteId === siteId ||
        siteWorkflows.some((workflow) => workflow.id === event.resourceId) ||
        machines.some((machine) => machine.id === event.resourceId),
    )
    .slice(0, 8)

  const blockers = [
    health?.staleAgents ? `${health.staleAgents} stale agents need operator review.` : null,
    health?.pendingDiscoveries
      ? `${health.pendingDiscoveries} discoveries are still awaiting acceptance.`
      : null,
    siteWorkflows.some((workflow) => workflow.status === 'failed')
      ? 'A failed workflow is currently unresolved at this site boundary.'
      : null,
  ].filter((value): value is string => Boolean(value))

  const services: SiteServicesView[] = [
    {
      label: 'Agent connectivity',
      value: `${health?.activeAgents || 0} active / ${health?.registeredAgents || 0} registered`,
      tone: (health?.staleAgents || 0) > 0 ? 'warn' : 'good',
    },
    {
      label: 'Discoveries pending',
      value: `${health?.pendingDiscoveries || 0}`,
      tone: (health?.pendingDiscoveries || 0) > 0 ? 'warn' : 'good',
    },
    {
      label: 'Artifact sources',
      value: `${artifacts.length} configured`,
      tone: artifacts.length > 0 ? 'good' : 'danger',
    },
    {
      label: 'Provisioning images',
      value: `${images.length} available`,
      tone: images.length > 0 ? 'good' : 'warn',
    },
  ]

  return {
    site,
    health,
    agents: siteAgents,
    machines,
    workflows: siteWorkflows,
    recentAudit: siteAudit,
    services,
    blockers,
    artifacts,
    images,
    profiles,
    syncJobs,
    imagePresets,
  } satisfies SiteWorkspaceData
}

export async function fetchMachinesData(search: MachinesSearch) {
  const client = createSproutClient()
  const [sites, machines, workflows, actionExecutions] = await Promise.all([
    listSites(client),
    listMachines(client),
    listWorkflows(client),
    listActionExecutions(client),
  ])

  const rows = machines
    .map((machine) => {
      const machineWorkflows = workflows.filter((workflow) => workflow.machineId === machine.id)
      const machineExecutions = actionExecutions.filter(
        (execution) => execution.machineId === machine.id,
      )

      return {
        machine,
        site: sites.find((site) => site.id === machine.siteId) || null,
        activeWorkflowCount: machineWorkflows.filter((workflow) =>
          ['pending', 'running'].includes(workflow.status),
        ).length,
        lastUpdated: latestTimestamp(
          ...machineWorkflows.flatMap((workflow) => [workflow.completedAt, workflow.startedAt]),
          ...machineExecutions.map((execution) => execution.updatedAt),
        ),
      } satisfies MachineRow
    })
    .filter((row) => {
      if (
        !textMatches(row.machine.hostname || '', search.q) &&
        !textMatches(row.machine.serialNumber || '', search.q) &&
        !textMatches(row.machine.assetTag || '', search.q)
      ) {
        return false
      }

      if (search.site.length > 0 && !search.site.includes(row.machine.siteId)) {
        return false
      }

      if (
        search.lifecycle.length > 0 &&
        !search.lifecycle.includes(row.machine.lifecycleState)
      ) {
        return false
      }

      if (search.status.length > 0 && !search.status.includes(row.machine.powerState)) {
        return false
      }

      if (search.hasActiveWorkflow && row.activeWorkflowCount === 0) {
        return false
      }

      return true
    })
    .sort((left, right) => {
      const direction = search.dir === 'asc' ? 1 : -1

      let result = 0
      switch (search.sort) {
        case 'site':
          result = (left.site?.name || '').localeCompare(right.site?.name || '')
          break
        case 'hostname':
          result = (left.machine.hostname || '').localeCompare(
            right.machine.hostname || '',
          )
          break
        case 'lifecycle':
          result = left.machine.lifecycleState.localeCompare(right.machine.lifecycleState)
          break
        case 'updatedAt':
        default:
          result =
            new Date(left.lastUpdated || 0).getTime() -
            new Date(right.lastUpdated || 0).getTime()
      }

      return result * direction
    })

  return {
    rows: paginate(rows, search.page, search.pageSize),
    totalRows: rows.length,
  } satisfies MachinesScreenData
}

export async function fetchMachineWorkspace(machineId: string) {
  const client = createSproutClient()
  const [machine, workflows, actionExecutions, approvals, policyDecisions, auditEvents, day2Actions, images, profiles, artifacts, sites] =
    await Promise.all([
      requireData(
        client.GET('/v1/machines/{machineId}', {
          params: { path: { machineId } },
        }),
        'Failed to load machine',
      ) as Promise<Machine>,
      listWorkflows(client),
      listActionExecutions(client, machineId),
      listApprovals(client, machineId),
      listPolicyDecisions(client, machineId),
      listAuditEvents(client),
      listDay2Actions(client),
      listImages(client),
      listProfiles(client),
      listArtifacts(client),
      listSites(client),
    ])

  const machineWorkflows = workflows.filter((workflow) => workflow.machineId === machineId)
  const machineAudit = auditEvents.filter(
    (event) => event.resourceId === machineId || event.metadata?.machineId === machineId,
  )
  const evidence = (
    await Promise.all(
      actionExecutions.flatMap((execution) =>
        execution.id
          ? [
              requireData(
                client.GET('/v1/action-executions/{executionId}/evidence', {
                  params: { path: { executionId: execution.id } },
                }),
                'Failed to load evidence',
              ).catch(() => ({ items: [] as EvidenceRecord[] })),
            ]
          : [],
      ),
    )
  ).flatMap((item) => item.items as EvidenceRecord[])

  const blockers = [
    machine.lifecycleState === 'failed'
      ? 'Machine lifecycle is failed. Review evidence before attempting new work.'
      : null,
    approvals.some((approval) => approval.decision === 'rejected')
      ? 'A recent approval was rejected for this machine.'
      : null,
    policyDecisions.some((decision) => !decision.allowed)
      ? 'A recent policy decision denied at least one requested action.'
      : null,
  ].filter((value): value is string => Boolean(value))

  return {
    machine,
    site: sites.find((site) => site.id === machine.siteId) || null,
    workflows: machineWorkflows,
    actionExecutions,
    approvals,
    policyDecisions,
    auditEvents: machineAudit,
    evidence,
    day2Actions,
    images,
    profiles,
    artifacts,
    blockers,
  } satisfies MachineWorkspaceData
}

export async function fetchWorkflowsData(search: WorkflowsSearch) {
  const client = createSproutClient()
  const [workflows, sites, machines] = await Promise.all([
    listWorkflows(client),
    listSites(client),
    listMachines(client),
  ])

  const rows = workflows
    .map((workflow) => {
      const site = sites.find((item) => item.id === workflow.siteId) || null
      const machine = machines.find((item) => item.id === workflow.machineId) || null
      const failureDomain: WorkflowRow['failureDomain'] =
        workflow.status !== 'failed'
          ? 'none'
          : site?.status === 'degraded'
            ? 'site'
            : machine?.lifecycleState === 'failed'
              ? 'machine'
              : 'control-plane'

      return { workflow, site, machine, failureDomain } satisfies WorkflowRow
    })
    .filter((row) => {
      if (
        !textMatches(row.workflow.requestedBy, search.q) &&
        !textMatches(row.workflow.type, search.q) &&
        !textMatches(row.machine?.hostname || '', search.q) &&
        !textMatches(row.site?.name || '', search.q)
      ) {
        return false
      }

      if (search.site.length > 0 && !search.site.includes(row.workflow.siteId)) {
        return false
      }
      if (search.type.length > 0 && !search.type.includes(row.workflow.type)) {
        return false
      }
      if (search.status.length > 0 && !search.status.includes(row.workflow.status)) {
        return false
      }
      if (search.actor.length > 0 && !search.actor.includes(row.workflow.requestedBy)) {
        return false
      }
      if (search.from && toTime(row.workflow.startedAt) < toTime(search.from)) {
        return false
      }
      if (
        search.to &&
        toTime(latestTimestamp(row.workflow.completedAt, row.workflow.startedAt)) >
          toTime(search.to)
      ) {
        return false
      }
      return true
    })
    .sort((left, right) => {
      const direction = search.dir === 'asc' ? 1 : -1
      let result = 0
      switch (search.sort) {
        case 'startedAt':
          result = toTime(left.workflow.startedAt) - toTime(right.workflow.startedAt)
          break
        case 'status':
          result = left.workflow.status.localeCompare(right.workflow.status)
          break
        case 'updatedAt':
        default:
          result =
            toTime(latestTimestamp(left.workflow.completedAt, left.workflow.startedAt)) -
            toTime(latestTimestamp(right.workflow.completedAt, right.workflow.startedAt))
      }

      return result * direction
    })

  return {
    rows: paginate(rows, search.page, search.pageSize),
    totalRows: rows.length,
    summary: {
      queued: workflows.filter((workflow) => workflow.status === 'pending').length,
      running: workflows.filter((workflow) => workflow.status === 'running').length,
      failed: workflows.filter((workflow) => workflow.status === 'failed').length,
    },
  } satisfies WorkflowsScreenData
}

export async function fetchWorkflowWorkspace(
  workflowId: string,
  _search: WorkflowDetailSearch,
) {
  const client = createSproutClient()
  const workflow = (await requireData(
    client.GET('/v1/workflows/{workflowId}', {
      params: { path: { workflowId } },
    }),
    'Failed to load workflow',
  )) as WorkflowRun

  const [events, machineWorkspace] = await Promise.all([
    listWorkflowEvents(client, workflowId),
    fetchMachineWorkspace(workflow.machineId),
  ])

  const execution =
    machineWorkspace.actionExecutions.find(
      (candidate) => candidate.workflowId === workflowId,
    ) || null
  const evidence = execution
    ? machineWorkspace.evidence.filter((record) => record.executionId === execution.id)
    : []

  return {
    workflow,
    events,
    site: machineWorkspace.site,
    machine: machineWorkspace.machine,
    execution,
    evidence,
    approvals: machineWorkspace.approvals,
    policyDecisions: machineWorkspace.policyDecisions,
  } satisfies WorkflowWorkspaceData
}

export async function createSite(payload: CreateSiteRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/sites', { body: payload }),
    'Failed to create site',
  )) as Site
}

export async function performMachineWorkflowAction(
  machineId: string,
  action: MachineActionName,
  payload:
    | ActionRequest
    | ProvisionMachineRequest
    | ImageMachineRequest
    | BootSourceRequest,
) {
  const client = createSproutClient()
  const request =
    action === 'commission'
      ? client.POST('/v1/machines/{machineId}/actions/commission', {
          params: { path: { machineId } },
          body: payload as ActionRequest,
        })
      : action === 'provision'
        ? client.POST('/v1/machines/{machineId}/actions/provision', {
            params: { path: { machineId } },
            body: payload as ProvisionMachineRequest,
          })
        : action === 'image'
          ? client.POST('/v1/machines/{machineId}/actions/image', {
              params: { path: { machineId } },
              body: payload as ImageMachineRequest,
            })
          : action === 'power-on'
            ? client.POST('/v1/machines/{machineId}/actions/power-on', {
                params: { path: { machineId } },
                body: payload as ActionRequest,
              })
            : action === 'power-off'
              ? client.POST('/v1/machines/{machineId}/actions/power-off', {
                  params: { path: { machineId } },
                  body: payload as ActionRequest,
                })
              : action === 'power-cycle'
                ? client.POST('/v1/machines/{machineId}/actions/power-cycle', {
                    params: { path: { machineId } },
                    body: payload as ActionRequest,
                  })
                : action === 'boot-source'
                  ? client.POST('/v1/machines/{machineId}/actions/boot-source', {
                      params: { path: { machineId } },
                      body: payload as BootSourceRequest,
                    })
                  : client.POST('/v1/machines/{machineId}/actions/release', {
                      params: { path: { machineId } },
                      body: payload as ActionRequest,
                    })

  return (await requireData(request, `Failed to ${action} machine`)) as WorkflowRun
}

export async function performDay2Action(payload: ExecuteActionRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/action-executions', { body: payload }),
    'Failed to create day-2 action execution',
  )) as ActionExecution
}

export async function createApproval(payload: ApprovalRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/approvals', { body: payload }),
    'Failed to create approval',
  )) as Approval
}

export async function createSyncJob(payload: CreateSyncJobRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/sync-jobs', { body: payload }),
    'Failed to trigger artifact sync job',
  )) as SyncJob
}

export async function createArtifact(payload: CreateArtifactRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/artifacts', { body: payload }),
    'Failed to create artifact source',
  )) as Artifact
}

export async function createImage(payload: CreateImageRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/images', { body: payload }),
    'Failed to create provisioning image',
  )) as Image
}

export async function createProfile(payload: CreateProfileRequest) {
  const client = createSproutClient()
  return (await requireData(
    client.POST('/v1/profiles', { body: payload }),
    'Failed to create provisioning profile',
  )) as Profile
}

export async function fetchTalosVersions() {
  const client = createSproutClient()
  const result = await requireData(
    client.GET('/v1/talos/versions'),
    'Failed to load Talos versions',
  )
  return result.items as string[]
}

export async function fetchTalosExtensions(version: string) {
  const client = createSproutClient()
  const result = await requireData(
    client.GET('/v1/talos/extensions', {
      params: version ? { query: { version } } : undefined,
    }),
    'Failed to load Talos official extensions',
  )
  return result.items as TalosExtension[]
}

export async function importPresetForSite(input: {
  siteId: string
  preset: ImagePreset
  artifactBaseUrl: string
  versionOverride?: string
  includeStage2?: boolean
  talosSchematic?: string
  talosExtensions?: string[]
  talosExtraKernelArgs?: string[]
  nixosSource?: 'community' | 'hydra'
  upstreamBaseUrl?: string
}) {
  const effectiveVersion = input.versionOverride?.trim() || input.preset.version
  const baseId = `${input.preset.osFamily}-${effectiveVersion}-${input.preset.architecture}`
  const artifactRef = `${baseId}-cache`
  const prefix = `${input.preset.osFamily}/${effectiveVersion}/${input.preset.architecture}`

  const upstream: UpstreamSpec = {
    ...input.preset.upstream,
    version: effectiveVersion,
    includeStage2: Boolean(input.includeStage2),
    ...(input.talosSchematic?.trim() ? { talosSchematic: input.talosSchematic.trim() } : {}),
    ...(input.talosExtensions && input.talosExtensions.length > 0
      ? { talosExtensions: input.talosExtensions }
      : {}),
    ...(input.talosExtraKernelArgs && input.talosExtraKernelArgs.length > 0
      ? { talosExtraKernelArgs: input.talosExtraKernelArgs }
      : {}),
    ...(input.nixosSource ? { nixosSource: input.nixosSource } : {}),
    ...(input.upstreamBaseUrl?.trim() ? { baseUrl: input.upstreamBaseUrl.trim() } : {}),
  }

  const artifact = await createArtifact({
    ref: artifactRef,
    name: `${input.preset.osFamily} ${effectiveVersion} (${input.preset.architecture}) Cache`,
    backend: 'filesystem',
    baseUrl: input.artifactBaseUrl.trim(),
    prefix,
    upstream,
  })

  const image = await createImage({
    ref: baseId,
    name: `${input.preset.osFamily} ${effectiveVersion} (${input.preset.architecture})`,
    architecture: input.preset.architecture,
    osFamily: input.preset.osFamily,
    artifactRef,
    kernelPath: input.preset.kernelPath,
    initrdPath: input.preset.initrdPath,
    kernelArgs: input.preset.recommendedCmdline,
    ...(input.includeStage2 && input.preset.stage2Path
      ? { stage2Path: input.preset.stage2Path }
      : {}),
  })

  const syncJob = await createSyncJob({
    siteId: input.siteId,
    artifactRef,
    mode: 'preseed',
  })

  return { artifact, image, syncJob }
}
