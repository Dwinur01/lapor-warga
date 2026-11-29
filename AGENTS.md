# AGENTS.md: Aturan untuk AI Coding Agent (LaporWarga)

Letakkan file ini di **root repositori**. Agen wajib membacanya sebelum bekerja.

## Proyek
LaporWarga: platform pelaporan masalah publik dengan triase foto oleh Gemini. Monorepo `server/` (Express + Prisma + MySQL) dan `web/` (React + Vite + TS + Tailwind).

## Sumber Kebenaran (urutan prioritas jika konflik)
1. `docs/02-SRS.md` (kebutuhan + aturan bisnis)
2. `docs/04-API-SPEC.md` dan `docs/openapi.yaml` (kontrak API)
3. `server/prisma/schema.prisma` dan `docs/03-DATABASE.md`
4. `docs/05-GEMINI-TRIAGE.md` (prompt dan skema AI)
5. `docs/10-UX-SPEC.md` + `design/` (UI)
6. `docs/09-KEAMANAN-DAN-PRIVASI.md` (batasan keamanan)
Jika masih ambigu: **tanya**, jangan menebak.

## Perintah
```
npm run dev                         # server + web
npm run test --workspace server     # tes backend
npm run test --workspace web        # tes frontend
npm run lint && npm run typecheck
npx prisma migrate dev              # migrasi (di server/)
npm run seed --workspace server
npm run eval:ai --workspace server  # evaluasi akurasi AI
```

## Aturan Wajib
1. Kerjakan **satu fase** per permintaan (lihat `docs/06-IMPLEMENTATION-PROMPTS.md`). Jangan menambah fitur di luar fase.
2. TypeScript strict; tanpa `any` yang tidak beralasan.
3. Semua input divalidasi **Zod**; query hanya lewat **Prisma**.
4. Respons API wajib `{success, data, meta}` atau `{success:false, error:{code,message,details}}`.
5. **Jangan** menaruh rahasia di kode. Semua dari `.env`. **Jangan** pernah mengirim kunci API ke klien.
6. Dinas tujuan **ditentukan tabel routing**, bukan keluaran AI. Nilai AI dan nilai final **disimpan terpisah**.
7. AI **dilarang** mengeluarkan ukuran presisi (cm, m²). Filter keluaran sesuai docs/05 bagian 6.
8. Perubahan status wajib: validasi transisi (SRS 5.1), `StatusLog` dalam transaksi yang sama, notifikasi ke pihak terkait.
9. Foto: cek magic bytes, re-encode Sharp, hapus EXIF, nama acak.
10. Pelapor anonim tidak boleh bocor di respons publik.
11. Teks UI Bahasa Indonesia, nada ramah dan singkat (docs/10 bagian 5).
12. Gemini **di-mock** pada tes otomatis.
13. Tiap fitur baru: tes + pembaruan dokumen terkait jika kontrak berubah.

## Koreksi Desain Wajib
- Warna urgensi: Kritis merah solid, Tinggi merah pastel, Sedang oranye pastel, Rendah hijau pastel. Indigo hanya untuk elemen AI.
- Satu ikon lonceng notifikasi di Beranda.
- Sidebar admin sticky setinggi layar.
- Data contoh wilayah Gresik, Jawa Timur.
- Layar hasil AI tanpa progres ganda dan tanpa klaim ukuran presisi.

## Gaya Kode
- `camelCase` fungsi/variabel, `PascalCase` komponen/tipe, `kebab-case` file non-komponen, `UPPER_SNAKE` konstanta.
- Commit gaya Conventional Commits.
- Komponen UI kecil, dapat dipakai ulang, di `web/src/components/ui`.
- Hindari komentar yang hanya mengulang kode; jelaskan *mengapa*.

## Definition of Done (per tugas)
- [ ] Sesuai FR/NFR di SRS dan kontrak API
- [ ] Tes relevan ditambahkan dan lulus
- [ ] `lint` dan `typecheck` bersih
- [ ] State kosong/loading/error ditangani
- [ ] Tidak ada rahasia/log data pribadi
- [ ] Ringkasan perubahan + cara menguji ditulis di akhir

## Yang Tidak Boleh Dilakukan
- Mengganti stack atau menambah dependensi besar tanpa izin
- Mengubah skema database tanpa migrasi dan pembaruan `docs/03`
- Menonaktifkan validasi, rate limit, atau pemeriksaan otorisasi demi "menyelesaikan" tugas
- Menyimpan atau menampilkan nomor HP di sisi publik


---

## Cara Kerja Sistem: dari yang Paling Sepele sampai yang Paling Penting
_Bagian ini menjelaskan cara kerja sistem dari sudut pandang dokumen ini, diurutkan dari hal terkecil sampai yang paling menentukan. Versi lengkap lintas-lapisan ada di `00-CARA-KERJA-SISTEM.md`._

1. **Perintah** (`npm run dev`, `test`, `lint`, `typecheck`) adalah tombol dasar yang harus bisa dijalankan agen di setiap tugas.
2. **Gaya kode** (penamaan, commit) menjaga konsistensi.
3. **Definition of Done** memastikan tugas dianggap selesai hanya bila tes, lint, state UI, dan ringkasan sudah ada.
4. **Aturan validasi dan respons API** menjaga kontrak tetap seragam.
5. **Foto dan privasi:** magic bytes, EXIF dibuang, pelapor anonim tidak bocor.
6. **Aturan AI:** routing dari tabel, nilai AI dan final terpisah, tanpa ukuran presisi, Gemini di-mock saat tes.
7. **Aturan status:** transisi sah, log dan notifikasi dalam transaksi yang sama.
8. **Paling penting, larangan:** jangan mematikan validasi, rate limit, atau otorisasi demi "menyelesaikan" tugas, jangan mengubah skema tanpa migrasi dan dokumen, jangan menaruh rahasia di kode. Pagar ini menjaga sistem tetap aman walau ditulis cepat oleh agen.
