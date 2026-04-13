import { createFileRoute, useNavigate } from '@tanstack/solid-router'
import { createQuery } from '@tanstack/solid-query'
import { Match, Switch } from 'solid-js'
import { fetchMachinesData } from '~/api/sprout'
import { DataTable, FilterInput, FreshnessPill, PageHeader, PageSurface, Panel, StatusPill, TableLink, Timestamp, ToggleGroup } from '~/components/ui'
import { toneForStatus, toggleValue } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'
import {
  defaultMachinesSearch,
  normalizeMachinesSearch,
  stripSearchDefaults,
} from '~/lib/search'

export const Route = createFileRoute('/_app/machines/')({
  validateSearch: normalizeMachinesSearch,
  search: {
    middlewares: [stripSearchDefaults(defaultMachinesSearch)],
  },
  component: MachinesRoute,
})

function MachinesRoute() {
  const session = useSession()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/machines/' })

  const query = createQuery(() => ({
    queryKey: queryKeys.machines(search()),
    queryFn: () => fetchMachinesData(session.token() || '', search()),
    enabled: session.status() === 'ready',
    refetchInterval: 30_000,
  }))

  const updateSearch = (patch: Record<string, unknown>) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeMachinesSearch({
          ...previous,
          ...patch,
          page: 'page' in patch ? patch.page : 1,
        }),
    })

  return (
    <PageSurface>
      <PageHeader
        title="Machine inventory"
        description="Global machine inventory with site context preserved and lifecycle filters kept in the URL."
        actions={
          <FreshnessPill
            staleAfterMs={30_000}
            timestamp={
              query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
            }
          />
        }
      />

      <Panel title="Filters" subtitle="Search, site, lifecycle, and power filters remain shareable.">
        <div class="route-filters">
          <FilterInput
            label="Search"
            value={search().q}
            placeholder="Hostname, serial number, or asset tag"
            onInput={(value) => updateSearch({ q: value })}
          />
          <ToggleGroup
            label="Site"
            value={search().site}
            options={[
              { label: 'Atlanta', value: 'site-atl' },
              { label: 'Chicago', value: 'site-chi' },
              { label: 'Dallas', value: 'site-dal' },
            ]}
            onToggle={(value) => updateSearch({ site: toggleValue(search().site, value) })}
          />
          <ToggleGroup
            label="Lifecycle"
            value={search().lifecycle}
            options={[
              { label: 'Ready', value: 'ready' },
              { label: 'Provisioning', value: 'provisioning' },
              { label: 'Maintenance', value: 'maintenance' },
              { label: 'Failed', value: 'failed' },
              { label: 'Discovered', value: 'discovered' },
            ]}
            onToggle={(value) =>
              updateSearch({ lifecycle: toggleValue(search().lifecycle, value) })
            }
          />
        </div>
      </Panel>

      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading machines" subtitle="Collecting machine inventory, active workflows, and site mapping.">
            <p class="muted">Machine inventory is coming online.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Machine inventory unavailable" subtitle="The machine list query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <Panel title="Machines" subtitle="Site-aware inventory with direct drill-down into the action surface.">
            <DataTable
              data={query.data!.rows}
              columns={[
                {
                  header: 'Machine',
                  cell: (row) => (
                    <div>
                      <TableLink to={`/machines/${row.machine.id}`}>
                        {row.machine.hostname || row.machine.id}
                      </TableLink>
                      <div class="muted">{row.machine.serialNumber || 'No serial'}</div>
                    </div>
                  ),
                },
                {
                  header: 'Site',
                  cell: (row) => row.site?.name || 'Unknown',
                },
                {
                  header: 'Lifecycle',
                  cell: (row) => (
                    <StatusPill tone={toneForStatus(row.machine.lifecycleState)}>
                      {row.machine.lifecycleState}
                    </StatusPill>
                  ),
                },
                {
                  header: 'Power',
                  cell: (row) => (
                    <StatusPill tone={toneForStatus(row.machine.powerState)}>
                      {row.machine.powerState}
                    </StatusPill>
                  ),
                },
                { header: 'Active workflows', cell: (row) => row.activeWorkflowCount },
                { header: 'Last updated', cell: (row) => <Timestamp value={row.lastUpdated} /> },
              ]}
              getRowKey={(row) => row.machine.id}
              emptyTitle="No machines match the current inventory filters."
              emptyDescription="Adjust site or lifecycle filters to widen the inventory view."
            />
          </Panel>
        </Match>
      </Switch>
    </PageSurface>
  )
}
