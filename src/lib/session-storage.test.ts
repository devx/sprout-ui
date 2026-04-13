import { describe, expect, it } from 'vitest'
import {
  clearStoredToken,
  normalizeToken,
  readStoredToken,
  writeStoredToken,
} from './session'

describe('session storage helpers', () => {
  it('reads stored tokens from the configured key', () => {
    sessionStorage.setItem('sprout.auth.token', 'stored-token')

    expect(readStoredToken(sessionStorage)).toBe('stored-token')
  })

  it('normalizes tokens by trimming whitespace and collapsing blanks', () => {
    expect(normalizeToken('  live-token  ')).toBe('live-token')
    expect(normalizeToken('   ')).toBeNull()
  })

  it('writes and clears tokens through the provided storage interface', () => {
    writeStoredToken(sessionStorage, 'next-token')
    expect(sessionStorage.getItem('sprout.auth.token')).toBe('next-token')

    clearStoredToken(sessionStorage)
    expect(sessionStorage.getItem('sprout.auth.token')).toBeNull()
  })
})
