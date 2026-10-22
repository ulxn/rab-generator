# RABTOR: Cloudflare Pages + D1

Target produksi: `https://rab-generator.pages.dev`

## Rilis v1.9.11

- Node.js dipatok ke `24.22.1` melalui `.node-version` dan `.nvmrc`. Batas versi yang diterima mengikuti rilis keamanan 21 Oktober 2026: `22.23.4`, `24.22.1`, atau `26.12.1`, termasuk rilis stabil lebih baru pada major yang sama.
- Wrangler diperbarui ke `4.151.3`. Override Undici hanya berlaku pada versi 7 yang lebih lama dari `7.30.1`, sehingga tidak mengganti major dependensi lain.
- Instalasi, pengembangan lokal, dan perintah database memeriksa versi Node.js. Deploy menjalankan verifikasi dan audit npm sebelum mengunggah aplikasi.
- Pemeriksaan lockfile menolak Undici dan Sharp yang masih berada di bawah batas perbaikan keamanan. Dependabot memeriksa pembaruan setiap minggu.

Catatan perubahan, sumber advisory, hasil pengujian, dan batas verifikasi ada di `SECURITY_UPDATE.md`.

Untuk rilis berikutnya, ubah isi halaman `/whats-new/` ke versi terbaru, bukan menambah riwayat rilis. Samakan versi di `package.json`, footer semua halaman, dan parameter versi aset yang berubah. Perbarui `sitemap.xml` jika halaman publik berubah. Pemeriksaan rujukan tarif tetap dilakukan terhadap PMK dan pengelola keuangan; tooltip hanya memberi konteks singkat.

Untuk update v1.9.11, timpa file dari ZIP perubahan ke path yang sama di repo. Perbarui Node.js terlebih dahulu dan buka terminal baru, lalu jalankan:

```bash
node --version
npm install
npm run verify
npm run security:audit
```

`npm install` memperbarui `package-lock.json` yang sudah ada, atau membuatnya jika belum tersedia. Simpan hasil lockfile ke Git. Gunakan `npm ci` untuk instalasi berikutnya dari lockfile yang sudah diselaraskan; jangan menghapus lockfile hanya untuk menghilangkan peringatan audit.

Pada Cloudflare Pages, set `NODE_VERSION` ke `24.22.1` pada environment Production dan Preview jika variabel tersebut sudah diatur. Versi di dashboard dapat mengambil prioritas atas berkas versi di repo. Gunakan `npm run build` sebagai build command dan `public` sebagai output directory. Perintah build menjalankan verifikasi dan audit npm. Untuk deploy melalui terminal, jalankan `npm run deploy`; pemeriksaan yang sama berjalan sebelum upload. Update keamanan ini tidak memerlukan migrasi atau impor ulang D1.

> Saat mengganti source pada project yang sudah terhubung ke D1, pertahankan `database_id` production milikmu di `wrangler.jsonc`. Nilai tersebut bukan secret, tetapi ZIP ini memakai placeholder agar tidak salah menunjuk database.

## Deploy pertama

1. Pasang Node.js `24.22.1` atau versi yang memenuhi `engines.node`. Jika memakai nvm, jalankan `nvm install 24.22.1` lalu `nvm use 24.22.1`.
2. Jalankan `npm ci` jika repo sudah memiliki lockfile yang sesuai. Jika belum, jalankan `npm install` dan commit `package-lock.json`.
3. `npx wrangler login`
4. `npx wrangler d1 create rab-generator-sbm`
5. Salin `database_id` hasil langkah 4 ke `wrangler.jsonc`.
6. `npm run db:remote`
7. `npx wrangler pages project create rab-generator --production-branch=main`
8. `npm run deploy`

## Security

- Frontend memakai CSP ketat; CSS dan JavaScript tidak lagi inline.
- Endpoint API hanya menerima `GET`/`HEAD`, memakai query terparameterisasi, validasi tahun, respons error generik, dan tidak membuka CORS lintas origin.
- Pages mengirim HSTS, anti-frame, `nosniff`, referrer policy, dan permissions policy.
- `npm run verify` memeriksa runtime, versi penting dalam lockfile, kode, serta perilaku aplikasi. `npm run security:audit` memeriksa seluruh dependensi, termasuk devDependencies, terhadap advisory npm dan gagal jika ada temuan pada tingkat low atau lebih tinggi.
- Memperbarui paket npm tidak memperbarui executable Node.js atau Undici bawaan Node.js. Perbarui instalasi Node.js pada setiap laptop, runner CI, dan lingkungan build yang dipakai.
- Frontend berjalan di browser dan API Pages Functions berjalan di runtime Cloudflare Workers. Node.js pada proyek ini digunakan untuk pengembangan, pengujian, dan deployment.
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
