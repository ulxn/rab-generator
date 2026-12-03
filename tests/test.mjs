import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process';
const data=JSON.parse(fs.readFileSync('data/sbm-2027.json','utf8')); const html=fs.readFileSync('public/index.html','utf8'); const app=fs.readFileSync('public/assets/app.js','utf8');
assert.equal(data.routes.length,522); assert.equal(new Set(data.routes.map(r=>r.province+'|'+r.label)).size,522);
assert.equal(data.routes.filter(r=>r.type==='direct_air').length,35); assert.equal(data.routes.filter(r=>r.type==='air_ground').length,314);
assert(data.routes.every(r=>data.sbm.daily[r.province]&&data.sbm.hotel[r.province]&&(['direct_ground','manual_ground','manual_direct'].includes(r.type)||data.sbm.flights[r.gateway])));
assert(!html.includes('const SBM={')); assert(!html.includes('groundRate":275000')); assert(app.includes('fetch(`/api/sbm/${year}`')); assert(!/<script(?!\s+src=)/i.test(html)); assert(!/<style[\s>]/i.test(html));
assert(Object.values(data.sbm.hotel).every(rates=>rates.length===4&&rates.every(rate=>Number.isSafeInteger(rate)&&rate>0)));
const seedTestPath=path.join(os.tmpdir(),'rab-seed-test.sql');
try{execFileSync('node',['scripts/generate-seed.mjs','data/sbm-2027.json',seedTestPath]);assert(fs.statSync(seedTestPath).size>10000)}finally{fs.rmSync(seedTestPath,{force:true})}
console.log('PASS: DB dataset, 522 routes, API-backed frontend, annual seed generator');
