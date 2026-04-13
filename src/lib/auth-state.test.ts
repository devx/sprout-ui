import { describe, expect, it } from 'vitest'
import { toSessionSnapshot } from './auth-state'

describe('toSessionSnapshot', () => {
  const now = new Date('2026-04-12T12:00:00.000Z')

  it('returns an authenticated snapshot only for a valid user session', () => {
    expect(
      toSessionSnapshot(
        {
          accessToken: 'access-token',
          expiresAt: new Date('2026-04-12T12:30:00.000Z').toISOString(),
          user: {
            subject: 'operator-123',
            email: 'operator@example.test',
            displayName: 'Operator',
          },
        },
        now,
      ),
    ).toEqual({
      authenticated: true,
      status: 'authenticated',
      expiresAt: new Date('2026-04-12T12:30:00.000Z').toISOString(),
      user: {
        subject: 'operator-123',
        email: 'operator@example.test',
        displayName: 'Operator',
      },
      configError: null,
    })
  })

  it('surfaces auth configuration errors without inventing an authenticated session', () => {
    expect(toSessionSnapshot({}, now, 'Missing OIDC_ISSUER_URL')).toEqual({
      authenticated: false,
      status: 'unauthenticated',
      expiresAt: null,
      user: null,
      configError: 'Missing OIDC_ISSUER_URL',
    })
  })

  it('treats expired sessions as unauthenticated', () => {
    expect(
      toSessionSnapshot(
        {
          accessToken: 'access-token',
          expiresAt: new Date('2026-04-12T11:59:59.000Z').toISOString(),
          user: {
            subject: 'operator-123',
            email: 'operator@example.test',
            displayName: 'Operator',
          },
        },
        now,
      ),
    ).toEqual({
      authenticated: false,
      status: 'unauthenticated',
      expiresAt: null,
      user: null,
      configError: null,
    })
  })
})
