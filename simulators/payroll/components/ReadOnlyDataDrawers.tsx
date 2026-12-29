"use client";

import { Badge, Button, Callout } from "@/shared/ui";
import { GUIDE_STEPS } from "../constants";
import {
  getPayrollEmployees,
  getPayrollOvertimeLogs,
  getPayrollPeriod,
  getPayrollSchedule,
} from "../content";
import { formatLongDateId, formatRupiahId } from "../format";
import { SideDrawer } from "./SideDrawer";
import styles from "../styles/payroll.module.css";

interface BaseDrawerProps {
  open: boolean;
  caseId: string;
  onClose: () => void;
}

/**
 * Drawer read-only data karyawan periode aktif (tanpa CRUD / pengubahan data).
 */
export function EmployeesDrawer({ open, caseId, onClose }: BaseDrawerProps) {
  const period = getPayrollPeriod(caseId);
  const employees = getPayrollEmployees(caseId);

  return (
    <SideDrawer
      open={open}
      title="Data Karyawan"
      subtitle={
        period
          ? `Periode ${period.periodLabel} · ${employees.length} karyawan contoh (hanya baca)`
          : "Daftar karyawan contoh (hanya baca)"
      }
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        <div className={styles.periodTitleRow}>
          <Badge tone="warning">Data Contoh</Badge>
          <Badge tone="neutral">Hanya baca</Badge>
        </div>

        {employees.length === 0 ? (
          <Callout tone="info" title="Data belum dipilih">
            Pilih periode di Payroll Run untuk melihat data karyawan contoh pada
            periode tersebut.
          </Callout>
        ) : (
          <ul className={styles.stackedCardList}>
            {employees.map((employee) => {
              const statusBadge = employee.lastWorkingDay
                ? { label: "Resign", tone: "warning" as const }
                : employee.unpaidLeaveDays > 0
                  ? { label: "Unpaid leave", tone: "warning" as const }
                  : period && employee.joinDate >= period.periodStart
                    ? { label: "Karyawan baru", tone: "brand" as const }
                    : { label: "Aktif", tone: "success" as const };

              return (
                <li
                  key={`${employee.caseId}|${employee.empId}`}
                  className={styles.stackedCard}
                >
                  <div className={styles.cardHeader}>
                    <div className={styles.heroMeta}>
                      <strong className={styles.cardTitle}>
                        {employee.name}
                      </strong>
                      <span className={styles.captionText}>
                        <span className={styles.monoText}>
                          {employee.employeeNo}
                        </span>{" "}
                        · {employee.position}, {employee.department}
                      </span>
                    </div>
                    <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
                  </div>

                  <dl className={styles.metaList}>
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Status PTKP</dt>
                      <dd className={styles.metaValue}>{employee.ptkp}</dd>
                    </div>
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Tanggal masuk</dt>
                      <dd className={styles.metaValue}>
                        {formatLongDateId(employee.joinDate)}
                      </dd>
                    </div>
                    {employee.lastWorkingDay ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaTerm}>Hari kerja terakhir</dt>
                        <dd className={styles.metaValue}>
                          {formatLongDateId(employee.lastWorkingDay)}
                        </dd>
                      </div>
                    ) : null}
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Gaji pokok</dt>
                      <dd className={`${styles.metaValue} ${styles.monoText}`}>
                        {formatRupiahId(employee.baseSalary)}
                      </dd>
                    </div>
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Tunjangan tetap</dt>
                      <dd className={`${styles.metaValue} ${styles.monoText}`}>
                        {formatRupiahId(employee.fixedAllowance)}
                      </dd>
                    </div>
                    {employee.unpaidLeaveDays > 0 ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaTerm}>Unpaid leave</dt>
                        <dd className={styles.metaValue}>
                          {employee.unpaidLeaveDays} hari
                        </dd>
                      </div>
                    ) : null}
                    {employee.bonus > 0 ? (
                      <div className={styles.metaRow}>
                        <dt className={styles.metaTerm}>Bonus</dt>
                        <dd className={`${styles.metaValue} ${styles.monoText}`}>
                          {formatRupiahId(employee.bonus)}
                        </dd>
                      </div>
                    ) : null}
                    <div className={styles.metaRow}>
                      <dt className={styles.metaTerm}>Hak lembur</dt>
                      <dd className={styles.metaValue}>
                        {employee.overtimeEligible
                          ? "Berhak lembur"
                          : "Tidak berhak lembur"}
                      </dd>
                    </div>
                    {employee.paidDaysNote ? (
                      <div className={`${styles.metaRow} ${styles.metaRowStacked}`}>
                        <dt className={styles.metaTerm}>Catatan</dt>
                        <dd className={`${styles.metaValue} ${styles.metaValueLeft}`}>
                          {employee.paidDaysNote}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </SideDrawer>
  );
}

/**
 * Drawer read-only rekap kehadiran dan timesheet lembur periode aktif.
 */
export function AttendanceDrawer({ open, caseId, onClose }: BaseDrawerProps) {
  const period = getPayrollPeriod(caseId);
  const schedule = getPayrollSchedule(caseId);
  const employees = getPayrollEmployees(caseId);
  const overtimeLogs = getPayrollOvertimeLogs(caseId);
  const empNameById = new Map(employees.map((e) => [e.empId, e.name]));

  return (
    <SideDrawer
      open={open}
      title="Kehadiran dan lembur"
      subtitle={
        period && schedule
          ? `Periode ${period.periodLabel} · ${period.workingDays} hari kerja · Cut-off ${schedule.cutoffDay} ${period.periodLabel}`
          : "Rekap kehadiran dan timesheet lembur (hanya baca)"
      }
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        <div className={styles.periodTitleRow}>
          <Badge tone="warning">Data Contoh</Badge>
          <Badge tone="neutral">Hanya baca</Badge>
        </div>

        <section className={styles.columnStack}>
          <h3 className={styles.cardTitle}>Rekap kehadiran</h3>
          <ul className={styles.stackedCardList}>
            {employees.map((employee) => (
              <li
                key={`${employee.caseId}|${employee.empId}`}
                className={styles.stackedCard}
              >
                <div className={styles.cardHeader}>
                  <div className={styles.heroMeta}>
                    <strong className={styles.cellTitle}>{employee.name}</strong>
                    <span className={`${styles.captionText} ${styles.monoText}`}>
                      {employee.employeeNo}
                    </span>
                  </div>
                  <Badge tone="neutral">
                    {period ? `${period.workingDays} hari kerja dalam sebulan` : "-"}
                  </Badge>
                </div>
                <p className={styles.captionText}>
                  {employee.paidDaysNote ??
                    (period && employee.joinDate >= period.periodStart
                      ? `Mulai bekerja: ${formatLongDateId(employee.joinDate)}`
                      : "Hadir penuh sesuai hari kerja periode.")}
                </p>
              </li>
            ))}
          </ul>
          <p className={styles.captionText}>
            Hari kerja dibayar dihitung oleh peserta pada langkah Upah dan
            kehadiran.
          </p>
        </section>

        <section className={styles.columnStack}>
          <h3 className={styles.cardTitle}>Timesheet lembur disetujui</h3>
          {overtimeLogs.length === 0 ? (
            <Callout tone="info" title="Tidak ada lembur">
              Tidak ada catatan lembur pada periode ini.
            </Callout>
          ) : (
            <ul className={styles.stackedCardList}>
              {overtimeLogs.map((log, idx) => (
                <li
                  key={`${log.caseId}|${log.empId}|${log.workDate}|${idx}`}
                  className={styles.stackedCard}
                >
                  <div className={styles.cardHeader}>
                    <div className={styles.heroMeta}>
                      <strong className={styles.cellTitle}>
                        {empNameById.get(log.empId) ?? log.empId}
                      </strong>
                      <span className={styles.captionText}>
                        {formatLongDateId(log.workDate)} · {log.dayTypeLabel}
                      </span>
                    </div>
                    <Badge tone="success">Disetujui</Badge>
                  </div>
                  <p className={styles.bodyText}>
                    Durasi:{" "}
                    <strong className={styles.monoText}>
                      {String(log.hours).replace(".", ",")} jam
                    </strong>
                    {log.description ? ` · ${log.description}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </SideDrawer>
  );
}

/**
 * Drawer Panduan 6 butir sesuai PRD revisi 3.1.
 */
export function GuideDrawer({
  open,
  onRepeatTour,
  onClose,
}: {
  open: boolean;
  onRepeatTour?: () => void;
  onClose: () => void;
}) {
  return (
    <SideDrawer
      open={open}
      title="Panduan"
      subtitle="Alur kerja Simulator Payroll, BPJS, dan PPh 21 TER."
      onClose={onClose}
    >
      <div className={styles.columnStack}>
        <p className={styles.bodyText}>
          Simulator ini meniru alur kerja Payroll Officer di perusahaan:
        </p>
        <ol className={styles.guideList}>
          {GUIDE_STEPS.map((text) => (
            <li key={text} className={styles.bodyText}>
              {text}
            </li>
          ))}
        </ol>
        {onRepeatTour ? (
          <div>
            <Button
              variant="secondary"
              size="sm"
              iconClassName="fa-solid fa-play"
              onClick={onRepeatTour}
            >
              Ulangi tur contoh terpandu
            </Button>
          </div>
        ) : (
          <Callout tone="info" title="Tur contoh terpandu">
            Fitur ulangi tur interaktif 21 langkah: <strong>Segera tersedia</strong>.
          </Callout>
        )}
      </div>
    </SideDrawer>
  );
}
