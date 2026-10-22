# RABTOR v1.9.11: security maintenance

Tanggal pemeriksaan: 22 Oktober 2026.

Basis source: paket v1.9.10 beserta source lengkap dan perubahan pendahulunya. Paket sumber yang tersedia tidak menyertakan `package-lock.json`; lockfile dari repo pengguna belum diperiksa.

## Temuan dan perubahan

| Temuan | Perubahan |
| --- | --- |
| Proyek belum menetapkan versi Node.js. Rilis keamanan 21 Oktober 2026 memperbaiki celah DNS, TLS, Brotli, HTTP, dan fitur runtime lainnya. | `.node-version` dan `.nvmrc` menetapkan `24.22.1`. `engines.node` dan pemeriksaan runtime menerima mulai `22.23.4`, `24.22.1`, atau `26.12.1` pada major yang sama. Versi ganjil, versi lama, dan prerelease ditolak. |
| Override lama memaksa seluruh Undici ke `7.29.1`, yang termasuk versi terdampak advisory Oktober 2026. | Override hanya mengganti Undici 7 sebelum `7.30.1` dengan `7.30.1`. Override tidak menurunkan versi lebih baru atau mengganti major lain. |
| Wrangler memakai rentang `^4.0.0`; paket sumber tidak memiliki lockfile yang dapat diperiksa. | Wrangler ditetapkan ke `4.151.3`. Source Miniflare terkini menggunakan Sharp `0.35.5`, versi perbaikan librsvg. Hasil resolusi npm tetap perlu dibuktikan melalui instalasi dan audit. |
| Lockfile lama dapat tetap memuat versi Undici atau Sharp yang rentan. | Pemeriksaan baru menelusuri seluruh entri `packages`, termasuk dependensi bersarang, dan menolak versi di bawah batas perbaikan. Lockfile yang belum tersedia atau belum sesuai manifest juga ditolak. |
| Deploy sebelumnya tidak menjalankan audit npm secara otomatis. | `predeploy` menjalankan verifikasi dan audit seluruh dependensi dengan batas `low` sebelum upload. Dependabot diubah menjadi mingguan. |

Pemeriksaan lockfile mencakup minimum Undici `6.29.1`, `7.30.1`, dan `8.12.2`, serta Sharp `0.35.5`. Ini merupakan pemeriksaan advisory tertentu, bukan pengganti `npm audit` atau jaminan bahwa seluruh komponen bebas celah. Override npm juga tidak memperbarui library yang sudah dibundel ke dalam executable; Node.js harus diperbarui melalui instalasi resminya.

Frontend berjalan di browser; API menggunakan Pages Functions pada runtime Cloudflare Workers. Node.js dalam source ini digunakan untuk pengembangan, pengujian, dan deployment. Temuan pada Node.js lokal tidak otomatis membuktikan bahwa endpoint produksi Cloudflare terdampak dengan cara yang sama.

## Pengujian yang selesai

| Pemeriksaan | Hasil |
| --- | --- |
| `npm test` pada Node.js `24.19.0` yang tersedia di lingkungan pengerjaan | Lulus: data 398 rute, seed, API, CSP, metadata, tautan lokal, UI, ekspor, print, validasi form, penyimpanan draf, dan pemberitahuan privasi. |
| Regresi kebijakan keamanan | Lulus: batas versi Node yang diperbaiki, penolakan versi lama/prerelease, serta lockfile kosong, lama, dan dependensi bersarang yang rentan. |
| CLI pemeriksaan runtime | Berhasil menolak Node.js `24.19.0` dan memberikan versi pengganti. |
| CLI pemeriksaan lockfile | Berhasil menolak lockfile yang belum tersedia dan meminta `npm install`. |
| `node scripts/security-check.mjs` | Lulus: pemindaian pola secret yang disediakan proyek dan pemeriksaan inline asset/CSP. Ini bukan pemindaian seluruh jenis secret atau riwayat Git. |
| Pemeriksaan sintaks tiga modul baru | Lulus melalui `node --check`. |
| Server QA lokal | HTTP 200 pada `/`, `/privacy/`, `/terms/`, `/whats-new/`, `/api/years`, dan `/api/sbm/2026`. Empat halaman publik menampilkan versi `1.9.11`. |
| Perbandingan aset dengan v1.9.10 | Seluruh file `public/assets` identik secara byte. Budget aset statis yang diperiksa tetap sekitar 93 KB. |

Regresi antarmuka menjalankan DOM simulasi: pilihan rute dan peserta mengubah rincian, pengaturan kamar mengubah jumlah kamar, input tidak valid membatasi ekspor, Clear/Undo memulihkan draf, dialog info membuka/menutup, dan pemberitahuan privasi menyimpan pilihan. Pengujian ini tidak menggantikan pemeriksaan visual browser atau pengujian langsung di Excel/Word.

## Batas verifikasi

- Instalasi npm mendapat HTTP `403 Forbidden` ketika mengambil Wrangler dari registry. Lockfile nyata tidak berhasil dibuat atau diperbarui di lingkungan ini.
- `npm run security:audit` berhenti dengan `ENOLOCK`. Tidak ada klaim bahwa hasil audit menunjukkan nol vulnerability.
- `npm run verify` berhenti pada pemeriksaan Node.js karena runtime lingkungan masih `24.19.0`. Penolakan ini sesuai kebijakan baru; verifikasi penuh di Node.js yang sudah diperbarui belum selesai.
- Wrangler baru, Miniflare, native dependency, serta deploy Cloudflare belum dijalankan. Tidak ada perubahan yang diunggah ke situs produksi.
- Browser Chromium tidak tersedia di lingkungan pengerjaan. Pemeriksaan UI menggunakan tes otomatis, inspeksi perubahan source, dan server QA.

## Penerapan

1. Timpa file patch ke path yang sama pada repo v1.9.10. Pertahankan konfigurasi D1 produksi milik pengguna.
2. Perbarui Node.js ke `24.22.1`, lalu buka terminal baru. Jika memakai nvm: `nvm install 24.22.1` dan `nvm use 24.22.1`.
3. Jalankan `node --version`, `npm install`, `npm run verify`, dan `npm run security:audit`. Jangan lanjut deploy jika salah satu pemeriksaan tersebut gagal.
4. Commit `package-lock.json` hasil instalasi bersama perubahan source. Instalasi berikutnya menggunakan `npm ci`.
5. Pada Cloudflare Pages, selaraskan `NODE_VERSION` Production dan Preview ke `24.22.1` jika ada override dashboard. Build command: `npm run build`; output: `public`. Build menjalankan verifikasi dan audit npm.
6. Deploy melalui integrasi Git yang sudah dipakai atau `npm run deploy`. Patch ini tidak memerlukan migrasi atau seed ulang D1.

## Gate antislop untuk cakupan patch

- R-02 PASS: teks rilis menggunakan satu kalimat pendek tanpa em dash atau klaim keamanan mutlak.
- R-03, R-25, R-32, R-34 PASS untuk cakupan perubahan: CSS dan kode interaksi identik dengan v1.9.10; pemeriksaan CSS mobile, kontras token utama, dan perilaku form tetap lulus.
- R-17, R-18, R-23, R-36, R-38 PASS: tidak menambah statistik, testimonial, atau aset visual; versi dan sumber advisory dicantumkan; batas pengujian ditulis.
- R-24, R-26, R-27, R-28 PASS untuk cakupan perubahan: tidak menambah kontrol atau navigasi; pemeriksaan tautan dan regresi perilaku aplikasi lulus.
- R-33 PASS: perubahan source ditulis langsung; tidak ada script patch yang dijalankan oleh aplikasi.
- R-35 PASS untuk pengujian yang dinyatakan: suite aplikasi dan kebijakan baru dijalankan, server QA diuji; browser visual dan verifikasi toolchain lengkap tetap dicatat sebagai belum selesai.
- Purpose-Gate PASS: tidak menambah teknik visual; style mengikuti `DESIGN.md`.
- Liveliness PASS untuk cakupan perubahan: mempertahankan ENERGY 1 / RHYTHM 1 / MOTION 1, identitas kalkulator fiskal, dan hierarki yang sudah ada.
- Craftsmanship dan Quality Locks PASS untuk cakupan perubahan: teks What's New hanya menyampaikan pemeliharaan; file aset identik; seluruh klaim pengujian memiliki hasil yang dicatat di atas.

## Sumber

- [Node.js: security releases, 21 Oktober 2026](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)
- [Node.js 24.22.1](https://nodejs.org/en/blog/release/v24.22.1)
- [Undici: TLS renegotiation denial of service, affected/patched versions](https://github.com/nodejs/undici/security/advisories/GHSA-qrxm-fqhp-jwvm)
- [Sharp: librsvg advisory dan versi perbaikan](https://github.com/advisories/GHSA-wq5f-xc86-pv6w)
- [Wrangler 4.151.3](https://github.com/cloudflare/workers-sdk/releases/tag/wrangler%404.151.3)
- [Source Miniflare, dependency Sharp](https://github.com/cloudflare/workers-sdk/blob/main/packages/miniflare/package.json)
- [Cloudflare Pages: pengaturan versi build](https://developers.cloudflare.com/pages/configuration/build-image/)
- [Cloudflare Workers: runtime](https://developers.cloudflare.com/workers/reference/how-workers-works/)
