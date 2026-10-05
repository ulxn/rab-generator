'use strict';

globalThis.RabComponentInfo = (() => {
  const explanations = {
    flight: {
      definition:'poin 17 - halaman 107', tariff:'Lampiran II Poin 17 - halaman 86–90',
      short:'Tarif tiket pesawat pergi pulang antara bandara keberangkatan dan bandara kota tujuan.',
      full:'Satuan biaya tiket pesawat perjalanan dinas dalam negeri mencakup tiket pergi pulang dan asuransi. Tarif ini tidak mencakup airport tax, bagasi, dan retribusi lain. Dalam pelaksanaan anggaran, tiket dipertanggungjawabkan berdasarkan biaya riil.'
    },
    airport: {
      definition:'poin 16 - halaman 107', tariff:'Lampiran II Poin 16 - halaman 85',
      short:'Biaya satu kali perjalanan menuju atau dari terminal, stasiun, bandara, atau pelabuhan.',
      full:'Satuan biaya ini digunakan untuk perjalanan menuju atau dari tempat keberangkatan dan dari tempat kedatangan ke lokasi tujuan, termasuk arah sebaliknya. Pelaksanaannya menggunakan metode lumpsum. Jika biaya melebihi satuan yang ditetapkan, biaya riil dapat digunakan menurut ketentuan dalam PMK.'
    },
    ground: {
      definition:'poin 1 - halaman 101', tariff:'Lampiran II Poin 1 - halaman 62–68',
      short:'Tarif satu arah dari ibu kota provinsi ke kabupaten atau kota dalam provinsi yang sama.',
      full:'Satuan biaya transportasi darat ini berlaku untuk perjalanan dari ibu kota provinsi ke kabupaten atau kota dalam provinsi yang sama, maupun arah sebaliknya, dalam rangka perjalanan dinas dalam negeri. Jika tujuan belum tercantum di lampiran, biaya mengacu pada harga pasar dengan mempertimbangkan efisiensi dan efektivitas.'
    },
    nearby: {
      definition:'poin 2 - halaman 101', tariff:'Lampiran II Poin 2 - halaman 68',
      short:'Tarif satu arah dari DKI Jakarta ke kabupaten atau kota sekitar Jakarta.',
      full:'Satuan biaya ini mencakup perjalanan dari DKI Jakarta ke Bogor, Depok, Bekasi, Tangerang, Tangerang Selatan, atau Kepulauan Seribu, serta arah sebaliknya. Pelaksanaannya menggunakan metode lumpsum; penggunaan biaya riil di atas satuan tunduk pada syarat yang dijelaskan dalam PMK.'
    },
    manual: {
      definition:null, tariff:null,
      short:'Tarif dari Jakarta ke tujuan ini belum tersedia dalam data SBM RABTOR.',
      full:'RABTOR tidak menggabungkan tarif ke kota transit dengan tarif darat ke tujuan pada rute ini. Koordinasikan tarif transport satu arah per orang dengan pengelola keuangan, lalu masukkan angka yang disetujui pada Advanced settings. Aplikasi menghitung dua perjalanan untuk pergi pulang.'
    },
    hotel: {
      definition:'poin 30 - halaman 54', tariff:'Lampiran I Poin 30 - halaman 19',
      short:'Tarif untuk kebutuhan menginap selama perjalanan dinas dalam negeri.',
      full:'Satuan biaya penginapan digunakan untuk kebutuhan menginap dalam perjalanan dinas dalam negeri. Dalam pelaksanaan, pertanggungjawabannya memerlukan bukti pengeluaran yang sah. RABTOR menghitung jumlah kamar menurut peserta dan pengaturan sekamar berdua, kemudian mengalikan jumlah malam.'
    },
    daily: {
      definition:'poin 28 - halaman 53', tariff:'Lampiran I Poin 28.1 - halaman 15',
      short:'Uang harian mengganti keperluan sehari-hari selama perjalanan dinas dalam negeri.',
      full:'Satuan biaya uang harian digunakan untuk mengganti keperluan sehari-hari pelaksana perjalanan dinas dalam negeri. RABTOR mengalikan tarif tujuan dengan jumlah peserta dan hari. Pilihan 80% dalam aplikasi merupakan pengaturan estimasi; pastikan skema yang dipilih sesuai kegiatan dan ketentuan yang berlaku.'
    }
  };
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const list = document.getElementById('component-list');
  const dialog = document.getElementById('component-dialog');

  function render(items) {
    list.innerHTML = items.map(({text, key}) => {
      const info = explanations[key];
      return `<li class="component-item"><span>${esc(text)}</span><span class="component-help"><button type="button" class="info-trigger" data-component-info="${key}" aria-label="Penjelasan ${esc(text)}">i<span class="info-tip" role="tooltip">${esc(info.short)}<em>Selengkapnya ›</em></span></button></span></li>`;
    }).join('');
  }
  list.addEventListener('click', event => {
    const trigger = event.target.closest('[data-component-info]');
    if (!trigger) return;
    const info = explanations[trigger.dataset.componentInfo];
    if (!info) return;
    document.getElementById('component-dialog-title').textContent = trigger.closest('li').querySelector('span').textContent;
    document.getElementById('component-dialog-body').textContent = info.full;
    document.getElementById('component-dialog-definition').textContent = info.definition
      ? `Definisi: Penjelasan SBM TA 2026 ${info.definition}.`
      : 'Definisi: catatan perhitungan RABTOR untuk rute manual.';
    document.getElementById('component-dialog-source').textContent = info.tariff
      ? `Tarif SBM: ${info.tariff}.`
      : 'Tarif SBM: rute langsung Jakarta ke tujuan belum tercantum; masukkan tarif yang disetujui pengelola keuangan.';
    dialog.querySelector('.dialog-references').hidden = false;
    dialog.querySelector('a').hidden = false;
    dialog.showModal();
  });
  document.querySelector('#transport-settings .info-trigger').addEventListener('click', () => {
    document.getElementById('component-dialog-title').textContent = 'Frekuensi transportasi';
    document.getElementById('component-dialog-body').textContent = document.getElementById('frequency-tip').textContent;
    dialog.querySelector('.dialog-references').hidden = true;
    dialog.querySelector('a').hidden = true;
    dialog.showModal();
  });
  document.getElementById('component-dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  return {render};
})();
