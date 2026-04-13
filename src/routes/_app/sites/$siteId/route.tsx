import { Outlet, createFileRoute } from '@tanstack/solid-router'
import {
  defaultSiteDetailSearch,
  normalizeSiteDetailSearch,
  stripSearchDefaults,
} from '~/lib/search'

export const Route = createFileRoute('/_app/sites/$siteId')({
  validateSearch: normalizeSiteDetailSearch,
  search: {
    middlewares: [stripSearchDefaults(defaultSiteDetailSearch)],
  },
  component: SiteLayout,
})

function SiteLayout() {
  return <Outlet />
}
