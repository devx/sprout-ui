import { Link, createFileRoute, useNavigate } from '@tanstack/solid-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import { For, Match, Show, Switch, createMemo, createSignal } from 'solid-js'
import {
  createProfile,
  createSyncJob,
  fetchSiteWorkspace,
  fetchTalosExtensions,
  fetchTalosVersions,
  importPresetForSite,
  type ImagePreset,
} from '~/api/sprout'
import { Drawer, FreshnessPill, KeyValueList, Metric, PageHeader, PageSurface, Panel, StatusPill, TableLink, Timestamp } from '~/components/ui'
import { toneForStatus } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'
import {
  normalizeMachinesSearch,
  normalizeSiteDetailSearch,
  normalizeWorkflowsSearch,
} from '~/lib/search'

export const Route = createFileRoute('/_app/sites/$siteId/')({
  component: SiteDetailRoute,
})

function SiteDetailRoute() {
  const session = useSession()
  const params = Route.useParams()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: '/sites/$siteId' })
  const queryClient = useQueryClient()

  const [showPresetForm, setShowPresetForm] = createSignal(false)
  const [selectedPresetId, setSelectedPresetId] = createSignal('')
  const [versionOverride, setVersionOverride] = createSignal('')
  const [artifactBaseUrl, setArtifactBaseUrl] = createSignal('http://10.16.20.10:8081/artifacts')
  const [includeStage2, setIncludeStage2] = createSignal(false)
  const [talosSchematic, setTalosSchematic] = createSignal('')
  const [talosExtensions, setTalosExtensions] = createSignal<string[]>([])
  const [talosExtensionFilter, setTalosExtensionFilter] = createSignal('')
  const [talosExtraKernelArgs, setTalosExtraKernelArgs] = createSignal('')
  const [nixosSource, setNixosSource] = createSignal<'community' | 'hydra'>('community')

  const [showProfileForm, setShowProfileForm] = createSignal(false)
  const [profileRef, setProfileRef] = createSignal('ubuntu-default')
  const [profileName, setProfileName] = createSignal('Ubuntu Autoinstall Default')
  const [profileTemplate, setProfileTemplate] = createSignal(
    '#cloud-config\nautoinstall:\n  version: 1\n  identity:\n    hostname: {{ hostname }}\n    username: ubuntu\n    password: "$6$rounds=4096$sprout$demo"\n  late-commands:\n    - echo "{{ imageRef }}" > /target/etc/sprout-image\n',
  )

  const query = useQuery(() => ({
    queryKey: queryKeys.siteWorkspace(params().siteId, search()),
    queryFn: () => fetchSiteWorkspace(params().siteId, search()),
    enabled: session.status() === 'authenticated',
    refetchInterval: 10_000,
  }))

  const selectedPreset = createMemo<ImagePreset | undefined>(() => {
    const presets = query.data?.imagePresets || []
    const currentId = selectedPresetId()
    return presets.find((item) => item.id === currentId) || presets[0]
  })

  const effectiveVersion = createMemo(
    () => versionOverride().trim() || selectedPreset()?.version || '',
  )

  const talosVersionsQuery = useQuery(() => ({
    queryKey: ['talos', 'versions'],
    queryFn: fetchTalosVersions,
    enabled:
      session.status() === 'authenticated' &&
      showPresetForm() &&
      selectedPreset()?.osFamily === 'talos',
    staleTime: 300_000,
  }))

  const talosExtensionsQuery = useQuery(() => ({
    queryKey: ['talos', 'extensions', effectiveVersion()],
    queryFn: () => fetchTalosExtensions(effectiveVersion()),
    enabled:
      session.status() === 'authenticated' &&
      showPresetForm() &&
      selectedPreset()?.osFamily === 'talos' &&
      Boolean(effectiveVersion()),
    staleTime: 300_000,
  }))

  const filteredTalosExtensions = createMemo(() => {
    const items = talosExtensionsQuery.data || []
    const q = talosExtensionFilter().trim().toLowerCase()
    const matched = q
      ? items.filter(
          (item) =>
            item.name.toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q),
        )
      : items
    return matched.slice(0, 40)
  })

  const talosPreviewSchematic = createMemo(() => {
    const raw = talosSchematic().trim()
    if (raw && !raw.includes('\n') && !raw.includes(':')) {
      return raw
    }
    if (raw || talosExtensions().length > 0 || talosExtraKernelArgs().trim()) {
      return '<generated-schematic-id>'
    }
    return '376567988ad370138ad8b2698212367b8edcb69b5fd68c80be1f2ec7d603b4ba'
  })

  const talosArch = createMemo(() =>
    selectedPreset()?.architecture === 'aarch64' ? 'arm64' : 'amd64',
  )

  const latestSyncByArtifact = createMemo(() => {
    const map = new Map<string, (typeof query.data extends undefined ? never : NonNullable<typeof query.data>['syncJobs'][number])>()
    for (const job of query.data?.syncJobs || []) {
      const existing = map.get(job.artifactRef)
      if (!existing || new Date(job.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
        map.set(job.artifactRef, job)
      }
    }
    return map
  })

  const syncMutation = useMutation(() => ({
    mutationFn: (input: { artifactRef: string; mode: 'preseed' | 'refresh' }) =>
      createSyncJob({
        siteId: params().siteId,
        artifactRef: input.artifactRef,
        mode: input.mode,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['site', params().siteId] })
    },
  }))

  const presetMutation = useMutation(() => ({
    mutationFn: async () => {
      const preset = selectedPreset()
      if (!preset) {
        throw new Error('Select an OS preset first.')
      }
      return importPresetForSite({
        siteId: params().siteId,
        preset,
        artifactBaseUrl: artifactBaseUrl(),
        versionOverride: versionOverride(),
        includeStage2: includeStage2(),
        talosSchematic: talosSchematic(),
        talosExtensions: talosExtensions(),
        talosExtraKernelArgs: talosExtraKernelArgs()
          .split(/\s+/)
          .map((item) => item.trim())
          .filter(Boolean),
        nixosSource: preset.osFamily === 'nixos' ? nixosSource() : undefined,
      })
    },
    onSuccess: async () => {
      setShowPresetForm(false)
      setVersionOverride('')
      setTalosSchematic('')
      setTalosExtensions([])
      setTalosExtraKernelArgs('')
      await queryClient.invalidateQueries({ queryKey: ['site', params().siteId] })
    },
  }))

  const applyProfileStarter = (family: 'ubuntu' | 'fedora' | 'talos') => {
    if (family === 'fedora') {
      setProfileRef('fedora-kickstart')
      setProfileName('Fedora Kickstart Default')
      setProfileTemplate(
        '# Fedora Kickstart for {{ hostname }}\nlang en_US.UTF-8\nkeyboard us\ntimezone UTC --utc\nnetwork --bootproto=dhcp --hostname={{ hostname }} --activate\nzerombr\nclearpart --all --initlabel\nautopart\nreboot\n%packages\n@^server-product-environment\n%end\n',
      )
      return
    }
    if (family === 'talos') {
      setProfileRef('talos-worker')
      setProfileName('Talos Worker Config')
      setProfileTemplate(
        'version: v1alpha1\nmachine:\n  type: worker\n  network:\n    hostname: {{ hostname }}\n',
      )
      return
    }
    setProfileRef('ubuntu-default')
    setProfileName('Ubuntu Autoinstall Default')
    setProfileTemplate(
      '#cloud-config\nautoinstall:\n  version: 1\n  identity:\n    hostname: {{ hostname }}\n    username: ubuntu\n    password: "$6$rounds=4096$sprout$demo"\n  late-commands:\n    - echo "{{ imageRef }}" > /target/etc/sprout-image\n',
    )
  }

  const profileMutation = useMutation(() => ({
    mutationFn: () =>
      createProfile({
        ref: profileRef().trim(),
        name: profileName().trim(),
        cloudConfigTemplate: profileTemplate(),
      }),
    onSuccess: async () => {
      setShowProfileForm(false)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['site', params().siteId] }),
        queryClient.invalidateQueries({ queryKey: ['machines'] }),
      ])
    },
  }))

  const openPanel = (panel: 'evidence' | 'workflow' | 'none', patch?: Record<string, unknown>) =>
    navigate({
      replace: true,
      search: (previous) =>
        normalizeSiteDetailSearch({
          ...previous,
          ...patch,
          panel,
        }),
    })

  return (
    <PageSurface>
      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading site workspace" subtitle="Collecting trust, readiness, machines, workflows, and audit context.">
            <p class="muted">This route hydrates the single-site execution boundary.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Site workspace unavailable" subtitle="The site detail query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <PageHeader
            title={query.data!.site.name}
            description={`Execution boundary · ${query.data!.site.slug}`}
            actions={
              <FreshnessPill
                staleAfterMs={10_000}
                timestamp={
                  query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : undefined
                }
              />
            }
          />

          <div class="metrics-grid">
            <Metric
              label="Site status"
              value={query.data!.site.status}
              tone={toneForStatus(query.data!.site.status) as 'good' | 'warn' | 'danger' | 'default'}
            />
            <Metric
              label="Active agents"
              value={query.data!.health?.activeAgents || 0}
              tone={(query.data!.health?.staleAgents || 0) > 0 ? 'warn' : 'good'}
            />
            <Metric
              label="Machines"
              value={query.data!.machines.length}
              tone="default"
            />
            <Metric
              label="Active workflows"
              value={
                query.data!.workflows.filter((workflow) =>
                  ['pending', 'running'].includes(workflow.status),
                ).length
              }
              tone="info"
            />
          </div>

          <div class="content-grid content-grid--wide">
            <div class="stack">
              <Panel title="Immediate posture" subtitle="Trust, readiness, and blockers stay above lower-frequency metadata.">
                <KeyValueList
                  items={[
                    {
                      label: 'Trust',
                      value: (
                        <StatusPill tone={toneForStatus(query.data!.site.status)}>
                          {query.data!.site.status}
                        </StatusPill>
                      ),
                    },
                    {
                      label: 'Last confirmed',
                      value: <Timestamp value={query.data!.health?.lastHeartbeatAt} />,
                    },
                    {
                      label: 'Pending discoveries',
                      value: query.data!.health?.pendingDiscoveries || 0,
                    },
                    {
                      label: 'Agents',
                      value: `${query.data!.health?.activeAgents || 0} active / ${query.data!.health?.registeredAgents || 0} registered`,
                    },
                  ]}
                />
              </Panel>

              <Panel title="Blockers" subtitle="Failure domains are explicit before any action is attempted.">
                <Show
                  when={query.data!.blockers.length > 0}
                  fallback={<p class="muted">No active blockers detected for this site.</p>}
                >
                  <div class="stack">
                    <For each={query.data!.blockers}>
                      {(blocker) => (
                        <div class="list-row list-row--danger">
                          <strong>{blocker}</strong>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </Panel>

              <Panel title="Service context" subtitle="Current API-backed service signals available to operators.">
                <div class="stack">
                  <For each={query.data!.services}>
                    {(service) => (
                      <div class="list-row">
                        <div>
                          <strong>{service.label}</strong>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={service.tone}>{service.value}</StatusPill>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </Panel>

              <Panel
                title="PXE artifact cache & OS images"
                subtitle="Preseed or refresh Talos, Fedora, Ubuntu, and NixOS boot assets onto this site agent."
                actions={
                  <button
                    class="button button--primary"
                    type="button"
                    onClick={() => setShowPresetForm((value) => !value)}
                  >
                    {showPresetForm() ? 'Close preset' : 'Add OS preset'}
                  </button>
                }
              >
                <Show when={showPresetForm()}>
                  <div class="stack">
                    <div class="route-filters route-filters--three">
                      <label class="field">
                        <span>OS preset</span>
                        <select
                          value={selectedPreset()?.id || ''}
                          onChange={(event) => {
                            setSelectedPresetId(event.currentTarget.value)
                            setVersionOverride('')
                            setTalosExtensions([])
                          }}
                        >
                          <For each={query.data!.imagePresets}>
                            {(preset) => (
                              <option value={preset.id}>
                                {preset.name} ({preset.osFamily})
                              </option>
                            )}
                          </For>
                        </select>
                      </label>
                      <label class="field">
                        <span>Version / Channel</span>
                        <input
                          type="text"
                          list="talos-versions-list"
                          value={versionOverride()}
                          placeholder={selectedPreset()?.version || ''}
                          onInput={(event) => setVersionOverride(event.currentTarget.value)}
                        />
                        <Show when={selectedPreset()?.osFamily === 'talos' && talosVersionsQuery.data}>
                          <datalist id="talos-versions-list">
                            <For each={[...(talosVersionsQuery.data || [])].reverse()}>
                              {(ver) => <option value={ver} />}
                            </For>
                          </datalist>
                        </Show>
                      </label>
                      <label class="field">
                        <span>Site artifact base URL</span>
                        <input
                          type="text"
                          value={artifactBaseUrl()}
                          onInput={(event) => setArtifactBaseUrl(event.currentTarget.value)}
                        />
                      </label>
                    </div>

                    <Show when={selectedPreset()?.stage2Path}>
                      <label class="field">
                        <span>Offline / Boot media</span>
                        <div class="list-row">
                          <input
                            type="checkbox"
                            checked={includeStage2()}
                            onChange={(event) => setIncludeStage2(event.currentTarget.checked)}
                          />
                          <span class="muted">
                            Also cache {selectedPreset()?.stage2Path}
                          </span>
                        </div>
                      </label>
                    </Show>

                    <Show when={selectedPreset()?.osFamily === 'talos'}>
                      <div class="stack">
                        <label class="field">
                          <span>Talos Image Factory schematic ID or YAML (optional)</span>
                          <textarea
                            rows={3}
                            value={talosSchematic()}
                            placeholder="Paste schematic ID (e.g. 05144734b12083...) or customization YAML; leave blank to use selected extensions or default empty schematic"
                            onInput={(event) => setTalosSchematic(event.currentTarget.value)}
                          />
                        </label>

                        <Show when={!talosSchematic().trim()}>
                          <div class="stack">
                            <div class="route-filters route-filters--two">
                              <label class="field">
                                <span>Search official Talos extensions ({talosExtensions().length} selected)</span>
                                <input
                                  type="text"
                                  value={talosExtensionFilter()}
                                  placeholder="e.g. btrfs, qemu-guest-agent, intel-ucode"
                                  onInput={(event) => setTalosExtensionFilter(event.currentTarget.value)}
                                />
                              </label>
                              <label class="field">
                                <span>Extra kernel args (optional)</span>
                                <input
                                  type="text"
                                  value={talosExtraKernelArgs()}
                                  placeholder="e.g. net.ifnames=0 console=ttyS0"
                                  onInput={(event) => setTalosExtraKernelArgs(event.currentTarget.value)}
                                />
                              </label>
                            </div>
                            <Show when={filteredTalosExtensions().length > 0}>
                              <div class="stack">
                                <For each={filteredTalosExtensions().slice(0, 12)}>
                                  {(ext) => {
                                    const checked = () => talosExtensions().includes(ext.name)
                                    return (
                                      <label class="list-row">
                                        <div>
                                          <strong>{ext.name}</strong>
                                          <Show when={ext.description}>
                                            <div class="muted">{ext.description}</div>
                                          </Show>
                                        </div>
                                        <input
                                          type="checkbox"
                                          checked={checked()}
                                          onChange={(event) => {
                                            const isChecked = event.currentTarget.checked
                                            setTalosExtensions((prev) =>
                                              isChecked
                                                ? [...prev, ext.name]
                                                : prev.filter((item) => item !== ext.name),
                                            )
                                          }}
                                        />
                                      </label>
                                    )
                                  }}
                                </For>
                              </div>
                            </Show>
                          </div>
                        </Show>

                        <div class="muted">
                          <div>
                            Factory PXE:{' '}
                            <code>
                              https://pxe.factory.talos.dev/pxe/{talosPreviewSchematic()}/{effectiveVersion()}/metal-{talosArch()}
                            </code>
                          </div>
                          <div>
                            Factory kernel:{' '}
                            <code>
                              https://factory.talos.dev/image/{talosPreviewSchematic()}/{effectiveVersion()}/kernel-{talosArch()}
                            </code>
                          </div>
                          <div>
                            Installer image:{' '}
                            <code>
                              factory.talos.dev/installer/{talosPreviewSchematic()}:{effectiveVersion()}
                            </code>
                          </div>
                        </div>
                      </div>
                    </Show>

                    <Show when={selectedPreset()?.osFamily === 'nixos'}>
                      <label class="field">
                        <span>NixOS netboot source</span>
                        <select
                          value={nixosSource()}
                          onChange={(event) =>
                            setNixosSource(event.currentTarget.value as 'community' | 'hydra')
                          }
                        >
                          <option value="community">nix-community/nixos-images</option>
                          <option value="hydra">hydra.nixos.org</option>
                        </select>
                      </label>
                    </Show>

                    <div class="list-row">
                      <div class="muted">
                        Prefix:{' '}
                        <code>
                          {selectedPreset()?.osFamily}/{effectiveVersion()}/{selectedPreset()?.architecture}
                        </code>{' '}
                        · Kernel: <code>{selectedPreset()?.kernelPath}</code>
                      </div>
                      <button
                        class="button button--primary"
                        type="button"
                        disabled={!selectedPreset() || !artifactBaseUrl().trim() || presetMutation.isPending}
                        onClick={() => presetMutation.mutate()}
                      >
                        {presetMutation.isPending ? 'Creating & syncing…' : 'Create & preseed'}
                      </button>
                    </div>

                    <Show when={presetMutation.isError}>
                      <p class="muted">{presetMutation.error?.message}</p>
                    </Show>
                  </div>
                </Show>

                <Show
                  when={query.data!.artifacts.length > 0}
                  fallback={
                    <p class="muted">
                      No PXE artifacts configured yet. Use "Add OS preset" to stage Talos, Fedora,
                      Ubuntu, or NixOS.
                    </p>
                  }
                >
                  <div class="stack">
                    <For each={query.data!.artifacts}>
                      {(artifact) => {
                        const latestSync = () => latestSyncByArtifact().get(artifact.ref)
                        const linkedImages = () =>
                          query.data!.images.filter((img) => img.artifactRef === artifact.ref)

                        return (
                          <div class="list-row">
                            <div>
                              <strong>{artifact.name}</strong>
                              <div class="muted">
                                {artifact.ref}
                                <Show when={artifact.upstream}>
                                  {' '}
                                  · {artifact.upstream?.osFamily} {artifact.upstream?.version}{' '}
                                  {artifact.upstream?.architecture || 'x86_64'}
                                </Show>
                                {' '}
                                · {linkedImages().length} image(s)
                              </div>
                              <Show when={latestSync()?.resultSummary}>
                                <div class="muted">{latestSync()?.resultSummary}</div>
                              </Show>
                            </div>
                            <div class="list-row__meta">
                              <Show
                                when={latestSync()}
                                fallback={<StatusPill tone="neutral">not synced</StatusPill>}
                              >
                                {(job) => (
                                  <>
                                    <StatusPill tone={toneForStatus(job().status)}>
                                      {job().status}
                                    </StatusPill>
                                    <Timestamp value={job().updatedAt} />
                                  </>
                                )}
                              </Show>
                              <button
                                class="button button--ghost"
                                type="button"
                                disabled={syncMutation.isPending}
                                onClick={() =>
                                  syncMutation.mutate({ artifactRef: artifact.ref, mode: 'preseed' })
                                }
                              >
                                Preseed
                              </button>
                              <button
                                class="button button--ghost"
                                type="button"
                                disabled={syncMutation.isPending}
                                onClick={() =>
                                  syncMutation.mutate({ artifactRef: artifact.ref, mode: 'refresh' })
                                }
                              >
                                Refresh
                              </button>
                            </div>
                          </div>
                        )
                      }}
                    </For>
                  </div>
                </Show>

                <Show when={syncMutation.isError}>
                  <p class="muted">{syncMutation.error?.message}</p>
                </Show>
              </Panel>

              <Panel
                title="Provisioning profiles"
                subtitle="OS metadata templates rendered for Ubuntu, Fedora Kickstart, and Talos."
                actions={
                  <button
                    class="button button--ghost"
                    type="button"
                    onClick={() => setShowProfileForm((value) => !value)}
                  >
                    {showProfileForm() ? 'Close profile' : 'Add profile'}
                  </button>
                }
              >
                <Show when={showProfileForm()}>
                  <div class="stack">
                    <div class="list-row">
                      <span class="muted">Starter template</span>
                      <div class="list-row__meta">
                        <button
                          class="button button--ghost"
                          type="button"
                          onClick={() => applyProfileStarter('ubuntu')}
                        >
                          Ubuntu
                        </button>
                        <button
                          class="button button--ghost"
                          type="button"
                          onClick={() => applyProfileStarter('fedora')}
                        >
                          Fedora
                        </button>
                        <button
                          class="button button--ghost"
                          type="button"
                          onClick={() => applyProfileStarter('talos')}
                        >
                          Talos
                        </button>
                      </div>
                    </div>
                    <div class="route-filters route-filters--two">
                      <label class="field">
                        <span>Ref</span>
                        <input
                          type="text"
                          value={profileRef()}
                          onInput={(event) => setProfileRef(event.currentTarget.value)}
                        />
                      </label>
                      <label class="field">
                        <span>Name</span>
                        <input
                          type="text"
                          value={profileName()}
                          onInput={(event) => setProfileName(event.currentTarget.value)}
                        />
                      </label>
                    </div>
                    <label class="field">
                      <span>Template (supports {'{{ hostname }}'}, {'{{ imageRef }}'}, {'{{ machineId }}'})</span>
                      <textarea
                        rows={6}
                        value={profileTemplate()}
                        onInput={(event) => setProfileTemplate(event.currentTarget.value)}
                      />
                    </label>
                    <button
                      class="button button--primary"
                      type="button"
                      disabled={!profileRef().trim() || !profileName().trim() || profileMutation.isPending}
                      onClick={() => profileMutation.mutate()}
                    >
                      {profileMutation.isPending ? 'Saving…' : 'Create profile'}
                    </button>
                    <Show when={profileMutation.isError}>
                      <p class="muted">{profileMutation.error?.message}</p>
                    </Show>
                  </div>
                </Show>

                <Show
                  when={query.data!.profiles.length > 0}
                  fallback={<p class="muted">No provisioning profiles created yet.</p>}
                >
                  <div class="stack">
                    <For each={query.data!.profiles}>
                      {(profile) => (
                        <div class="list-row">
                          <div>
                            <strong>{profile.name}</strong>
                            <div class="muted">{profile.ref}</div>
                          </div>
                          <StatusPill tone="good">ready</StatusPill>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </Panel>
            </div>

            <div class="stack">
              <Panel title="Machines" subtitle="Site-scoped machine context links into the global machine inventory.">
                <div class="stack">
                  <For each={query.data!.machines}>
                    {(machine) => (
                      <div class="list-row">
                        <div>
                          <TableLink to={`/machines/${machine.id}`}>{machine.hostname || machine.id}</TableLink>
                          <div class="muted">
                            {machine.lifecycleState} · {machine.powerState}
                          </div>
                        </div>
                        <StatusPill tone={toneForStatus(machine.lifecycleState)}>
                          {machine.lifecycleState}
                        </StatusPill>
                      </div>
                    )}
                  </For>
                </div>
                <Link
                  class="button button--ghost"
                  to="/machines"
                  search={normalizeMachinesSearch({ site: [query.data!.site.id] })}
                >
                  Open site machines
                </Link>
              </Panel>

              <Panel title="Active workflows" subtitle="Delegated work remains adjacent to this site boundary.">
                <div class="stack">
                  <For each={query.data!.workflows}>
                    {(workflow) => (
                      <button
                        class="list-row list-row--button"
                        type="button"
                        onClick={() =>
                          openPanel('workflow', {
                            workflowId: workflow.id,
                          })
                        }
                      >
                        <div>
                          <strong>{workflow.type}</strong>
                          <div class="muted">{workflow.requestedBy}</div>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={toneForStatus(workflow.status)}>
                            {workflow.status}
                          </StatusPill>
                          <Timestamp value={workflow.completedAt || workflow.startedAt} />
                        </div>
                      </button>
                    )}
                  </For>
                </div>
                <Link
                  class="button button--ghost"
                  to="/workflows"
                  search={normalizeWorkflowsSearch({ site: [query.data!.site.id] })}
                >
                  Open site workflows
                </Link>
              </Panel>

              <Panel title="Recent audit" subtitle="Evidence and attribution preview stay inside the site workspace.">
                <div class="stack">
                  <For each={query.data!.recentAudit}>
                    {(event) => (
                      <button
                        class="list-row list-row--button"
                        type="button"
                        onClick={() =>
                          openPanel('evidence', {
                            eventId: event.id,
                          })
                        }
                      >
                        <div>
                          <strong>{event.action}</strong>
                          <div class="muted">
                            {event.actorId} · {event.resourceType}
                          </div>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={toneForStatus(event.outcome)}>{event.outcome}</StatusPill>
                          <Timestamp value={event.timestamp} />
                        </div>
                      </button>
                    )}
                  </For>
                </div>
              </Panel>
            </div>

            <Drawer
              title={search().panel === 'workflow' ? 'Workflow inspector' : 'Evidence inspector'}
              open={search().panel !== 'none'}
              onClose={() => openPanel('none', { eventId: undefined, workflowId: undefined })}
            >
              <Show when={search().panel === 'workflow'}>
                <div class="stack">
                  <For each={query.data!.workflows.filter((item) => item.id === search().workflowId)}>
                    {(workflow) => (
                      <KeyValueList
                        items={[
                          { label: 'Type', value: workflow.type },
                          { label: 'Status', value: workflow.status },
                          { label: 'Requested by', value: workflow.requestedBy },
                          { label: 'Started', value: <Timestamp value={workflow.startedAt} /> },
                          { label: 'Summary', value: workflow.resultSummary || 'No summary' },
                        ]}
                      />
                    )}
                  </For>
                </div>
              </Show>
              <Show when={search().panel === 'evidence'}>
                <div class="stack">
                  <For each={query.data!.recentAudit.filter((item) => item.id === search().eventId)}>
                    {(event) => (
                      <KeyValueList
                        items={[
                          { label: 'Action', value: event.action },
                          { label: 'Outcome', value: event.outcome },
                          { label: 'Actor', value: event.actorId },
                          { label: 'Timestamp', value: <Timestamp value={event.timestamp} /> },
                          {
                            label: 'Metadata',
                            value: JSON.stringify(event.metadata || {}, null, 2),
                          },
                        ]}
                      />
                    )}
                  </For>
                </div>
              </Show>
            </Drawer>
          </div>
        </Match>
      </Switch>
    </PageSurface>
  )
}
