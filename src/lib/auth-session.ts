export type SessionConfig = {
  password: string
  maxAge: number
  name: string
  cookie: {
    httpOnly: boolean
    path: string
    sameSite: 'lax' | 'strict' | 'none'
    secure: boolean
  }
}

type SessionTokenState = {
  accessToken?: string
  refreshToken?: string
  expiresAt?: string
}

type SessionConfigInput = {
  sessionSecret: string
  redirectUri: string
  sessionMaxAgeSeconds: number
}

export function sanitizeRedirectTarget(input?: string | null) {
  if (!input) {
    return '/overview'
  }

  if (!input.startsWith('/') || input.startsWith('//')) {
    return '/overview'
  }

  return input
}

export function isAuthenticatedSession(
  session: SessionTokenState,
  now = new Date(),
) {
  if (!session.accessToken) {
    return false
  }

  if (!session.expiresAt) {
    return false
  }

  return new Date(session.expiresAt).getTime() > now.getTime()
}

export function shouldRefreshSession(
  session: SessionTokenState,
  now = new Date(),
  bufferMs = 60_000,
) {
  if (!session.accessToken || !session.refreshToken || !session.expiresAt) {
    return false
  }

  return new Date(session.expiresAt).getTime() - now.getTime() <= bufferMs
}

export function createSessionConfig(
  input: SessionConfigInput,
): SessionConfig {
  return {
    password: input.sessionSecret,
    maxAge: input.sessionMaxAgeSeconds,
    name: 'sprout.session',
    cookie: {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: input.redirectUri.startsWith('https://'),
    },
  }
}
