import { http, HttpResponse } from 'msw'
import { mockDb } from './data'
import type {
  ActionExecution,
  Approval,
  ApprovalRequest,
  Artifact,
  AuditEvent,
  CreateArtifactRequest,
  CreateImageRequest,
  CreateProfileRequest,
  CreateSyncJobRequest,
  ExecuteActionRequest,
  Image,
  Machine,
  Profile,
  SyncJob,
  WorkflowEvent,
  WorkflowRun,
} from '~/api/sprout'

const apiRoute = (path: string) => `/api/sprout${path}`

function nextId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`
}

function nowIso() {
  return new Date().toISOString()
}

function jsonError(status: number, code: string, message: string) {
  return HttpResponse.json({ code, message }, { status })
}

function machineActionType(pathname: string): WorkflowRun['type'] {
  if (pathname.endsWith('/commission')) return 'commission'
  if (pathname.endsWith('/provision')) return 'provision'
  if (pathname.endsWith('/image')) return 'image'
  if (pathname.endsWith('/power-on')) return 'power-on'
  if (pathname.endsWith('/power-off')) return 'power-off'
  if (pathname.endsWith('/power-cycle')) return 'power-cycle'
  if (pathname.endsWith('/boot-source')) return 'boot-source'
  return 'release'
}

function pushWorkflowEvent(event: WorkflowEvent) {
  mockDb.workflowEvents.push(event)
}

function pushAuditEvent(event: AuditEvent) {
  mockDb.auditEvents.unshift(event)
}

function createWorkflowForMachine(
  machine: Machine,
  type: WorkflowRun['type'],
  requestedBy: string,
  resultSummary: string,
) {
  const startedAt = nowIso()
  const workflow: WorkflowRun = {
    id: nextId('wf'),
    machineId: machine.id,
    siteId: machine.siteId,
    type,
    status: 'pending',
    requestedBy,
    assignedAgentId: mockDb.agents.find((agent) => agent.siteId === machine.siteId)?.id || '',
    leaseExpiresAt: nowIso(),
    startedAt,
    completedAt: null,
    resultSummary,
  }

  mockDb.workflows.unshift(workflow)
  pushWorkflowEvent({
    id: nextId('evt'),
    workflowId: workflow.id,
    status: 'pending',
    message: `${type} request accepted by the control plane.`,
    details: { boundary: 'control-plane' },
    createdAt: startedAt,
  })

  pushAuditEvent({
    id: nextId('audit'),
    actorType: 'user',
    actorId: requestedBy || 'operator',
    resourceType: 'workflow',
    resourceId: workflow.id,
    action: `${type}.requested`,
    outcome: 'accepted',
    timestamp: startedAt,
    metadata: { siteId: machine.siteId, machineId: machine.id },
  })

  if (type === 'commission') {
    machine.lifecycleState = 'commissioning'
  }

  if (type === 'provision') {
    machine.lifecycleState = 'provisioning'
  }

  if (type === 'release') {
    machine.lifecycleState = 'releasing'
  }

  if (type === 'power-on') {
    machine.powerState = 'on'
  }

  if (type === 'power-off') {
    machine.powerState = 'off'
  }

  if (type === 'power-cycle') {
    machine.powerState = 'cycling'
  }

  return workflow
}

export const handlers = [
  http.get(apiRoute('/v1/sites'), () => HttpResponse.json({ items: mockDb.sites })),
  http.post(apiRoute('/v1/sites'), async ({ request }) => {
    const body = (await request.json()) as { name: string; slug: string; labels?: Record<string, string> }

    if (!body.name || !body.slug) {
      return jsonError(400, 'invalid_site', 'Both name and slug are required.')
    }

    const site = {
      id: nextId('site'),
      name: body.name,
      slug: body.slug,
      status: 'pending',
      labels: body.labels || {},
      agentCount: 0,
    } as const

    mockDb.sites.unshift(site)
    mockDb.siteHealths.unshift({
      siteId: site.id,
      status: 'pending',
      registeredAgents: 0,
      activeAgents: 0,
      staleAgents: 0,
      pendingDiscoveries: 0,
      lastHeartbeatAt: nowIso(),
    })

    pushAuditEvent({
      id: nextId('audit'),
      actorType: 'user',
      actorId: 'operator',
      resourceType: 'site',
      resourceId: site.id,
      action: 'site.create',
      outcome: 'created',
      timestamp: nowIso(),
      metadata: { siteId: site.id },
    })

    return HttpResponse.json(site, { status: 201 })
  }),
  http.get(apiRoute('/v1/sites/:siteId'), ({ params }) => {
    const site = mockDb.sites.find((item) => item.id === params.siteId)
    return site ? HttpResponse.json(site) : jsonError(404, 'site_not_found', 'Site not found.')
  }),
  http.get(apiRoute('/v1/sites/:siteId/health'), ({ params }) => {
    const health = mockDb.siteHealths.find((item) => item.siteId === params.siteId)
    return health
      ? HttpResponse.json(health)
      : jsonError(404, 'health_not_found', 'Site health not found.')
  }),
  http.get(apiRoute('/v1/machines'), ({ request }) => {
    const siteId = new URL(request.url).searchParams.get('siteId')
    const items = siteId
      ? mockDb.machines.filter((machine) => machine.siteId === siteId)
      : mockDb.machines
    return HttpResponse.json({ items })
  }),
  http.get(apiRoute('/v1/machines/:machineId'), ({ params }) => {
    const machine = mockDb.machines.find((item) => item.id === params.machineId)
    return machine
      ? HttpResponse.json(machine)
      : jsonError(404, 'machine_not_found', 'Machine not found.')
  }),
  http.get(apiRoute('/v1/workflows'), () => HttpResponse.json({ items: mockDb.workflows })),
  http.get(apiRoute('/v1/workflows/:workflowId'), ({ params }) => {
    const workflow = mockDb.workflows.find((item) => item.id === params.workflowId)
    return workflow
      ? HttpResponse.json(workflow)
      : jsonError(404, 'workflow_not_found', 'Workflow not found.')
  }),
  http.get(apiRoute('/v1/workflows/:workflowId/events'), ({ params }) => {
    return HttpResponse.json({
      items: mockDb.workflowEvents.filter((item) => item.workflowId === params.workflowId),
    })
  }),
  http.get(apiRoute('/v1/agents'), () => HttpResponse.json({ items: mockDb.agents })),
  http.get(apiRoute('/v1/audit-events'), () => HttpResponse.json({ items: mockDb.auditEvents })),
  http.get(apiRoute('/v1/day2-actions'), () => HttpResponse.json({ items: mockDb.day2Actions })),
  http.get(apiRoute('/v1/action-executions'), ({ request }) => {
    const machineId = new URL(request.url).searchParams.get('machineId')
    const items = machineId
      ? mockDb.actionExecutions.filter((item) => item.machineId === machineId)
      : mockDb.actionExecutions
    return HttpResponse.json({ items })
  }),
  http.post(apiRoute('/v1/action-executions'), async ({ request }) => {
    const body = (await request.json()) as ExecuteActionRequest
    const machine = mockDb.machines.find((item) => item.id === body.machineId)

    if (!machine) {
      return jsonError(404, 'machine_not_found', 'Machine not found.')
    }

    const workflowId = nextId('wf-day2')
    const createdAt = nowIso()
    const updatedAt = nowIso()
    const execution: ActionExecution = {
      id: nextId('exec'),
      machineId: machine.id,
      siteId: machine.siteId,
      action: body.action,
      status: 'pending',
      requestedBy: 'operator',
      approvalId: body.approvalId,
      workflowId,
      reason: body.reason || '',
      command: body.command || '',
      imageRef: body.imageRef || '',
      profileRef: body.profileRef || '',
      resultSummary: `Queued ${body.action} day-2 action.`,
      createdAt,
      updatedAt,
    }

    mockDb.actionExecutions.unshift(execution)
    mockDb.workflows.unshift({
      id: execution.workflowId || nextId('wf'),
      machineId: machine.id,
      siteId: machine.siteId,
      type: 'day2',
      status: 'pending',
      requestedBy: 'operator',
      assignedAgentId: mockDb.agents.find((agent) => agent.siteId === machine.siteId)?.id || '',
      leaseExpiresAt: nowIso(),
      startedAt: createdAt,
      completedAt: null,
      resultSummary: execution.resultSummary,
    })

    pushWorkflowEvent({
      id: nextId('evt'),
      workflowId,
      status: 'pending',
      message: `${body.action} queued for delegated execution.`,
      details: { boundary: 'site' },
      createdAt,
    })

    pushAuditEvent({
      id: nextId('audit'),
      actorType: 'user',
      actorId: 'operator',
      resourceType: 'machine',
      resourceId: machine.id,
      action: body.action,
      outcome: 'accepted',
      timestamp: createdAt,
      metadata: { machineId: machine.id, siteId: machine.siteId },
    })

    return HttpResponse.json(execution, { status: 201 })
  }),
  http.get(apiRoute('/v1/action-executions/:executionId/evidence'), ({ params }) => {
    return HttpResponse.json({
      items: mockDb.evidence.filter((item) => item.executionId === params.executionId),
    })
  }),
  http.get(apiRoute('/v1/approvals'), ({ request }) => {
    const machineId = new URL(request.url).searchParams.get('machineId')
    const items = machineId
      ? mockDb.approvals.filter((item) => item.machineId === machineId)
      : mockDb.approvals
    return HttpResponse.json({ items })
  }),
  http.post(apiRoute('/v1/approvals'), async ({ request }) => {
    const body = (await request.json()) as ApprovalRequest
    const machine = mockDb.machines.find((item) => item.id === body.machineId)

    if (!machine) {
      return jsonError(404, 'machine_not_found', 'Machine not found.')
    }

    const approval = {
      id: nextId('approval'),
      machineId: machine.id,
      siteId: machine.siteId,
      action: body.action,
      decision: body.decision,
      approvedBy: 'operator',
      reason: body.reason || '',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    } as Approval

    mockDb.approvals.unshift(approval)

    return HttpResponse.json(approval, { status: 201 })
  }),
  http.get(apiRoute('/v1/policy-decisions'), ({ request }) => {
    const machineId = new URL(request.url).searchParams.get('machineId')
    const items = machineId
      ? mockDb.policyDecisions.filter((item) => item.machineId === machineId)
      : mockDb.policyDecisions
    return HttpResponse.json({ items })
  }),
  http.get(apiRoute('/v1/artifacts'), () => HttpResponse.json({ items: mockDb.artifacts })),
  http.post(apiRoute('/v1/artifacts'), async ({ request }) => {
    const body = (await request.json()) as CreateArtifactRequest
    const artifact: Artifact = {
      id: nextId('artifact'),
      ref: body.ref,
      name: body.name,
      backend: body.backend,
      baseUrl: body.baseUrl,
      bucket: body.bucket,
      prefix: body.prefix,
      upstream: body.upstream,
    }
    mockDb.artifacts.push(artifact)
    return HttpResponse.json(artifact, { status: 201 })
  }),
  http.get(apiRoute('/v1/image-presets'), ({ request }) => {
    const osFamily = new URL(request.url).searchParams.get('osFamily')
    const items = osFamily
      ? mockDb.imagePresets.filter((item) => item.osFamily === osFamily)
      : mockDb.imagePresets
    return HttpResponse.json({ items })
  }),
  http.get(apiRoute('/v1/talos/versions'), () =>
    HttpResponse.json({ items: ['v1.13.13', 'v1.14.7', 'v1.14.8'] }),
  ),
  http.get(apiRoute('/v1/talos/extensions'), () =>
    HttpResponse.json({
      items: [
        {
          name: 'siderolabs/btrfs',
          ref: 'ghcr.io/siderolabs/btrfs:v1.14.8',
          description: 'Btrfs filesystem support',
        },
        {
          name: 'siderolabs/qemu-guest-agent',
          ref: 'ghcr.io/siderolabs/qemu-guest-agent:v1.14.8',
          description: 'QEMU Guest Agent',
        },
        {
          name: 'siderolabs/nvme-cli',
          ref: 'ghcr.io/siderolabs/nvme-cli:v1.14.8',
          description: 'NVMe management utilities',
        },
      ],
    }),
  ),
  http.get(apiRoute('/v1/images'), () => HttpResponse.json({ items: mockDb.images })),
  http.post(apiRoute('/v1/images'), async ({ request }) => {
    const body = (await request.json()) as CreateImageRequest
    const image: Image = {
      id: nextId('img'),
      ref: body.ref,
      name: body.name,
      architecture: body.architecture,
      osFamily: body.osFamily,
      artifactRef: body.artifactRef,
      kernelPath: body.kernelPath,
      initrdPath: body.initrdPath,
      stage2Path: body.stage2Path,
      kernelArgs: body.kernelArgs,
    }
    mockDb.images.push(image)
    return HttpResponse.json(image, { status: 201 })
  }),
  http.get(apiRoute('/v1/sync-jobs'), ({ request }) => {
    const siteId = new URL(request.url).searchParams.get('siteId')
    const items = siteId
      ? mockDb.syncJobs.filter((item) => item.siteId === siteId)
      : mockDb.syncJobs
    return HttpResponse.json({ items })
  }),
  http.post(apiRoute('/v1/sync-jobs'), async ({ request }) => {
    const body = (await request.json()) as CreateSyncJobRequest
    const job: SyncJob = {
      id: nextId('sync'),
      siteId: body.siteId,
      artifactRef: body.artifactRef,
      mode: body.mode,
      status: 'succeeded',
      resultSummary: `synced ${body.artifactRef} (${body.mode})`,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    mockDb.syncJobs.unshift(job)
    return HttpResponse.json(job, { status: 201 })
  }),
  http.get(apiRoute('/v1/profiles'), () => HttpResponse.json({ items: mockDb.profiles })),
  http.post(apiRoute('/v1/profiles'), async ({ request }) => {
    const body = (await request.json()) as CreateProfileRequest
    const profile: Profile = {
      id: nextId('profile'),
      ref: body.ref,
      name: body.name,
      cloudConfigTemplate: body.cloudConfigTemplate,
    }
    mockDb.profiles.push(profile)
    return HttpResponse.json(profile, { status: 201 })
  }),
  http.post(apiRoute('/v1/machines/:machineId/actions/:action'), async ({ params, request }) => {
    const machine = mockDb.machines.find((item) => item.id === params.machineId)

    if (!machine) {
      return jsonError(404, 'machine_not_found', 'Machine not found.')
    }

    if (
      params.action === 'provision' &&
      ['failed', 'retired', 'releasing'].includes(machine.lifecycleState)
    ) {
      return jsonError(
        409,
        'machine_blocked',
        'Machine cannot be provisioned from its current lifecycle state.',
      )
    }

    const body = (await request.json().catch(() => ({}))) as { requestedBy?: string }
    const workflow = createWorkflowForMachine(
      machine,
      machineActionType(request.url),
      body.requestedBy || 'operator',
      `${params.action} accepted for delegated execution.`,
    )

    return HttpResponse.json(workflow, { status: 202 })
  }),
]
