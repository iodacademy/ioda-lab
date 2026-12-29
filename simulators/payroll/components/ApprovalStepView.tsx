"use client";

import Link from "next/link";
import { Badge, Button, Callout } from "@/shared/ui";
import { COMPANY_INFO, PAYROLL_ROUTES } from "../constants";
import type { PayrollWorkspaceContent } from "../content";
import type { PeriodPayrollSummary } from "../engine";
import { formatRupiahId } from "../format";
import type {
  Participant,
  PayrollCaseState,
  PayrollQuizOption,
  PayrollWorkspaceStep,
} from "../types";
import styles from "../styles/payroll.module.css";

export interface ApprovalStepViewProps {
  participant: Participant;
  content: PayrollWorkspaceContent;
  step: PayrollWorkspaceStep;
  prevStep: PayrollWorkspaceStep | null;
  nextStep: PayrollWorkspaceStep | null;
  summary: PeriodPayrollSummary;
  caseState: PayrollCaseState;
  isDemoPeriod: boolean;
  onSubmitApproval: () => void;
  onAnswerApprovalNote: (order: number, option: PayrollQuizOption) => void;
  onProceedToPublish: () => void;
}

export function ApprovalStepView({
  participant,
  content,
  step,
  prevStep,
  nextStep,
  summary,
  caseState,
  isDemoPeriod,
  onSubmitApproval,
  onAnswerApprovalNote,
  onProceedToPublish,
}: ApprovalStepViewProps) {
  const { period, schedule, approvalQuizzes } = content;
  const approvalStatus = isDemoPeriod ? "approved" : caseState.approvalStatus;
  const isLive = !isDemoPeriod && caseState.currentStage === step.index;
  const approvalDateLabel = `${schedule.approvalDay} ${schedule.monthYearLabel}`;

  const hasExtraCol = summary.totalThr > 0 || summary.totalBonus > 0;
  const extraLabel = summary.totalThr > 0 ? "THR" : "Bonus";
  const totalCashGross =
    summary.totalPeriodWage +
    summary.totalOvertimePay +
    summary.totalThr +
    summary.totalBonus;

  const allNotesAnswered = approvalQuizzes.every((q) =>
    isDemoPeriod ? true : caseState.approvalQuizAnswers[q.order] !== undefined
  );

  const statusBadge =
    approvalStatus === "approved"
      ? { label: "Disetujui", tone: "success" as const }
      : approvalStatus === "pending"
        ? { label: "Menunggu tanggapan", tone: "warning" as const }
        : { label: "Belum diajukan", tone: "brand" as const };

  return (
    <div className={styles.columnStack}>
      {/* 4-total summary strip */}
      <div
        className={`${styles.summaryStrip} ${styles.summaryStripCurrency}`}
        role="region"
        aria-label="Ringkasan nominal payroll"
      >
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Total bruto dibayar</span>
          <strong className={`${styles.summaryValue} ${styles.monoText}`}>
            {formatRupiahId(totalCashGross)}
          </strong>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Potongan karyawan</span>
          <strong className={`${styles.summaryValue} ${styles.monoText}`}>
            {formatRupiahId(summary.totalDeductions)}
          </strong>
        </div>
        <div className={styles.summaryItem}>
          <span className={styles.summaryLabel}>Iuran BPJS perusahaan</span>
          <strong className={`${styles.summaryValue} ${styles.monoText}`}>
            {formatRupiahId(summary.totalEmployerBpjs)}
          </strong>
        </div>
        <div className={`${styles.summaryItem} ${styles.summaryItemHighlight}`}>
          <span className={styles.summaryLabel}>Total Take Home Pay</span>
          <strong className={`${styles.summaryValue} ${styles.monoText}`}>
            {formatRupiahId(summary.totalTakeHomePay)}
          </strong>
        </div>
      </div>

      {/* Payroll register table */}
      <section
        className={styles.card}
        aria-labelledby="approval-register-heading"
        data-tour="approval-register"
      >
        <div className={styles.cardHeader}>
          <div className={styles.heroMeta}>
            <h2
              id="approval-register-heading"
              className={styles.sectionHeading}
            >
              Payroll register {period.periodLabel}
            </h2>
            <p className={styles.captionText}>
              Angka final setelah koreksi · {summary.employeeCount} karyawan
            </p>
          </div>
          <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
        </div>

        <p className={`${styles.tableScrollHint} ${styles.registerScrollHint}`}>
          <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
          <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
        </p>

        {/* Tampilan tabel untuk desktop / tablet lanskap */}
        <div className={`${styles.tableWrap} ${styles.registerTableWrap}`}>
          <table
            className={`${styles.table} ${styles.registerTable} ${
              hasExtraCol ? styles.registerTableExtra : ""
            }`}
          >
            <thead>
              <tr>
                <th>Karyawan</th>
                <th className={styles.alignRight}>Upah periode ini</th>
                <th className={styles.alignRight}>Lembur</th>
                {hasExtraCol ? (
                  <th className={styles.alignRight}>{extraLabel}</th>
                ) : null}
                <th className={styles.alignRight}>Total penghasilan</th>
                <th className={styles.alignRight}>BPJS karyawan</th>
                <th className={styles.alignRight}>PPh 21</th>
                <th className={styles.alignRight}>Total potongan</th>
                <th className={styles.alignRight}>Take Home Pay</th>
              </tr>
            </thead>
            <tbody>
              {summary.employees.map((emp) => {
                const bpjsEmp =
                  emp.bpjs.bpjsKesEmployee +
                  emp.bpjs.jhtEmployee +
                  emp.bpjs.jpEmployee;
                const extraVal =
                  summary.totalThr > 0 ? emp.thrAmount : emp.bonus;
                const empTotalIncome =
                  emp.periodWage + emp.overtimePay + emp.thrAmount + emp.bonus;
                return (
                  <tr key={emp.empId}>
                    <td>
                      <div className={styles.cellPrimary}>
                        <strong className={styles.cellTitle}>{emp.name}</strong>
                        <span
                          className={`${styles.captionText} ${styles.monoText}`}
                        >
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
                    {hasExtraCol ? (
                      <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                        {formatRupiahId(extraVal)}
                      </td>
                    ) : null}
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(empTotalIncome)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(bpjsEmp)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(emp.pph21Current)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      {formatRupiahId(emp.totalDeductions)}
                    </td>
                    <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                      <strong>{formatRupiahId(emp.takeHomePay)}</strong>
                    </td>
                  </tr>
                );
              })}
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
                {hasExtraCol ? (
                  <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                    {formatRupiahId(
                      summary.totalThr > 0
                        ? summary.totalThr
                        : summary.totalBonus
                    )}
                  </td>
                ) : null}
                <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                  {formatRupiahId(totalCashGross)}
                </td>
                <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                  {formatRupiahId(summary.totalEmployeeBpjs)}
                </td>
                <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                  {formatRupiahId(summary.totalPph21)}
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

        {/* Tampilan kartu per karyawan untuk mobile / tablet potret */}
        <div className={styles.registerCardList}>
          {summary.employees.map((emp) => {
            const bpjsEmp =
              emp.bpjs.bpjsKesEmployee +
              emp.bpjs.jhtEmployee +
              emp.bpjs.jpEmployee;
            const extraVal =
              summary.totalThr > 0 ? emp.thrAmount : emp.bonus;
            const empTotalIncome =
              emp.periodWage + emp.overtimePay + emp.thrAmount + emp.bonus;
            return (
              <article key={emp.empId} className={styles.registerCard}>
                <div className={styles.registerCardHeader}>
                  <strong className={styles.cellTitle}>{emp.name}</strong>
                  <span className={`${styles.captionText} ${styles.monoText}`}>
                    {emp.employeeNo} · {emp.ptkp}
                  </span>
                </div>
                <dl className={styles.registerCardRows}>
                  <div className={styles.registerCardRow}>
                    <dt>Upah periode ini</dt>
                    <dd className={styles.monoText}>
                      {formatRupiahId(emp.periodWage)}
                    </dd>
                  </div>
                  <div className={styles.registerCardRow}>
                    <dt>Lembur</dt>
                    <dd className={styles.monoText}>
                      {formatRupiahId(emp.overtimePay)}
                    </dd>
                  </div>
                  {hasExtraCol ? (
                    <div className={styles.registerCardRow}>
                      <dt>{extraLabel}</dt>
                      <dd className={styles.monoText}>
                        {formatRupiahId(extraVal)}
                      </dd>
                    </div>
                  ) : null}
                  <div
                    className={`${styles.registerCardRow} ${styles.registerCardRowStrong}`}
                  >
                    <dt>Total penghasilan</dt>
                    <dd className={styles.monoText}>
                      {formatRupiahId(empTotalIncome)}
                    </dd>
                  </div>
                  <div className={styles.registerCardRow}>
                    <dt>BPJS karyawan</dt>
                    <dd className={styles.monoText}>
                      {formatRupiahId(bpjsEmp)}
                    </dd>
                  </div>
                  <div className={styles.registerCardRow}>
                    <dt>PPh 21</dt>
                    <dd className={styles.monoText}>
                      {formatRupiahId(emp.pph21Current)}
                    </dd>
                  </div>
                  <div
                    className={`${styles.registerCardRow} ${styles.registerCardRowStrong}`}
                  >
                    <dt>Total potongan</dt>
                    <dd className={styles.monoText}>
                      {formatRupiahId(emp.totalDeductions)}
                    </dd>
                  </div>
                </dl>
                <div className={styles.slipThpRow}>
                  <span className={styles.cellTitle}>Take Home Pay</span>
                  <strong className={`${styles.slipThpValue} ${styles.monoText}`}>
                    {formatRupiahId(emp.takeHomePay)}
                  </strong>
                </div>
              </article>
            );
          })}

          <article
            className={`${styles.registerCard} ${styles.registerCardTotal}`}
          >
            <div className={styles.registerCardHeader}>
              <strong className={styles.cellTitle}>
                Total {summary.employeeCount} karyawan
              </strong>
            </div>
            <dl className={styles.registerCardRows}>
              <div className={styles.registerCardRow}>
                <dt>Upah periode ini</dt>
                <dd className={styles.monoText}>
                  {formatRupiahId(summary.totalPeriodWage)}
                </dd>
              </div>
              <div className={styles.registerCardRow}>
                <dt>Lembur</dt>
                <dd className={styles.monoText}>
                  {formatRupiahId(summary.totalOvertimePay)}
                </dd>
              </div>
              {hasExtraCol ? (
                <div className={styles.registerCardRow}>
                  <dt>{extraLabel}</dt>
                  <dd className={styles.monoText}>
                    {formatRupiahId(
                      summary.totalThr > 0
                        ? summary.totalThr
                        : summary.totalBonus
                    )}
                  </dd>
                </div>
              ) : null}
              <div
                className={`${styles.registerCardRow} ${styles.registerCardRowStrong}`}
              >
                <dt>Total penghasilan</dt>
                <dd className={styles.monoText}>
                  {formatRupiahId(totalCashGross)}
                </dd>
              </div>
              <div className={styles.registerCardRow}>
                <dt>BPJS karyawan</dt>
                <dd className={styles.monoText}>
                  {formatRupiahId(summary.totalEmployeeBpjs)}
                </dd>
              </div>
              <div className={styles.registerCardRow}>
                <dt>PPh 21</dt>
                <dd className={styles.monoText}>
                  {formatRupiahId(summary.totalPph21)}
                </dd>
              </div>
              <div
                className={`${styles.registerCardRow} ${styles.registerCardRowStrong}`}
              >
                <dt>Total potongan</dt>
                <dd className={styles.monoText}>
                  {formatRupiahId(summary.totalDeductions)}
                </dd>
              </div>
            </dl>
            <div className={styles.slipThpRow}>
              <span className={styles.cellTitle}>Total Take Home Pay</span>
              <strong className={`${styles.slipThpValue} ${styles.monoText}`}>
                {formatRupiahId(summary.totalTakeHomePay)}
              </strong>
            </div>
          </article>
        </div>
      </section>

      {/* Notes + right rail */}
      <div className={styles.workspaceGrid}>
        <section
          className={styles.card}
          aria-labelledby="approval-notes-heading"
          data-tour="approval-notes"
        >
          <div className={styles.cardHeader}>
            <h3 id="approval-notes-heading" className={styles.cardTitle}>
              Catatan approver (Bu Ratna)
            </h3>
            <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
          </div>

          {approvalStatus === "draft" ? (
            <Callout tone="info" title="Belum ada catatan">
              Periksa payroll register di atas, lalu klik{" "}
              <strong>Ajukan approval</strong> untuk meminta tinjauan Bu Ratna.
            </Callout>
          ) : (
            <div className={styles.quizStack}>
              {approvalQuizzes.map((quiz) => {
                const selected: PayrollQuizOption | undefined = isDemoPeriod
                  ? quiz.correctOption
                  : caseState.approvalQuizAnswers[quiz.order];
                const isAnswered = selected !== undefined;
                const isCorrect = selected === quiz.correctOption;

                return (
                  <div key={quiz.order} className={styles.approvalNoteCard}>
                    <div className={styles.approvalNoteHeader}>
                      <span
                        className={styles.inboxAvatar}
                        aria-hidden="true"
                      >
                        BR
                      </span>
                      <div className={styles.heroMeta}>
                        <strong className={styles.cellTitle}>
                          Bu Ratna · Payroll Supervisor
                        </strong>
                        <span className={styles.captionText}>
                          Catatan {quiz.order} dari {approvalQuizzes.length} ·{" "}
                          {step.dateLabel} 1{quiz.order}.00
                        </span>
                      </div>
                    </div>

                    <fieldset className={styles.quizItem}>
                      <legend className={styles.quizQuestion}>
                        {quiz.question}
                      </legend>
                      <div className={styles.quizOptions}>
                        {(["A", "B", "C"] as const).map((opt) => {
                          const isChoice = selected === opt;
                          const isKey = opt === quiz.correctOption;
                          const optClass = [
                            styles.quizOption,
                            isAnswered && isKey ? styles.quizOptionCorrect : "",
                            isAnswered && isChoice && !isKey
                              ? styles.quizOptionWrong
                              : "",
                          ]
                            .filter(Boolean)
                            .join(" ");

                          return (
                            <label key={opt} className={optClass}>
                              <input
                                type="radio"
                                name={`approval-q-${period.caseId}-${quiz.order}`}
                                value={opt}
                                checked={isChoice}
                                disabled={isDemoPeriod || !isLive || isAnswered}
                                onChange={() =>
                                  onAnswerApprovalNote(quiz.order, opt)
                                }
                              />
                              <span className={styles.quizOptionText}>
                                <strong>{opt}.</strong> {quiz.options[opt]}
                              </span>
                              {isAnswered && isKey ? (
                                <i
                                  className={`fa-solid fa-circle-check ${styles.iconSuccess}`}
                                  aria-hidden="true"
                                />
                              ) : isAnswered && isChoice && !isKey ? (
                                <i
                                  className={`fa-solid fa-circle-xmark ${styles.iconDanger}`}
                                  aria-hidden="true"
                                />
                              ) : null}
                            </label>
                          );
                        })}
                      </div>

                      {isAnswered ? (
                        <div
                          className={`${styles.quizFeedback} ${
                            isCorrect
                              ? styles.quizFeedbackCorrect
                              : styles.quizFeedbackWrong
                          }`}
                          role="status"
                        >
                          <strong className={styles.cellTitle}>
                            {isCorrect
                              ? "Tanggapan tepat."
                              : `Jawaban yang sesuai: ${quiz.correctOption}.`}
                          </strong>
                          <p className={styles.bodyText}>
                            {quiz.explanationCorrect}
                          </p>
                        </div>
                      ) : null}
                    </fieldset>
                  </div>
                );
              })}
            </div>
          )}

          {approvalStatus === "approved" ? (
            <Callout tone="success" title="Disetujui oleh Bu Ratna">
              Payroll {period.periodLabel} sudah disetujui dan siap dilanjutkan
              ke tahap Publikasi.
            </Callout>
          ) : null}
        </section>

        <aside className={styles.card} aria-label="Alur approval">
          <h3 className={styles.cardTitle}>Alur approval</h3>
          <dl className={styles.metaList}>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Diajukan oleh</dt>
              <dd className={styles.metaValue}>
                {participant.nama}, {COMPANY_INFO.role}
              </dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Approver</dt>
              <dd className={styles.metaValue}>Bu Ratna, Payroll Supervisor</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Tenggat approval</dt>
              <dd className={styles.metaValue}>{approvalDateLabel}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Status</dt>
              <dd className={styles.metaValue}>
                <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
              </dd>
            </div>
          </dl>
          <p className={styles.captionText}>
            Approver memberikan {approvalQuizzes.length} catatan. Semua catatan
            harus ditanggapi sebelum payroll disetujui dan membuka Publikasi.
          </p>
        </aside>
      </div>

      {/* Bottom action bar */}
      <div className={styles.workspaceActionBar}>
        <div className={styles.heroMeta}>
          {isDemoPeriod ? (
            <span className={styles.statusTextOk}>
              Contoh: payroll sudah disetujui (mode baca).
            </span>
          ) : approvalStatus === "approved" ? (
            <span className={styles.statusTextOk}>
              Payroll disetujui. Lanjut ke tahap Publikasi.
            </span>
          ) : approvalStatus === "pending" ? (
            <span className={styles.statusTextWarn}>
              Tanggapi semua {approvalQuizzes.length} catatan Bu Ratna untuk
              memperoleh persetujuan.
            </span>
          ) : (
            <span className={styles.captionText}>
              Periksa register, lalu ajukan approval ke Bu Ratna.
            </span>
          )}
        </div>

        <div className={styles.workspaceActions}>
          {prevStep ? (
            <Link
              href={PAYROLL_ROUTES.workspaceStep(period.caseId, prevStep.slug)}
              className="ioda-btn ioda-btn--secondary ioda-btn--sm"
            >
              <span>Sebelumnya</span>
            </Link>
          ) : null}

          {isDemoPeriod ? (
            nextStep ? (
              <Link
                href={PAYROLL_ROUTES.workspaceStep(
                  period.caseId,
                  nextStep.slug
                )}
                className="ioda-btn ioda-btn--primary ioda-btn--sm"
              >
                <span>Langkah berikutnya</span>
              </Link>
            ) : null
          ) : approvalStatus === "draft" ? (
            <Button
              variant="primary"
              size="sm"
              iconClassName="fa-regular fa-paper-plane"
              onClick={onSubmitApproval}
            >
              Ajukan approval
            </Button>
          ) : approvalStatus === "approved" ? (
            <Button
              variant="primary"
              size="sm"
              iconClassName="fa-solid fa-arrow-right"
              onClick={onProceedToPublish}
            >
              Lanjut ke publikasi
            </Button>
          ) : (
            <Button variant="primary" size="sm" disabled={!allNotesAnswered}>
              Lanjut ke publikasi
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
