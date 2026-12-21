# Simulator Legal Contract

| Item | Isi |
|---|---|
| Pemilik | Ilma Navila |
| Academy | Academy of Legal and Law |
| PIC LD (konten) | Uum |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | Bootcamp Corporate Legal; WPB Membuat Dokumen Legal di Perusahaan; WPB Contract Drafting |
| URL peserta | `/legal-contract` |
| URL admin | `/admin/legal-contract` |
| Awalan tabel | `legal_` |
| Format branch | `legal-contract/<fitur>`, misalnya `legal-contract/langkah-1` |

## Lingkup

Mode Susun (memilih jenis dokumen, mengisi data para pihak, menyusun klausul dari bank klausul) dan Mode Periksa (menandai kesalahan pada draf kontrak).

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/legal-contract/`
- `app/admin/legal-contract/`
- `simulators/legal-contract/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_legal_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `legal-contract:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `legal_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
