# Simulator PPIC dan Demand Planning

| Item | Isi |
|---|---|
| Pemilik | Febriana Susilowati |
| Academy | Academy of Supply Chain and Operations |
| PIC LD (konten) | Uum, Rizal |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB PPIC; WPB Demand Planning; WPB Dasar SCM FMCG; Bootcamp Supply Chain |
| URL peserta | `/ppic` |
| URL admin | `/admin/ppic` |
| Awalan tabel | `ppic_` |
| Format branch | `ppic/<fitur>`, misalnya `ppic/langkah-1` |

## Lingkup

Empat langkah berurutan: forecast moving average, safety stock dan ROP, grid MPS, lalu grid MRP dari struktur BoM.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/ppic/`
- `app/admin/ppic/`
- `simulators/ppic/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_ppic_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `ppic:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `ppic_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
