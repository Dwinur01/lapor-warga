# Keamanan & Privasi: LaporWarga

## 1. Aset yang Dilindungi
| Aset | Sensitivitas | Catatan |
|---|---|---|
| Nomor HP & identitas pelapor | Tinggi | Data pribadi, tidak tampil publik |
| Foto laporan | Sedang-Tinggi | Bisa memuat wajah/plat nomor/lokasi rumah |
| Koordinat laporan | Sedang | Publik (kecuali anonim sebagian detailnya) |
| Token/sesi | Tinggi | JWT, refresh token |
| Kunci API (Gemini, OTP) | Kritis | Hanya di server |
| Data kinerja dinas | Sedang | Hanya admin |

## 2. Model Ancaman (STRIDE ringkas)

| Ancaman | Skenario | Kontrol |
|---|---|---|
| **S**poofing | Mengambil alih akun warga lewat OTP | OTP hash, kedaluwarsa 5 mnt, batas percobaan, rate limit IP+nomor |
| **S**poofing | Peniruan admin | Password bcrypt cost 12, rate limit login, opsi 2FA (fase lanjut) |
| **T**ampering | Warga mengubah status laporan | RBAC server-side, validasi transisi status, log audit |
| **T**ampering | Menyuntikkan input jahat (XSS/SQLi) | Validasi Zod, Prisma terparameter, escape output, CSP |
| **R**epudiation | Admin menyangkal perubahan | `StatusLog` + log audit (siapa, kapan, dari-ke) |
| **I**nformation disclosure | Nama pelapor anonim bocor | Respons publik memfilter field; tes TC-REP-05 |
| **I**nformation disclosure | Foto menampilkan data pribadi | EXIF dihapus, peringatan privasi, akses admin dibatasi, opsi blur (lanjut) |
| **I**nformation disclosure | Rahasia terekspos di repo | `.env` di `.gitignore`, pemindaian rahasia di CI |
| **D**enial of service | Spam laporan/analisis AI | Rate limit bertingkat, batas harian, ukuran file maks |
| **D**enial of service | Habiskan kuota Gemini | Batas 10 analisis/jam/pengguna, mode manual |
| **E**levation of privilege | CITIZEN memanggil endpoint admin | Middleware `rbac`, pembatasan dinas, tes otorisasi |
| Penyalahgunaan AI | Prompt injection lewat deskripsi | Potong 300 karakter, keluaran dipaksa enum + validasi |
| Unggah berbahaya | File executable disamarkan jadi gambar | Cek magic bytes, re-encode lewat Sharp, nama acak, folder tidak dieksekusi |

## 3. Pemetaan OWASP Top 10 (2021)
| Risiko | Penanganan di LaporWarga |
|---|---|
| A01 Broken Access Control | RBAC + pembatasan dinas + cek kepemilikan di setiap endpoint |
| A02 Cryptographic Failures | HTTPS wajib, bcrypt, hash OTP/refresh token, cookie `Secure` + `HttpOnly` + `SameSite` |
| A03 Injection | Prisma, Zod, tanpa query mentah dari input pengguna |
| A04 Insecure Design | Model ancaman ini, batas laporan/harian, mesin status |
| A05 Security Misconfiguration | helmet, CORS ketat, tanpa stack trace di produksi |
| A06 Vulnerable Components | `npm audit` + Dependabot di CI, versi dikunci (lockfile) |
| A07 Identification & Auth Failures | Rate limit, OTP aman, rotasi refresh token |
| A08 Software & Data Integrity | CI wajib lulus, lockfile, tanpa skrip pihak ketiga yang tidak perlu |
| A09 Logging & Monitoring Failures | Log terstruktur, audit admin, peringatan error |
| A10 SSRF | Server tidak mengambil URL dari input pengguna |

## 4. Konfigurasi Keamanan Standar

**Header (helmet) + CSP contoh**
```
Content-Security-Policy: default-src 'self'; img-src 'self' data: blob: https://*.tile.openstreetmap.org;
  script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(self), geolocation=(self)
```

**Cookie refresh token:** `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth; Max-Age=2592000`.

**CORS:** hanya `CLIENT_ORIGIN`, `credentials: true`.

## 5. Inventaris Data & Retensi

| Data | Tujuan | Disimpan | Retensi |
|---|---|---|---|
| Nomor HP | Login, notifikasi | `User.phone` | Selama akun aktif; dikosongkan saat hapus akun |
| Nama | Identitas pelapor | `User.name` | Sama |
| Foto laporan | Bukti masalah | `uploads/` | Selama laporan ada (default 2 tahun lalu arsip) |
| Koordinat/alamat | Penanganan lapangan | `Report` | Sama dengan laporan |
| OTP | Verifikasi | `OtpCode` (hash) | Hapus setelah 24 jam |
| Draf analisis | Alur laporan | `ReportDraft` | 2 jam |
| Log audit | Akuntabilitas | `StatusLog` | 2 tahun |

## 6. Checklist Kepatuhan UU PDP (UU 27/2022), tingkat prinsip
- [ ] Dasar pemrosesan jelas: persetujuan eksplisit saat daftar (`User.consentAt`)
- [ ] Kebijakan Privasi dalam Bahasa Indonesia yang mudah dipahami
- [ ] Pembatasan tujuan: data dipakai hanya untuk penanganan laporan dan analitik agregat
- [ ] Minimisasi: tidak mengumpulkan data di luar yang perlu (tanpa NIK, tanpa kontak telepon)
- [ ] Hak subjek data: lihat, ubah, hapus akun (anonimisasi laporan)
- [ ] Anonimitas opsional pada pelaporan
- [ ] Pengamanan: enkripsi di jalur, kontrol akses, audit
- [ ] Prosedur insiden kebocoran: identifikasi, isolasi, notifikasi pengguna terdampak, perbaikan
- [ ] Pembatasan akses pegawai: dinas hanya melihat laporan miliknya

> Catatan: ini kerangka teknis, bukan nasihat hukum. Untuk penerapan resmi di instansi, konsultasikan dengan pihak hukum/DPO.

## 7. Prosedur Insiden (ringkas)
1. **Deteksi:** peringatan error/log anomali/laporan pengguna.
2. **Isolasi:** cabut token/kunci terdampak, nonaktifkan fitur bermasalah.
3. **Penilaian:** data apa yang terpapar, berapa pengguna.
4. **Pemberitahuan:** informasikan pengguna dan pihak berwenang bila data pribadi terpapar.
5. **Pemulihan & pelajaran:** perbaiki akar masalah, tambah tes, perbarui dokumen ini.

## 8. Draf Konten Legal (untuk disesuaikan)

### 8.1 Kebijakan Privasi (poin pokok)
1. **Data yang kami kumpulkan:** nomor HP, nama, foto laporan, lokasi, deskripsi.
2. **Untuk apa:** memproses dan menindaklanjuti laporan, menampilkan status, statistik tanpa identitas.
3. **Siapa yang melihat:** dinas terkait dan admin; publik hanya melihat foto, lokasi, dan isi laporan, tanpa nama dan nomor HP (nama disembunyikan bila anonim).
4. **Analisis AI:** foto dikirim ke layanan AI (Google Gemini) hanya untuk klasifikasi; kami tidak meminta layanan AI menyimpan identitasmu.
5. **Penyimpanan:** selama laporan masih diperlukan untuk layanan dan arsip.
6. **Hakmu:** mengakses, memperbaiki, dan menghapus akun; laporan akan dianonimkan.
7. **Keamanan:** enkripsi, pembatasan akses, dan audit.
8. **Kontak:** [email/kanal pengelola].

### 8.2 Syarat Penggunaan (poin pokok)
1. Laporkan masalah **nyata** dan benar; dilarang laporan palsu, spam, atau konten SARA/pornografi/menyerang pribadi.
2. Jangan memotret wajah orang atau plat nomor secara sengaja; foto yang melanggar dapat dihapus.
3. Pengelola dapat menolak, mengubah kategori, atau menghapus laporan yang melanggar.
4. Akun yang berulang menyalahgunakan layanan dapat diblokir.
5. Hasil analisis AI bersifat bantuan dan dapat dikoreksi; keputusan penanganan ada pada dinas.
6. LaporWarga tidak menggantikan layanan darurat; untuk keadaan darurat hubungi 112.

## 9. Checklist Sebelum Rilis
- [ ] `npm audit` tanpa kerentanan tinggi/kritis
- [ ] Tidak ada rahasia di riwayat git
- [ ] HTTPS aktif, HSTS aktif
- [ ] Rate limit teruji
- [ ] Tes otorisasi (CITIZEN, OFFICER, ADMIN lintas dinas) lulus
- [ ] Anonimitas diverifikasi di respons publik
- [ ] Cadangan DB dan pemulihan diuji sekali
- [ ] Halaman Kebijakan Privasi dan Syarat tampil dan tautannya di layar daftar berfungsi


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Header keamanan** (CSP, HSTS, nosniff) membuat peramban ikut menjaga pengguna.
2. **Cookie refresh** `HttpOnly + Secure + SameSite` tidak bisa dibaca skrip jahat.
3. **Hash** untuk OTP, refresh token, dan password: kebocoran basis data tidak membuka rahasia asli.
4. **Rate limit** menghentikan tebak-tebakan OTP, spam laporan, dan pemborosan kuota AI.
5. **Validasi dan Prisma terparameter** mencegah injeksi; sanitasi mencegah penyisipan skrip.
6. **Pemeriksaan file** (magic bytes, re-encode, nama acak) mencegah unggahan berbahaya menyamar jadi foto.
7. **EXIF dibuang** dan ada peringatan "jangan foto wajah/plat" untuk melindungi orang di sekitar lokasi.
8. **RBAC dan batas dinas** di server menutup kenaikan hak akses.
9. **Log audit + `StatusLog`** membuat setiap aksi admin bisa ditelusuri.
10. **Paling penting, privasi by design:** minimisasi data, anonimitas opsional, nomor HP tidak pernah publik, persetujuan eksplisit, hak hapus akun, dan prosedur insiden. Warga hanya mau melapor bila yakin datanya aman.
