import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as oidc from 'openid-client'
import { deleteCookie, getCookie, setCookie } from '@tanstack/solid-start/server'
import {
  createSessionConfig,
  sanitizeRedirectTarget,
  shouldRefreshSession,
  type SessionConfig,
} from './auth-session'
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

type SealedSessionPayload<T> = {
  data: T
  exp: number
}

function deriveSessionKey(secret: string) {
  return Buffer.from(
    hkdfSync('sha256', secret, 'sprout-session-v1', 'cookie-encryption', 32),
  )
}

function sealSessionData<T>(data: T, config: SessionConfig): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', deriveSessionKey(config.password), iv)
  const payload: SealedSessionPayload<T> = {
    data,
    exp: Date.now() + config.maxAge * 1000,
  }
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()
  return [
    'v1',
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.')
}

function unsealSessionData<T extends Record<string, unknown>>(
  raw: string | undefined,
  config: SessionConfig,
): T {
  if (!raw) {
    return {} as T
  }

  const parts = raw.split('.')
  if (parts.length !== 4 || parts[0] !== 'v1') {
    return {} as T
  }

  try {
    const iv = Buffer.from(parts[1], 'base64url')
    const tag = Buffer.from(parts[2], 'base64url')
    const encrypted = Buffer.from(parts[3], 'base64url')
    const decipher = createDecipheriv(
      'aes-256-gcm',
      deriveSessionKey(config.password),
      iv,
    )
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8')
    const parsed = JSON.parse(decrypted) as Partial<SealedSessionPayload<T>>
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return {} as T
    }
    return (parsed.data ?? {}) as T
  } catch {
    return {} as T
  }
}

const SESSION_STORE_DIR = '/tmp/sprout-ui-sessions'
const memorySessionStore = new Map<string, string>()

function loadServerSession<T extends Record<string, unknown>>(
  sid: string,
  config: SessionConfig,
): T {
  const cached = memorySessionStore.get(sid)
  if (cached) {
    return unsealSessionData<T>(cached, config)
  }
  try {
    const raw = readFileSync(join(SESSION_STORE_DIR, `${sid}.json`), 'utf8')
    memorySessionStore.set(sid, raw)
    return unsealSessionData<T>(raw, config)
  } catch {
    return {} as T
  }
}

function saveServerSession<T>(sid: string, data: T, config: SessionConfig) {
  const sealed = sealSessionData(data, config)
  memorySessionStore.set(sid, sealed)
  try {
    mkdirSync(SESSION_STORE_DIR, { recursive: true })
    writeFileSync(join(SESSION_STORE_DIR, `${sid}.json`), sealed, 'utf8')
  } catch {
    // Ignore filesystem errors in restricted environments; memory store remains active.
  }
}

function deleteServerSession(sid: string) {
  memorySessionStore.delete(sid)
  try {
    rmSync(join(SESSION_STORE_DIR, `${sid}.json`), { force: true })
  } catch {
    // Ignore cleanup errors.
  }
}

async function useSession<T extends Record<string, unknown>>(
  config: SessionConfig,
) {
  const cookiePayload = unsealSessionData<Record<string, unknown>>(
    getCookie(config.name),
    config,
  )
  let sid = typeof cookiePayload.sid === 'string' ? cookiePayload.sid : ''
  let current: T = sid
    ? loadServerSession<T>(sid, config)
    : (cookiePayload as T)

  return {
    get data() {
      return current
    },
    async update(updater: (prev: T) => T) {
      current = updater(current)
      if (!sid) {
        sid = randomBytes(16).toString('hex')
      }
      saveServerSession(sid, current, config)
      setCookie(config.name, sealSessionData({ sid }, config), {
        ...config.cookie,
        maxAge: config.maxAge,
      })
    },
    async clear() {
      current = {} as T
      if (sid) {
        deleteServerSession(sid)
        sid = ''
      }
      deleteCookie(config.name, config.cookie)
    },
  }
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
  const claims = tokens.claims()
  const claimExp =
    typeof claims?.exp === 'number' && claims.exp > 0
      ? new Date(claims.exp * 1000).toISOString()
      : undefined

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token || previous.refreshToken,
    idToken: tokens.id_token || previous.idToken,
    expiresAt:
      toExpiresAt(tokens.expires_in) ||
      claimExp ||
      previous.expiresAt ||
      new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    user: toAuthUser(claims) || previous.user,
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

export function buildCallbackVerificationUrl(requestUrl: URL, redirectUri: string) {
  const callbackUrl = new URL(redirectUri)
  callbackUrl.search = requestUrl.search
  return callbackUrl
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
    const callbackUrl = buildCallbackVerificationUrl(requestUrl, env.redirectUri)
    const tokens = await oidc.authorizationCodeGrant(config, callbackUrl, {
      pkceCodeVerifier: pending.codeVerifier,
      expectedState: pending.state,
      expectedNonce: pending.nonce,
    })

    const stored = toStoredSessionData(tokens, session.data)
    console.info('[auth] callback succeeded', {
      hasAccessToken: Boolean(stored.accessToken),
      hasIdToken: Boolean(stored.idToken),
      hasRefreshToken: Boolean(stored.refreshToken),
      expiresIn: tokens.expires_in ?? null,
      expiresAt: stored.expiresAt ?? null,
      subject: stored.user?.subject ?? null,
    })

    await session.update(() => ({
      ...stored,
      pendingLogin: undefined,
    }))

    return redirectResponse(sanitizeRedirectTarget(pending.redirectTo))
  } catch (error) {
    await session.clear()
    const message =
      error instanceof Error ? error.message : 'oidc_callback_exchange_failed'
    console.error('[auth] callback failed:', message)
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
