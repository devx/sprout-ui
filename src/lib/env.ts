export type AppEnv = {
  apiBaseUrl: string
  useMocks: boolean
}

type RawEnv = Record<string, string | undefined>

export function readAppEnv(input: RawEnv): AppEnv {
  return {
    apiBaseUrl: input.VITE_SPROUT_API_BASE_URL || 'http://localhost:8080',
    useMocks: input.VITE_SPROUT_USE_MOCKS !== 'false',
  }
}

export const appEnv = readAppEnv(import.meta.env as RawEnv)
