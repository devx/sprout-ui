import { describe, expect, it } from 'vitest'
import {
  normalizeMachinesSearch,
  normalizeOverviewSearch,
  normalizeSiteDetailSearch,
  normalizeSitesSearch,
  normalizeWorkflowDetailSearch,
  normalizeWorkflowsSearch,
  toCanonicalSearch,
} from './search'

describe('search normalization', () => {
  it('normalizes overview search with defaults and invalid values', () => {
    expect(
      normalizeOverviewSearch({
        view: 'grid',
        sort: 'broken',
        dir: 'up',
        page: '-2',
        pageSize: '500',
        trust: ['degraded', 'active'],
        degraded: 'true',
      }),
    ).toEqual({
      degraded: true,
      dir: 'desc',
      page: 1,
      pageSize: 25,
      readiness: [],
      hasActiveWork: false,
      q: '',
      sort: 'exceptions',
      trust: ['active', 'degraded'],
      view: 'table',
    })
  })

  it('drops default overview values when building canonical search output', () => {
    expect(
      toCanonicalSearch(
        normalizeOverviewSearch({
          view: 'table',
          page: 1,
          pageSize: 25,
        }),
        'overview',
      ),
    ).toEqual({})
  })

  it('normalizes sites filters and resets invalid pagination', () => {
    expect(
      normalizeSitesSearch({
        trust: ['degraded', 'active'],
        environment: ['lab', 'prod'],
        page: '0',
        pageSize: '100',
      }),
    ).toEqual({
      degraded: false,
      dir: 'asc',
      environment: ['lab', 'prod'],
      page: 1,
      pageSize: 100,
      q: '',
      readiness: [],
      sort: 'name',
      trust: ['active', 'degraded'],
    })
  })

  it('normalizes machine list params using the canonical product spec names', () => {
    expect(
      normalizeMachinesSearch({
        site: ['dal-1', 'chi-2'],
        lifecycle: ['ready', 'failed'],
        status: ['on'],
        hasActiveWorkflow: 'true',
        sort: 'oops',
      }),
    ).toEqual({
      dir: 'asc',
      hasActiveWorkflow: true,
      lifecycle: ['failed', 'ready'],
      page: 1,
      pageSize: 25,
      q: '',
      site: ['chi-2', 'dal-1'],
      sort: 'updatedAt',
      status: ['on'],
    })
  })

  it('preserves route-addressable site detail investigative state', () => {
    expect(
      normalizeSiteDetailSearch({
        focus: 'machines',
        panel: 'evidence',
        workflowId: 'wf-1',
        range: '24h',
      }),
    ).toEqual({
      eventId: undefined,
      focus: 'machines',
      panel: 'evidence',
      range: '24h',
      workflowId: 'wf-1',
    })
  })

  it('normalizes workflow list filters and ISO window params', () => {
    expect(
      normalizeWorkflowsSearch({
        type: ['commission', 'day2'],
        actor: ['alex'],
        from: '2026-04-01T00:00:00.000Z',
        to: '2026-04-02T00:00:00.000Z',
        pageSize: '50',
      }),
    ).toEqual({
      actor: ['alex'],
      dir: 'desc',
      from: '2026-04-01T00:00:00.000Z',
      page: 1,
      pageSize: 50,
      q: '',
      site: [],
      sort: 'updatedAt',
      status: [],
      to: '2026-04-02T00:00:00.000Z',
      type: ['commission', 'day2'],
    })
  })

  it('limits workflow detail panels to supported route-addressable values', () => {
    expect(
      normalizeWorkflowDetailSearch({
        panel: 'logs',
        eventId: 'evt-1',
      }),
    ).toEqual({
      eventId: 'evt-1',
      panel: 'logs',
    })

    expect(
      normalizeWorkflowDetailSearch({
        panel: 'broken',
      }),
    ).toEqual({
      eventId: undefined,
      panel: 'none',
    })
  })
})
