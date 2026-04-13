import { createFileRoute } from '@tanstack/solid-router'
import { createMutation, createQuery, useQueryClient } from '@tanstack/solid-query'
import { For, Match, Show, Switch, createMemo, createSignal } from 'solid-js'
import { fetchMachineWorkspace, performDay2Action, performMachineWorkflowAction } from '~/api/sprout'
import type { MachineActionName } from '~/api/sprout'
import { FreshnessPill, KeyValueList, Metric, PageHeader, PageSurface, Panel, SelectField, StatusPill, Timestamp } from '~/components/ui'
import { toneForStatus } from '~/lib/presentation'
import { queryKeys } from '~/lib/query-keys'
import { useSession } from '~/lib/session'

type Day2ActionName =
  | 'reboot'
  | 'reprovision'
  | 'release'
  | 'maintenance-enter'
  | 'maintenance-exit'
  | 'remote-task'

export const Route = createFileRoute('/_app/machines/$machineId')({
  component: MachineDetailRoute,
})

function MachineDetailRoute() {
  const session = useSession()
  const queryClient = useQueryClient()
  const params = Route.useParams()

  const [machineAction, setMachineAction] = createSignal<MachineActionName>('commission')
  const [requestedBy, setRequestedBy] = createSignal('operator')
  const [reason, setReason] = createSignal('')
  const [imageRef, setImageRef] = createSignal('')
  const [profileRef, setProfileRef] = createSignal('')
  const [mediaUrl, setMediaUrl] = createSignal('')
  const [bootSource, setBootSource] = createSignal<'disk' | 'pxe' | 'virtual-media'>('pxe')
  const [day2Action, setDay2Action] = createSignal<Day2ActionName>('reboot')
  const [remoteCommand, setRemoteCommand] = createSignal('')

  const query = createQuery(() => ({
    queryKey: queryKeys.machine(params().machineId),
    queryFn: () => fetchMachineWorkspace(session.token() || '', params().machineId),
    enabled: session.status() === 'ready',
    refetchInterval: 10_000,
  }))

  const invalidateMachine = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.machine(params().machineId) }),
      queryClient.invalidateQueries({ queryKey: ['machines'] }),
      queryClient.invalidateQueries({ queryKey: ['workflows'] }),
      queryClient.invalidateQueries({ queryKey: ['overview'] }),
      queryClient.invalidateQueries({ queryKey: ['site', query.data?.site?.id || ''] }),
    ])
  }

  const machineMutation = createMutation(() => ({
    mutationFn: async () => {
      const action = machineAction()

      if (action === 'provision') {
        return performMachineWorkflowAction(session.token() || '', params().machineId, action, {
          imageRef: imageRef(),
          profileRef: profileRef(),
          requestedBy: requestedBy(),
          reason: reason(),
        })
      }

      if (action === 'image') {
        return performMachineWorkflowAction(session.token() || '', params().machineId, action, {
          mediaUrl: mediaUrl(),
          bootSource: bootSource(),
          requestedBy: requestedBy(),
          reason: reason(),
        })
      }

      if (action === 'boot-source') {
        return performMachineWorkflowAction(session.token() || '', params().machineId, action, {
          bootSource: bootSource(),
          requestedBy: requestedBy(),
          reason: reason(),
        })
      }

      return performMachineWorkflowAction(session.token() || '', params().machineId, action, {
        requestedBy: requestedBy(),
        reason: reason(),
      })
    },
    onSuccess: invalidateMachine,
  }))

  const day2Mutation = createMutation(() => ({
    mutationFn: () =>
      performDay2Action(session.token() || '', {
        machineId: params().machineId,
        action: day2Action(),
        reason: reason(),
        command: day2Action() === 'remote-task' ? remoteCommand() : undefined,
        imageRef: day2Action() === 'reprovision' ? imageRef() : undefined,
        profileRef: day2Action() === 'reprovision' ? profileRef() : undefined,
      }),
    onSuccess: invalidateMachine,
  }))

  const visibleDay2Actions = createMemo<Day2ActionName[]>(
    () =>
      query.data?.day2Actions.flatMap((item) =>
        item.name ? [item.name as Day2ActionName] : [],
      ) || [],
  )

  return (
    <PageSurface>
      <Switch>
        <Match when={query.isPending}>
          <Panel title="Loading machine detail" subtitle="Collecting lifecycle state, recent work, and evidence.">
            <p class="muted">Machine detail is hydrating.</p>
          </Panel>
        </Match>
        <Match when={query.isError}>
          <Panel title="Machine detail unavailable" subtitle="The machine query returned an error.">
            <p class="muted">{query.error?.message}</p>
          </Panel>
        </Match>
        <Match when={query.data}>
          <PageHeader
            title={query.data!.machine.hostname || query.data!.machine.id}
            description={`Site boundary · ${query.data!.site?.name || query.data!.machine.siteId}`}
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
              label="Lifecycle"
              value={query.data!.machine.lifecycleState}
              tone={toneForStatus(query.data!.machine.lifecycleState)}
            />
            <Metric
              label="Power"
              value={query.data!.machine.powerState}
              tone={toneForStatus(query.data!.machine.powerState)}
            />
            <Metric label="Workflows" value={query.data!.workflows.length} tone="info" />
            <Metric label="Evidence records" value={query.data!.evidence.length} tone="default" />
          </div>

          <div class="content-grid content-grid--wide">
            <div class="stack">
              <Panel title="Identity and authoritative state" subtitle="Site placement, lifecycle, and observed state stay explicit.">
                <KeyValueList
                  items={[
                    { label: 'Site', value: query.data!.site?.name || query.data!.machine.siteId },
                    { label: 'Serial', value: query.data!.machine.serialNumber || 'Unavailable' },
                    { label: 'Asset tag', value: query.data!.machine.assetTag || 'Unavailable' },
                    { label: 'Architecture', value: query.data!.machine.architecture },
                    { label: 'Lifecycle', value: query.data!.machine.lifecycleState },
                    { label: 'Power', value: query.data!.machine.powerState },
                  ]}
                />
              </Panel>

              <Panel title="Blockers and policy context" subtitle="Evidence remains adjacent to risky actions.">
                <Show
                  when={query.data!.blockers.length > 0}
                  fallback={<p class="muted">No explicit blockers are currently surfaced for this machine.</p>}
                >
                  <div class="stack">
                    <For each={query.data!.blockers}>
                      {(blocker) => <div class="list-row list-row--danger"><strong>{blocker()}</strong></div>}
                    </For>
                  </div>
                </Show>
                <div class="stack">
                  <For each={query.data!.policyDecisions}>
                    {(decision) => (
                      <div class="list-row">
                        <div>
                          <strong>{decision().action}</strong>
                          <div class="muted">{decision().reason}</div>
                        </div>
                        <StatusPill tone={decision().allowed ? 'good' : 'danger'}>
                          {decision().allowed ? 'allowed' : 'denied'}
                        </StatusPill>
                      </div>
                    )}
                  </For>
                </div>
              </Panel>

              <Panel title="Recent workflows" subtitle="Machine-scoped execution history with lifecycle context.">
                <div class="stack">
                  <For each={query.data!.workflows}>
                    {(workflow) => (
                      <div class="list-row">
                        <div>
                          <strong>{workflow().type}</strong>
                          <div class="muted">{workflow().resultSummary || workflow().requestedBy}</div>
                        </div>
                        <div class="list-row__meta">
                          <StatusPill tone={toneForStatus(workflow().status)}>{workflow().status}</StatusPill>
                          <Timestamp value={workflow().completedAt || workflow().startedAt} />
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </Panel>
            </div>

            <div class="stack">
              <Panel title="Workflow actions" subtitle="Direct machine workflow endpoints exposed by the platform API.">
                <div class="route-filters route-filters--two">
                  <SelectField
                    label="Action"
                    value={machineAction()}
                    options={[
                      { label: 'Commission', value: 'commission' },
                      { label: 'Provision', value: 'provision' },
                      { label: 'Image media', value: 'image' },
                      { label: 'Power on', value: 'power-on' },
                      { label: 'Power off', value: 'power-off' },
                      { label: 'Power cycle', value: 'power-cycle' },
                      { label: 'Boot source', value: 'boot-source' },
                      { label: 'Release', value: 'release' },
                    ]}
                    onChange={(value) => setMachineAction(value as MachineActionName)}
                  />
                  <div class="field">
                    <span>Requested by</span>
                    <input value={requestedBy()} onInput={(event) => setRequestedBy(event.currentTarget.value)} />
                  </div>
                  <div class="field route-filters__full">
                    <span>Reason</span>
                    <input value={reason()} onInput={(event) => setReason(event.currentTarget.value)} />
                  </div>
                  <Show when={machineAction() === 'provision'}>
                    <>
                      <SelectField
                        label="Image"
                        value={imageRef()}
                        options={[
                          { label: 'Select image', value: '' },
                          ...query.data!.images.map((image) => ({
                            label: image.name,
                            value: image.ref,
                          })),
                        ]}
                        onChange={setImageRef}
                      />
                      <SelectField
                        label="Profile"
                        value={profileRef()}
                        options={[
                          { label: 'Select profile', value: '' },
                          ...query.data!.profiles.map((profile) => ({
                            label: profile.name,
                            value: profile.ref,
                          })),
                        ]}
                        onChange={setProfileRef}
                      />
                    </>
                  </Show>
                  <Show when={machineAction() === 'image'}>
                    <>
                      <div class="field route-filters__full">
                        <span>Media URL</span>
                        <input value={mediaUrl()} onInput={(event) => setMediaUrl(event.currentTarget.value)} />
                      </div>
                      <SelectField
                        label="Boot source"
                        value={bootSource()}
                        options={[
                          { label: 'PXE', value: 'pxe' },
                          { label: 'Disk', value: 'disk' },
                          { label: 'Virtual media', value: 'virtual-media' },
                        ]}
                        onChange={(value) => setBootSource(value as 'disk' | 'pxe' | 'virtual-media')}
                      />
                    </>
                  </Show>
                  <Show when={machineAction() === 'boot-source'}>
                    <SelectField
                      label="Boot source"
                      value={bootSource()}
                      options={[
                        { label: 'PXE', value: 'pxe' },
                        { label: 'Disk', value: 'disk' },
                        { label: 'Virtual media', value: 'virtual-media' },
                      ]}
                      onChange={(value) => setBootSource(value as 'disk' | 'pxe' | 'virtual-media')}
                    />
                  </Show>
                </div>
                <button
                  class="button button--primary"
                  type="button"
                  disabled={machineMutation.isPending}
                  onClick={() => machineMutation.mutate()}
                >
                  {machineMutation.isPending ? 'Submitting…' : 'Submit workflow action'}
                </button>
                <Show when={machineMutation.isError}>
                  <p class="muted">{machineMutation.error?.message}</p>
                </Show>
              </Panel>

              <Panel title="Day-2 actions" subtitle="Action executions backed by `/v1/action-executions`.">
                <div class="route-filters route-filters--two">
                  <SelectField
                    label="Day-2 action"
                    value={day2Action()}
                    options={visibleDay2Actions().map((action) => ({
                      label: action,
                      value: action,
                    }))}
                    onChange={(value) => setDay2Action(value as Day2ActionName)}
                  />
                  <div class="field">
                    <span>Reason</span>
                    <input value={reason()} onInput={(event) => setReason(event.currentTarget.value)} />
                  </div>
                  <Show when={day2Action() === 'reprovision'}>
                    <>
                      <SelectField
                        label="Image"
                        value={imageRef()}
                        options={[
                          { label: 'Select image', value: '' },
                          ...query.data!.images.map((image) => ({
                            label: image.name,
                            value: image.ref,
                          })),
                        ]}
                        onChange={setImageRef}
                      />
                      <SelectField
                        label="Profile"
                        value={profileRef()}
                        options={[
                          { label: 'Select profile', value: '' },
                          ...query.data!.profiles.map((profile) => ({
                            label: profile.name,
                            value: profile.ref,
                          })),
                        ]}
                        onChange={setProfileRef}
                      />
                    </>
                  </Show>
                  <Show when={day2Action() === 'remote-task'}>
                    <div class="field route-filters__full">
                      <span>Command</span>
                      <textarea
                        rows="3"
                        value={remoteCommand()}
                        onInput={(event) => setRemoteCommand(event.currentTarget.value)}
                      />
                    </div>
                  </Show>
                </div>
                <button
                  class="button button--ghost"
                  type="button"
                  disabled={day2Mutation.isPending}
                  onClick={() => day2Mutation.mutate()}
                >
                  {day2Mutation.isPending ? 'Submitting…' : 'Submit day-2 action'}
                </button>
                <Show when={day2Mutation.isError}>
                  <p class="muted">{day2Mutation.error?.message}</p>
                </Show>
              </Panel>

              <Panel title="Evidence and approvals" subtitle="Returned evidence and approvals remain adjacent to actions.">
                <div class="stack">
                  <For each={query.data!.approvals}>
                    {(approval) => (
                      <div class="list-row">
                        <div>
                          <strong>{approval().action}</strong>
                          <div class="muted">{approval().reason}</div>
                        </div>
                        <StatusPill tone={toneForStatus(approval().decision)}>{approval().decision}</StatusPill>
                      </div>
                    )}
                  </For>
                  <For each={query.data!.evidence}>
                    {(record) => (
                      <div class="list-row">
                        <div>
                          <strong>{record().kind}</strong>
                          <div class="muted">{record().uri}</div>
                        </div>
                        <Timestamp value={record().createdAt} />
                      </div>
                    )}
                  </For>
                </div>
              </Panel>
            </div>
          </div>
        </Match>
      </Switch>
    </PageSurface>
  )
}
