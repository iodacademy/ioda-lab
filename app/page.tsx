import Link from "next/link";
import { Badge, Callout, PageHeader, type AcademyCode } from "@/shared/ui";

interface SimulatorDirectoryItem {
  folder: string;
  name: string;
  academy: AcademyCode;
  academyLabel: string;
}

const SIMULATORS: ReadonlyArray<SimulatorDirectoryItem> = [
  { folder: "legal-contract", name: "Legal Contract", academy: "law", academyLabel: "Legal & Law" },
  { folder: "ldd", name: "Legal Due Diligence Data Room", academy: "law", academyLabel: "Legal & Law" },
  { folder: "oss-perizinan", name: "OSS Perizinan", academy: "law", academyLabel: "Legal & Law" },
  { folder: "ppic", name: "PPIC dan Demand Planning", academy: "sco", academyLabel: "Supply Chain" },
  { folder: "procure-to-pay", name: "Procure-to-Pay", academy: "sco", academyLabel: "Supply Chain" },
  { folder: "warehouse", name: "Warehouse Stock Accuracy dan Cycle Count", academy: "sco", academyLabel: "Supply Chain" },
  { folder: "payroll", name: "Payroll, BPJS, dan PPh 21 TER", academy: "hcd", academyLabel: "Human Capital" },
  { folder: "talent-mapping", name: "Talent Mapping dan Learning Development", academy: "hcd", academyLabel: "Human Capital" },
  { folder: "hris-sandbox", name: "HRIS Practice Sandbox", academy: "hcd", academyLabel: "Human Capital" },
  { folder: "quality-regulatory", name: "Quality and Regulatory", academy: "qar", academyLabel: "Quality & Regulatory" },
  { folder: "dokumen-hse", name: "Dokumen HSE", academy: "hse", academyLabel: "HSE" },
];

export default function HomePage() {
  return (
    <main className="ioda-container">
      <PageHeader
        simulatorName="Ioda Lab"
        academyLabel="Daftar simulator"
        caseTitle="Kerangka bersama Next.js dengan data lokal (admin dan database ditunda sementara)."
      />

      <Callout tone="info" title="Catatan tahap pengembangan">
        Tautan simulator di bawah akan aktif setelah masing-masing folder
        simulator menambahkan halaman <code>page.tsx</code> di branch fiturnya.
      </Callout>

      <h2 className="ioda-section-title">Daftar simulator</h2>

      <section className="ioda-grid" aria-label="Daftar simulator">
        {SIMULATORS.map((sim) => (
          <Link
            key={sim.folder}
            href={`/${sim.folder}`}
            prefetch={false}
            className="ioda-sim-card"
          >
            <div className="ioda-sim-card__top">
              <span className="ioda-sim-card__academy">
                <span
                  className={`ioda-academy-dot ioda-academy-dot--${sim.academy}`}
                  aria-hidden="true"
                />
                {sim.academyLabel}
              </span>
              <Badge tone="neutral">Tahap awal</Badge>
            </div>
            <h3 className="ioda-sim-card__title">{sim.name}</h3>
            <span className="ioda-sim-card__path">/{sim.folder}</span>
          </Link>
        ))}
      </section>
    </main>
  );
}