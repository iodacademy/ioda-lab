"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, Button, Callout } from "@/shared/ui";
import { DEMO_LABELS, PAYROLL_ROUTES } from "../constants";
import type { PayrollWorkspaceContent } from "../content";
import { formatLongDateId } from "../format";
import type {
  Participant,
  PayrollCaseState,
  PayrollInboxMessage,
  PayrollStepSlug,
  PayrollTicketAttachment,
} from "../types";
import {
  buildActivityLog,
  createDemoActivityState,
  getStepAccessStatus,
} from "../workspace";
import { ActivityDrawer } from "./ActivityDrawer";
import { useDemoTour } from "./DemoTourProvider";
import { InboxDrawer } from "./InboxDrawer";
import { PayrollShell } from "./PayrollShell";
import { PayrollStepper, type PayrollStepperItem } from "./PayrollStepper";
import { SideDrawer } from "./SideDrawer";
import { SopContent } from "./SopContent";
import styles from "../styles/payroll.module.css";

export interface WorkspaceShellProps {
  participant: Participant;
  content: PayrollWorkspaceContent;
  caseState: PayrollCaseState;
  currentStepIndex: number;
  isDemoPeriod: boolean;
  inboxMessages: ReadonlyArray<PayrollInboxMessage>;
  inboxOpen: boolean;
  activityOpen: boolean;
  sopOpen: boolean;
  onOpenInbox: () => void;
  onCloseInbox: () => void;
  onMarkInboxSenderRead: (sender: string) => void;
  onOpenAttachment?: (
    attachment: PayrollTicketAttachment,
    senderName: string,
    senderRole: string
  ) => void;
  onOpenActivity: () => void;
  onCloseActivity: () => void;
  onOpenSop: () => void;
  onCloseSop: () => void;
  onResetProgress: () => void;
  children: ReactNode;
}

function getRunStatusBadge(
  caseState: PayrollCaseState,
  isDemoPeriod: boolean
): { label: string; tone: "brand" | "success" | "warning" | "info" } {
  if (isDemoPeriod) {
    return { label: DEMO_LABELS.modeBadge, tone: "info" };
  }
  if (caseState.published) {
    return { label: "Dipublikasikan", tone: "success" };
  }
  if (caseState.approvalStatus === "approved") {
    return { label: "Disetujui", tone: "success" };
  }
  if (caseState.approvalStatus === "pending") {
    return { label: "Menunggu approval", tone: "warning" };
  }
  return { label: "Draft", tone: "brand" };
}

export function WorkspaceShell({
  participant,
  content,
  caseState,
  currentStepIndex,
  isDemoPeriod,
  inboxMessages,
  inboxOpen,
  activityOpen,
  sopOpen,
  onOpenInbox,
  onCloseInbox,
  onMarkInboxSenderRead,
  onOpenAttachment,
  onOpenActivity,
  onCloseActivity,
  onOpenSop,
  onCloseSop,
  onResetProgress,
  children,
}: WorkspaceShellProps) {
  const { period, documentNumber, steps, sopCards, tickets } = content;
  const tour = useDemoTour();
  const statusBadge = getRunStatusBadge(caseState, isDemoPeriod);
  const inboxUnreadCount = inboxMessages.filter((m) => !m.read).length;

  const stepperItems: PayrollStepperItem[] = steps.map((step) => {
    const accessStatus = getStepAccessStatus(
      step.index,
      caseState,
      isDemoPeriod
    );

    return {
      id: `${period.caseId}:${step.slug}`,
      number: step.index + 1,
      label: step.shortLabel,
      dateLabel: step.dateLabel,
      href: PAYROLL_ROUTES.workspaceStep(period.caseId, step.slug),
      status: accessStatus,
      isViewing: step.index === currentStepIndex,
    };
  });

  const activeStep = steps[currentStepIndex];
  const activityCaseState = isDemoPeriod
    ? createDemoActivityState(period.caseId, tickets)
    : caseState;
  const activityItems = buildActivityLog(
    period,
    participant.nama,
    activityCaseState,
    steps
  );

  const lastDay = period.periodEnd.slice(8, 10);
  const workPeriodText = `1 sampai ${Number(lastDay)} ${period.periodLabel}`;

  return (
    <PayrollShell
      participant={participant}
      activeNav="payroll-run"
      showWorkspaceNav
      wide
      activeCaseId={period.caseId}
      caseTitle={`${period.displayName}: ${period.title} (${documentNumber})`}
      inboxUnreadCount={inboxUnreadCount}
      onOpenInbox={onOpenInbox}
      onOpenActivity={onOpenActivity}
      onOpenSop={onOpenSop}
      onResetProgress={onResetProgress}
    >
      <section
        className={styles.card}
        aria-labelledby="payroll-workspace-heading"
        data-tour="workspace-header"
      >
        <div className={styles.breadcrumbRow}>
          <Link href={PAYROLL_ROUTES.payrollRun} className={styles.textLinkBtn}>
            <i className="fa-solid fa-arrow-left" aria-hidden="true" />
            <span>Payroll Run</span>
          </Link>
          <span className={styles.captionText} aria-hidden="true">
            /
          </span>
          <span className={`${styles.captionText} ${styles.monoText}`}>
            {documentNumber}
          </span>
        </div>

        <div className={styles.cardHeader}>
          <div className={styles.heroMeta}>
            <div className={styles.periodTitleRow}>
              <h2
                id="payroll-workspace-heading"
                className={styles.sectionHeading}
              >
                Payroll {period.periodLabel}
              </h2>
              <Badge tone={statusBadge.tone}>{statusBadge.label}</Badge>
              {!period.isGraded ? (
                <Badge tone="warning">Tidak dinilai</Badge>
              ) : null}
            </div>
            <p className={`${styles.mutedText} ${styles.wrapText}`}>
              No. dokumen:{" "}
              <span className={styles.monoText}>{documentNumber}</span> · Jenis:{" "}
              {period.processType} · Periode kerja: {workPeriodText} · Tanggal
              bayar: {formatLongDateId(period.payDate)} · Karyawan:{" "}
              {period.employeeCount}
            </p>
          </div>

          <div className={styles.workspaceActions}>
            <Button
              variant="secondary"
              size="sm"
              iconClassName="fa-solid fa-clock-rotate-left"
              onClick={onOpenActivity}
            >
              Aktivitas
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconClassName="fa-regular fa-file-lines"
              onClick={onOpenSop}
            >
              Kebijakan dan SOP
            </Button>
          </div>
        </div>

        {isDemoPeriod ? (
          <Callout tone="info" title="Contoh terpandu, mode baca.">
            <div className={styles.tourBannerRow}>
              <span>
                Seluruh isian contoh pada periode Demo bersifat pratinjau tanpa
                penilaian dan tidak disimpan ke progres lokal. Gunakan tur untuk
                melihat fungsi tiap bagian.
              </span>
              <Button
                variant="secondary"
                size="sm"
                iconClassName="fa-solid fa-play"
                onClick={() => tour.startTour(tour.isFirstRun ? undefined : 0)}
              >
                {tour.isFirstRun ? "Lanjutkan tur" : "Ulangi tur"}
              </Button>
            </div>
          </Callout>
        ) : null}

        <div className={styles.stepperWrap} data-tour="workspace-stepper">
          <PayrollStepper
            steps={stepperItems}
            ariaLabel={`Langkah payroll ${period.periodLabel}`}
          />
          {activeStep ? (
            <p className={styles.captionText}>
              Sedang membuka langkah {activeStep.index + 1} dari {steps.length}:{" "}
              <strong>{activeStep.label}</strong> · Jadwal siklus:{" "}
              <span className={styles.monoText}>{activeStep.dateLabel}</span>
            </p>
          ) : null}
        </div>
      </section>

      {children}

      <InboxDrawer
        open={inboxOpen}
        caseId={period.caseId}
        messages={inboxMessages}
        periodLabel={period.periodLabel}
        onMarkSenderRead={onMarkInboxSenderRead}
        onOpenAttachment={onOpenAttachment}
        onClose={onCloseInbox}
      />

      <ActivityDrawer
        open={activityOpen}
        documentNumber={documentNumber}
        periodLabel={period.periodLabel}
        items={activityItems}
        onClose={onCloseActivity}
      />

      <SideDrawer
        open={sopOpen}
        title="Kebijakan dan SOP"
        subtitle={`Rumus per komponen dan dasar aturan periode ${period.periodLabel}.`}
        onClose={onCloseSop}
      >
        <div data-tour="sop-drawer-content">
          <SopContent
            periodLabel={period.periodLabel}
            sopCards={sopCards}
            tickets={tickets}
          />
        </div>
      </SideDrawer>
    </PayrollShell>
  );
}

export function getStepLinkLabel(slug: PayrollStepSlug): string {
  switch (slug) {
    case "persiapan":
      return "Kembali ke Persiapan";
    case "approval":
      return "Ke Review dan approval";
    case "publikasi":
      return "Ke Publikasi";
    default:
      return "Lanjut ke langkah berikutnya";
  }
}
