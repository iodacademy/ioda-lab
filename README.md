# Ioda Lab

Monorepo Next.js untuk simulator interaktif Ioda Lab. Aturan kontribusi dan kepemilikan folder ada di `AGENTS.md` dan `ownership.json`.

## Status Saat Ini

- Tahap aktif: halaman peserta dengan arsitektur *multi-page* dan penyimpanan sementara di `localStorage`.
- Bagian `/admin`, koneksi database Supabase, dan konfigurasi pratinjau Cloudflare sedang ditunda.

## Menjalankan di Lokal

```bash
npm install
npm run dev
```

Perintah pemeriksaan:

```bash
npm run typecheck
npm run lint
npm run build
```

## Alur Branch

- Kerangka aplikasi & komponen bersama: `shared/<fitur>`
- Simulator: `<folder-simulator>/<fitur>` (contoh: `legal-contract/langkah-1`)