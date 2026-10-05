import fs from 'node:fs';
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node scripts/generate-seed.mjs data/sbm-YEAR.json seed/YEAR.sql');
const d = JSON.parse(fs.readFileSync(input, 'utf8'));
const okInt = (n) => Number.isSafeInteger(n) && n >= 0;
if (!Number.isSafeInteger(d.year) || !d.regulationNumber || !d.label || !d.sbm || !Array.isArray(d.routes)) throw new Error('Metadata/dataset tidak lengkap.');
for (const [name, map] of Object.entries(d.sbm)) {
  if (!map || typeof map !== 'object') throw new Error(`${name} harus object.`);
  for (const [key, value] of Object.entries(map)) {
    const values = Array.isArray(value) ? value : [value];
    if (!key || !values.every(okInt)) throw new Error(`Tarif ${name}/${key} tidak valid.`);
  }
}
const ids = new Set();
for (const [province, rates] of Object.entries(d.sbm.hotel)) {
  if (!Array.isArray(rates) || rates.length !== 4) throw new Error(`Tarif hotel ${province} harus berisi Gol IV, Gol I-III, Eselon II, Eselon I.`);
}
for (const r of d.routes) {
  if (!r.id || ids.has(r.id) || !r.type || !r.label || !r.province || !r.routeLabel) throw new Error(`Rute tidak valid/duplikat: ${r.id || r.label}`);
  ids.add(r.id);
}
const q = (v) => v == null ? 'NULL' : Number.isSafeInteger(v) ? String(v) : `'${String(v).replaceAll("'", "''")}'`;
const statements = ['PRAGMA foreign_keys = ON;', `UPDATE sbm_editions SET is_active=0 WHERE is_active=1;`, `INSERT OR REPLACE INTO sbm_editions(year,regulation_number,label,status,is_active,published_at,updated_at) VALUES(${d.year},${q(d.regulationNumber)},${q(d.label)},'published',1,date('now'),CURRENT_TIMESTAMP);`];
const add = (table, cols, rows) => { for (let i=0;i<rows.length;i+=80) statements.push(`INSERT OR REPLACE INTO ${table}(${cols.join(',')}) VALUES\n${rows.slice(i,i+80).map(row=>`(${row.map(q).join(',')})`).join(',\n')};`); };
add('daily_rates',['year','province','rate'],Object.entries(d.sbm.daily).map(([k,v])=>[d.year,k,v]));
add('hotel_rates',['year','province','grade_iv_rate','grade_i_iii_rate','eselon_ii_rate','eselon_i_rate'],Object.entries(d.sbm.hotel).map(([k,v])=>[d.year,k,...v]));
add('airport_transport_rates',['year','province','one_way_rate'],Object.entries(d.sbm.transport).map(([k,v])=>[d.year,k,v]));
add('flight_rates',['year','destination','business_round_trip_rate','economy_round_trip_rate'],Object.entries(d.sbm.flights).map(([k,v])=>[d.year,k,v[0],v[1]]));
add('routes',['year','route_id','route_type','label','aliases_json','province','gateway','capital','ground_one_way_rate','route_label','sort_order'],d.routes.map((r,i)=>[d.year,r.id,r.type,r.label,JSON.stringify(r.aliases||[]),r.province,r.gateway,r.capital,r.groundRate,r.routeLabel,i+1]));
statements.push(''); fs.writeFileSync(output, statements.join('\n')); console.log(`OK: ${d.routes.length} rute -> ${output}`);
