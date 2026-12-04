# Spesifikasi UX: LaporWarga
Melengkapi `design/` hasil Stitch. Semua nilai visual mengacu ke `laporwarga_civic_modern/DESIGN.md`.

## 1. Peta Situs (Sitemap)

### Warga (`/`)
```
/onboarding
/masuk                       -> /masuk/otp
/                            Beranda
/lapor/foto                  Langkah 1
/lapor/lokasi                Langkah 2
/lapor/analisis              Langkah 3 (hasil AI)
/lapor/sukses/:ticket
/laporan                     Laporan Saya
/laporan/:id                 Detail & Pelacakan
/peta                        Peta Publik
/notifikasi
/profil                      -> /profil/edit, /bantuan, /privasi, /syarat
```

### Admin (`/admin`)
```
/admin/masuk
/admin                       Dashboard
/admin/laporan               Manajemen (tabel | kanban)
/admin/laporan/:id           Detail
/admin/peta
/admin/analitik
/admin/petugas
/admin/dinas
/admin/pengguna
/admin/pengaturan
```

## 2. Navigasi
| Konteks | Pola |
|---|---|
| Warga (mobile) | Bottom nav 4 tab: Beranda, Peta, Laporan Saya, Profil + FAB "Lapor" di tengah. Notifikasi lewat ikon lonceng di header (satu saja) |
| Alur Lapor | Bottom nav disembunyikan, header dengan tombol kembali + stepper |
| Admin (desktop) | Sidebar kiri sticky 260px; topbar dengan breadcrumb, pencarian global (Ctrl K), periode, notifikasi, profil |
| Admin (tablet) | Sidebar menciut menjadi ikon (72px) |

## 3. Spesifikasi Layout Layar Kunci

### 3.1 Beranda Warga (375px)
| Zona | Tinggi/aturan | Isi |
|---|---|---|
| Header | 64px, sticky | Sapaan + lokasi kiri, lonceng kanan |
| Hero | 148px, radius 20 | Judul, sub, tombol putih "Buat Laporan" |
| Statistik | 3 kartu sejajar, 88px | Masuk, Diproses, Selesai (angka 24 bold) |
| Laporan Saya | maks 2 kartu | Kartu laporan + link "Lihat semua" |
| Terdekat | carousel 240x200 | Foto, badge status, judul, jarak |
| Kategori | grid 4 kolom | Ikon 56px + label |
| Bottom nav | 64px + safe area | 4 tab + FAB 64px naik 20px |
Urutan alternatif bila Hero terlalu dominan: pindahkan "Kategori" tepat di bawah Hero.

### 3.2 Langkah 3: Hasil AI (layar terpenting)
Urutan vertikal: header + stepper (satu saja) → foto laporan (200px) → **Kartu Hasil AI** → judul laporan (editable) → tombol "Kirim Laporan" (sticky) + "Kembali".

Kartu Hasil AI (bg gradien indigo tipis, border indigo 200, radius 16):
1. Header: ikon sparkle + "Hasil Analisis AI" + badge keyakinan (hanya persentase).
2. Baris Kategori + tombol "Ubah".
3. Baris Urgensi: badge warna urgensi + alasan AI (maks 2 baris).
4. Baris Dinas Tujuan + "Ubah".
5. Bar keyakinan 6px.
6. Disclaimer: "Kamu bisa mengoreksi sebelum mengirim."
7. Deteksi duplikat: bila ada laporan terbuka (`BARU`/`DIVERIFIKASI`/`DIPROSES`) dengan kategori sama dalam radius 150 m, tampilkan kartu "Laporan serupa di dekatmu" (maks 3) dengan tautan "Dukung laporan ini".

Varian:
| Kondisi | Tampilan |
|---|---|
| Normal (>= 60%) | Seperti di atas |
| Confidence rendah (< 60%) | Border oranye, pesan "AI kurang yakin, pilih kategori yang paling sesuai", dropdown kategori terbuka, tombol kirim nonaktif sampai dipilih |
| Bukan masalah publik | Ilustrasi + "Foto ini sepertinya bukan masalah di fasilitas umum", tombol "Ambil Ulang Foto" |
| AI gagal/timeout | Banner info "Analisis otomatis sedang tidak tersedia", form kategori + urgensi manual |
| Loading | Foto buram, kartu pulse indigo, teks bergilir tiap 1,5 dtk |

### 3.3 Detail Laporan (warga)
Galeri swipe 260px → kartu putih menimpa foto (radius atas 24) → baris badge → judul → lokasi/waktu → badge AI → Deskripsi → Peta statis 140px → Penanganan (dinas, petugas) → **Progres (timeline)** → Bukti Penyelesaian (slider sebelum/sesudah) → Komentar → tombol Dukung (sticky).

### 3.4 Dashboard Admin (1440px)
Grid 12 kolom, gutter 24, padding 32:
| Baris | Isi |
|---|---|
| 1 | Judul + Ekspor + periode |
| 2 | 4 kartu statistik (masing-masing 3 kolom) |
| 3 | Peta (8 kolom) + Laporan Urgent (4 kolom) |
| 4 | Tren (6) + Donat kategori (6) |
| 5 | Tabel laporan terbaru (12) |
| 6 | Waktu penanganan per dinas (12) |
Tambahan: lencana "Terlambat SLA" merah di baris tabel/urgent bila `slaDueAt < sekarang`.

### 3.5 Detail Laporan Admin
Dua kolom: kiri 8 (galeri, deskripsi, kartu AI + Koreksi, peta, log), kanan 4 sticky (Penanganan, Status, Bukti, Catatan, Info Pelapor). Tombol aksi di header: Ubah Status, Tugaskan, Tolak.

## 4. Matriks State per Layar

| Layar | Kosong | Loading | Error | Offline | Izin ditolak |
|---|---|---|---|---|---|
| Beranda | "Belum ada laporan di sekitarmu" | Skeleton kartu | Kartu "Gagal memuat" + Coba lagi | Banner oranye | Lokasi: ajakan aktifkan |
| Foto | - | - | "Foto tidak dapat dibaca" | - | Modal izin kamera |
| Lokasi | - | Spinner di pin | "Alamat tidak ditemukan, geser pin" | Peta abu + alamat manual | Modal izin lokasi |
| Hasil AI | - | Animasi analisis | Mode manual | Draf tersimpan | - |
| Laporan Saya | Ilustrasi + "Buat Laporan Pertama" | Skeleton | Coba lagi | Data tersimpan terakhir | - |
| Peta | "Tidak ada laporan di area ini" | Peta + spinner | Peta abu | Pesan offline | Pusat default wilayah |
| Notifikasi | "Belum ada notifikasi" | Skeleton | Coba lagi | - | - |
| Admin tabel | "Tidak ada laporan yang cocok dengan filter" + tombol Reset | Skeleton baris | Banner error | - | - |

## 5. Microcopy (Bahasa Indonesia)

### Tombol & Label
| Konteks | Teks |
|---|---|
| CTA utama | Buat Laporan |
| Langkah | Lanjut / Kirim Laporan / Kembali |
| AI | Dianalisis AI · Ubah · Keyakinan AI 92% |
| Status | Menunggu / Diverifikasi / Diproses / Selesai / Ditolak |
| Urgensi | Rendah / Sedang / Tinggi / Kritis |
| Dukung | Dukung Laporan Ini (24) |
| Anonim | Laporkan secara anonim |

### Pesan Sistem
| Situasi | Teks |
|---|---|
| Sukses kirim | "Laporan terkirim! Biasanya ditanggapi dalam 1-2 hari." |
| OTP salah | "Kode salah. Sisa percobaan: 3." |
| OTP kedaluwarsa | "Kode sudah kedaluwarsa. Minta kode baru." |
| Izin kamera | "Izinkan akses kamera agar kamu bisa memotret masalahnya." |
| Izin lokasi | "Izinkan lokasi supaya petugas tahu ke mana harus datang. Kamu juga bisa menggeser pin di peta." |
| Foto buram | "Fotonya kurang jelas. Coba ambil dari jarak 2-3 meter dengan cahaya cukup." |
| Bukan masalah | "Foto ini sepertinya bukan masalah di fasilitas umum. Coba foto lain?" |
| Batas harian | "Kamu sudah mencapai batas 10 laporan hari ini. Coba lagi besok." |
| Offline | "Kamu sedang offline. Laporanmu tersimpan dan akan dikirim saat online." |
| Peringatan privasi | "Hindari memotret wajah orang dan plat nomor ya." |
| Hapus akun | "Akunmu akan dihapus. Laporanmu tetap ada tanpa namamu." |
| Admin: tolak | "Tulis alasan penolakan agar warga paham." |
| Admin: selesai | "Unggah minimal 1 foto bukti penyelesaian." |

### Nada
Ramah, singkat, aktif, hindari istilah teknis dan singkatan birokrasi. Gunakan "kamu" di sisi warga; bahasa formal ringkas di sisi admin.

## 6. Notifikasi (Template)
| Pemicu | Judul | Isi |
|---|---|---|
| Dibuat | Laporan diterima | Laporan {ticket} sudah kami terima. |
| Diverifikasi | Laporan diverifikasi | Laporan {ticket} diverifikasi dan diteruskan ke {dinas}. |
| Diproses | Sedang ditangani | {dinas} sedang menangani laporan {ticket}. |
| Selesai | Laporan selesai | Laporan {ticket} telah selesai ditangani. Lihat buktinya. |
| Ditolak | Laporan belum dapat diproses | {alasan} |

## 7. Aksesibilitas (Daftar Periksa)
- Kontras teks >= 4.5:1; status memakai ikon + teks, bukan warna saja
- Target sentuh >= 44x44px; jarak antar target >= 8px
- Teks isi >= 16px di mobile, mendukung perbesaran font sistem hingga 200%
- Semua gambar bermakna punya `alt`; ikon dekoratif `aria-hidden`
- Fokus keyboard terlihat; urutan tab logis; modal menjebak fokus
- Form: label terhubung, pesan error terhubung via `aria-describedby`
- Peta: sediakan alternatif daftar; marker dapat difokus
- Animasi menghormati `prefers-reduced-motion`
- Atribut `lang="id"`

## 8. Responsif
| Breakpoint | Perilaku |
|---|---|
| < 768 | Layout warga penuh; admin menampilkan peringatan "gunakan layar lebih lebar" + tampilan ringkas (daftar + detail) |
| 768-1199 | Sidebar ikon, grid 8 kolom |
| >= 1200 | Layout desktop penuh |

## 9. Motion
| Elemen | Durasi | Easing |
|---|---|---|
| Transisi layar | 250 ms | ease-out slide |
| Tekan tombol | 100 ms | scale 0.98 |
| Animasi AI | berulang | pulse indigo |
| Centang sukses | 600 ms | gambar garis |
| Skeleton | 1,2 dtk | shimmer |


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Warna dan tipografi** memberi kesan terpercaya namun ramah; indigo khusus AI, merah/oranye/hijau khusus status.
2. **Microcopy** singkat dan aktif ("Dukung Laporan Ini", "Ambil Ulang Foto"), bukan istilah birokrasi.
3. **Skeleton, toast, dan animasi** memberi umpan balik halus dan tidak mengganggu (menghormati `prefers-reduced-motion`).
4. **Navigasi bottom-nav + FAB** menaruh aksi utama di jangkauan jempol; bottom-nav disembunyikan saat alur lapor agar fokus.
5. **Matriks state** memastikan tiap layar punya wajah untuk kosong, memuat, error, offline, dan izin ditolak.
6. **Aksesibilitas** (kontras, 44 px, label, fokus keyboard) membuat aplikasi bisa dipakai semua orang.
7. **Alur lapor 3 langkah** memecah tugas besar menjadi langkah kecil dengan stepper agar warga tidak tersesat.
8. **Kartu Hasil AI** menyajikan kategori, urgensi, dinas, dan alasan dengan tombol "Ubah" per baris, sehingga koreksi terasa mudah.
9. **Paling penting, UI yang jujur:** confidence rendah ditampilkan apa adanya dan meminta pilihan manual, disclaimer "Kamu bisa mengoreksi" selalu ada, dan status ditampilkan tanpa dipoles. Kejujuran antarmuka inilah yang membangun kepercayaan.
