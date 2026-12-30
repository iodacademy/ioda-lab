# Catatan Perubahan shared/

Setiap perubahan di `shared/` dan tabel bersama dicatat di sini, terbaru di atas.

## 2026-12-28
- `shared/simulator/scoring.ts`: tambah helper perhitungan skor percobaan pertama (`recordFieldAttempt`, `calculateFirstAttemptScore`, `collectMistakes`, `buildResultPayload`) beserta tipe `SimulatorMistake`, `FieldAttempt`, dan `FieldAttemptMap`.
- `shared/simulator/SimulatorShell.tsx`: tambah kerangka halaman peserta (`PageHeader`, `StepIndicator`, dan `Callout` peringatan otomatis saat dibuka di luar iframe Student Center).
- `shared/simulator/CaseSelector.tsx`: tambah komponen pemilihan kartu kasus dengan dukungan `Badge` `Data contoh` dan badge status opsional.
- `shared/simulator/ResultSummary.tsx` & `shared/simulator/LastResultCard.tsx`: tambah tampilan hasil pengerjaan (skor percobaan pertama, jumlah langkah, daftar kesalahan, slot tombol unduh, simpan/mulai ulang) serta kartu hasil terakhir (mulai ulang/reset).
- `shared/simulator/useStudentCenterBridge.ts`: tambah hook integrasi `bridge.ts` (`listenLastResult`, `sendSaveResult`, `sendResetResult`, cek iframe/origin) dengan filter `simulatorId` dan pembersihan `localStorage` milik simulator terkait saat pesan simpan atau reset berhasil dikirim.
- `shared/simulator/index.ts`: ekspor seluruh komponen, hook, helper, dan tipe baru dari `@/shared/simulator`.
- `shared/ui/base.css`: tambah class layout simulator dan umpan balik isian benar/salah (`.ioda-section`, `.ioda-card`, `.ioda-case-card`, `.ioda-result-*`, `.ioda-mistake-*`, `.ioda-action-row`, `.ioda-feedback*`) memakai token dari `design-tokens.css`.
- Yang perlu disesuaikan di simulator: tidak ada perubahan wajib pada impor lama; simulator bisa langsung memakai `SimulatorShell`, `CaseSelector`, `ResultSummary`, `LastResultCard`, `useStudentCenterBridge`, dan helper skor dari `@/shared/simulator`, serta class `.ioda-feedback*` dari `shared/ui/base.css`. Catatan: nama event `postMessage` (`IODA_SAVE_RESULT`, `IODA_LAST_RESULT`, `IODA_RESET_RESULT`) dan struktur item `mistakes` (`stepId`, `fieldId`, `label`, `message`) masih menunggu konfirmasi kontrak final Student Center.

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