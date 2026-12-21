# Simulator OSS Perizinan

| Item | Isi |
|---|---|
| Pemilik | Ilma Navila |
| Academy | Academy of Legal and Law |
| PIC LD (konten) | Uum |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Praktik Mengajukan Perizinan Perusahaan melalui OSS; Bootcamp Strategi Perizinan dan Legal Setup Bisnis via OSS RBA |
| URL peserta | `/oss-perizinan` |
| URL admin | `/admin/oss-perizinan` |
| Awalan tabel | `oss_` |
| Format branch | `oss-perizinan/<fitur>`, misalnya `oss-perizinan/langkah-1` |

## Lingkup

Memilih KBLI, menentukan tingkat risiko dan jenis izin dari tabel aturan, lalu mengisi formulir latihan, LKPM, dan kalender kepatuhan. Tampilan generik berlabel Simulasi Latihan dan tidak meniru desain OSS.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/oss-perizinan/`
- `app/admin/oss-perizinan/`
- `simulators/oss-perizinan/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_oss_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `oss-perizinan:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `oss_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
