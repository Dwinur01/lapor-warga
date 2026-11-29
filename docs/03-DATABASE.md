# Rancangan Database: LaporWarga
Skema lengkap ada di `prisma/schema.prisma`. Dokumen ini menjelaskan ERD, aturan data, dan seed.

## 1. ERD

```mermaid
erDiagram
  Department ||--o{ User : "memiliki"
  Department ||--o{ Category : "default routing"
  Department ||--o{ Report : "menangani"
  Category ||--o{ Report : "kategori final"
  Category ||--o{ Report : "kategori AI"
  User ||--o{ Report : "melapor"
  User ||--o{ Report : "ditugaskan"
  Report ||--o{ ReportPhoto : "punya"
  Report ||--o{ StatusLog : "riwayat"
  Report ||--o{ Comment : "punya"
  Report ||--o{ Support : "didukung"
  User ||--o{ Support : "memberi"
  User ||--o{ Comment : "menulis"
  User ||--o{ Notification : "menerima"
  Report ||--o{ Notification : "memicu"
  User ||--o{ RefreshToken : "memiliki"
```

## 2. Ringkasan Tabel

| Tabel | Fungsi |
|---|---|
| `User` | Warga, petugas, admin (peran dibedakan lewat `role`) |
| `OtpCode` | Kode OTP (disimpan sebagai hash, kedaluwarsa 5 menit) |
| `RefreshToken` | Token refresh (hash), bisa dicabut |
| `Department` | Dinas/instansi penanggung jawab |
| `Category` | Kategori masalah + routing default ke dinas |
| `Setting` | Pengaturan sistem (ambang confidence, SLA, dll.) |
| `Report` | Laporan: nilai final + hasil AI asli (untuk audit dan akurasi) |
| `ReportPhoto` | Foto laporan (`REPORT`) dan foto bukti (`PROOF`) |
| `StatusLog` | Riwayat perubahan status (timeline + audit) |
| `Comment` | Komentar publik dan catatan internal |
| `Support` | Dukungan warga (kunci gabungan reportId+userId) |
| `Notification` | Notifikasi dalam aplikasi |
| `ReportDraft` | Hasil analisis AI sementara sebelum laporan dikirim |

## 3. Aturan Data Penting

1. **Nilai AI dan nilai final dipisah.** `aiCategoryId`, `aiUrgency` menyimpan keluaran AI apa adanya, sedangkan `categoryId`, `urgency` adalah nilai final. Jika berbeda, `aiCorrected = true`. Dari sini akurasi AI dihitung.
2. **Tiket:** `LW-{tahun}-{nomor urut 6 digit}`, dibuat di transaksi dengan penghitung per tahun (hindari tabrakan).
3. **SLA:** `slaDueAt = createdAt + jam SLA urgensi` (dari `Setting`). Bila urgensi diubah admin, `slaDueAt` dihitung ulang dari `createdAt`.
4. **Status log:** setiap perubahan status/penugasan wajib membuat baris `StatusLog` dalam transaksi yang sama.
5. **Anonim:** `isAnonymous = true` menyembunyikan identitas di respons publik, tetapi `reporterId` tetap ada untuk admin.
6. **Hapus akun:** anonimkan `User` (nama diganti "Pengguna Dihapus", nomor/email dikosongkan), laporan tetap ada.
7. **Foto:** simpan hanya path relatif; EXIF dihapus saat unggah.
8. **ReportDraft** dibersihkan berkala (job harian) untuk draf yang melewati `expiresAt`.

## 4. Data Awal (Seed)

### Dinas (contoh Gresik, silakan sesuaikan)
| code | name |
|---|---|
| PUPR | Dinas Pekerjaan Umum dan Penataan Ruang |
| DLH | Dinas Lingkungan Hidup |
| PSDA | Dinas PU Sumber Daya Air |
| DISHUB | Dinas Perhubungan |
| ADMIN-KOTA | Admin Pusat (triase manual) |

### Kategori
| slug | name | dinas default |
|---|---|---|
| jalan-rusak | Jalan Rusak & Berlubang | PUPR |
| sampah | Sampah & Kebersihan | DLH |
| banjir | Banjir & Genangan | PSDA |
| drainase | Drainase & Saluran | PSDA |
| pju-mati | Lampu Jalan Mati | DISHUB |
| pohon | Pohon Tumbang/Rawan | DLH |
| fasum | Fasilitas Umum Rusak | ADMIN-KOTA |
| lainnya | Lainnya | ADMIN-KOTA |

### Setting
| key | value default |
|---|---|
| ai_confidence_threshold | 0.60 |
| sla_kritis_hours | 24 |
| sla_tinggi_hours | 48 |
| sla_sedang_hours | 120 |
| sla_rendah_hours | 336 |
| max_reports_per_day | 10 |
| max_photos_per_report | 3 |
| default_region_center | -7.1550,112.6570 |

### Akun Awal
- 1 `SUPER_ADMIN` (email dan password dari variabel lingkungan seed)
- 1 `ADMIN` + 2 `OFFICER` per dinas (data contoh)
- 5 `CITIZEN` contoh + 30-50 laporan contoh dengan variasi status (agar dashboard tidak kosong saat demo)

## 5. Indeks & Kinerja
Indeks sudah didefinisikan di skema: `(status, urgency)`, `(departmentId, status)`, `categoryId`, `reporterId`, `(latitude, longitude)`, `createdAt`. Untuk query peta berdasarkan area, gunakan bounding box (`lat BETWEEN ... AND lng BETWEEN ...`) lebih dulu. Pertimbangkan kolom spasial MySQL bila data > 100 ribu laporan.

## 6. Query Analitik Penting (referensi)
- **Akurasi AI** = laporan dengan `aiStatus IN (SUCCESS, LOW_CONFIDENCE)` dan `aiCorrected = false` dibagi total laporan ber-AI.
- **Waktu penyelesaian** = `AVG(TIMESTAMPDIFF(HOUR, createdAt, resolvedAt))` untuk status `SELESAI`.
- **Area rawan** = kelompokkan laporan per `ROUND(latitude,3), ROUND(longitude,3)` dengan jumlah terbanyak 90 hari terakhir.
- **Kinerja dinas** = jumlah `SELESAI`, rata-rata waktu, dan persentase selesai dalam SLA per `departmentId`.


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Nama dan tipe kolom** sengaja pendek dan konsisten (`ticketCode` varchar 20, `latitude` decimal(10,7)) agar hemat ruang dan mudah dibaca.
2. **Enum** (`ReportStatus`, `Urgency`, `AiStatus`, `Role`) membatasi nilai yang boleh masuk. Basis data sendiri menolak status "ngawur".
3. **Indeks** (`status+urgency`, `departmentId+status`, `createdAt`, koordinat) membuat daftar dan peta tetap cepat saat laporan ribuan.
4. **Relasi dan cascade:** foto, log, komentar ikut terhapus bila laporannya dihapus; notifikasi dilepas (`SetNull`) agar tidak merusak riwayat.
5. **Rahasia disimpan sebagai hash:** `OtpCode.codeHash`, `RefreshToken.tokenHash`, `User.passwordHash`. Basis data bocor pun OTP/token asli tidak terbaca.
6. **`ReportDraft` adalah ruang tunggu:** hasil AI disimpan sementara (2 jam) sebelum warga memutuskan mengirim. Dibersihkan job harian.
7. **Penulisan atomik:** membuat laporan = tulis `Report` + `ReportPhoto` + `StatusLog` + `Notification` dalam **satu transaksi**. Semua berhasil atau tak ada yang tersimpan.
8. **SLA tersimpan sebagai tanggal** (`slaDueAt`), bukan dihitung ulang tiap saat, sehingga laporan "Terlambat" bisa ditemukan dengan satu query.
9. **Nilai AI dan nilai final dipisah** (`ai*` vs kolom biasa + `aiCorrected`). Dari sinilah akurasi AI bisa dihitung secara jujur.
10. **Paling penting, `StatusLog` hanya bertambah (append-only):** tidak ada yang menimpa riwayat. Inilah jejak audit yang membuat sistem bisa dipertanggungjawabkan, dan anonimisasi akun menjaga privasi tanpa menghapus bukti laporan.
