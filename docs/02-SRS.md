# SRS: LaporWarga
**Software Requirements Specification** | Versi 1.0 | 27 November 2026 | Mengacu struktur IEEE 830

---

## 1. Pendahuluan

### 1.1 Tujuan
Dokumen ini menetapkan kebutuhan perangkat lunak LaporWarga secara rinci sebagai acuan perancangan, implementasi, dan pengujian. Konteks bisnis ada di `01-PRD.md`.

### 1.2 Ruang Lingkup
Aplikasi web responsif (PWA) untuk pelaporan masalah publik dengan triase AI, terdiri dari antarmuka warga (mobile-first), antarmuka admin/petugas (desktop-first), backend REST API, dan basis data.

### 1.3 Definisi
| Istilah | Arti |
|---|---|
| Triase AI | Analisis foto oleh Gemini untuk menentukan kategori, urgensi, dan dinas |
| SLA | Batas waktu maksimal penanganan berdasarkan urgensi |
| Tiket | Kode unik laporan, format `LW-YYYY-NNNNNN` |
| Confidence | Tingkat keyakinan AI (0-1) |

## 2. Deskripsi Umum

### 2.1 Arsitektur

```mermaid
flowchart LR
  subgraph Client
    W[Web Warga<br/>React PWA]
    A[Web Admin<br/>React]
  end
  subgraph Server
    API[Express.js REST API]
    DB[(MySQL + Prisma)]
    FS[(Penyimpanan Foto)]
  end
  G[Gemini API]
  M[Leaflet + OpenStreetMap]
  O[Penyedia OTP]
  W --> API
  A --> API
  API --> DB
  API --> FS
  API --> G
  API --> O
  W --> M
  A --> M
```

### 2.2 Stack Teknologi
| Lapisan | Teknologi |
|---|---|
| Frontend | React + Vite + TypeScript + Tailwind CSS, React Router, TanStack Query, Zustand, React Hook Form + Zod, Leaflet, Recharts |
| Backend | Node.js + Express.js + TypeScript, Prisma ORM, Zod, Multer, Sharp, JWT, bcrypt, express-rate-limit, helmet |
| Database | MySQL 8 |
| AI | Google Gemini API (`@google/genai`), output JSON terstruktur |
| Penyimpanan | Folder lokal `uploads/` (MVP), dapat diganti S3-compatible |
| Pengujian | Vitest, Supertest, Playwright |

### 2.3 Peran Pengguna
| Peran | Hak Akses |
|---|---|
| `CITIZEN` | Buat/lihat laporan sendiri, lihat laporan publik, dukung, komentar |
| `OFFICER` | Lihat laporan dinasnya, ubah status laporan yang ditugaskan, unggah bukti |
| `ADMIN` | Kelola seluruh laporan di dinasnya/wilayahnya, tugaskan, koreksi AI, analitik |
| `SUPER_ADMIN` | Semua hak ADMIN + kelola dinas, kategori, routing, pengguna, pengaturan sistem |

### 2.4 Batasan & Asumsi
- Pengguna memiliki browser modern dan izin kamera + lokasi.
- Gemini API dapat diakses; bila gagal, sistem tetap menerima laporan dengan klasifikasi manual (lihat FR-AI-06).
- Satu wilayah aktif pada MVP, tetapi data wilayah disimpan sebagai konfigurasi.

## 3. Kebutuhan Fungsional

Prioritas: **M** Must, **S** Should, **C** Could.

### 3.1 Autentikasi & Akun (AUTH)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-AUTH-01 | Sistem menerima nomor HP (format +62) dan mengirim OTP 6 digit | M |
| FR-AUTH-02 | OTP berlaku 5 menit, maksimal 5 percobaan, dan kirim ulang dibatasi 1x per 60 detik | M |
| FR-AUTH-03 | Setelah OTP valid, sistem menerbitkan access token (15 menit) + refresh token (30 hari, httpOnly cookie) | M |
| FR-AUTH-04 | Pengguna baru diminta mengisi nama pada login pertama | M |
| FR-AUTH-05 | Login admin/petugas memakai email + password (bcrypt) | M |
| FR-AUTH-06 | Login dengan Google | C |
| FR-AUTH-07 | Pengguna dapat mengubah profil, dan logout mencabut refresh token | S |
| FR-AUTH-08 | Akses endpoint dibatasi peran (RBAC) | M |

### 3.2 Pembuatan Laporan (REP)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-REP-01 | Pengguna dapat mengambil/mengunggah 1-3 foto (JPG/PNG/WEBP, maks 8 MB per foto) | M |
| FR-REP-02 | Sistem mengompres foto di server (sisi terpanjang maks 1600 px, JPEG kualitas 80) dan menghapus metadata EXIF sensitif | M |
| FR-REP-03 | Lokasi diambil dari GPS; pin dapat digeser; alamat diisi lewat reverse geocoding | M |
| FR-REP-04 | Deskripsi opsional maks 300 karakter, dengan chip saran cepat | S |
| FR-REP-05 | Opsi lapor anonim: nama pelapor disembunyikan dari publik, tetap tersimpan untuk admin | S |
| FR-REP-06 | Sebelum kirim, sistem menampilkan hasil AI (kategori, urgensi, dinas, judul, confidence) yang dapat diubah | M |
| FR-REP-07 | Setelah dikirim, sistem membuat tiket unik, menetapkan `slaDueAt`, mencatat status `BARU`, dan membuat notifikasi | M |
| FR-REP-08 | Draf laporan tersimpan lokal (IndexedDB) bila offline dan dikirim ulang saat online | S |
| FR-REP-09 | Batas pembuatan laporan: maks 10 per pengguna per hari | M |
| FR-REP-10 | Peringatan bila ada laporan serupa dalam radius 50 m dalam 7 hari terakhir ("Dukung laporan ini?") | C |

### 3.3 Analisis AI (AI)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-AI-01 | Sistem mengirim foto terkompresi + deskripsi + koordinat ke Gemini dan menerima JSON terstruktur sesuai skema (`05-GEMINI-TRIAGE.md`) | M |
| FR-AI-02 | Output wajib divalidasi dengan Zod; bila tidak valid, ulangi maksimal 1 kali | M |
| FR-AI-03 | Dinas tujuan ditentukan oleh tabel routing kategori-ke-dinas, bukan oleh AI langsung | M |
| FR-AI-04 | Bila confidence di bawah ambang (default 0.60), UI meminta pemilihan kategori manual | M |
| FR-AI-05 | Foto yang tidak menampilkan masalah publik ditandai `NOT_A_PROBLEM`, pengguna diminta mengganti foto | M |
| FR-AI-06 | Bila Gemini gagal/timeout (10 detik), laporan tetap bisa dikirim dengan `aiStatus = FAILED` dan kategori manual | M |
| FR-AI-07 | Setiap koreksi kategori/urgensi/dinas oleh warga atau admin dicatat (`aiCorrected`) untuk metrik akurasi | M |
| FR-AI-08 | AI tidak boleh mengeluarkan estimasi ukuran presisi (cm, m²); hanya deskripsi kualitatif | M |

### 3.4 Pelacakan & Interaksi (TRK)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-TRK-01 | Detail laporan menampilkan foto, peta, badge status/urgensi/kategori, dinas, petugas, timeline | M |
| FR-TRK-02 | Timeline: Diterima > Diverifikasi > Diproses > Selesai (atau Ditolak dengan alasan) | M |
| FR-TRK-03 | Foto bukti penyelesaian ditampilkan berdampingan dengan foto awal (slider sebelum/sesudah) | S |
| FR-TRK-04 | Warga dapat mendukung (1 kali per laporan) dan berkomentar; komentar internal admin tidak tampil ke publik | S |
| FR-TRK-05 | "Laporan Saya" dengan filter status dan pull-to-refresh | M |
| FR-TRK-06 | Peta publik: marker berwarna per urgensi, cluster, filter kategori, laporan terdekat | S |
| FR-TRK-07 | Notifikasi dalam aplikasi untuk setiap perubahan status, ditandai dibaca/belum | M |

### 3.5 Manajemen Laporan Admin (ADM)
| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-ADM-01 | Dashboard: total, baru, diproses, selesai (dengan tren vs periode lalu), peta, 5 laporan urgent, grafik tren harian, donat per kategori, tabel terbaru, waktu rata-rata per dinas | M |
| FR-ADM-02 | Tabel laporan dengan pencarian, filter (kategori, urgensi, status, dinas, wilayah, rentang tanggal), urut kolom, paginasi | M |
| FR-ADM-03 | Detail admin: koreksi hasil AI, pilih dinas, pilih petugas, atur prioritas, ubah status, catatan internal, komentar publik | M |
| FR-ADM-04 | Perubahan ke `SELESAI` mewajibkan minimal 1 foto bukti; perubahan ke `DITOLAK` mewajibkan alasan | M |
| FR-ADM-05 | Setiap perubahan status/penugasan dicatat di log (siapa, kapan, dari-ke, catatan) | M |
| FR-ADM-06 | Aksi massal: ubah status, tetapkan dinas, tugaskan, ekspor | C |
| FR-ADM-07 | Tampilan Kanban dengan drag-and-drop antar status | C |
| FR-ADM-08 | Peta admin: heatmap/marker/cluster dengan panel filter | M |
| FR-ADM-09 | Analitik: waktu respons, waktu penyelesaian, tingkat penyelesaian, akurasi AI, laporan per wilayah, kinerja dinas, area rawan (lokasi dengan laporan berulang) | S |
| FR-ADM-10 | Ekspor data ke CSV/Excel | C |
| FR-ADM-11 | CRUD petugas, dinas, kategori, aturan routing, pengguna (blokir/aktifkan), pengaturan (ambang confidence AI, SLA per urgensi, template notifikasi) | S |
| FR-ADM-12 | ADMIN/OFFICER hanya melihat data dinasnya; SUPER_ADMIN melihat semua | M |

## 4. Kebutuhan Antarmuka

### 4.1 Antarmuka Pengguna
Acuan visual: folder hasil Stitch `stitch_laporwarga_design_system/` dan `laporwarga_civic_modern/DESIGN.md`.

| Layar | Folder Stitch | Kebutuhan terkait |
|---|---|---|
| Style guide | `laporwarga_style_guide_komponen` | Semua |
| Onboarding | `laporwarga_onboarding` | FR-AUTH |
| Masuk/OTP | `laporwarga_masuk_otp` | FR-AUTH-01..04 |
| Beranda | `laporwarga_beranda_warga` | FR-TRK-05, FR-TRK-06 |
| Langkah 1 Foto | `laporwarga_langkah_1_foto_masalah` | FR-REP-01, 02 |
| Langkah 2 Lokasi | `laporwarga_langkah_2_lokasi_deskripsi` | FR-REP-03..05 |
| Langkah 3 AI | `laporwarga_langkah_3_analisis_ai_konfirmasi` | FR-AI-01..08, FR-REP-06 |
| Sukses terkirim | `laporwarga_sukses_terkirim_tiket` | FR-REP-07 |
| Detail & pelacakan | `laporwarga_detail_pelacakan_laporan` | FR-TRK-01..04 |
| Laporan Saya | `laporwarga_laporan_saya` | FR-TRK-05 |
| Peta publik | `laporwarga_peta_publik` | FR-TRK-06 |
| Notifikasi | `laporwarga_notifikasi` | FR-TRK-07 |
| Profil | `laporwarga_profil_warga` | FR-AUTH-07 |
| Admin dashboard | `laporwarga_admin_dashboard` | FR-ADM-01 |
| Admin manajemen laporan | `laporwarga_admin_manajemen_laporan` | FR-ADM-02, 06, 07 |
| Admin detail laporan | `laporwarga_admin_detail_laporan` | FR-ADM-03..05 |
| Admin peta sebaran | `laporwarga_admin_peta_sebaran` | FR-ADM-08 |
| Admin analitik | `laporwarga_admin_analitik` | FR-ADM-09 |
| Admin petugas & dinas | `laporwarga_admin_petugas_dinas` | FR-ADM-11 |
| Admin pengguna & pengaturan | `laporwarga_admin_pengguna_pengaturan` | FR-ADM-11 |

**Koreksi desain yang wajib diterapkan saat implementasi:** (1) warna urgensi: Kritis merah solid, Tinggi merah pastel, Sedang oranye pastel, Rendah hijau pastel, dan indigo hanya untuk elemen AI; (2) hapus lonceng ganda di Beranda; (3) sidebar admin sticky setinggi layar; (4) data contoh memakai wilayah Gresik; (5) layar hasil AI tanpa progres ganda dan tanpa klaim ukuran presisi.

### 4.2 Antarmuka Eksternal
| Sistem | Kegunaan | Catatan |
|---|---|---|
| Gemini API | Triase foto | Kunci API hanya di server, tidak pernah ke klien |
| Nominatim/OSM atau penyedia geocoding | Reverse geocoding | Hormati batas penggunaan; cache hasil |
| Penyedia OTP (WhatsApp/SMS) | Kirim OTP | Lewat antarmuka `OtpProvider`; mode dev mencetak OTP ke log |

### 4.3 Antarmuka API
Lihat `04-API-SPEC.md`.

## 5. Aturan Bisnis

### 5.1 Mesin Status Laporan
```mermaid
stateDiagram-v2
  [*] --> BARU
  BARU --> DIVERIFIKASI: admin verifikasi
  BARU --> DITOLAK: admin tolak (alasan wajib)
  DIVERIFIKASI --> DIPROSES: petugas ditugaskan
  DIVERIFIKASI --> DITOLAK
  DIPROSES --> SELESAI: bukti foto wajib
  DIPROSES --> DIVERIFIKASI: dikembalikan
  SELESAI --> DIPROSES: dibuka ulang (admin)
  DITOLAK --> [*]
  SELESAI --> [*]
```

### 5.2 SLA Default (dapat diubah di pengaturan)
| Urgensi | Batas Penanganan |
|---|---|
| Kritis | 24 jam |
| Tinggi | 48 jam |
| Sedang | 5 hari |
| Rendah | 14 hari |

Laporan melewati SLA ditandai "Terlambat" di dashboard.

### 5.3 Rubrik Urgensi
| Level | Contoh |
|---|---|
| Kritis | Ancaman keselamatan langsung: pohon menimpa jalan, banjir tinggi, kabel putus, lubang besar di jalur utama |
| Tinggi | Risiko kecelakaan/kerusakan: lubang di jalan aktif, saluran tersumbat saat musim hujan, PJU mati di persimpangan |
| Sedang | Gangguan kenyamanan signifikan: tumpukan sampah, trotoar rusak |
| Rendah | Estetika/gangguan ringan: coretan, taman kurang terawat |

### 5.4 Routing Default Kategori ke Dinas (dapat diubah admin)
| Kategori | Dinas |
|---|---|
| Jalan Rusak | Dinas PUPR / Bina Marga |
| Sampah | Dinas Lingkungan Hidup |
| Banjir/Genangan, Drainase | Dinas PU Sumber Daya Air |
| PJU Mati | Dinas Perhubungan |
| Pohon Tumbang | Dinas Lingkungan Hidup / Pertamanan |
| Fasilitas Umum, Lainnya | Admin kota (triase manual) |

### 5.5 Aturan Lain
- Laporan anonim tidak menampilkan nama/foto profil pelapor di sisi publik.
- Foto bukti penyelesaian hanya dapat diunggah oleh OFFICER/ADMIN.
- Pengguna yang laporannya ditolak 3 kali berturut-turut ditandai untuk ditinjau admin.

## 6. Kebutuhan Non-Fungsional

### 6.1 Kinerja
| ID | Kebutuhan |
|---|---|
| NFR-PERF-01 | Halaman utama warga termuat < 3 detik di jaringan 4G (LCP) |
| NFR-PERF-02 | Respons API non-AI (p95) < 500 ms |
| NFR-PERF-03 | Analisis AI rata-rata < 8 detik, batas waktu 10 detik |
| NFR-PERF-04 | Daftar laporan menggunakan paginasi sisi server (maks 50 baris per halaman) |
| NFR-PERF-05 | Sistem mendukung minimal 200 pengguna aktif bersamaan |

### 6.2 Keamanan
| ID | Kebutuhan |
|---|---|
| NFR-SEC-01 | Seluruh lalu lintas via HTTPS; header keamanan (helmet), CORS terbatas |
| NFR-SEC-02 | Password admin di-hash bcrypt (cost 12); OTP disimpan sebagai hash |
| NFR-SEC-03 | Rate limiting: login/OTP 5 per 15 menit per IP+nomor; API umum 100 per menit per pengguna; pembuatan laporan sesuai FR-REP-09 |
| NFR-SEC-04 | Validasi semua input dengan Zod; query selalu via Prisma (cegah SQL injection); sanitasi teks (cegah XSS) |
| NFR-SEC-05 | Validasi file unggahan berdasarkan magic bytes, bukan hanya ekstensi; nama file diacak |
| NFR-SEC-06 | Kunci API dan rahasia hanya di variabel lingkungan; tidak pernah di repositori |
| NFR-SEC-07 | Log audit untuk aksi admin (status, penugasan, koreksi, blokir) |

### 6.3 Privasi (selaras prinsip UU No. 27/2022 tentang PDP)
| ID | Kebutuhan |
|---|---|
| NFR-PRV-01 | Persetujuan eksplisit atas Syarat & Kebijakan Privasi saat pendaftaran |
| NFR-PRV-02 | Minimisasi data: nomor HP tidak ditampilkan publik; EXIF dihapus dari foto |
| NFR-PRV-03 | Peringatan di layar foto: hindari memotret wajah dan plat nomor |
| NFR-PRV-04 | Pengguna dapat meminta penghapusan akun; laporan di-anonimkan, bukan dihapus |

### 6.4 Aksesibilitas & Kegunaan
| ID | Kebutuhan |
|---|---|
| NFR-UX-01 | Target sentuh minimal 44x44 px, teks isi minimal 16 px di mobile |
| NFR-UX-02 | Kontras teks memenuhi WCAG AA (4.5:1); status tidak hanya mengandalkan warna |
| NFR-UX-03 | Tersedia state kosong, loading (skeleton), error, offline, dan izin ditolak |
| NFR-UX-04 | Hormati `prefers-reduced-motion` |

### 6.5 Keandalan & Pemeliharaan
| ID | Kebutuhan |
|---|---|
| NFR-REL-01 | Cadangan basis data harian |
| NFR-REL-02 | Penanganan error terpusat dengan kode error baku dan log terstruktur |
| NFR-REL-03 | Cakupan pengujian unit/integrasi minimal 70% pada modul auth, laporan, AI |
| NFR-REL-04 | Migrasi database lewat Prisma Migrate |

## 7. Use Case

```mermaid
flowchart LR
  Warga((Warga)) --> UC1[Login OTP]
  Warga --> UC2[Buat Laporan]
  Warga --> UC3[Koreksi Hasil AI]
  Warga --> UC4[Pantau Laporan]
  Warga --> UC5[Dukung/Komentar]
  Petugas((Petugas)) --> UC6[Ubah Status]
  Petugas --> UC7[Unggah Bukti]
  Admin((Admin)) --> UC8[Verifikasi & Koreksi AI]
  Admin --> UC9[Tugaskan Petugas]
  Admin --> UC10[Lihat Dashboard & Analitik]
  Super((Super Admin)) --> UC11[Kelola Dinas, Kategori, Pengguna, Pengaturan]
```

### Sequence: Pembuatan Laporan dengan Triase AI
```mermaid
sequenceDiagram
  actor W as Warga
  participant FE as Frontend
  participant API as Express API
  participant AI as Gemini
  participant DB as MySQL
  W->>FE: Ambil foto + konfirmasi lokasi
  FE->>API: POST /reports/analyze (foto, lat, lng, deskripsi)
  API->>API: Validasi, kompres, hapus EXIF
  API->>AI: Foto + prompt + skema JSON
  AI-->>API: JSON {kategori, urgensi, alasan, confidence, judul}
  API->>DB: Cari routing kategori ke dinas
  API-->>FE: Hasil analisis + draftId
  W->>FE: Koreksi (opsional) lalu Kirim
  FE->>API: POST /reports (draftId, nilai final)
  API->>DB: Simpan laporan, tiket, SLA, log status
  API-->>FE: Tiket LW-2026-000123
```

## 8. Matriks Keterlacakan (ringkas)

| User Story PRD | Kebutuhan SRS | Pengujian (lihat 07) |
|---|---|---|
| US-01 | FR-AUTH-01..04 | TC-AUTH-01..05 |
| US-02, 03 | FR-REP-01..03 | TC-REP-01..04 |
| US-04, 05 | FR-AI-01..08, FR-REP-06 | TC-AI-01..08 |
| US-06, 07 | FR-TRK-01..03, 07 | TC-TRK-01..04 |
| US-20..25 | FR-ADM-01..05, 08 | TC-ADM-01..07 |
| US-26, 27 | FR-ADM-09, 11 | TC-ADM-08..10 |


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Teks dan tampilan** mengikuti NFR-UX: label jelas, badge status/urgensi memakai ikon + teks, target sentuh 44 px.
2. **Validasi input** (FR-REP-01..04): tipe, ukuran, jumlah foto, panjang deskripsi diperiksa di klien dan **diulang di server**.
3. **Ketahanan klien** (FR-REP-08, NFR-UX-03): draf offline, banner offline, state kosong/loading/error di setiap layar.
4. **Identitas** (FR-AUTH-01..05): OTP berhash, kedaluwarsa 5 menit, access token 15 menit + refresh token httpOnly yang dirotasi.
5. **Hak akses** (FR-AUTH-08, FR-ADM-12, NFR-SEC-03): peran, pembatasan per dinas, dan rate limit, semuanya ditegakkan **di server**.
6. **Membuat laporan** (FR-REP-01..09): foto, lokasi, draf, tinjauan, kirim; batas 10 laporan/hari.
7. **Tiket, SLA, jejak** (FR-REP-07, SRS 5.2, FR-ADM-05): satu transaksi membuat laporan, tiket, `slaDueAt`, `StatusLog`, dan notifikasi.
8. **Pelacakan dan notifikasi** (FR-TRK): timeline dari `StatusLog`, bukti sebelum/sesudah, komentar publik vs internal.
9. **Penanganan dinas** (FR-ADM-01..12): dashboard, filter, koreksi AI, penugasan, ubah status, analitik.
10. **Mesin status dan aturan bisnis** (SRS bagian 5): hanya transisi sah yang diterima; `SELESAI` wajib bukti; `DITOLAK` wajib alasan.
11. **Triase AI** (FR-AI-01..08): keluaran terstruktur, divalidasi, dinas dari routing, ambang confidence, mode manual saat gagal.
12. **Paling penting, jaminan mutu sistem** (NFR-SEC, NFR-PRV, NFR-REL): keamanan, privasi, anonimitas, audit, dan ketersediaan. Merekalah yang membuat fitur-fitur di atas layak dipercaya.
