import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

class FakeElement {
  constructor(id = '') {
    this.id = id; this.value = ''; this.checked = false; this.disabled = false;
    this.hidden = false; this.open = false; this.textContent = ''; this.dataset = {};
    this.attributes = {}; this.listeners = {}; this.options = [];
  }
  set innerHTML(value) {
    this._innerHTML = value;
    this.options = [...value.matchAll(/<button[^>]+id="([^"]+)"[^>]+data-route-id="([^"]+)"[^>]*>/g)].map(match => {
      const element = new FakeElement(match[1]);
      element.dataset.routeId = match[2]; element.scrollIntoView = () => {};
      return element;
    });
  }
  get innerHTML() { return this._innerHTML || ''; }
  addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
  async dispatch(type, extra = {}) {
    const event = { target: this, key: '', prevented: false, preventDefault() { this.prevented = true; }, ...extra };
    for (const handler of this.listeners[type] || []) await handler(event);
    return event;
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  querySelectorAll(selector) {
    if (selector === '[data-route-id]') return this.options;
    if (selector === 'li') return [...this.innerHTML.matchAll(/<li>(.*?)<\/li>/g)].map(match => ({ textContent: match[1] }));
    return [];
  }
  querySelector(selector) { return this.children?.[selector] || null; }
  select() {} blur() {} focus() { this.focused = true; } append() {} remove() {} click() { this.clicked = true; }
  showModal() { this.open = true; } close() { this.open = false; }
  closest() { return this; }
}
const ids = [
  'manual-via','manual-via-wrap','manual-via-label','hub-rate-unit','budget-year','retry-edition','destination-search','destination-list','days','nights','eighty','hub-rate','hub-rate-wrap',
  'room-total-III','room-total-IV','room-shared-III','room-solo-III','room-shared-IV','room-solo-IV','room-warning-III','room-warning-IV',
  'warning','count-pill','route','summary','lines','grand','conclusion',
  'conclusion-text','reset','undo-clear','export-excel','print-rab','copy-rab','print-sheet','edition-label','toast',
  'component-list','passenger-picker','advanced-settings','count-III','count-IV','count-II','count-I',
  'add-II','add-I','group-II','group-I','add-room-IV','room-group-IV','passenger-warning','day-warning','hub-rate-label',
  'transport-settings','frequency-jakarta','frequency-destination','frequency-ground',
  'frequency-jakarta-wrap','frequency-destination-wrap','frequency-ground-wrap','frequency-destination-label','frequency-ground-label',
  'room-settings','room-group-III','eighty-wrap','component-dialog','component-dialog-title','component-dialog-body','component-dialog-definition','component-dialog-source','component-dialog-close','frequency-trigger','frequency-tip','dialog-references','dialog-source-link'
];
const nodes = Object.fromEntries(ids.map(id => [id, new FakeElement(id)]));
nodes['component-dialog'].children = {'.dialog-references': nodes['dialog-references'], a: nodes['dialog-source-link']};
nodes['frequency-tip'].textContent = 'Tarif dihitung per orang dan per perjalanan.';
nodes.grand.textContent = 'Rp0';
for (const id of ['export-excel','print-rab','copy-rab']) nodes[id].disabled = true;
nodes['destination-list'].hidden = true;
nodes['undo-clear'].hidden = true;
nodes.reset.hidden = true;
for (const id of ['group-II','group-I','room-group-IV','advanced-settings','room-settings','room-group-III','add-room-IV','eighty-wrap','passenger-warning','day-warning','room-warning-III','room-warning-IV']) nodes[id].hidden = true;
for (const grade of ['III','IV']) nodes['room-shared-' + grade].value = '';
for (const grade of ['III','IV']) nodes['room-shared-' + grade].dataset.roomCategory = grade;
for (const grade of ['III','IV','II','I']) nodes['count-' + grade].dataset.group = grade;
let lastAnchor; let exportedBlob; let printCount = 0; let clipboardPayload;
const result = new FakeElement('result');
const document = {
  getElementById(id) { return nodes[id]; },
  querySelector(selector) { return selector === '.result' ? result : selector === '#transport-settings .info-trigger' ? nodes['frequency-trigger'] : null; },
  querySelectorAll(selector) {
    if (selector === '[data-group]') return ['III','IV','II','I'].map(grade => nodes['count-' + grade]);
    if (selector === '[data-room-category]') return ['III','IV'].map(grade => nodes['room-shared-' + grade]);
    return [];
  },
  addEventListener() {},
  createElement(tag) { const element = new FakeElement(tag); if (tag === 'a') lastAnchor = element; return element; },
  execCommand() { return true; }, body: { append() {} }
};
const data = JSON.parse(fs.readFileSync('data/sbm-2027.json','utf8'));
const fetched = [];
const fetch = async url => {
  fetched.push(url);
  if (url === '/api/years') return {ok:false,status:503};
  return { ok: true, json: async () => ({year:data.year, regulationNumber:data.regulationNumber, sbm:data.sbm, routes:data.routes}) };
};
const storage = new Map();
const localStorage = {getItem:key => storage.get(key) ?? null, setItem:(key,value) => storage.set(key,value), removeItem:key => storage.delete(key)};
class ClipboardItem { constructor(payload) { this.payload = payload; } }
const context = vm.createContext({ document, fetch, console, localStorage,
  window:{print:() => {printCount++;}, addEventListener(){}},
  navigator:{clipboard:{async write(items) { clipboardPayload = items[0].payload; }}}, ClipboardItem,
  URL:{createObjectURL:blob => { exportedBlob = blob; return 'blob:test'; },revokeObjectURL(){}}, Blob, TextEncoder, setTimeout, clearTimeout, Intl, AbortSignal
});
new vm.Script(fs.readFileSync('public/assets/excel.js','utf8')).runInContext(context);
new vm.Script(fs.readFileSync('public/assets/component-info.js','utf8')).runInContext(context);
new vm.Script(fs.readFileSync('public/assets/validate-data.js','utf8')).runInContext(context);
new vm.Script(fs.readFileSync('public/assets/app.js','utf8')).runInContext(context);
await new Promise(resolve => setTimeout(resolve,20));
assert.equal(nodes.grand.textContent,'Rp0');
assert.equal(nodes['export-excel'].disabled,true);
assert.equal(nodes['destination-search'].value,'');
assert.equal(nodes.days.value,'');
assert.equal(result.attributes['aria-busy'],'false');
assert.equal(nodes['edition-label'].textContent,'SBM TA 2027 · PMK 54 Tahun 2026 / KMK 296 Tahun 2026');
assert.deepEqual(fetched,['/api/sbm/2027']);
assert.match(nodes['destination-list'].innerHTML,/destination-option/);
assert.equal(nodes['group-II'].hidden,true);
assert.equal(nodes['group-I'].hidden,true);
assert.equal(nodes['room-group-IV'].hidden,true);
assert.equal(nodes.reset.hidden,true);
assert.equal(nodes['advanced-settings'].hidden,true);
assert.equal(nodes['room-shared-III'].value,'');

await nodes['destination-search'].dispatch('focus');
await nodes['destination-search'].dispatch('keydown',{key:'ArrowDown'});
assert.match(nodes['destination-search'].attributes['aria-activedescendant'],/^destination-/);
await nodes['destination-search'].dispatch('keydown',{key:'Escape'});
assert.equal(nodes['destination-search'].attributes['aria-expanded'],'false');
const route = data.routes.find(item => item.type === 'air_ground' && /Magelang/i.test(item.label));
vm.runInContext(`selectDestination(${JSON.stringify(route.id)})`,context);
assert.match(nodes.route.innerHTML,/\(via <|\(via Semarang/);
assert.match(nodes.route.innerHTML,/<br class="mobile-break">/);
assert.equal(nodes.reset.hidden,false);
assert.equal(nodes['advanced-settings'].hidden,true);
assert.match(nodes['component-list'].innerHTML,/Transportasi darat/);
assert.match(nodes['component-list'].innerHTML,/data-component-info="ground"/);
assert.doesNotMatch(nodes['component-list'].innerHTML,/Transportasi bandara Magelang/);
const groundTrigger = {dataset:{componentInfo:'ground'},closest:selector => selector === 'li' ? {querySelector:() => ({textContent:'Transportasi darat Magelang PP (via Semarang)'})} : null};
await nodes['component-list'].dispatch('click',{target:{closest:() => groundTrigger}});
assert.equal(nodes['component-dialog'].open,true);
assert.match(nodes['component-dialog-definition'].textContent,/poin 2 - halaman 119/);
assert.match(nodes['component-dialog-source'].textContent,/Lampiran II 2 - halaman 69–78/);
assert.match(nodes['component-dialog-body'].textContent,/ibu kota provinsi/);
await nodes['component-dialog-close'].dispatch('click');
assert.equal(nodes['component-dialog'].open,false);
await nodes['frequency-trigger'].dispatch('click');
assert.equal(nodes['component-dialog'].open,true);
assert.equal(nodes['component-dialog-title'].textContent,'Frekuensi transportasi');
assert.equal(nodes['component-dialog-body'].textContent,nodes['frequency-tip'].textContent);
assert.equal(nodes['dialog-references'].hidden,true);
assert.equal(nodes['dialog-source-link'].hidden,true);
await nodes['component-dialog-close'].dispatch('click');
await nodes['component-list'].dispatch('click',{target:{closest:() => groundTrigger}});
assert.equal(nodes['dialog-references'].hidden,false);
assert.equal(nodes['dialog-source-link'].hidden,false);
await nodes['component-dialog-close'].dispatch('click');
vm.runInContext('RabComponentInfo.render([{text:"<img src=x onerror=alert(1)>",key:"ground"}])',context);
assert.doesNotMatch(nodes['component-list'].innerHTML,/<img/);
assert.match(nodes['component-list'].innerHTML,/&lt;img/);
vm.runInContext('renderComponents()',context);
nodes.days.value = '3'; await nodes.days.dispatch('input');
assert.equal(nodes.nights.value,'2');
assert.equal(nodes['advanced-settings'].hidden,true);
nodes['room-shared-III'].value = '2'; await nodes['room-shared-III'].dispatch('input');
assert.equal(nodes['room-shared-III'].value,'');
assert.equal(nodes['room-warning-III'].textContent,'Tentukan jumlah peserta terlebih dahulu.');
nodes['count-III'].value = '1'; await nodes['count-III'].dispatch('input');
assert.equal(nodes['advanced-settings'].hidden,false);
assert.equal(nodes['room-settings'].hidden,true);
assert.equal(nodes['eighty-wrap'].hidden,false);
assert.equal(nodes['transport-settings'].hidden,false);
nodes['room-shared-III'].value = '1'; await nodes['room-shared-III'].dispatch('input');
assert.equal(nodes['room-warning-III'].textContent,'Sekamar berdua butuh minimal 2 peserta.');
nodes['count-III'].value = '4'; await nodes['count-III'].dispatch('input');
assert.equal(nodes['room-settings'].hidden,false);
assert.equal(nodes['room-group-III'].hidden,false);
assert.equal(nodes['add-room-IV'].hidden,true);
nodes['room-shared-III'].value = '3'; await nodes['room-shared-III'].dispatch('input');
assert.equal(nodes['room-shared-III'].value,'3');
assert.equal(nodes['room-solo-III'].textContent,'4');
await nodes['room-shared-III'].dispatch('blur');
assert.equal(nodes['room-shared-III'].value,'');
assert.equal(nodes['room-warning-III'].textContent,'Jumlah sekamar berdua harus genap.');
await nodes['add-II'].dispatch('click');
assert.equal(nodes['group-II'].hidden,false);
assert.equal(nodes['add-II'].textContent,'− peserta Eselon II');
await nodes['add-II'].dispatch('click');
assert.equal(nodes['group-II'].hidden,true);
assert.equal(nodes['add-II'].textContent,'+ peserta Eselon II');
assert.equal(nodes['add-II'].attributes['aria-expanded'],'false');
await nodes['add-II'].dispatch('click');
nodes['count-II'].value = '1'; await nodes['count-II'].dispatch('input');
await nodes['add-II'].dispatch('click');
assert.equal(nodes['count-II'].value,'');
assert.equal(nodes['count-pill'].textContent,'4 peserta');
await nodes['add-II'].dispatch('click');
nodes['count-II'].value = '1'; await nodes['count-II'].dispatch('input');
assert.equal(nodes['room-solo-III'].textContent,'4');
assert.match(nodes.grand.textContent,/^Rp[\d.]+$/);
assert.match(nodes.lines.innerHTML,/Hotel Eselon II/);
assert.match(nodes.lines.innerHTML,/2 kali/);
assert.match(nodes.lines.innerHTML,/\/ satuan/);
const beforeFrequency = Number(nodes.grand.textContent.replace(/[^0-9]/g,''));
assert.equal(nodes['frequency-destination-wrap'].hidden,true);
assert.equal(nodes['frequency-ground-wrap'].hidden,false);
nodes['frequency-jakarta'].value='1'; await nodes['frequency-jakarta'].dispatch('change');
nodes['frequency-ground'].value='1'; await nodes['frequency-ground'].dispatch('change');
assert.equal(Number(nodes.grand.textContent.replace(/[^0-9]/g,'')),beforeFrequency - 5 * (data.sbm.transport['DKI JAKARTA'] + route.groundRate));
assert.match(nodes.lines.innerHTML,/Transportasi bandara Jakarta 1x/);
assert.match(nodes['conclusion-text'].innerHTML,/Transportasi darat Magelang via Semarang 1x/);
nodes['frequency-ground'].value='3'; await nodes['frequency-ground'].dispatch('change');
assert.equal(nodes['frequency-ground'].value,'1');
const normal = nodes.grand.textContent;
nodes['room-shared-III'].value = '2'; await nodes['room-shared-III'].dispatch('input');
assert.equal(nodes['room-solo-III'].textContent,'2');
assert.notEqual(nodes.grand.textContent,normal);
const shared = nodes.grand.textContent;
nodes.eighty.checked = true; await nodes.eighty.dispatch('change');
assert.notEqual(nodes.grand.textContent,shared);
assert.match(nodes.lines.innerHTML,/Uang harian - 80%/);
assert.match(nodes.lines.innerHTML,/× 80%/);
assert.match(nodes['conclusion-text'].innerHTML,/Eselon II 1 orang/);
assert.match(nodes['conclusion-text'].innerHTML,/Gol. I\/II\/III: 2 orang sekamar berdua, 2 orang sekamar sendiri/);
assert.doesNotMatch(nodes['conclusion-text'].innerHTML,/Kamar:/);
await nodes['export-excel'].dispatch('click');
assert.equal(lastAnchor.clicked,true);
assert.match(lastAnchor.download,/\.xlsx$/);
assert.equal(exportedBlob.type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
const exportBytes = new Uint8Array(await exportedBlob.arrayBuffer());
const exportView = new DataView(exportBytes.buffer);
const files = {};
let zipOffset = 0;
while (exportView.getUint32(zipOffset,true) === 0x04034b50) {
  const size = exportView.getUint32(zipOffset + 18,true);
  const nameSize = exportView.getUint16(zipOffset + 26,true);
  const extraSize = exportView.getUint16(zipOffset + 28,true);
  const name = new TextDecoder().decode(exportBytes.slice(zipOffset + 30, zipOffset + 30 + nameSize));
  const start = zipOffset + 30 + nameSize + extraSize;
  files[name] = new TextDecoder().decode(exportBytes.slice(start,start + size));
  zipOffset = start + size;
}
assert.equal(Object.keys(files).length,6);
assert.equal(exportView.getUint32(zipOffset,true),0x02014b50);
const sheetXml = files['xl/worksheets/sheet1.xml'];
assert.match(sheetXml,/<mergeCell ref="A1:D1"/);
assert.match(sheetXml,/<f>B2\*D2<\/f>/);
assert.match(sheetXml,/<f>SUM\(E2:E\d+\)<\/f>/);
const expectedTotal = Number(nodes.grand.textContent.replace(/[^0-9]/g,''));
assert.match(sheetXml,new RegExp(`<c r="E1"[^>]*><f>[^<]+</f><v>${expectedTotal}</v>`));
assert.match(sheetXml,/Uang Penginapan Gol. I\/II\/III \[2 ORG x 2 HR x 1 FREK\]/);
assert.match(sheetXml,/Uang Harian \[5 ORG x 3 HR x 1 FREK\]/);
assert.match(sheetXml,/>OHF</);
assert.doesNotMatch(sheetXml,/>KM</);
vm.runInContext('preparePrint()',context);
assert.match(nodes['print-sheet'].innerHTML,/Uang Harian \[5 ORG x 3 HR x 1 FREK\]/);
vm.runInContext('preparePrint()',context);
assert.match(nodes['print-sheet'].innerHTML,/sekamar berdua/);
vm.runInContext('preparePrint()',context);
assert.match(nodes['print-sheet'].innerHTML,/Rp 810.000/);
await nodes['copy-rab'].dispatch('click');
assert.match(await clipboardPayload['text/html'].text(),/<table[^>]+border="1"/);
assert.match(await clipboardPayload['text/html'].text(),/background:#ffff00/);
assert.match(await clipboardPayload['text/html'].text(),/2 ORG x 2 HR x 1 FREK/);
assert.match(await clipboardPayload['text/html'].text(),/<td x:num style="[^"]*mso-number-format:0">\d+<\/td>/);
assert.match(await clipboardPayload['text/plain'].text(),/\tOHF\t/);
await nodes['print-rab'].dispatch('click');
assert.equal(printCount,1);
const normalized = vm.runInContext('RabExcel.prepare(state.rows)',context);
assert.equal(normalized.reduce((sum,row) => sum + row.total,0),expectedTotal);
assert.equal(normalized.filter(row => row.description.includes('Uang Penginapan')).length,3);
const tenPersonHotel = vm.runInContext("RabExcel.prepare([{title:'Hotel Gol. I/II/III',hotel:{participants:10,shared:6,nights:2},rate:735000,n:14}])",context);
assert.deepEqual(Array.from(tenPersonHotel, row => [row.n,row.rate,row.total]),[[8,735000,5880000],[6,735000,4410000]]);
assert.match(tenPersonHotel[1].description,/6 ORG x 2 HR x 1 FREK/);
const oldCounts = vm.runInContext('JSON.stringify(state.counts)',context);
const oldShared = vm.runInContext('JSON.stringify(state.shared)',context);
vm.runInContext('state.counts={III:10,IV:0,II:0,I:0}; state.shared={III:6,IV:0}; recalc()',context);
assert.equal(vm.runInContext("state.rows.find(row => row.category === 'Penginapan').n",context),14);
assert.match(nodes.lines.innerHTML,/7 kamar × 2 malam/);
vm.runInContext(`state.counts=${oldCounts}; state.shared=${oldShared}; recalc()`,context);

assert.match(files['xl/styles.xml'],/FFFFFF00/);
assert.throws(() => vm.runInContext("RabExcel.create('Test', [])",context),/belum lengkap/);

await nodes.reset.dispatch('click');
assert.equal(nodes['export-excel'].disabled,true); assert.equal(nodes.grand.textContent,'Rp0');
assert.equal(nodes.days.value,''); assert.equal(nodes['count-III'].value,'');
assert.equal(nodes['destination-search'].value,''); assert.equal(nodes.eighty.checked,false);
assert.equal(nodes['frequency-jakarta'].value,'2');
assert.equal(nodes['print-sheet'].innerHTML,'');
assert.equal(nodes['print-rab'].disabled,true);
assert.equal(storage.has('rabtor-draft-v1-2027'),false);
assert.equal(nodes.reset.hidden,true);
assert.equal(nodes['group-II'].hidden,true); assert.equal(nodes['room-group-IV'].hidden,true);
assert.equal(nodes['undo-clear'].hidden,false);
await nodes['undo-clear'].dispatch('click');
assert.equal(nodes['undo-clear'].hidden,true);
assert.equal(nodes.reset.hidden,false);
assert.equal(nodes.days.value,'3'); assert.equal(nodes['count-III'].value,'4');
assert.equal(nodes['group-II'].hidden,false);
assert.equal(nodes.eighty.checked,true);
assert.equal(nodes['frequency-jakarta'].value,'1');
assert.equal(nodes['frequency-ground'].value,'1');
assert.match(nodes.grand.textContent,/^Rp[\d.]+$/);

nodes.days.value = '30'; await nodes.days.dispatch('input');
assert.equal(nodes.nights.value,'29');
assert.equal((await nodes.days.dispatch('keydown',{key:'ArrowUp'})).prevented,false);
nodes.days.value = '31'; await nodes.days.dispatch('input');
assert.equal(nodes.days.value,'30'); assert.equal(nodes['day-warning'].textContent,'Perjadin maksimal 30 hari.');
assert.equal(nodes.warning.textContent.includes('maksimal'),false);
assert.equal(nodes['export-excel'].disabled,false);
assert.equal((await nodes.days.dispatch('beforeinput',{data:'e'})).prevented,true);
nodes.days.value = '1e2'; await nodes.days.dispatch('input');
assert.equal(nodes.days.value,'30');

await nodes['add-I'].dispatch('click');
nodes['count-IV'].value = '2'; await nodes['count-IV'].dispatch('input');
assert.equal(nodes['add-room-IV'].hidden,false);
await nodes['add-room-IV'].dispatch('click');
assert.equal(nodes['group-I'].hidden,false); assert.equal(nodes['room-group-IV'].hidden,false);
await nodes['add-room-IV'].dispatch('click');
assert.equal(nodes['room-group-IV'].hidden,true);
await nodes['add-room-IV'].dispatch('click');
nodes['count-III'].value = '50'; await nodes['count-III'].dispatch('input');
nodes['count-IV'].value = '20'; await nodes['count-IV'].dispatch('input');
nodes['count-II'].value = '20'; await nodes['count-II'].dispatch('input');
nodes['count-I'].value = '10'; await nodes['count-I'].dispatch('input');
assert.equal(nodes['count-pill'].textContent,'100 peserta');
nodes['room-shared-III'].value = '1'; await nodes['room-shared-III'].dispatch('input');
assert.equal(nodes['room-shared-III'].value,'1');
assert.equal(nodes['room-solo-III'].textContent,'48');
nodes['room-shared-III'].value = '10'; await nodes['room-shared-III'].dispatch('input');
assert.equal(nodes['room-shared-III'].value,'10');
assert.equal(nodes['room-solo-III'].textContent,'40');
assert.equal(nodes['room-warning-III'].hidden,true);
await nodes['add-I'].dispatch('click');
assert.equal(nodes['group-I'].hidden,true);
assert.equal(nodes['add-I'].textContent,'+ peserta Eselon I');
assert.equal(nodes['count-I'].value,'');
assert.equal(nodes['count-pill'].textContent,'90 peserta');
await nodes['add-I'].dispatch('click');
nodes['count-I'].value = '10'; await nodes['count-I'].dispatch('input');
assert.equal(nodes['passenger-warning'].hidden,true);
nodes['count-I'].value = '11'; await nodes['count-I'].dispatch('input');
assert.equal(nodes['count-I'].value,'10');
assert.equal(nodes['passenger-warning'].textContent,'Peserta maksimal 100 orang.');
assert.equal(nodes.warning.textContent.includes('maksimal'),false);
assert.equal(nodes['count-I'].max,'10');
assert.equal(nodes['export-excel'].disabled,false);
nodes['count-IV'].value = '19'; await nodes['count-IV'].dispatch('input');
assert.equal(nodes['passenger-warning'].hidden,true);
nodes['count-I'].value = '11'; await nodes['count-I'].dispatch('input');
assert.equal(nodes['count-pill'].textContent,'100 peserta');
assert.equal((await nodes['count-I'].dispatch('beforeinput',{data:'e'})).prevented,true);
nodes['count-I'].value = '1e2'; await nodes['count-I'].dispatch('input');
assert.equal(nodes['count-I'].value,'11');
nodes['room-shared-IV'].value = '18'; await nodes['room-shared-IV'].dispatch('input');
assert.equal(nodes['room-solo-IV'].textContent,'1');
nodes['room-shared-IV'].value = '20'; await nodes['room-shared-IV'].dispatch('input');
assert.equal(nodes['room-shared-IV'].value,'18');
assert.match(nodes['conclusion-text'].innerHTML,/Gol. IV: 18 orang sekamar berdua/);
await nodes['add-room-IV'].dispatch('click');
assert.equal(nodes['room-group-IV'].hidden,true);
assert.equal(nodes['add-room-IV'].textContent,'+ Gol. IV');
assert.equal(nodes['room-shared-IV'].value,'');
assert.doesNotMatch(nodes['conclusion-text'].innerHTML,/Gol\. IV: 18 orang sekamar berdua/);
await nodes['add-room-IV'].dispatch('click');
nodes['room-shared-IV'].value = '18'; await nodes['room-shared-IV'].dispatch('input');

const manual = data.routes.find(item => item.type === 'manual_direct');
vm.runInContext(`selectDestination(${JSON.stringify(manual.id)})`,context);
assert.equal(nodes.grand.textContent,'Belum lengkap');
assert.equal(nodes['transport-settings'].hidden,true);
assert.equal(nodes['hub-rate-wrap'].hidden,false);
assert.match(nodes['component-list'].innerHTML,/data-component-info="manual"/);
assert.equal(nodes['print-rab'].disabled,true);
assert.equal(nodes['print-sheet'].innerHTML,'');
assert.match(nodes['hub-rate-label'].textContent,/tidak tersedia di SBM, silakan hubungi Pengelola Keuangan di Unit Kerja Anda/);
for (const route of data.routes.filter(item => ['manual_direct','manual_ground'].includes(item.type) && !item.options?.localOnly)) {
  vm.runInContext(`selectDestination(${JSON.stringify(route.id)})`,context);
  assert.doesNotMatch(nodes.route.innerHTML,/via /);
  assert.match(nodes.summary.textContent,/perjalanan langsung dari Jakarta/);
  assert.equal(nodes['frequency-ground-wrap'].hidden,true);
  assert.equal(vm.runInContext("state.rows.filter(row => row.category === 'Transportasi').length",context),1);
  assert.equal(nodes.grand.textContent,'Belum lengkap');
  assert.equal(nodes['export-excel'].disabled,true);
  assert.equal(nodes['print-rab'].disabled,true);
}
const garut=data.routes.find(item => /Garut/i.test(item.label));
vm.runInContext(`selectDestination(${JSON.stringify(garut.id)})`,context);
assert.equal(nodes['hub-rate-label'].textContent,'Biaya transport Jakarta ke Garut tidak tersedia di SBM, silakan hubungi Pengelola Keuangan di Unit Kerja Anda');
assert.match(nodes.lines.innerHTML,/Transport Jakarta–Garut PP/);
assert.doesNotMatch(nodes.lines.innerHTML,/Bandung/);
assert.match(vm.runInContext('routeMeta(selectedRoute())',context),/^perjalanan langsung dari Jakarta$/);
assert.match(nodes.lines.innerHTML,/Tarif belum tersedia di SBM, periksa Pengaturan lanjutan/);
nodes['hub-rate'].value='150000'; await nodes['hub-rate'].dispatch('input');
assert.equal(nodes['export-excel'].disabled,false);
assert.equal(nodes['print-rab'].disabled,false);
assert.equal(vm.runInContext("state.rows.filter(row => row.category === 'Transportasi').length",context),1);
assert.equal(vm.runInContext("state.rows.find(row => row.category === 'Transportasi').total",context),30000000);
assert.doesNotMatch(nodes['print-sheet'].innerHTML,/Bandung/);
assert.match(nodes.lines.innerHTML,/100 orang × 2 perjalanan \(PP\)/);
vm.runInContext('preparePrint()',context);
assert.match(nodes['print-sheet'].innerHTML,/100 ORG x 2 FREK \(PP\)/);
assert.equal(vm.runInContext("RabExcel.prepare(state.rows).find(row => row.unit === 'OF').n",context),200);
const savedCounts = vm.runInContext('JSON.stringify(state.counts)',context);
vm.runInContext("state.counts={III:1,IV:0,II:0,I:0}; state.shared={III:0,IV:0}; recalc()",context);
assert.match(nodes.lines.innerHTML,/1 orang × 2 perjalanan \(PP\)/);
assert.equal(vm.runInContext("state.rows.find(row => row.category === 'Transportasi').total",context),300000);
vm.runInContext(`state.counts=${savedCounts}; state.shared={III:2,IV:18}; recalc()`,context);

const garutDraft = storage.get('rabtor-draft-v1-2027');
assert.equal(JSON.parse(garutDraft).rate,'150000');

await nodes.reset.dispatch('click');
assert.equal(nodes['group-I'].hidden,true);
assert.equal(nodes['room-group-IV'].hidden,true);
await nodes['undo-clear'].dispatch('click');
assert.equal(nodes['group-I'].hidden,false);
assert.equal(nodes['room-group-IV'].hidden,false);
assert.equal(nodes['room-shared-IV'].value,'18');
assert.equal(nodes['hub-rate'].value,'150000');
assert.equal(JSON.parse(storage.get('rabtor-draft-v1-2027')).rate,'150000');
const direct = data.routes.find(item => item.type === 'direct_air');
vm.runInContext(`selectDestination(${JSON.stringify(direct.id)})`,context);
assert.match(nodes['component-list'].innerHTML,/data-component-info="flight"/);
assert.equal(nodes['frequency-destination-wrap'].hidden,false);
assert.equal(nodes['frequency-ground-wrap'].hidden,true);
const directTotal=Number(nodes.grand.textContent.replace(/[^0-9]/g,''));
nodes['frequency-destination'].value='1'; await nodes['frequency-destination'].dispatch('change');
assert.equal(Number(nodes.grand.textContent.replace(/[^0-9]/g,'')),directTotal - 100 * data.sbm.transport[direct.province]);
nodes.days.value='1'; await nodes.days.dispatch('input');
assert.doesNotMatch(nodes['print-sheet'].innerHTML,/Uang Penginapan/);
assert.equal(vm.runInContext('RabExcel.prepare(state.rows).reduce((sum,row)=>sum+row.total,0)',context),Number(nodes.grand.textContent.replace(/[^0-9]/g,'')));
const nearby = data.routes.find(item => item.type === 'direct_ground');
vm.runInContext(`selectDestination(${JSON.stringify(nearby.id)})`,context);
assert.match(nodes['component-list'].innerHTML,/data-component-info="nearby"/);
assert.equal(nodes['transport-settings'].hidden,false);
async function reloadDraft(storageApi) {
  const fresh = Object.fromEntries(ids.map(id => [id,new FakeElement(id)]));
  for (const id of ['group-II','group-I','room-group-IV','advanced-settings','room-settings','room-group-III','add-room-IV','eighty-wrap']) fresh[id].hidden=true;
  for (const grade of ['III','IV']) {fresh[`room-shared-${grade}`].value='';fresh[`room-shared-${grade}`].dataset.roomCategory=grade;}
  for (const grade of ['III','IV','II','I']) fresh[`count-${grade}`].dataset.group=grade;
  const doc = {...document, getElementById:id => fresh[id], querySelector:() => new FakeElement(),
    querySelectorAll:selector => selector === '[data-group]' ? ['III','IV','II','I'].map(g=>fresh[`count-${g}`]) : selector === '[data-room-category]' ? ['III','IV'].map(g=>fresh[`room-shared-${g}`]) : []};
  const ctx=vm.createContext({document:doc,fetch,console,localStorage:storageApi,window:{addEventListener(){},print(){}},Blob,TextEncoder,setTimeout,clearTimeout,Intl,AbortSignal});
  for (const script of ['excel','component-info','validate-data','app']) new vm.Script(fs.readFileSync(`public/assets/${script}.js`,'utf8')).runInContext(ctx);
  await new Promise(resolve=>setTimeout(resolve,20));
  return {fresh,ctx};
}
storage.set('rabtor-draft-v1-2027',garutDraft);
let reloaded=await reloadDraft(localStorage);
assert.equal(reloaded.fresh['destination-search'].value,garut.label);
assert.equal(reloaded.fresh['hub-rate'].value,'150000');
assert.equal(reloaded.fresh['count-III'].value,'50');
assert.equal(reloaded.fresh['room-shared-IV'].value,'18');
assert.equal(reloaded.fresh['frequency-jakarta'].value,'1');
assert.equal(reloaded.fresh['export-excel'].disabled,false);
vm.runInContext('clearForm()',reloaded.ctx);
assert.equal(storage.has('rabtor-draft-v1-2027'),false);
reloaded=await reloadDraft(localStorage);
assert.equal(reloaded.fresh['destination-search'].value,'');
assert.equal(reloaded.fresh['hub-rate'].value,'');
assert.equal(reloaded.fresh.grand.textContent,'Rp0');
for (const raw of ['{broken',JSON.stringify({...JSON.parse(garutDraft),counts:{III:999,IV:0,II:0,I:0}})]) {
  storage.set('rabtor-draft-v1-2027',raw);
  reloaded=await reloadDraft(localStorage);
  assert.equal(reloaded.fresh.grand.textContent,'Rp0');
  assert.equal(reloaded.fresh['export-excel'].disabled,true);
}
reloaded=await reloadDraft({getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}});
assert.match(reloaded.fresh['destination-list'].innerHTML,/destination-option/);
console.log('PASS: manual direct fares, draft reload/Clear/Undo, invalid storage, route totals, export, print, and form validation');

const data2026=JSON.parse(fs.readFileSync('data/sbm-2026.json','utf8'));
context.fetch=async url=>({ok:true,json:async()=>url.endsWith('2026')?data2026:data});
await vm.runInContext('loadEdition(2026)',context);
assert.equal(nodes['days'].value,'');
assert.equal(nodes['export-excel'].disabled,true);
vm.runInContext(`selectDestination(${JSON.stringify(direct.id)})`,context);
nodes.days.value='2';await nodes.days.dispatch('input');
nodes['count-III'].value='1';await nodes['count-III'].dispatch('input');
assert.equal(nodes['export-excel'].disabled,false);
assert.match(vm.runInContext('exportHeading()',context),/SBM TA 2026/);
await vm.runInContext('loadEdition(2027)',context);
assert.notEqual(nodes.days.value,'2');
await vm.runInContext('loadEdition(2026)',context);
assert.equal(nodes.days.value,'2');
assert.equal(nodes['count-III'].value,'1');
vm.runInContext('editionCache.clear()',context);
context.fetch=async()=>({ok:false,status:503});
await vm.runInContext('loadEdition(2027)',context);
assert.equal(nodes['export-excel'].disabled,true);
assert.equal(nodes['destination-search'].disabled,true);
assert.match(nodes.warning.textContent,/2027/);
assert.equal(vm.runInContext('currentYear',context),2027);
context.fetch=async()=>({ok:true,json:async()=>data2026});
await vm.runInContext('loadEdition(2027)',context);
assert.equal(nodes['export-excel'].disabled,true);
assert.match(nodes['edition-label'].textContent,/Tarif belum dimuat/);
let resolve2026;
context.fetch=async url=>url.endsWith('2026')?new Promise(resolve=>{resolve2026=resolve;}):({ok:true,json:async()=>data});
const oldLoad=vm.runInContext('loadEdition(2026)',context);
await vm.runInContext('loadEdition(2027)',context);
resolve2026({ok:true,json:async()=>data2026});await oldLoad;
assert.equal(vm.runInContext('currentYear',context),2027);
assert.match(nodes['edition-label'].textContent,/KMK 296/);
const malicious=vm.runInContext(`RabExcel.printTable('<img src=x onerror=alert(1)>', [{title:'<script>alert(1)</script>',category:'Transportasi',units:'1 orang',n:1,rate:100,total:100}])`,context);
assert(!malicious.includes('<script>')&&!malicious.includes('<img'));
assert(malicious.includes('&lt;img'));
console.log('PASS: per-year drafts, export edition, failed/mismatched responses, no fallback, stale-request race and escaped export HTML');

// P1/P2 acceptance tests exercise the actual UI handlers and export serializers.
let requests=0;context.fetch=async()=>{requests++;return {ok:true,json:async()=>data};};
vm.runInContext('editionCache.clear()',context);await vm.runInContext('loadEdition(2027)',context);
vm.runInContext("restore(emptySnapshot()); $('days').value='2'; syncNights(); state.counts={III:1,IV:0,II:0,I:0}; state.touched=true",context);
const choose=id=>vm.runInContext(`selectDestination(${JSON.stringify(id)})`,context);
const rows=()=>JSON.parse(vm.runInContext('JSON.stringify(state.rows)',context));
const transport=()=>rows().filter(r=>r.category==='Transportasi');
const dumai=data.routes.find(r=>r.label==='Kota Dumai');assert(dumai);
choose(dumai.id);
assert.equal(transport().reduce((n,r)=>n+r.total,0),4316000);
for(const text of [nodes.route.innerHTML,nodes['conclusion-text'].innerHTML,vm.runInContext('exportHeading()',context)])assert.match(text,/via Pekanbaru/);
assert.equal(transport().filter(r=>/Tiket/.test(r.title))[0].total,3016000);
assert.equal(transport().length,3);
choose('timika');
assert.equal(transport().find(r=>r.title.startsWith('Tiket')).total,7902000);
assert.equal(transport().find(r=>/bandara Jakarta/.test(r.title)).total,500000);
assert.equal(transport().at(-1).rate,null);assert.equal(transport().at(-1).missing,true);
assert.equal(nodes.grand.textContent,'Belum lengkap');assert.equal(nodes['hub-rate-wrap'].hidden,false);
assert.match(nodes['hub-rate-unit'].textContent,/transfer bandara di Timika.*satu arah\/kali/);
for(const id of ['export-excel','print-rab','copy-rab'])assert.equal(nodes[id].disabled,true);
for(const raw of ['', '0','-1','NaN','Infinity','1.5','1e3','1000000000']){
 nodes['hub-rate'].value=raw;vm.runInContext('recalc()',context);assert.equal(nodes['export-excel'].disabled,true,raw);
}
nodes['hub-rate'].value='123456';await nodes['hub-rate'].dispatch('input');
assert.equal(transport().at(-1).total,246912);assert.equal(nodes['export-excel'].disabled,false);
assert.match(vm.runInContext('RabExcel.clipboard(exportHeading(),state.rows).plain',context),/tarif manual/);
vm.runInContext('preparePrint()',context);assert.match(nodes['print-sheet'].innerHTML,/tarif manual/);
nodes['frequency-destination'].value='1';await nodes['frequency-destination'].dispatch('change');
assert.equal(transport().at(-1).total,123456);
assert.equal(rows().find(r=>r.category==='Uang harian').rate,580000);
assert.equal(rows().find(r=>r.category==='Penginapan').rate,1038000);
const airportDraft=storage.get('rabtor-draft-v1-2027');
let airportReload=await reloadDraft(localStorage);assert.equal(airportReload.fresh['hub-rate'].value,'123456');assert.equal(airportReload.fresh['export-excel'].disabled,false);
storage.set('rabtor-draft-v1-2027',JSON.stringify({...JSON.parse(airportDraft),rateScope:'timika:direct'}));
airportReload=await reloadDraft(localStorage);assert.equal(airportReload.fresh['hub-rate'].value,'');assert.equal(airportReload.fresh['export-excel'].disabled,true);
const bintan=data.routes.find(r=>r.label==='Kab. Bintan');choose(bintan.id);
assert.equal(nodes['hub-rate'].value,'');assert.equal(nodes['manual-via'].checked,false);assert.equal(transport().length,1);
nodes['hub-rate'].value='800000';await nodes['hub-rate'].dispatch('input');
assert.equal(transport()[0].total,1600000);assert.doesNotMatch(vm.runInContext('exportHeading()',context),/via/);
nodes['manual-via'].checked=true;await nodes['manual-via'].dispatch('change');
assert.equal(nodes['hub-rate'].value,'');assert.equal(transport().length,2);assert.equal(transport()[0].missing,true);
assert.equal(transport()[1].rate,185000);assert.equal(transport()[1].total,370000);
assert.match(nodes['hub-rate-unit'].textContent,/Jakarta ke Tanjung Pinang/);
for(const text of [nodes['destination-list'].innerHTML,nodes.route.innerHTML,nodes['conclusion-text'].innerHTML,vm.runInContext('exportHeading()',context)])assert.match(text,/via Tanjung Pinang/);
nodes['hub-rate'].value='700000';await nodes['hub-rate'].dispatch('input');
assert.equal(transport().reduce((n,r)=>n+r.total,0),1770000);
assert.equal(transport().filter(r=>/tarif manual/.test(r.title)).length,1);
assert.equal(nodes['export-excel'].disabled,false);
const viaDraft=storage.get('rabtor-draft-v1-2027');
let viaReload=await reloadDraft(localStorage);assert.equal(viaReload.fresh['manual-via'].checked,true);assert.equal(viaReload.fresh['hub-rate'].value,'700000');
await nodes.reset.dispatch('click');await nodes['undo-clear'].dispatch('click');
assert.equal(nodes['manual-via'].checked,true);assert.equal(nodes['hub-rate'].value,'700000');
nodes['manual-via'].checked=false;await nodes['manual-via'].dispatch('change');
assert.equal(nodes['hub-rate'].value,'');assert.equal(transport().length,1);assert.equal(nodes['export-excel'].disabled,true);
// Legacy direct fare remains direct, never silently reused for a hub.
const legacy={...JSON.parse(viaDraft),rateScope:undefined,manualVia:undefined};storage.set('rabtor-draft-v1-2027',JSON.stringify(legacy));
viaReload=await reloadDraft(localStorage);assert.equal(viaReload.fresh['manual-via'].checked,false);assert.equal(viaReload.fresh['hub-rate'].value,'700000');
for(const r of data.routes.filter(r=>r.options?.viaAvailable)){
 choose(r.id);nodes['manual-via'].checked=true;await nodes['manual-via'].dispatch('change');
 assert.equal(transport().length,2);assert.equal(transport()[1].rate,r.groundRate);assert.equal(transport()[0].missing,true);
}
for(const r of data.routes.filter(r=>r.options?.localOnly)){
 choose(r.id);assert.equal(rows().length,0);assert.equal(nodes['export-excel'].disabled,true);assert.equal(nodes.grand.textContent,'Belum dihitung');assert.match(nodes.warning.textContent,/tarif luar kota/);
}
choose('bps9601');assert.equal(transport().length,1);assert.equal(transport()[0].missing,true);assert.equal(nodes['manual-via-wrap'].hidden,true);
assert.match(nodes['conclusion-text'].innerHTML,/Pengelola Keuangan/);
assert.equal(vm.runInContext("groupedDestinations('surakar').flatMap(g=>g[1]).some(r=>r.id==='r31')",context),true);
for(const r of data.routes.filter(r=>r.options?.adminCode))assert.equal(vm.runInContext(`groupedDestinations(${JSON.stringify(r.label)}).flatMap(g=>g[1]).some(r=>r.id===${JSON.stringify(r.id)})`,context),true);
assert.equal(requests,1,'No fetches per selection, search, manual input or frequency change');
// Explicit numeric corruption must fail closed even after dataset validation.
choose(dumai.id);
for(const invalid of [null,NaN,Infinity,-1,0,Number.MAX_SAFE_INTEGER]){
 context.invalid=invalid;vm.runInContext("SBM.flights.PEKANBARU[1]=invalid; recalc()",context);
 assert.equal(nodes['export-excel'].disabled,true);assert.equal(transport()[0].missing,true);
}
vm.runInContext('SBM.flights.PEKANBARU[1]=3016000',context);
for(const invalid of [null,NaN,Infinity,-1,0,Number.MAX_SAFE_INTEGER]){
 context.invalid=invalid;assert.throws(()=>vm.runInContext("RabExcel.prepare([{n:2,rate:invalid,units:'2 orang',title:'x'}])",context));
}
console.log('PASS: Dumai 4316000, Timika partial/manual transfer, 36 opt-in via routes, source labels, scope-bound drafts, Clear/Undo, 514 searchable identities, Jakarta guards, no extra requests, numeric fail-closed');
