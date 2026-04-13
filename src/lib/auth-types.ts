export type AuthUser = {
  subject: string
  email: string | null
  displayName: string
}

export type PendingLoginState = {
  codeVerifier: string
  state: string
  nonce: string
  redirectTo: string
}

export type AuthSessionData = {
  accessToken?: string
  refreshToken?: string
  idToken?: string
  expiresAt?: string
  user?: AuthUser
  pendingLogin?: PendingLoginState
}

export type SessionSnapshot = {
  authenticated: boolean
  status: 'authenticated' | 'unauthenticated'
  expiresAt: string | null
  user: AuthUser | null
  configError: string | null
}
