# Simulator Quality and Regulatory

| Item | Isi |
|---|---|
| Pemilik | Vanya Intan Amabel Adelia |
| Academy | Academy of Quality and Regulatory |
| PIC LD (konten) | Uum |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Basic R&D Kosmetik; WPB Food Safety BPOM; WPB Healthcare Regulatory; WPB QA/QC Farmasi |
| URL peserta | `/quality-regulatory` |
| URL admin | `/admin/quality-regulatory` |
| Awalan tabel | `qr_` |
| Format branch | `quality-regulatory/<fitur>`, misalnya `quality-regulatory/langkah-1` |

## Lingkup

Tiga modul: formula sheet kosmetik, pemeriksa label dan klaim, serta review hasil uji QC (Release, Reject, atau Karantina).

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/quality-regulatory/`
- `app/admin/quality-regulatory/`
- `simulators/quality-regulatory/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_qr_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `quality-regulatory:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `qr_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
