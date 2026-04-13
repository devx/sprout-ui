import { isAuthenticatedSession } from './auth-session'
import type { AuthSessionData, SessionSnapshot } from './auth-types'

export function toSessionSnapshot(
  session: AuthSessionData,
  now = new Date(),
  configError?: string | null,
): SessionSnapshot {
  if (configError) {
    return {
      authenticated: false,
      status: 'unauthenticated',
      expiresAt: null,
      user: null,
      configError,
    }
  }

  if (isAuthenticatedSession(session, now) && session.user) {
    return {
      authenticated: true,
      status: 'authenticated',
      expiresAt: session.expiresAt || null,
      user: session.user,
      configError: null,
    }
  }

  return {
    authenticated: false,
    status: 'unauthenticated',
    expiresAt: null,
    user: null,
    configError: null,
  }
}
