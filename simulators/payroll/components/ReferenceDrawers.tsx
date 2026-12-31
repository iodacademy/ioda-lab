"use client";

import { useState } from "react";
import { Badge, Callout } from "@/shared/ui";
import {
  formatIntId,
  formatNumberId,
  formatPercentLabelId,
  formatSignedRpId,
} from "../calc-fields";
import {
  getPayrollEmployees,
  getPayrollOvertimeLogs,
  getPayrollParams,
  getPayrollPasal17Brackets,
  getPayrollPeriod,
  getPayrollPtkpTable,
  getPayrollTerTable,
} from "../content";
import type { PeriodPayrollSummary, TerCategory } from "../engine";
import { formatLongDateId, formatRupiahId } from "../format";
import { SideDrawer } from "./SideDrawer";
import styles from "../styles/payroll.module.css";

const LONG_MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function TerTableDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<TerCategory>("A");
  const terTable = getPayrollTerTable();
  const rows = terTable[category];

  return (
    <SideDrawer
      open={open}
      title="Tabel Tarif TER Bulanan"
      subtitle="PP 58/2023 (125 tingkat tarif: Kategori A 44, B 40, C 41)."
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        <div
          className={styles.tabRow}
          role="tablist"
          aria-label="Kategori TER"
        >
          {(["A", "B", "C"] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={`${styles.tabBtn} ${
                category === cat ? styles.tabBtnActive : ""
              }`}
              onClick={() => setCategory(cat)}
            >
              Kategori {cat} ({terTable[cat].length})
            </button>
          ))}
        </div>

        <p className={styles.captionText}>
          {category === "A"
            ? "Berlaku untuk status PTKP: TK/0, TK/1, K/0."
            : category === "B"
              ? "Berlaku untuk status PTKP: TK/2, TK/3, K/1, K/2."
              : "Berlaku untuk status PTKP: K/3."}
        </p>

        <div className={styles.tableWrap}>
          <table className={styles.refTable}>
            <thead>
              <tr>
                <th>No</th>
                <th>Rentang bruto bulanan (Rp)</th>
                <th className={styles.alignRight}>Tarif</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((bracket) => (
                <tr key={`${category}-${bracket.bracket}`}>
                  <td className={styles.monoText}>{bracket.bracket}</td>
                  <td className={styles.monoText}>
                    {bracket.upper === null
                      ? `> ${formatIntId(bracket.lower - 1)}`
                      : `${formatIntId(bracket.lower)} s.d. ${formatIntId(bracket.upper)}`}
                  </td>
                  <td className={`${styles.alignRight} ${styles.monoText}`}>
                    {formatPercentLabelId(bracket.rate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SideDrawer>
  );
}

export function PtkpPasal17Drawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const params = getPayrollParams();
  const ptkpTable = getPayrollPtkpTable();
  const brackets = getPayrollPasal17Brackets();

  return (
    <SideDrawer
      open={open}
      title="PTKP dan Tarif Pasal 17"
      subtitle="Data Contoh parameter dari workbook Data Acuan v6.1."
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        <section className={styles.columnStack}>
          <h3 className={styles.cardTitle}>Status PTKP &amp; Kategori TER</h3>
          <div className={styles.tableWrap}>
            <table className={styles.refTable}>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Keterangan</th>
                  <th>Kategori TER</th>
                  <th className={styles.alignRight}>PTKP setahun</th>
                </tr>
              </thead>
              <tbody>
                {ptkpTable.map((row) => {
                  const annual =
                    params.ptkpBase +
                    (row.isMarried ? params.ptkpMarriedAddition : 0) +
                    row.dependents * params.ptkpDependentAddition;
                  return (
                    <tr key={row.status}>
                      <td className={styles.monoText}>
                        <strong>{row.status}</strong>
                      </td>
                      <td>
                        {row.isMarried ? "Kawin" : "Tidak kawin"},{" "}
                        {row.dependents} tanggungan
                      </td>
                      <td>
                        <Badge tone="brand">{row.terCategory}</Badge>
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatRupiahId(annual)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className={styles.columnStack}>
          <h3 className={styles.cardTitle}>Lapisan Tarif Progresif Pasal 17</h3>
          <div className={styles.tableWrap}>
            <table className={styles.refTable}>
              <thead>
                <tr>
                  <th>Lapisan</th>
                  <th>Rentang PKP setahun (Rp)</th>
                  <th className={styles.alignRight}>Tarif</th>
                </tr>
              </thead>
              <tbody>
                {brackets.map((b) => (
                  <tr key={b.layer}>
                    <td className={styles.monoText}>{b.layer}</td>
                    <td className={styles.monoText}>
                      {b.layer === 1
                        ? `Sampai ${formatIntId(b.upperInclusive)}`
                        : b.upperInclusive >= 9e15
                          ? `Di atas ${formatIntId(b.lowerExclusive)}`
                          : `${formatIntId(b.lowerExclusive + 1)} s.d. ${formatIntId(b.upperInclusive)}`}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText}`}>
                      {formatPercentLabelId(b.rate)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <Callout tone="info" title="Biaya jabatan">
          Tarif biaya jabatan sebesar{" "}
          <strong>{formatPercentLabelId(params.positionAllowanceRate)}</strong>{" "}
          dari bruto setahun, maksimal{" "}
          <strong>{formatRupiahId(params.positionAllowanceAnnualCap)}</strong>{" "}
          per tahun.
        </Callout>
      </div>
    </SideDrawer>
  );
}

export function YtdHistoryDrawer({
  open,
  caseId,
  summary,
  onClose,
}: {
  open: boolean;
  caseId: string;
  summary: PeriodPayrollSummary | null;
  onClose: () => void;
}) {
  const period = getPayrollPeriod(caseId);
  const employees = summary?.employees ?? [];
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");

  const activeEmp =
    employees.find((e) => e.empId === selectedEmpId) ?? employees[0];
  const thrMonthLabel = period?.thrHistoryMonth
    ? LONG_MONTHS_ID[period.thrHistoryMonth - 1]
    : null;

  return (
    <SideDrawer
      open={open}
      title="Riwayat penghasilan Jan–Nov"
      subtitle={
        period
          ? `Periode ${period.periodLabel}${thrMonthLabel ? ` · THR dibayar bulan ${thrMonthLabel}` : ""}`
          : "Riwayat penghasilan tahun berjalan"
      }
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        {employees.length === 0 || !activeEmp || activeEmp.ytdRows.length === 0 ? (
          <Callout tone="info" title="Tidak ada data riwayat YTD">
            Periode ini tidak menggunakan perhitungan masa pajak terakhir Pasal
            17.
          </Callout>
        ) : (
          <>
            <div
              className={styles.tabRow}
              role="tablist"
              aria-label="Pilih karyawan"
            >
              {employees.map((emp) => (
                <button
                  key={emp.empId}
                  type="button"
                  role="tab"
                  aria-selected={emp.empId === activeEmp.empId}
                  className={`${styles.tabBtn} ${
                    emp.empId === activeEmp.empId ? styles.tabBtnActive : ""
                  }`}
                  onClick={() => setSelectedEmpId(emp.empId)}
                >
                  {emp.name.split(" ")[0]}
                </button>
              ))}
            </div>

            <p className={styles.captionText}>
              <strong>{activeEmp.name}</strong> (
              <span className={styles.monoText}>{activeEmp.employeeNo}</span> ·{" "}
              {activeEmp.ptkp})
              {thrMonthLabel
                ? ` · Termasuk THR pada bulan ${thrMonthLabel}.`
                : ""}
            </p>

            <p className={`${styles.tableScrollHint} ${styles.tableScrollHintAlways}`}>
              <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
              <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
            </p>

            <div className={styles.tableWrap}>
              <table className={`${styles.refTable} ${styles.ytdTable}`}>
                <thead>
                  <tr>
                    <th>Bulan</th>
                    <th className={styles.alignRight}>Upah</th>
                    <th className={styles.alignRight}>Lembur</th>
                    <th className={styles.alignRight}>THR</th>
                    <th className={styles.alignRight}>Premi</th>
                    <th className={styles.alignRight}>Bruto</th>
                    <th className={styles.alignRight}>TER</th>
                    <th className={styles.alignRight}>PPh 21</th>
                    <th className={styles.alignRight}>JHT+JP</th>
                  </tr>
                </thead>
                <tbody>
                  {activeEmp.ytdRows.map((row) => (
                    <tr key={row.month}>
                      <td>{row.monthLabel}</td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.monthlyWage)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.overtimePay)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.thrAmount)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.employerPremium)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.grossIncome)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatPercentLabelId(row.terRate)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.pph21)}
                      </td>
                      <td className={`${styles.alignRight} ${styles.monoText}`}>
                        {formatIntId(row.employeePensionContribution)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Total</td>
                    <td colSpan={4} />
                    <td className={`${styles.alignRight} ${styles.monoText}`}>
                      {formatIntId(activeEmp.ytdGrossTotal ?? 0)}
                    </td>
                    <td />
                    <td className={`${styles.alignRight} ${styles.monoText}`}>
                      {formatSignedRpId(activeEmp.ytdPph21Total ?? 0)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText}`}>
                      {formatIntId(activeEmp.ytdPensionTotal ?? 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </div>
    </SideDrawer>
  );
}

export function OvertimeTimesheetDrawer({
  open,
  caseId,
  onClose,
}: {
  open: boolean;
  caseId: string;
  onClose: () => void;
}) {
  const period = getPayrollPeriod(caseId);
  const employees = getPayrollEmployees(caseId);
  const overtimeLogs = getPayrollOvertimeLogs(caseId);
  const empById = new Map(employees.map((e) => [e.empId, e]));

  return (
    <SideDrawer
      open={open}
      title="Timesheet lembur periode aktif"
      subtitle={
        period
          ? `Periode ${period.periodLabel} · ${overtimeLogs.length} catatan lembur disetujui`
          : "Daftar catatan lembur"
      }
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        <Callout tone="info" title="Jenis hari lembur">
          Pengali lembur dibedakan berdasarkan <code>workday</code> (Hari kerja),{" "}
          <code>restday</code> (Hari istirahat), dan <code>holiday</code> (Hari
          libur resmi) sesuai data timesheet.
        </Callout>

        {overtimeLogs.length === 0 ? (
          <Callout tone="info" title="Tidak ada catatan lembur">
            Tidak ada catatan lembur pada periode ini.
          </Callout>
        ) : (
          <ul className={styles.stackedCardList}>
            {overtimeLogs.map((log, idx) => {
              const emp = empById.get(log.empId);
              const badgeTone =
                log.dayType === "holiday"
                  ? "danger"
                  : log.dayType === "restday"
                    ? "warning"
                    : "brand";
              return (
                <li
                  key={`${log.empId}|${log.workDate}|${idx}`}
                  className={styles.stackedCard}
                >
                  <div className={styles.cardHeader}>
                    <div className={styles.heroMeta}>
                      <strong className={styles.cellTitle}>
                        {emp?.name ?? log.empId}
                      </strong>
                      <span className={styles.captionText}>
                        <span className={styles.monoText}>
                          {emp?.employeeNo ?? "-"}
                        </span>{" "}
                        · {formatLongDateId(log.workDate)}
                      </span>
                    </div>
                    <Badge tone={badgeTone}>
                      {log.dayTypeLabel} ({log.dayType})
                    </Badge>
                  </div>
                  <p className={styles.bodyText}>
                    Durasi efektif:{" "}
                    <strong className={styles.monoText}>
                      {formatNumberId(log.hours)} jam
                    </strong>
                    {log.description ? ` · ${log.description}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SideDrawer>
  );
}
