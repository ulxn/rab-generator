import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const data=read('data/sbm-2027.json'), reference=read('data/reference/kmk-296-2026-extract.json');
const norm=s=>s.toUpperCase().replaceAll('SUMATERA','SUMATRA').replace(/[^A-Z0-9]/g,'');
const provinces=new Map(Object.keys(data.sbm.daily).map(p=>[norm(p),p]));
const expected={daily:{},hotel:{},transport:{},flights:{}};
const ground=[]; let province='';
const rate=s=>Number(s.replaceAll('.',''));
for(const {text,page} of reference.rows){
  let m;
  if(page===23&&(m=text.match(/^25\.1\.\d+ (.+?) OH Rp([\d.]+)/))) expected.daily[provinces.get(norm(m[1]))]=rate(m[2]);
  if(page===28&&(m=text.match(/^27\.\d+ (.+?) OH Rp([\d.]+) Rp([\d.]+) Rp([\d.]+) Rp([\d.]+)/))) expected.hotel[provinces.get(norm(m[1]))]=[rate(m[4]),rate(m[5]),rate(m[3]),rate(m[2])];
  if(page===80&&(m=text.match(/^5\.\d+ (.+?) Orang\/Kali Rp([\d.]+)/))) expected.transport[provinces.get(norm(m[1]))]=rate(m[2]);
  if(page===81&&(m=text.match(/^6\.\d+ JAKARTA (.+?) Rp([\d.]+) Rp([\d.]+)/))) expected.flights[m[1]]=[rate(m[2]),rate(m[3])];
  if(page>=69&&page<=78){
    if((m=text.match(/^2\.\d+ ([A-Z. ]+)$/)))province=provinces.get(norm(m[1]));
    if((m=text.match(/^(2\.\d+\.\d+) (.+?) ((?:Kab\.|Kota) .+?) Orang\/Kali Rp([\d.]+)/))) ground.push({ref:m[1],page,province,capital:m[2],label:m[3],rate:rate(m[4])});
  }
  if(page===79&&(m=text.match(/^(3\.\d+) Jakarta (.+?) Orang\/Kali Rp([\d.]+)/))) ground.push({ref:m[1],page,province:'DKI JAKARTA',capital:'Jakarta',label:m[2],rate:rate(m[3])});
}
assert.deepEqual(Object.values(expected).map(t=>Object.keys(t).length),[38,38,34,35]);
assert.deepEqual(data.sbm,expected,'Official province, class and rate must match independently extracted KMK tables');
assert.equal(ground.filter(g=>g.ref.startsWith('2.')).length,361);
assert.equal(ground.filter(g=>g.ref.startsWith('3.')).length,9);
let used=0;const references=new Set();
for(const r of data.routes.filter(r=>r.groundRate!==undefined)){
 const names=[r.label,...r.aliases||[]];
 const matches=ground.filter(g=>norm(g.capital)===norm(r.capital)&&names.some(n=>norm(n)===norm(g.label))&&(g.ref.startsWith('3.')||g.province===r.province));
 assert.equal(matches.length,1,`Exact source pair for ${r.id} ${r.label}`);
 assert.equal(r.groundRate,matches[0].rate,`${r.id} ${matches[0].ref}`);
 assert(!references.has(matches[0].ref),`Duplicate source pair ${r.id}`);references.add(matches[0].ref);used++;
}
assert.equal(used,359); // 350 provincial segments + 9 Jakarta nearby pairs, unchanged nominal coverage.
const unused=ground.filter(g=>!references.has(g.ref));
assert.equal(unused.length,11);
console.log(`PASS: independent KMK comparison: 38 daily + 152 hotel + 34 transfer + 70 flight + ${used} ground = 653 values; 361 provincial pairs, 11 unused`);
