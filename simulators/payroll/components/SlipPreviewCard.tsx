"use client";

import { useState } from "react";
import { Badge } from "@/shared/ui";
import { formatSignedRpId } from "../calc-fields";
import { COMPANY_INFO } from "../constants";
import type { EmployeePayrollResult } from "../engine";
import { formatRupiahId } from "../format";
import type { PayrollFieldAttemptSnapshot } from "../types";
import styles from "../styles/payroll.module.css";

export interface SlipPreviewCardProps {
  periodLabel: string;
  employees: ReadonlyArray<EmployeePayrollResult>;
  fieldStates: Record<string, PayrollFieldAttemptSnapshot>;
  fieldIdByEmpAndKey: Map<string, string>;
  isDemoPeriod: boolean;
}

export function SlipPreviewCard({
  periodLabel,
  employees,
  fieldStates,
  fieldIdByEmpAndKey,
  isDemoPeriod,
}: SlipPreviewCardProps) {
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    employees[0]?.empId ?? ""
  );

  const emp =
    employees.find((e) => e.empId === selectedEmpId) ?? employees[0];
  if (!emp) return null;

  const isKeyDone = (key: string): boolean => {
    if (isDemoPeriod) return true;
    const fieldId = fieldIdByEmpAndKey.get(`${emp.empId}:${key}`);
    if (!fieldId) return true;
    const status = fieldStates[fieldId]?.status;
    return status === "sesuai" || status === "dikoreksi";
  };

  const renderLine = (
    label: string,
    value: number,
    key?: string,
    isBold = false
  ) => {
    const ready = !key || isKeyDone(key);
    return (
      <div
        key={label}
        className={`${styles.slipLine} ${isBold ? styles.slipLineTotal : ""}`}
      >
        <span className={styles.captionText}>{label}</span>
        <span
          className={`${ready ? styles.monoText : styles.slipPending} ${styles.captionText}`}
        >
          {ready ? formatSignedRpId(value) : "menunggu input"}
        </span>
      </div>
    );
  };

  const adjustment = emp.periodWage - emp.monthlyWage;
  const totalCashIncome =
    emp.periodWage + emp.overtimePay + emp.thrAmount + emp.bonus;
  const incomeKeysReady =
    isKeyDone("up") &&
    (emp.overtimeLogs.length === 0 || isKeyDone("lb")) &&
    (emp.thrAmount <= 0 || isKeyDone("thr"));

  return (
    <aside
      className={styles.card}
      aria-label="Pratinjau slip gaji"
      data-tour="calc-slip-preview"
    >
      <div className={styles.cardHeader}>
        <div className={styles.heroMeta}>
          <h3 className={styles.cardTitle}>Pratinjau slip gaji</h3>
          <span className={styles.captionText}>
            Terisi otomatis saat kolom sesuai atau dikoreksi.
          </span>
        </div>
        <Badge tone="neutral">Draf</Badge>
      </div>

      <div
        className={styles.tabRow}
        role="tablist"
        aria-label="Pilih karyawan untuk pratinjau slip"
      >
        {employees.map((item) => (
          <button
            key={item.empId}
            type="button"
            role="tab"
            aria-selected={item.empId === emp.empId}
            className={`${styles.tabBtn} ${
              item.empId === emp.empId ? styles.tabBtnActive : ""
            }`}
            onClick={() => setSelectedEmpId(item.empId)}
          >
            {item.name.split(" ")[0]}
          </button>
        ))}
      </div>

      <div className={styles.slipBox}>
        <div className={styles.slipHeader}>
          <div>
            <strong className={styles.cellTitle}>{COMPANY_INFO.name}</strong>
            <div className={styles.captionText}>Slip gaji {periodLabel}</div>
          </div>
          <div className={styles.slipEmpMeta}>
            <strong className={styles.cellTitle}>{emp.name}</strong>
            <div className={`${styles.captionText} ${styles.monoText}`}>
              {emp.employeeNo} · {emp.ptkp}
            </div>
          </div>
        </div>

        <div className={styles.slipColumns}>
          <div className={styles.slipCol}>
            <div className={styles.slipColHeading}>Penghasilan</div>
            {renderLine("Gaji pokok", emp.baseSalary)}
            {renderLine("Tunjangan tetap", emp.fixedAllowance)}
            {adjustment !== 0
              ? renderLine(
                  adjustment < 0 ? "Penyesuaian prorata/cuti" : "Penyesuaian",
                  adjustment,
                  "up"
                )
              : null}
            {emp.overtimeLogs.length > 0
              ? renderLine("Lembur", emp.overtimePay, "lb")
              : null}
            {emp.thrAmount > 0
              ? renderLine("THR Keagamaan", emp.thrAmount, "thr")
              : null}
            {emp.bonus > 0 ? renderLine("Bonus", emp.bonus) : null}
            <div className={`${styles.slipLine} ${styles.slipLineTotal}`}>
              <span className={styles.captionText}>Total penghasilan</span>
              <span
                className={`${incomeKeysReady ? styles.monoText : styles.slipPending} ${styles.captionText}`}
              >
                {incomeKeysReady
                  ? formatSignedRpId(totalCashIncome)
                  : "menunggu input"}
              </span>
            </div>
          </div>

          <div className={styles.slipCol}>
            <div className={styles.slipColHeading}>Potongan</div>
            {renderLine("BPJS Kesehatan 1%", emp.bpjs.bpjsKesEmployee, "kes")}
            {renderLine("JHT 2%", emp.bpjs.jhtEmployee, "jht")}
            {renderLine("JP 1%", emp.bpjs.jpEmployee, "jp")}
            {renderLine("PPh 21", emp.pph21Current, "pph")}
            {renderLine("Total potongan", emp.totalDeductions, "pot", true)}
          </div>
        </div>

        <div className={styles.slipThpRow}>
          <span className={styles.cellTitle}>Take Home Pay</span>
          <strong className={`${styles.slipThpValue} ${styles.monoText}`}>
            {isKeyDone("thp") ? formatRupiahId(emp.takeHomePay) : "menunggu"}
          </strong>
        </div>

        <p className={styles.captionText}>
          Pratinjau. Slip resmi terbit setelah payroll dipublikasikan.
        </p>
      </div>
    </aside>
  );
}
