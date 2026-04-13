import { createFileRoute } from '@tanstack/solid-router'

export const Route = createFileRoute('/logout')({
  server: {
    handlers: {
      GET: async () => {
        const { createLogoutResponse } = await import('~/lib/auth.server')
        return createLogoutResponse()
      },
    },
  },
})
