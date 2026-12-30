const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
]);

const HOP_BY_HOP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
]);

function jsonError(status, error) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const rawOrigin = String(env?.API_ORIGIN || '').trim();
  if (!rawOrigin) {
    return jsonError(503, 'Backend API origin (API_ORIGIN) is not configured.');
  }

  let baseOrigin;
  try {
    baseOrigin = new URL(rawOrigin);
    if (baseOrigin.protocol !== 'https:' && baseOrigin.protocol !== 'http:') {
      return jsonError(500, 'Invalid API_ORIGIN protocol.');
    }
  } catch {
    return jsonError(500, 'Invalid API_ORIGIN URL.');
  }

  const incomingUrl = new URL(request.url);
  if (!incomingUrl.pathname.startsWith('/api/')) {
    return jsonError(404, 'API route not found.');
  }

  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, baseOrigin.origin);
  if (targetUrl.origin !== baseOrigin.origin) {
    return jsonError(400, 'Invalid request target.');
  }

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwardHeaders.set(key, value);
    }
  });
  forwardHeaders.set('x-forwarded-host', incomingUrl.host);
  forwardHeaders.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''));

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let upstream;
  try {
    upstream = await fetch(targetUrl.toString(), {
      method,
      headers: forwardHeaders,
      body,
      redirect: 'manual',
    });
  } catch {
    return jsonError(502, 'Could not reach the backend API service.');
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower === 'set-cookie' || HOP_BY_HOP_RESPONSE_HEADERS.has(lower)) return;
    responseHeaders.set(key, value);
  });

  // Preserve multiple Set-Cookie headers intact (critical for auth cookies).
  const setCookies = typeof upstream.headers.getSetCookie === 'function'
    ? upstream.headers.getSetCookie()
    : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) {
      responseHeaders.append('set-cookie', cookie);
    }
  } else {
    const singleCookie = upstream.headers.get('set-cookie');
    if (singleCookie) responseHeaders.append('set-cookie', singleCookie);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
