import { Link, createFileRoute, useNavigate } from '@tanstack/solid-router'
import { createQuery } from '@tanstack/solid-query'
import { For, Match, Show, Switch } from 'solid-js'
import { fetchSiteWorkspace } from '~/api/sprout'
import { Drawer, FreshnessPill, KeyValueList, Metric, PageHeader, PageSurface, Panel, StatusPill, TableLink, Timestamp } from '~/components/ui'
import { toneForStatus } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'
import {
  normalizeMachinesSearch,
  normalizeSiteDetailSearch,
  normalizeWorkflowsSearch,
} from '~/lib/search'

export const Route = createFileRoute('/_app/sites/$siteId/')({
  component: SiteDetailRoute,
})

function SiteDetailRoute() {
  const session = useSession()
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/sites/$siteId' })

  const query = createQuery(() => ({
    queryKey: queryKeys.siteWorkspace(params().siteId, search()),
    queryFn: () => fetchSiteWorkspace(session.token() || '', params().siteId, search()),
    enabled: session.status() === 'ready',
    refetchInterval: 10_000,
  }))

  const openPanel = (panel: 'evidence' | 'workflow' | 'none', patch?: Record<string, unknown>) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeSiteDetailSearch({
          ...previous,
          ...patch,
          panel,
        }),
    })

  return (
    <PageSurface>
      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading site workspace" subtitle="Collecting trust, readiness, machines, workflows, and audit context.">
            <p class="muted">This route hydrates the single-site execution boundary.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Site workspace unavailable" subtitle="The site detail query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <PageHeader
            title={query.data!.site.name}
            description={`Execution boundary · ${query.data!.site.slug}`}
            actions={
              <FreshnessPill
                staleAfterMs={10_000}
                timestamp={
                  query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
                }
              />
            }
          />

          <div class="metrics-grid">
            <Metric
              label="Site status"
              value={query.data!.site.status}
              tone={toneForStatus(query.data!.site.status) as 'good' | 'warn' | 'danger' | 'default'}
            />
            <Metric
              label="Active agents"
              value={query.data!.health?.activeAgents || 0}
              tone={(query.data!.health?.staleAgents || 0) > 0 ? 'warn' : 'good'}
            />
            <Metric
              label="Machines"
              value={query.data!.machines.length}
              tone="default"
            />
            <Metric
              label="Active workflows"
              value={
                query.data!.workflows.filter((workflow) =>
                  ['pending', 'running'].includes(workflow.status),
                ).length
              }
              tone="info"
            />
          </div>

          <div class="content-grid content-grid--wide">
            <div class="stack">
              <Panel title="Immediate posture" subtitle="Trust, readiness, and blockers stay above lower-frequency metadata.">
                <KeyValueList
                  items={[
                    {
                      label: 'Trust',
                      value: (
                        <StatusPill tone={toneForStatus(query.data!.site.status)}>
                          {query.data!.site.status}
                        </StatusPill>
                      ),
                    },
                    {
                      label: 'Last confirmed',
                      value: <Timestamp value={query.data!.health?.lastHeartbeatAt} />,
                    },
                    {
                      label: 'Pending discoveries',
                      value: query.data!.health?.pendingDiscoveries || 0,
                    },
                    {
                      label: 'Agents',
                      value: `${query.data!.health?.activeAgents || 0} active / ${query.data!.health?.registeredAgents || 0} registered`,
                    },
                  ]}
                />
              </Panel>

              <Panel title="Blockers" subtitle="Failure domains are explicit before any action is attempted.">
                <Show
                  when={query.data!.blockers.length > 0}
                  fallback={<p class="muted">No active blockers detected for this site.</p>}
                >
                  <div class="stack">
                    <For each={query.data!.blockers}>
                      {(blocker) => (
                        <div class="list-row list-row--danger">
                          <strong>{blocker()}</strong>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </Panel>

              <Panel title="Service context" subtitle="Current API-backed service signals available to operators.">
                <div class="stack">
                  <For each={query.data!.services}>
                    {(service) => (
                      <div class="list-row">
                        <div>
                          <strong>{service().label}</strong>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={service().tone}>{service().value}</StatusPill>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </Panel>
            </div>

            <div class="stack">
              <Panel title="Machines" subtitle="Site-scoped machine context links into the global machine inventory.">
                <div class="stack">
                  <For each={query.data!.machines}>
                    {(machine) => (
                      <div class="list-row">
                        <div>
                          <TableLink to={`/machines/${machine().id}`}>{machine().hostname || machine().id}</TableLink>
                          <div class="muted">
                            {machine().lifecycleState} · {machine().powerState}
                          </div>
                        </div>
                        <StatusPill tone={toneForStatus(machine().lifecycleState)}>
                          {machine().lifecycleState}
                        </StatusPill>
                      </div>
                    )}
                  </For>
                </div>
                <Link
                  class="button button--ghost"
                  to="/machines"
                  search={normalizeMachinesSearch({ site: [query.data!.site.id] })}
                >
                  Open site machines
                </Link>
              </Panel>

              <Panel title="Active workflows" subtitle="Delegated work remains adjacent to this site boundary.">
                <div class="stack">
                  <For each={query.data!.workflows}>
                    {(workflow) => (
                      <button
                        class="list-row list-row--button"
                        type="button"
                        onClick={() =>
                          openPanel('workflow', {
                            workflowId: workflow().id,
                          })
                        }
                      >
                        <div>
                          <strong>{workflow().type}</strong>
                          <div class="muted">{workflow().requestedBy}</div>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={toneForStatus(workflow().status)}>
                            {workflow().status}
                          </StatusPill>
                          <Timestamp value={workflow().completedAt || workflow().startedAt} />
                        </div>
                      </button>
                    )}
                  </For>
                </div>
                <Link
                  class="button button--ghost"
                  to="/workflows"
                  search={normalizeWorkflowsSearch({ site: [query.data!.site.id] })}
                >
                  Open site workflows
                </Link>
              </Panel>

              <Panel title="Recent audit" subtitle="Evidence and attribution preview stay inside the site workspace.">
                <div class="stack">
                  <For each={query.data!.recentAudit}>
                    {(event) => (
                      <button
                        class="list-row list-row--button"
                        type="button"
                        onClick={() =>
                          openPanel('evidence', {
                            eventId: event().id,
                          })
                        }
                      >
                        <div>
                          <strong>{event().action}</strong>
                          <div class="muted">
                            {event().actorId} · {event().resourceType}
                          </div>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={toneForStatus(event().outcome)}>{event().outcome}</StatusPill>
                          <Timestamp value={event().timestamp} />
                        </div>
                      </button>
                    )}
                  </For>
                </div>
              </Panel>
            </div>

            <Drawer
              title={search().panel === 'workflow' ? 'Workflow inspector' : 'Evidence inspector'}
              open={search().panel !== 'none'}
              onClose={() => openPanel('none', { eventId: undefined, workflowId: undefined })}
            >
              <Show when={search().panel === 'workflow'}>
                <div class="stack">
                  <For each={query.data!.workflows.filter((item) => item.id === search().workflowId)}>
                    {(workflow) => (
                      <KeyValueList
                        items={[
                          { label: 'Type', value: workflow().type },
                          { label: 'Status', value: workflow().status },
                          { label: 'Requested by', value: workflow().requestedBy },
                          { label: 'Started', value: <Timestamp value={workflow().startedAt} /> },
                          { label: 'Summary', value: workflow().resultSummary || 'No summary' },
                        ]}
                      />
                    )}
                  </For>
                </div>
              </Show>
              <Show when={search().panel === 'evidence'}>
                <div class="stack">
                  <For each={query.data!.recentAudit.filter((item) => item.id === search().eventId)}>
                    {(event) => (
                      <KeyValueList
                        items={[
                          { label: 'Action', value: event().action },
                          { label: 'Outcome', value: event().outcome },
                          { label: 'Actor', value: event().actorId },
                          { label: 'Timestamp', value: <Timestamp value={event().timestamp} /> },
                          {
                            label: 'Metadata',
                            value: JSON.stringify(event().metadata || {}, null, 2),
                          },
                        ]}
                      />
                    )}
                  </For>
                </div>
              </Show>
            </Drawer>
          </div>
        </Match>
      </Switch>
    </PageSurface>
  )
}
