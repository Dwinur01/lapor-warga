# Cara Kerja Sistem LaporWarga
**Dari hal yang paling sepele sampai yang paling penting.**

Dokumen ini menjelaskan bagaimana LaporWarga bekerja secara berlapis. Mulai dari tampilan kecil yang dilihat pengguna, sampai prinsip inti yang membuat sistem ini layak dipercaya. Setiap tingkat bertumpu pada tingkat sebelumnya.

```
Tingkat 1  Tampilan & rasa pakai            (sepele, tapi menentukan kesan pertama)
Tingkat 2  Validasi & pengolahan input      (menjaga data tetap bersih)
Tingkat 3  Navigasi, cache, & ketahanan     (aplikasi terasa cepat dan tidak rapuh)
Tingkat 4  Identitas: masuk & sesi          (siapa kamu)
Tingkat 5  Hak akses & pembatasan           (apa yang boleh kamu lakukan)
Tingkat 6  Membuat laporan                  (inti pengalaman warga)
Tingkat 7  Tiket, SLA, & catatan jejak      (laporan menjadi "kewajiban" yang terukur)
Tingkat 8  Notifikasi & pelacakan           (warga tahu apa yang terjadi)
Tingkat 9  Penanganan oleh dinas            (dari laporan ke tindakan nyata)
Tingkat 10 Mesin status & aturan bisnis     (aturan main yang tidak boleh dilanggar)
Tingkat 11 Triase AI                        (otak sistem)
Tingkat 12 Kepercayaan: keamanan, privasi, transparansi, dampak   (alasan sistem ini ada)
```

---

## Tingkat 1: Tampilan & Rasa Pakai (paling sepele)

| Hal kecil | Cara kerjanya | Mengapa ada |
|---|---|---|
| **Warna badge status** | Biru = Menunggu, indigo = Diverifikasi, oranye = Diproses, hijau = Selesai, abu = Ditolak. Selalu disertai teks dan titik ikon | Warga paham sekilas; orang buta warna tetap terbantu karena ada teks |
| **Warna urgensi** | Hijau = Rendah, oranye = Sedang, merah pastel = Tinggi, merah solid = Kritis | Mata langsung tertarik ke yang paling mendesak |
| **Warna indigo** | Hanya dipakai untuk hal berbau AI | Warga tahu mana yang hasil AI dan mana yang bukan |
| **Waktu relatif** | "2 jam lalu", "kemarin" ditampilkan dari `createdAt`; tanggal lengkap muncul saat ditekan lama/di detail | Lebih manusiawi daripada tanggal mentah |
| **Skeleton loading** | Kotak abu berkilau menggantikan konten saat data dimuat | Layar tidak kosong, terasa lebih cepat |
| **Toast** | Pesan kecil muncul 3-4 detik setelah aksi (mis. "Laporan terkirim") | Umpan balik tanpa memblokir layar |
| **Ikon + teks** | Ikon outline konsisten selalu ditemani label | Ikon saja bisa membingungkan |
| **Ukuran tombol** | Minimal 44px, tombol utama 52px | Mudah ditekan jempol, termasuk warga lansia |

## Tingkat 2: Validasi & Pengolahan Input

| Hal | Cara kerjanya |
|---|---|
| **Format nomor HP** | Input diubah ke format `+62...` (angka 0 di depan diganti 62). Salah format ditolak sebelum dikirim |
| **Batas karakter** | Deskripsi maks 300, komentar maks 1000; penghitung muncul di layar |
| **Validasi ganda** | Form memeriksa di browser (cepat), server memeriksa ulang dengan Zod (aman). Browser bisa dilewati, server tidak |
| **Foto masuk** | Server mengecek isi file (magic bytes), bukan hanya ekstensi `.jpg` |
| **Kompres foto** | Sisi terpanjang dikecilkan (1600 px simpan, 1280 px untuk AI), dikodekan ulang JPEG q80. Foto 8 MB bisa menjadi ratusan KB |
| **Hapus EXIF** | Metadata foto (lokasi bawaan kamera, tipe ponsel) dibuang agar privasi terjaga |
| **Nama file acak** | `uploads/ab12...jpg`, bukan nama asli, mencegah tebakan dan tabrakan |
| **Sanitasi teks** | Teks pengguna dibersihkan sebelum ditampilkan, mencegah penyisipan skrip |

## Tingkat 3: Navigasi, Cache, & Ketahanan

| Hal | Cara kerjanya |
|---|---|
| **Navigasi** | Bottom nav (Beranda, Peta, Laporan Saya, Profil) + tombol kamera di tengah. Saat membuat laporan, bottom nav disembunyikan agar fokus |
| **State layar** | Setiap layar punya empat wajah: kosong, memuat, error, normal. Tidak ada layar putih yang membingungkan |
| **Cache data** | Daftar kategori/dinas disimpan 10 menit di klien; statistik wilayah 60 detik di server. Mengurangi beban dan mempercepat layar |
| **Refetch dashboard** | Dashboard admin menyegarkan data tiap 30-60 detik, sehingga terasa "hampir real-time" tanpa WebSocket |
| **Draf offline** | Jika internet putus saat melapor, foto dan isian disimpan di IndexedDB peramban dan dikirim saat online |
| **Banner offline** | Muncul otomatis saat koneksi hilang |
| **PWA** | Aplikasi bisa dipasang di layar utama; aset statis di-cache sehingga terbuka cepat |
| **Pemuatan malas** | Peta dan grafik dimuat hanya saat dibuka, supaya halaman awal ringan |

## Tingkat 4: Identitas, Masuk & Sesi

1. Warga memasukkan nomor HP, server membuat **OTP 6 digit**, menyimpannya sebagai **hash** (bukan teks asli), lalu mengirimnya lewat penyedia OTP. Saat pengembangan, OTP hanya dicetak di log.
2. OTP berlaku **5 menit**, maksimal **5 kali salah**, dan hanya bisa diminta ulang tiap **60 detik**.
3. OTP benar → server menerbitkan dua token:
   - **Access token** (JWT, 15 menit): dikirim di setiap permintaan sebagai bukti identitas.
   - **Refresh token** (30 hari): disimpan di cookie `HttpOnly` yang tidak bisa dibaca skrip, dan di database sebagai hash.
4. Saat access token habis, klien diam-diam meminta yang baru memakai refresh token. Setiap pemakaian **merotasi** refresh token (yang lama dicabut).
5. Logout mencabut refresh token. Token curian jadi tidak berguna.
6. Admin/petugas masuk dengan email + password (bcrypt, biaya 12).

**Mengapa dua token?** Access token pendek membatasi kerusakan bila bocor; refresh token yang tersembunyi membuat pengguna tidak perlu login terus-menerus.

## Tingkat 5: Hak Akses & Pembatasan

| Lapisan | Cara kerjanya |
|---|---|
| **Peran** | `CITIZEN`, `OFFICER`, `ADMIN`, `SUPER_ADMIN`. Setiap endpoint menyebut peran yang boleh mengaksesnya |
| **Cek kepemilikan** | Warga hanya bisa mengubah/melihat detail pribadi laporannya sendiri |
| **Batas dinas** | `ADMIN`/`OFFICER` hanya melihat laporan dinasnya. Mencoba membuka milik dinas lain ditolak |
| **Rate limit** | Login/OTP 5 per 15 menit, analisis AI 10 per jam, laporan 10 per hari, API umum 100 per menit |
| **Server sebagai penentu** | Tombol yang disembunyikan di UI hanyalah kenyamanan; **keputusan akses selalu di server** |

## Tingkat 6: Membuat Laporan (Inti Pengalaman Warga)

Alur teknis di balik "kurang dari 60 detik":

1. **Foto.** Warga memotret (maks 3). Browser mengirim ke `POST /reports/analyze` bersama koordinat dan deskripsi opsional.
2. **Penerimaan.** Server memeriksa tipe/ukuran/magic bytes, mengompres, membuang EXIF.
3. **Lokasi.** Koordinat dari GPS ponsel; pin bisa digeser. Alamat dicari lewat *reverse geocoding* (di-cache). Akurasi GPS ditampilkan agar warga bisa mengoreksi.
4. **Draf.** Hasil analisis disimpan di tabel `ReportDraft` (berlaku 2 jam). Laporan **belum** ada di sistem; warga masih bebas membatalkan.
5. **Tinjauan.** Warga melihat hasil AI dan dapat mengubah kategori, urgensi, dinas, serta judul.
6. **Kirim.** `POST /reports` dengan `draftId`. Server menyalin foto dari draf, membuat laporan, dan menjalankan semua langkah Tingkat 7 dalam **satu transaksi** (berhasil semua atau batal semua).

**Kenapa dua langkah (analisis lalu kirim)?** Agar warga bisa memeriksa AI sebelum laporan resmi tercatat, dan agar kegagalan AI tidak menggagalkan laporan.

## Tingkat 7: Tiket, SLA, & Catatan Jejak

Dalam satu transaksi saat laporan dikirim:

| Langkah | Detail |
|---|---|
| **Tiket** | `LW-2026-000123`: tahun + nomor urut 6 digit, dibuat aman dari tabrakan |
| **SLA** | `slaDueAt = waktu laporan + batas urgensi` (Kritis 24 jam, Tinggi 48 jam, Sedang 5 hari, Rendah 14 hari). Jika admin mengubah urgensi, tenggat dihitung ulang |
| **Status awal** | `BARU` |
| **StatusLog** | Baris pertama riwayat: "laporan dibuat". Setiap perubahan berikutnya menambah baris, tidak pernah menimpa |
| **Notifikasi** | Warga mendapat "Laporan diterima"; admin dinas mendapat peringatan bila urgensi Kritis/Tinggi |
| **Nilai AI vs final** | Hasil AI asli disimpan di kolom `ai*`; nilai final di kolom biasa. Beda = `aiCorrected = true` |

**Mengapa SLA dan log itu penting?** Mereka mengubah laporan dari "pesan yang mungkin diabaikan" menjadi "kewajiban dengan tenggat dan jejak yang bisa diaudit".

## Tingkat 8: Notifikasi & Pelacakan

- **Pemicu notifikasi:** laporan dibuat, status berubah, petugas ditugaskan, laporan urgent baru, SLA hampir/sudah lewat.
- **Penyimpanan:** tabel `Notification` (belum dibaca/dibaca). Titik merah di lonceng berasal dari `unread-count`.
- **Timeline warga:** diturunkan dari `StatusLog`. Diterima → Diverifikasi → Diproses → Selesai, lengkap dengan waktu dan catatan petugas.
- **Bukti:** saat Selesai, foto bukti ditampilkan berdampingan dengan foto awal (slider sebelum/sesudah).
- **Dukungan & komentar:** dukungan 1x per warga per laporan (kunci gabungan di database mencegah ganda); komentar internal admin tidak pernah dikirim ke sisi publik.
- **Peta publik:** laporan diambil per area layar (bounding box), dikelompokkan (cluster), diberi warna menurut urgensi.

## Tingkat 9: Penanganan oleh Dinas

1. Admin membuka **Dashboard**: kartu angka, peta sebaran, 5 laporan urgent paling lama menunggu, grafik tren dan kategori, tabel terbaru, rata-rata waktu per dinas. Semua dihitung dari tabel `Report` dan `StatusLog` di server dan di-cache singkat.
2. Admin membuka **Detail**, memeriksa foto, lokasi, dan hasil AI.
3. Jika AI keliru → **koreksi**. Sistem mencatat bahwa AI dikoreksi (bahan hitung akurasi).
4. **Verifikasi** → status `DIVERIFIKASI`.
5. **Tugaskan** petugas → `DIPROSES`; petugas dan warga dinotifikasi.
6. Petugas menyelesaikan di lapangan, **unggah foto bukti**, ubah ke `SELESAI`.
7. **Analitik** mengolah semua data: waktu respons, waktu penyelesaian, kinerja dinas, area rawan, dan akurasi AI.

## Tingkat 10: Mesin Status & Aturan Bisnis

Laporan hanya boleh bergerak mengikuti jalur ini:

```
BARU → DIVERIFIKASI → DIPROSES → SELESAI
  └──────→ DITOLAK (alasan wajib)
DIPROSES → DIVERIFIKASI (dikembalikan)   SELESAI → DIPROSES (dibuka ulang oleh admin)
```

Aturan yang ditegakkan server (bukan UI):
- Transisi di luar jalur ditolak (`409`).
- `SELESAI` **wajib** punya minimal 1 foto bukti.
- `DITOLAK` **wajib** punya alasan.
- Setiap transisi menulis `StatusLog` dan notifikasi **dalam transaksi yang sama**. Tidak mungkin status berubah tanpa jejak.
- Dinas tujuan ditentukan **tabel routing kategori → dinas**, bisa diubah Super Admin tanpa mengubah kode atau prompt.
- Anonimitas: nama pelapor tidak pernah ada di respons publik.

## Tingkat 11: Triase AI (Otak Sistem)

Pipeline lengkap `POST /reports/analyze`:

```
Foto + koordinat + deskripsi
  → validasi & kompres (sisi 1280 px, EXIF dibuang)
  → Gemini: system prompt + foto + konteks → JSON terstruktur
  → validasi Zod (retry 1x bila bentuk salah)
  → filter: tolak klaim ukuran presisi (cm, m²)
  → isProblem = false?  → 422 "bukan masalah publik"
  → kategori → tabel routing → dinas
  → confidence ≥ ambang (0,60)?  ya: SUCCESS | tidak: LOW_CONFIDENCE (warga wajib pilih kategori)
  → simpan ke ReportDraft → kirim ke warga
```

Prinsip kerjanya:
1. **AI mengusulkan, manusia memutuskan.** Warga dan admin selalu bisa mengoreksi.
2. **Keluaran dipaksa terstruktur.** Kategori hanya dari 8 slug tetap, urgensi hanya 4 level. AI tidak bisa "mengarang" kategori baru.
3. **Dinas bukan keputusan AI.** Ia diturunkan dari routing, sehingga bisa diaudit.
4. **Jujur soal ketidakpastian.** Confidence rendah berarti sistem meminta bantuan manusia, bukan menebak.
5. **Tahan gagal.** Gemini timeout (10 detik) → mode manual; laporan tetap bisa dikirim.
6. **Tahan manipulasi.** Deskripsi warga dipotong 300 karakter dan diperlakukan sebagai konteks, bukan perintah.
7. **Belajar dari koreksi.** `aiCorrected` dan nilai AI asli memungkinkan menghitung akurasi dan memperbaiki prompt secara berbasis data.

## Tingkat 12: Kepercayaan (Alasan Sistem Ini Ada)

Semua tingkat sebelumnya bermuara di sini. LaporWarga bernilai bila warga **percaya** laporannya tidak sia-sia, dan dinas **percaya** datanya akurat.

| Pilar | Bagaimana sistem mewujudkannya |
|---|---|
| **Transparansi** | Timeline yang bisa dilihat warga, siapa yang menangani, dan bukti sebelum/sesudah |
| **Akuntabilitas** | SLA terukur, `StatusLog` tak terhapus, dashboard "Terlambat", analitik kinerja dinas |
| **Keadilan prioritas** | Urgensi memakai rubrik yang sama untuk semua laporan; laporan Kritis naik ke atas |
| **Keamanan** | Rahasia di server, OTP/token di-hash, RBAC di server, validasi berlapis, rate limit |
| **Privasi** | Nomor HP tidak pernah publik, EXIF dibuang, anonimitas opsional, hak hapus akun |
| **Keandalan** | Mode manual saat AI gagal, draf offline, cadangan harian, transaksi atomik |
| **Dampak terukur** | Waktu penyelesaian, akurasi AI, tingkat selesai dalam SLA, area rawan, bahan untuk perencanaan anggaran |

### Satu perjalanan utuh (merangkum semuanya)
> Sari melihat lubang besar di jalan. Ia membuka LaporWarga (Tingkat 1-3), masuk dengan OTP (4), memotret dan mengonfirmasi lokasi (2, 6). AI mengenali "Jalan Rusak, Tinggi, 92%" dan sistem menunjuk Dinas PUPR (11). Sari mengirim; sistem membuat tiket LW-2026-000123, tenggat 48 jam, dan catatan pertama dalam satu transaksi (7). Admin PUPR melihatnya di daftar urgent (9), memverifikasi dan menugaskan Rudi (10). Rudi menutup lubang dan mengunggah foto bukti; status menjadi Selesai (10). Sari mendapat notifikasi dan melihat foto sebelum/sesudah (8). Dashboard mencatat waktu penyelesaian 31 jam, di dalam SLA (12). Jejaknya utuh, privasinya terjaga, dan datanya kini berguna untuk merencanakan perbaikan jalan di area serupa.
