import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "./config";
import { createSupabaseServerClient } from "./server";
import {
  isAdminProfileRecord,
  isSimulatorRecord,
  normalizeSimulatorFolder,
  normalizeSimulatorUrl,
  SAMPLE_SIMULATORS,
  type AdminProfileRecord,
  type SimulatorRecord,
} from "./types";

export interface AuthenticatedAdminUser {
  id: string;
  email: string | null;
}

export type CurrentAdminResult =
  | {
      status: "unconfigured";
      user: null;
      profile: null;
    }
  | {
      status: "unauthenticated";
      user: null;
      profile: null;
    }
  | {
      status: "no_profile";
      user: AuthenticatedAdminUser;
      profile: null;
    }
  | {
      status: "authenticated";
      user: AuthenticatedAdminUser;
      profile: AdminProfileRecord;
    };

export type RequireAdminResult =
  | {
      status: "unconfigured";
      user: null;
      profile: null;
    }
  | {
      status: "no_profile";
      user: AuthenticatedAdminUser;
      profile: null;
    }
  | {
      status: "forbidden";
      user: AuthenticatedAdminUser;
      profile: AdminProfileRecord;
    }
  | {
      status: "authorized";
      user: AuthenticatedAdminUser;
      profile: AdminProfileRecord;
    };

function matchesAllowedSimulators(
  allowedSimulators: ReadonlyArray<string>,
  simulator: Pick<SimulatorRecord, "id" | "url">,
): boolean {
  const targetId = simulator.id.trim();
  const targetFolder = normalizeSimulatorFolder(simulator.url);
  const targetUrl = normalizeSimulatorUrl(simulator.url);

  return allowedSimulators.some((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) {
      return false;
    }
    return (
      trimmed === targetId ||
      trimmed === targetUrl ||
      normalizeSimulatorFolder(trimmed) === targetFolder
    );
  });
}

function matchesRequestedSimulatorUrl(
  allowedSimulators: ReadonlyArray<string>,
  requestedUrl: string,
): boolean {
  const targetFolder = normalizeSimulatorFolder(requestedUrl);
  const targetUrl = normalizeSimulatorUrl(requestedUrl);

  return allowedSimulators.some((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) {
      return false;
    }
    return (
      trimmed === targetUrl ||
      normalizeSimulatorFolder(trimmed) === targetFolder
    );
  });
}

/**
 * Mengambil status sesi admin saat ini dengan `supabase.auth.getUser()`
 * dan memeriksa baris terkait pada tabel `admin_profiles`.
 */
export async function getCurrentAdmin(): Promise<CurrentAdminResult> {
  if (!isSupabaseConfigured()) {
    return {
      status: "unconfigured",
      user: null,
      profile: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();

  if (userError || !userData.user) {
    return {
      status: "unauthenticated",
      user: null,
      profile: null,
    };
  }

  const user: AuthenticatedAdminUser = {
    id: userData.user.id,
    email: userData.user.email ?? null,
  };

  const { data: profileData, error: profileError } = await supabase
    .from("admin_profiles")
    .select("id, nama, allowed_simulators, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profileData || !isAdminProfileRecord(profileData)) {
    return {
      status: "no_profile",
      user,
      profile: null,
    };
  }

  return {
    status: "authenticated",
    user,
    profile: profileData,
  };
}

/**
 * Memastikan pengakses halaman admin memiliki sesi valid dan profil admin.
 * - Jika env Supabase belum terisi (`isSupabaseConfigured() === false`),
 *   mengembalikan status `unconfigured` agar pratinjau dapat memakai data contoh.
 * - Begitu env Supabase terisi, akses tanpa sesi valid langsung dialihkan ke `/admin/login`,
 *   dan akun tanpa baris `admin_profiles` diblokir dengan status `no_profile`.
 */
export async function requireAdmin(
  simulatorUrl?: string,
): Promise<RequireAdminResult> {
  const current = await getCurrentAdmin();

  if (current.status === "unconfigured") {
    return {
      status: "unconfigured",
      user: null,
      profile: null,
    };
  }

  if (current.status === "unauthenticated") {
    redirect("/admin/login");
  }

  if (current.status === "no_profile") {
    return {
      status: "no_profile",
      user: current.user,
      profile: null,
    };
  }

  if (simulatorUrl) {
    const directMatch = matchesRequestedSimulatorUrl(
      current.profile.allowed_simulators,
      simulatorUrl,
    );

    if (!directMatch) {
      const accessible = await getAccessibleSimulators(current.profile);
      const targetFolder = normalizeSimulatorFolder(simulatorUrl);
      const matchedByRecord = accessible.some(
        (sim) => normalizeSimulatorFolder(sim.url) === targetFolder,
      );

      if (!matchedByRecord) {
        return {
          status: "forbidden",
          user: current.user,
          profile: current.profile,
        };
      }
    }
  }

  return {
    status: "authorized",
    user: current.user,
    profile: current.profile,
  };
}

/**
 * Mengambil daftar simulator yang boleh dikelola oleh profil admin.
 * Mode fallback data contoh HANYA aktif jika `isSupabaseConfigured()` bernilai `false`.
 */
export async function getAccessibleSimulators(
  profile: AdminProfileRecord | null,
): Promise<SimulatorRecord[]> {
  if (!isSupabaseConfigured()) {
    if (!profile) {
      return [...SAMPLE_SIMULATORS];
    }
    return SAMPLE_SIMULATORS.filter((sim) =>
      matchesAllowedSimulators(profile.allowed_simulators, sim),
    );
  }

  if (!profile || profile.allowed_simulators.length === 0) {
    return [];
  }

  const supabase = await createSupabaseServerClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return [];
  }

  const { data, error } = await supabase
    .from("simulators")
    .select("id, nama, academy, url, status, created_at")
    .order("nama", { ascending: true });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data
    .filter(isSimulatorRecord)
    .filter((sim) => matchesAllowedSimulators(profile.allowed_simulators, sim));
}
