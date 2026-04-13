type SessionRequiredProps = {
  configError: string | null
  useMocks: boolean
}

export function SessionRequired(props: SessionRequiredProps) {
  return (
    <section class="token-screen">
      <div class="token-screen__panel">
        <p class="eyebrow">Session Required</p>
        <h1>Sprout needs an authenticated operator session.</h1>
        <p class="muted">
          Sign in through the configured OpenID Connect provider to access the
          operational routes.
        </p>

        <dl class="token-screen__meta">
          <div>
            <dt>Development mode</dt>
            <dd>{props.useMocks ? 'MSW mocks enabled' : 'Real API mode'}</dd>
          </div>
          <div>
            <dt>Session model</dt>
            <dd>Server-side OIDC session with HTTP-only cookies</dd>
          </div>
        </dl>

        {props.configError ? (
          <p class="muted">
            Auth configuration error: {props.configError}
          </p>
        ) : null}

        <div class="token-screen__actions">
          <a class="button button--primary" href="/login">
            Sign in
          </a>
        </div>
      </div>
    </section>
  )
}
