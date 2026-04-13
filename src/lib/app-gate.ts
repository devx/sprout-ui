import type { SessionStatus } from './session'

export type AppGateView = 'booting' | 'token-required' | 'app'

export function getAppGateView(
  clientReady: boolean,
  sessionStatus: SessionStatus,
): AppGateView {
  if (!clientReady) {
    return 'booting'
  }

  return sessionStatus === 'ready' ? 'app' : 'token-required'
}
