import assert from 'node:assert/strict';
import { onRequest as yearsHandler } from '../functions/api/years.js';
import { onRequest as sbmHandler } from '../functions/api/sbm/[year].js';
import { onRequest as middleware } from '../functions/_middleware.js';

const request = (method = 'GET', url = 'https://rab-generator.pages.dev/api/test') => new Request(url, { method });
const yearsDb = {
  prepare(sql) {
    assert.match(sql, /is_active = 1/);
    assert.match(sql, /status = \?/);
    return {
      bind(value) {
        assert.equal(value, 'published');
        return { all: async () => ({ results: [{ year: 2027, isActive: 1 }] }) };
      }
    };
  }
};
let response = await yearsHandler({ request: request(), env: { DB: yearsDb } });
assert.equal(response.status, 200);
assert.deepEqual(await response.json(), { years: [{ year: 2027 }], activeYear: 2027 });
response = await yearsHandler({ request: request('POST'), env: { DB: yearsDb } });
assert.equal(response.status, 405);

response = await sbmHandler({ request: request(), params: { year: '202x' }, env: {} });
assert.equal(response.status, 400);
response = await sbmHandler({ request: request('DELETE'), params: { year: '2026' }, env: {} });
assert.equal(response.status, 405);

response = await middleware({
  request: request(),
  next: async () => Response.json({ ok: true })
});
assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
assert.equal(response.headers.get('x-frame-options'), 'DENY');
assert.match(response.headers.get('strict-transport-security'), /max-age=/);

response = await middleware({
  request: request('GET', 'https://rab-generator.pages.dev/'),
  next: async () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } })
});
assert.match(response.headers.get('content-security-policy'), /style-src 'self'/);
assert.match(response.headers.get('content-security-policy'), /script-src 'self'/);

response = await middleware({
  request: request('GET', 'http://rab-generator.pages.dev/api/test'),
  next: async () => { throw new Error('HTTP request should redirect before next'); }
});
assert.equal(response.status, 308);
assert.equal(response.headers.get('location'), 'https://rab-generator.pages.dev/api/test');
console.log('PASS: method allowlist, parameter validation, parameterized year lookup, HTTPS, and route-aware CSP');
