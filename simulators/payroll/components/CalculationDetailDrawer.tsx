"use client";

import { Callout } from "@/shared/ui";
import type { CalculationDetail } from "../calc-fields";
import { SideDrawer } from "./SideDrawer";
import styles from "../styles/payroll.module.css";

export interface CalculationDetailDrawerProps {
  detail: CalculationDetail | null;
  isFieldCorrect: boolean;
  onClose: () => void;
}

export function CalculationDetailDrawer({
  detail,
  isFieldCorrect,
  onClose,
}: CalculationDetailDrawerProps) {
  return (
    <SideDrawer
      open={Boolean(detail)}
      title="Rincian perhitungan"
      subtitle={
        detail
          ? `${detail.title} · ${detail.employeeName} (${detail.employeeNo})`
          : undefined
      }
      onClose={onClose}
    >
      {detail ? (
        <div className={styles.columnStack}>
          <section className={styles.columnStack}>
            <h3 className={styles.cardTitle}>Rumus</h3>
            <dl className={styles.detailCalcList}>
              {detail.formulaLines.map((line, idx) => (
                <div key={idx} className={styles.detailCalcRow}>
                  <dt className={styles.captionText}>{line.label}</dt>
                  <dd className={`${styles.bodyText} ${styles.monoText}`}>
                    {line.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={styles.columnStack}>
            <h3 className={styles.cardTitle}>Langkah hitung</h3>
            <dl className={styles.detailCalcList}>
              {detail.stepLines.map((line, idx) => (
                <div
                  key={idx}
                  className={`${styles.detailCalcRow} ${
                    line.isResult ? styles.detailCalcRowResult : ""
                  }`}
                >
                  <dt className={styles.captionText}>{line.label}</dt>
                  <dd className={`${styles.bodyText} ${styles.monoText}`}>
                    {line.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <div className={styles.detailAnswerBox}>
            <span className={styles.captionText}>Hasil yang benar</span>
            <strong className={`${styles.detailAnswerValue} ${styles.monoText}`}>
              {detail.answerLabel}
            </strong>
          </div>

          {detail.note ? (
            <Callout tone="info" title="Catatan aturan">
              {detail.note}
            </Callout>
          ) : null}

          {!isFieldCorrect ? (
            <p className={styles.captionText}>
              Ketik sendiri hasilnya di kolom yang tersedia agar langkah tetap
              tercatat.
            </p>
          ) : null}
        </div>
      ) : null}
    </SideDrawer>
  );
}
