"use server";

import { redirect } from "next/navigation";
import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/shared/supabase";

/**
 * Memproses masuk akun admin menggunakan Supabase Auth (email & kata sandi).
 */
export async function signInAdmin(formData: FormData): Promise<void> {
  if (!isSupabaseConfigured()) {
    redirect("/admin/login?error=unconfigured");
  }

  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");

  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";

  if (!email || !password) {
    redirect("/admin/login?error=invalid");
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect("/admin/login?error=invalid");
  }

  redirect("/admin");
}

/**
 * Mengakhiri sesi Supabase Auth (jika terkonfigurasi) lalu mengarahkan ke halaman masuk admin.
 */
export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }

  redirect("/admin/login");
}
