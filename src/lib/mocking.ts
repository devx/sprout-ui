let started = false

export async function ensureMockingStarted(useMocks: boolean) {
  if (!useMocks || started || typeof window === 'undefined') {
    return
  }

  const { worker } = await import('~/mocks/browser')
  await worker.start({
    onUnhandledFrame: 'bypass',
    quiet: true,
  })
  started = true
}
