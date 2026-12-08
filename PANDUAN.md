# Panduan transITS (step by step)

Proyek ini berisi **3 web terpisah** yang memakai **1 database yang sama**:

| Web | Untuk siapa | Folder | Alamat saat dicoba di laptop |
|---|---|---|---|
| **Penumpang** | Mahasiswa/sivitas yang mau naik | `apps/penumpang` | http://localhost:5173 |
| **Pengemudi ITS Ride** | Pengemudi motor | `apps/pengemudi-ride` | http://localhost:5174 |
| **Pengemudi BuggyCar** | Pengemudi shuttle | `apps/pengemudi-shuttle` | http://localhost:5175 |

Cara kerjanya, dalam bahasa sederhana:

- **Supabase** = "gudang data" online. Isinya akun, pesanan, dan posisi GPS pengemudi. Gratis.
- Saat penumpang memesan, pesanannya masuk ke Supabase. Web pengemudi langsung melihatnya (**realtime**, tanpa perlu refresh).
- HP pengemudi mengirim **posisi GPS** setiap beberapa detik. Penumpang melihat motor/BuggyCar bergerak di peta.
- **Vercel** = tempat menaruh web supaya bisa dibuka siapa saja lewat link (bukan cuma `localhost`). Gratis.

---

## Langkah 0 — Siapkan alat (sekali saja)

1. Install **Node.js** versi LTS dari https://nodejs.org (klik Next sampai selesai).
2. Install **Git** dari https://git-scm.com.
3. Punya akun **GitHub** (https://github.com), **Supabase** (https://supabase.com), dan **Vercel** (https://vercel.com). Daftar di Supabase dan Vercel bisa langsung "Continue with GitHub".

## Langkah 1 — Buka proyek di Cursor

1. Di Cursor: **File → Open Folder** → pilih folder `transits`.
2. Buka terminal di Cursor: menu **Terminal → New Terminal**.
3. Ketik perintah ini lalu Enter (mengunduh bahan-bahan yang dibutuhkan):
   ```
   npm install
   ```

## Langkah 2 — Buat database di Supabase

1. Masuk ke https://supabase.com/dashboard → **New project**.
   - Name: `transits`
   - Database password: buat sendiri lalu **simpan**
   - Region: **Southeast Asia (Singapore)**
2. Tunggu ± 2 menit sampai project siap.
3. Di menu kiri klik **SQL Editor** → **New query**.
4. Buka file `supabase/schema.sql` di Cursor, **salin semua isinya**, tempel di SQL Editor, lalu klik **Run**.
   Kalau muncul "Success. No rows returned", berarti tabel sudah jadi.
5. Cek di menu **Table Editor**. Harus ada tabel `profiles`, `shelters`, `places`, `ride_orders`, `shuttle_requests`, `driver_status`, dan `ride_rejections`.

## Langkah 3 — Sambungkan web ke database

1. Di Supabase klik **Project Settings** (ikon gerigi) → **API** (atau **Data API**).
2. Salin dua hal: **Project URL** dan **anon public key**.
3. Di Cursor, salin file `.env.example`, lalu ganti namanya menjadi `.env` (letaknya tetap di folder utama `transits`).
4. Isi `.env` seperti ini (pakai punyamu):
   ```
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIs...
   ```
   > File `.env` **tidak ikut** ke GitHub, jadi kuncimu aman.

## Langkah 4 — Atur login di Supabase

1. **Authentication → Sign In / Providers → Email**:
   - Selama masih uji coba, **matikan "Confirm email"** supaya bisa langsung masuk tanpa membuka email.
   - Nanti saat sudah dipakai sungguhan, nyalakan lagi.
2. **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173` (nanti diganti link Vercel, lihat Langkah 8).
   - **Redirect URLs**: tambahkan ketiganya:
     `http://localhost:5173`, `http://localhost:5174`, `http://localhost:5175`

## Langkah 5 — Jalankan di laptop

Di terminal Cursor:

```
npm run dev
```

Ketiga web langsung menyala bersamaan. Buka:

- Penumpang → http://localhost:5173
- Pengemudi ITS Ride → http://localhost:5174
- Pengemudi BuggyCar → http://localhost:5175

Untuk menghentikan, tekan `Ctrl + C` di terminal.
Kalau cuma mau menyalakan satu web: `npm run dev:penumpang`, `npm run dev:ride`, atau `npm run dev:shuttle`.

## Langkah 6 — Buat akun & setujui pengemudi

**Cara cepat untuk demo:** buka Supabase > **SQL Editor** > **New query**, tempel isi file `supabase/akun-demo.sql`, lalu klik **Run**. Ini membuat 3 akun contoh yang langsung aktif (penumpang, pengemudi Ride, pengemudi BuggyCar). Setelah itu, di halaman login tiap web cukup klik **"Masuk pakai akun demo"**. Tombol ini bisa disembunyikan lewat `DEMO_AKTIF = false` di `shared/demo.js`.


1. Buka web **Penumpang** → **Buat akun**. Akun penumpang langsung aktif.
2. Buka web **Pengemudi ITS Ride** → **Buat akun** pakai **email lain**. Akan muncul tulisan "Menunggu persetujuan".
3. **Menyetujui pengemudi** (kamu sebagai admin):
   Supabase → **Table Editor → profiles** → cari baris pengemudi tersebut → ubah kolom `approved` jadi **true** → **Save**.
4. Kembali ke web pengemudi → tekan **Cek lagi**. Sekarang sudah bisa dipakai.
5. Lakukan hal yang sama untuk **Pengemudi BuggyCar**.

> Satu email = satu peran. Pakai email berbeda untuk penumpang dan tiap pengemudi.

## Langkah 7 — Coba alurnya

**ITS Ride**
1. Web pengemudi ride: nyalakan saklar **Online** dan izinkan akses lokasi.
2. Web penumpang: menu **Ride** → ketuk peta untuk titik A (jemput) dan B (tujuan), atau pilih tempat → **Pesan ITS Ride**.
3. Pesanan langsung muncul di web pengemudi (HP pengemudi bergetar) → **Terima**.
4. Di web penumpang, status berubah otomatis dan motor terlihat bergerak di peta.
5. Pengemudi menekan **Sudah tiba** → **Mulai perjalanan** → **Selesaikan perjalanan**.

**ITS Shuttle**
1. Web pengemudi BuggyCar: nyalakan **BuggyCar beroperasi**.
2. Web penumpang: menu **Shuttle** → BuggyCar terlihat di peta → ketuk shelter → **Minta jemput di sini**.
3. Pengemudi BuggyCar: menu **Permintaan** → **Akui** → **Dijemput**.

> Tips: buka web pengemudi di HP dan web penumpang di laptop (atau di jendela Incognito) supaya bisa dicoba bersamaan.

## Langkah 8 — Online-kan dengan link sendiri (Vercel)

### 8a. Upload ke GitHub
1. Di GitHub buat repository baru, misalnya `transits` (boleh **Private**).
2. Di terminal Cursor (ganti `USERNAME`):
   ```
   git init
   git add .
   git commit -m "transITS pertama"
   git branch -M main
   git remote add origin https://github.com/USERNAME/transits.git
   git push -u origin main
   ```

### 8b. Buat 3 project di Vercel (satu repo, tiga link)
Ulangi langkah ini **3 kali**, sekali untuk setiap web:

1. https://vercel.com/new → pilih repo `transits` → **Import**.
2. Isi **Project Name** dan **Build and Output Settings** sesuai tabel:

| Project Name | Build Command | Output Directory |
|---|---|---|
| `transits-penumpang` | `npm run build:penumpang` | `apps/penumpang/dist` |
| `transits-ride` | `npm run build:ride` | `apps/pengemudi-ride/dist` |
| `transits-buggy` | `npm run build:shuttle` | `apps/pengemudi-shuttle/dist` |

Link yang sudah online:
- Penumpang: https://transits-penumpang.vercel.app
- Pengemudi ITS Ride: https://transits-ride.vercel.app
- Pengemudi BuggyCar: https://transits-buggy.vercel.app

   - Framework Preset: **Other**
   - Root Directory: biarkan kosong (folder utama)
3. Buka **Environment Variables**, tambahkan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (isinya sama dengan `.env`).
4. Klik **Deploy**. Setelah selesai, kamu dapat link seperti `https://transits-penumpang.vercel.app`.

### 8c. Daftarkan link baru di Supabase
Supabase → **Authentication → URL Configuration**:
- **Site URL**: link web penumpang dari Vercel.
- **Redirect URLs**: tambahkan ketiga link Vercel.

Selesai. Setiap kali kamu `git push`, Vercel otomatis memperbarui ketiga web.

> GPS hanya bisa dipakai di `localhost` atau link `https://`. Link Vercel sudah `https`, jadi aman.

---

## Yang perlu kamu cek atau ubah

| Hal | Di mana | Catatan |
|---|---|---|
| **Koordinat shelter & tempat** | bagian 9 di `supabase/schema.sql`, atau langsung di Table Editor `shelters` / `places` | **Masih perkiraan.** Cek di Google Maps: klik kanan titik yang benar → klik angka koordinatnya (otomatis tersalin). Angka pertama = `lat`, angka kedua = `lng`. |
| **Rumus tarif** | fungsi `fare_for` di `schema.sql` **dan** `estimasiTarif` di `shared/geo.js` | Sekarang: Rp3.000 + Rp2.500/km, minimal Rp5.000. Ubah di **dua tempat itu** supaya angkanya sama. |
| **Warna** | bagian atas `shared/ui.css` (`--navy`, dst.) | |
| **Logo** | fungsi `logo()` di `shared/ui.js` dan `apps/*/public/favicon.svg` | |

## Isi folder (biar tidak bingung)

```
transits/
├─ PANDUAN.md              ← file ini
├─ .env.example            ← contoh isi .env
├─ package.json            ← daftar perintah (npm run ...)
├─ supabase/schema.sql     ← seluruh database: tabel, keamanan, data awal
├─ shared/                 ← kode yang dipakai bersama ketiga web
│   ├─ ui.css              ← tampilan, warna, animasi
│   ├─ ui.js               ← ikon, logo, tombol, notifikasi, navigasi
│   ├─ auth.js             ← masuk, daftar, lupa sandi
│   ├─ map.js / geo.js     ← peta, GPS, jarak, tarif
│   ├─ presence.js         ← status online & kirim GPS pengemudi
│   └─ profil.js           ← halaman profil
└─ apps/
    ├─ penumpang/          ← web Penumpang
    ├─ pengemudi-ride/     ← web Pengemudi ITS Ride
    └─ pengemudi-shuttle/  ← web Pengemudi BuggyCar
```

## Kalau ada masalah

| Masalah | Solusi |
|---|---|
| Tulisan "Database belum tersambung" | File `.env` belum ada atau salah isi. Setelah diperbaiki, hentikan (`Ctrl+C`) lalu `npm run dev` lagi. |
| "Email atau kata sandi salah" padahal benar | Mungkin email belum dikonfirmasi. Matikan "Confirm email" (Langkah 4). |
| Pengemudi tertahan di "Menunggu persetujuan" | Ubah `approved` jadi `true` di tabel `profiles`. |
| "Akun ini terdaftar sebagai…" | Kamu masuk ke web yang salah. Satu email hanya untuk satu peran. |
| Pesanan tidak muncul di pengemudi | Pastikan saklar **Online** menyala dan izin lokasi diberikan. |
| Lokasi tidak terdeteksi | Izinkan akses lokasi di browser dan nyalakan GPS HP. |
| Peta abu-abu / kosong | Cek koneksi internet; peta diambil dari OpenStreetMap. |
