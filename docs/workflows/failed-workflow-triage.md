# Failed Workflow Triage

Route: `/workflows/wf-day2-chi-01`

This walkthrough shows the detail surface for the seeded failed workflow in Chicago Lab. It is the best example of how the UI separates intent, timeline, evidence, and recovery policy in one place.

Recommended triage flow:

1. Open the workflow from the global queue.
2. Read the `Intent and delegation` panel first to confirm the operator, target machine, and summary.
3. Use the `Timeline` panel to isolate the failing event and its boundary.
4. Open the event inspector to capture the exact message, boundary, and timestamp.
5. Check `Evidence` and `Recovery context` before deciding whether to retry from a supported machine action.

Why this example matters:

- The failure happens at the `machine` boundary, not the control plane.
- The workflow carries a linked evidence record at `s3://sprout-evidence/chi-01/recovery.log`.
- Recovery context stays explicit: the related action was `remote-task`, and policy currently allows that action with approval.

![Failed workflow with log inspector open](./assets/workflow-detail-log-inspector.png)
