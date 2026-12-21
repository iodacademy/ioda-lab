# Simulator Payroll, BPJS, dan PPh 21 TER

| Item | Isi |
|---|---|
| Pemilik | Selvi Ijayanti |
| Academy | Academy of Human Capital Development |
| PIC LD (konten) | Rizal |
| User yang menyetujui | Rizal dan tim Product |
| Kelas terkait | WPB HR Specialist: Rekrutmen & Payroll; Bootcamp HR Generalist; Bootcamp HR Payroll Specialist; WPB PPh 21 Skema TER |
| URL peserta | `/payroll` |
| URL admin | `/admin/payroll` |
| Awalan tabel | `payroll_` |
| Format branch | `payroll/<fitur>`, misalnya `payroll/langkah-1` |

## Lingkup

Menghitung upah, lembur, iuran BPJS, dan PPh 21 TER secara berurutan untuk beberapa karyawan contoh. Tarif BPJS dan TER disimpan sebagai data yang bisa diperbarui.

Rincian alur, fitur, dan definisi selesai ada di tab simulator ini di Brief Proyek Ioda Lab.

## File yang Boleh Diubah

- `app/payroll/`
- `app/admin/payroll/`
- `simulators/payroll/`, kecuali `AGENTS.md` dan `CLAUDE.md`
- File migrasi baru di `supabase/migrations/` dengan nama `<14 digit waktu>_payroll_<keterangan>.sql`

## File yang Dilarang Diubah

- `shared/` dan semua file konfigurasi di akar repo. Butuh perubahan di sana? Tulis usulan untuk Ilma.
- Folder simulator lain.
- File migrasi yang sudah ada, termasuk milik simulator ini sendiri.
- `AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`, dan `docs/`.

## Catatan Teknis

- Peserta tidak login. Progres disimpan di local storage dengan kunci yang diawali `payroll:`.
- Hasil dikirim ke Student Center hanya lewat komponen di `shared/student-center/`, tidak lewat kode sendiri.
- Kasus, dataset, kunci jawaban, toleransi, dan tabel referensi disimpan di tabel `payroll_*` atau `settings`, bukan ditulis langsung di kode.
- Selama konten dari PIC LD belum masuk, pakai data contoh yang diberi label Data Contoh.
