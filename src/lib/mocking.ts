let started = false

export async function ensureMockingStarted(useMocks: boolean) {
  if (!useMocks || started || typeof window === 'undefined') {
    return
  }

  const { worker } = await import('~/mocks/browser')
  await worker.start({
    onUnhandledRequest: 'bypass',
    quiet: true,
  })
  started = true
}
