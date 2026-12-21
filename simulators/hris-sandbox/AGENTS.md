# Simulator HRIS Practice Sandbox

| Item | Isi |
|---|---|
| Pemilik | Selvi Ijayanti |
| Academy | Academy of Human Capital Development |
| PIC LD (konten) | Rizal |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Praktik HRIS; Bootcamp HR Generalist |
| URL peserta | `/hris-sandbox` |
| URL admin | `/admin/hris-sandbox` |
| Awalan tabel | `hrisbox_` |
| Format branch | `hris-sandbox/<fitur>`, misalnya `hris-sandbox/langkah-1` |

## Lingkup

HRIS latihan berisi master data karyawan, cuti, absensi, dan laporan bulanan dengan data yang sengaja tidak sinkron. Peserta menemukan dan memperbaiki data, lalu membuat laporan.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/hris-sandbox/`
- `app/admin/hris-sandbox/`
- `simulators/hris-sandbox/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_hrisbox_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `hris-sandbox:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `hrisbox_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
