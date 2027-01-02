import Link from "next/link";
import {
  getAccessibleSimulators,
  normalizeSimulatorFolder,
  requireAdmin,
  resolveAcademyCode,
  type SimulatorRecord,
  type SimulatorStatus,
} from "@/shared/supabase";
import {
  AppShell,
  Badge,
  Button,
  Callout,
  PageHeader,
  SideNav,
  type BadgeTone,
  type SideNavSimulatorItem,
} from "@/shared/ui";
import { signOutAdmin } from "./actions";

export const dynamic = "force-dynamic";

const STATUS_BADGE_MAP: Readonly<
  Record<SimulatorStatus, { label: string; tone: BadgeTone }>
> = {
  aktif: { label: "Aktif", tone: "success" },
  draf: { label: "Draf", tone: "neutral" },
  coming_soon: { label: "Segera hadir", tone: "info" },
};

function toSideNavItems(
  simulators: ReadonlyArray<SimulatorRecord>,
): SideNavSimulatorItem[] {
  return simulators.map((sim) => {
    const folder = normalizeSimulatorFolder(sim.url);
    return {
      id: sim.id,
      name: sim.nama,
      href: `/admin/${folder}`,
      academy: resolveAcademyCode(sim.academy, sim.url),
    };
  });
}

function SignOutForm() {
  return (
    <form action={signOutAdmin}>
      <Button
        type="submit"
        variant="secondary"
        iconClassName="fa-solid fa-right-from-bracket"
      >
        Keluar
      </Button>
    </form>
  );
}

export default async function AdminHomePage() {
  const auth = await requireAdmin();

  if (auth.status === "no_profile") {
    return (
      <AppShell
        sideNav={
          <SideNav
            adminName={auth.user.email ?? "Akun admin"}
            adminCaption="Profil belum terdaftar"
            simulators={[]}
            footerAction={<SignOutForm />}
          />
        }
      >
        <PageHeader
          simulatorName="Daftar simulator"
          academyLabel="Admin Ioda Lab"
        />

        <section
          className="ioda-empty-card"
          aria-labelledby="admin-no-profile-title"
        >
          <span
            className="ioda-empty-card__icon ioda-empty-card__icon--warning"
            aria-hidden="true"
          >
            <i className="fa-solid fa-user-lock" />
          </span>
          <h2 id="admin-no-profile-title" className="ioda-empty-card__title">
            Profil admin belum terdaftar
          </h2>
          <p className="ioda-empty-card__desc">
            Akun ini belum terdaftar pada tabel <code>admin_profiles</code>.
            Hubungi pengelola Ioda Lab untuk menambahkan profil admin beserta
            daftar simulator yang boleh dikelola.
          </p>
          <div className="ioda-empty-card__action">
            <SignOutForm />
          </div>
        </section>
      </AppShell>
    );
  }

  const isSampleMode = auth.status === "unconfigured";
  const simulators = await getAccessibleSimulators(
    auth.status === "authorized" ? auth.profile : null,
  );
  const sideNavItems = toSideNavItems(simulators);

  const adminName =
    auth.status === "authorized" ? auth.profile.nama : "Admin contoh";
  const adminCaption =
    auth.status === "authorized"
      ? (auth.user.email ?? undefined)
      : "Mode data contoh";

  return (
    <AppShell
      sideNav={
        <SideNav
          adminName={adminName}
          adminCaption={adminCaption}
          simulators={sideNavItems}
          footerAction={<SignOutForm />}
        />
      }
    >
      <PageHeader
        simulatorName="Daftar simulator"
        academyLabel="Admin Ioda Lab"
        caseTitle="Kelola kasus, kunci jawaban, dan pratinjau simulator."
      />

      {isSampleMode ? (
        <Callout tone="info" title="Data contoh">
          Daftar di bawah memakai data contoh karena konfigurasi Supabase belum
          aktif di lingkungan ini dan skema tabel bersama masih menunggu
          finalisasi.
        </Callout>
      ) : null}

      {simulators.length === 0 ? (
        <section
          className="ioda-empty-card"
          aria-labelledby="admin-empty-simulators-title"
        >
          <span className="ioda-empty-card__icon" aria-hidden="true">
            <i className="fa-regular fa-folder-open" />
          </span>
          <h2
            id="admin-empty-simulators-title"
            className="ioda-empty-card__title"
          >
            Daftar simulator masih kosong
          </h2>
          <p className="ioda-empty-card__desc">
            Belum ada simulator yang ditugaskan untuk akun admin ini. Hubungi
            pengelola Ioda Lab untuk menambahkan akses simulator pada profil
            admin.
          </p>
          <div className="ioda-empty-card__action">
            <SignOutForm />
          </div>
        </section>
      ) : (
        <section className="ioda-table-card" aria-label="Daftar simulator">
          <div className="ioda-table-scroll">
            <table className="ioda-table">
              <thead>
                <tr>
                  <th scope="col">Simulator</th>
                  <th scope="col">Academy</th>
                  <th scope="col">Status</th>
                  <th scope="col">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {simulators.map((sim) => {
                  const folder = normalizeSimulatorFolder(sim.url);
                  const academyCode = resolveAcademyCode(sim.academy, sim.url);
                  const badge = STATUS_BADGE_MAP[sim.status];

                  return (
                    <tr key={sim.id}>
                      <td>
                        <div className="ioda-table__sim">
                          <span className="ioda-table__sim-name">
                            {sim.nama}
                          </span>
                          <code className="ioda-table__sim-url">/{folder}</code>
                        </div>
                      </td>
                      <td>
                        <span className="ioda-table__academy">
                          <span
                            className={`ioda-academy-dot ioda-academy-dot--${academyCode}`}
                            aria-hidden="true"
                          />
                          <span>{sim.academy}</span>
                        </span>
                      </td>
                      <td>
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                      </td>
                      <td>
                        <div className="ioda-table__actions">
                          <Link
                            href={`/admin/${folder}`}
                            prefetch={false}
                            className="ioda-btn ioda-btn--primary ioda-btn--sm"
                          >
                            <i
                              className="fa-solid fa-sliders ioda-btn__icon"
                              aria-hidden="true"
                            />
                            <span>Kelola</span>
                          </Link>
                          <Link
                            href={`/${folder}`}
                            prefetch={false}
                            className="ioda-btn ioda-btn--secondary ioda-btn--sm"
                          >
                            <i
                              className="fa-solid fa-eye ioda-btn__icon"
                              aria-hidden="true"
                            />
                            <span>Pratinjau</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </AppShell>
  );
}
