"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Badge, Button, Callout, type BadgeTone } from "@/shared/ui";
import { usePayrollCaseState, updatePayrollCaseState } from "../case-storage";
import { COMPANY_INFO, DEMO_LABELS, PAYROLL_ROUTES } from "../constants";
import {
  getPayrollEmployees,
  getPayrollWorkspaceContent,
} from "../content";
import { calculateMonthlyWage } from "../engine/wage";
import { formatLongDateId, formatRupiahId } from "../format";
import { buildDemoInbox } from "../inbox";
import {
  getFirstName,
  getPeriodsWithStatus,
  getProgressSummary,
  resetSimulationProgressWithResult,
  usePayrollMeta,
} from "../storage";
import type {
  PayrollPeriodStatus,
  PayrollPeriodWithStatus,
  PayrollTicketAttachment,
} from "../types";
import {
  buildDocumentNumber,
  buildDocumentViewerKey,
  buildPeriodCalendarEntries,
  getStepAccessStatus,
} from "../workspace";
import { DocumentViewerModal } from "./DocumentViewerModal";
import { InboxDrawer } from "./InboxDrawer";
import { PayrollShell } from "./PayrollShell";
import styles from "../styles/payroll.module.css";

const STATUS_BADGE_MAP: Record<
  PayrollPeriodStatus,
  { tone: BadgeTone; icon: string }
> = {
  done: { tone: "success", icon: "fa-solid fa-circle-check" },
  open: { tone: "brand", icon: "fa-solid fa-circle-play" },
  locked: { tone: "neutral", icon: "fa-solid fa-lock" },
};

/**
 * Catatan kebijakan bersumber langsung dari tab Parameter & Aturan workbook
 * Data Acuan Payroll v6.1 serta prototipe v6 (tanpa angka asumsi / tanpa kalkulator).
 */
const POLICY_NOTES = [
  {
    title: "PPh 21 bulanan memakai tarif efektif (TER)",
    description:
      "PP 58/2023. Masa pajak terakhir dihitung ulang dengan tarif Pasal 17.",
  },
  {
    title: "Pembagi upah sejam lembur 173",
    description:
      "PP 35/2021 Pasal 31. Upah sejam tidak dibulatkan sebelum dikali jam ekuivalen.",
  },
  {
    title: "Batas upah iuran BPJS",
    description:
      "BPJS Kesehatan dan Jaminan Pensiun memakai batas atas upah. JHT tanpa batas atas.",
  },
] as const;

function getTimeBasedGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export function resolveActivePeriodHref(
  nextPeriod: PayrollPeriodWithStatus | null,
  activeStepSlug: string | null
): string {
  if (!nextPeriod || nextPeriod.status === "locked") {
    return PAYROLL_ROUTES.payrollRun;
  }
  if (nextPeriod.kind === "demo") {
    return PAYROLL_ROUTES.workspaceStep("demo", "persiapan");
  }
  return activeStepSlug
    ? PAYROLL_ROUTES.workspaceStep(nextPeriod.caseId, activeStepSlug)
    : PAYROLL_ROUTES.payrollRun;
}

export function DashboardView() {
  const router = useRouter();
  const meta = usePayrollMeta();
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [viewerDoc, setViewerDoc] = useState<{
    attachment: PayrollTicketAttachment;
    senderName: string;
    senderRole: string;
  } | null>(null);

  useEffect(() => {
    if (meta && !meta.participant) {
      router.replace(PAYROLL_ROUTES.entry);
    }
  }, [meta, router]);

  const handleResetProgress = () => {
    const result = resetSimulationProgressWithResult();
    if (result.ok) {
      setResetMessage(
        "Progres simulasi berhasil direset. Identitas peserta kamu tetap tersimpan."
      );
    } else {
      setResetMessage(null);
    }
  };

  const periods = useMemo(
    () => (meta?.participant ? getPeriodsWithStatus(meta) : []),
    [meta]
  );
  const summary = useMemo(
    () => (meta?.participant ? getProgressSummary(meta) : null),
    [meta]
  );
  const nextPeriod = summary?.nextActionPeriod ?? null;
  const calendarPeriod = nextPeriod ?? periods[0] ?? null;
  const activeCaseId = calendarPeriod?.caseId ?? "demo";
  const activeCaseState = usePayrollCaseState(activeCaseId);
  const workspaceContent = useMemo(
    () => (calendarPeriod ? getPayrollWorkspaceContent(calendarPeriod.caseId) : null),
    [calendarPeriod]
  );
  const totalMonthlyWage = useMemo(() => {
    if (!calendarPeriod) return 0;
    return getPayrollEmployees(calendarPeriod.caseId).reduce(
      (sum, emp) => sum + calculateMonthlyWage(emp),
      0
    );
  }, [calendarPeriod]);

  const inboxMessages = useMemo(() => {
    if (!calendarPeriod) return [];
    if (calendarPeriod.kind === "demo") {
      return workspaceContent ? buildDemoInbox(workspaceContent) : [];
    }
    return activeCaseState?.inbox ?? [];
  }, [calendarPeriod, workspaceContent, activeCaseState]);

  const unreadMessages = useMemo(
    () => inboxMessages.filter((msg) => !msg.read),
    [inboxMessages]
  );

  const handleMarkInboxRead = (sender: string) => {
    if (!calendarPeriod || calendarPeriod.kind === "demo") return;
    updatePayrollCaseState(calendarPeriod.caseId, (prev) => {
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
  };

  if (!meta || !meta.participant || !summary) {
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

  const firstName = getFirstName(meta.participant.nama);
  const greeting = getTimeBasedGreeting();
  const calendarEntries = calendarPeriod
    ? buildPeriodCalendarEntries(calendarPeriod)
    : [];
  const isDemoActive = calendarPeriod?.kind === "demo";
  const isCaseStarted = Boolean(
    nextPeriod && !isDemoActive && activeCaseState?.started
  );
  const isCasePublished = Boolean(
    calendarPeriod && !isDemoActive && activeCaseState?.published
  );
  const steps = workspaceContent?.steps ?? [];
  const activeStepIndex =
    steps.length === 0
      ? 0
      : isDemoActive
        ? 0
        : Math.min(activeCaseState?.currentStage ?? 0, steps.length - 1);
  const activeStep = steps[activeStepIndex] ?? null;
  const docNo = calendarPeriod ? buildDocumentNumber(calendarPeriod) : null;
  const activeTargetHref = resolveActivePeriodHref(
    nextPeriod,
    activeStep?.slug ?? null
  );
  const heroCtaHref = activeTargetHref;
  const heroCtaLabel = isCaseStarted
    ? "Lanjutkan hitung payroll"
    : "Mulai hitung payroll";
  const taskUnreadPreview = isDemoActive ? [] : unreadMessages.slice(0, 4);
  const totalTaskItems = (nextPeriod ? 1 : 0) + taskUnreadPreview.length;
  const activeStatusBadge = calendarPeriod
    ? STATUS_BADGE_MAP[calendarPeriod.status]
    : STATUS_BADGE_MAP.open;
  const activeStatusLabel = calendarPeriod
    ? calendarPeriod.kind === "demo"
      ? calendarPeriod.status === "done"
        ? DEMO_LABELS.statusDone
        : DEMO_LABELS.statusPending
      : calendarPeriod.status === "done"
        ? "Dipublikasikan"
        : isCaseStarted
          ? `Draft, langkah ${activeStepIndex + 1} dari ${steps.length || 8}`
          : "Belum diproses"
    : "-";

  const getCalendarStepState = (
    stepSlug: string | null,
    isCutoff: boolean
  ): "done" | "active" | "upcoming" => {
    if (!calendarPeriod || calendarPeriod.status === "done") return "done";
    if (isDemoActive) {
      return stepSlug === "persiapan" ? "active" : "upcoming";
    }
    if (isCasePublished) return "done";
    if (isCutoff) {
      return (activeCaseState?.currentStage ?? 0) > 0 ? "done" : "upcoming";
    }
    const idx = steps.findIndex((s) => s.slug === stepSlug);
    if (idx === -1) return "upcoming";
    if (idx < activeStepIndex) return "done";
    if (idx === activeStepIndex) return "active";
    return "upcoming";
  };

  return (
    <PayrollShell
      participant={meta.participant}
      activeNav="beranda"
      showWorkspaceNav
      activeCaseId={activeCaseId}
      inboxUnreadCount={unreadMessages.length}
      onOpenInbox={() => setInboxOpen(true)}
      onResetProgress={handleResetProgress}
    >
      {resetMessage ? (
        <Callout tone="success" title="Progres direset">
          {resetMessage}
        </Callout>
      ) : null}

      <section className={styles.card} aria-labelledby="payroll-home-greeting">
        <div className={styles.dashboardHero}>
          <div className={styles.heroMeta}>
            <p className={styles.overlineText}>Beranda peserta</p>
            <h2 id="payroll-home-greeting" className={styles.sectionHeading}>
              {greeting}, {firstName}
            </h2>
            <p className={styles.mutedText}>
              {COMPANY_INFO.name} ({COMPANY_INFO.code}) · {COMPANY_INFO.role} ·{" "}
              {meta.participant.program} · {meta.participant.kelas}
              {calendarPeriod ? ` · Unit: Tim ${calendarPeriod.team}` : ""}
            </p>
          </div>

          <Link href={heroCtaHref} className="ioda-btn ioda-btn--primary">
            <i
              className="fa-solid fa-calendar-check ioda-btn__icon"
              aria-hidden="true"
            />
            <span>{heroCtaLabel}</span>
          </Link>
        </div>

        {calendarPeriod ? (
          <div
            className={`${styles.summaryStrip} ${styles.summaryStripFive}`}
            aria-label="Ringkasan periode aktif"
          >
            <div className={styles.summaryItem}>
              <span className={styles.captionText}>Periode aktif</span>
              <span className={styles.summaryValue}>
                {calendarPeriod.periodLabel}
              </span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.captionText}>Status</span>
              <span className={styles.periodStatusBadge}>
                <Badge tone={activeStatusBadge.tone}>
                  <i
                    className={`${activeStatusBadge.icon} ${styles.statusIcon}`}
                    aria-hidden="true"
                  />
                  <span>{activeStatusLabel}</span>
                </Badge>
              </span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.captionText}>Karyawan diproses</span>
              <span className={styles.summaryValue}>
                {calendarPeriod.employeeCount} orang
              </span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.captionText}>Total upah sebulan</span>
              <span className={styles.summaryValue}>
                {formatRupiahId(totalMonthlyWage)}
              </span>
            </div>
            <div className={styles.summaryItem}>
              <span className={styles.captionText}>Tanggal pembayaran</span>
              <span className={`${styles.summaryValue} ${styles.summaryHighlight}`}>
                {formatLongDateId(calendarPeriod.payDate)}
              </span>
            </div>
          </div>
        ) : null}
      </section>

      {summary.demoStatus !== "done" ? (
        <Callout tone="info" title={DEMO_LABELS.bannerTitle}>
          <p className={styles.bodyText}>
            Periode contoh tim Quality menunjukkan alur Payroll Run dan cara
            mengisinya. Demo bersifat tidak dinilai, dan Kasus 1 terbuka setelah
            contoh selesai ditinjau.
          </p>
          <div className={styles.formActions}>
            <Link
              href={PAYROLL_ROUTES.workspaceStep("demo", "persiapan")}
              className="ioda-btn ioda-btn--primary ioda-btn--sm"
            >
              <i
                className="fa-solid fa-arrow-right ioda-btn__icon"
                aria-hidden="true"
              />
              <span>{DEMO_LABELS.bannerAction}</span>
            </Link>
          </div>
        </Callout>
      ) : null}

      <div className={styles.dashboardGrid}>
        <div className={styles.columnStack}>
          <section
            className={styles.card}
            aria-labelledby="payroll-tasks-heading"
          >
            <div className={styles.cardHeader}>
              <h3 id="payroll-tasks-heading" className={styles.cardTitle}>
                Tugas kamu saat ini
              </h3>
              <Badge tone={nextPeriod ? "brand" : "success"}>
                {nextPeriod ? `${totalTaskItems} item` : "Lengkap"}
              </Badge>
            </div>

            {nextPeriod ? (
              <>
                <ul className={styles.taskList}>
                  <li className={styles.taskRow}>
                    <i
                      className={`fa-solid fa-calendar-check ${styles.taskIcon}`}
                      aria-hidden="true"
                    />
                    <div className={styles.taskBody}>
                      <strong className={styles.periodName}>
                        {isDemoActive
                          ? `${nextPeriod.displayName} — ${nextPeriod.title}`
                          : activeStep?.label ?? nextPeriod.title}
                      </strong>
                      <span className={styles.captionText}>
                        Payroll Run {docNo} · langkah {activeStepIndex + 1} dari{" "}
                        {steps.length || 8}
                      </span>
                    </div>
                    <div className={styles.taskMeta}>
                      <span className={`${styles.taskDue} ${styles.monoText}`}>
                        {isDemoActive
                          ? DEMO_LABELS.statusPending
                          : activeStep
                            ? `Jatuh tempo ${activeStep.dateLabel}`
                            : "Berjalan"}
                      </span>
                      <Link
                        href={activeTargetHref}
                        className="ioda-btn ioda-btn--secondary ioda-btn--sm"
                      >
                        <span>
                          {nextPeriod.kind === "demo"
                            ? DEMO_LABELS.action
                            : "Buka"}
                        </span>
                      </Link>
                    </div>
                  </li>

                  {taskUnreadPreview.map((msg) => (
                    <li key={msg.id} className={styles.taskRow}>
                      <i
                        className={`fa-regular fa-envelope ${styles.taskIcon}`}
                        aria-hidden="true"
                      />
                      <div className={styles.taskBody}>
                        <strong className={styles.periodName}>
                          Pesan dari {msg.sender}
                        </strong>
                        <span className={styles.captionText}>
                          {(msg.lines[0] ?? "").slice(0, 110)}
                        </span>
                      </div>
                      <div className={styles.taskMeta}>
                        <span className={`${styles.taskDue} ${styles.monoText}`}>
                          {msg.timestampLabel}
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setInboxOpen(true)}
                        >
                          Buka
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className={styles.formActions}>
                  <Button
                    variant="secondary"
                    size="sm"
                    iconClassName="fa-solid fa-arrow-right"
                    onClick={() => router.push(PAYROLL_ROUTES.payrollRun)}
                  >
                    Lihat semua periode di Payroll Run
                  </Button>
                </div>
              </>
            ) : (
              <Callout tone="success" title="Seluruh periode selesai">
                Kamu sudah menyelesaikan Demo dan seluruh 6 kasus latihan
                Payroll Run di perangkat ini.
              </Callout>
            )}
          </section>

          <section
            className={styles.card}
            aria-labelledby="payroll-policy-notes-heading"
          >
            <div className={styles.cardHeader}>
              <div>
                <h3
                  id="payroll-policy-notes-heading"
                  className={styles.cardTitle}
                >
                  Catatan kebijakan
                </h3>
                <p className={styles.captionText}>
                  Ringkasan acuan regulasi untuk latihan (informatif).
                </p>
              </div>
              <Badge tone="neutral">Referensi</Badge>
            </div>

            <ul className={styles.policyList}>
              {POLICY_NOTES.map((item) => (
                <li key={item.title} className={styles.policyItem}>
                  <i
                    className={`fa-regular fa-file-lines ${styles.policyIcon}`}
                    aria-hidden="true"
                  />
                  <div className={styles.policyContent}>
                    <strong className={styles.periodName}>{item.title}</strong>
                    <span className={styles.captionText}>
                      {item.description}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className={styles.columnStack}>
          {calendarPeriod && calendarEntries.length > 0 ? (
            <section
              className={styles.card}
              aria-labelledby="payroll-calendar-heading"
            >
              <div className={styles.cardHeader}>
                <div>
                  <h3
                    id="payroll-calendar-heading"
                    className={styles.cardTitle}
                  >
                    Kalender payroll {calendarPeriod.periodLabel}
                  </h3>
                  <p className={styles.captionText}>
                    Jadwal siklus {calendarPeriod.displayName} · Data Contoh
                  </p>
                </div>
                <Badge tone="neutral">{calendarEntries.length} jadwal</Badge>
              </div>

              <ol className={styles.calendarList}>
                {calendarEntries.map((entry) => {
                  const isCutoff = entry.stepSlug === null;
                  const dotState = getCalendarStepState(
                    entry.stepSlug,
                    isCutoff
                  );
                  const stepIdx = entry.stepSlug
                    ? steps.findIndex((s) => s.slug === entry.stepSlug)
                    : -1;
                  const stepAccess =
                    stepIdx >= 0 && activeCaseState
                      ? getStepAccessStatus(
                          stepIdx,
                          activeCaseState,
                          isDemoActive
                        )
                      : null;
                  const canOpen =
                    entry.stepSlug !== null &&
                    calendarPeriod.status !== "locked" &&
                    stepAccess !== null &&
                    stepAccess !== "locked";
                  const dotClass =
                    dotState === "done"
                      ? `${styles.calendarDot} ${styles.calendarDotDone}`
                      : dotState === "active"
                        ? `${styles.calendarDot} ${styles.calendarDotActive}`
                        : styles.calendarDot;

                  return (
                    <li key={entry.key} className={styles.calendarRow}>
                      <span
                        className={`${styles.calendarDate} ${styles.monoText}`}
                      >
                        {entry.dateLabel}
                      </span>
                      <span className={dotClass} aria-hidden="true" />
                      {canOpen && entry.stepSlug ? (
                        <Link
                          href={PAYROLL_ROUTES.workspaceStep(
                            calendarPeriod.caseId,
                            entry.stepSlug
                          )}
                          className={styles.calendarLink}
                          aria-current={
                            dotState === "active" ? "step" : undefined
                          }
                        >
                          {entry.label}
                        </Link>
                      ) : (
                        <span className={styles.bodyText}>{entry.label}</span>
                      )}
                    </li>
                  );
                })}
              </ol>

              <p className={styles.calendarFooter}>
                Jenis proses: <strong>{calendarPeriod.processType}</strong>.
                Hari kerja {calendarPeriod.workingDays} hari.
              </p>
            </section>
          ) : null}
        </div>
      </div>

      <InboxDrawer
        open={inboxOpen}
        caseId={activeCaseId}
        messages={inboxMessages}
        periodLabel={calendarPeriod?.periodLabel ?? ""}
        onMarkSenderRead={handleMarkInboxRead}
        onOpenAttachment={(attachment, senderName, senderRole) =>
          setViewerDoc({ attachment, senderName, senderRole })
        }
        onClose={() => setInboxOpen(false)}
      />

      <DocumentViewerModal
        key={buildDocumentViewerKey(viewerDoc?.attachment ?? null)}
        attachment={viewerDoc?.attachment ?? null}
        senderName={viewerDoc?.senderName}
        senderRole={viewerDoc?.senderRole}
        onClose={() => setViewerDoc(null)}
      />
    </PayrollShell>
  );
}
