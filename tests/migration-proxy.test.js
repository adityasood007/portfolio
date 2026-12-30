import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/[[path]].js';
import worker from '../cloudflare/worker.js';
import { createApp } from '../server/app.js';
import { setAuthCookie } from '../server/middleware/auth.js';

test('Pages Function proxy validates API_ORIGIN and handles missing config cleanly', async () => {
  const res = await onRequest({
    request: new Request('https://adityasood.in/api/health'),
    env: {},
  });
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.match(body.error, /API_ORIGIN/);

  const badRes = await onRequest({
    request: new Request('https://adityasood.in/api/health'),
    env: { API_ORIGIN: 'ftp://invalid.example' },
  });
  assert.equal(badRes.status, 500);
});

test('Pages Function proxy forwards Cookie, preserves multiple Set-Cookie headers, and streams binary bodies', async () => {
  const origFetch = globalThis.fetch;
  const pdfBytes = Buffer.from('%PDF-1.4\nhello-cloud-run\n%%EOF\n', 'ascii');
  let captured = null;

  globalThis.fetch = async (url, init) => {
    captured = { url, init };
    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Encoding': 'gzip',
      'Content-Length': '999999',
    });
    headers.append('Set-Cookie', 'as_auth_token=tok123; Path=/; HttpOnly; SameSite=Lax');
    headers.append('Set-Cookie', 'extra=val; Path=/');
    return new Response(pdfBytes, { status: 200, headers });
  };

  try {
    const res = await onRequest({
      request: new Request('https://adityasood.in/api/cv/download?v=1', {
        method: 'GET',
        headers: {
          Cookie: 'as_auth_token=existing',
          Host: 'adityasood.in',
        },
      }),
      env: { API_ORIGIN: 'https://adityasood-api-test.a.run.app' },
    });

    assert.equal(captured.url, 'https://adityasood-api-test.a.run.app/api/cv/download?v=1');
    assert.equal(captured.init.headers.get('cookie'), 'as_auth_token=existing');
    assert.equal(captured.init.headers.get('host'), null);
    assert.equal(captured.init.headers.get('x-forwarded-host'), 'adityasood.in');
    assert.equal(captured.init.headers.get('x-forwarded-proto'), 'https');

    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    assert.equal(res.headers.get('content-encoding'), null);
    assert.equal(res.headers.get('content-length'), null);
    assert.deepEqual(res.headers.getSetCookie(), [
      'as_auth_token=tok123; Path=/; HttpOnly; SameSite=Lax',
      'extra=val; Path=/',
    ]);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), pdfBytes);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('CORS allowlist allows listed origins and blocks unlisted preflights', async () => {
  const prevOrigins = process.env.CORS_ORIGINS;
  process.env.CORS_ORIGINS = 'https://adityasood.in,https://www.adityasood.in';
  const app = createApp({ serveStatic: false });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const allowed = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://adityasood.in' },
    });
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://adityasood.in');
    assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');

    const denied = await fetch(`${baseUrl}/api/health`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(denied.status, 403);
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
  } finally {
    if (prevOrigins === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = prevOrigins;
    server.close();
  }
});

test('setAuthCookie marks Secure when K_SERVICE (Cloud Run) is set', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevK = process.env.K_SERVICE;
  process.env.NODE_ENV = 'development';
  process.env.K_SERVICE = 'adityasood-portfolio-api';
  let cookieOpts = null;
  setAuthCookie({ cookie(_name, _val, opts) { cookieOpts = opts; } }, 'token');
  assert.equal(cookieOpts.secure, true);
  assert.equal(cookieOpts.httpOnly, true);
  assert.equal(cookieOpts.sameSite, 'lax');
  if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = prevNodeEnv;
  if (prevK === undefined) delete process.env.K_SERVICE;
  else process.env.K_SERVICE = prevK;
});

test('Cloudflare Worker proxies /api/*, serves /admin for admin routes, and defers other paths to ASSETS', async () => {
  const origFetch = globalThis.fetch;
  const assetCalls = [];
  const apiCalls = [];
  const env = {
    API_ORIGIN: 'https://portfolio-ob6p.onrender.com',
    ASSETS: {
      async fetch(req) {
        assetCalls.push(new URL(req.url).pathname);
        return new Response(`asset:${new URL(req.url).pathname}`, { status: 200 });
      },
    },
  };

  globalThis.fetch = async (url) => {
    apiCalls.push(url);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  try {
    const apiRes = await worker.fetch(new Request('https://portfolio.munishsood3067.workers.dev/api/health'), env);
    assert.equal(apiRes.status, 200);
    assert.deepEqual(apiCalls, ['https://portfolio-ob6p.onrender.com/api/health']);

    const bareApiRes = await worker.fetch(new Request('https://portfolio.munishsood3067.workers.dev/api'), env);
    assert.equal(bareApiRes.status, 404);

    const adminRes = await worker.fetch(new Request('https://portfolio.munishsood3067.workers.dev/admin/login'), env);
    assert.equal(await adminRes.text(), 'asset:/admin');

    const rootAdminRes = await worker.fetch(new Request('https://portfolio.munishsood3067.workers.dev/admin'), env);
    assert.equal(await rootAdminRes.text(), 'asset:/admin');

    const homeRes = await worker.fetch(new Request('https://portfolio.munishsood3067.workers.dev/'), env);
    assert.equal(await homeRes.text(), 'asset:/');

    assert.deepEqual(assetCalls, ['/admin', '/admin', '/']);
  } finally {
    globalThis.fetch = origFetch;
  }
});
