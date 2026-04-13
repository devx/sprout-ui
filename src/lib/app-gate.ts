import type { SessionStatus } from './session'

export type AppGateView = 'booting' | 'session-required' | 'app'

export function getAppGateView(
  clientReady: boolean,
  sessionStatus: SessionStatus,
): AppGateView {
  if (!clientReady || sessionStatus === 'loading') {
    return 'booting'
  }

  return sessionStatus === 'authenticated' ? 'app' : 'session-required'
}
