// Optional real-browser regression: requires Playwright + Chromium in the test environment.
// Local server uses the real API handlers and an in-memory migrated/seeded SQLite DB.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import {onRequest as api} from '../functions/api/sbm/[year].js';
const {chromium}=createRequire(import.meta.url)('playwright');
const db=new DatabaseSync(':memory:');
for(const file of fs.readdirSync('migrations').sort())db.exec(fs.readFileSync(`migrations/${file}`,'utf8'));
for(const year of [2026,2027])db.exec(fs.readFileSync(`seed/${year}.sql`,'utf8'));
const binding={prepare(sql){return {bind(...values){const stmt=db.prepare(sql);return {first:async()=>stmt.get(...values),all:async()=>({results:stmt.all(...values)})};}};},batch:async queries=>Promise.all(queries.map(q=>q.all()))};
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 if(url.pathname.startsWith('/api/sbm/')){
  const response=await api({request:new Request(url,{method:req.method}),params:{year:url.pathname.split('/').at(-1)},env:{DB:binding}});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());return;
 }
 const filename=path.resolve('public','.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
 if(!filename.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(filename)){res.writeHead(404);res.end();return;}
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};
 res.setHeader('Content-Type',mime[path.extname(filename)]||'application/octet-stream');res.end(fs.readFileSync(filename));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {}),args:['--no-sandbox']});
 const page=await browser.newPage();let apiCalls=0;const errors=[];
 page.on('request',r=>{if(r.url().includes('/api/'))apiCalls++;});page.on('pageerror',e=>errors.push(e.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.waitForFunction(()=>!document.getElementById('destination-search').disabled);
 const select=async query=>{await page.locator('#destination-search').fill(query);await page.locator('#destination-search').press('ArrowDown');await page.locator('#destination-search').press('Enter');};
 await select('Timika');await page.locator('#days').fill('2');await page.locator('#count-III').fill('1');
 await page.locator('#advanced-settings summary').click();
 assert.equal(await page.locator('#grand').textContent(),'Belum lengkap');assert(await page.locator('#export-excel').isDisabled());
 await page.locator('#hub-rate').fill('123456');assert(!(await page.locator('#export-excel').isDisabled()));
 assert.match(await page.locator('#lines').textContent(),/tarif manual/);
 const downloadPromise=page.waitForEvent('download');await page.locator('#export-excel').click();const download=await downloadPromise;assert.match(download.suggestedFilename(),/Timika.*2027.xlsx/);assert.equal(await download.failure(),null);
 await select('Kab. Bintan');assert.equal(await page.locator('#hub-rate').inputValue(),'');await page.locator('#manual-via').check();
 assert.match(await page.locator('#route').textContent(),/via Tanjung Pinang/);await page.locator('#hub-rate').fill('700000');
 assert.equal(await page.evaluate(()=>state.rows.filter(r=>r.category==='Transportasi').reduce((n,r)=>n+r.total,0)),1770000);
 await page.reload();await page.waitForFunction(()=>!document.getElementById('destination-search').disabled);
 assert(await page.locator('#manual-via').isChecked());assert.equal(await page.locator('#hub-rate').inputValue(),'700000');
 await page.locator('#reset').click();await page.locator('#undo-clear').click();assert(await page.locator('#manual-via').isChecked());
 await select('surakar');assert.equal(await page.locator('#destination-search').inputValue(),'Solo');
 await select('Jakarta Pusat');assert(await page.locator('#export-excel').isDisabled());assert.equal(await page.locator('#grand').textContent(),'Belum dihitung');
 await select('Timika');await page.locator('#advanced-settings summary').click();await page.locator('#hub-rate').fill('222222');
 for(const viewport of [{width:390,height:844},{width:1440,height:1000}]){
  await page.setViewportSize(viewport);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No overflow at ${viewport.width}`);
  assert(await page.locator('#hub-rate').isVisible());
 }
 assert.equal(apiCalls,2,'Only initial load + reload, no requests for input/search');assert.deepEqual(errors,[]);
 console.log('PASS: real Chromium + SQLite API: keyboard search, partial manual tariff, actual XLSX download, opt-in via, reload, Clear/Undo, Jakarta applicability, 390/1440px layout, zero page errors, 2 load requests');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));db.close();}
