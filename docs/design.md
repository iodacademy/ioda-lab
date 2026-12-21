# Acuan Desain Ioda Lab

Ioda Lab mengikuti Ioda Design System, design system yang juga dipakai Student Center. Nilai token lengkap ada di `docs/design-tokens.css`, yang dibuat dari `tokens.json` Ioda Design System. Ilma menyalin file itu ke `shared/ui/` dan membangun komponen di atasnya. Developer simulator memakai komponen dari `shared/ui/` dan tidak menulis warna, ukuran huruf, jarak, atau radius langsung.

## Prinsip

1. Latar putih dan abu-ungu muda. Ungu Ioda hanya untuk aksi utama, posisi aktif, dan tautan.
2. Warna academy hanya penanda kecil: titik di samping nama academy, bar pil di baris, atau sampul. Kartu dan baris tidak diberi latar warna academy.
3. Satu pola untuk satu tugas. Memilih dari 8 pilihan atau lebih memakai Combobox, 7 pilihan atau kurang memakai dropdown biasa. Tugas pendek di atas halaman memakai SidePanel.
4. Teks pendek. Label dua sampai tiga kata, keterangan satu kalimat.

## Warna Utama

| Peran | Token | Nilai |
|---|---|---|
| Aksi utama, posisi aktif, tautan | `--brand` | #7A35DD |
| Hover aksi utama | `--brand-strong` | #622AB1 |
| Latar terpilih | `--brand-soft`, `--brand-tint` | #EFE7FB, #F8F5FD |
| Ilustrasi dan grafik saja, bukan teks | `--brand-light` | #955CE6 |
| Aksen kuning: poin, sorotan kecil | `--accent` | #FFC022 |
| Teks judul dan isi | `--ink`, `--ink-2` | #1A1033, #33294D |
| Teks keterangan | `--muted` | #645A7C |
| Garis | `--line`, `--line-soft` | #E6E1EE, #F0EDF5 |
| Latar | `--surface`, `--surface-page` | #FFFFFF, #F4F5FB |
| Benar | `--success`, `--success-soft` | lihat `design-tokens.css` |
| Salah | `--danger`, `--danger-soft` | lihat `design-tokens.css` |
| Peringatan | `--warning` untuk teks, `--warning-accent` untuk ikon | lihat `design-tokens.css` |

Kuning `--accent` tidak dipakai untuk teks di atas putih. Teks di atas kuning memakai `--accent-ink`.

### Warna Academy per Simulator

| Simulator | Token academy |
|---|---|
| Legal Contract, LDD Data Room, OSS Perizinan | `--academy-law` |
| PPIC, Procure-to-Pay, Warehouse | `--academy-sco` |
| Payroll, Talent Mapping, HRIS Sandbox | `--academy-hcd` |
| Quality and Regulatory | `--academy-qar` |
| Dokumen HSE | `--academy-hse` |

Setiap academy punya tiga token: `--academy-<kode>` untuk titik dan garis, `--academy-<kode>-text` untuk teks berwarna di atas putih, dan `--academy-<kode>-tint` untuk latar muda.

## Huruf

- Montserrat 700 dan 800 untuk judul halaman dan angka skor besar.
- Inter 400, 500, 600, dan 700 untuk semua teks antarmuka.
- JetBrains Mono untuk kode, nomor dokumen, dan angka yang perlu rata kolom.

| Gaya | Ukuran | Dipakai untuk |
|---|---|---|
| `display` | 26 px, Montserrat 800 | Angka skor akhir |
| `heading-1` | 21 px, Montserrat 800 | Nama simulator di kepala halaman |
| `heading-2` | 17 px, Montserrat 800 | Judul langkah, dialog, tampilan kosong |
| `heading-3` | 15 px, Inter 700 | Judul kartu |
| `body-lg` | 14 px | Paragraf skenario kasus |
| `body` | 13 px | Isi tabel dan formulir |
| `label` | 12,5 px tebal | Tombol, tab, label isian |
| `caption` | 11,5 px | Petunjuk isian, pesan benar atau salah |
| `overline` | 10,5 px kapital | Kepala kolom, label status |

## Jarak, Sudut, Bayangan

- Jarak kelipatan 4 px: `--space-1` (4 px) sampai `--space-10` (40 px). Padding kartu `--space-5`, padding halaman `--space-6`.
- Sudut: `--radius-sm` 8 px untuk tombol dan isian, `--radius-lg` 12 px untuk kartu dan tabel, `--radius-xl` 16 px untuk dialog.
- Bayangan: `--shadow-card` untuk kartu, `--shadow-pop` untuk daftar pilihan, `--shadow-focus` untuk cincin fokus keyboard. Tombol dan tab aktif tidak diberi bayangan berwarna.
- Penanda warna di baris memakai bar pil vertikal 6 px di sisi kiri dalam, berjarak 8 px dari tepi, bukan garis tepi kiri.

## Halaman Peserta

Simulator dibuka di dalam iframe Student Center, jadi halamannya tidak punya menu samping sendiri.

1. **Kepala halaman**: titik warna academy, nama simulator (`heading-1`), nama kasus, dan tombol Buka di Tab Baru (tombol sekunder dengan ikon).
2. **Pilih kasus**: daftar kartu kasus. Kasus yang memakai data contoh diberi label Data Contoh.
3. **Penanda langkah**: deretan langkah bernomor di atas area kerja. Langkah aktif ungu, langkah selesai bercentang, langkah berikutnya terkunci sampai semua isian di langkah aktif benar.
4. **Area kerja**: tabel atau formulir isian dengan petunjuk singkat. Isian yang benar diberi garis dan ikon `--success`, isian yang salah diberi garis dan ikon `--danger` beserta pesan singkat di bawahnya. Benar dan salah selalu ditandai ikon, tidak hanya warna.
5. **Hasil**: skor besar (`display`), jumlah langkah selesai, ringkasan kesalahan per langkah, tombol unduh file hasil, lalu pertanyaan apakah hasil disimpan ke Student Center.
6. **Hasil terakhir**: saat dibuka lagi, tampilkan skor terakhir dan waktu simpan, dengan tombol Mulai Ulang dan Reset.
7. **Dibuka di tab baru**: tampilkan Callout bahwa hasil dari tab ini tidak bisa disimpan ke Student Center.

Judul tab peramban: `<Nama simulator> · Ioda Lab`.

## Halaman Admin

- Kerangka AppShell dengan SideNav putih (gaya Super Admin), logo Ioda Academy horizontal, dan daftar simulator yang boleh dikelola akun itu.
- Halaman daftar langsung dibuka dengan tabelnya (PageHeader dan DataTable), tanpa deretan kartu angka.
- Tambah dan ubah kasus memakai FormDialog untuk isian pendek, atau EditorShell layar penuh untuk kasus dengan banyak bagian.
- Status konten memakai Badge: Aktif dan Draf.
- Tombol Pratinjau membuka kasus sebagai peserta sebelum kasus diaktifkan.

## Komponen

Komponen berikut berasal dari Ioda Design System dan dibangun Ilma di `shared/ui/`. Jika butuh komponen yang belum ada, ajukan ke Ilma, jangan dibuat sendiri di folder simulator.

| Kelompok | Komponen |
|---|---|
| Aksi | Button, IconButton, OverflowMenu |
| Formulir | TextField, Combobox, SegmentedControl, Switch, FileDrop |
| Navigasi | Tabs, SideNav |
| Data | Badge, DataTable, StatCard, EmptyState, Callout, Toast |
| Lapisan | Dialog, FormDialog, SidePanel |
| Kerangka | PageHeader, EditorShell, AppShell |

Ikon memakai Font Awesome 6 Free: gaya solid untuk aksi dan menu, regular untuk ikon garis. Ukuran 11 sampai 14 px, warna mengikuti teks di sebelahnya, posisi di kiri label tombol.

## Gerak

- Tidak ada animasi masuk halaman saat pindah langkah.
- Transisi warna tombol dan baris 150 ms. Tanda benar atau salah muncul tanpa animasi berlebihan.
- Hormati `prefers-reduced-motion: reduce`.

## Penulisan

- Peserta disapa **kamu**. Halaman admin tanpa sapaan; sebut pihaknya (peserta, admin).
- Judul dan tombol memakai gaya kalimat: "Simpan hasil", "Mulai ulang".
- Pesan salah menyebut apa yang salah dan arah perbaikannya: "Iuran BPJS Kesehatan belum sesuai. Cek batas atas upah."
- Tampilan kosong menyatakan kosong, menyebut cara mengisinya, dan memberi satu tombol.
- Toast menyebut objek dan hasilnya: "Kasus PKS 01 diaktifkan."
- Ejaan mengikuti EYD V dan KBBI. Tulis "karyawan contoh" dan "data contoh", bukan "dummy".
