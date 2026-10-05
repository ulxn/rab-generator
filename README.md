# RABTOR: Cloudflare Pages + D1

Target produksi: `https://rab-generator.pages.dev`

## Rilis v1.9.10

- Ikon info di ponsel dan perangkat sentuh membuka dialog, tanpa tooltip yang terpotong.
- Judul pratinjau sosial, skip link, dan tata letak pemberitahuan privasi di ponsel diperbaiki.

Untuk rilis berikutnya, ubah isi halaman `/whats-new/` ke versi terbaru, bukan menambah riwayat rilis. Samakan versi di `package.json`, footer semua halaman, dan parameter versi aset yang berubah. Perbarui `sitemap.xml` jika halaman publik berubah. Pemeriksaan rujukan tarif tetap dilakukan terhadap PMK dan pengelola keuangan; tooltip hanya memberi konteks singkat.

Untuk update situs yang sudah live, timpa hanya file dari ZIP perubahan ke path yang sama di repo. Jalankan `npm run verify`, lalu `npm run db:remote` agar migrasi kolom hotel Eselon II/I dan seed TA 2026 terpasang **sebelum** `npm run deploy`. Backup D1 sebelum migrasi produksi. Migrasi ini menambah kolom, bukan menghapus tarif lama.

> Saat mengganti source pada project yang sudah terhubung ke D1, pertahankan `database_id` production milikmu di `wrangler.jsonc`. Nilai tersebut bukan secret, tetapi ZIP ini memakai placeholder agar tidak salah menunjuk database.

## Deploy pertama

1. `npm ci`
2. `npx wrangler login`
3. `npx wrangler d1 create rab-generator-sbm`
4. Salin `database_id` hasil langkah 3 ke `wrangler.jsonc`.
5. `npm run db:remote`
6. `npx wrangler pages project create rab-generator --production-branch=main`
7. `npm run deploy`

## Security

- Frontend memakai CSP ketat; CSS dan JavaScript tidak lagi inline.
- Endpoint API hanya menerima `GET`/`HEAD`, memakai query terparameterisasi, validasi tahun, respons error generik, dan tidak membuka CORS lintas origin.
- Pages mengirim HSTS, anti-frame, `nosniff`, referrer policy, dan permissions policy.
- Jalankan `npm run verify` sebelum deploy dan `npm run security:audit` setelah `npm install`.
- Jika project memakai GitHub, Dependabot sudah dikonfigurasi di `.github/dependabot.yml`.
- Tidak ada autentikasi, cookie aplikasi, password, data pengguna, atau upload file pada aplikasi ini; kontrol untuk fitur-fitur tersebut sengaja tidak ditambahkan.

## Analytics dan performance

Cloudflare Web Analytics dipilih karena ringan dan tidak memakai cookie atau penyimpanan lokal untuk metrik. Setelah deploy, aktifkan sekali melalui **Cloudflare Dashboard > Workers & Pages > rab-generator > Metrics > Enable Web Analytics**, lalu lakukan deployment berikutnya. CSP sudah mengizinkan beacon resmi Cloudflare.

`npm run verify` memeriksa metadata, internal link, kebijakan alt text, sitemap, robots, halaman 404, breakpoint mobile, contrast token utama, dimensi/ukuran social preview, serta budget aset statis. Setelah analytics aktif, gunakan panel Web Analytics untuk memantau Core Web Vitals dari traffic nyata.

## Menambah SBM tahun baru

1. Salin `data/sbm-2026.json` menjadi `data/sbm-TAHUN.json`, lalu ganti tahun, regulasi, dan seluruh tarif/rute berdasarkan PMK baru. Tarif hotel per provinsi wajib empat angka berurutan: Gol. IV, Gol. I/II/III, Eselon II, Eselon I.
2. Jalankan `node scripts/generate-seed.mjs data/sbm-TAHUN.json seed/TAHUN.sql`.
3. Validasi lokal: `npm run db:local` lalu `npm run test`.
4. Backup database: `npx wrangler d1 export rab-generator-sbm --remote --output backup-before-TAHUN.sql`.
5. Import: `npx wrangler d1 execute rab-generator-sbm --remote --file=seed/TAHUN.sql`.
6. Deploy ulang: `npm run deploy`.

Endpoint publik hanya baca: `/api/years` dan `/api/sbm/:year`. Tidak ada endpoint tulis; pembaruan dilakukan lewat file tervalidasi dan Wrangler.
