import { createContext, useContext } from 'solid-js'
import type { Accessor, JSX } from 'solid-js'
import { createQuery } from '@tanstack/solid-query'
import { getSessionSnapshotFn } from './auth-rpc'
import type { AuthUser } from './auth-types'

export type SessionStatus = 'loading' | 'unauthenticated' | 'authenticated'

type SessionContextValue = {
  status: Accessor<SessionStatus>
  user: Accessor<AuthUser | null>
  expiresAt: Accessor<string | null>
  configError: Accessor<string | null>
  refresh: () => Promise<unknown>
}

const SessionContext = createContext<SessionContextValue>()

export function SessionProvider(props: { children: JSX.Element }) {
  const sessionQuery = createQuery(() => ({
    queryKey: ['session'],
    queryFn: () => getSessionSnapshotFn(),
    staleTime: 0,
    gcTime: 0,
  }))

  const status = () => {
    if (sessionQuery.isPending) {
      return 'loading' as const
    }

    return sessionQuery.data?.status || 'unauthenticated'
  }

  const user = () => sessionQuery.data?.user || null
  const expiresAt = () => sessionQuery.data?.expiresAt || null
  const configError = () =>
    sessionQuery.data?.configError || sessionQuery.error?.message || null

  return (
    <SessionContext
      value={{
        status,
        user,
        expiresAt,
        configError,
        refresh: () => sessionQuery.refetch(),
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
