import { describe, expect, it } from 'vitest'
import { getMissingAuthEnvKeys, readServerAuthEnv } from './auth-env'

describe('readServerAuthEnv', () => {
  it('reads explicit server auth configuration and preserves OIDC endpoints', () => {
    expect(
      readServerAuthEnv({
        SPROUT_API_BASE_URL: 'https://sprout.example.test',
        AUTH_SESSION_SECRET: 'session-secret',
        OIDC_ISSUER_URL: 'https://id.example.test/auth/v1',
        OIDC_CLIENT_ID: 'sprout-ui',
        OIDC_CLIENT_SECRET: 'client-secret',
        OIDC_SCOPES: 'openid profile email offline_access',
        OIDC_REDIRECT_URI: 'http://localhost:3000/auth/callback',
        OIDC_POST_LOGOUT_REDIRECT_URI: 'http://localhost:3000/login',
      }),
    ).toEqual({
      apiBaseUrl: 'https://sprout.example.test',
      sessionSecret: 'session-secret',
      issuerUrl: 'https://id.example.test/auth/v1',
      clientId: 'sprout-ui',
      clientSecret: 'client-secret',
      scopes: 'openid profile email offline_access',
      redirectUri: 'http://localhost:3000/auth/callback',
      postLogoutRedirectUri: 'http://localhost:3000/login',
      sessionMaxAgeSeconds: 60 * 60 * 8,
    })
  })

  it('defaults the Sprout API base URL, scopes, and redirect paths for local development', () => {
    expect(
      readServerAuthEnv({
        AUTH_SESSION_SECRET: 'session-secret',
        OIDC_ISSUER_URL: 'https://id.example.test/auth/v1',
        OIDC_CLIENT_ID: 'sprout-ui',
        OIDC_CLIENT_SECRET: 'client-secret',
      }),
    ).toEqual({
      apiBaseUrl: 'http://localhost:8080',
      sessionSecret: 'session-secret',
      issuerUrl: 'https://id.example.test/auth/v1',
      clientId: 'sprout-ui',
      clientSecret: 'client-secret',
      scopes: 'openid profile email',
      redirectUri: 'http://localhost:3000/auth/callback',
      postLogoutRedirectUri: 'http://localhost:3000/login',
      sessionMaxAgeSeconds: 60 * 60 * 8,
    })
  })
})

describe('getMissingAuthEnvKeys', () => {
  it('reports the required OIDC and session variables that are still unset', () => {
    expect(
      getMissingAuthEnvKeys(
        readServerAuthEnv({
          OIDC_CLIENT_SECRET: 'client-secret',
        }),
      ),
    ).toEqual([
      'AUTH_SESSION_SECRET',
      'OIDC_ISSUER_URL',
      'OIDC_CLIENT_ID',
    ])
  })

  it('treats whitespace-only values as missing', () => {
    expect(
      getMissingAuthEnvKeys(
        readServerAuthEnv({
          AUTH_SESSION_SECRET: '  ',
          OIDC_ISSUER_URL: 'https://id.example.test/auth/v1',
          OIDC_CLIENT_ID: '  ',
          OIDC_CLIENT_SECRET: 'client-secret',
        }),
      ),
    ).toEqual(['AUTH_SESSION_SECRET', 'OIDC_CLIENT_ID'])
  })
})
