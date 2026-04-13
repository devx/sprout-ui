export function toggleValue(values: string[], value: string) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value].sort((left, right) => left.localeCompare(right))
}

export function toneForStatus(value?: string | null) {
  if (!value) return 'neutral'

  if (
    ['active', 'ready', 'succeeded', 'approved', 'on', 'trusted'].includes(value)
  ) {
    return 'good'
  }

  if (['pending', 'registered', 'running', 'provisioning', 'commissioning'].includes(value)) {
    return 'info'
  }

  if (['degraded', 'maintenance', 'cycling', 'blocked'].includes(value)) {
    return 'warn'
  }

  if (['failed', 'disabled', 'rejected', 'off', 'retired'].includes(value)) {
    return 'danger'
  }

  return 'neutral'
}
