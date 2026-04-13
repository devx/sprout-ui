import * as oidc from 'openid-client'
import { useSession } from '@tanstack/solid-start/server'
import { createSessionConfig, sanitizeRedirectTarget, shouldRefreshSession } from './auth-session'
import { getMissingAuthEnvKeys, readServerAuthEnv } from './auth-env'
import { toSessionSnapshot } from './auth-state'
import type { AuthSessionData, AuthUser, SessionSnapshot } from './auth-types'

type ValidatedAuthEnv = ReturnType<typeof readServerAuthEnv>

const OIDC_ERROR_REDIRECT = '/login?error='

let cachedOidcConfiguration:
  | {
      cacheKey: string
      value: Promise<oidc.Configuration>
    }
  | undefined

function getAuthEnvState() {
  const env = readServerAuthEnv(process.env)
  const missing = getMissingAuthEnvKeys(env)

  return {
    env,
    missing,
    error:
      missing.length > 0
        ? `Missing auth configuration: ${missing.join(', ')}`
        : null,
  }
}

function requireAuthEnv(): ValidatedAuthEnv {
  const state = getAuthEnvState()

  if (state.error) {
    throw new Error(state.error)
  }

  return state.env
}

async function getSessionManager() {
  const env = requireAuthEnv()
  return useSession<AuthSessionData>(createSessionConfig(env))
}

function toAuthUser(claims: oidc.IDToken | undefined): AuthUser | undefined {
  if (!claims?.sub) {
    return undefined
  }

  const email = typeof claims.email === 'string' ? claims.email : null
  const displayName =
    typeof claims.name === 'string'
      ? claims.name
      : typeof claims.preferred_username === 'string'
        ? claims.preferred_username
        : email || claims.sub

  return {
    subject: claims.sub,
    email,
    displayName,
  }
}

function toExpiresAt(expiresIn?: number) {
  if (!expiresIn) {
    return undefined
  }

  return new Date(Date.now() + expiresIn * 1000).toISOString()
}

function toStoredSessionData(
  tokens: oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers,
  previous: AuthSessionData = {},
): AuthSessionData {
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token || previous.refreshToken,
    idToken: tokens.id_token || previous.idToken,
    expiresAt: toExpiresAt(tokens.expires_in) || previous.expiresAt,
    user: toAuthUser(tokens.claims()) || previous.user,
  }
}

async function getOidcConfiguration(env: ValidatedAuthEnv) {
  const cacheKey = [env.issuerUrl, env.clientId, env.clientSecret].join('::')

  if (!cachedOidcConfiguration || cachedOidcConfiguration.cacheKey !== cacheKey) {
    cachedOidcConfiguration = {
      cacheKey,
      value: oidc.discovery(
        new URL(env.issuerUrl),
        env.clientId,
        env.clientSecret,
      ),
    }
  }

  return cachedOidcConfiguration.value
}

function redirectResponse(location: string, status = 302) {
  return new Response(null, {
    status,
    headers: {
      location,
    },
  })
}

async function refreshSessionIfNeeded(
  env: ValidatedAuthEnv,
  session: Awaited<ReturnType<typeof useSession<AuthSessionData>>>,
) {
  const current = session.data

  if (!shouldRefreshSession(current)) {
    return current
  }

  try {
    const config = await getOidcConfiguration(env)
    const tokens = await oidc.refreshTokenGrant(config, current.refreshToken!)
    const next = toStoredSessionData(tokens, current)
    await session.update(() => next)
    return next
  } catch {
    await session.clear()
    return {}
  }
}

async function readSessionData() {
  const authState = getAuthEnvState()

  if (authState.error) {
    return {
      data: {} as AuthSessionData,
      configError: authState.error,
    }
  }

  const session = await useSession<AuthSessionData>(
    createSessionConfig(authState.env),
  )
  const data = await refreshSessionIfNeeded(authState.env, session)

  return {
    data,
    configError: null,
  }
}

export async function getSessionSnapshot(): Promise<SessionSnapshot> {
  const { data, configError } = await readSessionData()
  return toSessionSnapshot(data, new Date(), configError)
}

export async function createLoginResponse(request: Request) {
  const env = requireAuthEnv()
  const config = await getOidcConfiguration(env)
  const session = await getSessionManager()
  const requestUrl = new URL(request.url)
  const redirectTo = sanitizeRedirectTarget(requestUrl.searchParams.get('redirect'))
  const codeVerifier = oidc.randomPKCECodeVerifier()
  const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier)
  const state = oidc.randomState()
  const nonce = oidc.randomNonce()
  const authorizationUrl = oidc.buildAuthorizationUrl(config, {
    redirect_uri: env.redirectUri,
    scope: env.scopes,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    nonce,
  })

  await session.update(() => ({
    pendingLogin: {
      codeVerifier,
      state,
      nonce,
      redirectTo,
    },
  }))

  return redirectResponse(authorizationUrl.href)
}

export async function createCallbackResponse(request: Request) {
  const env = requireAuthEnv()
  const config = await getOidcConfiguration(env)
  const session = await getSessionManager()
  const requestUrl = new URL(request.url)
  const providerError = requestUrl.searchParams.get('error')

  if (providerError) {
    await session.update(() => ({ pendingLogin: undefined }))
    return redirectResponse(
      `${OIDC_ERROR_REDIRECT}${encodeURIComponent(providerError)}`,
    )
  }

  const pending = session.data.pendingLogin

  if (!pending) {
    return redirectResponse(
      `${OIDC_ERROR_REDIRECT}${encodeURIComponent('missing_login_state')}`,
    )
  }

  try {
    const tokens = await oidc.authorizationCodeGrant(config, requestUrl, {
      pkceCodeVerifier: pending.codeVerifier,
      expectedState: pending.state,
      expectedNonce: pending.nonce,
    })

    await session.update(() => ({
      ...toStoredSessionData(tokens, session.data),
      pendingLogin: undefined,
    }))

    return redirectResponse(sanitizeRedirectTarget(pending.redirectTo))
  } catch (error) {
    await session.clear()
    const message =
      error instanceof Error ? error.message : 'oidc_callback_exchange_failed'
    return redirectResponse(`${OIDC_ERROR_REDIRECT}${encodeURIComponent(message)}`)
  }
}

export async function createLogoutResponse() {
  const authState = getAuthEnvState()

  if (authState.error) {
    return redirectResponse('/login')
  }

  const session = await useSession<AuthSessionData>(
    createSessionConfig(authState.env),
  )
  const idToken = session.data.idToken
  await session.clear()

  const config = await getOidcConfiguration(authState.env)
  const endSessionEndpoint = config.serverMetadata().end_session_endpoint

  if (endSessionEndpoint && idToken) {
    const logoutUrl = new URL(endSessionEndpoint)
    logoutUrl.searchParams.set(
      'post_logout_redirect_uri',
      authState.env.postLogoutRedirectUri,
    )
    logoutUrl.searchParams.set('id_token_hint', idToken)
    return redirectResponse(logoutUrl.href)
  }

  return redirectResponse(authState.env.postLogoutRedirectUri)
}

export async function requireAccessToken() {
  const authState = getAuthEnvState()

  if (authState.error) {
    throw new Error(authState.error)
  }

  const session = await useSession<AuthSessionData>(
    createSessionConfig(authState.env),
  )
  const data = await refreshSessionIfNeeded(authState.env, session)

  if (!data.accessToken) {
    await session.clear()
    return null
  }

  return {
    accessToken: data.accessToken,
    session,
    env: authState.env,
  }
}
