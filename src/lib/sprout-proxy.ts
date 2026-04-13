type SessionHandle = {
  clear: () => Promise<unknown> | unknown
}

type ProxyAuthContext = {
  accessToken: string
  session: SessionHandle
  env: {
    apiBaseUrl: string
  }
}

type ProxySproutRequestOptions = {
  request: Request
  splat?: string
  auth: ProxyAuthContext | null
  fetchImpl?: typeof fetch
}

export function createUnauthenticatedSproutResponse() {
  return Response.json(
    {
      code: 'unauthenticated',
      message: 'An active operator session is required.',
    },
    { status: 401 },
  )
}

export function copyProxyHeaders(source: Headers) {
  const headers = new Headers()

  source.forEach((value, key) => {
    if (
      key.toLowerCase() === 'content-length' ||
      key.toLowerCase() === 'content-encoding' ||
      key.toLowerCase() === 'transfer-encoding'
    ) {
      return
    }

    headers.set(key, value)
  })

  return headers
}

export async function proxySproutRequest({
  request,
  splat,
  auth,
  fetchImpl = fetch,
}: ProxySproutRequestOptions) {
  if (!auth) {
    return createUnauthenticatedSproutResponse()
  }

  const incomingUrl = new URL(request.url)
  const targetUrl = new URL(`/${splat || ''}`, auth.env.apiBaseUrl)
  targetUrl.search = incomingUrl.search

  const upstreamHeaders = new Headers(request.headers)
  upstreamHeaders.delete('host')
  upstreamHeaders.delete('cookie')
  upstreamHeaders.set('authorization', `Bearer ${auth.accessToken}`)

  const upstreamResponse = await fetchImpl(targetUrl, {
    method: request.method,
    headers: upstreamHeaders,
    body:
      request.method === 'GET' || request.method === 'HEAD'
        ? undefined
        : await request.arrayBuffer(),
    redirect: 'manual',
  })

  if (upstreamResponse.status === 401) {
    await auth.session.clear()
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    headers: copyProxyHeaders(upstreamResponse.headers),
  })
}
