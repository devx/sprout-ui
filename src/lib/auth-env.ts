export type ServerAuthEnv = {
  apiBaseUrl: string
  sessionSecret: string
  issuerUrl: string
  clientId: string
  clientSecret: string
  scopes: string
  redirectUri: string
  postLogoutRedirectUri: string
  sessionMaxAgeSeconds: number
}

type RawEnv = Record<string, string | undefined>

const REQUIRED_ENV_KEYS = [
  'AUTH_SESSION_SECRET',
  'OIDC_ISSUER_URL',
  'OIDC_CLIENT_ID',
] as const

function readString(value: string | undefined) {
  return value ?? ''
}

export function readServerAuthEnv(input: RawEnv): ServerAuthEnv {
  return {
    apiBaseUrl: input.SPROUT_API_BASE_URL || 'http://localhost:8080',
    sessionSecret: readString(input.AUTH_SESSION_SECRET),
    issuerUrl: readString(input.OIDC_ISSUER_URL),
    clientId: readString(input.OIDC_CLIENT_ID),
    clientSecret: readString(input.OIDC_CLIENT_SECRET),
    scopes: input.OIDC_SCOPES || 'openid profile email',
    redirectUri: input.OIDC_REDIRECT_URI || 'http://localhost:3000/auth/callback',
    postLogoutRedirectUri:
      input.OIDC_POST_LOGOUT_REDIRECT_URI || 'http://localhost:3000/login',
    sessionMaxAgeSeconds: 60 * 60 * 8,
  }
}

export function getMissingAuthEnvKeys(
  env: Pick<ServerAuthEnv, 'sessionSecret' | 'issuerUrl' | 'clientId'>,
) {
  return REQUIRED_ENV_KEYS.filter((key) => {
    switch (key) {
      case 'AUTH_SESSION_SECRET':
        return !env.sessionSecret.trim()
      case 'OIDC_ISSUER_URL':
        return !env.issuerUrl.trim()
      case 'OIDC_CLIENT_ID':
        return !env.clientId.trim()
    }
  })
}
