import { describe, expect, it, vi } from 'vitest'
import {
  copyProxyHeaders,
  createUnauthenticatedSproutResponse,
  proxySproutRequest,
} from './sprout-proxy'

describe('createUnauthenticatedSproutResponse', () => {
  it('returns a stable 401 payload for missing sessions', async () => {
    const response = createUnauthenticatedSproutResponse()

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toEqual({
      code: 'unauthenticated',
      message: 'An active operator session is required.',
    })
  })
})

describe('copyProxyHeaders', () => {
  it('drops transfer-specific response headers', () => {
    const headers = copyProxyHeaders(
      new Headers({
        'content-length': '99',
        'content-encoding': 'gzip',
        'transfer-encoding': 'chunked',
        'content-type': 'application/json',
        'x-trace-id': 'trace-123',
      }),
    )

    expect(headers.get('content-length')).toBeNull()
    expect(headers.get('content-encoding')).toBeNull()
    expect(headers.get('transfer-encoding')).toBeNull()
    expect(headers.get('content-type')).toBe('application/json')
    expect(headers.get('x-trace-id')).toBe('trace-123')
  })
})

describe('proxySproutRequest', () => {
  it('returns 401 when the request has no authenticated session', async () => {
    const response = await proxySproutRequest({
      request: new Request('http://localhost:3000/api/sprout/v1/sites'),
      auth: null,
    })

    expect(response.status).toBe(401)
    await expect(response.json()).resolves.toMatchObject({
      code: 'unauthenticated',
    })
  })

  it('forwards the request to the upstream API with the session bearer token', async () => {
    const fetchImpl = vi.fn(async (url: URL | RequestInfo, init?: RequestInit) => {
      expect(String(url)).toBe('http://sprout-api.test/v1/sites?page=2')
      expect(init?.method).toBe('POST')

      const headers = new Headers(init?.headers)
      expect(headers.get('authorization')).toBe('Bearer access-token')
      expect(headers.get('host')).toBeNull()
      expect(headers.get('cookie')).toBeNull()
      expect(await new Response(init?.body).text()).toBe('{"name":"atl"}')

      return new Response(JSON.stringify({ ok: true }), {
        status: 202,
        headers: {
          'content-type': 'application/json',
          'x-upstream-request-id': 'req-123',
        },
      })
    })

    const clear = vi.fn()
    const response = await proxySproutRequest({
      request: new Request(
        'http://localhost:3000/api/sprout/v1/sites?page=2',
        {
          method: 'POST',
          headers: {
            cookie: 'sprout.session=value',
            host: 'localhost:3000',
            'content-type': 'application/json',
          },
          body: JSON.stringify({ name: 'atl' }),
        },
      ),
      splat: 'v1/sites',
      auth: {
        accessToken: 'access-token',
        env: {
          apiBaseUrl: 'http://sprout-api.test',
        },
        session: { clear },
      },
      fetchImpl,
    })

    expect(fetchImpl).toHaveBeenCalledOnce()
    expect(clear).not.toHaveBeenCalled()
    expect(response.status).toBe(202)
    expect(response.headers.get('x-upstream-request-id')).toBe('req-123')
    expect(await response.json()).toEqual({ ok: true })
  })

  it('clears the local session when the upstream API rejects the token', async () => {
    const clear = vi.fn()

    const response = await proxySproutRequest({
      request: new Request('http://localhost:3000/api/sprout/v1/workflows'),
      splat: 'v1/workflows',
      auth: {
        accessToken: 'expired-token',
        env: {
          apiBaseUrl: 'http://sprout-api.test',
        },
        session: { clear },
      },
      fetchImpl: vi.fn(async () => new Response('expired', { status: 401 })),
    })

    expect(response.status).toBe(401)
    expect(clear).toHaveBeenCalledOnce()
    await expect(response.text()).resolves.toBe('expired')
  })

  it('propagates upstream authorization failures without mutating the session', async () => {
    const clear = vi.fn()

    const response = await proxySproutRequest({
      request: new Request('http://localhost:3000/api/sprout/v1/sites'),
      splat: 'v1/sites',
      auth: {
        accessToken: 'insufficient-scope',
        env: {
          apiBaseUrl: 'http://sprout-api.test',
        },
        session: { clear },
      },
      fetchImpl: vi.fn(async () =>
        new Response(JSON.stringify({ code: 'forbidden' }), {
          status: 403,
          headers: {
            'content-type': 'application/json',
          },
        }),
      ),
    })

    expect(response.status).toBe(403)
    expect(clear).not.toHaveBeenCalled()
    await expect(response.json()).resolves.toEqual({ code: 'forbidden' })
  })
})
