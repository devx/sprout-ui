import { createFileRoute } from '@tanstack/solid-router'

export const Route = createFileRoute('/auth/login')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { createLoginResponse } = await import('~/lib/auth.server')
        return createLoginResponse(request)
      },
    },
  },
})
