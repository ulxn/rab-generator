import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const data=read('data/sbm-2027.json'), master=read('data/reference/bps-2026.json'),source=read('data/source-2027.json');
const norm=s=>s.toUpperCase().replaceAll('SUMATERA','SUMATRA').replace('KEPULAUAN BANGKA','BANGKA').replace(/[^A-Z0-9]/g,'');
assert.equal(Object.keys(master.regencies).length,514);
assert.equal(Object.keys(master.provinces).length,38);
for(const [file,digest] of Object.entries(source.references))assert.equal(createHash('sha256').update(fs.readFileSync(`data/reference/${file}`)).digest('hex'),digest);
const seen=new Set();
for(const route of data.routes){
 const code=route.options?.adminCode;
 if(!code)continue;
 assert(Object.hasOwn(master.regencies,code));assert(!seen.has(code));seen.add(code);
 assert.equal(norm(route.province),norm(master.provinces[code.slice(0,2)]));
 const name=master.regencies[code],prefix=Number(code.slice(2))>=71?'Kota ':'Kab. ';
 assert([route.label,...route.aliases||[]].some(label=>norm(label)===norm(prefix+name)||(prefix==='Kota '&&norm(label)===norm(name))),`${code} ${route.label}`);
}
assert.deepEqual([...seen].sort(),Object.keys(master.regencies).sort());
assert.equal(data.routes.filter(r=>!r.options?.adminCode).length,8);
assert.equal(data.routes.filter(r=>r.options?.localOnly).length,5);
assert(data.routes.filter(r=>/^317/.test(r.options?.adminCode)).every(r=>r.options.localOnly));
assert.equal(data.routes.filter(r=>r.options?.viaAvailable).length,36);
assert.equal(data.routes.find(r=>r.id==='r31').label,'Solo');
assert(data.routes.find(r=>r.id==='r31').aliases.some(a=>a.toLowerCase().includes('surakar')));
assert.equal(data.routes.find(r=>r.id==='timika').options.airportTransfer,'missing');
assert.equal(data.routes.find(r=>r.id==='timika').province,'PAPUA TENGAH');
assert(!Object.hasOwn(data.sbm.transport,'PAPUA TENGAH'));
assert.equal(data.routes.find(r=>r.options?.adminCode==='7202').type,'manual_direct'); // Banggai is not automatically Kab. Luwuk.
assert.equal(data.routes.find(r=>r.options?.adminCode==='9601').type,'manual_direct'); // Timika flight does not cover all Mimika.
console.log('PASS: 514 unique BPS identities, 38 provinces, 8 separate localities, aliases, province ownership, 5 Jakarta applicability guards, source hashes');
