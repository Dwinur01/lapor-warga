# LaporWarga: Paket Dokumentasi

Platform pelaporan masalah publik berbasis AI (foto + lokasi, triase Gemini, dashboard dinas, pelacakan transparan).

## Isi Paket

### Mulai dari Sini
| File | Fungsi |
|---|---|
| `00-CARA-KERJA-SISTEM.md` | Cara kerja seluruh sistem, 12 tingkat dari yang paling sepele sampai yang paling penting |

### Inti (Produk & Kebutuhan)
| File | Fungsi |
|---|---|
| `01-PRD.md` | Tujuan, persona, user story, metrik, risiko, milestone |
| `02-SRS.md` | Kebutuhan fungsional/non-fungsional, aturan bisnis, diagram |
| `11-USE-CASE-SPEC.md` | 10 use case rinci (alur utama, alternatif, pascakondisi) |

### Desain & UX
| File | Fungsi |
|---|---|
| `10-UX-SPEC.md` | Sitemap, navigasi, layout layar kunci, matriks state, microcopy, aksesibilitas |
| (`design/` dari Stitch) | Screen + code.html + DESIGN.md |

### Teknis
| File | Fungsi |
|---|---|
| `03-DATABASE.md` + `prisma/schema.prisma` | ERD, aturan data, seed, skema migrasi |
| `04-API-SPEC.md` + `openapi.yaml` | Kontrak endpoint (manusia + mesin) |
| `05-GEMINI-TRIAGE.md` | Prompt sistem, skema JSON, kode integrasi, evaluasi akurasi |
| `08-ARSITEKTUR-DAN-ADR.md` | Arsitektur, 10 keputusan teknis, observability, jalur skala, konvensi |
| `09-KEAMANAN-DAN-PRIVASI.md` | Model ancaman, OWASP, retensi data, UU PDP, draf Kebijakan Privasi & Syarat |
| `12-DEVOPS-DEPLOY.md` | Docker, Nginx, CI/CD, cadangan, pemantauan, runbook, go-live |

### Pelaksanaan & Mutu
| File | Fungsi |
|---|---|
| `06-IMPLEMENTATION-PROMPTS.md` | Prompt Master + Fase 0-8 untuk AI agent |
| `AGENTS.md` | Aturan agen (taruh di root repo) |
| `07-TEST-PLAN-DAN-ROADMAP.md` | Kasus uji, UAT, roadmap 6 minggu |
| `13-PANDUAN-PENGGUNA.md` | Manual warga dan admin, FAQ, glosarium |
| `.env.example` | Contoh variabel lingkungan |

## Urutan Pemakaian

1. **Perbaiki desain di Stitch** memakai prompt revisi (warna urgensi, lonceng ganda, sidebar sticky, data Gresik, layar hasil AI), lalu ekspor ulang.
2. Buat repositori. Salin dokumen ini ke `docs/`, hasil Stitch ke `design/`, `prisma/schema.prisma` ke `server/prisma/`, dan `AGENTS.md` ke root repositori.
3. Buka `06-IMPLEMENTATION-PROMPTS.md`. Tempel **Prompt Master** sekali, lalu jalankan **Fase 0 sampai 8 berurutan** di agen coding. Uji dan commit tiap fase.
4. Siapkan 50 foto uji untuk evaluasi AI sejak Fase 4 (`05-GEMINI-TRIAGE.md` bagian 9).
5. Lakukan wawancara lapangan dan ukur baseline (PRD bagian 12) paralel dengan pengembangan.
6. Pengujian, deploy, UAT, pilot.

## Keputusan Teknis Utama

| Topik | Keputusan | Alasan |
|---|---|---|
| Peta | Leaflet + OpenStreetMap | Gratis, tanpa kartu kredit |
| OTP | Antarmuka `OtpProvider`, mode konsol saat dev | Hindari biaya SMS/WA saat pengembangan |
| Routing dinas | Tabel kategori ke dinas, bukan keputusan AI | Dapat diaudit dan diubah admin |
| Nilai AI vs final | Disimpan terpisah | Menghitung akurasi AI dan transparansi |
| Ukuran dari foto | Dilarang (hanya kualitatif) | AI tidak dapat mengukur kedalaman/luas secara andal |
| Penyimpanan foto | Lokal (MVP), dapat diganti S3 | Sederhana dulu |

## Catatan
- Dokumen ini hidup: ubah SRS/API lebih dulu bila ada perubahan keputusan, baru minta agen menyesuaikan kode.
- Nama model Gemini, penyedia OTP, dan nama dinas bersifat **konfigurasi**; sesuaikan dengan kondisi sebenarnya.


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Buka README ini dulu** untuk tahu isi paket dan urutan pakai.
2. **Baca `00-CARA-KERJA-SISTEM.md`** agar paham keseluruhan sistem dari tampilan sampai prinsip inti sebelum menyentuh detail.
3. **Baca PRD** untuk tahu *mengapa*, **SRS** untuk tahu *apa*, **API/DB/AI** untuk tahu *bagaimana*.
4. **Siapkan desain** (revisi Stitch) agar agen punya acuan visual.
5. **Jalankan fase implementasi berurutan** dengan Prompt Master dan `AGENTS.md`.
6. **Uji, deploy, pilot.**
7. **Paling penting, jaga dokumen tetap hidup:** bila keputusan berubah, perbarui SRS dan API-SPEC lebih dulu, baru minta agen menyesuaikan kode. Dokumen yang usang lebih berbahaya daripada tidak ada dokumen.
