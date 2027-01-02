import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabaseConfig } from "./config";

/**
 * Membuat klien Supabase untuk Server Component, Server Action, dan Route Handler
 * dengan pembacaan cookie Next.js 16 (`await cookies()`).
 */
export async function createSupabaseServerClient() {
  const { url, anonKey } = requireSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Pemanggilan dari Server Component tidak mengizinkan perubahan cookie;
          // penyegaran sesi ditulis saat dipanggil dari Server Action atau Route Handler.
        }
      },
    },
  });
}
