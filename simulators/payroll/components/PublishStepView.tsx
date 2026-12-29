"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Badge, Button, Callout } from "@/shared/ui";
import type { CalcFieldSpec, CalcStepModel } from "../calc-fields";
import { PAYROLL_ROUTES } from "../constants";
import type { PayrollWorkspaceContent } from "../content";
import { PAYROLL_PERIODS } from "../data/cases";
import {
  scorePeriod,
  type PeriodPayrollSummary,
} from "../engine";
import { BANK_ACCOUNT_FORMAT_BLOCKER } from "../export-helpers";
import { formatLongDateId, formatRupiahId } from "../format";
import type {
  Participant,
  PayrollCaseState,
  PayrollWorkspaceStep,
} from "../types";
import { useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export interface PublishStepViewProps {
  participant: Participant;
  content: PayrollWorkspaceContent;
  step: PayrollWorkspaceStep;
  prevStep: PayrollWorkspaceStep | null;
  calcModels: ReadonlyArray<CalcStepModel>;
  summary: PeriodPayrollSummary;
  caseState: PayrollCaseState;
  isDemoPeriod: boolean;
  onPublish: () => void;
  onRepeatPeriod: () => void;
  onFinishDemo: () => void;
  onOpenSlipPreview: () => void;
  onOpenFieldDetail: (spec: CalcFieldSpec) => void;
}

/**
 * Langkah 8: Publikasi (PRD revisi 3.1 L286–L301, QA-15, QA-22 s.d. QA-24; Prototype v6 app.js:256–282).
 * - Unduhan PDF/XLSX menunggu persetujuan dependency `jspdf` / `exceljs` dari Ilma.
 * - Unduhan CSV & kolom bank/rekening Disbursement menunggu konfirmasi format resmi dari Kak Rizal.
 * - Kirim hasil ke Student Center menunggu penyelarasan kontrak `shared/student-center/bridge.ts`.
 */
export function PublishStepView({
  participant,
  content,
  prevStep,
  calcModels,
  summary,
  caseState,
  isDemoPeriod,
  onPublish,
  onRepeatPeriod,
  onFinishDemo,
  onOpenSlipPreview,
  onOpenFieldDetail,
}: PublishStepViewProps) {
  const { period, documentNumber, sopQuizzes, approvalQuizzes } = content;
  const isPublishedView = isDemoPeriod || caseState.published;
  const [repeatConfirmOpen, setRepeatConfirmOpen] = useState(false);
  const repeatPanelRef = useRef<HTMLDivElement>(null);
  const repeatCancelRef = useRef<HTMLButtonElement>(null);

  useDialogFocus({
    open: repeatConfirmOpen,
    containerRef: repeatPanelRef,
    initialFocusRef: repeatCancelRef,
    onClose: () => setRepeatConfirmOpen(false),
  });

  const allSpecs = useMemo(
    () => calcModels.flatMap((m) => m.specs),
    [calcModels]
  );

  const scoreSummary = useMemo(() => {
    const scoreInputs = calcModels.flatMap((model) =>
      model.specs.map((spec) => ({
        fieldId: spec.fieldId,
        caseId: spec.caseId,
        empId: spec.empId,
        ticketCode: spec.ticketCode,
        stepTitle: model.title,
        label: spec.label,
        employeeName: spec.employeeName,
        state: isDemoPeriod ? undefined : caseState.fields[spec.fieldId],
      }))
    );

    const sopCorrect = isDemoPeriod
      ? sopQuizzes.length
      : sopQuizzes.filter(
          (q) => caseState.sopQuizAnswers[q.order] === q.correctOption
        ).length;
    const approvalCorrect = isDemoPeriod
      ? approvalQuizzes.length
      : approvalQuizzes.filter(
          (q) => caseState.approvalQuizAnswers[q.order] === q.correctOption
        ).length;

    return scorePeriod(period.caseId, scoreInputs, {
      isGraded: !isDemoPeriod,
      auxiliary: {
        sopCorrect,
        sopTotal: sopQuizzes.length,
        approvalCorrect,
        approvalTotal: approvalQuizzes.length,
        tipsOpened: isDemoPeriod ? 0 : caseState.tipsOpenedCount,
      },
    });
  }, [calcModels, caseState, isDemoPeriod, period.caseId, sopQuizzes, approvalQuizzes]);

  const wrongSpecs = useMemo(() => {
    if (isDemoPeriod) return [];
    return allSpecs.filter(
      (spec) => caseState.fields[spec.fieldId]?.firstAttemptCorrect === false
    );
  }, [allSpecs, caseState.fields, isDemoPeriod]);

  const nextPeriod = useMemo(
    () => PAYROLL_PERIODS.find((p) => p.orderNo === period.orderNo + 1) ?? null,
    [period.orderNo]
  );

  const payDateText = formatLongDateId(period.payDate);
  const firstCorrectDisplay = isDemoPeriod
    ? scoreSummary.totalFields
    : scoreSummary.firstAttemptCorrectCount;

  return (
    <div className={styles.columnStack}>
      {!isPublishedView ? (
        <>
          <div
            className={`${styles.summaryStrip} ${styles.summaryStripCurrency}`}
            role="region"
            aria-label="Ringkasan sebelum publikasi"
          >
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Karyawan</span>
              <strong className={styles.summaryValue}>
                {summary.employeeCount} orang
              </strong>
            </div>
            <div className={`${styles.summaryItem} ${styles.summaryItemHighlight}`}>
              <span className={styles.summaryLabel}>Total transfer</span>
              <strong className={`${styles.summaryValue} ${styles.monoText}`}>
                {formatRupiahId(summary.totalTakeHomePay)}
              </strong>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Tanggal pembayaran</span>
              <strong className={styles.summaryValue}>{payDateText}</strong>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.summaryLabel}>Status</span>
              <Badge tone="success">Disetujui</Badge>
            </div>
          </div>

          <section
            className={styles.card}
            aria-labelledby="publish-lock-heading"
          >
            <h2 id="publish-lock-heading" className={styles.sectionHeading}>
              Kunci payroll dan terbitkan slip gaji
            </h2>

            <ul className={styles.checklist}>
              <li className={styles.checklistRow}>
                <span
                  className={`${styles.checkIcon} ${styles.checkIconDone}`}
                  aria-hidden="true"
                >
                  <i className="fa-solid fa-lock" />
                </span>
                <div className={styles.checklistText}>
                  <strong className={styles.cellTitle}>
                    Angka periode {period.periodLabel} dikunci
                  </strong>
                  <span className={styles.captionText}>
                    Setelah dikunci, register tidak bisa diubah. Koreksi
                    berikutnya dilakukan lewat periode selanjutnya.
                  </span>
                </div>
              </li>
              <li className={styles.checklistRow}>
                <span
                  className={`${styles.checkIcon} ${styles.checkIconDone}`}
                  aria-hidden="true"
                >
                  <i className="fa-regular fa-file-lines" />
                </span>
                <div className={styles.checklistText}>
                  <strong className={styles.cellTitle}>
                    Slip gaji terbit untuk {summary.employeeCount} karyawan
                  </strong>
                  <span className={styles.captionText}>
                    Slip gaji per karyawan dapat ditinjau melalui pratinjau slip
                    gaji setelah payroll dikunci.
                  </span>
                </div>
              </li>
              <li className={styles.checklistRow}>
                <span
                  className={`${styles.checkIcon} ${styles.checkIconDone}`}
                  aria-hidden="true"
                >
                  <i className="fa-solid fa-paper-plane" />
                </span>
                <div className={styles.checklistText}>
                  <strong className={styles.cellTitle}>
                    Notifikasi transfer dikirim ke Finance
                  </strong>
                  <span className={styles.captionText}>
                    Dijadwalkan untuk {payDateText}. Periode berikutnya akan
                    langsung terbuka.
                  </span>
                </div>
              </li>
            </ul>
          </section>
        </>
      ) : (
        <>
          <Callout tone="success" title={`Payroll ${period.periodLabel} sudah dikunci dan dipublikasikan.`}>
            Slip gaji sudah bisa dilihat karyawan.
            {isDemoPeriod
              ? " (Ini adalah contoh terpandu mode baca.)"
              : nextPeriod
                ? ` ${nextPeriod.displayName} (${nextPeriod.periodLabel}) kini sudah terbuka di Payroll Run.`
                : ""}
          </Callout>

          <div className={styles.workspaceGrid}>
            <div className={styles.columnStack}>
              <section
                className={styles.card}
                aria-labelledby="publish-output-heading"
                data-tour="publish-output"
              >
                <div className={styles.cardHeader}>
                  <h2 id="publish-output-heading" className={styles.cardTitle}>
                    Dokumen keluaran
                  </h2>
                  <span className={`${styles.captionText} ${styles.monoText}`}>
                    {documentNumber}
                  </span>
                </div>

                <div className={styles.outputList}>
                  <div className={styles.outputRow}>
                    <span className={`${styles.docTypeBadge} ${styles.docTypePdf}`}>
                      PDF
                    </span>
                    <div className={styles.outputMeta}>
                      <strong className={styles.cellTitle}>
                        Slip gaji {period.periodLabel}
                      </strong>
                      <span className={styles.captionText}>
                        {summary.employeeCount} halaman, satu per karyawan ·
                        Unduh PDF menunggu persetujuan dependency jspdf (Ilma)
                      </span>
                    </div>
                    <div className={styles.outputActions}>
                      <Button
                        variant="secondary"
                        size="sm"
                        iconClassName="fa-regular fa-eye"
                        onClick={onOpenSlipPreview}
                      >
                        Lihat
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        iconClassName="fa-solid fa-download"
                        disabled
                        title="Menunggu persetujuan dependency jspdf dari Ilma."
                      >
                        Unduh
                      </Button>
                    </div>
                  </div>

                  <div className={styles.outputRow}>
                    <span className={`${styles.docTypeBadge} ${styles.docTypeXlsx}`}>
                      XLSX
                    </span>
                    <div className={styles.outputMeta}>
                      <strong className={styles.cellTitle}>
                        Payroll register
                      </strong>
                      <span className={styles.captionText}>
                        Register, iuran BPJS, transfer bank, parameter
                        {period.taxMethod === "Pasal 17"
                          ? ", PPh 21 setahun"
                          : ""}{" "}
                        · Menunggu persetujuan dependency exceljs (Ilma)
                      </span>
                    </div>
                    <div className={styles.outputActions}>
                      <Button
                        variant="secondary"
                        size="sm"
                        iconClassName="fa-solid fa-download"
                        disabled
                        title="Menunggu persetujuan dependency exceljs dari Ilma."
                      >
                        Unduh
                      </Button>
                    </div>
                  </div>

                  <div className={styles.outputRow}>
                    <span className={`${styles.docTypeBadge} ${styles.docTypeCsv}`}>
                      CSV
                    </span>
                    <div className={styles.outputMeta}>
                      <strong className={styles.cellTitle}>
                        File transfer bank
                      </strong>
                      <span className={styles.captionText}>
                        Format bulk transfer (titik koma) · Menunggu konfirmasi
                        format bank dan nomor rekening (PIC Rizal)
                      </span>
                    </div>
                    <div className={styles.outputActions}>
                      <Button
                        variant="secondary"
                        size="sm"
                        iconClassName="fa-solid fa-download"
                        disabled
                        title={BANK_ACCOUNT_FORMAT_BLOCKER}
                      >
                        Unduh
                      </Button>
                    </div>
                  </div>
                </div>
              </section>

              <section
                className={styles.card}
                aria-labelledby="publish-disbursement-heading"
              >
                <div className={styles.cardHeader}>
                  <h2
                    id="publish-disbursement-heading"
                    className={styles.cardTitle}
                  >
                    Disbursement
                  </h2>
                  <Badge tone="brand">Dijadwalkan {payDateText}</Badge>
                </div>

                <p className={styles.captionText}>
                  {BANK_ACCOUNT_FORMAT_BLOCKER}
                </p>

                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">No</th>
                        <th scope="col">Karyawan</th>
                        <th scope="col">Bank</th>
                        <th scope="col">No. rekening</th>
                        <th scope="col" className={styles.alignRight}>
                          Nominal
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.employees.map((emp, idx) => (
                        <tr key={emp.empId}>
                          <td className={styles.monoText}>{idx + 1}</td>
                          <td>
                            <strong className={styles.cellTitle}>
                              {emp.name}
                            </strong>
                          </td>
                          <td className={styles.mutedText}>—</td>
                          <td className={`${styles.mutedText} ${styles.monoText}`}>
                            —
                          </td>
                          <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                            {formatRupiahId(emp.takeHomePay)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className={styles.registerTotalRow}>
                        <td />
                        <td colSpan={3}>Total transfer</td>
                        <td className={`${styles.alignRight} ${styles.monoText} ${styles.nowrapCell}`}>
                          {formatRupiahId(summary.totalTakeHomePay)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </div>

            <aside
              className={styles.card}
              aria-labelledby="publish-summary-heading"
              data-tour="publish-summary"
            >
              <div className={styles.heroMeta}>
                <h2 id="publish-summary-heading" className={styles.cardTitle}>
                  Ringkasan latihan
                </h2>
                <p className={styles.captionText}>
                  {participant.nama} · {participant.program} ·{" "}
                  {participant.kelas}
                </p>
              </div>

              <div className={styles.scoreSummaryBox}>
                <span className={styles.scoreSummaryBig}>
                  {scoreSummary.score}%
                </span>
                <div className={styles.heroMeta}>
                  <strong className={styles.cellTitle}>
                    Akurasi input pertama
                  </strong>
                  <p className={styles.captionText}>
                    {firstCorrectDisplay} dari {scoreSummary.totalFields} kolom
                    benar pada percobaan pertama.
                  </p>
                </div>
              </div>

              <dl className={styles.metaList}>
                <div className={styles.metaRow}>
                  <dt className={styles.metaTerm}>Kolom dikoreksi supervisor</dt>
                  <dd className={`${styles.metaValue} ${styles.monoText}`}>
                    {scoreSummary.supervisorCorrectedCount}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaTerm}>Rincian perhitungan dibuka</dt>
                  <dd className={`${styles.metaValue} ${styles.monoText}`}>
                    {isDemoPeriod ? 0 : caseState.hintsOpenedCount}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaTerm}>Langkah kerja dibuka</dt>
                  <dd className={`${styles.metaValue} ${styles.monoText}`}>
                    {scoreSummary.auxiliary.tipsOpened ?? 0}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaTerm}>Verifikasi SOP sesuai</dt>
                  <dd className={`${styles.metaValue} ${styles.monoText}`}>
                    {scoreSummary.auxiliary.sopCorrect ?? 0} dari{" "}
                    {scoreSummary.auxiliary.sopTotal ?? 0}
                  </dd>
                </div>
                <div className={styles.metaRow}>
                  <dt className={styles.metaTerm}>Tanggapan approval tepat</dt>
                  <dd className={`${styles.metaValue} ${styles.monoText}`}>
                    {scoreSummary.auxiliary.approvalCorrect ?? 0} dari{" "}
                    {scoreSummary.auxiliary.approvalTotal ?? 0}
                  </dd>
                </div>
              </dl>

              {wrongSpecs.length > 0 ? (
                <div className={styles.columnStack}>
                  <h3 className={styles.cellTitle}>
                    Kolom keliru pada percobaan pertama
                  </h3>
                  <ul className={styles.mistakeList}>
                    {wrongSpecs.map((spec) => (
                      <li key={spec.fieldId} className={styles.mistakeRow}>
                        <div className={styles.heroMeta}>
                          <span className={styles.bodyText}>{spec.label}</span>
                          <span className={styles.captionText}>
                            {spec.employeeName} · {spec.ticketCode}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={styles.calcDetailLink}
                          onClick={() => onOpenFieldDetail(spec)}
                        >
                          Rincian
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className={styles.submitResultBox}>
                {isDemoPeriod ? (
                  <p className={styles.captionText}>
                    Pada periode latihan, hasil dikirim ke Student Center
                    setelah kamu memilih Kirim hasil.
                  </p>
                ) : (
                  <>
                    <strong className={styles.cellTitle}>
                      Kirim hasil ke Student Center?
                    </strong>
                    <p className={styles.captionText}>
                      Pengiriman hasil masih menunggu penyelarasan kontrak
                      Student Center (event dan data peserta). Kamu tetap dapat
                      mengulangi periode ini tanpa memengaruhi periode
                      berikutnya yang sudah terbuka.
                    </p>
                    <div className={styles.workspaceActions}>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled
                        title="Menunggu penyelarasan kontrak Student Center bersama Ilma dan tim Product."
                      >
                        Ya, kirim hasil (segera)
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setRepeatConfirmOpen(true)}
                      >
                        Tidak, ulangi periode
                      </Button>
                    </div>
                  </>
                )}
              </div>
            </aside>
          </div>
        </>
      )}

      <div className={styles.workspaceActionBar}>
        <div className={styles.heroMeta}>
          {isDemoPeriod ? (
            <span className={styles.statusTextOk}>
              Contoh terpandu selesai (mode baca).
            </span>
          ) : !isPublishedView ? (
            <span className={styles.captionText}>
              Pastikan register sudah benar sebelum dikunci.
            </span>
          ) : (
            <span className={styles.statusTextOk}>
              Payroll {period.periodLabel} selesai.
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
            <Button
              variant="primary"
              size="sm"
              onClick={onFinishDemo}
            >
              {nextPeriod
                ? `Buka Payroll ${nextPeriod.periodLabel}`
                : "Kembali ke Payroll Run"}
            </Button>
          ) : !isPublishedView ? (
            <Button
              variant="primary"
              size="sm"
              iconClassName="fa-solid fa-lock"
              onClick={onPublish}
            >
              Kunci dan publikasikan
            </Button>
          ) : nextPeriod ? (
            <Link
              href={PAYROLL_ROUTES.workspaceStep(
                nextPeriod.caseId,
                "persiapan"
              )}
              className="ioda-btn ioda-btn--primary ioda-btn--sm"
            >
              <span>Buka {nextPeriod.periodLabel}</span>
            </Link>
          ) : (
            <Link
              href={PAYROLL_ROUTES.payrollRun}
              className="ioda-btn ioda-btn--secondary ioda-btn--sm"
            >
              <span>Kembali ke Payroll Run</span>
            </Link>
          )}
        </div>
      </div>

      {repeatConfirmOpen ? (
        <div
          className={styles.modalBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setRepeatConfirmOpen(false);
            }
          }}
        >
          <div
            ref={repeatPanelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="repeat-period-title"
            className={styles.modalPanel}
          >
            <h2 id="repeat-period-title" className={styles.sectionHeading}>
              Ulangi periode {period.periodLabel}?
            </h2>
            <p className={styles.bodyText}>
              Semua isian, kotak masuk, dan status periode ini akan dihapus.
              Tidak ada hasil yang dikirim. Periode berikutnya tetap terbuka
              jika sudah terbuka.
            </p>
            <div className={styles.modalActions}>
              <button
                ref={repeatCancelRef}
                type="button"
                className="ioda-btn ioda-btn--secondary"
                onClick={() => setRepeatConfirmOpen(false)}
              >
                <span>Batal</span>
              </button>
              <Button
                variant="danger"
                onClick={() => {
                  setRepeatConfirmOpen(false);
                  onRepeatPeriod();
                }}
              >
                Ulangi dari awal
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
