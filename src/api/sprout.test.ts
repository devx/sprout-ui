import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import { handlers } from '~/mocks/handlers'
import { mockDb } from '~/mocks/data'
import {
  createProfile,
  fetchSiteWorkspace,
  fetchTalosExtensions,
  fetchTalosVersions,
  importPresetForSite,
} from './sprout'
import { normalizeSiteDetailSearch } from '~/lib/search'

const server = setupServer(...handlers)

beforeAll(() => {
  server.listen()
})

afterEach(() => {
  server.resetHandlers()
})

afterAll(() => {
  server.close()
})

describe('Site workspace PXE presets & sync jobs', () => {
  it('loads curated presets and sync jobs for a site', async () => {
    const data = await fetchSiteWorkspace('site-atl', normalizeSiteDetailSearch({}))
    expect(data.imagePresets.length).toBeGreaterThanOrEqual(5)
    expect(data.imagePresets.some((p) => p.osFamily === 'talos')).toBe(true)
    expect(data.imagePresets.some((p) => p.osFamily === 'fedora')).toBe(true)
    expect(data.imagePresets.some((p) => p.version === '24.04')).toBe(true)
    expect(data.imagePresets.some((p) => p.version === '26.04')).toBe(true)
    expect(data.imagePresets.some((p) => p.osFamily === 'nixos')).toBe(true)
    expect(data.syncJobs.some((job) => job.siteId === 'site-atl')).toBe(true)
  })

  it('imports an OS preset and triggers a preseed sync job', async () => {
    const preset = mockDb.imagePresets.find((p) => p.id === 'ubuntu-26.04-x86_64')!
    const result = await importPresetForSite({
      siteId: 'site-atl',
      preset,
      artifactBaseUrl: 'http://10.16.20.10:8081/artifacts',
      includeStage2: true,
    })

    expect(result.artifact.ref).toBe('ubuntu-26.04-x86_64-cache')
    expect(result.artifact.upstream?.osFamily).toBe('ubuntu')
    expect(result.artifact.upstream?.includeStage2).toBe(true)
    expect(result.image.stage2Path).toBe('live-server.iso')
    expect(result.syncJob.siteId).toBe('site-atl')
    expect(result.syncJob.mode).toBe('preseed')
    expect(result.syncJob.status).toBe('succeeded')
  })

  it('creates an OS provisioning profile and surfaces it in the site workspace', async () => {
    const profile = await createProfile({
      ref: 'fedora-kickstart',
      name: 'Fedora Kickstart Default',
      cloudConfigTemplate: 'network --bootproto=dhcp --hostname={{ hostname }}',
    })
    expect(profile.ref).toBe('fedora-kickstart')

    const data = await fetchSiteWorkspace('site-atl', normalizeSiteDetailSearch({}))
    expect(data.profiles.some((p) => p.ref === 'fedora-kickstart')).toBe(true)
  })

  it('fetches Talos Image Factory versions and imports a custom Talos schematic', async () => {
    const versions = await fetchTalosVersions()
    expect(versions).toContain('v1.14.8')

    const extensions = await fetchTalosExtensions('v1.14.8')
    expect(extensions.some((ext) => ext.name === 'siderolabs/btrfs')).toBe(true)

    const talosPreset = mockDb.imagePresets.find((p) => p.osFamily === 'talos')!
    const result = await importPresetForSite({
      siteId: 'site-atl',
      preset: talosPreset,
      artifactBaseUrl: 'http://10.16.20.10:8081/artifacts',
      versionOverride: 'v1.14.8',
      talosSchematic: '05144734b12083e2fe98843ec7ea8bfa34a87f0e2a589018dc0c446b18ccf119',
      talosExtensions: ['siderolabs/btrfs', 'siderolabs/qemu-guest-agent'],
    })
    expect(result.artifact.upstream?.talosSchematic).toBe(
      '05144734b12083e2fe98843ec7ea8bfa34a87f0e2a589018dc0c446b18ccf119',
    )
    expect(result.artifact.upstream?.talosExtensions).toEqual([
      'siderolabs/btrfs',
      'siderolabs/qemu-guest-agent',
    ])
  })
})
