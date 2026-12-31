"use client";

import { useMemo } from "react";
import { Badge, Button, Callout } from "@/shared/ui";
import { usePayrollCaseState } from "../case-storage";
import {
  computePayrollPeriodResult,
  getPayrollPeriod,
} from "../content";
import { formatRupiahId } from "../format";
import { buildDocumentNumber } from "../workspace";
import { SideDrawer } from "./SideDrawer";
import styles from "../styles/payroll.module.css";

export interface ReportsDrawerProps {
  open: boolean;
  caseId: string;
  onOpenSlipPreview: () => void;
  onClose: () => void;
}

/**
 * Drawer modul pendukung Laporan sesuai PRD 3.1 dan Prototype v6 (app.js:306–308).
 * - Sebelum periode dikunci & dipublikasikan: menampilkan empty state resmi.
 * - Sesudah dipublikasikan (atau pada Demo): menampilkan ringkasan metrik,
 *   Payroll Register, dan Rekap Iuran BPJS dari hasil perhitungan engine.
 */
export function ReportsDrawer({
  open,
  caseId,
  onOpenSlipPreview,
  onClose,
}: ReportsDrawerProps) {
  const caseState = usePayrollCaseState(caseId);
  const period = getPayrollPeriod(caseId);
  const summary = useMemo(
    () => (open && period ? computePayrollPeriodResult(caseId) : null),
    [open, period, caseId]
  );

  const isDemoPeriod = caseId === "demo";
  const isPublished = isDemoPeriod || Boolean(caseState?.published);
  const docNo = period ? buildDocumentNumber(period) : "-";

  return (
    <SideDrawer
      open={open}
      title="Laporan"
      subtitle={
        period
          ? `Periode ${period.periodLabel} · ${isPublished ? "Siap ditinjau" : "Menunggu publikasi"}`
          : "Ringkasan laporan payroll"
      }
      onClose={onClose}
    >
      {!period || !summary ? (
        <Callout tone="info" title="Periode belum dipilih">
          Pilih periode di Payroll Run untuk membuka laporan payroll.
        </Callout>
      ) : !isPublished ? (
        <Callout tone="info" title="Laporan belum tersedia">
          <p className={styles.bodyText}>
            Laporan {period.periodLabel} terbit setelah payroll dikunci dan
            dipublikasikan pada Langkah 8 (Publikasi).
          </p>
        </Callout>
      ) : (
        <div className={styles.columnStack}>
          <div
            className={`${styles.summaryStrip} ${styles.summaryStripCurrency}`}
            role="region"
            aria-label="Ringkasan laporan periode"
          >
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>No. dokumen</span>
              <strong className={`${styles.summaryValue} ${styles.monoText}`}>
                {docNo}
              </strong>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Status</span>
              <Badge tone={isDemoPeriod ? "info" : "success"}>
                {isDemoPeriod ? "Contoh baca" : "Dikunci"}
              </Badge>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Karyawan</span>
              <strong className={styles.summaryValue}>
                {summary.employeeCount} orang
              </strong>
            </div>
            <div className={`${styles.summaryItem} ${styles.summaryItemHighlight}`}>
              <span className={styles.summaryLabel}>Total Take Home Pay</span>
              <strong className={`${styles.summaryValue} ${styles.monoText}`}>
                {formatRupiahId(summary.totalTakeHomePay)}
              </strong>
            </div>
          </div>

          <section className={styles.columnStack} aria-labelledby="reports-register-heading">
            <div className={styles.cardHeader}>
              <h3 id="reports-register-heading" className={styles.cardTitle}>
                Payroll register
              </h3>
              <div className={styles.workspaceActions}>
                <Button
                  variant="secondary"
                  size="sm"
                  iconClassName="fa-regular fa-eye"
                  onClick={onOpenSlipPreview}
                >
                  Slip gaji
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  iconClassName="fa-solid fa-file-excel"
                  disabled
                  title="Unduhan Excel menunggu persetujuan dependency exceljs dari Ilma."
                >
                  Excel (segera)
                </Button>
              </div>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Karyawan</th>
                    <th scope="col" className={styles.alignRight}>
                      Upah periode ini
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      Lembur
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      Potongan
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      Take Home Pay
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summary.employees.map((emp) => (
                    <tr key={emp.empId}>
                      <td>
                        <div className={styles.cellPrimary}>
                          <strong className={styles.cellTitle}>{emp.name}</strong>
                          <span className={`${styles.captionText} ${styles.monoText}`}>
                            {emp.employeeNo} · {emp.ptkp}
                          </span>
                        </div>
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                        {formatRupiahId(emp.periodWage)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                        {formatRupiahId(emp.overtimePay)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                        {formatRupiahId(emp.totalDeductions)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                        <strong>{formatRupiahId(emp.takeHomePay)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className={styles.registerTotalRow}>
                    <td>Total {summary.employeeCount} karyawan</td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(summary.totalPeriodWage)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(summary.totalOvertimePay)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(summary.totalDeductions)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      <strong>{formatRupiahId(summary.totalTakeHomePay)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <p className={styles.captionText}>
              Unduhan file Excel (.xlsx) dan PDF slip gaji menunggu persetujuan
              dependency exceljs dan jspdf dari Ilma.
            </p>
          </section>

          <section className={styles.columnStack} aria-labelledby="reports-bpjs-heading">
            <div className={styles.cardHeader}>
              <h3 id="reports-bpjs-heading" className={styles.cardTitle}>
                Rekap iuran BPJS
              </h3>
              <span className={styles.captionText}>
                Porsi perusahaan + porsi karyawan
              </span>
            </div>

            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Karyawan</th>
                    <th scope="col" className={styles.alignRight}>
                      Dasar upah
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      Kesehatan 4% + 1%
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      JHT 3,7% + 2%
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      JP 2% + 1%
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      JKK + JKM
                    </th>
                    <th scope="col" className={styles.alignRight}>
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {summary.employees.map((emp) => {
                    const kes = emp.bpjs.bpjsKesEmployer + emp.bpjs.bpjsKesEmployee;
                    const jht = emp.bpjs.jhtEmployer + emp.bpjs.jhtEmployee;
                    const jp = emp.bpjs.jpEmployer + emp.bpjs.jpEmployee;
                    const jkkJkm = emp.bpjs.jkkEmployer + emp.bpjs.jkmEmployer;
                    const total = kes + jht + jp + jkkJkm;
                    return (
                      <tr key={emp.empId}>
                        <td>
                          <strong className={styles.cellTitle}>{emp.name}</strong>
                        </td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          {formatRupiahId(emp.bpjs.bpjsBase)}
                        </td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          {formatRupiahId(kes)}
                        </td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          {formatRupiahId(jht)}
                        </td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          {formatRupiahId(jp)}
                        </td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          {formatRupiahId(jkkJkm)}
                        </td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          <strong>{formatRupiahId(total)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </SideDrawer>
  );
}
