# Simulator Talent Mapping dan Learning Development

| Item | Isi |
|---|---|
| Pemilik | Selvi Ijayanti |
| Academy | Academy of Human Capital Development |
| PIC LD (konten) | Rizal |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Talent Management; WPB TNA; WPB OKR & KPI; Bootcamp L&D Specialist; Bootcamp Learning Designer |
| URL peserta | `/talent-mapping` |
| URL admin | `/admin/talent-mapping` |
| Awalan tabel | `talent_` |
| Format branch | `talent-mapping/<fitur>`, misalnya `talent-mapping/langkah-1` |

## Lingkup

Memetakan karyawan contoh ke 9-Box, menghitung gap kompetensi (TNA), lalu menyusun IDP dari hasil gap.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/talent-mapping/`
- `app/admin/talent-mapping/`
- `simulators/talent-mapping/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_talent_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `talent-mapping:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `talent_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
