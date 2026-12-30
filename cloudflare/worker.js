import { onRequest as proxyApiRequest } from '../functions/api/[[path]].js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      return proxyApiRequest({ request, env });
    }

    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      const adminUrl = new URL('/admin', url.origin);
      const adminRequest = new Request(adminUrl.toString(), {
        method: request.method,
        headers: request.headers,
      });
      return env.ASSETS.fetch(adminRequest);
    }

    return env.ASSETS.fetch(request);
  },
};
