import fs from 'node:fs';
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node scripts/generate-seed.mjs data/sbm-YEAR.json seed/YEAR.sql');
const d = JSON.parse(fs.readFileSync(input, 'utf8'));
await import('../public/assets/validate-data.js');
RabData.validate(d, d.year);
if (!d.label || d.status !== 'published') throw Error('Dataset harus memiliki label dan status published.');
const q = (v) => v == null ? 'NULL' : Number.isSafeInteger(v) ? String(v) : `'${String(v).replaceAll("'", "''")}'`;
const statements = [
  'PRAGMA foreign_keys = ON;',
  `INSERT INTO sbm_editions(year,regulation_number,label,status,is_active) VALUES(${d.year},${q(d.regulationNumber)},${q(d.label)},'draft',0) ON CONFLICT(year) DO UPDATE SET regulation_number=excluded.regulation_number,label=excluded.label,status='draft',is_active=0,updated_at=CURRENT_TIMESTAMP;`,
  ...['daily_rates','hotel_rates','airport_transport_rates','flight_rates','routes'].map(table => `DELETE FROM ${table} WHERE year=${d.year};`)
];
const add = (table, cols, rows) => { for (let i=0;i<rows.length;i+=80) statements.push(`INSERT OR REPLACE INTO ${table}(${cols.join(',')}) VALUES\n${rows.slice(i,i+80).map(row=>`(${row.map(q).join(',')})`).join(',\n')};`); };
add('daily_rates',['year','province','rate'],Object.entries(d.sbm.daily).map(([k,v])=>[d.year,k,v]));
add('hotel_rates',['year','province','grade_iv_rate','grade_i_iii_rate','eselon_ii_rate','eselon_i_rate'],Object.entries(d.sbm.hotel).map(([k,v])=>[d.year,k,...v]));
add('airport_transport_rates',['year','province','one_way_rate'],Object.entries(d.sbm.transport).map(([k,v])=>[d.year,k,v]));
add('flight_rates',['year','destination','business_round_trip_rate','economy_round_trip_rate'],Object.entries(d.sbm.flights).map(([k,v])=>[d.year,k,v[0],v[1]]));
add('routes',['year','route_id','route_type','label','aliases_json','province','gateway','capital','ground_one_way_rate','route_label','sort_order','options_json'],d.routes.map((r,i)=>[d.year,r.id,r.type,r.label,JSON.stringify(r.aliases||[]),r.province,r.gateway,r.capital,r.groundRate,r.routeLabel,i+1,JSON.stringify(r.options||{})]));
statements.push(`UPDATE sbm_editions SET is_active=0 WHERE is_active=1;`, `UPDATE sbm_editions SET status='published',is_active=1,published_at=COALESCE(published_at,date('now')),updated_at=CURRENT_TIMESTAMP WHERE year=${d.year};`, ''); fs.writeFileSync(output, statements.join('\n')); console.log(`OK: ${d.routes.length} rute -> ${output}`);
