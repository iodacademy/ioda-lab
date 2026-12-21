# Aturan Folder shared/

Folder ini milik Ilma. Hanya Ilma yang mengubahnya, dari branch `shared/<fitur>`, dan setiap perubahannya ditinjau Rama.

## Untuk AI Agent

- Jika branch aktif bukan `shared/<fitur>`, AI agent tidak mengubah file apa pun di folder ini. Komponen di sini hanya dipakai (di-import).
- Jika komponen bersama perlu diubah atau ditambah, AI agent menuliskan usulan untuk Ilma: komponen yang dimaksud, perubahan yang dibutuhkan, dan simulator yang membutuhkannya. Developer membuat issue di GitHub dari usulan itu.
- Jika branch aktif `shared/<fitur>`, setiap perubahan dicatat di `shared/CHANGELOG.md` dan diumumkan di standup.

## Isi Folder

| Folder | Isi |
|---|---|
| `shared/simulator/` | Kerangka simulator, alur langkah, local storage, skor |
| `shared/admin/` | Komponen admin: tabel data, formulir, unggah file, status konten, pratinjau |
| `shared/student-center/` | Pengiriman dan penerimaan postMessage, termasuk cek asal domain |
| `shared/supabase/` | Klien Supabase |
| `shared/ui/` | Komponen tampilan sesuai `docs/design.md` |

Perubahan yang tidak kompatibel dengan versi sebelumnya (nama props, bentuk data, nama fungsi) ditulis di `shared/CHANGELOG.md` beserta cara menyesuaikan simulator yang memakainya.
