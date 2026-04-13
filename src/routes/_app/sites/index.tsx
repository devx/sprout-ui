import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { createMutation, createQuery, useQueryClient } from '@tanstack/solid-query'
import { For, Match, Show, Switch, createSignal } from 'solid-js'
import { createSite, fetchSitesData } from '~/api/sprout'
import { DataTable, FilterInput, FreshnessPill, PageHeader, PageSurface, Panel, StatusPill, TableLink, ToggleGroup, Timestamp } from '~/components/ui'
import { toneForStatus, toggleValue } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'
import {
  defaultSitesSearch,
  normalizeSitesSearch,
  stripSearchDefaults,
} from '~/lib/search'

export const Route = createFileRoute('/_app/sites/')({
  validateSearch: normalizeSitesSearch,
  search: {
    middlewares: [stripSearchDefaults(defaultSitesSearch)],
  },
  component: SitesRoute,
})

function SitesRoute() {
  const session = useSession()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/sites/' })
  const queryClient = useQueryClient()
  const [showCreate, setShowCreate] = createSignal(false)
  const [name, setName] = createSignal('')
  const [slug, setSlug] = createSignal('')

  const query = createQuery(() => ({
    queryKey: queryKeys.sites(search()),
    queryFn: () => fetchSitesData(session.token() || '', search()),
    enabled: session.status() === 'ready',
    refetchInterval: 30_000,
  }))

  const mutation = createMutation(() => ({
    mutationFn: (payload: { name: string; slug: string }) =>
      createSite(session.token() || '', payload),
    onSuccess: async () => {
      setName('')
      setSlug('')
      setShowCreate(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['sites'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ])
    },
  }))

  const updateSearch = (patch: Record<string, unknown>) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeSitesSearch({
          ...previous,
          ...patch,
          page: 'page' in patch ? patch.page : 1,
        }),
    })

  return (
    <PageSurface>
      <PageHeader
        title="Site directory"
        description="Operational site directory with trust, readiness, workflow pressure, and a minimal create-site flow."
        actions={
          <>
            <FreshnessPill
              staleAfterMs={30_000}
              timestamp={
                query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
              }
            />
            <button
              class="button button--primary"
              type="button"
              onClick={() => setShowCreate((value) => !value)}
            >
              {showCreate() ? 'Close create site' : 'Create site'}
            </button>
          </>
        }
      />

      <Show when={showCreate()}>
        <Panel title="Create site" subtitle="Minimal API-backed site creation.">
          <div class="route-filters route-filters--three">
            <FilterInput label="Name" value={name()} onInput={setName} />
            <FilterInput label="Slug" value={slug()} onInput={setSlug} />
            <div class="field">
              <span>Action</span>
              <button
                class="button button--primary"
                type="button"
                disabled={!name().trim() || !slug().trim() || mutation.isPending}
                onClick={() => mutation.mutate({ name: name().trim(), slug: slug().trim() })}
              >
                {mutation.isPending ? 'Creating…' : 'Create site'}
              </button>
            </div>
          </div>
          <Show when={mutation.isError}>
            <p class="muted">{mutation.error?.message}</p>
          </Show>
        </Panel>
      </Show>

      <Panel title="Filters" subtitle="Environment, trust, and readiness filters persist in the URL.">
        <div class="route-filters">
          <FilterInput
            label="Search"
            value={search().q}
            placeholder="Site name or slug"
            onInput={(value) => updateSearch({ q: value })}
          />
          <ToggleGroup
            label="Environment"
            value={search().environment}
            options={[
              { label: 'Production', value: 'production' },
              { label: 'Lab', value: 'lab' },
              { label: 'Staging', value: 'staging' },
            ]}
            onToggle={(value) =>
              updateSearch({ environment: toggleValue(search().environment, value) })
            }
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
        </div>
      </Panel>

      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading sites" subtitle="Pulling site posture and readiness summaries.">
            <p class="muted">Sprout is collecting the current site directory.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Site directory unavailable" subtitle="The sites query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <Panel title="Operational sites" subtitle="Dense site list with direct drill-down into the site workspace.">
            <DataTable
              data={query.data!.rows}
              columns={[
                {
                  header: 'Site',
                  cell: (row) => (
                    <div>
                      <TableLink to={`/sites/${row.site.id}`}>{row.site.name}</TableLink>
                      <div class="muted">
                        {row.site.labels.environment || 'unknown'} · {row.site.slug}
                      </div>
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
                { header: 'Workflows', cell: (row) => row.activeWorkflows },
                { header: 'Exceptions', cell: (row) => row.unresolvedExceptions },
                {
                  header: 'Last confirmed',
                  cell: (row) => <Timestamp value={row.lastConfirmed} />,
                },
              ]}
              getRowKey={(row) => row.site.id}
              emptyTitle="No sites match the current filters."
              emptyDescription="Adjust environment or trust filters to widen the operational directory."
            />
          </Panel>
        </Match>
      </Switch>
    </PageSurface>
  )
}
