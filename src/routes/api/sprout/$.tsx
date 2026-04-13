import { createFileRoute } from '@tanstack/solid-router'
import { createUnauthenticatedSproutResponse, proxySproutRequest } from '~/lib/sprout-proxy'

export const Route = createFileRoute('/api/sprout/$')({
  server: {
    handlers: {
      ANY: async ({ params, request }) => {
        const { requireAccessToken } = await import('~/lib/auth.server')
        const auth = await requireAccessToken()
        if (!auth) {
          return createUnauthenticatedSproutResponse()
        }

        return proxySproutRequest({
          request,
          splat: params._splat,
          auth,
        })
      },
    },
  },
})
