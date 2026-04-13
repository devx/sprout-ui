import { createFileRoute } from '@tanstack/solid-router'

export const Route = createFileRoute('/auth/callback')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { createCallbackResponse } = await import('~/lib/auth.server')
        return createCallbackResponse(request)
      },
    },
  },
})
