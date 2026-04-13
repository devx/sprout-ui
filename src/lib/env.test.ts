import { describe, expect, it } from 'vitest'
import { readAppEnv } from './env'

describe('readAppEnv', () => {
  it('defaults to localhost api and mock mode when values are missing', () => {
    expect(readAppEnv({})).toEqual({
      apiBaseUrl: 'http://localhost:8080',
      useMocks: true,
    })
  })

  it('disables mocks only when explicitly set to false', () => {
    expect(
      readAppEnv({
        VITE_SPROUT_API_BASE_URL: 'https://sprout.example.test',
        VITE_SPROUT_USE_MOCKS: 'false',
      }),
    ).toEqual({
      apiBaseUrl: 'https://sprout.example.test',
      useMocks: false,
    })
  })

  it('treats any non-false value as enabled mocks', () => {
    expect(
      readAppEnv({
        VITE_SPROUT_API_BASE_URL: 'https://sprout.example.test',
        VITE_SPROUT_USE_MOCKS: '1',
      }),
    ).toEqual({
      apiBaseUrl: 'https://sprout.example.test',
      useMocks: true,
    })
  })
})
