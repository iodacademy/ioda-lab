"use client";

import Link from "next/link";
import { Button, Callout, PageHeader } from "@/shared/ui";
import {
  ACADEMY_LABEL,
  COMPANY_INFO,
  PAYROLL_ROUTES,
  SIMULATOR_NAME,
} from "@/simulators/payroll/constants";
import styles from "@/simulators/payroll/styles/payroll.module.css";

interface PayrollErrorProps {
  reset: () => void;
}

export default function PayrollError({ reset }: PayrollErrorProps) {
  return (
    <main className={`ioda-container ${styles.payrollContainer}`}>
      <PageHeader
        simulatorName={SIMULATOR_NAME}
        academy="hcd"
        academyLabel={`${ACADEMY_LABEL} · Mode Latihan`}
        caseTitle={`${COMPANY_INFO.name} (${COMPANY_INFO.code}) · Data Contoh`}
      />

      <section className={styles.card} aria-labelledby="payroll-error-heading">
        <h2 id="payroll-error-heading" className={styles.srOnly}>
          Terjadi kendala saat membuka halaman Payroll
        </h2>

        <Callout tone="danger" title="Halaman tidak dapat ditampilkan">
          <p className={styles.bodyText}>
            Terjadi kendala saat memuat halaman Simulator Payroll. Progres yang
            sudah tersimpan di perangkat kamu tetap aman. Silakan coba lagi atau
            kembali ke halaman awal simulator.
          </p>
        </Callout>

        <div className={styles.formActions}>
          <Button
            type="button"
            variant="primary"
            iconClassName="fa-solid fa-rotate-right"
            onClick={reset}
          >
            Coba lagi
          </Button>
          <Link
            href={PAYROLL_ROUTES.entry}
            className="ioda-btn ioda-btn--secondary"
          >
            <i
              className="fa-solid fa-arrow-left ioda-btn__icon"
              aria-hidden="true"
            />
            <span>Kembali ke halaman awal</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
