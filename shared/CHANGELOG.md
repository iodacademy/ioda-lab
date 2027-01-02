# Catatan Perubahan shared/

Setiap perubahan di `shared/` dan tabel bersama dicatat di sini, terbaru di atas.

## 2027-01-02
- `shared/supabase/`: tambah pembaca konfigurasi env yang aman (`config.ts`), tipe tabel bersama (`SimulatorRecord`, `AdminProfileRecord`, `SettingRecord`) beserta katalog 11 data contoh simulator (`types.ts`, menunggu finalisasi Draft PR #8), klien browser & server memakai `@supabase/ssr` (`client.ts`, `server.ts`), serta helper autentikasi `getCurrentAdmin`, `requireAdmin`, dan `getAccessibleSimulators` memakai `supabase.auth.getUser()` (`auth.ts`, diekspor lewat `index.ts`).
- `shared/ui/`: tambah komponen `TextField`, `SideNav`, `AppShell`, dan stylesheet khusus `app-shell.css` memakai token `design-tokens.css` tanpa mengubah `base.css`; diekspor lewat `shared/ui/index.ts`.
- `app/admin/` & `.env.example`: tambah halaman `/admin/login` dan `/admin`, kerangka `app/admin/layout.tsx`, Server Actions `signInAdmin`/`signOutAdmin` di `app/admin/actions.ts`, serta placeholder `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` di `.env.example`.
- Yang perlu disesuaikan di simulator: tidak ada perubahan wajib; halaman `/admin/<simulator>` nanti dapat memakai `requireAdmin("/<simulator>")`, `AppShell`, `SideNav`, dan `TextField` dari `@/shared/supabase` dan `@/shared/ui`.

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