"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Badge, Button, Callout } from "@/shared/ui";
import {
  formatAnswerRaw,
  type CalcFieldSpec,
  type CalcStepModel,
  type CalculationDetail,
} from "../calc-fields";
import { PAYROLL_ROUTES } from "../constants";
import type { PayrollWorkspaceContent } from "../content";
import {
  parseAnswerInput,
  recordFieldAttempt,
  shouldShowCalculationDetails,
  type CheckAnswerOptions,
  type PeriodPayrollSummary,
  type TerCategory,
} from "../engine";
import type {
  PayrollCaseState,
  PayrollFieldAttemptSnapshot,
  PayrollFieldStatus,
  PayrollTicketAttachment,
  PayrollWorkspaceStep,
} from "../types";
import { CalculationDetailDrawer } from "./CalculationDetailDrawer";
import { SlipPreviewCard } from "./SlipPreviewCard";
import { useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export interface CalcStepViewProps {
  content: PayrollWorkspaceContent;
  step: PayrollWorkspaceStep;
  prevStep: PayrollWorkspaceStep | null;
  nextStep: PayrollWorkspaceStep | null;
  model: CalcStepModel;
  summary: PeriodPayrollSummary;
  rupiahTolerance: number;
  exactCompareDecimals?: number;
  caseState: PayrollCaseState;
  allFieldIdsByEmpAndKey: Map<string, string>;
  attachment: PayrollTicketAttachment | undefined;
  isDemoPeriod: boolean;
  onFieldChecked: (
    spec: CalcFieldSpec,
    nextSnapshot: PayrollFieldAttemptSnapshot,
    countedAttempt: boolean,
    statusChanged: boolean,
    message?: string
  ) => void;
  onOpenHint: (spec: CalcFieldSpec) => void;
  onOpenTips: (ticketCode: string) => void;
  onSaveStep: (
    ticketCode: string,
    ticketTitle: string,
    correctedSpecs: CalcFieldSpec[],
    nextStepIndex: number
  ) => void;
  onOpenAttachment: (
    attachment: PayrollTicketAttachment,
    senderName: string,
    senderRole: string
  ) => void;
  onOpenReference: (key: "ter" | "ptkp" | "ytd" | "timesheet") => void;
  onOpenSop: () => void;
  onNavigateNext: () => void;
}

const REFERENCE_META: Record<
  "ter" | "ptkp" | "ytd" | "timesheet",
  { label: string; icon: string }
> = {
  ter: { label: "Tabel TER", icon: "fa-solid fa-table-list" },
  ptkp: { label: "PTKP & Pasal 17", icon: "fa-solid fa-scale-balanced" },
  ytd: { label: "Riwayat penghasilan", icon: "fa-solid fa-clock-rotate-left" },
  timesheet: { label: "Timesheet lembur", icon: "fa-regular fa-clock" },
};

const STATUS_META: Record<
  PayrollFieldStatus,
  { label: string; icon: string; className: string }
> = {
  belum: {
    label: "Belum diisi",
    icon: "fa-regular fa-circle",
    className: styles.calcCellBelum,
  },
  sesuai: {
    label: "Sesuai",
    icon: "fa-solid fa-circle-check",
    className: styles.calcCellSesuai,
  },
  tidak_sesuai: {
    label: "Tidak sesuai",
    icon: "fa-solid fa-circle-xmark",
    className: styles.calcCellSalah,
  },
  dikoreksi: {
    label: "Dikoreksi supervisor",
    icon: "fa-solid fa-user-pen",
    className: styles.calcCellKoreksi,
  },
};

export interface CalcStepSaveReadiness {
  canSave: boolean;
  totalFields: number;
  emptyCount: number;
  invalidCount: number;
  emptyFieldIds: string[];
  invalidFieldIds: string[];
  pendingCorrectionCount: number;
}

/**
 * Menentukan kesiapan tombol "Simpan langkah" menggunakan parser resmi (`parseAnswerInput`).
 * - Seluruh kolom wajib yang belum terkunci harus terisi nilai dengan format valid.
 * - Jawaban berformat valid tetapi nilainya salah tetap boleh disimpan untuk alur koreksi supervisor.
 * - Kolom kosong atau berformat tidak dikenali menahan penyimpanan dan tidak pernah dicatat salah.
 */
export function evaluateCalcStepSaveReadiness(
  specs: ReadonlyArray<CalcFieldSpec>,
  fieldStates: Record<string, PayrollFieldAttemptSnapshot>,
  drafts: Record<string, string>,
  isDemoPeriod: boolean
): CalcStepSaveReadiness {
  if (isDemoPeriod) {
    return {
      canSave: true,
      totalFields: specs.length,
      emptyCount: 0,
      invalidCount: 0,
      emptyFieldIds: [],
      invalidFieldIds: [],
      pendingCorrectionCount: 0,
    };
  }

  const emptyFieldIds: string[] = [];
  const invalidFieldIds: string[] = [];
  let pendingCorrectionCount = 0;

  for (const spec of specs) {
    const state = fieldStates[spec.fieldId];
    if (state?.isCorrect || state?.supervisorCorrected) {
      continue;
    }

    pendingCorrectionCount += 1;

    const raw =
      drafts[spec.fieldId] !== undefined
        ? drafts[spec.fieldId]
        : (state?.lastRaw ?? "");
    const parsed = parseAnswerInput(spec.kind, raw);

    if (!parsed.ok) {
      if (parsed.code === "EMPTY") {
        emptyFieldIds.push(spec.fieldId);
      } else {
        invalidFieldIds.push(spec.fieldId);
      }
    }
  }

  return {
    canSave: emptyFieldIds.length === 0 && invalidFieldIds.length === 0,
    totalFields: specs.length,
    emptyCount: emptyFieldIds.length,
    invalidCount: invalidFieldIds.length,
    emptyFieldIds,
    invalidFieldIds,
    pendingCorrectionCount,
  };
}

export function buildFieldCheckOptions(
  rupiahTolerance: number,
  exactCompareDecimals?: number
): CheckAnswerOptions {
  if (exactCompareDecimals === undefined) {
    return { rupiahTolerance };
  }
  return { rupiahTolerance, exactCompareDecimals };
}

export function shouldClearInlineErrorOnChange(
  kind: CalcFieldSpec["kind"],
  rawValue: string
): boolean {
  const parsed = parseAnswerInput(kind, rawValue);
  return parsed.ok || parsed.code === "EMPTY";
}

export function CalcStepView({
  content,
  step,
  prevStep,
  nextStep,
  model,
  summary,
  rupiahTolerance,
  exactCompareDecimals,
  caseState,
  allFieldIdsByEmpAndKey,
  attachment,
  isDemoPeriod,
  onFieldChecked,
  onOpenHint,
  onOpenTips,
  onSaveStep,
  onOpenAttachment,
  onOpenReference,
  onOpenSop,
  onNavigateNext,
}: CalcStepViewProps) {
  const ticket = step.ticket;
  const isCompleted =
    !isDemoPeriod &&
    (caseState.published ||
      caseState.currentStage > step.index ||
      caseState.completedTicketCodes.includes(model.ticketCode));
  const isEditable = !isDemoPeriod && !isCompleted;

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [activeDetail, setActiveDetail] = useState<CalculationDetail | null>(
    null
  );
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmSpecs, setConfirmSpecs] = useState<CalcFieldSpec[]>([]);
  const [tipsOpen, setTipsOpen] = useState(
    Boolean(caseState.tipsOpenedByTicket[model.ticketCode])
  );
  const confirmPanelRef = useRef<HTMLDivElement>(null);
  const confirmCancelRef = useRef<HTMLButtonElement>(null);

  useDialogFocus({
    open: confirmOpen,
    containerRef: confirmPanelRef,
    initialFocusRef: confirmCancelRef,
    onClose: () => setConfirmOpen(false),
  });

  const fieldStats = useMemo(() => {
    let sesuai = 0;
    let salah = 0;
    let koreksi = 0;
    let belum = 0;
    for (const spec of model.specs) {
      const status: PayrollFieldStatus = isDemoPeriod
        ? "sesuai"
        : (caseState.fields[spec.fieldId]?.status ?? "belum");
      if (status === "sesuai") sesuai += 1;
      else if (status === "tidak_sesuai") salah += 1;
      else if (status === "dikoreksi") koreksi += 1;
      else belum += 1;
    }
    return { total: model.specs.length, sesuai, salah, koreksi, belum };
  }, [model.specs, caseState.fields, isDemoPeriod]);

  const getFieldState = (spec: CalcFieldSpec): PayrollFieldAttemptSnapshot => {
    if (isDemoPeriod) {
      return {
        fieldId: spec.fieldId,
        lastRaw: formatAnswerRaw(spec),
        attempts: 1,
        firstAttemptCorrect: true,
        status: "sesuai",
        isCorrect: true,
        hintOpened: false,
        supervisorCorrected: false,
      };
    }
    return (
      caseState.fields[spec.fieldId] ?? {
        fieldId: spec.fieldId,
        lastRaw: "",
        attempts: 0,
        firstAttemptCorrect: null,
        status: "belum",
        isCorrect: false,
        hintOpened: false,
        supervisorCorrected: false,
      }
    );
  };

  const evaluateField = (
    spec: CalcFieldSpec,
    rawValue: string
  ): PayrollFieldAttemptSnapshot => {
    const prev = getFieldState(spec);
    if (!isEditable || prev.isCorrect || prev.supervisorCorrected) {
      return prev;
    }

    const trimmed = rawValue.trim();
    if (!trimmed) {
      setInlineErrors((cur) => {
        if (!cur[spec.fieldId]) return cur;
        const copy = { ...cur };
        delete copy[spec.fieldId];
        return copy;
      });
      return prev;
    }

    const result = recordFieldAttempt(
      spec,
      prev,
      trimmed,
      buildFieldCheckOptions(rupiahTolerance, exactCompareDecimals)
    );

    if (result.check.status === "invalid") {
      setInlineErrors((cur) => ({
        ...cur,
        [spec.fieldId]:
          result.check.message ?? "Format jawaban tidak valid.",
      }));
    } else {
      setInlineErrors((cur) => {
        if (!cur[spec.fieldId]) return cur;
        const copy = { ...cur };
        delete copy[spec.fieldId];
        return copy;
      });
    }

    const nextStatus: PayrollFieldStatus = result.state.supervisorCorrected
      ? "dikoreksi"
      : result.state.isCorrect
        ? "sesuai"
        : result.state.attempts > 0
          ? "tidak_sesuai"
          : "belum";

    const statusChanged = prev.status !== nextStatus;
    const nextSnapshot: PayrollFieldAttemptSnapshot = {
      ...result.state,
      status: nextStatus,
    };

    if (result.countedAttempt || statusChanged) {
      onFieldChecked(
        spec,
        nextSnapshot,
        result.countedAttempt,
        statusChanged,
        result.check.message
      );
    }

    return nextSnapshot;
  };

  const handleOpenDetail = (spec: CalcFieldSpec) => {
    if (!isDemoPeriod) {
      onOpenHint(spec);
    }
    setActiveDetail(spec.detail);
  };

  const handleToggleTips = (open: boolean) => {
    setTipsOpen(open);
    if (open && !isDemoPeriod) {
      onOpenTips(model.ticketCode);
    }
  };

  const pendingCorrectionSpecs = useMemo(() => {
    if (isDemoPeriod) return [];
    return model.specs.filter((spec) => {
      const st = caseState.fields[spec.fieldId];
      return !st || !st.isCorrect;
    });
  }, [model.specs, caseState.fields, isDemoPeriod]);

  const saveReadiness = useMemo(
    () =>
      evaluateCalcStepSaveReadiness(
        model.specs,
        caseState.fields,
        drafts,
        isDemoPeriod
      ),
    [model.specs, caseState.fields, drafts, isDemoPeriod]
  );

  const handleClickSave = () => {
    if (!isEditable) return;

    const readiness = evaluateCalcStepSaveReadiness(
      model.specs,
      caseState.fields,
      drafts,
      isDemoPeriod
    );
    if (!readiness.canSave) return;

    // Evaluasi ulang draf valid yang belum sempat diproses event blur sebelum memeriksa kelengkapan.
    const latestPending: CalcFieldSpec[] = [];
    for (const spec of model.specs) {
      const prev = getFieldState(spec);
      if (prev.isCorrect || prev.supervisorCorrected) continue;

      const draftRaw = drafts[spec.fieldId];
      const latestState =
        draftRaw !== undefined &&
        draftRaw.trim() !== "" &&
        draftRaw.trim() !== prev.lastRaw
          ? evaluateField(spec, draftRaw)
          : prev;

      if (!latestState.isCorrect && !latestState.supervisorCorrected) {
        latestPending.push(spec);
      }
    }

    if (latestPending.length === 0) {
      onSaveStep(model.ticketCode, model.title, [], step.index + 1);
      onNavigateNext();
      return;
    }

    setConfirmSpecs(latestPending);
    setConfirmOpen(true);
  };

  const handleConfirmSaveWithCorrection = () => {
    const toCorrect =
      confirmSpecs.length > 0 ? confirmSpecs : pendingCorrectionSpecs;
    setConfirmOpen(false);
    setConfirmSpecs([]);
    onSaveStep(model.ticketCode, model.title, toCorrect, step.index + 1);
    onNavigateNext();
  };

  const activeDetailField = activeDetail
    ? model.specs.find((s) => s.fieldId === activeDetail.fieldId)
    : undefined;
  const activeDetailCorrect = activeDetailField
    ? getFieldState(activeDetailField).isCorrect
    : false;

  if (!ticket) return null;

  const hasRefActions = Boolean(attachment || model.referenceKeys.length > 0);
  const firstInputFieldId = model.rows[0]?.fields[0]?.fieldId ?? null;

  return (
    <div className={styles.workspaceGrid}>
      <div className={styles.columnStack}>
        {/* Memo card */}
        <section
          className={styles.card}
          aria-labelledby="calc-memo-heading"
          data-tour="calc-memo"
        >
          <div className={styles.cardHeader}>
            <div className={styles.heroMeta}>
              <div className={styles.periodTitleRow}>
                <Badge tone="brand">{ticket.ticketCode}</Badge>
                <span className={styles.captionText}>
                  {ticket.cycleDateLabel}
                </span>
                {isCompleted ? <Badge tone="success">Tersimpan</Badge> : null}
              </div>
              <h2 id="calc-memo-heading" className={styles.sectionHeading}>
                {ticket.title}
              </h2>
              <p className={styles.captionText}>
                Dari <strong>{ticket.sender}</strong> ({ticket.senderRole})
              </p>
            </div>
          </div>

          <p className={styles.bodyText}>{ticket.openingMessage}</p>
          <p
            className={styles.captionText}
            data-tour={hasRefActions ? undefined : "calc-refs"}
          >
            {ticket.instruction}
          </p>

          <div
            className={styles.chipActionRow}
            data-tour={hasRefActions ? "calc-refs" : undefined}
          >
            {attachment ? (
              <button
                type="button"
                className={styles.attachmentBtn}
                onClick={() =>
                  onOpenAttachment(
                    attachment,
                    ticket.sender,
                    ticket.senderRole
                  )
                }
              >
                <i
                  className={
                    attachment.kind === "pdf"
                      ? "fa-regular fa-file-pdf"
                      : "fa-regular fa-file-excel"
                  }
                  aria-hidden="true"
                />
                <span className={styles.wrapText}>{attachment.filename}</span>
                <Badge tone={attachment.kind === "pdf" ? "danger" : "success"}>
                  {attachment.kind.toUpperCase()}
                </Badge>
              </button>
            ) : null}

            {model.referenceKeys.map((key) => {
              const meta = REFERENCE_META[key];
              return (
                <Button
                  key={key}
                  variant="secondary"
                  size="sm"
                  iconClassName={meta.icon}
                  onClick={() => onOpenReference(key)}
                >
                  {meta.label}
                </Button>
              );
            })}
          </div>
        </section>

        {/* Interactive calculation grid */}
        <section
          className={styles.card}
          aria-labelledby="calc-grid-heading"
          data-tour="calc-grid"
        >
          <div className={styles.cardHeader}>
            <div className={styles.heroMeta}>
              <h3 id="calc-grid-heading" className={styles.cardTitle}>
                Kertas kerja {ticket.cycleStage}
              </h3>
              <p className={styles.captionText}>
                Tekan Enter atau pindah kolom untuk memeriksa jawaban. Rupiah
                toleransi ±Rp{rupiahTolerance}; bilangan persis, persen, dan
                kategori TER harus sama persis.
              </p>
            </div>
            <Badge
              tone={
                fieldStats.sesuai + fieldStats.koreksi === fieldStats.total
                  ? "success"
                  : "brand"
              }
            >
              {fieldStats.sesuai + fieldStats.koreksi}/{fieldStats.total} terisi
              benar
            </Badge>
          </div>

          <p className={styles.tableScrollHint}>
            <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
            <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
          </p>

          <div className={styles.tableWrap}>
            <table className={styles.calcTable}>
              <thead>
                <tr>
                  <th>Karyawan</th>
                  {model.readonlyHeaders.map((header, idx) => {
                    const sampleCell = model.rows[0]?.readonlyCells[idx];
                    const isNumericHeader = Boolean(
                      sampleCell?.mono && sampleCell.key !== "ptkp"
                    );
                    return (
                      <th
                        key={`ro-${header}`}
                        className={isNumericHeader ? styles.alignRight : undefined}
                      >
                        {header}
                      </th>
                    );
                  })}
                  {model.fieldHeaders.map((header) => (
                    <th key={`in-${header}`}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {model.rows.map((row) => {
                  const fieldByLabel = new Map(
                    row.fields.map((f) => [f.label, f])
                  );
                  return (
                    <tr key={row.empId}>
                      <td>
                        <div className={styles.cellPrimary}>
                          <strong className={styles.cellTitle}>
                            {row.name}
                          </strong>
                          <span
                            className={`${styles.captionText} ${styles.monoText} ${styles.calcEmpMeta}`}
                          >
                            <span className={styles.nowrapCell}>
                              {row.employeeNo}
                            </span>{" "}
                            · <span>{row.department}</span>
                          </span>
                          {row.infoNote ? (
                            <span className={styles.captionText}>
                              {row.infoNote}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {row.readonlyCells.map((cell) => {
                        const isNumericCell = cell.mono && cell.key !== "ptkp";
                        return (
                          <td
                            key={cell.key}
                            className={`${styles.calcReadonlyCell} ${
                              cell.mono ? styles.monoText : ""
                            } ${isNumericCell ? styles.alignRight : ""}`}
                          >
                            {cell.value}
                          </td>
                        );
                      })}

                      {model.fieldHeaders.map((header) => {
                        const spec = fieldByLabel.get(header);
                        if (!spec) {
                          return (
                            <td
                              key={`empty-${row.empId}-${header}`}
                              className={styles.calcEmptyCell}
                            >
                              <span className={styles.captionText}>—</span>
                            </td>
                          );
                        }

                        const fState = getFieldState(spec);
                        const statusMeta = STATUS_META[fState.status];
                        const locked =
                          !isEditable ||
                          fState.isCorrect ||
                          fState.supervisorCorrected;
                        const inputValue =
                          drafts[spec.fieldId] !== undefined && !locked
                            ? drafts[spec.fieldId]
                            : fState.supervisorCorrected || isDemoPeriod
                              ? formatAnswerRaw(spec)
                              : fState.lastRaw;
                        const canShowDetail =
                          isDemoPeriod || shouldShowCalculationDetails(fState);
                        const errMsg = inlineErrors[spec.fieldId];
                        const hasError = Boolean(
                          errMsg &&
                            !fState.isCorrect &&
                            !fState.supervisorCorrected
                        );
                        const errorId = `${spec.fieldId}-error`;
                        const isInvalid =
                          hasError || fState.status === "tidak_sesuai";

                        return (
                          <td
                            key={spec.fieldId}
                            data-tour={
                              spec.fieldId === firstInputFieldId
                                ? "calc-first-input"
                                : undefined
                            }
                            className={`${styles.calcInputCell} ${statusMeta.className}`}
                          >
                            <div className={styles.calcCellInner}>
                              {spec.kind === "ter_category" ? (
                                <select
                                  aria-label={`${spec.label} untuk ${row.name}`}
                                  aria-invalid={isInvalid || undefined}
                                  aria-describedby={
                                    hasError ? errorId : undefined
                                  }
                                  className={styles.calcSelect}
                                  value={inputValue}
                                  disabled={locked}
                                  onChange={(e) => {
                                    const val = e.target.value as
                                      | ""
                                      | TerCategory;
                                    setDrafts((cur) => ({
                                      ...cur,
                                      [spec.fieldId]: val,
                                    }));
                                    if (val) evaluateField(spec, val);
                                  }}
                                >
                                  <option value="">Pilih</option>
                                  <option value="A">A</option>
                                  <option value="B">B</option>
                                  <option value="C">C</option>
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  inputMode={
                                    spec.kind === "rupiah"
                                      ? "text"
                                      : "decimal"
                                  }
                                  aria-label={`${spec.label} untuk ${row.name}`}
                                  aria-invalid={isInvalid || undefined}
                                  aria-describedby={
                                    hasError ? errorId : undefined
                                  }
                                  className={styles.calcInput}
                                  placeholder={spec.placeholder}
                                  value={inputValue}
                                  readOnly={locked}
                                  disabled={locked && isDemoPeriod}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setDrafts((cur) => ({
                                      ...cur,
                                      [spec.fieldId]: val,
                                    }));
                                    if (
                                      inlineErrors[spec.fieldId] &&
                                      shouldClearInlineErrorOnChange(
                                        spec.kind,
                                        val
                                      )
                                    ) {
                                      setInlineErrors((cur) => {
                                        if (!cur[spec.fieldId]) return cur;
                                        const copy = { ...cur };
                                        delete copy[spec.fieldId];
                                        return copy;
                                      });
                                    }
                                  }}
                                  onBlur={(e) => {
                                    if (!locked) {
                                      evaluateField(spec, e.target.value);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && !locked) {
                                      e.preventDefault();
                                      evaluateField(
                                        spec,
                                        e.currentTarget.value
                                      );
                                    }
                                  }}
                                />
                              )}

                              <div className={styles.calcStatusLine}>
                                <i
                                  className={statusMeta.icon}
                                  aria-hidden="true"
                                />
                                <span>
                                  {statusMeta.label}
                                  {fState.status === "tidak_sesuai" &&
                                  fState.attempts > 0
                                    ? ` (${fState.attempts}×)`
                                    : ""}
                                </span>
                              </div>

                              {hasError ? (
                                <span
                                  id={errorId}
                                  role="alert"
                                  className={styles.calcErrorText}
                                >
                                  {errMsg}
                                </span>
                              ) : null}

                              {canShowDetail ? (
                                <button
                                  type="button"
                                  className={styles.calcDetailLink}
                                  aria-label={`Lihat rincian perhitungan ${spec.label} untuk ${row.name}`}
                                  onClick={() => handleOpenDetail(spec)}
                                >
                                  {fState.isCorrect && !fState.supervisorCorrected
                                    ? "Rincian"
                                    : "Lihat rincian"}
                                </button>
                              ) : null}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div
            className={styles.calcLegend}
            aria-label="Keterangan status kolom"
          >
            {(
              ["belum", "sesuai", "tidak_sesuai", "dikoreksi"] as const
            ).map((statusKey) => (
              <span
                key={statusKey}
                className={`${styles.calcLegendItem} ${STATUS_META[statusKey].className}`}
              >
                <i
                  className={STATUS_META[statusKey].icon}
                  aria-hidden="true"
                />
                <span>{STATUS_META[statusKey].label}</span>
              </span>
            ))}
          </div>
        </section>

        {/* Collapsible tips & regulation */}
        <details
          className={styles.card}
          data-tour="calc-tips"
          open={tipsOpen}
          onToggle={(e) => handleToggleTips(e.currentTarget.open)}
        >
          <summary className={styles.tipsSummary}>
            <span>
              <i
                className="fa-regular fa-lightbulb"
                aria-hidden="true"
              />{" "}
              Langkah kerja dan dasar aturan
            </span>
            <span className={styles.captionText}>
              {tipsOpen ? "Sembunyikan" : "Tampilkan"}
            </span>
          </summary>

          <div className={styles.tipsBody}>
            {ticket.hintPeer ? (
              <div className={styles.tipsItem}>
                <span className={styles.captionText}>Catatan rekan kerja</span>
                <p className={styles.bodyText}>{ticket.hintPeer}</p>
              </div>
            ) : null}
            {ticket.hintSupervisor ? (
              <div className={styles.tipsItem}>
                <span className={styles.captionText}>Catatan supervisor</span>
                <p className={styles.bodyText}>{ticket.hintSupervisor}</p>
              </div>
            ) : null}
            <div className={styles.tipsItem}>
              <span className={styles.captionText}>Dasar aturan</span>
              <p className={styles.bodyText}>{ticket.hintRegulation}</p>
            </div>
            <div>
              <Button
                variant="secondary"
                size="sm"
                iconClassName="fa-regular fa-file-lines"
                onClick={onOpenSop}
              >
                Buka Kebijakan dan SOP
              </Button>
            </div>
          </div>
        </details>
      </div>

      {/* Right rail: live payslip preview */}
      <SlipPreviewCard
        periodLabel={content.period.periodLabel}
        employees={summary.employees}
        fieldStates={caseState.fields}
        fieldIdByEmpAndKey={allFieldIdsByEmpAndKey}
        isDemoPeriod={isDemoPeriod}
      />

      {/* Sticky-style bottom action bar */}
      <div className={styles.workspaceActionBar} data-tour="calc-action-bar">
        <div className={styles.heroMeta}>
          {isDemoPeriod ? (
            <span className={styles.statusTextOk}>
              Contoh: semua kolom sudah benar (mode baca).
            </span>
          ) : isCompleted ? (
            <span className={styles.statusTextOk}>
              Langkah ini sudah disimpan.
              {(caseState.correctedCountsByTicket[model.ticketCode] ?? 0) > 0
                ? ` (${caseState.correctedCountsByTicket[model.ticketCode]} kolom dikoreksi Bu Ratna.)`
                : ""}
            </span>
          ) : saveReadiness.emptyCount > 0 && saveReadiness.invalidCount > 0 ? (
            <span className={styles.statusTextWarn}>
              Lengkapi {saveReadiness.emptyCount} kolom kosong dan perbaiki{" "}
              {saveReadiness.invalidCount} format tidak dikenali sebelum
              menyimpan.
            </span>
          ) : saveReadiness.emptyCount > 0 ? (
            <span className={styles.statusTextWarn}>
              {saveReadiness.emptyCount} kolom masih kosong. Isi seluruh kolom
              sebelum menyimpan.
            </span>
          ) : saveReadiness.invalidCount > 0 ? (
            <span className={styles.statusTextWarn}>
              {saveReadiness.invalidCount} kolom memiliki format tidak dikenali.
              Perbaiki sebelum menyimpan.
            </span>
          ) : pendingCorrectionSpecs.length === 0 ? (
            <span className={styles.statusTextOk}>
              Semua kolom pada langkah ini sudah sesuai.
            </span>
          ) : (
            <span className={styles.statusTextWarn}>
              {pendingCorrectionSpecs.length} kolom belum sesuai. Kamu bisa
              memperbaiki atau menyimpan untuk koreksi supervisor.
            </span>
          )}
        </div>

        <div className={styles.workspaceActions}>
          {prevStep ? (
            <Link
              href={PAYROLL_ROUTES.workspaceStep(
                content.period.caseId,
                prevStep.slug
              )}
              className="ioda-btn ioda-btn--secondary ioda-btn--sm"
            >
              <span>Sebelumnya</span>
            </Link>
          ) : null}

          {isDemoPeriod || isCompleted ? (
            nextStep ? (
              <Link
                href={PAYROLL_ROUTES.workspaceStep(
                  content.period.caseId,
                  nextStep.slug
                )}
                className="ioda-btn ioda-btn--primary ioda-btn--sm"
              >
                <span>Langkah berikutnya</span>
              </Link>
            ) : null
          ) : (
            <Button
              variant="primary"
              size="sm"
              iconClassName="fa-solid fa-floppy-disk"
              disabled={!saveReadiness.canSave}
              onClick={handleClickSave}
            >
              Simpan langkah
            </Button>
          )}
        </div>
      </div>

      <CalculationDetailDrawer
        detail={activeDetail}
        isFieldCorrect={activeDetailCorrect}
        onClose={() => setActiveDetail(null)}
      />

      {confirmOpen ? (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmOpen(false);
          }}
        >
          <div
            ref={confirmPanelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="calc-confirm-title"
            className={styles.modalPanel}
          >
            <h2 id="calc-confirm-title" className={styles.sectionHeading}>
              Simpan dengan kolom tidak sesuai?
            </h2>
            <p className={styles.bodyText}>
              Masih ada{" "}
              <strong>
                {(confirmSpecs.length > 0
                  ? confirmSpecs
                  : pendingCorrectionSpecs
                ).length}{" "}
                kolom
              </strong>{" "}
              yang belum sesuai. Jika tetap disimpan, Bu Ratna akan mengoreksi
              kolom tersebut agar perhitungan berikutnya tetap akurat. Nilai
              percobaan pertamamu tetap tercatat sebagai belum sesuai.
            </p>
            <Callout tone="warning" title="Dampak koreksi supervisor">
              Keluhan pihak terdampak (jika tersedia) dan daftar koreksi akan
              dikirim ke Kotak masuk.
            </Callout>
            <div className={styles.modalActions}>
              <button
                ref={confirmCancelRef}
                type="button"
                className="ioda-btn ioda-btn--secondary"
                onClick={() => setConfirmOpen(false)}
              >
                <span>Periksa lagi</span>
              </button>
              <Button
                variant="primary"
                onClick={handleConfirmSaveWithCorrection}
              >
                Tetap simpan
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
