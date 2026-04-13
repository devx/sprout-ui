import { createServerFn } from '@tanstack/solid-start'

export const getSessionSnapshotFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { getSessionSnapshot } = await import('./auth.server')
    return getSessionSnapshot()
  },
)
