import { For, Show, createSignal } from 'solid-js'
import type { JSX, ParentProps } from 'solid-js'
import { Link, useRouterState } from '@tanstack/solid-router'
import { appEnv } from '~/lib/env'
import { useSession } from '~/lib/session'
import {
  normalizeMachinesSearch,
  normalizeOverviewSearch,
  normalizeSitesSearch,
  normalizeWorkflowsSearch,
} from '~/lib/search'
import { FreshnessPill, cn } from './ui'

const NAV_ITEMS = [
  { label: 'Overview', to: '/overview', search: normalizeOverviewSearch({}) },
  { label: 'Sites', to: '/sites', search: normalizeSitesSearch({}) },
  { label: 'Machines', to: '/machines', search: normalizeMachinesSearch({}) },
  { label: 'Workflows', to: '/workflows', search: normalizeWorkflowsSearch({}) },
] as const

export function AppShell(props: ParentProps<{ children: JSX.Element }>) {
  const [navOpen, setNavOpen] = createSignal(false)
  const session = useSession()
  const routerState = useRouterState()

  const pathname = () => routerState().location.pathname

  return (
    <div class="app-shell">
      <aside class={cn('app-shell__rail', navOpen() && 'app-shell__rail--open')}>
        <div class="brand-lockup">
          <img src="/sprout-mark.png" alt="" />
          <div>
            <strong>Sprout</strong>
            <span>Operational control plane</span>
          </div>
        </div>

        <nav class="app-shell__nav">
          <For each={NAV_ITEMS}>
            {(item) => (
              <Link
                to={item().to}
                search={item().search}
                class={cn(
                  'app-shell__nav-link',
                  pathname().startsWith(item().to) && 'app-shell__nav-link--active',
                )}
                onClick={() => setNavOpen(false)}
              >
                {item().label}
              </Link>
            )}
          </For>
        </nav>

        <div class="app-shell__rail-meta">
          <span>{appEnv.useMocks ? 'Mock transport' : 'Real API'}</span>
          <span>{appEnv.apiBaseUrl}</span>
        </div>
      </aside>

      <div class="app-shell__main">
        <header class="app-shell__topbar">
          <div class="app-shell__topbar-left">
            <button
              class="button button--ghost app-shell__nav-toggle"
              type="button"
              onClick={() => setNavOpen((value) => !value)}
            >
              Menu
            </button>
            <div>
              <p class="eyebrow">Current route</p>
              <strong>{pathname()}</strong>
            </div>
          </div>

          <div class="app-shell__topbar-right">
            <FreshnessPill staleAfterMs={30_000} label="Viewport sync" />
            <Show when={session.token()}>
              <button
                class="button button--ghost"
                type="button"
                onClick={() => session.clearToken()}
              >
                Clear token
              </button>
            </Show>
          </div>
        </header>

        <main class="app-shell__content">{props.children}</main>
      </div>
    </div>
  )
}
