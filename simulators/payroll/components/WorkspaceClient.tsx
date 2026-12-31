"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Callout } from "@/shared/ui";
import {
  buildAllCalcStepModels,
  formatAnswerRaw,
  type CalcFieldSpec,
  type CalculationDetail,
} from "../calc-fields";
import {
  appendActivityEvents,
  appendInboxMessages,
  savePayrollCaseState,
  updatePayrollCaseState,
  usePayrollCaseState,
} from "../case-storage";
import { PAYROLL_ROUTES } from "../constants";
import { resolvePostDemoRoute } from "../data/demo-tour";
import {
  computePayrollPeriodResult,
  getPayrollAttachment,
  getPayrollEmployees,
  getPayrollOvertimeLogs,
  getPayrollParams,
  getPayrollPasal17Brackets,
  getPayrollPtkpTable,
  getPayrollTerTable,
  getPayrollWorkspaceContent,
} from "../content";
import { applySupervisorCorrection } from "../engine";
import {
  buildApprovalApprovedMessage,
  buildApprovalSubmittedMessages,
  buildComplaintMessage,
  buildConfirmationMessage,
  buildCorrectionMessage,
  buildDemoInbox,
  buildMemoMessage,
  buildPublishMessages,
} from "../inbox";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  applyRepeatPeriodToMeta,
  getPeriodStatus,
  repeatPeriodWithResult,
  resetSimulationProgressWithResult,
  savePayrollMeta,
  usePayrollMeta,
} from "../storage";
import type {
  PayrollActivityEvent,
  PayrollApprovalStatus,
  PayrollFieldAttemptSnapshot,
  PayrollQuizOption,
  PayrollTicketAttachment,
} from "../types";
import {
  buildCalcStepKey,
  buildDocumentViewerKey,
  getStepAccessStatus,
  getStepIndexBySlug,
  getStepSlugByIndex,
  isPreparationComplete,
} from "../workspace";
import { ApprovalStepView } from "./ApprovalStepView";
import { CalcStepView } from "./CalcStepView";
import { CalculationDetailDrawer } from "./CalculationDetailDrawer";
import { useDemoTour } from "./DemoTourProvider";
import { DocumentViewerModal } from "./DocumentViewerModal";
import { PayrollShell } from "./PayrollShell";
import { PrepStepView } from "./PrepStepView";
import { PublishStepView } from "./PublishStepView";
import {
  AttendanceDrawer,
  EmployeesDrawer,
} from "./ReadOnlyDataDrawers";
import {
  OvertimeTimesheetDrawer,
  PtkpPasal17Drawer,
  TerTableDrawer,
  YtdHistoryDrawer,
} from "./ReferenceDrawers";
import { SlipPreviewModal } from "./SlipPreviewModal";
import { WorkspaceShell } from "./WorkspaceShell";
import styles from "../styles/payroll.module.css";

export interface WorkspaceClientProps {
  caseId: string;
  stepSlug: string;
}

type ReferenceDrawerKey = "ter" | "ptkp" | "ytd" | "timesheet" | null;

function formatEventTime(dateLabel: string | undefined, clock: string): string {
  return dateLabel ? `${dateLabel} ${clock}` : clock;
}

export function WorkspaceClient({ caseId, stepSlug }: WorkspaceClientProps) {
  const router = useRouter();
  const meta = usePayrollMeta();
  const caseState = usePayrollCaseState(caseId);
  const tour = useDemoTour();

  const [inboxOpen, setInboxOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [sopOpen, setSopOpen] = useState(false);
  const [employeesOpen, setEmployeesOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(false);
  const [referenceDrawer, setReferenceDrawer] =
    useState<ReferenceDrawerKey>(null);
  const [viewerDoc, setViewerDoc] = useState<{
    attachment: PayrollTicketAttachment;
    senderName: string;
    senderRole: string;
  } | null>(null);
  const [slipPreviewOpen, setSlipPreviewOpen] = useState(false);
  const [publishDetail, setPublishDetail] = useState<CalculationDetail | null>(
    null
  );

  const content = useMemo(
    () => getPayrollWorkspaceContent(caseId),
    [caseId]
  );
  const params = useMemo(() => getPayrollParams(), []);
  const employees = useMemo(() => getPayrollEmployees(caseId), [caseId]);
  const overtimeLogs = useMemo(() => getPayrollOvertimeLogs(caseId), [caseId]);
  const terTable = useMemo(() => getPayrollTerTable(), []);
  const ptkpTable = useMemo(() => getPayrollPtkpTable(), []);
  const pasal17Brackets = useMemo(() => getPayrollPasal17Brackets(), []);
  const periodResult = useMemo(
    () => (content ? computePayrollPeriodResult(caseId) : null),
    [caseId, content]
  );

  const calcModels = useMemo(() => {
    if (!content || !periodResult) return [];
    return buildAllCalcStepModels(
      content.period,
      content.tickets,
      periodResult,
      employees,
      overtimeLogs,
      params,
      { terTable, ptkpTable, pasal17Brackets }
    );
  }, [
    content,
    periodResult,
    employees,
    overtimeLogs,
    params,
    terTable,
    ptkpTable,
    pasal17Brackets,
  ]);

  const allFieldIdsByEmpAndKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const model of calcModels) {
      for (const spec of model.specs) {
        map.set(`${spec.empId}:${spec.fieldKey}`, spec.fieldId);
      }
    }
    return map;
  }, [calcModels]);

  const demoInbox = useMemo(
    () => (caseId === "demo" && content ? buildDemoInbox(content) : []),
    [caseId, content]
  );

  const stepIndex = getStepIndexBySlug(stepSlug);
  const isDemoPeriod = caseId === "demo";

  useEffect(() => {
    if (meta && !meta.participant) {
      router.replace(PAYROLL_ROUTES.entry);
    }
  }, [meta, router]);

  useEffect(() => {
    if (!meta || !meta.participant || !content) return;
    if (!isDemoPeriod || meta.demoReviewed) return;
    if (stepIndex === -1) return;
    tour.maybeAutoStartFirstTour();
  }, [meta, content, isDemoPeriod, stepIndex, tour]);

  // Tandai `started = true` dan catat `lastCaseId` hanya bila route, periode, dan langkah valid & terbuka.
  useEffect(() => {
    if (!meta || !meta.participant || !content || !caseState) return;
    if (isDemoPeriod) return;
    if (stepIndex === -1) return;

    const status = getPeriodStatus(content.period, meta);
    if (status === "locked") return;

    const access = getStepAccessStatus(stepIndex, caseState, isDemoPeriod);
    if (access === "locked") return;

    if (!caseState.started) {
      savePayrollCaseState({
        ...caseState,
        started: true,
      });
    }
    if (meta.lastCaseId !== caseId) {
      savePayrollMeta({
        ...meta,
        lastCaseId: caseId,
      });
    }
  }, [meta, content, caseState, isDemoPeriod, caseId, stepIndex]);

  // Kirim memo langkah hitung ke Kotak Masuk secara idempoten (tidak untuk Demo / terkunci).
  useEffect(() => {
    if (!meta || !meta.participant || !content || !caseState) return;
    if (isDemoPeriod) return;
    if (stepIndex < 1 || stepIndex > 5) return;

    const status = getPeriodStatus(content.period, meta);
    if (status === "locked") return;

    const access = getStepAccessStatus(stepIndex, caseState, isDemoPeriod);
    if (access === "locked") return;

    const activeStep = content.steps[stepIndex];
    const ticket = activeStep?.ticket;
    if (!ticket) return;

    const memo = buildMemoMessage(caseId, ticket, activeStep.dateLabel);
    if (caseState.inbox.some((m) => m.id === memo.id)) return;

    updatePayrollCaseState(caseId, (prev) => ({
      ...prev,
      inbox: appendInboxMessages(prev.inbox, [memo]),
    }));
  }, [meta, content, caseState, isDemoPeriod, caseId, stepIndex]);

  const handleMarkInboxSenderRead = useCallback(
    (sender: string) => {
      if (isDemoPeriod) return;
      updatePayrollCaseState(caseId, (prev) => {
        if (!prev.inbox.some((m) => m.sender === sender && !m.read)) {
          return prev;
        }
        return {
          ...prev,
          inbox: prev.inbox.map((m) =>
            m.sender === sender && !m.read ? { ...m, read: true } : m
          ),
        };
      });
    },
    [caseId, isDemoPeriod]
  );

  const handleResetProgress = () => {
    const result = resetSimulationProgressWithResult();
    if (!result.ok) {
      return;
    }
    setInboxOpen(false);
    setActivityOpen(false);
    setSopOpen(false);
    setReferenceDrawer(null);
    setViewerDoc(null);
    router.push(PAYROLL_ROUTES.payrollRun);
  };

  if (!meta || !meta.participant || !caseState) {
    return (
      <PayrollShell showWorkspaceNav={false}>
        <section className={styles.card} aria-busy="true" aria-label="Memuat">
          <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
          <div className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
          <div className={styles.skeletonLine} />
        </section>
      </PayrollShell>
    );
  }

  // Guard 1: caseId atau step tidak valid
  if (!content || stepIndex === -1 || !periodResult) {
    return (
      <PayrollShell
        participant={meta.participant}
        activeNav="payroll-run"
        showWorkspaceNav
        onResetProgress={handleResetProgress}
      >
        <Callout tone="warning" title="Halaman workspace tidak ditemukan">
          <p className={styles.bodyText}>
            Alamat periode atau langkah payroll yang kamu buka tidak valid.
            Silakan pilih periode langsung dari daftar Payroll Run.
          </p>
          <div className={styles.formActions}>
            <Link
              href={PAYROLL_ROUTES.payrollRun}
              className="ioda-btn ioda-btn--primary ioda-btn--sm"
            >
              <span>Kembali ke Payroll Run</span>
            </Link>
          </div>
        </Callout>
      </PayrollShell>
    );
  }

  // Guard 2: periode masih terkunci sesuai aturan berurutan PRD revisi 3.1
  const periodStatus = getPeriodStatus(content.period, meta);
  if (periodStatus === "locked") {
    return (
      <PayrollShell
        participant={meta.participant}
        activeNav="payroll-run"
        showWorkspaceNav
        onResetProgress={handleResetProgress}
      >
        <Callout tone="warning" title="Periode masih terkunci">
          <p className={styles.bodyText}>
            {content.period.displayName} ({content.period.periodLabel}) belum
            dapat dibuka. Selesaikan syarat &ldquo;
            {content.period.unlockRequirement}&rdquo; terlebih dahulu.
          </p>
          <div className={styles.formActions}>
            <Link
              href={PAYROLL_ROUTES.payrollRun}
              className="ioda-btn ioda-btn--primary ioda-btn--sm"
            >
              <span>Kembali ke Payroll Run</span>
            </Link>
          </div>
        </Callout>
      </PayrollShell>
    );
  }

  const participant = meta.participant;
  const actorName = participant.nama.trim() || "Payroll Officer";
  const stepAccess = getStepAccessStatus(stepIndex, caseState, isDemoPeriod);
  const currentActiveStep = content.steps[stepIndex];
  const fallbackIndex = Math.min(
    caseState.currentStage,
    content.steps.length - 1
  );
  const fallbackSlug = getStepSlugByIndex(fallbackIndex);
  const fallbackStep = content.steps[fallbackIndex];

  const handleOpenSop = () => {
    setSopOpen(true);
    if (!isDemoPeriod && !caseState.sopRead) {
      updatePayrollCaseState(caseId, (prev) => ({
        ...prev,
        sopRead: true,
      }));
    }
  };

  const handleAnswerSopQuiz = (order: number, option: PayrollQuizOption) => {
    if (isDemoPeriod) return;
    if (caseState.currentStage !== 0) return;
    if (caseState.sopQuizAnswers[order] !== undefined) return;
    updatePayrollCaseState(caseId, (prev) => ({
      ...prev,
      sopQuizAnswers: {
        ...prev.sopQuizAnswers,
        [order]: option,
      },
    }));
  };

  const handleStartFromPrep = () => {
    const nextSlug = getStepSlugByIndex(1);
    if (isDemoPeriod) {
      router.push(PAYROLL_ROUTES.workspaceStep(caseId, nextSlug));
      return;
    }
    if (caseState.currentStage === 0) {
      if (!isPreparationComplete(caseState, content.sopQuizzes.length)) {
        return;
      }
      updatePayrollCaseState(caseId, (prev) => ({
        ...prev,
        currentStage: Math.max(prev.currentStage, 1),
      }));
    }
    router.push(PAYROLL_ROUTES.workspaceStep(caseId, nextSlug));
  };

  const handleFieldChecked = (
    spec: CalcFieldSpec,
    nextSnapshot: PayrollFieldAttemptSnapshot,
    countedAttempt: boolean,
    statusChanged: boolean
  ) => {
    if (isDemoPeriod) return;
    const dateLabel = currentActiveStep?.dateLabel;
    const newEvents: PayrollActivityEvent[] = [];

    if (countedAttempt) {
      newEvents.push({
        id: `check:${caseId}:${spec.fieldId}:${nextSnapshot.attempts}`,
        type: "check_answer",
        timestampLabel: formatEventTime(dateLabel, "10.00"),
        actor: actorName,
        description: `Memeriksa ${spec.label} (${spec.employeeName}): ${nextSnapshot.lastRaw || "-"} (${nextSnapshot.isCorrect ? "sesuai" : "tidak sesuai"}).`,
      });
    }

    if (statusChanged) {
      newEvents.push({
        id: `status:${caseId}:${spec.fieldId}:${nextSnapshot.status}:${nextSnapshot.attempts}`,
        type: "cell_status_change",
        timestampLabel: formatEventTime(dateLabel, "10.01"),
        actor: "Sistem",
        description: `Status ${spec.label} (${spec.employeeName}) menjadi ${nextSnapshot.status}.`,
      });
    }

    updatePayrollCaseState(caseId, (prev) => ({
      ...prev,
      fields: {
        ...prev.fields,
        [spec.fieldId]: nextSnapshot,
      },
      events: appendActivityEvents(prev.events, newEvents),
    }));
  };

  const handleOpenHint = (spec: CalcFieldSpec) => {
    if (isDemoPeriod) return;
    const dateLabel = currentActiveStep?.dateLabel;
    updatePayrollCaseState(caseId, (prev) => {
      const existing = prev.fields[spec.fieldId];
      const alreadyOpened = Boolean(existing?.hintOpened);
      const nextFields = existing
        ? {
            ...prev.fields,
            [spec.fieldId]: {
              ...existing,
              hintOpened: true,
            },
          }
        : prev.fields;

      const evt: PayrollActivityEvent = {
        id: `hint:${caseId}:${spec.fieldId}`,
        type: "open_hint",
        timestampLabel: formatEventTime(dateLabel, "10.15"),
        actor: actorName,
        description: `Membuka rincian perhitungan ${spec.label} (${spec.employeeName}).`,
      };

      return {
        ...prev,
        fields: nextFields,
        hintsOpenedCount: alreadyOpened
          ? prev.hintsOpenedCount
          : prev.hintsOpenedCount + 1,
        events: appendActivityEvents(prev.events, [evt]),
      };
    });
  };

  const handleOpenTips = (ticketCode: string) => {
    if (isDemoPeriod) return;
    const dateLabel = currentActiveStep?.dateLabel;
    updatePayrollCaseState(caseId, (prev) => {
      const already = Boolean(prev.tipsOpenedByTicket[ticketCode]);
      const evt: PayrollActivityEvent = {
        id: `tips:${caseId}:${ticketCode}`,
        type: "open_tips",
        timestampLabel: formatEventTime(dateLabel, "09.00"),
        actor: actorName,
        description: `Membuka langkah kerja dan dasar aturan ${ticketCode}.`,
      };
      return {
        ...prev,
        tipsOpenedByTicket: {
          ...prev.tipsOpenedByTicket,
          [ticketCode]: true,
        },
        tipsOpenedCount: already
          ? prev.tipsOpenedCount
          : prev.tipsOpenedCount + 1,
        events: appendActivityEvents(prev.events, [evt]),
      };
    });
  };

  const handleSaveCalcStep = (
    ticketCode: string,
    ticketTitle: string,
    correctedSpecs: CalcFieldSpec[],
    nextStepIndex: number
  ) => {
    if (isDemoPeriod) return;
    const ticket = content.tickets.find((t) => t.ticketCode === ticketCode);
    const dateLabel = currentActiveStep?.dateLabel;

    updatePayrollCaseState(caseId, (prev) => {
      const nextFields = { ...prev.fields };
      const inboxAdditions = [];
      const eventAdditions: PayrollActivityEvent[] = [];

      if (ticket) {
        if (correctedSpecs.length === 0) {
          inboxAdditions.push(
            buildConfirmationMessage(caseId, ticket, dateLabel)
          );
        } else {
          for (const spec of correctedSpecs) {
            const existing = prev.fields[spec.fieldId] ?? {
              fieldId: spec.fieldId,
              lastRaw: "",
              attempts: 0,
              firstAttemptCorrect: null,
              status: "belum" as const,
              isCorrect: false,
              hintOpened: false,
              supervisorCorrected: false,
            };
            const corrected = applySupervisorCorrection(
              existing,
              formatAnswerRaw(spec)
            );
            nextFields[spec.fieldId] = {
              ...corrected,
              status: "dikoreksi",
            };
          }

          const complaint = buildComplaintMessage(caseId, ticket, dateLabel);
          if (complaint) inboxAdditions.push(complaint);
          inboxAdditions.push(
            buildCorrectionMessage(caseId, ticket, correctedSpecs, dateLabel)
          );

          eventAdditions.push({
            id: `corr:${caseId}:${ticketCode}`,
            type: "supervisor_correction",
            timestampLabel: formatEventTime(dateLabel, "14.05"),
            actor: "Bu Ratna",
            description: `Mengoreksi ${correctedSpecs.length} kolom pada ${ticketCode} (${ticketTitle}); status percobaan pertama tetap tercatat.`,
          });
        }
      }

      eventAdditions.push({
        id: `save:${caseId}:${ticketCode}`,
        type: "save_progress",
        timestampLabel: formatEventTime(dateLabel, "13.30"),
        actor: actorName,
        description: `Menyimpan progres ${ticketCode} (${ticketTitle})${correctedSpecs.length > 0 ? ` dengan ${correctedSpecs.length} koreksi supervisor` : ""}.`,
      });

      const completed = prev.completedTicketCodes.includes(ticketCode)
        ? prev.completedTicketCodes
        : [...prev.completedTicketCodes, ticketCode];

      return {
        ...prev,
        fields: nextFields,
        completedTicketCodes: completed,
        correctedCountsByTicket:
          correctedSpecs.length > 0
            ? {
                ...prev.correctedCountsByTicket,
                [ticketCode]: correctedSpecs.length,
              }
            : prev.correctedCountsByTicket,
        currentStage: Math.max(prev.currentStage, nextStepIndex),
        inbox: appendInboxMessages(prev.inbox, inboxAdditions),
        events: appendActivityEvents(prev.events, eventAdditions),
      };
    });
  };

  const handleSubmitApproval = () => {
    if (isDemoPeriod) return;
    const dateLabel = content.steps[6]?.dateLabel;
    updatePayrollCaseState(caseId, (prev) => {
      if (prev.approvalStatus !== "draft") return prev;
      return {
        ...prev,
        approvalStatus: "pending",
        inbox: appendInboxMessages(
          prev.inbox,
          buildApprovalSubmittedMessages(content)
        ),
        events: appendActivityEvents(prev.events, [
          {
            id: `approval:submit:${caseId}`,
            type: "submit_approval",
            timestampLabel: formatEventTime(dateLabel, "10.30"),
            actor: actorName,
            description: `Mengajukan approval payroll ${content.period.periodLabel} ke Bu Ratna.`,
          },
        ]),
      };
    });
  };

  const handleAnswerApprovalNote = (
    order: number,
    option: PayrollQuizOption
  ) => {
    if (isDemoPeriod) return;
    const dateLabel = content.steps[6]?.dateLabel;
    updatePayrollCaseState(caseId, (prev) => {
      if (prev.approvalStatus !== "pending") return prev;
      if (prev.approvalQuizAnswers[order] !== undefined) return prev;

      const nextAnswers = {
        ...prev.approvalQuizAnswers,
        [order]: option,
      };
      const allDone = content.approvalQuizzes.every(
        (q) => nextAnswers[q.order] !== undefined
      );
      const eventsToAdd: PayrollActivityEvent[] = [
        {
          id: `approval:note:${caseId}:${order}`,
          type: "answer_approval_note",
          timestampLabel: formatEventTime(dateLabel, `1${order}.20`),
          actor: actorName,
          description: `Menanggapi catatan approval ${order} dari Bu Ratna (pilihan ${option}).`,
        },
      ];
      let nextInbox = prev.inbox;
      let nextApprovalStatus: PayrollApprovalStatus = prev.approvalStatus;

      if (allDone) {
        nextApprovalStatus = "approved";
        nextInbox = appendInboxMessages(prev.inbox, [
          buildApprovalApprovedMessage(content),
        ]);
        eventsToAdd.push({
          id: `approval:approved:${caseId}`,
          type: "approve_payroll",
          timestampLabel: formatEventTime(dateLabel, "15.10"),
          actor: "Bu Ratna",
          description: `Menyetujui payroll ${content.period.periodLabel}. Tahap Publikasi siap dibuka.`,
        });
      }

      return {
        ...prev,
        approvalQuizAnswers: nextAnswers,
        approvalStatus: nextApprovalStatus,
        inbox: nextInbox,
        events: appendActivityEvents(prev.events, eventsToAdd),
      };
    });
  };

  const handleProceedToPublish = () => {
    const publishSlug = getStepSlugByIndex(7);
    if (!isDemoPeriod) {
      updatePayrollCaseState(caseId, (prev) => {
        if (prev.approvalStatus !== "approved") return prev;
        return {
          ...prev,
          currentStage: Math.max(prev.currentStage, 7),
        };
      });
    }
    router.push(PAYROLL_ROUTES.workspaceStep(caseId, publishSlug));
  };

  const handlePublishPayroll = () => {
    if (isDemoPeriod) return;
    if (caseState.published || caseState.approvalStatus !== "approved") return;

    updatePayrollCaseState(caseId, (prev) => ({
      ...prev,
      published: true,
      currentStage: 7,
      inbox: appendInboxMessages(prev.inbox, buildPublishMessages(content)),
    }));

    savePayrollMeta(applyPublishToMeta(meta, caseId));
  };

  const handleRepeatPeriod = () => {
    if (isDemoPeriod) return;
    const result = repeatPeriodWithResult(
      caseId,
      applyRepeatPeriodToMeta(meta, caseId)
    );
    if (!result.ok) {
      return;
    }
    setSlipPreviewOpen(false);
    setPublishDetail(null);
    router.push(PAYROLL_ROUTES.workspaceStep(caseId, "persiapan"));
  };

  const handleFinishDemo = () => {
    if (!isDemoPeriod) return;
    const nextMeta = applyFinishDemoToMeta(meta);
    if (nextMeta !== meta) {
      savePayrollMeta(nextMeta);
    }
    router.push(resolvePostDemoRoute());
  };

  const inboxMessages = isDemoPeriod ? demoInbox : caseState.inbox;
  const activeCalcModel =
    stepIndex >= 1 && stepIndex <= 5 ? calcModels[stepIndex - 1] : undefined;
  const activeAttachment =
    activeCalcModel && currentActiveStep?.ticket
      ? getPayrollAttachment(caseId, currentActiveStep.ticket.ticketCode)
      : undefined;

  const effectiveInboxOpen =
    inboxOpen || (isDemoPeriod && tour.isActive && tour.activeDrawer === "inbox");
  const effectiveSopOpen =
    sopOpen || (isDemoPeriod && tour.isActive && tour.activeDrawer === "sop");

  return (
    <WorkspaceShell
      participant={participant}
      content={content}
      caseState={caseState}
      currentStepIndex={stepIndex}
      isDemoPeriod={isDemoPeriod}
      inboxMessages={inboxMessages}
      inboxOpen={effectiveInboxOpen}
      activityOpen={activityOpen}
      sopOpen={effectiveSopOpen}
      onOpenInbox={() => setInboxOpen(true)}
      onCloseInbox={() => setInboxOpen(false)}
      onMarkInboxSenderRead={handleMarkInboxSenderRead}
      onOpenAttachment={(attachment, senderName, senderRole) =>
        setViewerDoc({ attachment, senderName, senderRole })
      }
      onOpenActivity={() => setActivityOpen(true)}
      onCloseActivity={() => setActivityOpen(false)}
      onOpenSop={handleOpenSop}
      onCloseSop={() => setSopOpen(false)}
      onResetProgress={handleResetProgress}
    >
      {stepAccess === "locked" ? (
        <Callout tone="warning" title="Langkah ini belum terbuka">
          <p className={styles.bodyText}>
            Langkah <strong>{currentActiveStep.label}</strong> terbuka setelah{" "}
            <strong>{fallbackStep.label}</strong> selesai.
          </p>
          <div className={styles.formActions}>
            <Link
              href={PAYROLL_ROUTES.workspaceStep(caseId, fallbackSlug)}
              className="ioda-btn ioda-btn--primary ioda-btn--sm"
            >
              <span>Ke langkah {fallbackStep.label}</span>
            </Link>
          </div>
        </Callout>
      ) : stepIndex === 0 ? (
        <PrepStepView
          content={content}
          caseState={caseState}
          isDemoPeriod={isDemoPeriod}
          onOpenEmployees={() => setEmployeesOpen(true)}
          onOpenAttendance={() => setAttendanceOpen(true)}
          onOpenSop={handleOpenSop}
          onAnswerSopQuiz={handleAnswerSopQuiz}
          onStartPayroll={handleStartFromPrep}
        />
      ) : stepIndex >= 1 && stepIndex <= 5 && activeCalcModel ? (
        <CalcStepView
          key={buildCalcStepKey(caseId, activeCalcModel.ticketCode)}
          content={content}
          step={currentActiveStep}
          prevStep={content.steps[stepIndex - 1] ?? null}
          nextStep={content.steps[stepIndex + 1] ?? null}
          model={activeCalcModel}
          summary={periodResult}
          rupiahTolerance={params.rupiahTolerance}
          exactCompareDecimals={params.exactCompareDecimals}
          caseState={caseState}
          allFieldIdsByEmpAndKey={allFieldIdsByEmpAndKey}
          attachment={activeAttachment}
          isDemoPeriod={isDemoPeriod}
          onFieldChecked={handleFieldChecked}
          onOpenHint={handleOpenHint}
          onOpenTips={handleOpenTips}
          onSaveStep={handleSaveCalcStep}
          onOpenAttachment={(attachment, senderName, senderRole) =>
            setViewerDoc({ attachment, senderName, senderRole })
          }
          onOpenReference={(key) => setReferenceDrawer(key)}
          onOpenSop={handleOpenSop}
          onNavigateNext={() => {
            const next = content.steps[stepIndex + 1];
            if (next) {
              router.push(PAYROLL_ROUTES.workspaceStep(caseId, next.slug));
            }
          }}
        />
      ) : stepIndex === 6 ? (
        <ApprovalStepView
          participant={participant}
          content={content}
          step={currentActiveStep}
          prevStep={content.steps[5] ?? null}
          nextStep={content.steps[7] ?? null}
          summary={periodResult}
          caseState={caseState}
          isDemoPeriod={isDemoPeriod}
          onSubmitApproval={handleSubmitApproval}
          onAnswerApprovalNote={handleAnswerApprovalNote}
          onProceedToPublish={handleProceedToPublish}
        />
      ) : (
        <PublishStepView
          participant={participant}
          content={content}
          step={currentActiveStep}
          prevStep={stepIndex > 0 ? content.steps[stepIndex - 1] : null}
          calcModels={calcModels}
          summary={periodResult}
          caseState={caseState}
          isDemoPeriod={isDemoPeriod}
          onPublish={handlePublishPayroll}
          onRepeatPeriod={handleRepeatPeriod}
          onFinishDemo={handleFinishDemo}
          onOpenSlipPreview={() => setSlipPreviewOpen(true)}
          onOpenFieldDetail={(spec) => setPublishDetail(spec.detail)}
        />
      )}

      <EmployeesDrawer
        open={employeesOpen}
        caseId={caseId}
        onClose={() => setEmployeesOpen(false)}
      />

      <AttendanceDrawer
        open={attendanceOpen}
        caseId={caseId}
        onClose={() => setAttendanceOpen(false)}
      />

      <TerTableDrawer
        open={referenceDrawer === "ter"}
        onClose={() => setReferenceDrawer(null)}
      />

      <PtkpPasal17Drawer
        open={referenceDrawer === "ptkp"}
        onClose={() => setReferenceDrawer(null)}
      />

      <YtdHistoryDrawer
        open={referenceDrawer === "ytd"}
        caseId={caseId}
        summary={periodResult}
        onClose={() => setReferenceDrawer(null)}
      />

      <OvertimeTimesheetDrawer
        open={referenceDrawer === "timesheet"}
        caseId={caseId}
        onClose={() => setReferenceDrawer(null)}
      />

      <DocumentViewerModal
        key={buildDocumentViewerKey(viewerDoc?.attachment ?? null)}
        attachment={viewerDoc?.attachment ?? null}
        senderName={viewerDoc?.senderName}
        senderRole={viewerDoc?.senderRole}
        onClose={() => setViewerDoc(null)}
      />

      <SlipPreviewModal
        open={slipPreviewOpen}
        caseId={caseId}
        onClose={() => setSlipPreviewOpen(false)}
      />

      <CalculationDetailDrawer
        detail={publishDetail}
        isFieldCorrect={false}
        onClose={() => setPublishDetail(null)}
      />
    </WorkspaceShell>
  );
}
