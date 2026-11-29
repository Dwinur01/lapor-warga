# PRD: LaporWarga
**Product Requirements Document** | Versi 1.0 | 27 November 2026

---

## 1. Ringkasan Produk

**LaporWarga** adalah platform pelaporan masalah publik (jalan rusak, sampah, banjir, lampu jalan mati, saluran tersumbat, pohon tumbang, dll.) berbasis AI. Warga cukup memotret masalah dan lokasi diambil otomatis. AI (Google Gemini) menganalisis foto lalu menentukan **kategori**, **tingkat urgensi**, dan **dinas tujuan**. Dinas/admin memantau lewat dashboard peta, menugaskan petugas, dan memperbarui status. Warga memantau progres secara transparan sampai tuntas.

**Wilayah awal:** Kabupaten Gresik, Jawa Timur (dapat dikonfigurasi untuk wilayah lain).

## 2. Latar Belakang & Masalah

| Masalah | Dampak |
|---|---|
| Laporan warga masuk lewat banyak kanal (WA, medsos, telepon) tanpa format baku | Dinas kesulitan memilah dan memprioritaskan |
| Warga tidak tahu laporan ditangani siapa dan sampai mana | Rendahnya kepercayaan, laporan berulang |
| Penentuan dinas tujuan dan urgensi dilakukan manual | Lambat, rawan salah kirim |
| Tidak ada data agregat area rawan | Perencanaan anggaran kurang berbasis data |

## 3. Tujuan & Metrik Keberhasilan

| Tujuan | Metrik | Target MVP |
|---|---|---|
| Mempermudah pelaporan | Waktu membuat laporan (buka kamera sampai kirim) | < 60 detik (median) |
| Mempercepat triase | Waktu dari laporan masuk sampai ditetapkan dinas | < 1 menit (otomatis) |
| Akurasi AI | % laporan yang kategorinya TIDAK dikoreksi | >= 80% |
| Transparansi | % laporan dengan status ter-update dalam SLA | >= 85% |
| Dampak | Rata-rata waktu penyelesaian laporan | Turun >= 30% dari baseline pilot |
| Adopsi | Laporan valid selama pilot (4 minggu) | >= 100 laporan |

> **Baseline pilot:** ukur dulu rata-rata waktu penanganan sebelum LaporWarga (wawancara 5-10 petugas/desa), supaya klaim dampak punya pembanding.

## 4. Persona

**P1: Sari, Warga (32 th)**, ibu rumah tangga/karyawan, memakai Android, literasi digital sedang. Ingin melapor cepat tanpa ribet dan tahu hasilnya.

**P2: Pak Agus, Warga lansia (58 th)**, literasi digital rendah. Butuh tombol besar, teks jelas, langkah sedikit.

**P3: Rudi, Petugas Lapangan Dinas (28 th)**, menerima tugas, mengunggah bukti penyelesaian dari HP.

**P4: Bu Hendra, Admin Dinas/Kota (40 th)**, memakai desktop, memantau laporan urgent, menugaskan petugas, melihat analitik untuk laporan atasan.

**P5: Super Admin**, mengelola dinas, kategori, aturan routing, dan pengguna.

## 5. Ruang Lingkup

### 5.1 MVP (wajib)
- Registrasi/login warga (nomor HP + OTP, opsi Google)
- Buat laporan 3 langkah: foto, lokasi + deskripsi, hasil AI + koreksi
- Analisis AI otomatis (kategori, urgensi, dinas, alasan, confidence)
- Detail laporan + timeline progres + bukti penyelesaian
- Daftar "Laporan Saya", peta publik, notifikasi dalam aplikasi
- Dukungan (upvote) dan komentar pada laporan
- Admin: dashboard, manajemen laporan, detail + koreksi AI, penugasan, ubah status, unggah bukti
- Peta sebaran admin, analitik dasar, manajemen petugas/dinas/pengguna/pengaturan

### 5.2 Setelah MVP (Nice to have)
- Notifikasi WhatsApp/push
- Deteksi laporan duplikat (radius + kemiripan foto)
- Poin kontribusi/gamifikasi warga
- Aplikasi petugas khusus (PWA offline)
- Ekspor laporan PDF otomatis bulanan
- Multi-wilayah (multi-tenant)

### 5.3 Di luar lingkup
- Pembayaran/denda, integrasi SP4N-LAPOR!, aplikasi native iOS/Android (MVP berupa web responsif/PWA)

## 6. Fitur Utama & User Stories

Prioritas: **M** = Must, **S** = Should, **C** = Could.

### Modul Warga
| ID | User Story | Prioritas |
|---|---|---|
| US-01 | Sebagai warga, saya ingin masuk dengan nomor HP + OTP agar tidak perlu mengingat password | M |
| US-02 | Sebagai warga, saya ingin memotret masalah (maks. 3 foto) agar petugas melihat kondisi sebenarnya | M |
| US-03 | Sebagai warga, saya ingin lokasi terisi otomatis dan bisa saya geser agar akurat | M |
| US-04 | Sebagai warga, saya ingin AI menentukan kategori, urgensi, dan dinas agar tidak bingung memilih | M |
| US-05 | Sebagai warga, saya ingin mengoreksi hasil AI sebelum mengirim agar laporan tepat | M |
| US-06 | Sebagai warga, saya ingin melihat timeline progres dan bukti penyelesaian agar tahu laporan benar-benar ditangani | M |
| US-07 | Sebagai warga, saya ingin menerima notifikasi saat status berubah | M |
| US-08 | Sebagai warga, saya ingin melaporkan secara anonim bila khawatir | S |
| US-09 | Sebagai warga, saya ingin mendukung dan berkomentar di laporan orang lain | S |
| US-10 | Sebagai warga, saya ingin melihat peta laporan di sekitar saya | S |
| US-11 | Sebagai warga, draf laporan saya tersimpan saat internet putus | S |

### Modul Admin/Petugas
| ID | User Story | Prioritas |
|---|---|---|
| US-20 | Sebagai admin, saya ingin dashboard ringkasan dan daftar laporan urgent | M |
| US-21 | Sebagai admin, saya ingin memfilter dan mencari laporan (kategori, urgensi, status, dinas, wilayah, tanggal) | M |
| US-22 | Sebagai admin, saya ingin memverifikasi/mengoreksi hasil AI | M |
| US-23 | Sebagai admin, saya ingin menetapkan dinas dan menugaskan petugas | M |
| US-24 | Sebagai petugas, saya ingin mengubah status dan mengunggah foto bukti penyelesaian | M |
| US-25 | Sebagai admin, saya ingin melihat peta sebaran + heatmap | M |
| US-26 | Sebagai admin, saya ingin analitik (waktu respons, kinerja dinas, area rawan, akurasi AI) | S |
| US-27 | Sebagai super admin, saya ingin mengelola petugas, dinas, kategori, aturan routing, ambang confidence AI, dan SLA | S |
| US-28 | Sebagai admin, saya ingin aksi massal (ubah status/tetapkan dinas) dan tampilan Kanban | C |
| US-29 | Sebagai admin, saya ingin mengekspor data ke Excel/PDF | C |

## 7. Alur Utama

**Flow 1: Warga:** Buka app > Login/OTP > Beranda > Buat Laporan > Foto > Lokasi > Analisis AI > (Koreksi) > Kirim > Sukses & Tiket > Pantau Detail > Notifikasi > Selesai & lihat bukti.

**Flow 2: Admin:** Dashboard > Laporan Urgent > Detail Laporan > Verifikasi/Koreksi AI > Tetapkan Dinas & Petugas > Status Diproses > Unggah Bukti > Status Selesai > Warga dinotifikasi.

## 8. Fitur AI (Inti Diferensiasi)

| Output AI | Keterangan |
|---|---|
| Kategori | Satu dari daftar kategori baku (Jalan Rusak, Sampah, Banjir/Genangan, PJU Mati, Drainase, Pohon Tumbang, Fasilitas Umum, Lainnya) |
| Urgensi | Rendah / Sedang / Tinggi / Kritis + alasan singkat dalam bahasa Indonesia |
| Dinas tujuan | Diturunkan dari kategori lewat aturan routing yang bisa diatur admin |
| Judul & ringkasan | Dibuat otomatis, bisa diedit warga |
| Confidence | 0-100%. Di bawah ambang (default 60%), warga diminta memilih kategori manual |

**Prinsip AI:** AI adalah *asisten*, bukan pengambil keputusan final. Warga dan admin selalu bisa mengoreksi. Setiap koreksi dicatat untuk menghitung akurasi AI. AI **tidak** mengklaim ukuran presisi (kedalaman, luas) dari foto, hanya deskripsi kualitatif.

## 9. Kebutuhan Non-Fungsional (ringkas, detail di SRS)
- Mobile-first, berjalan baik di Android menengah dan jaringan 3G/4G tidak stabil
- Waktu analisis AI rata-rata < 8 detik
- Aksesibilitas WCAG AA (kontras, target sentuh 44px, teks isi 16px)
- Privasi: kepatuhan prinsip UU PDP (persetujuan, minimisasi data, anonimitas opsional)
- Antarmuka seluruhnya Bahasa Indonesia

## 10. Asumsi, Ketergantungan, Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| AI salah mengklasifikasi | Salah dinas | Koreksi warga + admin, ambang confidence, log akurasi |
| Penyalahgunaan (laporan palsu/spam) | Beban admin | Rate limit, verifikasi OTP, tombol "laporkan penyalahgunaan", blokir pengguna |
| Foto memuat wajah/plat nomor | Privasi | Peringatan saat unggah, opsi blur (fase lanjut), akses foto dibatasi |
| Biaya API Gemini | Biaya membengkak | Kompres foto, batasi N laporan/hari/pengguna, cache hasil |
| Dinas tidak mau memakai | Tanpa dampak | Libatkan 1-2 dinas/desa sejak awal, pilot kecil |
| Biaya OTP SMS/WA | Biaya | Abstraksi penyedia OTP; mode dev; login Google sebagai alternatif |
| Akurasi GPS buruk di dalam gedung | Lokasi meleset | Pin bisa digeser manual, tampilkan akurasi GPS |

**Ketergantungan:** Gemini API, penyedia peta (Leaflet + OpenStreetMap), penyedia OTP, penyimpanan foto (lokal/S3-compatible).

## 11. Milestone (perkiraan 6 minggu, solo developer)

| Minggu | Fokus |
|---|---|
| 1 | Setup proyek, database, auth, seed data |
| 2 | API laporan + upload foto + integrasi Gemini triage |
| 3 | Frontend warga: onboarding sampai kirim laporan |
| 4 | Frontend warga: detail, peta, notifikasi; mulai admin |
| 5 | Admin: dashboard, manajemen, detail, peta, analitik |
| 6 | Pengujian, perbaikan, deploy, pilot dengan 5-10 pengguna |

## 12. Rencana Validasi Lapangan
1. Wawancara 5-10 calon pengguna (warga) dan 2-3 petugas/perangkat desa tentang alur pelaporan saat ini.
2. Ukur baseline: waktu penanganan dan jumlah kanal.
3. Pilot 4 minggu di satu kecamatan/desa.
4. Kumpulkan metrik di Bagian 3 + survei kepuasan (SUS) singkat.

## 13. Kriteria Rilis (Definition of Done MVP)
- Seluruh user story prioritas **M** lulus uji penerimaan
- Alur Flow 1 dan Flow 2 berjalan end-to-end tanpa error
- Tidak ada bug kritis/tinggi terbuka
- Hasil AI diuji pada minimal 50 foto uji dengan akurasi kategori >= 80%
- Dokumentasi pengguna singkat dan panduan admin tersedia


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Beranda** menyapa warga, menampilkan tombol besar "Buat Laporan", dan tiga angka ringkas (masuk, diproses, selesai). Tujuannya satu: warga langsung tahu apa yang harus ditekan.
2. **Masuk dengan nomor HP + OTP.** Tanpa password yang harus diingat, sehingga hambatan awal kecil (US-01).
3. **Memotret dan lokasi otomatis.** Warga hanya mengambil foto; koordinat diisi GPS dan bisa digeser. Target total kurang dari 60 detik.
4. **AI membaca foto** lalu mengusulkan kategori, tingkat urgensi, dan dinas. Warga melihatnya dan boleh mengoreksi sebelum mengirim (US-04, US-05).
5. **Laporan menjadi tiket** (`LW-2026-000123`) dengan tenggat penanganan (SLA) menurut urgensi. Sejak saat ini ia punya nomor, pemilik, dan batas waktu.
6. **Dinas bertindak:** admin memverifikasi, menugaskan petugas, petugas bekerja dan mengunggah bukti (US-20 sampai US-25).
7. **Setiap perubahan status memicu notifikasi** ke warga, dan timeline di detail laporan bertambah (US-06, US-07).
8. **Data menumpuk menjadi pengetahuan:** dashboard, area rawan, kinerja dinas, dan akurasi AI membantu perencanaan (US-26).
9. **Paling penting, lingkaran kepercayaan:** warga lapor, laporan ditangani dan terlihat, warga percaya, warga melapor lagi, dan data makin kaya. Semua metrik di bagian 3 PRD mengukur seberapa kuat lingkaran ini berputar.
