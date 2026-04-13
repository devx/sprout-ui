import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { createQuery } from '@tanstack/solid-query'
import { For, Match, Show, Switch } from 'solid-js'
import { fetchWorkflowWorkspace } from '~/api/sprout'
import { Drawer, FreshnessPill, KeyValueList, PageHeader, PageSurface, Panel, StatusPill, Timestamp } from '~/components/ui'
import { toneForStatus } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'
import {
  defaultWorkflowDetailSearch,
  normalizeWorkflowDetailSearch,
  stripSearchDefaults,
} from '~/lib/search'

export const Route = createFileRoute('/_app/workflows/$workflowId')({
  validateSearch: normalizeWorkflowDetailSearch,
  search: {
    middlewares: [stripSearchDefaults(defaultWorkflowDetailSearch)],
  },
  component: WorkflowDetailRoute,
})

function WorkflowDetailRoute() {
  const session = useSession()
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/workflows/$workflowId' })

  const query = createQuery(() => ({
    queryKey: queryKeys.workflow(params().workflowId, search()),
    queryFn: () => fetchWorkflowWorkspace(session.token() || '', params().workflowId, search()),
    enabled: session.status() === 'ready',
    refetchInterval: 5_000,
  }))

  const openPanel = (panel: 'evidence' | 'logs' | 'none', eventId?: string) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeWorkflowDetailSearch({
          ...previous,
          panel,
          eventId,
        }),
    })

  return (
    <PageSurface>
      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading workflow detail" subtitle="Collecting timeline events, target context, and evidence.">
            <p class="muted">Workflow truth is hydrating.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Workflow detail unavailable" subtitle="The workflow detail query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <PageHeader
            title={`Workflow · ${query.data!.workflow.type}`}
            description={`${query.data!.machine?.hostname || query.data!.workflow.machineId} · ${query.data!.site?.name || query.data!.workflow.siteId}`}
            actions={
              <FreshnessPill
                staleAfterMs={5_000}
                timestamp={
                  query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
                }
              />
            }
          />

          <div class="content-grid content-grid--wide">
            <div class="stack">
              <Panel title="Intent and delegation" subtitle="Operator intent, target boundary, and current authoritative status.">
                <KeyValueList
                  items={[
                    { label: 'Requested by', value: query.data!.workflow.requestedBy },
                    { label: 'Status', value: query.data!.workflow.status },
                    { label: 'Site', value: query.data!.site?.name || query.data!.workflow.siteId },
                    { label: 'Machine', value: query.data!.machine?.hostname || query.data!.workflow.machineId },
                    { label: 'Started', value: <Timestamp value={query.data!.workflow.startedAt} /> },
                    { label: 'Summary', value: query.data!.workflow.resultSummary || 'No summary' },
                  ]}
                />
              </Panel>

              <Panel title="Timeline" subtitle="Intent creation, delegation, local execution, and authoritative completion remain distinct.">
                <div class="timeline">
                  <For each={query.data!.events}>
                    {(event) => (
                      <button
                        class="timeline__item"
                        type="button"
                        onClick={() => openPanel('logs', event().id)}
                      >
                        <div class="timeline__marker" />
                        <div class="timeline__content">
                          <div class="timeline__heading">
                            <strong>{event().message}</strong>
                            <StatusPill tone={toneForStatus(event().status)}>{event().status}</StatusPill>
                          </div>
                          <div class="muted">{event().details?.boundary || 'boundary not provided'}</div>
                          <Timestamp value={event().createdAt} />
                        </div>
                      </button>
                    )}
                  </For>
                </div>
              </Panel>
            </div>

            <div class="stack">
              <Panel title="Evidence" subtitle="Action execution evidence linked to the workflow where available.">
                <Show
                  when={query.data!.evidence.length > 0}
                  fallback={<p class="muted">No evidence records are attached to this workflow yet.</p>}
                >
                  <div class="stack">
                    <For each={query.data!.evidence}>
                      {(record) => (
                        <button
                          class="list-row list-row--button"
                          type="button"
                          onClick={() => openPanel('evidence', record().id)}
                        >
                          <div>
                            <strong>{record().kind}</strong>
                            <div class="muted">{record().uri}</div>
                          </div>
                          <Timestamp value={record().createdAt} />
                        </button>
                      )}
                    </For>
                  </div>
                </Show>
              </Panel>

              <Panel title="Recovery context" subtitle="No UI-only retries; recovery paths point back to supported machine actions.">
                <Show when={query.data!.execution}>
                  <KeyValueList
                    items={[
                      { label: 'Execution status', value: query.data!.execution?.status || 'Unavailable' },
                      { label: 'Action', value: query.data!.execution?.action || 'Unavailable' },
                      { label: 'Reason', value: query.data!.execution?.reason || 'Unavailable' },
                    ]}
                  />
                </Show>
                <div class="stack">
                  <For each={query.data!.policyDecisions}>
                    {(decision) => (
                      <div class="list-row">
                        <div>
                          <strong>{decision().action}</strong>
                          <div class="muted">{decision().reason}</div>
                        </div>
                        <StatusPill tone={decision().allowed ? 'good' : 'danger'}>
                          {decision().allowed ? 'allowed' : 'denied'}
                        </StatusPill>
                      </div>
                    )}
                  </For>
                </div>
              </Panel>
            </div>

            <Drawer
              title={search().panel === 'logs' ? 'Workflow log event' : 'Evidence record'}
              open={search().panel !== 'none'}
              onClose={() => openPanel('none')}
            >
              <Show when={search().panel === 'logs'}>
                <For each={query.data!.events.filter((event) => event.id === search().eventId)}>
                  {(event) => (
                    <KeyValueList
                      items={[
                        { label: 'Message', value: event().message || 'No message' },
                        { label: 'Status', value: event().status },
                        {
                          label: 'Boundary',
                          value: event().details?.boundary || 'Not provided',
                        },
                        { label: 'Created', value: <Timestamp value={event().createdAt} /> },
                      ]}
                    />
                  )}
                </For>
              </Show>
              <Show when={search().panel === 'evidence'}>
                <For each={query.data!.evidence.filter((event) => event.id === search().eventId)}>
                  {(record) => (
                    <KeyValueList
                      items={[
                        { label: 'Kind', value: record().kind },
                        { label: 'URI', value: record().uri },
                        { label: 'Created', value: <Timestamp value={record().createdAt} /> },
                      ]}
                    />
                  )}
                </For>
              </Show>
            </Drawer>
          </div>
        </Match>
      </Switch>
    </PageSurface>
  )
}
