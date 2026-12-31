# Catatan Perubahan shared/

Setiap perubahan di `shared/` dan tabel bersama dicatat di sini, terbaru di atas.

## 2026-12-31 [Draft] shared/tabel-bersama
- `supabase/migrations/20261231010000_shared_tabel_bersama.sql` (tabel `simulators`, `admin_profiles`, `settings`): revisi draf migrasi agar selaras dengan brief (`academy`, `url`, `status` pada `simulators`; hapus kolom/enum `role` pada `admin_profiles` dan ubah `allowed_simulators` ke `uuid[]`; `simulator_id` menjadi `NOT NULL` pada `settings`), serta perbarui kebijakan RLS dan `GRANT` (`anon` bisa `SELECT` `simulators` non-draf dan `settings`, tulis `settings` dibatasi ke admin sesuai `allowed_simulators`).
- Status: Draft PR #8 — menunggu konfirmasi final bersama Rama & PIC LD terkait `academy` (tunggal atau multi), kebutuhan kolom `kode`/`slug`, skema 1 akun bersama vs per akun/intern, dan pengaturan global di `settings` sebelum merge.
- Yang perlu disesuaikan di simulator: Tidak ada (masih berupa draf skema database).

## 2026-12-23
- `shared/student-center/bridge.ts`: normalisasi `NEXT_PUBLIC_STUDENT_CENTER_ORIGIN` dengan `new URL(...).origin` (hanya `http:`/`https:`), validasi `event.source === window.parent`, dan cek bentuk objek `event.data` serta `payload` di `listenLastResult`.
- `shared/ui/Badge.tsx` & `shared/ui/base.css`: tambah varian warna academy `sco`, `hcd`, `qar`, dan `hse` memakai token `--academy-*-tint` dan `--academy-*-text`.
- `shared/ui/Callout.tsx`: gunakan `role="alert"` khusus `tone="danger"` (selainnya tetap `role="status"`) agar pesan error langsung terbaca pembaca layar.
- Yang perlu disesuaikan di simulator: tidak ada perubahan wajib; simulator bisa langsung memakai varian `tone` academy baru (`sco`, `hcd`, `qar`, `hse`) pada `Badge`.

## 2026-12-22
- `shared/ui/`: salin `docs/design-tokens.css` ke `shared/ui/design-tokens.css`, tambah `base.css`, serta komponen dasar peserta (`Button`, `Badge`, `Callout`, `PageHeader`).
- `shared/simulator/`: tambah helper `createSimulatorStorage` (`localStorage` ber-prefix per simulator), tipe `SimulatorResultPayload` / `SimulatorStepItem`, dan komponen `StepIndicator` multi-page.
- `shared/student-center/`: tambah stub `bridge.ts` (`IODA_SAVE_RESULT`, `IODA_LAST_RESULT`, `IODA_RESET_RESULT` — nama event masih sementara menunggu konfirmasi kontrak Student Center) dengan cek asal domain lewat `NEXT_PUBLIC_STUDENT_CENTER_ORIGIN`.
- Kerangka aplikasi (`package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `app/layout.tsx`, `app/page.tsx`): inisialisasi Next.js tanpa `shared/admin/`, `shared/supabase/`, `/admin`, maupun konfigurasi Cloudflare.
- Yang perlu disesuaikan di simulator: mulai impor komponen UI dari `@/shared/ui`, storage/stepper dari `@/shared/simulator`, dan `postMessage` dari `@/shared/student-center`.

Format per entri:

```
## YYYY-MM-DD
- Komponen atau tabel yang berubah: apa yang berubah.
- Yang perlu disesuaikan di simulator: ... (tulis "Tidak ada" jika tidak ada)
```