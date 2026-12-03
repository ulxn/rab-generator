import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import '../public/assets/validate-data.js';
for (const year of [2026,2027]) {
  const data = JSON.parse(fs.readFileSync(`data/sbm-${year}.json`,'utf8'));
  assert.equal(RabData.validate(data,year),data);
  assert.equal(data.routes.length,year === 2027 ? 522 : 398);
  assert.equal(Object.keys(data.sbm.daily).length,38);
  assert.equal(Object.keys(data.sbm.hotel).length,38);
  assert.equal(Object.keys(data.sbm.flights).length,35);
  assert.equal(Object.keys(data.sbm.transport).length,34);
  const corruptions = [
    d => {d.year++;}, d => {d.sbm.daily.ACEH = -1;},
    d => {d.sbm.hotel.ACEH.pop();}, d => {d.sbm.flights.AMBON[1] = NaN;},
    d => {delete d.sbm.transport['DKI JAKARTA'];},
    d => {d.routes[0].gateway = 'missing';},
    d => {d.routes[1].id = d.routes[0].id;},
    d => {d.routes[0].id = '__proto__';},
    d => {d.routes[0].aliases = {};},
    d => {d.routes.find(r => r.type === 'air_ground').groundRate = undefined;}
  ];
  for (const corrupt of corruptions) { const copy=structuredClone(data);corrupt(copy);assert.throws(()=>RabData.validate(copy,year)); }
}
const source=JSON.parse(fs.readFileSync('data/source-2027.json','utf8'));
assert.equal(createHash('sha256').update(fs.readFileSync('data/sbm-2027.json')).digest('hex'),source.datasetSha256);
console.log('PASS: both annual datasets, reference digest, missing/negative/nonfinite rates, duplicate/prototype IDs and cross-year responses');
const active=JSON.parse(fs.readFileSync('data/sbm-2027.json','utf8'));
for(const change of [
 d=>{delete d.routes.find(r=>r.id==='timika').options.airportTransfer;},
 d=>{d.routes.find(r=>r.id==='timika').options.airportTransfer=null;},
 d=>{d.routes[0].options.airportTransfer='missing';},
 d=>{d.routes[0].options.viaAvailable=true;},
 d=>{d.routes[0].options.localOnly=true;},
 d=>{d.routes[0].options.adminCode='__proto__';},
 d=>{d.routes[0].options.unexpected='x';},
 d=>{d.routes.find(r=>r.options?.viaAvailable).groundRate=NaN;},
 d=>{d.routes.find(r=>r.options?.viaAvailable).capital='';},
 d=>{d.routes.find(r=>r.type==='air_ground').gateway='AMBON';}
]) {const copy=structuredClone(active);change(copy);assert.throws(()=>RabData.validate(copy,2027));}
console.log('PASS: explicit missing-only transfer state, via prerequisites, applicability scope, invalid options and disconnected segments rejected');
