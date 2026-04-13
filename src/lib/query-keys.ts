import type {
  MachinesSearch,
  OverviewSearch,
  SitesSearch,
  SiteDetailSearch,
  WorkflowDetailSearch,
  WorkflowsSearch,
} from './search'
import { toCanonicalSearch } from './search'

export const queryKeys = {
  overview: (search: OverviewSearch) => [
    'overview',
    toCanonicalSearch(search, 'overview'),
  ],
  sites: (search: SitesSearch) => ['sites', toCanonicalSearch(search, 'sites')],
  site: (siteId: string) => ['site', siteId],
  siteWorkspace: (siteId: string, search: SiteDetailSearch) => [
    'site',
    siteId,
    'workspace',
    toCanonicalSearch(search, 'site-detail'),
  ],
  machines: (search: MachinesSearch) => [
    'machines',
    toCanonicalSearch(search, 'machines'),
  ],
  machine: (machineId: string) => ['machine', machineId],
  workflows: (search: WorkflowsSearch) => [
    'workflows',
    toCanonicalSearch(search, 'workflows'),
  ],
  workflow: (workflowId: string, search?: WorkflowDetailSearch) =>
    search
      ? ['workflow', workflowId, toCanonicalSearch(search, 'workflow-detail')]
      : ['workflow', workflowId],
}
