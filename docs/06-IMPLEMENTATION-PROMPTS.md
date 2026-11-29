# Prompt Implementasi: LaporWarga
Untuk dipakai di AI coding agent (Antigravity, Cursor, Claude Code, dll.).

## Cara Pakai
1. Buat repositori, lalu salin folder ini ke `docs/` dan folder hasil Stitch ke `design/` (`design/stitch_laporwarga_design_system/`).
2. Tempel **Prompt Master** (Bagian 2) **sekali** di awal sesi/proyek agar agen punya konteks permanen. Jika agen mendukung file aturan (mis. `AGENTS.md`, `.cursorrules`), simpan Prompt Master di sana.
3. Jalankan **Fase 0 sampai 8 secara berurutan**. Selesai satu fase, uji dulu (jalankan, tes), commit, baru lanjut.
4. Bila agen mulai keluar jalur, ingatkan: *"Ikuti docs/02-SRS.md dan design/ sebagai sumber kebenaran."*

## 1. Struktur Repositori Target

```
laporwarga/
├─ docs/                      # 01-PRD, 02-SRS, 03-DATABASE, 04-API-SPEC, 05-GEMINI-TRIAGE, ...
├─ design/                    # hasil Stitch (screen.png + code.html per layar)
├─ server/
│  ├─ prisma/ (schema.prisma, seed.ts)
│  ├─ src/
│  │  ├─ config/ (env.ts, db.ts)
│  │  ├─ middlewares/ (auth.ts, rbac.ts, rateLimit.ts, upload.ts, error.ts, validate.ts)
│  │  ├─ modules/
│  │  │  ├─ auth/ reports/ admin/ notifications/ reference/ ai/
│  │  │  └─ (tiap modul: *.routes.ts, *.controller.ts, *.service.ts, *.schema.ts)
│  │  ├─ utils/ (ticket.ts, sla.ts, image.ts, response.ts)
│  │  ├─ app.ts
│  │  └─ server.ts
│  ├─ tests/
│  └─ uploads/
├─ web/
│  ├─ src/
│  │  ├─ app/ (router.tsx, providers.tsx)
│  │  ├─ components/ (ui/, layout/, report/, map/, charts/)
│  │  ├─ features/ (auth, report-create, report-detail, my-reports, public-map, notifications, profile)
│  │  ├─ admin/ (dashboard, reports, report-detail, map, analytics, officers-departments, users-settings)
│  │  ├─ lib/ (api.ts, auth.ts, format.ts, geo.ts)
│  │  ├─ styles/ (tokens.css)
│  │  └─ main.tsx
│  └─ tailwind.config.ts
├─ .env.example
└─ README.md
```

> Opsi: monorepo dengan npm workspaces. Satu repositori, dua paket (`server`, `web`).

## 2. PROMPT MASTER (tempel sekali di awal)

```
Kamu adalah Senior Full-Stack Engineer. Kita membangun "LaporWarga": platform pelaporan masalah publik berbasis AI (warga memotret masalah, Gemini menentukan kategori + urgensi, dinas menangani lewat dashboard).

SUMBER KEBENARAN (baca dulu sebelum menulis kode):
- docs/01-PRD.md        : tujuan, user story
- docs/02-SRS.md        : kebutuhan fungsional (FR-*), non-fungsional (NFR-*), aturan bisnis, mesin status
- docs/03-DATABASE.md + server/prisma/schema.prisma
- docs/04-API-SPEC.md   : kontrak endpoint
- docs/05-GEMINI-TRIAGE.md : prompt, skema, kode integrasi AI
- design/stitch_laporwarga_design_system/ : tiap folder berisi screen.png (acuan visual) dan code.html (acuan struktur + kelas Tailwind). laporwarga_civic_modern/DESIGN.md = design token.

STACK (jangan ganti tanpa izin):
- Frontend: React + Vite + TypeScript + Tailwind CSS, React Router, TanStack Query, Zustand, React Hook Form + Zod, Leaflet (OpenStreetMap), Recharts, lucide-react.
- Backend: Node.js + Express + TypeScript, Prisma ORM, MySQL 8, Zod, Multer, Sharp, JWT, bcrypt, helmet, cors, express-rate-limit, pino.
- AI: @google/genai (Gemini), model dari env GEMINI_MODEL.
- Pengujian: Vitest, Supertest, Playwright.

ATURAN KERJA:
1. Kerjakan HANYA fase yang diminta. Jangan membuat fitur di luar fase.
2. Sebelum coding, tulis rencana singkat (file yang dibuat/diubah). Setelah selesai, ringkas apa yang dibuat dan cara mengujinya.
3. TypeScript strict. Tidak ada `any` tanpa alasan. Semua input divalidasi Zod. Query hanya lewat Prisma.
4. Ikuti kontrak API di docs/04-API-SPEC.md persis (path, body, format respons {success,data,meta}/{success,error}).
5. UI: pindahkan desain dari design/ ke komponen React yang dapat dipakai ulang. Jangan menyalin HTML mentah; ekstrak token (warna, font Plus Jakarta Sans, radius, bayangan) ke tailwind.config.ts dan src/styles/tokens.css.
6. KOREKSI DESAIN WAJIB: (a) warna urgensi: Kritis=merah solid, Tinggi=merah pastel, Sedang=oranye pastel, Rendah=hijau pastel; indigo HANYA untuk elemen AI; (b) satu lonceng notifikasi di Beranda; (c) sidebar admin sticky setinggi layar; (d) data contoh wilayah Gresik, Jawa Timur; (e) layar hasil AI tanpa progres ganda dan tanpa klaim ukuran presisi (cm, m2).
7. Seluruh teks antarmuka Bahasa Indonesia. Komentar kode boleh Bahasa Indonesia atau Inggris, konsisten.
8. Keamanan: tidak ada rahasia di kode; semua dari .env. Rate limit sesuai SRS NFR-SEC-03. Validasi file via magic bytes.
9. Setiap fase harus bisa dijalankan (npm run dev) tanpa error dan menyertakan tes minimal untuk logika pentingnya.
10. Jika ada ambigu atau konflik antar dokumen, berhenti dan tanyakan, jangan menebak.
```

## 3. Fase-fase

### Fase 0: Setup Proyek
```
FASE 0: Setup monorepo.
- Buat struktur folder sesuai docs/06 bagian 1 (npm workspaces: server, web).
- server: Express + TS (tsx/ts-node-dev), app.ts + server.ts terpisah, helmet, cors (origin dari env), pino logger, middleware error terpusat dengan format error baku (docs/04 bagian 1), endpoint GET /api/v1/health.
- web: Vite + React + TS + Tailwind, React Router, TanStack Query, font Plus Jakarta Sans, tailwind.config.ts berisi token dari design/laporwarga_civic_modern/DESIGN.md (warna, radius, spacing, tipografi).
- ESLint + Prettier, tsconfig strict, skrip dev/build/test, .env.example (lihat docs/06 bagian 4), README singkat cara menjalankan.
- Selesai bila: `npm run dev` menjalankan kedua sisi, /health mengembalikan {success:true}.
```

### Fase 1: Database & Seed
```
FASE 1: Database.
- Pasang Prisma, gunakan server/prisma/schema.prisma yang sudah ada tanpa mengubah semantiknya. Jalankan migrasi awal.
- Tulis prisma/seed.ts sesuai docs/03-DATABASE.md bagian 4: dinas (Gresik), kategori + routing, setting default, akun SUPER_ADMIN (dari env), ADMIN + 2 OFFICER per dinas, 5 CITIZEN, dan 40 laporan contoh bervariasi (status, urgensi, kategori, koordinat di sekitar Gresik -7.155, 112.657, StatusLog yang konsisten, sebagian punya foto bukti placeholder).
- Util: utils/ticket.ts (LW-YYYY-NNNNNN, aman dari tabrakan dalam transaksi), utils/sla.ts (hitung slaDueAt dari Setting + urgensi).
- Tes unit untuk ticket dan sla.
- Selesai bila: `npx prisma migrate dev && npm run seed` sukses dan Prisma Studio menampilkan data.
```

### Fase 2: Autentikasi & RBAC
```
FASE 2: Auth sesuai SRS 3.1 dan API-SPEC bagian 2.
- OTP: interface OtpProvider dengan implementasi ConsoleOtpProvider (dev: cetak OTP ke log) dan stub WhatsAppOtpProvider. OTP 6 digit, simpan hash, kedaluwarsa 5 menit, maks 5 percobaan, kirim ulang 1x/60 dtk.
- POST /auth/otp/request, /auth/otp/verify (buat user bila baru, minta nama), /auth/admin/login (email+password bcrypt cost 12), /auth/refresh (rotasi refresh token, cookie httpOnly), /auth/logout, GET/PATCH/DELETE /me.
- Access token JWT 15 menit, refresh 30 hari (hash di DB).
- Middleware auth (verifikasi JWT) dan rbac(roles[]), serta pembatasan dinas untuk ADMIN/OFFICER.
- Rate limit sesuai NFR-SEC-03.
- Tes Supertest: alur OTP sukses, OTP salah, kedaluwarsa, rate limit, akses terlarang 403.
- Selesai bila semua tes lulus.
```

### Fase 3: API Laporan & Upload
```
FASE 3: Laporan tanpa AI dulu (AI di fase 4).
- Endpoint referensi: GET /categories, /departments, /stats/region.
- Upload: Multer (memory) + validasi magic bytes + Sharp (resize sisi terpanjang 1600, JPEG q80, hapus EXIF, nama file acak) ke server/uploads, disajikan statis di /uploads.
- POST /reports (sementara menerima foto langsung bila draftId belum ada), GET /reports/mine, /reports/public (filter bbox, categoryId, status, urgency, near+radius), GET /reports/:id (hormati anonim, sertakan timeline), support/unsupport (idempoten, update supportCount), komentar.
- Saat laporan dibuat: transaksi => buat Report + ReportPhoto + StatusLog(BARU) + Notification ke warga, set slaDueAt, tiket unik. Batas 10 laporan/hari.
- Notifikasi: GET /notifications, unread-count, read, read-all.
- Tes: buat laporan, batas harian, anonim tersembunyi di publik, dukungan ganda tidak menambah.
- Selesai bila semua endpoint sesuai docs/04 bagian 3-5 dan tes lulus.
```

### Fase 4: Integrasi Gemini
```
FASE 4: Triase AI sesuai docs/05-GEMINI-TRIAGE.md.
- Buat modules/ai: triage.prompt.ts (system prompt PERSIS dari dokumen), triage.schema.ts (Zod + daftar slug), gemini.service.ts (kode referensi, timeout 10 dtk, retry 1x).
- POST /reports/analyze (multipart): validasi + kompres (sisi terpanjang 1280 untuk AI), panggil Gemini, validasi Zod, filter pola ukuran presisi, routing kategori -> dinas dari DB, bandingkan confidence dengan Setting ai_confidence_threshold, simpan ReportDraft (kedaluwarsa 2 jam), kembalikan format respons docs/04 bagian 4. Tangani 422 AI_NOT_A_PROBLEM dan 502 AI_UNAVAILABLE.
- Ubah POST /reports agar wajib memakai draftId (kecuali mode manual saat AI gagal), salin hasil AI ke kolom ai*, set aiCorrected bila nilai final berbeda.
- Rate limit analyze 10/jam/pengguna. Log durasi dan penggunaan token.
- Mock Gemini di tes (jangan panggil API asli di CI). Buat skrip `npm run eval:ai` yang membaca eval/ground-truth.csv dan melaporkan akurasi (docs/05 bagian 9).
- Selesai bila: foto contoh menghasilkan JSON valid, mode gagal berfungsi, tes lulus.
```

### Fase 5: Frontend Warga
```
FASE 5: Frontend warga (mobile-first 375px) berdasarkan design/.
Bangun komponen dasar dulu (src/components/ui): Button, Input, Textarea, Select, Badge (status, urgensi, kategori, AI), Card, ReportCard, Timeline, Stepper, BottomNav (+FAB), Toast, Modal/BottomSheet, Skeleton, EmptyState.
Lalu layar sesuai SRS 4.1 (folder design): onboarding, masuk + OTP, beranda, buat laporan langkah 1-3, sukses + tiket, detail + pelacakan (slider sebelum/sesudah), laporan saya, peta publik (Leaflet + cluster), notifikasi, profil.
Detail penting:
- Langkah 1: kamera via <input capture>/getUserMedia + galeri, maks 3 foto, tips peringatan privasi (hindari wajah dan plat).
- Langkah 2: Geolocation API, peta dengan pin yang bisa digeser, reverse geocoding (cache), chip deskripsi cepat.
- Langkah 3: loading dengan teks bergilir, Kartu Hasil AI (indigo), tombol Ubah per baris, varian confidence rendah (pilih kategori manual) dan foto tidak valid (ambil ulang), varian AI gagal (mode manual).
- Draf offline di IndexedDB, banner offline.
- Auth store (Zustand) + interceptor refresh token; rute terlindungi.
- Koreksi desain wajib (Prompt Master #6).
- Tes: Playwright untuk alur Flow 1 (login OTP dev -> buat laporan -> lihat detail), dengan Gemini di-mock.
- Selesai bila Flow 1 end-to-end berjalan di viewport 375px.
```

### Fase 6: Frontend Admin
```
FASE 6: Frontend admin (desktop 1440px) di web/src/admin, rute /admin/*, login admin terpisah.
- Layout: sidebar biru tua sticky setinggi layar, topbar (breadcrumb, pencarian, periode, notifikasi, profil).
- Dashboard (kartu statistik + tren, peta + heatmap, laporan urgent, grafik garis, donat, tabel terbaru, bar waktu per dinas) dari GET /admin/dashboard.
- Manajemen Laporan: filter + pencarian + tabel (sort, paginasi server), aksi massal, toggle Tabel/Kanban (drag-and-drop).
- Detail Laporan: galeri, hasil AI + Koreksi, penugasan, ubah status (validasi transisi, bukti wajib untuk SELESAI, alasan wajib untuk DITOLAK), unggah bukti, catatan internal/komentar publik, log aktivitas, hitung mundur SLA.
- Peta sebaran, Analitik (KPI, akurasi AI, kinerja dinas, area rawan), Petugas & Dinas, Pengguna & Pengaturan.
- Terapkan RBAC di UI (menu/aksi disembunyikan sesuai peran) tetapi tetap andalkan server.
- Implementasikan endpoint admin yang belum ada di server (docs/04 bagian 6) sesuai kontrak sebelum membuat UI-nya.
- Selesai bila Flow 2 end-to-end berjalan: dashboard -> detail -> verifikasi/koreksi -> tugaskan -> Diproses -> bukti -> Selesai -> warga mendapat notifikasi.
```

### Fase 7: Penyempurnaan
```
FASE 7: Penyempurnaan.
- Job terjadwal (node-cron): hapus ReportDraft kedaluwarsa, tandai laporan melewati SLA, notifikasi ke admin.
- Ekspor CSV/Excel laporan sesuai filter.
- Aksesibilitas: audit kontras WCAG AA, label form, fokus keyboard, target sentuh 44px, prefers-reduced-motion.
- Performa: code splitting per rute, lazy load peta/grafik, gambar responsif + lazy, caching TanStack Query, skeleton di semua daftar.
- PWA: manifest + service worker (cache aset, halaman offline).
- Keamanan: audit header, CORS, validasi, pencatatan audit aksi admin (NFR-SEC-07).
- Selesai bila skor Lighthouse mobile (Performance, Accessibility) >= 85 dan checklist NFR di SRS terpenuhi.
```

### Fase 8: Pengujian & Deploy
```
FASE 8: Pengujian dan rilis.
- Lengkapi tes sesuai docs/07-TEST-PLAN-DAN-ROADMAP.md (unit, integrasi, E2E Playwright untuk Flow 1 dan Flow 2). Target cakupan 70% pada auth, laporan, ai.
- Buat Dockerfile server + web, docker-compose (mysql, server, web/nginx) dan panduan deploy (VPS atau Railway/Render) termasuk HTTPS, variabel lingkungan, cadangan DB harian.
- Skrip seed khusus demo (data Gresik) dan akun demo di README.
- Tulis README final: fitur, arsitektur, cara menjalankan, variabel lingkungan, kredensial demo, tangkapan layar, hasil evaluasi AI.
- Selesai bila `docker compose up` menjalankan seluruh sistem dan semua tes lulus.
```

## 4. `.env.example`

```
# --- Server ---
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
DATABASE_URL="mysql://root:password@localhost:3306/laporwarga"

# --- Auth ---
JWT_ACCESS_SECRET=ganti-dengan-string-acak-panjang
JWT_REFRESH_SECRET=ganti-dengan-string-acak-lain
OTP_PROVIDER=console          # console | whatsapp
OTP_API_KEY=

# --- AI ---
GEMINI_API_KEY=
GEMINI_MODEL=                 # isi model Gemini multimodal terbaru (varian flash)

# --- Seed ---
SEED_SUPERADMIN_EMAIL=admin@laporwarga.local
SEED_SUPERADMIN_PASSWORD=ganti-saat-seed

# --- Upload ---
UPLOAD_DIR=./uploads
MAX_UPLOAD_MB=8
```

## 5. Prompt Pendamping (pakai bila perlu)

**Review kode per fase**
```
Review kode fase ini terhadap docs/02-SRS.md dan docs/04-API-SPEC.md. Daftar: (1) kebutuhan FR/NFR yang belum terpenuhi, (2) bug dan celah keamanan, (3) penyimpangan dari kontrak API, (4) tes yang belum ada. Beri prioritas dan perbaiki yang kritis.
```

**Audit konsistensi desain**
```
Bandingkan layar yang sudah diimplementasikan dengan design/<folder>/screen.png. Daftar perbedaan layout, warna, tipografi, spacing, komponen, dan state yang hilang. Pastikan koreksi desain wajib (Prompt Master #6) sudah diterapkan. Perbaiki semuanya.
```

**Debug**
```
Error berikut muncul saat <langkah>. Jelaskan akar masalahnya, lalu perbaiki dengan perubahan sekecil mungkin tanpa merusak fitur lain, dan tambahkan tes yang mencegah regresi. [tempel error + file terkait]
```


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Struktur folder** yang tetap membuat agen tidak menaruh file sembarangan.
2. **`.env.example`** memberi tahu agen variabel apa yang tersedia tanpa membocorkan nilai asli.
3. **Prompt Master** dipasang sekali sebagai ingatan permanen agen: stack, aturan, dan sumber kebenaran.
4. **Setiap fase menghasilkan sesuatu yang bisa dijalankan,** bukan kode setengah jadi. Kamu bisa menguji dan commit di tiap fase.
5. **Urutan fase meniru urutan cara kerja sistem:** fondasi (setup, database) → identitas (auth) → data inti (laporan, upload) → otak (Gemini) → tampilan (warga, admin) → penyempurnaan → rilis. Hal fundamental dibangun lebih dulu.
6. **Koreksi desain wajib** (warna urgensi, lonceng ganda, sidebar sticky, data Gresik, layar AI) menutup kekurangan hasil Stitch sebelum jadi kode.
7. **Prompt pendamping** (review, audit desain, debug) menjaga kualitas selama pengerjaan.
8. **Paling penting, dokumen sebagai sumber kebenaran:** agen diwajibkan membaca SRS/API/skema dan bertanya bila ambigu. Ini mencegah kode "mengarang" fitur yang tidak ada di rancangan.
