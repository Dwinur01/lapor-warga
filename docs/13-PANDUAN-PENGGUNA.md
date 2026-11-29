# Panduan Pengguna: LaporWarga

## Bagian A: Panduan Warga

### A.1 Apa itu LaporWarga?
Aplikasi untuk melaporkan masalah di lingkunganmu (jalan rusak, sampah, banjir, lampu jalan mati, saluran tersumbat, pohon tumbang). Cukup foto, AI membantu menentukan jenis dan tingkat urgensi masalah, lalu dinas terkait menanganinya. Kamu bisa memantau sampai selesai.

### A.2 Mulai
1. Buka LaporWarga di browser HP, lalu pilih **"Tambahkan ke Layar Utama"** agar mudah dibuka.
2. Masukkan **nomor HP** lalu ketuk **Lanjutkan**.
3. Masukkan **6 digit kode OTP** yang kamu terima.
4. Pertama kali masuk, isi **nama** dan setujui **Kebijakan Privasi**.

### A.3 Membuat Laporan (kurang dari 1 menit)
1. Ketuk tombol **Buat Laporan** (kamera biru di tengah).
2. **Ambil foto** masalahnya (maks. 3 foto). Tips:
   - Foto dari jarak 2-3 meter, cahaya cukup.
   - Hindari memotret wajah orang dan plat nomor.
3. **Cek lokasi.** Pin akan mengikuti GPS-mu. Geser pin bila kurang tepat. Tambahkan deskripsi singkat bila perlu. Aktifkan **anonim** bila tidak ingin namamu terlihat publik.
4. Ketuk **Analisis dengan AI.** Tunggu beberapa detik.
5. **Periksa hasil AI:** kategori, tingkat urgensi, dan dinas tujuan. Ketuk **Ubah** jika ada yang kurang tepat.
6. Ketuk **Kirim Laporan.** Kamu akan mendapat **nomor tiket** (contoh `LW-2026-000123`).

### A.4 Memantau Laporan
- **Laporan Saya:** daftar semua laporanmu, bisa difilter berdasarkan status.
- Buka satu laporan untuk melihat **timeline**: Diterima → Diverifikasi → Diproses → Selesai.
- Saat selesai, kamu bisa melihat **foto bukti** sebelum dan sesudah.
- Notifikasi muncul di ikon lonceng setiap status berubah.

### A.5 Arti Status dan Urgensi
| Status | Arti |
|---|---|
| Menunggu | Laporan diterima, belum diperiksa |
| Diverifikasi | Sudah diperiksa dan diteruskan ke dinas |
| Diproses | Petugas sedang menangani |
| Selesai | Masalah ditangani, ada foto bukti |
| Ditolak | Tidak dapat diproses; alasan ditampilkan |

| Urgensi | Perkiraan penanganan |
|---|---|
| Kritis | Maks. 24 jam |
| Tinggi | Maks. 48 jam |
| Sedang | Maks. 5 hari |
| Rendah | Maks. 14 hari |

### A.6 Fitur Lain
- **Peta:** lihat laporan di sekitarmu, filter menurut kategori.
- **Dukung:** ketuk "Dukung" pada laporan orang lain agar lebih diprioritaskan.
- **Komentar:** tambahkan info (misalnya "masih belum diperbaiki").

### A.7 Pertanyaan Umum
| Pertanyaan | Jawaban |
|---|---|
| AI salah menentukan kategori? | Ketuk **Ubah** sebelum mengirim. Admin juga bisa mengoreksi |
| Tidak ada internet saat melapor? | Laporan tersimpan sebagai draf dan dikirim saat online |
| Kenapa laporanku ditolak? | Biasanya duplikat, bukan wewenang dinas, atau fotonya tidak jelas. Alasannya tertera di detail laporan |
| Apakah namaku terlihat orang lain? | Tidak. Nomor HP tidak pernah tampil. Nama disembunyikan bila memilih anonim |
| Berapa laporan per hari? | Maksimal 10 |
| Bagaimana menghapus akun? | Profil → Hapus Akun. Laporanmu tetap ada tanpa namamu |
| Keadaan darurat? | Hubungi **112**. LaporWarga bukan layanan darurat |

---

## Bagian B: Panduan Admin & Petugas

### B.1 Masuk
Buka `/admin/masuk`, masukkan email dan password. Hubungi Super Admin jika lupa password.

### B.2 Dashboard
- **Kartu statistik:** total, baru, diproses, selesai (dengan tren dibanding periode lalu).
- **Peta sebaran:** titik masalah dan heatmap; filter kategori.
- **Laporan Urgent:** lima laporan Kritis/Tinggi paling lama menunggu.
- **Grafik:** tren harian dan komposisi kategori.
- **Waktu penanganan per dinas:** bandingkan dengan target SLA.
Ubah periode di kanan atas (7/30/90 hari).

### B.3 Menangani Laporan: Alur Standar
1. Buka **Laporan Urgent** atau **Manajemen Laporan** (urutkan menurut urgensi/waktu).
2. Buka detail. Periksa foto, lokasi, deskripsi, dan **hasil AI**.
3. Jika AI keliru: **Koreksi Hasil AI** (kategori/urgensi/dinas).
4. **Verifikasi** laporan.
5. **Tugaskan** petugas; status otomatis menjadi *Diproses*.
6. Petugas menyelesaikan di lapangan lalu **unggah foto bukti** dan ubah status menjadi *Selesai*.
7. Warga otomatis mendapat notifikasi di setiap tahap.

### B.4 Aturan Penting
- Status **Selesai** wajib punya minimal 1 foto bukti.
- Status **Ditolak** wajib menulis alasan yang sopan dan jelas.
- **Catatan internal** tidak terlihat warga; **komentar publik** terlihat.
- Laporan berlabel **Terlambat** telah melewati SLA; prioritaskan.
- Admin dinas hanya melihat laporan dinasnya.

### B.5 Manajemen Laporan
- Gunakan **pencarian** dan **filter** (kategori, urgensi, status, dinas, wilayah, tanggal).
- **Aksi massal:** centang beberapa laporan → ubah status / tetapkan dinas / tugaskan / ekspor.
- **Tampilan Kanban:** seret kartu antar kolom status.
- **Ekspor** hasil filter ke CSV/Excel.

### B.6 Analitik
Pantau waktu respons, waktu penyelesaian, tingkat penyelesaian, **akurasi AI** (persentase hasil AI yang tidak dikoreksi), kinerja dinas, dan **area rawan** (lokasi dengan laporan berulang) untuk bahan perencanaan.

### B.7 Pengaturan (Super Admin)
| Menu | Fungsi |
|---|---|
| Dinas | Tambah/ubah/nonaktifkan dinas |
| Kategori | Atur kategori dan **routing ke dinas** |
| Petugas | Kelola akun petugas |
| Pengguna | Cari, blokir/aktifkan warga |
| Pengaturan | Ambang keyakinan AI, SLA per urgensi, batas laporan harian, template notifikasi |

### B.8 Praktik Baik
1. Mulai hari dengan membuka laporan **Kritis** dan yang **Terlambat**.
2. Tinjau secara berkala laporan yang sering dikoreksi AI; beri tahu pengembang untuk perbaikan prompt.
3. Beri catatan singkat pada setiap perubahan status agar warga paham progresnya.
4. Foto bukti harus memperlihatkan lokasi yang sama dengan foto awal.

---

## Bagian C: Glosarium
| Istilah | Arti |
|---|---|
| Triase AI | Penilaian otomatis oleh AI atas foto laporan |
| Keyakinan AI | Seberapa yakin AI dengan hasilnya (0-100%) |
| SLA | Batas waktu maksimal penanganan menurut urgensi |
| Tiket | Nomor unik laporan |
| Routing | Aturan yang menentukan dinas mana menangani kategori tertentu |


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Pasang di layar utama:** aplikasi terbuka seperti app biasa tanpa mengetik alamat.
2. **Warna status** menceritakan posisi laporan sekilas (biru menunggu, oranye diproses, hijau selesai).
3. **Titik merah di lonceng** menandakan ada kabar baru tentang laporanmu.
4. **Peta dan Dukung** memperlihatkan masalah sekitar dan membantu laporan penting naik prioritas.
5. **Masuk dengan OTP:** nomor HP + 6 digit kode, tanpa password.
6. **Membuat laporan:** foto → lokasi → periksa hasil AI → kirim; kamu selalu bisa mengoreksi AI.
7. **Memantau:** timeline menunjukkan tahap, petugas, dan bukti sebelum/sesudah.
8. **Alur admin:** urgent → detail → koreksi AI → verifikasi → tugaskan → selesai dengan bukti.
9. **Aturan wajib admin:** bukti untuk Selesai, alasan untuk Ditolak, perhatikan label Terlambat.
10. **Paling penting, hakmu sebagai warga:** laporan bisa dipantau sampai tuntas, identitasmu terlindungi (anonim bila mau), dan akunmu bisa dihapus kapan saja.
