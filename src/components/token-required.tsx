import { createSignal } from 'solid-js'

type TokenRequiredProps = {
  apiBaseUrl: string
  useMocks: boolean
  onSaveToken: (value: string) => void
}

export function TokenRequired(props: TokenRequiredProps) {
  const [draft, setDraft] = createSignal('')

  return (
    <section class="token-screen">
      <div class="token-screen__panel">
        <p class="eyebrow">Session Required</p>
        <h1>Sprout needs an operator token before it can query the control plane.</h1>
        <p class="muted">
          The login flow is intentionally deferred in this slice. Store a bearer
          token in session storage to unlock the operational routes.
        </p>

        <dl class="token-screen__meta">
          <div>
            <dt>API endpoint</dt>
            <dd>{props.apiBaseUrl}</dd>
          </div>
          <div>
            <dt>Development mode</dt>
            <dd>{props.useMocks ? 'MSW mocks enabled' : 'Real API mode'}</dd>
          </div>
        </dl>

        <label class="field">
          <span>Bearer token</span>
          <textarea
            rows="4"
            value={draft()}
            onInput={(event) => setDraft(event.currentTarget.value)}
            placeholder="Paste a Sprout API token for this browser session"
          />
        </label>

        <div class="token-screen__actions">
          <button
            class="button button--primary"
            type="button"
            onClick={() => props.onSaveToken(draft())}
          >
            Save token
          </button>
        </div>
      </div>
    </section>
  )
}
