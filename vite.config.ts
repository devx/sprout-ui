import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/solid-start/plugin/vite'
import viteSolid from 'vite-plugin-solid'
import { nitro } from 'nitro/vite'

export default defineConfig(({ mode }) => {
  const isTest = mode === 'test'

  return {
    server: {
      port: 3000,
    },
    resolve: {
      alias: {
        '~': fileURLToPath(new URL('./src', import.meta.url)),
      },
      tsconfigPaths: true,
    },
    plugins: [
      !isTest && devtools(),
      !isTest && nitro({ rollupConfig: { external: [/^@sentry\//] } }),
      !isTest && tanstackStart(),
      viteSolid({ ssr: !isTest, refresh: !isTest }),
    ].filter(Boolean),
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      exclude: [...configDefaults.exclude, 'tests/e2e/**'],
    },
  }
})
