import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const source = readFileSync('functions/_middleware.js', 'utf8');
const match = /^const SBM_DATA_REVISION = '(20\d{2})-r([1-9]\d{0,5})';$/m.exec(source);
assert.ok(match, 'Run revise-sbm-cache.mjs first');
const revision = `${match[1]}-r${match[2]}`;
const nextRevision = +match[2] < 999999 ? `${match[1]}-r${+match[2]+1}` : `${+match[1]+1}-r1`;
const load = async (s) => (await import(`data:text/javascript;base64,${Buffer.from(s).toString('base64')}`)).onRequest;
const original = Object.getOwnPropertyDescriptor(globalThis, 'caches');
const store = new Map();
const key = (req) => `${req.method} ${req.url}`;
let reads = 0, puts = 0, routes = 398, status = 200, brokenCache = false;
const cache = {
  async match(req) { if (brokenCache) throw Error('cache outage'); return store.get(key(req))?.clone(); },
  async put(req, res) { if (brokenCache) throw Error('cache outage'); puts++; store.set(key(req), res.clone()); },
};
Object.defineProperty(globalThis, 'caches', { configurable: true, value: {default: cache} });
const origin = 'https://rabtor.example';
const request = async (handler, pathname, method = 'GET') => {
  const pending = [];
  const response = await handler({
    request: new Request(origin + pathname, {method}),
    waitUntil(p) { pending.push(p); },
    async next() {
      reads++;
      return Response.json({routes, year: 2027}, {status, headers: {'Cache-Control':status === 200 ? 'public, max-age=300, s-maxage=3600' : 'no-store'}});
    },
  });
  await Promise.all(pending);
  return response;
};
const temp = mkdtempSync(join(tmpdir(), 'rabtor-cache-'));
try {
  const h = await load(source);
  // Start with stale v2.1.0 cache; new namespace must ignore it.
  store.set(`GET ${origin}/api/sbm/2027?release=2.1.0-sbm2027`, Response.json({routes: 398}));
  routes = 522;
  let r = await request(h, '/api/sbm/2027');
  assert.equal((await r.json()).routes, 522);
  assert.equal(reads, 1);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=300, s-maxage=3600');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(r.headers.get('content-security-policy'));
  assert.equal(puts, 1);
  assert.ok([...store.keys()].some(k => k.includes(`dataset=${revision}`)));
  routes = 523; // Simulate the next publication without changing the namespace.
  for (const path of ['/api/sbm/2027/', '/api/sbm/2027?t=123', '/api/sbm/2027/?arbitrary=1']) {
    assert.equal((await (await request(h, path)).json()).routes, 522);
  }
  assert.equal(reads, 1); assert.equal(puts, 1);
  // Inactive public editions remain blocked; HEAD never gets a cached GET body.
  for (const method of ['GET','HEAD']) {
    r = await request(h, '/api/sbm/2026/', method);
    assert.equal(r.status, 404); assert.equal(r.headers.get('cache-control'), 'no-store');
    if (method === 'HEAD') assert.equal(await r.text(), '');
  }
  assert.equal(reads, 1);
  r = await request(h, '/api/sbm/2027', 'HEAD');
  assert.equal(await r.text(), ''); assert.equal(reads, 2); assert.equal(puts, 1);
  // Use the actual release script on a temporary copy, never the working tree.
  mkdirSync(join(temp, 'functions'));
  const p = join(temp, 'functions', '_middleware.js');
  writeFileSync(p, source);
  const script = resolve('scripts/revise-sbm-cache.mjs');
  const bump = (rev) => spawnSync(process.execPath, [script, rev], {cwd: temp, encoding:'utf8'});
  let result = bump(nextRevision);
  assert.equal(result.status, 0, result.stderr);
  const updated = readFileSync(p,'utf8');
  assert.ok(updated.includes(`SBM_DATA_REVISION = '${nextRevision}'`));
  assert.notEqual(bump(nextRevision).status, 0, 'Reject reused revision');
  assert.equal(readFileSync(p,'utf8'), updated);
  const h2 = await load(updated);
  r = await request(h2, '/api/sbm/2027/');
  assert.equal((await r.json()).routes, 523); assert.equal(reads, 3); assert.equal(puts, 2);
  assert.equal((await (await request(h2, '/api/sbm/2027')).json()).routes, 523); assert.equal(reads, 3);
  // Error responses are not cached; transient cache failures do not block reads.
  status = 503;
  assert.equal((await request(h2, '/api/years')).status, 503);
  assert.equal(puts, 2);
  status = 200; brokenCache = true;
  assert.equal((await request(h2, '/api/years')).status, 200);
  assert.equal(puts, 2);
  assert.equal(reads, 5);
  console.log('PASS: old namespace isolated; slash/query normalization; revision bump; GET hits; inactive GET/HEAD; active HEAD; security headers; TTL; errors and cache outage.');
} finally {
  if (original) Object.defineProperty(globalThis, 'caches', original); else delete globalThis.caches;
  rmSync(temp, {recursive: true, force:true});
}
