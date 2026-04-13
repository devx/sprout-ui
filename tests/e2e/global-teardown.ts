import { execSync } from 'node:child_process'

const composeFile = 'dev/rauthy/compose.yaml'
const composeCommand = `podman compose -f ${composeFile}`

export default async function globalTeardown() {
  execSync(`${composeCommand} down -v`, { stdio: 'inherit' })
}
