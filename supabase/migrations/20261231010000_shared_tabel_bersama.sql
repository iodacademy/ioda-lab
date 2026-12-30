-- Draf migrasi tabel bersama (Ioda Lab)
-- Tabel: simulators, admin_profiles, settings

-- Tabel simulators
CREATE TABLE IF NOT EXISTS public.simulators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kode text UNIQUE NOT NULL,
  nama text NOT NULL,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tabel admin_profiles
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama text NOT NULL,
  role text NOT NULL DEFAULT 'pic_ld' CHECK (role IN ('super_admin', 'pic_ld', 'viewer')),
  allowed_simulators text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tabel settings
CREATE TABLE IF NOT EXISTS public.settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  simulator_id uuid REFERENCES public.simulators(id) ON DELETE CASCADE,
  nama_pengaturan text NOT NULL,
  nilai jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (simulator_id, nama_pengaturan)
);

-- Aktifkan Row Level Security (RLS)
ALTER TABLE public.simulators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS dasar (baca untuk authenticated/anon sesuai kebutuhan, tulis hanya admin)
CREATE POLICY "Simulators dapat dibaca semua" ON public.simulators
  FOR SELECT USING (true);

CREATE POLICY "Admin melihat profil sendiri" ON public.admin_profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Settings dapat dibaca user login" ON public.settings
  FOR SELECT TO authenticated
  USING (true);

-- Grant akses Data API eksplisit
GRANT SELECT ON public.simulators TO anon, authenticated;
GRANT SELECT ON public.admin_profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.settings TO authenticated;