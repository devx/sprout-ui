import { For, Show, createMemo } from 'solid-js'
import type { ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Link } from '@tanstack/solid-router'
import { formatDateTime, formatRelativeTime } from '~/lib/format'

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(' ')
}

export function PageSurface(props: ParentProps<{ class?: string }>) {
  return <div class={cn('page-surface', props.class)}>{props.children}</div>
}

export function PageHeader(props: {
  title: string
  description?: string
  actions?: JSX.Element
}) {
  return (
    <header class="page-header">
      <div>
        <p class="eyebrow">Sprout Workspace</p>
        <h1>{props.title}</h1>
        <Show when={props.description}>
          <p class="muted">{props.description}</p>
        </Show>
      </div>
      <Show when={props.actions}>
        <div class="page-header__actions">{props.actions}</div>
      </Show>
    </header>
  )
}

export function Panel(props: ParentProps<{
  title: string
  subtitle?: string
  actions?: JSX.Element
  class?: string
}>) {
  return (
    <section class={cn('panel', props.class)}>
      <header class="panel__header">
        <div>
          <h2>{props.title}</h2>
          <Show when={props.subtitle}>
            <p class="muted">{props.subtitle}</p>
          </Show>
        </div>
        <Show when={props.actions}>
          <div class="panel__actions">{props.actions}</div>
        </Show>
      </header>
      {props.children}
    </section>
  )
}

export function Metric(props: {
  label: string
  value: string | number
  tone?: 'default' | 'neutral' | 'good' | 'warn' | 'danger' | 'info'
  meta?: string
}) {
  return (
    <div class={cn('metric', props.tone && `metric--${props.tone}`)}>
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <Show when={props.meta}>
        <small>{props.meta}</small>
      </Show>
    </div>
  )
}

export function StatusPill(props: {
  tone: 'neutral' | 'good' | 'warn' | 'danger' | 'info'
  children: JSX.Element
}) {
  return <span class={cn('pill', `pill--${props.tone}`)}>{props.children}</span>
}

export function FreshnessPill(props: {
  timestamp?: string | null
  staleAfterMs: number
  label?: string
}) {
  const isStale = createMemo(() => {
    if (!props.timestamp) return true
    const value = new Date(props.timestamp).getTime()
    return Number.isNaN(value) || Date.now() - value > props.staleAfterMs
  })

  return (
    <div class="freshness-pill">
      <StatusPill tone={isStale() ? 'warn' : 'good'}>
        {isStale() ? 'Stale' : 'Fresh'}
      </StatusPill>
      <span>
        {props.label || 'Last confirmed'}: {formatRelativeTime(props.timestamp)}
      </span>
    </div>
  )
}

export function KeyValueList(props: {
  items: Array<{ label: string; value: JSX.Element }>
}) {
  return (
    <dl class="kv-list">
      <For each={props.items}>
        {(item) => (
          <div class="kv-list__item">
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        )}
      </For>
    </dl>
  )
}

export function EmptyState(props: { title: string; description: string }) {
  return (
    <div class="empty-state">
      <strong>{props.title}</strong>
      <p>{props.description}</p>
    </div>
  )
}

export function Drawer(props: {
  title: string
  open: boolean
  onClose?: () => void
  children: JSX.Element
}) {
  return (
    <Show when={props.open}>
      <aside class="drawer">
        <header class="drawer__header">
          <div>
            <p class="eyebrow">Inspector</p>
            <h3>{props.title}</h3>
          </div>
          <button class="button button--ghost" type="button" onClick={props.onClose}>
            Close
          </button>
        </header>
        <div class="drawer__body">{props.children}</div>
      </aside>
    </Show>
  )
}

export function Timestamp(props: { value?: string | null }) {
  return (
    <span title={formatDateTime(props.value)}>{formatRelativeTime(props.value)}</span>
  )
}

export function FilterInput(props: {
  label: string
  value: string
  placeholder?: string
  onInput: (value: string) => void
}) {
  return (
    <label class="field">
      <span>{props.label}</span>
      <input
        type="text"
        value={props.value}
        placeholder={props.placeholder}
        onInput={(event) => props.onInput(event.currentTarget.value)}
      />
    </label>
  )
}

export function SelectField(props: {
  label: string
  value: string
  options: Array<{ label: string; value: string }>
  onChange: (value: string) => void
}) {
  return (
    <label class="field">
      <span>{props.label}</span>
      <select value={props.value} onChange={(event) => props.onChange(event.currentTarget.value)}>
        <For each={props.options}>
          {(option) => <option value={option.value}>{option.label}</option>}
        </For>
      </select>
    </label>
  )
}

export function ToggleGroup(props: {
  label: string
  value: string[]
  options: Array<{ label: string; value: string }>
  onToggle: (value: string) => void
}) {
  return (
    <div class="toggle-group">
      <span>{props.label}</span>
      <div class="toggle-group__list">
        <For each={props.options}>
          {(option) => {
            const active = () => props.value.includes(option.value)
            return (
              <button
                type="button"
                class={cn('chip', active() && 'chip--active')}
                onClick={() => props.onToggle(option.value)}
              >
                {option.label}
              </button>
            )
          }}
        </For>
      </div>
    </div>
  )
}

export function TableLink(props: ParentProps<{ to: string; search?: Record<string, unknown> }>) {
  return (
    <Link class="table-link" to={props.to} search={props.search}>
      {props.children}
    </Link>
  )
}

export type TableColumn<TData> = {
  header: string
  cell: (row: TData) => JSX.Element
  class?: string
}

type DataTableProps<TData> = {
  data: TData[]
  columns: TableColumn<TData>[]
  getRowKey: (row: TData) => string
  emptyTitle: string
  emptyDescription: string
  class?: string
}

export function DataTable<TData>(props: DataTableProps<TData>) {
  return (
    <div class={cn('data-table', props.class)}>
      <Show
        when={props.data.length > 0}
        fallback={
          <EmptyState
            title={props.emptyTitle}
            description={props.emptyDescription}
          />
        }
      >
        <div class="data-table__scroll">
          <table>
            <thead>
              <tr>
                <For each={props.columns}>
                  {(column) => <th class={column.class}>{column.header}</th>}
                </For>
              </tr>
            </thead>
            <tbody>
              <For each={props.data}>
                {(row) => (
                  <tr>
                    <For each={props.columns}>
                      {(column) => <td class={column.class}>{column.cell(row)}</td>}
                    </For>
                  </tr>
                )}
              </For>
            </tbody>
          </table>
        </div>
      </Show>
    </div>
  )
}
