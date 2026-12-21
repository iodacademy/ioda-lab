# Simulator Legal Due Diligence Data Room

| Item | Isi |
|---|---|
| Pemilik | Ilma Navila |
| Academy | Academy of Legal and Law |
| PIC LD (konten) | Uum |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Basic Legal Due Diligence; Bootcamp Corporate Legal |
| URL peserta | `/ldd` |
| URL admin | `/admin/ldd` |
| Awalan tabel | `ldd_` |
| Format branch | `ldd/<fitur>`, misalnya `ldd/langkah-1` |

## Lingkup

Memeriksa dokumen perusahaan contoh di ruang data, mencatat temuan, dan memberi tingkat materialitas merah, kuning, atau hijau.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/ldd/`
- `app/admin/ldd/`
- `simulators/ldd/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_ldd_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `ldd:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `ldd_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
