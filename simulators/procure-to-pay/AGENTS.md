# Simulator Procure-to-Pay

| Item | Isi |
|---|---|
| Pemilik | Febriana Susilowati |
| Academy | Academy of Supply Chain and Operations |
| PIC LD (konten) | Uum, Rizal |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | Bootcamp Procurement & Purchasing Specialist; WPB Dasar Procurement & Purchasing; WPB Procurement Excellence; WPB Supplier Scorecard |
| URL peserta | `/procure-to-pay` |
| URL admin | `/admin/procure-to-pay` |
| Awalan tabel | `p2p_` |
| Format branch | `procure-to-pay/<fitur>`, misalnya `procure-to-pay/langkah-1` |

## Lingkup

Satu siklus pengadaan: PR, perbandingan penawaran vendor, PO, GR, pencocokan PO, GR, dan invoice, lalu supplier scorecard.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/procure-to-pay/`
- `app/admin/procure-to-pay/`
- `simulators/procure-to-pay/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_p2p_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `procure-to-pay:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `p2p_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
