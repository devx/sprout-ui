/// <reference types="vite/client" />
import {
  HeadContent,
  Scripts,
  createRootRoute,
} from '@tanstack/solid-router'
import { QueryClient, QueryClientProvider } from '@tanstack/solid-query'
import { HydrationScript } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import appCss from '~/styles/app.css?url'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 10_000,
      gcTime: 60_000,
    },
  },
})

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charset: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Sprout UI',
      },
      {
        name: 'description',
        content:
          'Operational interface for Sprout bare-metal lifecycle management.',
      },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  shellComponent: RootDocument,
  errorComponent: ({ error }) => (
    <div class="route-error">
      <h1>Sprout hit a route error.</h1>
      <pre>{error instanceof Error ? error.stack || error.message : String(error)}</pre>
    </div>
  ),
  notFoundComponent: () => <div class="not-found">Route not found.</div>,
})

function RootDocument(props: { children: JSX.Element }) {
  return (
    <html lang="en">
      <head>
        <HydrationScript />
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          {props.children}
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  )
}
