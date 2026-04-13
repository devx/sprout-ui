export function formatDateTime(value?: string | null) {
  if (!value) return 'Unavailable'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unavailable'
  }

  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function formatRelativeTime(value?: string | null) {
  if (!value) return 'Unavailable'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Unavailable'
  }

  const deltaMinutes = Math.round((date.getTime() - Date.now()) / 60000)

  if (Math.abs(deltaMinutes) < 60) {
    return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
      deltaMinutes,
      'minute',
    )
  }

  const deltaHours = Math.round(deltaMinutes / 60)

  if (Math.abs(deltaHours) < 48) {
    return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
      deltaHours,
      'hour',
    )
  }

  const deltaDays = Math.round(deltaHours / 24)
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
    deltaDays,
    'day',
  )
}

export function formatCount(value: number | null | undefined) {
  return new Intl.NumberFormat('en-US').format(value ?? 0)
}
