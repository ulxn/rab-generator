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
      full:'Koordinasikan tarif manual dengan Pengelola Keuangan di Unit Kerja. Input per orang per satu arah/kali, bukan tarif resmi SBM. Perjalanan langsung dihitung dua kali (PP). Jika opsi via dipilih sesuai perjalanan sebenarnya, input hanya untuk Jakarta–penghubung, termasuk perpindahan yang diperlukan sampai awal segmen darat; segmen darat SBM dihitung terpisah. Untuk transfer bandara tujuan yang belum diatur, input hanya transfer tersebut dengan frekuensi yang dipilih. Jangan masukkan biaya segmen yang sudah dihitung.'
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
  let year = 2027;
  const source2026 = 'https://jdih.kemenkeu.go.id/dok/pmk-32-tahun-2025';
  const source2027 = 'https://perencanaan.uin-malang.ac.id/wp-content/uploads/2026/09/KMK-296-Tahun-2026-tentang-Rincian-Besaran-Biaya-Masukan-TA-2027.pdf';
  const references2027 = {
    flight:['6 - halaman 120','Lampiran II 6 - halaman 81–88'],
    airport:['5 - halaman 120','Lampiran II 5 - halaman 80'],
    ground:['2 - halaman 119','Lampiran II 2 - halaman 69–78'],
    nearby:['3 - halaman 119','Lampiran II 3 - halaman 79'],
    hotel:['27 - halaman 62–63','Lampiran I 27 - halaman 28'],
    daily:['25 - halaman 62','Lampiran I 25.1 - halaman 23']
  };
  function setYear(value) { year = value; }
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
    const reference = year === 2027 ? references2027[trigger.dataset.componentInfo] : [info.definition,info.tariff];
    document.getElementById('component-dialog-body').textContent = info.full + (year === 2027 && trigger.dataset.componentInfo === 'daily' ? ' KMK 296/2026 mengatur uang harian 60% ketika transpor lokal dibayar secara riil untuk perjalanan luar kota dengan lebih dari satu lokasi tujuan dalam kabupaten/kota yang sama. Skema 60% beserta transpor riil belum dihitung oleh aplikasi ini.' : '');
    document.getElementById('component-dialog-definition').textContent = reference?.[0]
      ? `Definisi: Penjelasan ${year === 2027 ? 'KMK 296/2026' : 'PMK 32/2025'} poin ${reference[0].replace(/^poin /,'')}.`
      : 'Definisi: catatan perhitungan RABTOR untuk rute manual.';
    document.getElementById('component-dialog-source').textContent = reference?.[1]
      ? `Tarif SBM TA ${year}: ${reference[1]}.`
      : 'Tarif SBM: rute langsung Jakarta ke tujuan belum tercantum; masukkan tarif yang disetujui pengelola keuangan.';
    dialog.querySelector('.dialog-references').hidden = false;
    dialog.querySelector('a').hidden = false;
    dialog.querySelector('a').href = year === 2027 ? source2027 : source2026;
    dialog.querySelector('a').textContent = year === 2027 ? 'Baca KMK 296/2026' : 'Baca PMK 32/2025';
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
  return {render, setYear};
})();
