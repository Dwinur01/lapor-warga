# Arsitektur & Catatan Keputusan Teknis (ADR): LaporWarga

## 1. Gambaran Arsitektur

```mermaid
flowchart TB
  subgraph Pengguna
    B1[Browser Warga / PWA]
    B2[Browser Admin]
  end
  subgraph Edge
    N[Nginx<br/>HTTPS, gzip, cache statis, rate limit kasar]
  end
  subgraph App
    FE[Static Build React]
    API[Express API<br/>stateless]
    CR[Job Terjadwal<br/>node-cron]
  end
  subgraph Data
    DB[(MySQL 8)]
    UP[(Volume uploads/<br/>atau S3-compatible)]
  end
  subgraph Eksternal
    GM[Gemini API]
    GEO[Geocoding]
    OTP[Penyedia OTP]
  end
  B1 --> N
  B2 --> N
  N --> FE
  N --> API
  API --> DB
  API --> UP
  API --> GM
  API --> GEO
  API --> OTP
  CR --> DB
```

**Prinsip:** API stateless (bisa diskalakan horizontal), semua state di MySQL dan penyimpanan file, rahasia hanya di server.

## 2. Lapisan Backend

```
Route -> Middleware (auth, rbac, validate, rateLimit) -> Controller -> Service -> Prisma
                                                              |-> AI service (Gemini)
                                                              |-> Storage service (lokal/S3)
                                                              |-> Notification service
```
- **Controller:** tipis, hanya menerjemahkan HTTP ke pemanggilan service.
- **Service:** seluruh logika bisnis (aturan status, SLA, routing) dan transaksi.
- **Repository:** langsung memakai Prisma Client (tidak perlu lapisan tambahan di skala ini).
- **Error:** kelas `AppError(code, httpStatus, message)`, ditangkap middleware error terpusat.

## 3. Catatan Keputusan (ADR)

### ADR-001: Web responsif/PWA, bukan aplikasi native
- **Konteks:** developer solo, target Android beragam, perlu cepat rilis.
- **Keputusan:** React PWA (installable, kamera + GPS via browser).
- **Konsekuensi:** satu basis kode; push notification terbatas (ditunda); akses kamera lewat browser cukup untuk MVP.

### ADR-002: Monolit modular, bukan microservices
- **Keputusan:** satu aplikasi Express dengan modul terpisah (`auth`, `reports`, `admin`, `ai`, ...).
- **Alasan:** kompleksitas operasional rendah, cocok tim 1 orang. Modul bisa dipecah nanti.

### ADR-003: MySQL + Prisma
- **Alasan:** stack yang sudah dikuasai, relasional cocok dengan laporan/status/audit, migrasi terkelola.
- **Konsekuensi:** query geospasial memakai bounding box dulu; kolom spasial/PostGIS dipertimbangkan jika data besar.

### ADR-004: Gemini dipanggil dari server dengan keluaran JSON terstruktur
- **Alasan:** kunci API aman, keluaran divalidasi Zod, mudah di-mock di tes.
- **Konsekuensi:** latensi analisis ada di jalur pengguna, sehingga batas 10 detik dan mode manual wajib ada.

### ADR-005: Dinas tujuan ditentukan tabel routing, bukan AI
- **Alasan:** dapat diaudit, dapat diubah admin tanpa mengubah prompt, mencegah AI "mengarang" dinas.

### ADR-006: Simpan nilai AI dan nilai final terpisah
- **Alasan:** menghitung akurasi AI, bukti transparansi, bahan evaluasi prompt.

### ADR-007: Auth OTP dengan antarmuka penyedia + JWT pendek + refresh httpOnly
- **Alasan:** nyaman untuk warga, penyedia OTP bisa ditukar, access token pendek membatasi dampak kebocoran.

### ADR-008: Leaflet + OpenStreetMap
- **Alasan:** gratis, cukup untuk marker, cluster, heatmap. Penyedia tile komersial dipertimbangkan bila trafik tinggi (patuhi kebijakan penggunaan tile OSM).

### ADR-009: Penyimpanan foto lokal di MVP dengan abstraksi `StorageService`
- **Alasan:** sederhana; pindah ke S3-compatible cukup mengganti implementasi.

### ADR-010: Pembaruan status bukan real-time (polling/refetch), WebSocket ditunda
- **Alasan:** kebutuhan "near real-time" cukup dengan refetch TanStack Query tiap 30-60 detik di dashboard; hemat kompleksitas.

## 4. Pengamatan (Observability)
| Aspek | Pendekatan |
|---|---|
| Log | pino JSON terstruktur, ID permintaan per request, tanpa data pribadi (nomor HP dimasking) |
| Metrik AI | Catat durasi, status, dan token per panggilan Gemini |
| Kesehatan | `GET /health` (cek DB) untuk uptime monitor |
| Error | Sentry (opsional) untuk frontend dan backend |
| Audit | Tabel `StatusLog` + log aksi admin |

## 5. Strategi Cache
- Data referensi (`/categories`, `/departments`): cache di klien (staleTime 10 menit).
- `/stats/region`, dashboard: cache server 60 detik.
- Tile peta dan aset statis: cache panjang di Nginx.
- Reverse geocoding: cache hasil per koordinat dibulatkan (4 desimal).

## 6. Jalur Skala (jika pilot sukses)
1. Pisahkan penyimpanan foto ke S3-compatible + CDN.
2. Tambah antrean (BullMQ + Redis) untuk analisis AI dan notifikasi, sehingga permintaan analisis menjadi asinkron.
3. Replika baca MySQL untuk dashboard/analitik.
4. Multi-wilayah (tenant): tambah `regionId` pada tabel utama dan pengaturan per wilayah.
5. Push notification (Web Push/FCM) dan WhatsApp.

## 7. Konvensi Kode
- **Penamaan:** `camelCase` variabel/fungsi, `PascalCase` komponen/tipe, `kebab-case` nama file non-komponen, `UPPER_SNAKE` konstanta/env.
- **Commit:** Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`).
- **Branch:** `main` (stabil), `develop`, `feat/<nama>`. PR wajib lulus CI.
- **Lint/format:** ESLint + Prettier, dijalankan pra-commit (husky + lint-staged).


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Nginx** menyajikan berkas statis, mengompres (gzip), dan men-cache aset lama; permintaan `/api` diteruskan ke server.
2. **Cache berlapis** (klien, server 60 dtk, Nginx) menjaga aplikasi terasa cepat tanpa memberatkan database.
3. **Rantai middleware Express berurutan:** keamanan → CORS → logger → rate limit → auth → RBAC → validasi → controller. Permintaan buruk gugur sedini mungkin.
4. **Controller tipis, service tebal:** controller hanya menerjemahkan HTTP; seluruh aturan bisnis ada di service sehingga mudah diuji.
5. **Prisma + transaksi** menjamin perubahan multi-tabel (laporan, foto, log, notifikasi) terjadi utuh.
6. **`StorageService`** menyembunyikan lokasi foto (lokal sekarang, S3 nanti) sehingga mudah diganti.
7. **Gemini dipanggil dari server saja,** dengan timeout dan mode gagal, sehingga kunci aman dan sistem tidak bergantung pada satu layanan.
8. **API stateless:** semua keadaan ada di database/file, jadi server bisa diperbanyak saat trafik naik.
9. **Observability** (log terstruktur, `/health`, metrik AI, audit) memberi mata pada sistem yang berjalan.
10. **Paling penting, server adalah satu-satunya penentu kebenaran.** Klien hanya menampilkan; aturan akses, status, SLA, dan routing selalu diputuskan dan dicatat di server.
