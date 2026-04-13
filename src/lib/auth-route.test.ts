import { describe, expect, it } from 'vitest'
import { getLoginRouteRedirect, getProtectedRouteRedirect } from './auth-route'

describe('getProtectedRouteRedirect', () => {
  it('redirects unauthenticated users to login and preserves the requested destination', () => {
    expect(
      getProtectedRouteRedirect(
        { authenticated: false },
        '/machines/machine-atl-001?tab=actions',
      ),
    ).toEqual({
      to: '/login',
      search: {
        redirect: '/machines/machine-atl-001?tab=actions',
      },
    })
  })

  it('allows authenticated users through without a redirect', () => {
    expect(
      getProtectedRouteRedirect(
        { authenticated: true },
        '/overview',
      ),
    ).toBeNull()
  })
})

describe('getLoginRouteRedirect', () => {
  it('redirects authenticated users away from login to the requested route', () => {
    expect(
      getLoginRouteRedirect(
        { authenticated: true },
        '/workflows/workflow-atl-001?view=timeline',
      ),
    ).toEqual({
      href: '/workflows/workflow-atl-001?view=timeline',
    })
  })

  it('normalizes unsafe redirect targets before leaving login', () => {
    expect(
      getLoginRouteRedirect(
        { authenticated: true },
        'https://evil.example.test/pwn',
      ),
    ).toEqual({
      href: '/overview',
    })
  })

  it('keeps unauthenticated users on the login route', () => {
    expect(getLoginRouteRedirect({ authenticated: false }, '/overview')).toBeNull()
  })
})
