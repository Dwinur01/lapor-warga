# Spesifikasi API: LaporWarga
Base URL: `/api/v1` | Format: JSON | Auth: `Authorization: Bearer <accessToken>`

## 1. Konvensi

**Respons sukses**
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 20, "total": 248 } }
```

**Respons error**
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Nomor HP tidak valid", "details": [{ "field": "phone", "message": "..." }] } }
```

| Kode HTTP | Kode error | Arti |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Input tidak valid |
| 401 | `UNAUTHORIZED` | Token tidak ada/kedaluwarsa |
| 403 | `FORBIDDEN` | Peran tidak berhak |
| 404 | `NOT_FOUND` | Data tidak ada |
| 409 | `CONFLICT` | Duplikat / transisi status tidak valid |
| 413 | `FILE_TOO_LARGE` | Foto melebihi batas |
| 415 | `UNSUPPORTED_MEDIA` | Tipe file tidak didukung |
| 422 | `AI_NOT_A_PROBLEM` | Foto tidak menampilkan masalah publik |
| 429 | `RATE_LIMITED` | Terlalu banyak permintaan |
| 502 | `AI_UNAVAILABLE` | Gemini gagal/timeout (klien lanjut mode manual) |
| 500 | `INTERNAL_ERROR` | Kesalahan server |

**Paginasi:** `?page=1&limit=20` (maks 50). **Urut:** `?sort=createdAt:desc`.

## 2. Auth

| Method | Path | Auth | Deskripsi |
|---|---|---|---|
| POST | `/auth/otp/request` | - | Body `{phone}`. Kirim OTP. Batas 1x/60 dtk |
| POST | `/auth/otp/verify` | - | Body `{phone, code, name?}`. Kembalikan `{accessToken, user}` + set cookie refresh |
| POST | `/auth/admin/login` | - | Body `{email, password}` untuk ADMIN/OFFICER/SUPER_ADMIN |
| POST | `/auth/google` | - | Body `{idToken}` (opsional) |
| POST | `/auth/refresh` | cookie | Terbitkan access token baru, rotasi refresh token |
| POST | `/auth/logout` | user | Cabut refresh token |
| GET | `/me` | user | Profil sendiri |
| PATCH | `/me` | user | Ubah nama, avatar |
| DELETE | `/me` | user | Anonimkan akun |

## 3. Referensi (publik)

| Method | Path | Deskripsi |
|---|---|---|
| GET | `/categories` | Daftar kategori aktif (+ ikon) |
| GET | `/departments` | Daftar dinas aktif |
| GET | `/stats/region` | Statistik ringkas wilayah (masuk, diproses, selesai) untuk Beranda |

## 4. Laporan (Warga)

| Method | Path | Auth | Deskripsi |
|---|---|---|---|
| POST | `/reports/analyze` | CITIZEN | `multipart/form-data`: `photos[]` (1-3), `latitude`, `longitude`, `description?`. Kompres, panggil Gemini, simpan `ReportDraft`. Respons: `draftId` + hasil AI |
| POST | `/reports` | CITIZEN | Body `{draftId, title, description?, categoryId, urgency, departmentId?, address, isAnonymous}`. Buat laporan final, tiket, SLA, log, notifikasi |
| GET | `/reports/mine` | CITIZEN | Laporan saya. Filter `status` |
| GET | `/reports/public` | - | Laporan publik. Filter `bbox`, `categoryId`, `status`, `urgency`, `near=lat,lng&radius=m` |
| GET | `/reports/:id` | opsional | Detail berdasarkan ID atau `ticketCode` (`LW-...`) + foto + timeline + dinas + petugas (hormati anonim) |
| POST | `/reports/:id/support` | CITIZEN | Dukung (idempoten). `DELETE` untuk batal |
| GET | `/reports/:id/comments` | opsional | Komentar publik |
| POST | `/reports/:id/comments` | user | Body `{body}` |

**Contoh respons `/reports/analyze`**
```json
{
  "success": true,
  "data": {
    "draftId": "b1f6...",
    "ai": {
      "status": "SUCCESS",
      "isProblem": true,
      "category": { "id": 1, "slug": "jalan-rusak", "name": "Jalan Rusak & Berlubang" },
      "urgency": "TINGGI",
      "confidence": 0.92,
      "reason": "Lubang besar di jalur aktif, berisiko bagi pengendara sepeda motor saat malam atau hujan.",
      "title": "Jalan berlubang besar di jalur utama",
      "summary": "Terdapat lubang besar di permukaan aspal pada jalur kendaraan.",
      "department": { "id": 1, "name": "Dinas PUPR" },
      "needsManualCategory": false
    }
  }
}
```

## 5. Notifikasi

| Method | Path | Deskripsi |
|---|---|---|
| GET | `/notifications` | Daftar (paginasi), filter `unread=true` |
| PATCH | `/notifications/:id/read` | Tandai dibaca |
| POST | `/notifications/read-all` | Tandai semua dibaca |
| GET | `/notifications/unread-count` | Jumlah belum dibaca |

## 6. Admin / Petugas
Semua butuh peran `OFFICER`/`ADMIN`/`SUPER_ADMIN` dengan pembatasan dinas (FR-ADM-12).

| Method | Path | Peran | Deskripsi |
|---|---|---|---|
| GET | `/admin/dashboard` | ADMIN+ | Ringkasan: kartu, tren, per kategori, urgent, terbaru, waktu per dinas. Query `range=7d|30d|90d` |
| GET | `/admin/reports` | OFFICER+ | Tabel laporan. Filter `q, categoryId, urgency, status, departmentId, district, from, to`, `sort`, `page` |
| GET | `/admin/reports/:id` | OFFICER+ | Detail lengkap (AI mentah, pelapor, catatan internal, log) |
| PATCH | `/admin/reports/:id/ai-correction` | ADMIN+ | Body `{categoryId?, urgency?, departmentId?}`; set `aiCorrected` + log |
| PATCH | `/admin/reports/:id/assign` | ADMIN+ | Body `{departmentId, assigneeId?}` |
| PATCH | `/admin/reports/:id/status` | OFFICER+ | Body `{status, note?, rejectReason?}`; validasi transisi (SRS 5.1); `SELESAI` wajib bukti |
| POST | `/admin/reports/:id/proof` | OFFICER+ | `multipart`: `photos[]` bukti penyelesaian |
| POST | `/admin/reports/:id/comments` | OFFICER+ | Body `{body, isInternal}` |
| POST | `/admin/reports/bulk` | ADMIN+ | Body `{ids[], action: "status"|"department"|"assign", value}` |
| GET | `/admin/map` | ADMIN+ | Titik untuk peta + heatmap, filter sama dengan tabel |
| GET | `/admin/analytics` | ADMIN+ | KPI, per wilayah, kinerja dinas, area rawan, akurasi AI |
| GET | `/admin/reports/export` | ADMIN+ | CSV/Excel sesuai filter |
| GET/POST/PATCH | `/admin/officers`, `/admin/officers/:id` | ADMIN+ | CRUD petugas |
| GET/POST/PATCH | `/admin/departments`, `/admin/departments/:id` | SUPER_ADMIN | CRUD dinas |
| GET/POST/PATCH | `/admin/categories`, `/admin/categories/:id` | SUPER_ADMIN | CRUD kategori + routing |
| GET/PATCH | `/admin/users`, `/admin/users/:id` | SUPER_ADMIN | Cari, blokir/aktifkan |
| GET/PATCH | `/admin/settings` | SUPER_ADMIN | Ambang AI, SLA, batas harian |

## 7. Upload & File
- Foto disajikan di `/uploads/...` (statis) atau URL bertanda tangan bila memakai S3.
- Batas: 8 MB per foto, maks 3 foto per laporan, tipe `image/jpeg|png|webp` (cek magic bytes).

## 8. Rate Limit
| Grup | Batas |
|---|---|
| `/auth/otp/request` | 5/15m per nomor, 15/15m per IP, + kuota harian global |
| `/auth/otp/verify` | 15/15m per nomor |
| `/auth/admin/login` | 10/15m per IP, 5/15m per email |
| `/reports/analyze` | 10 per jam per pengguna |
| `POST /reports` | 10 per hari per pengguna |
| Lainnya | 100 per menit per pengguna |

## 9. Event Notifikasi
| Pemicu | Penerima | Isi contoh |
|---|---|---|
| Laporan dibuat | Warga | "Laporan LW-2026-000123 diterima" |
| Status berubah | Warga | "Laporan LW-... sedang diproses oleh Dinas PUPR" |
| Ditugaskan | Petugas | "Tugas baru: Jalan berlubang di Jl. ..." |
| Laporan urgent baru | Admin dinas | "Laporan Kritis baru menunggu verifikasi" |
| Mendekati/melewati SLA | Admin dinas | "3 laporan melewati SLA" |


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Satu bentuk respons** (`{success, data, meta}` atau `{success:false, error}`) membuat klien tidak perlu menebak-nebak.
2. **Paginasi dan urutan** (`page`, `limit` maks 50, `sort=createdAt:desc`) mencegah daftar besar membebani jaringan.
3. **Kode error baku** (`VALIDATION_ERROR`, `RATE_LIMITED`, `AI_UNAVAILABLE`, dst.) memungkinkan UI menampilkan pesan ramah yang tepat.
4. **Header `Authorization: Bearer`** membawa access token; refresh token berada di cookie httpOnly yang tidak terlihat skrip.
5. **Upload `multipart/form-data`:** server memeriksa isi file, mengompres, membuang EXIF, dan mengacak nama sebelum menyimpannya.
6. **Rate limit per grup** (OTP, analyze, buat laporan, umum) melindungi biaya AI dan mencegah spam.
7. **Idempotensi:** `POST /reports/:id/support` boleh dipanggil berulang; hasil akhirnya tetap "didukung satu kali".
8. **Alur dua langkah:** `/reports/analyze` menghasilkan `draftId`; `/reports` memfinalkan. Kegagalan AI (`502`) tidak menggagalkan pelaporan karena mode manual tetap bisa lanjut.
9. **Validasi transisi status** pada `/admin/reports/:id/status` (`409` bila tidak sah, bukti wajib untuk `SELESAI`).
10. **Paling penting, otorisasi di setiap endpoint:** peran + kepemilikan + batas dinas dicek di server. Tidak ada endpoint yang percaya pada UI.
