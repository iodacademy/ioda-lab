import { PageHeader } from "@/shared/ui";
import {
  ACADEMY_LABEL,
  COMPANY_INFO,
  SIMULATOR_NAME,
} from "@/simulators/payroll/constants";
import styles from "@/simulators/payroll/styles/payroll.module.css";

export default function PayrollLoading() {
  return (
    <main className={`ioda-container ${styles.payrollContainer}`}>
      <PageHeader
        simulatorName={SIMULATOR_NAME}
        academy="hcd"
        academyLabel={`${ACADEMY_LABEL} · Mode Latihan`}
        caseTitle={`${COMPANY_INFO.name} (${COMPANY_INFO.code}) · Data Contoh`}
      />

      <section
        className={styles.card}
        aria-busy="true"
        aria-live="polite"
        aria-label="Memuat halaman Simulator Payroll"
      >
        <span className={styles.srOnly}>
          Memuat halaman Simulator Payroll...
        </span>
        <div
          className={`${styles.skeletonLine} ${styles.skeletonLineShort}`}
          aria-hidden="true"
        />
        <div
          className={`${styles.skeletonLine} ${styles.skeletonLineWide}`}
          aria-hidden="true"
        />
        <div className={styles.skeletonLine} aria-hidden="true" />
      </section>
    </main>
  );
}
