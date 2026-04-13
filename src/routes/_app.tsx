import { Outlet, createFileRoute, redirect } from '@tanstack/solid-router'
import { AppGate } from '~/components/app-gate'
import { getSessionSnapshotFn } from '~/lib/auth-rpc'
import { getProtectedRouteRedirect } from '~/lib/auth-route'
import { SessionProvider } from '~/lib/session'

export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ location }) => {
    const session = await getSessionSnapshotFn()
    const redirectTarget = getProtectedRouteRedirect(
      session,
      `${location.pathname}${location.searchStr}${location.hash}`,
    )

    if (redirectTarget) {
      throw redirect(redirectTarget)
    }
  },
  component: AppLayoutRoute,
})

function AppLayoutRoute() {
  return (
    <SessionProvider>
      <AppLayout />
    </SessionProvider>
  )
}

function AppLayout() {
  return (
    <AppGate>
      <Outlet />
    </AppGate>
  )
}
