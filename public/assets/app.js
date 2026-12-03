'use strict';

const $ = id => document.getElementById(id);
const search = $('destination-search');
const menu = $('destination-list');
const grades = ['III', 'IV', 'II', 'I'];
const gradeNames = {III:'Gol. I/II/III', IV:'Gol. IV', II:'Eselon II', I:'Eselon I'};
const hotelIndex = {III:1, IV:0, II:2, I:3};
const state = {
  destination:'', counts:{III:0, IV:0, II:0, I:0},
  shared:{III:0, IV:0}, frequencies:{jakarta:2,destination:2,ground:2}, rows:[], touched:false
};
let SBM = {daily:{}, hotel:{}, transport:{}, flights:{}};
let routes = [];
let routeById = {};
let searchIndex = new Map();
let currentYear = 2027;
let currentRegulation = 'PMK 54 Tahun 2026 / KMK 296 Tahun 2026';
let loadSequence = 0;
let loadingEdition = true;
const editionCache = new Map();
let activeOptionIndex = -1;
let undoSnapshot = null;
let inputFeedback = '';
let destinationsStatus = 'loading';
const draftKey = 'rabtor-draft-v1';
const yearDraftKey = () => `${draftKey}-${currentYear}`;
let draftReady = false;

const money = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
const title = s => s ? s.split(' ').map(word => ['DI','DKI'].includes(word) ? word : word[0] + word.slice(1).toLowerCase()).join(' ') : '';
const cleanCity = s => title(s).replace(/^(Kab\.|Kota)\s+/i, '');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const usesManualVia = route => route?.options?.viaAvailable === true && route.id === state.destination && $('manual-via').checked;
const routeVia = route => route?.type === 'air_ground' || usesManualVia(route) ? title(route.capital) : '';
const needsManual = route => ['manual_direct','manual_ground'].includes(route?.type) || route?.options?.airportTransfer === 'missing';
const manualScope = route => route ? `${route.id}:${usesManualVia(route) ? 'hub' : route.options?.airportTransfer === 'missing' ? 'airport' : 'direct'}` : '';
const summaryMode = route => usesManualVia(route) ? 'transportasi manual + segmen darat SBM' : modeLabel(route.type);
const modeLabel = type => ({
  direct_air:'penerbangan langsung', manual_direct:'perjalanan langsung dari Jakarta',
  air_ground:'pesawat + transportasi darat', manual_ground:'perjalanan langsung dari Jakarta',
  direct_ground:'transportasi darat langsung'
}[type] || 'perjalanan');
const routeName = route => route ? `Jakarta ke ${cleanCity(route.label)}` : 'Tujuan belum dipilih';
const totalPeople = () => grades.reduce((sum, grade) => sum + (Number.isSafeInteger(state.counts[grade]) && state.counts[grade] > 0 ? state.counts[grade] : 0), 0);
const selectedRoute = () => routeById[state.destination];

function searchText(route) {
  return [route.label, ...(route.aliases || []), route.province, route.capital || '', route.gateway || '', modeLabel(route.type)]
    .join(' ').toLocaleLowerCase('id');
}
function groupedDestinations(query = '') {
  const q = query.trim().toLocaleLowerCase('id'), groups = {};
  for (const route of routes) {
    if (q && !(searchIndex.get(route.id) || '').includes(q)) continue;
    (groups[route.province] ??= []).push(route);
  }
  const priority = {direct_air:0, direct_ground:1, manual_direct:2, air_ground:3, manual_ground:2};
  return Object.entries(groups).sort(([a],[b]) => a.localeCompare(b,'id'))
    .map(([province, items]) => [province, items.sort((a,b) =>
      priority[a.type] - priority[b.type] || a.label.localeCompare(b.label,'id'))]);
}
function routeMeta(route) {
  if (routeVia(route)) return `via ${title(route.capital)}`;
  if (['manual_direct','manual_ground'].includes(route.type)) return 'perjalanan langsung dari Jakarta';
  if (route.type === 'direct_ground') return 'darat langsung dari Jakarta';
  return 'penerbangan langsung';
}
function renderDestinationList(query = '') {
  const groups = groupedDestinations(query);
  menu.innerHTML = groups.length ? groups.map(([province, items]) =>
    `<div class="province-label">${esc(title(province))}</div>` +
    items.map(route => `<button type="button" id="destination-${esc(route.id)}" class="destination-option" role="option" tabindex="-1" data-route-id="${esc(route.id)}" aria-selected="${route.id === state.destination}"><span class="destination-main">${esc(route.label)}</span><span class="destination-meta">${esc(routeMeta(route))}</span></button>`).join('')
  ).join('') : `<div class="no-result">${destinationsStatus === 'error' ? 'Daftar tujuan belum termuat. Muat ulang halaman.' : destinationsStatus === 'loading' ? 'Memuat daftar tujuan…' : 'Kota atau kabupaten tidak ditemukan.'}</div>`;
  activeOptionIndex = -1;
  search.removeAttribute('aria-activedescendant');
}
function setActiveOption(index) {
  const options = [...menu.querySelectorAll('[data-route-id]')];
  if (!options.length) return;
  activeOptionIndex = Math.max(0, Math.min(index, options.length - 1));
  for (const [position, option] of options.entries()) option.dataset.active = String(position === activeOptionIndex);
  const active = options[activeOptionIndex];
  search.setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView({block:'nearest'});
}
function openMenu(selectText = false) {
  renderDestinationList(selectText ? '' : search.value);
  menu.hidden = false;
  search.setAttribute('aria-expanded','true');
  if (selectText) search.select();
}
function closeMenu(reset = true) {
  menu.hidden = true;
  search.setAttribute('aria-expanded','false');
  search.removeAttribute('aria-activedescendant');
  activeOptionIndex = -1;
  if (reset) search.value = selectedRoute()?.label || '';
  updateClearVisibility();
}
function selectDestination(id) {
  const route = routeById[id];
  if (!route) return;
  $('hub-rate').value = '';
  $('hub-rate').dataset.accepted = '';
  $('manual-via').checked = false;
  state.destination = id;
  state.touched = true;
  search.value = route.label;
  clearInputFeedback();
  closeMenu(false);
  renderComponents();
  recalc();
}
search.addEventListener('focus', () => openMenu(true));
search.addEventListener('click', () => openMenu(false));
search.addEventListener('input', () => { openMenu(false); updateClearVisibility(); });
search.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeMenu(); search.blur(); return; }
  if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
    event.preventDefault();
    if (menu.hidden) openMenu(false);
    const options = [...menu.querySelectorAll('[data-route-id]')];
    if (event.key === 'Home') setActiveOption(0);
    else if (event.key === 'End') setActiveOption(options.length - 1);
    else setActiveOption(event.key === 'ArrowDown' ? activeOptionIndex + 1 : (activeOptionIndex < 0 ? options.length - 1 : activeOptionIndex - 1));
  }
  if (event.key === 'Enter') {
    const options = [...menu.querySelectorAll('[data-route-id]')];
    const option = options[activeOptionIndex] || options[0];
    if (option) { event.preventDefault(); selectDestination(option.dataset.routeId); }
  }
});
menu.addEventListener('mousedown', event => event.preventDefault());
menu.addEventListener('click', event => {
  const option = event.target.closest('[data-route-id]');
  if (option) selectDestination(option.dataset.routeId);
});
document.addEventListener('click', event => { if (!event.target.closest('.combobox')) closeMenu(); });

const frequencyLabel = key => state.frequencies[key] === 2 ? 'PP' : '1x';
function renderTransportSettings() {
  const route = selectedRoute();
  const visible = {
    jakarta:['direct_air','air_ground'].includes(route?.type),
    destination:route?.type === 'direct_air',
    ground:['air_ground','direct_ground'].includes(route?.type) || usesManualVia(route)
  };
  $('transport-settings').hidden = !Object.values(visible).some(Boolean);
  for (const key of Object.keys(visible)) {
    $(`frequency-${key}-wrap`).hidden = !visible[key];
    $(`frequency-${key}`).value = String(state.frequencies[key]);
  }
  $('frequency-destination-label').textContent = `Transportasi bandara ${cleanCity(route?.label || 'kota tujuan')}`;
  $('frequency-ground-label').textContent = `Transportasi darat ${cleanCity(route?.label || 'kota tujuan')}`;
}
function renderComponents() {
  renderTransportSettings();
  const route = selectedRoute();
  const list = $('component-list');
  $('manual-via-wrap').hidden = !route?.options?.viaAvailable;
  $('manual-via-label').textContent = route?.capital ? `Gunakan perjalanan via ${title(route.capital)} yang memang ditempuh` : '';
  if (!route) { list.innerHTML = '<li>Pilih tujuan untuk melihat komponen.</li>'; $('hub-rate-wrap').hidden = true; return; }
  if (route.options?.localOnly) { list.innerHTML = '<li>Perjalanan dalam wilayah Jakarta: konsultasikan komponen kepada Pengelola Keuangan. Tarif luar kota tidak diterapkan.</li>'; $('hub-rate-wrap').hidden = true; return; }
  const items = [];
  if (['direct_air','air_ground'].includes(route.type)) {
    items.push({text:'Tiket pesawat PP', key:'flight'});
    items.push({text:`Transportasi bandara Jakarta ${frequencyLabel('jakarta')}`, key:'airport'});
  } else if (['manual_direct','manual_ground'].includes(route.type)) {
    items.push({text:`Transport Jakarta ke ${usesManualVia(route) ? title(route.capital) : cleanCity(route.label)} PP`, key:'manual'});
  }
  if (route.type === 'direct_air') items.push({text:`Transportasi bandara ${cleanCity(route.label)} ${frequencyLabel('destination')}`, key:'airport'});
  if (['air_ground','direct_ground'].includes(route.type) || usesManualVia(route)) {
    items.push({text:`Transportasi darat ${cleanCity(route.label)} ${frequencyLabel('ground')} (via ${title(route.capital)})`, key:route.type === 'direct_ground' ? 'nearby' : 'ground'});
  }
  items.push({text:'Penginapan', key:'hotel'}, {text:'Uang harian', key:'daily'});
  RabComponentInfo.render(items);
  $('hub-rate-wrap').hidden = !needsManual(route);
  const segment = route.options?.airportTransfer === 'missing' ? `transfer bandara di ${cleanCity(route.label)}` : `transport Jakarta ke ${usesManualVia(route) ? title(route.capital) : cleanCity(route.label)}`;
  $('hub-rate-label').textContent = `Biaya ${segment} tidak tersedia di SBM, silakan hubungi Pengelola Keuangan di Unit Kerja Anda`;
  $('hub-rate-unit').textContent = `Tarif manual ${segment} per orang per satu arah/kali (rupiah)`;
}
function renderAdvancedAvailability(route, daysValid, count) {
  const ready = Boolean(route && !route.options?.localOnly && daysValid && count > 0 && count <= 100);
  const showRoomsIII = ready && state.counts.III >= 2;
  const showRoomsIV = ready && state.counts.IV >= 2;
  $('room-settings').hidden = !(showRoomsIII || showRoomsIV);
  $('room-group-III').hidden = !showRoomsIII;
  $('add-room-IV').hidden = !showRoomsIV;
  if (!showRoomsIV) showRoomIV(false);
  else if (state.shared.IV > 0 && $('room-group-IV').hidden) showRoomIV(true);
  $('eighty-wrap').hidden = !ready;
  renderTransportSettings();
  $('transport-settings').hidden = !ready || $('transport-settings').hidden;
  $('hub-rate-wrap').hidden = !ready || !needsManual(route);
  const advanced = $('advanced-settings');
  advanced.hidden = !ready;
  if (!ready) advanced.open = false;
}
function clearInputFeedback() {
  inputFeedback = '';
  for (const id of ['passenger-warning','day-warning','room-warning-III','room-warning-IV']) {
    $(id).hidden = true;
    $(id).textContent = '';
  }
}
function rejectInput(input, message) {
  input.value = input.dataset.accepted ?? '';
  const field = input === $('days') ? $('day-warning') : input.dataset.group ? $('passenger-warning') : input.dataset.roomCategory ? $(`room-warning-${input.dataset.roomCategory}`) : null;
  if (field) {
    field.hidden = false;
    field.textContent = message;
    inputFeedback = '';
  } else inputFeedback = message;
  recalc();
}
function updateClearVisibility() {
  $('reset').hidden = !(state.destination || search.value.trim() || $('days').value !== '' ||
    grades.some(grade => $(`count-${grade}`).value !== '') ||
    ['III','IV'].some(grade => state.shared[grade] > 0) ||
    $('eighty').checked || $('hub-rate').value !== '' || Object.values(state.frequencies).some(value => value !== 2));
}
function renderCountLimits() {
  const total = totalPeople();
  for (const grade of grades) $(`count-${grade}`).max = String(100 - total + state.counts[grade]);
}
function bindDigits(input, max, onChange, limitMessage, validate = () => '', deferOdd = false) {
  input.dataset.accepted = input.value;
  input.addEventListener('beforeinput', event => {
    if (event.data && !/^\d+$/.test(event.data)) event.preventDefault();
  });
  input.addEventListener('keydown', event => {
    if (['e','E','+','-','.',','].includes(event.key)) event.preventDefault();
  });
  input.addEventListener('input', () => {
    const raw = input.value;
    const value = raw === '' ? 0 : Number(raw);
    if (!/^\d*$/.test(raw) || !Number.isSafeInteger(value) || (input === $('days') && raw !== '' && value < 1)) {
      rejectInput(input, limitMessage);
      return;
    }
    const message = validate(value);
    if (message) {
      if (deferOdd && message === 'Jumlah sekamar berdua harus genap.' && value <= max()) {
        const warning = $(`room-warning-${input.dataset.roomCategory}`);
        warning.hidden = true;
        warning.textContent = '';
        return;
      }
      rejectInput(input, message === 'Jumlah sekamar berdua harus genap.' && value > max() ? limitMessage : message);
      return;
    }
    if (value > max()) { rejectInput(input, limitMessage); return; }
    input.dataset.accepted = raw;
    clearInputFeedback();
    onChange(value);
  });
  if (deferOdd) input.addEventListener('blur', () => {
    if (input.value !== input.dataset.accepted && Number(input.value) % 2) {
      rejectInput(input, 'Jumlah sekamar berdua harus genap.');
    }
  });
}
function showOptionalGrade(grade, visible) {
  $(`group-${grade}`).hidden = !visible;
  const button = $(`add-${grade}`);
  button.textContent = `${visible ? '−' : '+'} peserta Eselon ${grade}`;
  button.setAttribute('aria-expanded', String(visible));
}
for (const grade of ['II','I']) $(`add-${grade}`).addEventListener('click', () => {
  const visible = $(`group-${grade}`).hidden;
  if (!visible) {
    state.counts[grade] = 0;
    $(`count-${grade}`).value = '';
    $(`count-${grade}`).dataset.accepted = '';
    renderCountLimits();
    clearInputFeedback();
    recalc();
  }
  showOptionalGrade(grade, visible);
  if (visible) $(`count-${grade}`).focus();
  saveDraft();
});
function showRoomIV(visible) {
  $('room-group-IV').hidden = !visible;
  const button = $('add-room-IV');
  button.textContent = `${visible ? '−' : '+'} Gol. IV`;
  button.setAttribute('aria-expanded', String(visible));
}
$('add-room-IV').addEventListener('click', () => {
  const visible = $('room-group-IV').hidden;
  if (!visible) {
    state.shared.IV = 0;
    $('room-warning-IV').hidden = true;
    renderRooming();
    recalc();
  }
  showRoomIV(visible);
  if (visible) $('room-shared-IV').focus();
  saveDraft();
});
function renderRooming() {
  for (const grade of ['III','IV']) {
    const count = state.counts[grade];
    $('room-total-' + grade).textContent = `${count ?? 0} orang`;
    const shared = $('room-shared-' + grade);
    shared.value = state.shared[grade] ? String(state.shared[grade]) : '';
    shared.dataset.accepted = shared.value;
    shared.max = Number.isSafeInteger(count) ? String(count) : '100';
    $('room-solo-' + grade).textContent = Number.isSafeInteger(count) ? String(count - state.shared[grade]) : '0';
  }
  showRoomIV(!$('room-group-IV').hidden);
}
function syncNights() {
  const raw = $('days').value, value = Number(raw);
  $('nights').value = raw !== '' && Number.isSafeInteger(value) && value >= 1 && value <= 30 ? String(value - 1) : '';
}
function setActionsReady(ready) { for (const id of ['export-excel','print-rab','copy-rab']) $(id).disabled = !ready; }
function markValidity(input, invalid) { input.setAttribute('aria-invalid', String(invalid)); }
function recalc() {
  if (loadingEdition) { setActionsReady(false); return; }
  updateClearVisibility();
  saveDraft();
  $('print-sheet').innerHTML = '';
  const route = selectedRoute(), rawDays = $('days').value, days = Number(rawDays), nights = Number($('nights').value);
  const daysValid = rawDays !== '' && Number.isSafeInteger(days) && days >= 1 && days <= 30;
  const countsValid = grades.every(grade => Number.isSafeInteger(state.counts[grade]) && state.counts[grade] >= 0 && state.counts[grade] <= 100);
  const count = totalPeople(), problems = [];
  renderAdvancedAvailability(route, daysValid, count);
  markValidity(search, state.touched && !route);
  markValidity($('days'), state.touched && !daysValid);
  for (const grade of grades) markValidity($(`count-${grade}`), state.touched && state.counts[grade] === null);
  if (state.touched) {
    if (!route) problems.push('Pilih kota tujuan.');
    if (!daysValid) problems.push('Isi jumlah hari.');
    if (!countsValid || count < 1 || count > 100) problems.push('Tambahkan peserta.');
  }
  for (const grade of ['III','IV']) {
    const shared = state.shared[grade], groupCount = state.counts[grade];
    const invalid = !Number.isSafeInteger(shared) || shared < 0 || shared % 2 !== 0 || (Number.isSafeInteger(groupCount) && shared > groupCount);
    markValidity($('room-shared-' + grade), invalid);
    if (invalid && state.touched) problems.push(`Jumlah sekamar berdua ${gradeNames[grade]} harus genap.`);
  }
  if (route?.options?.localOnly) problems.push('Tujuan dalam wilayah Jakarta tidak dihitung dengan tarif luar kota. Konsultasikan jenis perjalanan dan komponen yang berlaku kepada Pengelola Keuangan di Unit Kerja Anda; ekspor belum tersedia untuk kondisi ini.');
  if (route && (!SBM.daily[route.province] || !Array.isArray(SBM.hotel[route.province]) || SBM.hotel[route.province].length < 4)) {
    problems.push('Tarif SBM untuk tujuan ini belum lengkap.');
  }
  $('warning').hidden = !problems.length && !inputFeedback;
  $('warning').textContent = [...problems, inputFeedback].filter(Boolean).join(' ');
  $('count-pill').textContent = `${count} peserta`;
  $('route').innerHTML = route ? `${esc(routeName(route))}${routeVia(route) ? ` <br class="mobile-break"><span class="route-via">(via ${esc(routeVia(route))})</span>` : ''}` : 'Tujuan belum dipilih';
  $('summary').textContent = route && daysValid ? `${days} hari ${nights} malam. ${summaryMode(route)}` : 'Isi rencana perjalanan untuk mulai.';
  if (!route || !daysValid || !countsValid || !count || count > 100 || problems.length) {
    $('lines').innerHTML = '<div class="empty">Isi tujuan, durasi, dan peserta untuk menyusun RAB.</div>';
    $('grand').textContent = route?.options?.localOnly ? 'Belum dihitung' : 'Rp0';
    $('conclusion').hidden = true;
    state.rows = [];
    setActionsReady(false);
    return;
  }

  const rows = [];
  function add(category, name, volume, units, rate, meta = '', rateLabel = '/ satuan') {
    if (!Number.isSafeInteger(rate) || rate <= 0 || rate > 999999999 || !Number.isSafeInteger(volume) || volume <= 0 || !Number.isSafeInteger(volume * rate)) { missing(category, name, units); return; }
    rows.push({category, title:name, n:volume, units, rate, total:Math.round(volume * rate), meta, rateLabel, missing:false});
  }
  function missing(category, name, units) {
    rows.push({category, title:name, n:0, units, rate:null, total:0, meta:'', rateLabel:'', missing:true});
  }
  if (['direct_air','air_ground'].includes(route.type)) {
    add('Transportasi', `Tiket pesawat Jakarta–${title(route.gateway)} PP`, count, `${count} orang × 1 tiket PP`, SBM.flights[route.gateway][1]);
    add('Transportasi', `Transportasi bandara Jakarta ${frequencyLabel('jakarta')}`, count * state.frequencies.jakarta, `${count} orang × ${state.frequencies.jakarta} kali`, SBM.transport['DKI JAKARTA']);
  } else if (['manual_direct','manual_ground'].includes(route.type)) {
    const rawRate = $('hub-rate').value, rate = Number(rawRate);
    const name = `Transport Jakarta–${usesManualVia(route) ? title(route.capital) : cleanCity(route.label)} PP (tarif manual)`;
    if (/^\d+$/.test(rawRate) && Number.isSafeInteger(rate) && rate > 0 && rate <= 999999999) add('Transportasi', name, count * 2, `${count} orang × 2 perjalanan (PP)`, rate, '', '/ satuan');
    else missing('Transportasi', name, `${count} orang`);
  }
  if (route.type === 'direct_air') {
    const name = `Transportasi bandara ${cleanCity(route.label)} ${frequencyLabel('destination')}`;
    const units = `${count} orang × ${state.frequencies.destination} kali`;
    if (route.options?.airportTransfer === 'missing') {
      const raw = $('hub-rate').value;
      if (/^\d+$/.test(raw)) add('Transportasi', `${name} (tarif manual)`, count * state.frequencies.destination, units, Number(raw));
      else missing('Transportasi', name, units);
    } else add('Transportasi', name, count * state.frequencies.destination, units, SBM.transport[route.province]);
  }
  if (['air_ground','direct_ground'].includes(route.type) || usesManualVia(route)) {
    add('Transportasi', `Transportasi darat ${cleanCity(route.label)} via ${title(route.capital)} ${frequencyLabel('ground')}`, count * state.frequencies.ground, `${count} orang × ${state.frequencies.ground} kali`, route.groundRate);
  }
  for (const grade of grades) {
    const participants = state.counts[grade];
    if (!participants || !nights) continue;
    const rooms = ['III','IV'].includes(grade) ? state.shared[grade] / 2 + participants - state.shared[grade] : participants;
    add('Penginapan', `Hotel ${gradeNames[grade]}`, rooms * nights, `${rooms} kamar × ${nights} malam`, SBM.hotel[route.province][hotelIndex[grade]]);
    rows.at(-1).hotel = {participants, shared:['III','IV'].includes(grade) ? state.shared[grade] : 0, nights};
  }
  const base = SBM.daily[route.province], pct = $('eighty').checked ? 80 : 100;
  add('Uang harian', `Uang harian - ${pct}%`, count * days, `${count} orang × ${days} hari`, base * pct / 100, pct === 80 ? `${money(base)} × 80%` : '');
  rows.at(-1).daily = {people:count, days};

  state.rows = rows;
  let previous = '';
  $('lines').innerHTML = rows.map(row => {
    const heading = row.category !== previous ? `<div class="category">${esc(row.category)}</div>` : '';
    previous = row.category;
    return `${heading}<div class="line"><div><div class="line-title">${esc(row.title)}</div><div class="line-note">${esc(row.units)}${row.meta ? `, ${esc(row.meta)}` : ''}</div></div><div class="line-right"><div class="line-total">${row.missing ? 'Belum dihitung' : money(row.total)}</div><div class="rate-fixed">${row.missing ? 'Tarif belum tersedia di SBM, periksa Pengaturan lanjutan' : money(row.rate) + ' ' + esc(row.rateLabel)}</div></div></div>`;
  }).join('');
  const sum = rows.reduce((total, row) => total + row.total, 0);
  const incomplete = rows.some(row => row.missing) || !Number.isSafeInteger(sum);
  $('grand').textContent = incomplete ? 'Belum lengkap' : money(sum);
  const participantParts = grades.filter(grade => state.counts[grade]).map(grade => `${gradeNames[grade]} ${state.counts[grade]} orang`);
  const roomParts = ['III','IV'].filter(grade => state.shared[grade] > 0 && nights).map(grade =>
    `${gradeNames[grade]}: ${state.shared[grade]} orang sekamar berdua, ${state.counts[grade] - state.shared[grade]} orang sekamar sendiri`);
  const selectedComponents = [...new Set(rows.map(row => row.category))].join(', ');
  const recap = [
    `${routeName(route)}${routeVia(route) ? ` (via ${routeVia(route)})` : ''}`,
    `${days} hari ${nights} malam`,
    `Peserta: ${participantParts.join('; ')} (total ${count} orang)`,
    ...(roomParts.length ? [roomParts.join('; ')] : []),
    `Komponen: ${selectedComponents}; uang harian ${pct}%`,
    ...rows.filter(row => row.category === 'Transportasi' && !row.title.startsWith('Tiket')).map(row => row.title),
    incomplete ? 'Komponen belum lengkap; tarif belum tersedia atau nilai tidak valid. Silakan hubungi Pengelola Keuangan di Unit Kerja Anda.' : `Total RAB: ${money(sum)}`
  ];
  $('conclusion-text').innerHTML = recap.map(item => `<li>${esc(item)}</li>`).join('');
  $('conclusion').hidden = false;
  setActionsReady(!incomplete);

}
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, 2500);
}
for (const input of document.querySelectorAll('[data-group]')) {
  const grade = input.dataset.group;
  bindDigits(input, () => 100 - grades.reduce((sum, other) => sum + (other === grade ? 0 : state.counts[other]), 0), value => {
    state.counts[grade] = value;
    state.touched = true;
    renderCountLimits();
    for (const optional of ['II','I']) showOptionalGrade(optional, !$(`group-${optional}`).hidden);
    for (const roomGrade of ['III','IV']) {
      state.shared[roomGrade] = Math.min(state.shared[roomGrade], 2 * Math.floor(state.counts[roomGrade] / 2));
    }
    renderRooming();
    recalc();
  }, 'Peserta maksimal 100 orang.');
}
bindDigits($('days'), () => 30, () => { state.touched = true; syncNights(); recalc(); }, 'Perjadin maksimal 30 hari.');
bindDigits($('hub-rate'), () => 999999999, () => { state.touched = true; recalc(); }, 'Biaya transport terlalu besar.');
$('eighty').addEventListener('change', () => { state.touched = true; recalc(); });
for (const input of document.querySelectorAll('[data-room-category]')) {
  const grade = input.dataset.roomCategory;
  input.addEventListener('focus', () => {
    if (input.value === '0') { input.value = ''; input.dataset.accepted = ''; }
    const message = !state.counts[grade] ? 'Tentukan jumlah peserta terlebih dahulu.' : state.counts[grade] < 2 ? 'Sekamar berdua butuh minimal 2 peserta.' : '';
    const warning = $(`room-warning-${grade}`);
    warning.textContent = message;
    warning.hidden = !message;
  });
  bindDigits(input, () => state.counts[grade], value => {
    state.shared[grade] = value;
    state.touched = true;
    $('room-solo-' + grade).textContent = String(state.counts[grade] - value);
    recalc();
  }, 'Jumlah sekamar berdua melebihi peserta.', value => value > 0 && !state.counts[grade] ? 'Tentukan jumlah peserta terlebih dahulu.' : value > 0 && state.counts[grade] < 2 ? 'Sekamar berdua butuh minimal 2 peserta.' : value % 2 ? 'Jumlah sekamar berdua harus genap.' : '', true);
}
for (const key of ['jakarta','destination','ground']) {
  $(`frequency-${key}`).addEventListener('change', event => {
    const value = Number(event.target.value);
    if (![1,2].includes(value)) { event.target.value = String(state.frequencies[key]); return; }
    state.frequencies[key] = value;
    state.touched = true;
    renderComponents();
    recalc();
  });
}
function snapshot() {
  return {
    destination:state.destination, counts:{...state.counts}, shared:{...state.shared}, frequencies:{...state.frequencies},
    days:$('days').value, rate:$('hub-rate').value, rateScope:manualScope(selectedRoute()), manualVia:usesManualVia(selectedRoute()), eighty:$('eighty').checked,
    advancedOpen:$('advanced-settings').open,
    showII:!$('group-II').hidden, showI:!$('group-I').hidden, showRoomIV:!$('room-group-IV').hidden,
    touched:state.touched
  };
}
function saveDraft() {
  if (!draftReady) return;
  try {
    const draft = snapshot();
    const empty = !draft.destination && !draft.days && !draft.rate && !draft.eighty &&
      grades.every(grade => !draft.counts[grade]) && Object.values(draft.frequencies).every(value => value === 2);
    if (empty) localStorage.removeItem(yearDraftKey());
    else localStorage.setItem(yearDraftKey(), JSON.stringify({schema:1, year:currentYear, ...draft}));
  } catch {}
}
function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(yearDraftKey()));
    if (!d || d.schema !== 1 || d.year !== currentYear) return null;
    if (!grades.every(g => Number.isInteger(d.counts?.[g]) && d.counts[g] >= 0) || grades.reduce((n,g) => n + d.counts[g],0) > 100) return null;
    if (!['III','IV'].every(g => Number.isInteger(d.shared?.[g]) && d.shared[g] >= 0 && d.shared[g] % 2 === 0 && d.shared[g] <= d.counts[g])) return null;
    if (!['jakarta','destination','ground'].every(key => [1,2].includes(d.frequencies?.[key]))) return null;
    if (typeof d.days !== 'string' || (d.days !== '' && (!/^\d+$/.test(d.days) || Number(d.days) < 1 || Number(d.days) > 30))) return null;
    if (typeof d.rate !== 'string' || !/^\d*$/.test(d.rate) || Number(d.rate) > 999999999) return null;
    const destination = typeof d.destination === 'string' && Object.hasOwn(routeById,d.destination) ? d.destination : '';
    return {
      destination, counts:Object.fromEntries(grades.map(g => [g,d.counts[g]])),
      shared:{III:d.shared.III,IV:d.shared.IV},
      frequencies:{jakarta:d.frequencies.jakarta,destination:d.frequencies.destination,ground:d.frequencies.ground},
      days:d.days, rate:destination && (d.rateScope === `${destination}:${d.manualVia === true && routeById[destination].options?.viaAvailable ? 'hub' : routeById[destination].options?.airportTransfer === 'missing' ? 'airport' : 'direct'}` || (d.rateScope === undefined && d.manualVia !== true && ['manual_direct','manual_ground'].includes(routeById[destination].type))) ? d.rate : '',
      manualVia:destination && routeById[destination].options?.viaAvailable === true && d.manualVia === true, eighty:d.eighty === true,
      advancedOpen:d.advancedOpen === true, showII:d.showII === true || d.counts.II > 0,
      showI:d.showI === true || d.counts.I > 0, showRoomIV:d.showRoomIV === true || d.shared.IV > 0,
      touched:true
    };
  } catch { return null; }
}
$('advanced-settings').addEventListener('toggle', saveDraft);
$('manual-via').addEventListener('change', () => {
  if (!selectedRoute()?.options?.viaAvailable) $('manual-via').checked = false;
  $('hub-rate').value = ''; $('hub-rate').dataset.accepted = '';
  renderComponents(); renderDestinationList(); recalc();
});
function restore(saved) {
  state.destination = saved.destination;
  state.counts = {...saved.counts};
  state.shared = {...saved.shared};
  state.frequencies = {...saved.frequencies};
  state.touched = saved.touched;
  search.value = selectedRoute()?.label || '';
  $('days').value = saved.days;
  $('days').dataset.accepted = saved.days;
  $('manual-via').checked = saved.manualVia === true && selectedRoute()?.options?.viaAvailable === true;
  $('hub-rate').value = saved.rate;
  $('hub-rate').dataset.accepted = saved.rate;
  syncNights();
  $('eighty').checked = saved.eighty;
  $('advanced-settings').open = saved.advancedOpen;
  for (const grade of grades) {
    $('count-' + grade).value = state.counts[grade] ? String(state.counts[grade]) : '';
    $('count-' + grade).dataset.accepted = $('count-' + grade).value;
  }
  renderCountLimits();
  showOptionalGrade('II', saved.showII);
  showOptionalGrade('I', saved.showI);
  showRoomIV(saved.showRoomIV);
  clearInputFeedback();
  renderRooming();
  renderComponents();
  renderDestinationList();
  closeMenu(false);
  recalc();
}
function clearForm() {
  undoSnapshot = snapshot();
  $('undo-clear').hidden = false;
  restore({
    destination:'', counts:{III:0,IV:0,II:0,I:0}, shared:{III:0,IV:0}, frequencies:{jakarta:2,destination:2,ground:2},
    days:'', rate:'', eighty:false, advancedOpen:false,
    showII:false, showI:false, showRoomIV:false, touched:false
  });
  toast('Form dikosongkan. Gunakan Pulihkan untuk mengembalikan isian.');
}
$('reset').addEventListener('click', clearForm);
$('undo-clear').addEventListener('click', () => {
  if (!undoSnapshot) return;
  restore(undoSnapshot);
  undoSnapshot = null;
  $('undo-clear').hidden = true;
  toast('Form dipulihkan.');
});
function exportHeading() {
  const route = selectedRoute();
  return `${cleanCity(route.label)}, ${title(route.province)}${routeVia(route) ? ` (via ${routeVia(route)})` : ''} | SBM TA ${currentYear} | ${currentRegulation}`;
}
$('print-rab').addEventListener('click', () => {
  recalc();
  if (!$('print-rab').disabled) { preparePrint(); window.print(); }
});
$('copy-rab').addEventListener('click', async () => {
  recalc();
  if ($('copy-rab').disabled) return;
  if (!navigator.clipboard?.write || !globalThis.ClipboardItem) {
    toast('Copy tabel tidak didukung browser ini. Gunakan Export ke Excel.');
    return;
  }
  try {
    const {html, plain} = RabExcel.clipboard(exportHeading(), state.rows);
    await navigator.clipboard.write([new ClipboardItem({
      'text/html':new Blob([html], {type:'text/html'}),
      'text/plain':new Blob([plain], {type:'text/plain'})
    })]);
    toast('Tabel tersalin. Tempel di Excel atau Word.');
  } catch (error) {
    console.error(error);
    toast('Gagal menyalin tabel. Coba lagi.');
  }
});
function preparePrint() {
  recalc();
  if (!$('print-rab').disabled) $('print-sheet').innerHTML = RabExcel.printTable(exportHeading(), state.rows);
}
window.addEventListener('beforeprint', preparePrint);
$('export-excel').addEventListener('click', () => {
  recalc();
  if ($('export-excel').disabled) return;
  try {
    const route = selectedRoute();
    const heading = exportHeading();
    const blob = RabExcel.create(heading, state.rows);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `RAB-Jakarta-${route.label.replace(/[^a-z0-9-]+/gi, '-')}-SBM-${currentYear}.xlsx`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
    toast('Excel berhasil diunduh.');
  } catch (error) {
    console.error(error);
    toast('Excel gagal dibuat. Coba lagi.');
  }
});

function emptySnapshot() {
  return {destination:'', counts:{III:0,IV:0,II:0,I:0}, shared:{III:0,IV:0},
    frequencies:{jakarta:2,destination:2,ground:2}, days:'', rate:'', eighty:false,
    advancedOpen:false, showII:false, showI:false, showRoomIV:false, touched:false};
}
function migrateDraft() {
  try {
    const old = JSON.parse(localStorage.getItem(draftKey));
    if (old?.schema === 1 && [2026,2027].includes(old.year)) {
      const key = `${draftKey}-${old.year}`;
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(old));
      localStorage.removeItem(draftKey);
    }
  } catch {}
}
async function loadEdition(year) {
  const sequence = ++loadSequence;
  saveDraft();
  draftReady = false;
  loadingEdition = true;
  currentYear = year;
  setActionsReady(false);
  closeMenu(false);
  destinationsStatus = 'loading';
  routes = []; routeById = {}; searchIndex.clear();
  state.rows = [];
  undoSnapshot = null;
  $('undo-clear').hidden = true;
  restore(emptySnapshot());
  search.disabled = true;
  $('print-sheet').innerHTML = '';
  $('route').textContent = 'Tujuan belum dipilih';
  $('count-pill').textContent = '0 peserta';
  $('grand').textContent = 'Rp0';
  $('conclusion').hidden = true;
  $('warning').hidden = true;
  $('summary').textContent = `Memuat SBM TA ${year}…`;
  $('edition-label').textContent = `SBM TA ${year} · Memuat tarif`;
  $('lines').innerHTML = '<div class="empty">Memuat tarif SBM…</div>';
  document.querySelector('.result').setAttribute('aria-busy','true');
  try {
    let data = editionCache.get(year);
    if (!data) {
      const response = await fetch(`/api/sbm/${year}`, {headers:{Accept:'application/json'}, signal:AbortSignal.timeout(15000)});
      if (!response.ok) throw Error(`SBM ${year}: HTTP ${response.status}`);
      data = RabData.validate(await response.json(), year);
      editionCache.set(year, data);
    }
    if (sequence !== loadSequence) return;
    SBM = data.sbm; routes = data.routes;
    routeById = Object.fromEntries(routes.map(route => [route.id,route]));
    searchIndex = new Map(routes.map(route => [route.id,searchText(route)]));
    currentRegulation = data.regulationNumber;
    RabComponentInfo.setYear(year);
    $('edition-label').textContent = `SBM TA ${year} · ${currentRegulation}`;
    destinationsStatus = 'ready'; loadingEdition = false; search.disabled = false;
    const draft = readDraft();
    draftReady = true;
    restore(draft || emptySnapshot());
    document.querySelector('.result').setAttribute('aria-busy','false');
  } catch (error) {
    if (sequence !== loadSequence) return;
    console.warn(error.message);
    destinationsStatus = 'error';
    renderDestinationList();
    $('edition-label').textContent = `SBM TA ${year} · Tarif belum dimuat`;
    $('warning').hidden = false;
    $('warning').textContent = `Data SBM ${year} belum dapat dimuat. Periksa koneksi dan ketersediaan data tahun ini, lalu coba lagi.`;
    $('summary').textContent = 'Perhitungan dinonaktifkan sampai tarif tersedia.';
    $('lines').innerHTML = '<div class="empty">Tarif belum tersedia. <button type="button" class="reset-btn" id="retry-edition">Coba lagi</button></div>';
    $('retry-edition')?.addEventListener('click', () => loadEdition(currentYear));
    document.querySelector('.result').setAttribute('aria-busy','false');
  }
}
migrateDraft();
loadEdition(2027);
