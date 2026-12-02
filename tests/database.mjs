import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {onRequest as sbm} from '../functions/api/sbm/[year].js';
import {onRequest as years} from '../functions/api/years.js';
import {onRequest as middleware} from '../functions/_middleware.js';
const db=new DatabaseSync(':memory:');
for(const migration of fs.readdirSync('migrations').sort())db.exec(fs.readFileSync(`migrations/${migration}`,'utf8'));
for(let pass=0;pass<2;pass++) for(const year of [2026,2027])db.exec(fs.readFileSync(`seed/${year}.sql`,'utf8'));
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM routes').get().n,796);
assert.equal(db.prepare('SELECT year FROM sbm_editions WHERE is_active=1').get().year,2027);
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
const binding={prepare(sql){return {bind(...values){const stmt=db.prepare(sql);return {
  first:async()=>stmt.get(...values),all:async()=>({results:stmt.all(...values)})
};}};},batch:async queries=>Promise.all(queries.map(q=>q.all()))};
const request=(path,method='GET')=>new Request('https://example.com'+path,{method});
for(const year of [2026,2027]) {
  const response=await sbm({request:request(`/api/sbm/${year}`),params:{year:String(year)},env:{DB:binding}});
  const data=await response.json();
  const expected=JSON.parse(fs.readFileSync(`data/sbm-${year}.json`,'utf8'));
  assert.equal(response.status,200);
  assert.deepEqual(data.sbm,expected.sbm);
  assert.deepEqual(data.routes,expected.routes.map(({aliases,...r})=>({...r,...(aliases?.length?{aliases}: {})})));
}
assert.deepEqual(await (await years({request:request('/api/years'),env:{DB:binding}})).json(),{years:[{year:2027},{year:2026}],activeYear:2027});
db.exec("UPDATE sbm_editions SET status='draft' WHERE year=2027");
assert.equal((await sbm({request:request('/api/sbm/2027'),params:{year:'2027'},env:{DB:binding}})).status,404);
assert.equal((await sbm({request:request('/api/sbm/2027'),params:{year:'2027'},env:{}})).status,500);
let reads=0;const cache=new Map();const pending=[];
globalThis.caches={default:{match:async req=>cache.get(req.url)?.clone(),put:async(req,res)=>cache.set(req.url,res)}};
const context={request:request('/api/sbm/2026'),next:async()=>{reads++;return Response.json({ok:true},{headers:{'Cache-Control':'public, max-age=300'}});},waitUntil:p=>pending.push(p)};
await middleware(context);await Promise.all(pending);await middleware({...context,request:request('/api/sbm/2026?ignored=1')});
assert.equal(reads,1);
const head=await middleware({...context,request:request('/api/sbm/2026','HEAD')});assert.equal(await head.text(),'');
assert.equal(reads,2);
delete globalThis.caches;db.close();
console.log('PASS: SQLite migrations, repeatable annual seeds, all API tariffs/routes, draft exclusion, error handling and edge cache/HEAD');
