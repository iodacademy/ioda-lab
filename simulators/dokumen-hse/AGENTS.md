# Simulator Dokumen HSE

| Item | Isi |
|---|---|
| Pemilik | Vanya Intan Amabel Adelia |
| Academy | Academy of HSE |
| PIC LD (konten) | Zulfa/Ghea |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Dokumen Lingkungan HSE; WPB K3 Emergency Response; WPB Pertek Air Limbah; Bootcamp Manajemen Logistik dan Gudang |
| URL peserta | `/dokumen-hse` |
| URL admin | `/admin/dokumen-hse` |
| Awalan tabel | `hse_` |
| Format branch | `dokumen-hse/<fitur>`, misalnya `dokumen-hse/langkah-1` |

## Lingkup

Tiga modul: matriks risiko HIRADC, checklist inspeksi APAR pada denah gudang contoh, dan matriks RKL-RPL dengan neraca air yang dihitung otomatis.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/dokumen-hse/`
- `app/admin/dokumen-hse/`
- `simulators/dokumen-hse/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_hse_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `dokumen-hse:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `hse_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
