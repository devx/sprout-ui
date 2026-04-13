import { describe, expect, it } from 'vitest'
import { getAppGateView } from './app-gate'

describe('getAppGateView', () => {
  it('stays in booting until bootstrap completes and the session query resolves', () => {
    expect(getAppGateView(false, 'loading')).toBe('booting')
    expect(getAppGateView(false, 'unauthenticated')).toBe('booting')
    expect(getAppGateView(false, 'authenticated')).toBe('booting')
    expect(getAppGateView(true, 'loading')).toBe('booting')
  })

  it('shows the session-required state after bootstrap when the session is unauthenticated', () => {
    expect(getAppGateView(true, 'unauthenticated')).toBe('session-required')
  })

  it('unlocks the application when the bootstrap is complete and a valid session exists', () => {
    expect(getAppGateView(true, 'authenticated')).toBe('app')
  })
})
