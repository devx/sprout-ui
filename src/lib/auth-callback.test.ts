import { describe, expect, it, vi } from 'vitest'

vi.mock('@tanstack/solid-start/server', () => ({
  deleteCookie: vi.fn(),
  getCookie: vi.fn(),
  setCookie: vi.fn(),
}))

import { buildCallbackVerificationUrl } from './auth.server'

describe('buildCallbackVerificationUrl', () => {
  it('preserves the external https redirect URI when behind a TLS-terminating proxy', () => {
    const requestUrl = new URL(
      'http://sprout-ui:3000/auth/callback?code=abc123&state=xyz789',
    )
    const resolved = buildCallbackVerificationUrl(
      requestUrl,
      'https://sprout.palmahq.com/auth/callback',
    )

    expect(resolved.href).toBe(
      'https://sprout.palmahq.com/auth/callback?code=abc123&state=xyz789',
    )
  })
})
