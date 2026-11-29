# Spesifikasi Use Case: LaporWarga
Format: aktor, prasyarat, pemicu, alur utama, alur alternatif, pascakondisi, aturan.

---

## UC-01: Masuk dengan OTP
| | |
|---|---|
| Aktor | Warga |
| Prasyarat | Memiliki nomor HP aktif |
| Pemicu | Membuka aplikasi tanpa sesi |
| **Alur utama** | 1. Warga memasukkan nomor HP. 2. Sistem memvalidasi format (+62) dan mengirim OTP. 3. Warga memasukkan 6 digit. 4. Sistem memverifikasi. 5. Jika pengguna baru, sistem meminta nama dan persetujuan Kebijakan Privasi. 6. Sistem menerbitkan sesi dan membuka Beranda |
| Alternatif | A1. Nomor tidak valid: pesan error di bawah input. A2. OTP salah: sisa percobaan berkurang; setelah 5 kali, terkunci 15 menit. A3. OTP kedaluwarsa: tombol kirim ulang (1x/60 dtk). A4. Penyedia OTP gagal: pesan "Coba lagi nanti" |
| Pascakondisi | Sesi aktif (access + refresh token); `consentAt` tercatat untuk pengguna baru |
| Aturan | FR-AUTH-01..04, NFR-SEC-03 |

---

## UC-02: Membuat Laporan dengan Triase AI
| | |
|---|---|
| Aktor | Warga (utama), Gemini (sistem eksternal) |
| Prasyarat | Sudah masuk; izin kamera/lokasi tersedia atau pin manual |
| Pemicu | Menekan "Buat Laporan" |
| **Alur utama** | 1. Warga mengambil 1-3 foto. 2. Sistem memvalidasi tipe/ukuran. 3. Warga menentukan lokasi (GPS atau geser pin), mengisi deskripsi opsional, memilih anonim bila perlu. 4. Warga menekan "Analisis dengan AI". 5. Sistem mengompres foto, mengirim ke Gemini, memvalidasi JSON, menentukan dinas lewat routing, menyimpan draf. 6. Sistem menampilkan hasil AI. 7. Warga meninjau dan menekan "Kirim Laporan". 8. Sistem membuat laporan, tiket, `slaDueAt`, `StatusLog(BARU)`, notifikasi. 9. Sistem menampilkan layar sukses + tiket |
| Alternatif | A1. Foto bukan masalah publik: sistem menolak (422), warga mengganti foto. A2. Confidence < ambang: warga wajib memilih kategori. A3. Gemini gagal/timeout: mode manual (kategori + urgensi manual), `aiStatus=FAILED`. A4. Warga mengubah kategori/urgensi/dinas: `aiCorrected=true`. A5. Offline saat kirim: draf disimpan lokal, dikirim ulang saat online. A6. Batas 10 laporan/hari tercapai: ditolak dengan pesan. A7. Laporan serupa dalam radius 50 m: tawarkan "Dukung laporan ini" (opsional/fase lanjut) |
| Pascakondisi | Laporan berstatus `BARU`; admin dinas terkait dapat melihatnya |
| Aturan | FR-REP-01..09, FR-AI-01..08, SRS 5.2, 5.4 |

---

## UC-03: Memantau Laporan
| | |
|---|---|
| Aktor | Warga |
| Prasyarat | Memiliki minimal satu laporan |
| **Alur utama** | 1. Warga membuka "Laporan Saya" atau notifikasi. 2. Memilih laporan. 3. Sistem menampilkan detail, timeline, petugas, dan bukti (bila selesai). 4. Warga dapat berkomentar atau membagikan |
| Alternatif | A1. Laporan ditolak: tampil alasan penolakan. A2. Laporan melewati SLA: warga melihat estimasi diperbarui (tanpa menyalahkan dinas, teks netral) |
| Aturan | FR-TRK-01..07 |

---

## UC-04: Mendukung dan Mengomentari Laporan
| | |
|---|---|
| Aktor | Warga |
| **Alur utama** | 1. Warga membuka laporan publik. 2. Menekan "Dukung" (sekali per laporan). 3. Menulis komentar (maks 1000 karakter) |
| Alternatif | A1. Sudah mendukung: tombol berubah menjadi "Batal dukung". A2. Komentar melanggar kebijakan: dapat disembunyikan admin |
| Aturan | FR-TRK-04 |

---

## UC-05: Verifikasi dan Koreksi Hasil AI
| | |
|---|---|
| Aktor | Admin dinas |
| Prasyarat | Login admin; ada laporan `BARU` |
| **Alur utama** | 1. Admin membuka Dashboard lalu daftar Laporan Urgent. 2. Membuka detail laporan. 3. Meninjau foto, lokasi, dan hasil AI. 4. Bila sesuai, menekan "Verifikasi" (status `DIVERIFIKASI`). 5. Bila tidak sesuai, menekan "Koreksi Hasil AI" dan memilih kategori/urgensi/dinas yang benar |
| Alternatif | A1. Laporan milik dinas lain: admin menggunakan "Teruskan ke dinas" (mengubah `departmentId`). A2. Laporan tidak layak: "Tolak" dengan alasan wajib |
| Pascakondisi | `StatusLog` tercatat; `aiCorrected` diperbarui; SLA dihitung ulang jika urgensi berubah; warga dinotifikasi |
| Aturan | FR-ADM-03..05, FR-AI-07 |

---

## UC-06: Menugaskan Petugas
| | |
|---|---|
| Aktor | Admin dinas |
| Prasyarat | Laporan `DIVERIFIKASI` |
| **Alur utama** | 1. Admin memilih petugas dari dinas. 2. Menyimpan penugasan. 3. Sistem menetapkan `assigneeId`, status `DIPROSES`, mencatat log, dan mengirim notifikasi ke petugas dan warga |
| Alternatif | A1. Petugas nonaktif tidak muncul di daftar. A2. Penugasan massal lewat aksi massal |
| Aturan | FR-ADM-03, FR-ADM-06 |

---

## UC-07: Menyelesaikan Laporan dengan Bukti
| | |
|---|---|
| Aktor | Petugas, Admin |
| Prasyarat | Laporan `DIPROSES` dan ditugaskan |
| **Alur utama** | 1. Petugas menyelesaikan pekerjaan di lapangan. 2. Mengunggah minimal 1 foto bukti. 3. Mengubah status menjadi `SELESAI` dengan catatan. 4. Sistem mengisi `resolvedAt`, menyimpan foto bertipe `PROOF`, mencatat log, dan menotifikasi warga |
| Alternatif | A1. Tanpa foto bukti: sistem menolak (409). A2. Warga merasa belum selesai: komentar; admin dapat membuka ulang (`DIPROSES`) dengan alasan |
| Aturan | FR-ADM-04, SRS 5.1 |

---

## UC-08: Melihat Dashboard & Analitik
| | |
|---|---|
| Aktor | Admin, Super Admin |
| **Alur utama** | 1. Admin membuka Dashboard. 2. Mengubah periode (7/30/90 hari). 3. Melihat kartu, peta, urgent, grafik, tabel, kinerja dinas. 4. Membuka Analitik untuk KPI, akurasi AI, area rawan. 5. Mengekspor data |
| Alternatif | A1. Admin dinas hanya melihat data dinasnya. A2. Data kosong: tampil state kosong |
| Aturan | FR-ADM-01, 09, 10, 12 |

---

## UC-09: Mengelola Master Data & Pengaturan
| | |
|---|---|
| Aktor | Super Admin |
| **Alur utama** | 1. Membuka Dinas/Kategori/Pengguna/Pengaturan. 2. Menambah/mengubah/menonaktifkan data. 3. Mengubah routing kategori ke dinas, ambang confidence AI, SLA, batas harian. 4. Sistem mencatat perubahan dan berlaku untuk proses berikutnya |
| Alternatif | A1. Dinas yang masih memiliki laporan aktif tidak dapat dihapus, hanya dinonaktifkan |
| Aturan | FR-ADM-11 |

---

## UC-10: Menghapus Akun
| | |
|---|---|
| Aktor | Warga |
| **Alur utama** | 1. Warga memilih "Hapus Akun" di Profil. 2. Sistem meminta konfirmasi. 3. Sistem menganonimkan `User`, mencabut token, dan mempertahankan laporan tanpa identitas |
| Aturan | NFR-PRV-04 |

---

## Matriks Aktor vs Use Case

| Use Case | Warga | Petugas | Admin | Super Admin | Gemini |
|---|---|---|---|---|---|
| UC-01 Masuk OTP | ● | | | | |
| UC-02 Buat Laporan | ● | | | | ● |
| UC-03 Pantau | ● | | | | |
| UC-04 Dukung/Komentar | ● | | | | |
| UC-05 Verifikasi/Koreksi AI | | | ● | ● | |
| UC-06 Tugaskan | | | ● | ● | |
| UC-07 Selesaikan + bukti | | ● | ● | | |
| UC-08 Dashboard/Analitik | | | ● | ● | |
| UC-09 Master data | | | | ● | |
| UC-10 Hapus akun | ● | | | | |


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

Urutan di bawah dari use case paling sederhana sampai yang paling menentukan:

1. **UC-04 Dukung/Komentar:** satu ketukan; kunci gabungan database mencegah dukungan ganda.
2. **UC-10 Hapus Akun:** identitas dianonimkan, laporan tetap ada tanpa nama.
3. **UC-01 Masuk OTP:** OTP berhash, kedaluwarsa, dibatasi; menghasilkan sesi dua token.
4. **UC-03 Memantau Laporan:** timeline dibangun dari `StatusLog`, bukti ditampilkan saat selesai.
5. **UC-08 Dashboard & Analitik:** angka dihitung server dari laporan dan log, dibatasi per dinas.
6. **UC-09 Master Data:** Super Admin mengatur dinas, kategori, routing, ambang AI, dan SLA tanpa mengubah kode.
7. **UC-06 Menugaskan Petugas:** menetapkan petugas dan status `DIPROSES`, lengkap dengan log dan notifikasi.
8. **UC-07 Menyelesaikan dengan Bukti:** status `SELESAI` hanya sah dengan foto bukti, sehingga "selesai" bisa diverifikasi.
9. **UC-05 Verifikasi & Koreksi AI:** manusia menjadi penjaga mutu atas usulan AI, dan koreksinya dicatat sebagai bahan belajar.
10. **UC-02 Membuat Laporan dengan Triase AI (paling penting):** pintu masuk seluruh sistem. Ia mengubah foto warga menjadi laporan terstruktur, berprioritas, bertenggat, dan siap ditangani, dengan kegagalan AI tetap tertangani lewat mode manual.
