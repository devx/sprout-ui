import { Show, createEffect, createSignal } from 'solid-js'
import type { ParentProps } from 'solid-js'
import { AppShell } from '~/components/app-shell'
import { TokenRequired } from '~/components/token-required'
import { appEnv } from '~/lib/env'
import { getAppGateView } from '~/lib/app-gate'
import { ensureMockingStarted } from '~/lib/mocking'
import { useSession } from '~/lib/session'

type AppEnvironment = {
  apiBaseUrl: string
  useMocks: boolean
}

type AppGateProps = ParentProps<{
  bootstrap?: (useMocks: boolean) => Promise<void>
  environment?: AppEnvironment
}>

export function AppGate(props: AppGateProps) {
  const session = useSession()
  const [clientReady, setClientReady] = createSignal(false)
  const [booted, setBooted] = createSignal(false)

  const environment = () => props.environment ?? appEnv
  const bootstrap = () => props.bootstrap ?? ensureMockingStarted

  createEffect(booted, (isBooted) => {
    if (isBooted || typeof window === 'undefined') {
      return
    }

    void bootstrap()(environment().useMocks).then(() => {
      setClientReady(true)
      setBooted(true)
    })
  })

  const view = () => getAppGateView(clientReady(), session.status())

  return (
    <Show when={view() !== 'booting'} fallback={<div class="app-loading">Booting Sprout…</div>}>
      <Show
        when={view() === 'app'}
        fallback={
          <TokenRequired
            apiBaseUrl={environment().apiBaseUrl}
            useMocks={environment().useMocks}
            onSaveToken={(value) => session.setToken(value)}
          />
        }
      >
        <AppShell>{props.children}</AppShell>
      </Show>
    </Show>
  )
}
