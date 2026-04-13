# Machine Provisioning Workflow

Route: `/machines/machine-atl-01`

This page documents the machine-scoped workflow action form for a provisioning request. The capture uses `atl-web-01`, which starts in a `ready` lifecycle state and already shows surrounding policy and recent workflow context.

Provisioning flow:

1. Open the target machine detail page.
2. In `Workflow actions`, choose `Provision`.
3. Set `Requested by` and an operator-facing reason.
4. Select the image and profile pair that should back the rebuild.
5. Submit the workflow action and confirm the resulting workflow from the machine history or the global queue.

The captured example uses:

- Requested by: `operator`
- Reason: `Rebuild the web node with the standard image profile.`
- Image: `Ubuntu 24.04 LTS`
- Profile: `Web Node`

![Provision workflow form on machine detail](./assets/machine-provision-form.png)
