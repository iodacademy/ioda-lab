import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentAdmin, isSupabaseConfigured } from "@/shared/supabase";
import { Button, Callout, TextField } from "@/shared/ui";
import { signInAdmin } from "../actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Masuk admin",
};

interface AdminLoginPageProps {
  searchParams: Promise<{
    error?: string | string[];
  }>;
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const configured = isSupabaseConfigured();

  if (configured) {
    const current = await getCurrentAdmin();
    if (
      current.status === "authenticated" ||
      current.status === "no_profile"
    ) {
      redirect("/admin");
    }
  }

  const resolvedParams = await searchParams;
  const errorParam = Array.isArray(resolvedParams.error)
    ? resolvedParams.error[0]
    : resolvedParams.error;
  const hasInvalidLoginError = configured && errorParam === "invalid";

  return (
    <main className="ioda-auth-page">
      <section className="ioda-auth-card" aria-labelledby="admin-login-heading">
        <div className="ioda-auth-header">
          <div className="ioda-sidenav__brand-link">
            <span className="ioda-sidenav__brand-mark" aria-hidden="true">
              <i className="fa-solid fa-graduation-cap ioda-sidenav__brand-icon" />
            </span>
            <span className="ioda-sidenav__brand-wordmark">Ioda Academy</span>
          </div>

          <div>
            <h1 id="admin-login-heading" className="ioda-auth-title">
              Masuk admin
            </h1>
            <p className="ioda-auth-subtitle">
              Masuk dengan akun admin untuk mengelola kasus dan pratinjau
              simulator Ioda Lab.
            </p>
          </div>
        </div>

        {!configured ? (
          <Callout tone="info" title="Konfigurasi Supabase belum aktif">
            Konfigurasi Supabase belum aktif di lingkungan pratinjau ini.
            Tampilan halaman admin dapat ditinjau dengan data contoh melalui
            tautan di bawah.
            <div className="ioda-auth-callout-action">
              <Link
                href="/admin"
                className="ioda-btn ioda-btn--secondary ioda-btn--sm"
              >
                <i
                  className="fa-solid fa-table-list ioda-btn__icon"
                  aria-hidden="true"
                />
                <span>Buka admin (data contoh)</span>
              </Link>
            </div>
          </Callout>
        ) : null}

        {hasInvalidLoginError ? (
          <Callout tone="danger" title="Gagal masuk">
            Email atau kata sandi tidak sesuai. Periksa kembali kredensial akun
            admin lalu coba lagi.
          </Callout>
        ) : null}

        <form action={signInAdmin} className="ioda-auth-form">
          <TextField
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            placeholder="admin@iodaacademy.com"
            required
            disabled={!configured}
          />

          <TextField
            name="password"
            type="password"
            label="Kata sandi"
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            required
            disabled={!configured}
          />

          <Button
            type="submit"
            variant="primary"
            iconClassName="fa-solid fa-right-to-bracket"
            className="ioda-auth-submit"
            disabled={!configured}
          >
            Masuk admin
          </Button>
        </form>

        <div className="ioda-auth-footer">
          <Link href="/" className="ioda-auth-back-link">
            <i
              className="fa-solid fa-arrow-left ioda-btn__icon"
              aria-hidden="true"
            />
            <span>Kembali ke daftar simulator</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
