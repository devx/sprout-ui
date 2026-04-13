import { describe, expect, it } from 'vitest'
import {
  createSessionConfig,
  isAuthenticatedSession,
  sanitizeRedirectTarget,
  shouldRefreshSession,
} from './auth-session'

describe('sanitizeRedirectTarget', () => {
  it('keeps safe app-local redirects', () => {
    expect(sanitizeRedirectTarget('/machines/site-atl-001?view=history')).toBe(
      '/machines/site-atl-001?view=history',
    )
  })

  it('falls back to overview for missing, malformed, or external redirects', () => {
    expect(sanitizeRedirectTarget(undefined)).toBe('/overview')
    expect(sanitizeRedirectTarget('')).toBe('/overview')
    expect(sanitizeRedirectTarget('https://evil.example.test/pwn')).toBe(
      '/overview',
    )
    expect(sanitizeRedirectTarget('//evil.example.test/pwn')).toBe('/overview')
    expect(sanitizeRedirectTarget('javascript:alert(1)')).toBe('/overview')
  })
})

describe('isAuthenticatedSession', () => {
  const now = new Date('2026-04-12T12:00:00.000Z')

  it('returns true only when the session has a non-expired access token', () => {
    expect(
      isAuthenticatedSession(
        {
          accessToken: 'access-token',
          expiresAt: new Date('2026-04-12T12:30:00.000Z').toISOString(),
        },
        now,
      ),
    ).toBe(true)
  })

  it('returns false for missing or expired access tokens', () => {
    expect(isAuthenticatedSession({}, now)).toBe(false)
    expect(
      isAuthenticatedSession(
        {
          accessToken: 'access-token',
          expiresAt: new Date('2026-04-12T11:59:59.000Z').toISOString(),
        },
        now,
      ),
    ).toBe(false)
  })
})

describe('createSessionConfig', () => {
  it('uses secure cookies only when the redirect URI is https', () => {
    expect(
      createSessionConfig({
        sessionSecret: 'session-secret',
        redirectUri: 'http://localhost:3000/auth/callback',
        sessionMaxAgeSeconds: 60 * 60 * 8,
      }).cookie,
    ).toMatchObject({
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: false,
    })

    expect(
      createSessionConfig({
        sessionSecret: 'session-secret',
        redirectUri: 'https://sprout.example.test/auth/callback',
        sessionMaxAgeSeconds: 60 * 60 * 8,
      }).cookie,
    ).toMatchObject({
      secure: true,
    })
  })
})

describe('shouldRefreshSession', () => {
  const now = new Date('2026-04-12T12:00:00.000Z')

  it('refreshes tokens that are within the expiry buffer', () => {
    expect(
      shouldRefreshSession(
        {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
          expiresAt: new Date('2026-04-12T12:00:30.000Z').toISOString(),
        },
        now,
      ),
    ).toBe(true)
  })

  it('skips refresh when the token is still comfortably valid or refresh is impossible', () => {
    expect(
      shouldRefreshSession(
        {
          accessToken: 'access-token',
          refreshToken: 'refresh-token',
          expiresAt: new Date('2026-04-12T12:05:00.000Z').toISOString(),
        },
        now,
      ),
    ).toBe(false)

    expect(
      shouldRefreshSession(
        {
          accessToken: 'access-token',
          expiresAt: new Date('2026-04-12T12:00:30.000Z').toISOString(),
        },
        now,
      ),
    ).toBe(false)
  })
})
