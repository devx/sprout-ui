import { createFileRoute, redirect } from '@tanstack/solid-router'
import { createQuery } from '@tanstack/solid-query'
import { getSessionSnapshotFn } from '~/lib/auth-rpc'
import { getLoginRouteRedirect } from '~/lib/auth-route'
import { sanitizeRedirectTarget } from '~/lib/auth-session'

type LoginSearch = {
  redirect: string
  error?: string
}

function normalizeLoginSearch(search: Record<string, unknown>): LoginSearch {
  return {
    redirect: sanitizeRedirectTarget(
      typeof search.redirect === 'string' ? search.redirect : undefined,
    ),
    error: typeof search.error === 'string' ? search.error : undefined,
  }
}

export const Route = createFileRoute('/login')({
  validateSearch: normalizeLoginSearch,
  beforeLoad: async ({ search }) => {
    const session = await getSessionSnapshotFn()
    const redirectTarget = getLoginRouteRedirect(session, search.redirect)

    if (redirectTarget) {
      throw redirect(redirectTarget)
    }
  },
  component: LoginRoute,
})

function LoginRoute() {
  const search = Route.useSearch()
  const sessionQuery = createQuery(() => ({
    queryKey: ['login-session'],
    queryFn: () => getSessionSnapshotFn(),
  }))
  const loginHref = () =>
    `/auth/login?redirect=${encodeURIComponent(search().redirect)}`

  return (
    <main class="token-screen">
      <div class="token-screen__panel">
        <p class="eyebrow">Operator Sign-In</p>
        <h1>Authenticate with your OpenID Connect provider to enter Sprout.</h1>
        <p class="muted">
          Sprout now keeps upstream access and refresh tokens on the server and
          only stores an HTTP-only session cookie in the browser.
        </p>

        <dl class="token-screen__meta">
          <div>
            <dt>Requested scopes</dt>
            <dd>`openid profile email` plus any configured provider extras</dd>
          </div>
          <div>
            <dt>Return destination</dt>
            <dd>{search().redirect}</dd>
          </div>
        </dl>

        {sessionQuery.data?.configError ? (
          <p class="muted">
            Auth configuration error: {sessionQuery.data.configError}
          </p>
        ) : null}

        {search().error ? (
          <p class="muted">Sign-in failed: {search().error}</p>
        ) : null}

        <div class="token-screen__actions">
          <a class="button button--primary" href={loginHref()}>
            Continue with OIDC
          </a>
        </div>
      </div>
    </main>
  )
}
