# Aturan Repo Ioda Lab

Repo ini berisi satu aplikasi Next.js untuk semua simulator Ioda Lab. Setiap simulator punya folder, URL, dan awalan tabel sendiri, dan hanya pemiliknya yang mengubah folder itu. Aturan di file ini berlaku untuk developer dan untuk AI agent (Claude Code, Cursor, Codex, Copilot).

Acuan lengkap ada di Brief Proyek Ioda Lab. Acuan tampilan ada di `docs/design.md`.

## Urutan Baca untuk AI Agent

1. File ini.
2. `AGENTS.md` di folder simulator yang sedang dikerjakan, misalnya `simulators/payroll/AGENTS.md`.
3. `shared/AGENTS.md` sebelum memakai komponen dari `shared/`.
4. `docs/design.md` sebelum membuat atau mengubah tampilan.

## Menentukan Simulator yang Sedang Dikerjakan

AI agent menentukan simulator dari nama branch aktif (`git branch --show-current`).

- Format branch: `<folder-simulator>/<fitur>`, misalnya `payroll/hitung-bpjs`.
- Ilma memakai `shared/<fitur>` untuk pekerjaan di `shared/` dan kerangka aplikasi.
- Jika nama branch tidak sesuai format, atau sedang di `main`, AI agent bertanya dulu simulator mana yang dikerjakan sebelum mengubah file apa pun.

## Struktur Folder dan Pemilik

| Folder atau file | Isi | Pemilik |
|---|---|---|
| `app/<simulator>/` | Halaman peserta, URL `/<simulator>` | Pemilik simulator |
| `app/admin/<simulator>/` | Halaman kelola konten, URL `/admin/<simulator>` | Pemilik simulator |
| `simulators/<simulator>/` | Logika pengecekan, komponen khusus, tipe data | Pemilik simulator |
| `app/layout.tsx`, `app/page.tsx`, `app/admin/` (login dan tampilan dasar), `public/` | Kerangka aplikasi, login admin, tampilan dasar admin | Ilma |
| `shared/simulator/` | Kerangka simulator, alur langkah, local storage, skor | Ilma |
| `shared/admin/` | Komponen admin: tabel data, formulir, unggah file, status konten, pratinjau | Ilma |
| `shared/student-center/` | Pengiriman dan penerimaan postMessage, termasuk cek asal domain | Ilma |
| `shared/supabase/`, `shared/ui/` | Klien Supabase dan komponen tampilan sesuai `docs/design.md` | Ilma |
| File konfigurasi di akar (`package.json`, `next.config.*`, `tsconfig.json`, `wrangler.*`, `.gitignore`) dan `supabase/config.toml` | Konfigurasi aplikasi dan Supabase | Ilma |
| `supabase/migrations/` | File migrasi `<waktu>_<awalan>_<keterangan>.sql` | Pemilik awalan; awalan `shared_` milik Ilma |
| `docs/` | Acuan desain | Rama |
| `AGENTS.md`, `CLAUDE.md` di semua lokasi, `ownership.json`, `.github/`, `scripts/` | Aturan repo, aturan AI agent, CODEOWNERS, pemeriksaan CI | Rama |

Daftar pemilik yang dibaca mesin ada di `ownership.json`. Jika tabel ini berbeda dengan `ownership.json`, yang berlaku `ownership.json`.

## Simulator

| Folder | URL peserta | URL admin | Simulator | Pemilik | Awalan tabel |
|---|---|---|---|---|---|
| `legal-contract` | `/legal-contract` | `/admin/legal-contract` | Legal Contract | Ilma Navila | `legal_` |
| `ldd` | `/ldd` | `/admin/ldd` | Legal Due Diligence Data Room | Ilma Navila | `ldd_` |
| `oss-perizinan` | `/oss-perizinan` | `/admin/oss-perizinan` | OSS Perizinan | Ilma Navila | `oss_` |
| `ppic` | `/ppic` | `/admin/ppic` | PPIC dan Demand Planning | Febriana Susilowati | `ppic_` |
| `procure-to-pay` | `/procure-to-pay` | `/admin/procure-to-pay` | Procure-to-Pay | Febriana Susilowati | `p2p_` |
| `warehouse` | `/warehouse` | `/admin/warehouse` | Warehouse Stock Accuracy dan Cycle Count | Jihan Kusumawardhani | `wh_` |
| `payroll` | `/payroll` | `/admin/payroll` | Payroll, BPJS, dan PPh 21 TER | Selvi Ijayanti | `payroll_` |
| `talent-mapping` | `/talent-mapping` | `/admin/talent-mapping` | Talent Mapping dan Learning Development | Selvi Ijayanti | `talent_` |
| `hris-sandbox` | `/hris-sandbox` | `/admin/hris-sandbox` | HRIS Practice Sandbox | Selvi Ijayanti | `hrisbox_` |
| `quality-regulatory` | `/quality-regulatory` | `/admin/quality-regulatory` | Quality and Regulatory | Vanya Intan Amabel Adelia | `qr_` |
| `dokumen-hse` | `/dokumen-hse` | `/admin/dokumen-hse` | Dokumen HSE | Vanya Intan Amabel Adelia | `hse_` |

Tabel bersama `simulators`, `admin_profiles`, dan `settings` milik Ilma.

## Larangan untuk AI Agent

1. Tidak mengubah, membuat, atau menghapus file di luar folder simulator yang sedang dikerjakan. Ini termasuk `shared/`, file konfigurasi di akar, folder simulator lain, dan semua file aturan (`AGENTS.md`, `CLAUDE.md`, `ownership.json`, `.github/`, `scripts/`).
2. Jika tugas membutuhkan perubahan di luar folder sendiri, AI agent menolak mengubahnya dan menuliskan usulan perubahan untuk pemilik folder: file yang perlu diubah, perubahannya, dan alasannya. Developer lalu membuat issue di GitHub dari usulan itu.
3. Tidak mengubah atau menghapus file migrasi yang sudah ada. Perubahan tabel selalu ditulis sebagai file migrasi baru.
4. Tidak membuat tabel tanpa awalan simulator sendiri.
5. Tidak menulis kunci Supabase, token, atau kata sandi ke file mana pun yang di-commit. Kunci hanya ada di `.env.local`.
6. Tidak memakai AI untuk memeriksa jawaban peserta. Pengecekan berbasis aturan dan kunci jawaban.
7. Tidak menulis warna, ukuran huruf, jarak, atau radius langsung. Pakai token dari `docs/design.md`.
8. Tidak menjalankan `git push` ke `main`, `git push --force`, atau menggabungkan pull request.
9. Tidak memasang paket npm baru. Jika butuh paket, tuliskan usulannya untuk Ilma.

## Alur Pull Request

1. `git checkout main`, lalu `git pull`.
2. Buat branch satu fitur: `git checkout -b <simulator>/<fitur>`.
3. Kerjakan hanya di folder sendiri.
4. Commit kecil dengan pesan berbahasa Indonesia yang diawali nama folder: `payroll: tambah hitung iuran BPJS`.
5. `git push -u origin <simulator>/<fitur>`, lalu buka pull request ke `main`.
6. Pemeriksaan CI harus lolos. Jika gagal karena ada file di luar folder sendiri, hapus perubahan itu dari branch.
7. Kirim URL pratinjau Vercel branch itu ke tim QA (Wientyas dan Alfina). Selama pengembangan boleh memakai akun Vercel pribadi; kalau Vercel bermasalah, pakai Netlify.
8. Setelah QA lolos, Rama meninjau dan menggabungkan pull request.

Satu pull request untuk satu fitur. Tarik `main` terbaru minimal sekali sehari.

## Migrasi Database

- Satu project Supabase untuk semua simulator. Tabel dibedakan dengan awalan.
- Nama file: `supabase/migrations/<14 digit waktu>_<awalan>_<keterangan>.sql`, misalnya `20261222093000_payroll_tarif_bpjs.sql`. Buat dengan `npx supabase migration new <awalan>_<keterangan>`.
- Migrasi berjalan otomatis lewat GitHub Actions setelah pull request digabung ke `main`.

## Penegak Aturan

File ini panduan untuk AI agent. Yang menegakkan aturan adalah branch `main` yang dikunci, `.github/CODEOWNERS`, dan pemeriksaan CI `cek-kepemilikan`. Pemeriksaan CI menolak pull request yang mengubah file di luar folder milik pembuatnya. Ada dua pengecualian:

1. Label `izin-lintas-folder` yang dipasang Rama.
2. Akun yang terdaftar di `akunOtomatisasi` pada `ownership.json`. Akun bot atau otomatisasi dilewati dari pemeriksaan kepemilikan folder dan format nama branch, tetapi tetap terikat aturan file migrasi. Akun ini sengaja tidak dimasukkan ke `people` supaya tidak ikut tercantum di `.github/CODEOWNERS` sebagai peninjau wajib.
