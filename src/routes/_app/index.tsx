import { Navigate, createFileRoute } from '@tanstack/solid-router'
import { normalizeOverviewSearch } from '~/lib/search'

export const Route = createFileRoute('/_app/')({
  component: IndexRedirect,
})

function IndexRedirect() {
  return <Navigate to="/overview" search={normalizeOverviewSearch({})} />
}
