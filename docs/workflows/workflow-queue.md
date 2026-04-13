# Workflow Queue

Route: `/workflows`

Use the workflow queue when you need a global view of delegated work across all sites. The page combines shareable filters, top-level queue health metrics, and direct links into each workflow detail screen.

What to look for:

- The status chips at the top show the current pending, running, and failed counts.
- The queue table gives the quickest path from a workflow type to its site, machine, and failure domain.
- Filters are route-backed, so the current queue state can be shared as a URL.

Seeded examples visible in the local mock dataset:

- `wf-commission-dal-01` for a pending commissioning request
- `wf-provision-atl-02` for an in-flight provision workflow
- `wf-day2-chi-01` for a failed day-2 recovery task
- `wf-release-atl-01` for a completed release

![Workflow queue overview](./assets/workflow-queue.png)
