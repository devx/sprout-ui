import { describe, expect, it } from 'vitest'
import { getAppGateView } from './app-gate'

describe('getAppGateView', () => {
  it('stays in booting until the client bootstrap completes', () => {
    expect(getAppGateView(false, 'hydrating')).toBe('booting')
    expect(getAppGateView(false, 'missing-token')).toBe('booting')
    expect(getAppGateView(false, 'ready')).toBe('booting')
  })

  it('requires a token after bootstrap when the session is not ready', () => {
    expect(getAppGateView(true, 'hydrating')).toBe('token-required')
    expect(getAppGateView(true, 'missing-token')).toBe('token-required')
  })

  it('unlocks the application when the bootstrap is complete and a token exists', () => {
    expect(getAppGateView(true, 'ready')).toBe('app')
  })
})
