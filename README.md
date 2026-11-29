# LaporWarga — Platform Pelaporan Masalah Publik Berbasis AI

LaporWarga adalah platform pelaporan masalah fasilitas & lingkungan publik untuk **Kabupaten Gresik, Jawa Timur** dengan triase foto otomatis menggunakan **Google Gemini**, routing dinas berbasis tabel kategori, serta dashboard penanganan untuk petugas dan admin dinas.

## Fitur Utama

### Aplikasi Warga (Mobile-first 375px + PWA)
- **Masuk via OTP**: Nomor HP Indonesia (`08...` / `+628...`), batas kirim ulang 60 detik, rotasi refresh token (`httpOnly` cookie).
- **Wizard Lapor 3 Langkah**:
  1. Unggah/ambil 1–3 foto dengan tips privasi (kompresi Sharp + hapus EXIF di server).
  2. Lokasi GPS otomatis, pin peta Leaflet yang dapat digeser, reverse geocoding ber-cache, chip deskripsi cepat, opsi lapor anonim, serta dukungan draf offline (IndexedDB).
  3. Triase AI Gemini: usulan kategori, urgensi, judul, ringkasan, dan dinas tujuan dari tabel routing, dengan opsi ubah per baris, varian confidence rendah, penolakan foto non-masalah (`422`), dan mode manual saat AI gagal (`502`).
- **Pelacakan & Interaksi**: Tiket unik `LW-YYYY-NNNNNN`, slider foto sebelum/sesudah, timeline status, dukungan idempoten, komentar publik, peta publik ber-cluster, dan notifikasi dalam aplikasi.

### Portal Admin & Petugas (Desktop 1440px)
- **Dashboard**: Kartu statistik, tren harian, donat per kategori, bar rata-rata waktu penyelesaian per dinas, peta sebaran, dan daftar laporan urgent.
- **Manajemen Laporan**: Filter multi-kriteria, paginasi server, aksi massal, ekspor CSV (UTF-8 BOM), dan toggle **Tabel / Kanban** (drag-and-drop).
- **Detail Laporan**: Koreksi hasil AI, penugasan dinas & petugas, mesin transisi status (wajib foto bukti `PROOF` untuk `SELESAI`, wajib alasan untuk `DITOLAK`), komentar internal/publik, log aktivitas, dan SLA.
- **Analitik & Master Data**: KPI, akurasi AI, kinerja dinas, manajemen petugas/dinas/kategori/pengguna, pengaturan sistem, serta job terjadwal pembersihan draf & pantauan SLA.

## Arsitektur & Stack

- **Monorepo**: npm workspaces (`server/`, `web/`)
- **Backend (`server/`)**: Node.js, Express, TypeScript, Prisma ORM, MySQL 8, Zod, Multer, Sharp, JWT, bcrypt, helmet, express-rate-limit, pino, node-cron, `@google/genai`
- **Frontend (`web/`)**: React 19, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, Zustand, React Hook Form + Zod, Leaflet + MarkerCluster, Recharts, PWA
- **Pengujian**: Vitest, Supertest, Playwright

## Cara Menjalankan (Lokal)

1. Salin `.env.example` menjadi `.env` di root dan sesuaikan nilainya (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`).
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan migrasi Prisma dan seed data Gresik:
   ```bash
   npx prisma migrate dev --schema=server/prisma/schema.prisma --name init
   npm run seed --workspace server
   ```
4. Jalankan server dan web bersamaan:
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:4000/api/v1/health`
   - Frontend Web Warga: `http://localhost:5173`
   - Portal Admin: `http://localhost:5173/admin/masuk`

## Cara Menjalankan dengan Docker

```bash
docker compose up --build -d
```
Layanan akan berjalan pada:
- Web (Nginx + reverse proxy `/api` & `/uploads`): `http://localhost`
- API Server: `http://localhost:4000/api/v1/health`
- MySQL 8: port `3306`

Untuk mengisi data awal Gresik ke container:
```bash
docker compose exec server npx prisma db push --schema=prisma/schema.prisma
```
*(atau jalankan `npm run seed --workspace server` ke `DATABASE_URL` container).*

## Variabel Lingkungan (`.env`)

| Variabel | Wajib | Deskripsi |
|---|---|---|
| `NODE_ENV` | Ya | `development` \| `test` \| `production` |
| `PORT` | Ya | Port backend (default `4000`) |
| `CLIENT_ORIGIN` | Ya | Origin CORS frontend (mis. `http://localhost:5173`) |
| `DATABASE_URL` | Ya | Koneksi MySQL 8 (`mysql://user:pass@host:3306/laporwarga`) |
| `JWT_ACCESS_SECRET` | Ya | Rahasia JWT access token (min 16 karakter) |
| `JWT_REFRESH_SECRET` | Ya | Rahasia refresh token |
| `OTP_PROVIDER` | Tidak | `console` (dev) \| `whatsapp` (prod) |
| `GEMINI_API_KEY` | Opsional | Kunci API Google Gemini (jika kosong, klien memakai mode manual) |
| `GEMINI_MODEL` | Opsional | Model Gemini multimodal (default `gemini-2.5-flash`) |
| `SEED_SUPERADMIN_EMAIL` | Saat seed | Email akun `SUPER_ADMIN` |
| `SEED_SUPERADMIN_PASSWORD` | Saat seed | Kata sandi akun `SUPER_ADMIN` |

## Kredensial Demo (Hasil Seed Gresik)

| Peran | Kredensial | Kata Sandi / OTP |
|---|---|---|
| `SUPER_ADMIN` | `admin@laporwarga.local` (atau sesuai `SEED_SUPERADMIN_EMAIL`) | Sesuai `SEED_SUPERADMIN_PASSWORD` |
| `ADMIN` (PUPR) | `admin.pupr@laporwarga.local` | `Password123!` |
| `OFFICER` (PUPR) | `petugas1.pupr@laporwarga.local` | `Password123!` |
| `CITIZEN` | `081234560001` s/d `081234560005` | Cek log server (mode `OTP_PROVIDER=console`) |

## Pengujian & Evaluasi AI

- **Lint & Typecheck**: `npm run lint && npm run typecheck`
- **Unit & Integration Test (Vitest + Supertest)**: `npm run test`
- **E2E Playwright (Flow 1 Warga 375px & Flow 2 Admin 1440px)**:
  ```bash
  npx playwright install chromium
  npm run test:e2e --workspace web
  ```
- **Evaluasi Akurasi AI**:
  Siapkan foto uji di `server/eval/` dan daftar label di `server/eval/ground-truth.csv`, lalu jalankan:
  ```bash
  npm run eval:ai --workspace server
  ```

## Panduan Deploy Produksi (VPS / Cloud)

1. **HTTPS**: Gunakan reverse proxy Nginx/Caddy di depan container `web` dengan sertifikat Let's Encrypt (`certbot --nginx -d domainanda.id`).
2. **Keamanan**: Pastikan `NODE_ENV=production`, ganti seluruh secret JWT & password database dengan nilai acak kuat, dan jangan pernah mengekspos `GEMINI_API_KEY` ke frontend.
3. **Cadangan Database Harian (Cron di VPS)**:
   ```cron
   0 2 * * * docker exec laporwarga-mysql-1 mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" laporwarga | gzip > /backups/laporwarga-$(date +\%F).sql.gz
   ```
