-- Draf revisi migrasi tabel bersama (Ioda Lab)
-- Tabel: simulators, admin_profiles, settings
-- CATATAN: Finalisasi menunggu kesepakatan bersama Rama dan PIC LD.

-- Tabel simulators
-- Kolom brief: id, nama, academy, URL, status
-- Diskusi Rama:
--   - Jika 1 simulator tampil di >1 academy (mis. Talent Mapping di Academy of Education),
--     ubah `academy text` menjadi `text[]` atau tabel relasi.
--   - Jika `simulatorId` untuk postMessage Student Center berbeda dari path `url`,
--     putuskan apakah perlu menambah kolom `kode`/`slug`.
CREATE TABLE IF NOT EXISTS public.simulators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama text NOT NULL,
  academy text NOT NULL,
  url text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('aktif', 'draf', 'coming_soon')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tabel admin_profiles
-- Kolom brief: id akun Supabase Auth, nama, simulator yang boleh dikelola
-- Diskusi Rama:
--   - Konfirmasi apakah memakai 1 akun bersama atau per akun/intern.
--   - Untuk integritas FK ketat, alternatif `allowed_simulators uuid[]` adalah tabel relasi
--     (admin_id, simulator_id).
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama text NOT NULL,
  allowed_simulators uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tabel settings
-- Kolom brief: id, simulator, nama pengaturan, nilai (misalnya toleransi pembulatan)
-- Diskusi Rama:
--   - Jika kelak ada pengaturan global tanpa simulator, ubah simulator_id menjadi nullable
--     lalu gunakan UNIQUE NULLS NOT DISTINCT (simulator_id, nama_pengaturan).
CREATE TABLE IF NOT EXISTS public.settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  simulator_id uuid NOT NULL REFERENCES public.simulators(id) ON DELETE CASCADE,
  nama_pengaturan text NOT NULL,
  nilai jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (simulator_id, nama_pengaturan)
);

-- Aktifkan Row Level Security (RLS)
ALTER TABLE public.simulators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Policy SELECT: simulators
-- Peserta tidak login (anon) tetap perlu membaca daftar/status simulator non-draf;
-- admin login (authenticated) bisa melihat semua termasuk draf untuk pratinjau.
CREATE POLICY "Publik membaca simulators non-draf" ON public.simulators
  FOR SELECT TO anon
  USING (status <> 'draf');

CREATE POLICY "Admin membaca semua simulators" ON public.simulators
  FOR SELECT TO authenticated
  USING (true);

-- Policy SELECT: admin_profiles (hanya profil sendiri)
CREATE POLICY "Admin melihat profil sendiri" ON public.admin_profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

-- Policy SELECT: settings
-- Peserta tanpa login perlu membaca pengaturan seperti toleransi pembulatan.
-- (Jika ada pengaturan internal sensitif, pisahkan lewat endpoint server/service role.)
CREATE POLICY "Settings dapat dibaca peserta dan admin" ON public.settings
  FOR SELECT TO anon, authenticated
  USING (true);

-- Policy tulis (INSERT/UPDATE/DELETE): settings hanya untuk admin yang berhak atas simulator tersebut
CREATE POLICY "Admin menambah settings simulatornya" ON public.settings
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND settings.simulator_id = ANY (ap.allowed_simulators)
    )
  );

CREATE POLICY "Admin mengubah settings simulatornya" ON public.settings
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND settings.simulator_id = ANY (ap.allowed_simulators)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND settings.simulator_id = ANY (ap.allowed_simulators)
    )
  );

CREATE POLICY "Admin menghapus settings simulatornya" ON public.settings
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles ap
      WHERE ap.id = auth.uid()
        AND settings.simulator_id = ANY (ap.allowed_simulators)
    )
  );

-- Pengelolaan isi tabel `simulators` dan `admin_profiles` sementara lewat dashboard/service role
-- sampai aturan super-admin/pengelola utama disepakati dengan Rama.

-- Grant akses Data API eksplisit
GRANT SELECT ON public.simulators TO anon, authenticated;
GRANT SELECT ON public.admin_profiles TO authenticated;
GRANT SELECT ON public.settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.settings TO authenticated;