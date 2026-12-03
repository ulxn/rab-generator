const PAGE_CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
  "worker-src 'none'"
].join('; ');
const API_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const SECURITY_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Permitted-Cross-Domain-Policies': 'none'
};

// Cache schema and published dataset revisions are independent.
const CACHE_SCHEMA_VERSION = '1';
const SBM_DATA_REVISION = '2027-r2';

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (!isLocal && url.protocol !== 'https:') {
    url.protocol = 'https:';
    return Response.redirect(url, 308);
  }
  const requestedYear = new RegExp("^/api/sbm/(20[0-9]{2})/?$").exec(url.pathname)?.[1];
  const inactiveSbm = requestedYear !== undefined && requestedYear !== "2027";
  const cacheable = !inactiveSbm && context.request.method === 'GET' && /^\/api\/(years|sbm\/20\d{2})\/?$/.test(url.pathname);
  const cache = globalThis.caches?.default;
  const cachePath = cacheable ? url.pathname.replace(/\/$/, '') : url.pathname;
  const cacheUrl = new URL(url.origin + cachePath);
  cacheUrl.search = new URLSearchParams({ release: CACHE_SCHEMA_VERSION, dataset: SBM_DATA_REVISION }).toString();
  const cacheKey = new Request(cacheUrl, { method: 'GET' });
  if (cacheable && cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
    } catch { /* A cache outage must not prevent a database read. */ }
  }
  const response = inactiveSbm && ["GET", "HEAD"].includes(context.request.method) ? Response.json({error:"Data SBM tidak ditemukan."},{status:404,headers:{"Cache-Control":"no-store"}}) : await context.next();
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  headers.set('Content-Security-Policy', url.pathname.startsWith('/api/') ? API_CSP : PAGE_CSP);
  headers.delete('Server');
  headers.delete('X-Powered-By');
  const secured = new Response(context.request.method === 'HEAD' ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
  if (cacheable && cache && secured.status === 200 && context.waitUntil) {
    context.waitUntil(cache.put(cacheKey, secured.clone()).catch(() => {}));
  }
  return secured;
}
