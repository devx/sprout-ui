import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { createQuery } from '@tanstack/solid-query'
import { For, Match, Show, Switch } from 'solid-js'
import { fetchOverviewData } from '~/api/sprout'
import { Metric, PageHeader, PageSurface, Panel, DataTable, FilterInput, ToggleGroup, FreshnessPill, StatusPill, TableLink, Timestamp } from '~/components/ui'
import { useSession } from '~/lib/session'
import { defaultOverviewSearch, normalizeOverviewSearch, stripSearchDefaults } from '~/lib/search'
import { queryKeys } from '~/lib/query-keys'
import { toneForStatus, toggleValue } from '~/lib/presentation'

export const Route = createFileRoute('/_app/overview')({
  validateSearch: normalizeOverviewSearch,
  search: {
    middlewares: [stripSearchDefaults(defaultOverviewSearch)],
  },
  component: OverviewRoute,
})

function OverviewRoute() {
  const session = useSession()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/overview' })

  const query = createQuery(() => ({
    queryKey: queryKeys.overview(search()),
    queryFn: () => fetchOverviewData(session.token() || '', search()),
    enabled: session.status() === 'ready',
    refetchInterval: 30_000,
  }))

  const updateSearch = (patch: Record<string, unknown>) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeOverviewSearch({
          ...previous,
          ...patch,
          page: 'page' in patch ? patch.page : 1,
        }),
    })

  return (
    <PageSurface>
      <PageHeader
        title="Fleet posture"
        description="Compare site trust, readiness, workflow pressure, and unresolved exceptions without losing operational density."
        actions={
          <FreshnessPill
            staleAfterMs={30_000}
            timestamp={
              query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
            }
          />
        }
      />

      <Panel title="Filters" subtitle="All fleet comparison filters are preserved in URL state.">
        <div class="route-filters">
          <FilterInput
            label="Search"
            value={search().q}
            placeholder="Site name or slug"
            onInput={(value) => updateSearch({ q: value })}
          />
          <ToggleGroup
            label="Trust"
            value={search().trust}
            options={[
              { label: 'Trusted', value: 'trusted' },
              { label: 'Degraded', value: 'degraded' },
              { label: 'Pending', value: 'pending' },
            ]}
            onToggle={(value) =>
              updateSearch({ trust: toggleValue(search().trust, value) })
            }
          />
          <ToggleGroup
            label="Readiness"
            value={search().readiness}
            options={[
              { label: 'Ready', value: 'ready' },
              { label: 'Blocked', value: 'blocked' },
              { label: 'Degraded', value: 'degraded' },
            ]}
            onToggle={(value) =>
              updateSearch({ readiness: toggleValue(search().readiness, value) })
            }
          />
        </div>
      </Panel>

      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading fleet posture" subtitle="Fetching site summaries and workflow pressure.">
            <p class="muted">Sprout is assembling the current fleet snapshot.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Fleet posture unavailable" subtitle="The overview query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <div class="metrics-grid">
            <Metric label="Sites" value={query.data!.summary.totalSites} />
            <Metric
              label="Degraded"
              value={query.data!.summary.degradedSites}
              tone="warn"
            />
            <Metric
              label="Active workflows"
              value={query.data!.summary.activeWorkflows}
              tone="info"
            />
            <Metric
              label="Exceptions"
              value={query.data!.summary.unresolvedExceptions}
              tone="danger"
            />
          </div>

          <div class="content-grid content-grid--wide">
            <Panel title="Comparative posture" subtitle="Dense table-first overview of site boundaries.">
              <DataTable
                data={query.data!.rows}
                columns={[
                  {
                    header: 'Site',
                    cell: (row) => (
                      <div>
                        <TableLink to={`/sites/${row.site.id}`}>{row.site.name}</TableLink>
                        <div class="muted">{row.site.slug}</div>
                      </div>
                    ),
                  },
                  {
                    header: 'Trust',
                    cell: (row) => (
                      <StatusPill tone={toneForStatus(row.trustState)}>{row.trustState}</StatusPill>
                    ),
                  },
                  {
                    header: 'Readiness',
                    cell: (row) => (
                      <StatusPill tone={toneForStatus(row.readinessState)}>
                        {row.readinessState}
                      </StatusPill>
                    ),
                  },
                  { header: 'Active work', cell: (row) => row.activeWorkflows },
                  { header: 'Exceptions', cell: (row) => row.unresolvedExceptions },
                  {
                    header: 'Last confirmed',
                    cell: (row) => <Timestamp value={row.lastConfirmed} />,
                  },
                ]}
                getRowKey={(row) => row.site.id}
                emptyTitle="No sites match the current fleet filters."
                emptyDescription="Clear one or more trust/readiness filters to widen the comparison surface."
              />
            </Panel>

            <Panel title="Recent delegated work" subtitle="Fresh cross-site activity and failure pressure.">
              <div class="stack">
                <For each={query.data!.recentWorkflows}>
                  {(workflow) => (
                    <div class="list-row">
                      <div>
                        <strong>{workflow().type}</strong>
                        <div class="muted">{workflow().requestedBy}</div>
                      </div>
                      <div class="list-row__meta">
                        <StatusPill tone={toneForStatus(workflow().status)}>{workflow().status}</StatusPill>
                        <Timestamp value={workflow().completedAt || workflow().startedAt} />
                      </div>
                    </div>
                  )}
                </For>
              </div>
            </Panel>
          </div>
        </Match>
      </Switch>
    </PageSurface>
  )
}
