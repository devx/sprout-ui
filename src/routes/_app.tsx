import { Outlet, createFileRoute } from '@tanstack/solid-router'
import { AppGate } from '~/components/app-gate'
import { SessionProvider } from '~/lib/session'

export const Route = createFileRoute('/_app')({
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
