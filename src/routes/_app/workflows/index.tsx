import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { createQuery } from '@tanstack/solid-query'
import { Match, Switch } from 'solid-js'
import { fetchWorkflowsData } from '~/api/sprout'
import { DataTable, FilterInput, FreshnessPill, Metric, PageHeader, PageSurface, Panel, StatusPill, TableLink, Timestamp, ToggleGroup } from '~/components/ui'
import { toneForStatus, toggleValue } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'
import {
  defaultWorkflowsSearch,
  normalizeWorkflowsSearch,
  stripSearchDefaults,
} from '~/lib/search'

export const Route = createFileRoute('/_app/workflows/')({
  validateSearch: normalizeWorkflowsSearch,
  search: {
    middlewares: [stripSearchDefaults(defaultWorkflowsSearch)],
  },
  component: WorkflowsRoute,
})

function WorkflowsRoute() {
  const session = useSession()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/workflows/' })

  const query = createQuery(() => ({
    queryKey: queryKeys.workflows(search()),
    queryFn: () => fetchWorkflowsData(session.token() || '', search()),
    enabled: session.status() === 'ready',
    refetchInterval: 30_000,
  }))

  const updateSearch = (patch: Record<string, unknown>) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeWorkflowsSearch({
          ...previous,
          ...patch,
          page: 'page' in patch ? patch.page : 1,
        }),
    })

  return (
    <PageSurface>
      <PageHeader
        title="Workflow queue"
        description="Global queue and history of delegated work across all sites."
        actions={
          <FreshnessPill
            staleAfterMs={30_000}
            timestamp={
              query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
            }
          />
        }
      />

      <Panel title="Filters" subtitle="Site, type, status, and actor filters stay shareable through the URL.">
        <div class="route-filters">
          <FilterInput
            label="Search"
            value={search().q}
            placeholder="Requested by, site, machine, or workflow type"
            onInput={(value) => updateSearch({ q: value })}
          />
          <ToggleGroup
            label="Type"
            value={search().type}
            options={[
              { label: 'Provision', value: 'provision' },
              { label: 'Commission', value: 'commission' },
              { label: 'Day 2', value: 'day2' },
              { label: 'Release', value: 'release' },
            ]}
            onToggle={(value) => updateSearch({ type: toggleValue(search().type, value) })}
          />
          <ToggleGroup
            label="Status"
            value={search().status}
            options={[
              { label: 'Pending', value: 'pending' },
              { label: 'Running', value: 'running' },
              { label: 'Succeeded', value: 'succeeded' },
              { label: 'Failed', value: 'failed' },
            ]}
            onToggle={(value) =>
              updateSearch({ status: toggleValue(search().status, value) })
            }
          />
        </div>
      </Panel>

      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading workflows" subtitle="Collecting workflow history, queue state, and target metadata.">
            <p class="muted">The global delegated work surface is hydrating.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Workflow queue unavailable" subtitle="The workflow query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <div class="metrics-grid">
            <Metric label="Queued" value={query.data!.summary.queued} tone="info" />
            <Metric label="Running" value={query.data!.summary.running} tone="warn" />
            <Metric label="Failed" value={query.data!.summary.failed} tone="danger" />
          </div>

          <Panel title="Delegated workflows" subtitle="Global work queue with direct links into workflow truth surfaces.">
            <DataTable
              data={query.data!.rows}
              columns={[
                {
                  header: 'Workflow',
                  cell: (row) => (
                    <div>
                      <TableLink to={`/workflows/${row.workflow.id}`}>{row.workflow.type}</TableLink>
                      <div class="muted">{row.workflow.requestedBy}</div>
                    </div>
                  ),
                },
                { header: 'Site', cell: (row) => row.site?.name || row.workflow.siteId },
                { header: 'Machine', cell: (row) => row.machine?.hostname || row.workflow.machineId },
                {
                  header: 'Status',
                  cell: (row) => (
                    <StatusPill tone={toneForStatus(row.workflow.status)}>{row.workflow.status}</StatusPill>
                  ),
                },
                {
                  header: 'Failure domain',
                  cell: (row) => (
                    <StatusPill tone={toneForStatus(row.failureDomain)}>{row.failureDomain}</StatusPill>
                  ),
                },
                {
                  header: 'Updated',
                  cell: (row) => <Timestamp value={row.workflow.completedAt || row.workflow.startedAt} />,
                },
              ]}
              getRowKey={(row) => row.workflow.id}
              emptyTitle="No workflows match the current queue filters."
              emptyDescription="Clear one or more status or type filters to widen the queue."
            />
          </Panel>
        </Match>
      </Switch>
    </PageSurface>
  )
}
