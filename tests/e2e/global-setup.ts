import { execSync } from 'node:child_process'

const composeFile = 'dev/rauthy/compose.yaml'
const discoveryUrl =
  'https://localhost:9443/auth/v1/.well-known/openid-configuration'
const composeCommand = `podman compose -f ${composeFile}`

async function waitForRauthy() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      execSync(`curl -kfsSL ${discoveryUrl}`, { stdio: 'ignore' })
      return
    } catch {
      // Rauthy is still starting.
    }

    await new Promise((resolve) => setTimeout(resolve, 1_000))
  }

  throw new Error('Rauthy did not become ready in time.')
}

export default async function globalSetup() {
  execSync(`${composeCommand} down -v`, { stdio: 'inherit' })
  execSync(`${composeCommand} up -d`, { stdio: 'inherit' })
  await waitForRauthy()
}
