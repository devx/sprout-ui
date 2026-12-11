import { describe, expect, it } from 'vitest'
import { formatDateTime, formatRelativeTime } from './format'

describe('date formatting', () => {
  it('treats Go zero timestamps as Unavailable', () => {
    expect(formatDateTime('0001-01-01T00:00:00Z')).toBe('Unavailable')
    expect(formatRelativeTime('0001-01-01T00:00:00Z')).toBe('Unavailable')
  })

  it('formats valid timestamps', () => {
    expect(formatDateTime('2026-12-11T17:17:36Z')).not.toBe('Unavailable')
  })
})
