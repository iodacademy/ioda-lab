# Simulator Warehouse Stock Accuracy dan Cycle Count

| Item | Isi |
|---|---|
| Pemilik | Jihan Kusumawardhani |
| Academy | Academy of Supply Chain and Operations |
| PIC LD (konten) | Uum, Rizal |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB Warehouse Inventory Control; Bootcamp Manajemen Logistik dan Gudang |
| URL peserta | `/warehouse` |
| URL admin | `/admin/warehouse` |
| Awalan tabel | `wh_` |
| Format branch | `warehouse/<fitur>`, misalnya `warehouse/langkah-1` |

## Lingkup

Menghitung selisih unit, nilai selisih, dan persen akurasi per SKU, menentukan tindak lanjut, lalu menyusun jadwal cycle count berbasis prioritas ABC.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/warehouse/`
- `app/admin/warehouse/`
- `simulators/warehouse/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_wh_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `warehouse:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `wh_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
