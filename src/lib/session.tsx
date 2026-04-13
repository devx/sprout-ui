import { createContext, createEffect, createSignal, useContext } from 'solid-js'
import type { Accessor, JSX } from 'solid-js'

export const TOKEN_STORAGE_KEY = 'sprout.auth.token'

export type SessionStatus = 'hydrating' | 'missing-token' | 'ready'

type SessionContextValue = {
  status: Accessor<SessionStatus>
  token: Accessor<string | null>
  setToken: (value: string) => void
  clearToken: () => void
}

const SessionContext = createContext<SessionContextValue>()

export function readStoredToken(storage: Storage | Pick<Storage, 'getItem'>) {
  return storage.getItem(TOKEN_STORAGE_KEY)
}

export function writeStoredToken(
  storage: Pick<Storage, 'setItem'>,
  token: string,
) {
  storage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken(storage: Pick<Storage, 'removeItem'>) {
  storage.removeItem(TOKEN_STORAGE_KEY)
}

export function normalizeToken(value: string) {
  const next = value.trim()
  return next ? next : null
}

export function SessionProvider(props: { children: JSX.Element }) {
  const [status, setStatus] = createSignal<SessionStatus>('hydrating')
  const [token, setTokenSignal] = createSignal<string | null>(null)
  const [initialized, setInitialized] = createSignal(false)

  createEffect(initialized, (isInitialized) => {
    if (isInitialized || typeof window === 'undefined') {
      return
    }

    const existing = readStoredToken(sessionStorage)
    setTokenSignal(existing)
    setStatus(existing ? 'ready' : 'missing-token')
    setInitialized(true)
  })

  const setToken = (value: string) => {
    const next = normalizeToken(value)

    if (!next) {
      clearStoredToken(sessionStorage)
      setTokenSignal(null)
      setStatus('missing-token')
      return
    }

    writeStoredToken(sessionStorage, next)
    setTokenSignal(next)
    setStatus('ready')
  }

  const clearToken = () => {
    clearStoredToken(sessionStorage)
    setTokenSignal(null)
    setStatus('missing-token')
  }

  return (
    <SessionContext
      value={{
        status,
        token,
        setToken,
        clearToken,
      }}
    >
      {props.children}
    </SessionContext>
  )
}

export function useSession() {
  const context = useContext(SessionContext)

  if (!context) {
    throw new Error('useSession must be used inside SessionProvider')
  }

  return context
}
