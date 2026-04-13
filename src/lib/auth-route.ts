import { sanitizeRedirectTarget } from './auth-session'

type AuthState = {
  authenticated: boolean
}

export function getProtectedRouteRedirect(
  session: AuthState,
  redirectTarget: string,
) {
  if (session.authenticated) {
    return null
  }

  return {
    to: '/login' as const,
    search: {
      redirect: sanitizeRedirectTarget(redirectTarget),
    },
  }
}

export function getLoginRouteRedirect(session: AuthState, redirectTarget: string) {
  if (!session.authenticated) {
    return null
  }

  return {
    href: sanitizeRedirectTarget(redirectTarget),
  }
}
