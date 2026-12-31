"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Badge, Button, Callout, type BadgeTone } from "@/shared/ui";
import { loadPayrollCaseState } from "../case-storage";
import { DEMO_LABELS, PAYROLL_ROUTES } from "../constants";
import { formatLongDateId } from "../format";
import {
  getPeriodsWithStatus,
  getProgressSummary,
  resetSimulationProgressWithResult,
  usePayrollMeta,
} from "../storage";
import type {
  PayrollCaseState,
  PayrollPeriodWithStatus,
} from "../types";
import { PayrollShell } from "./PayrollShell";
import styles from "../styles/payroll.module.css";

export interface PayrollRunDisplayStatus {
  label: string;
  tone: BadgeTone;
  icon: string;
}

/**
 * Memetakan status tampilan periode pada Payroll Run sesuai PRD 3.1 (baris 209):
 * - Demo: "Perlu ditinjau" / "Selesai, sudah ditinjau" (tetap).
 * - Terkunci: "Terkunci" (syarat terbukanya ditampilkan di bawah badge).
 * - Dipublikasikan (`period.status === "done"` dari `meta.publishedCaseIds`): "Dipublikasikan".
 * - Terbuka + `caseState.started === true`: "Sedang dikerjakan".
 * - Terbuka + belum dimulai: "Belum dimulai".
 *
 * Catatan blocker: status "Hasil terkirim" tidak ditampilkan karena integrasi
 * Student Center belum tersedia sehingga belum ada sumber data terverifikasi.
 */
export function resolvePayrollRunDisplayStatus(
  period: PayrollPeriodWithStatus,
  caseState?: Pick<PayrollCaseState, "started" | "published"> | null
): PayrollRunDisplayStatus {
  if (period.status === "locked") {
    return {
      label: "Terkunci",
      tone: "neutral",
      icon: "fa-solid fa-lock",
    };
  }

  if (period.kind === "demo") {
    return period.status === "done"
      ? {
          label: DEMO_LABELS.statusDone,
          tone: "success",
          icon: "fa-solid fa-circle-check",
        }
      : {
          label: DEMO_LABELS.statusPending,
          tone: "brand",
          icon: "fa-solid fa-circle-play",
        };
  }

  if (period.status === "done") {
    return {
      label: "Dipublikasikan",
      tone: "success",
      icon: "fa-solid fa-circle-check",
    };
  }

  if (caseState?.started) {
    return {
      label: "Sedang dikerjakan",
      tone: "info",
      icon: "fa-solid fa-pen-to-square",
    };
  }

  return {
    label: "Belum dimulai",
    tone: "brand",
    icon: "fa-solid fa-circle-play",
  };
}

function getActionLabel(period: PayrollPeriodWithStatus): string {
  if (period.status === "locked") return "Terkunci";
  if (period.kind === "demo") return DEMO_LABELS.action;
  return period.status === "open" ? "Buka" : "Lihat";
}

function getLockedMessage(period: PayrollPeriodWithStatus): string {
  if (period.orderNo === 1) {
    return `${period.displayName} (${period.periodLabel}) masih terkunci. Selesaikan tinjauan Demo terlebih dahulu untuk membuka periode ini.`;
  }
  const previousCaseNo = period.orderNo - 1;
  return `${period.displayName} (${period.periodLabel}) masih terkunci. Publikasikan Kasus ${previousCaseNo} terlebih dahulu untuk membuka periode ini.`;
}

function scrollElementIntoView(element: HTMLElement | null): void {
  if (!element) return;
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({
    behavior: prefersReduced ? "auto" : "smooth",
    block: "nearest",
  });
}

function PayrollRunContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const meta = usePayrollMeta();

  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const detailRef = useRef<HTMLElement>(null);
  const lockedNoticeRef = useRef<HTMLDivElement>(null);
  const handledQueryRef = useRef<string | null>(null);

  const bukaParam = searchParams.get("buka");

  useEffect(() => {
    if (meta && !meta.participant) {
      router.replace(PAYROLL_ROUTES.entry);
    }
  }, [meta, router]);

  useEffect(() => {
    if (!meta || !meta.participant || !bukaParam) return;
    if (handledQueryRef.current === bukaParam) return;
    handledQueryRef.current = bukaParam;

    const periods = getPeriodsWithStatus(meta);
    const target = periods.find((item) => item.caseId === bukaParam);
    if (!target) return;

    const rafId = window.requestAnimationFrame(() => {
      if (target.status === "locked") {
        setSelectedCaseId(null);
        setLockedNotice(getLockedMessage(target));
        scrollElementIntoView(lockedNoticeRef.current);
      } else {
        setLockedNotice(null);
        setSelectedCaseId(target.caseId);
        window.requestAnimationFrame(() => {
          detailRef.current?.focus({ preventScroll: true });
          scrollElementIntoView(detailRef.current);
        });
      }
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [meta, bukaParam]);

  const handleResetProgress = () => {
    const result = resetSimulationProgressWithResult();
    if (!result.ok) {
      setResetMessage(null);
      return;
    }
    handledQueryRef.current = null;
    setSelectedCaseId(null);
    setLockedNotice(null);
    setResetMessage(
      "Progres simulasi berhasil direset. Semua kasus kembali terkunci kecuali Demo, dan identitas peserta tetap tersimpan."
    );
  };

  const handleSelectPeriod = (period: PayrollPeriodWithStatus) => {
    setResetMessage(null);
    if (period.status === "locked") {
      setSelectedCaseId(null);
      setLockedNotice(getLockedMessage(period));
      window.requestAnimationFrame(() => {
        scrollElementIntoView(lockedNoticeRef.current);
      });
      return;
    }

    setLockedNotice(null);
    setSelectedCaseId(period.caseId);
    window.requestAnimationFrame(() => {
      detailRef.current?.focus({ preventScroll: true });
      scrollElementIntoView(detailRef.current);
    });
  };

  const handleRowKeyDown = (
    event: KeyboardEvent<HTMLTableRowElement>,
    period: PayrollPeriodWithStatus
  ) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleSelectPeriod(period);
    }
  };

  const periods = useMemo(
    () => (meta?.participant ? getPeriodsWithStatus(meta) : []),
    [meta]
  );
  const caseStatesById = useMemo(() => {
    const map = new Map<string, PayrollCaseState>();
    if (!meta || !meta.participant) return map;
    for (const period of periods) {
      if (period.kind === "demo" || period.status !== "open") continue;
      map.set(period.caseId, loadPayrollCaseState(period.caseId));
    }
    return map;
  }, [meta, periods]);

  if (!meta || !meta.participant) {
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

  const summary = getProgressSummary(meta);
  const selectedPeriod =
    periods.find((item) => item.caseId === selectedCaseId) ?? null;

  return (
    <PayrollShell
      participant={meta.participant}
      activeNav="payroll-run"
      showWorkspaceNav
      wide
      activeCaseId={selectedCaseId ?? summary.nextActionPeriod?.caseId ?? "demo"}
      onResetProgress={handleResetProgress}
    >
      {resetMessage ? (
        <Callout tone="success" title="Progres direset">
          {resetMessage}
        </Callout>
      ) : null}

      {lockedNotice ? (
        <div ref={lockedNoticeRef}>
          <Callout tone="warning" title="Periode masih terkunci">
            <p className={styles.bodyText}>{lockedNotice}</p>
            <div className={styles.formActions}>
              <Button
                variant="ghost"
                size="sm"
                iconClassName="fa-solid fa-xmark"
                onClick={() => setLockedNotice(null)}
              >
                Tutup pesan
              </Button>
            </div>
          </Callout>
        </div>
      ) : null}

      <section className={styles.card} aria-labelledby="payroll-run-heading">
        <div className={styles.cardHeader}>
          <div>
            <p className={styles.overlineText}>Daftar periode</p>
            <h2 id="payroll-run-heading" className={styles.sectionHeading}>
              Payroll Run
            </h2>
            <p className={styles.mutedText}>
              Siklus: Bulanan, cut-off tanggal 17. Demo selalu terbuka; Kasus 1
              terbuka setelah Demo ditinjau, lalu Kasus 2 sampai 6 terbuka
              berurutan setelah periode sebelumnya dipublikasikan.
            </p>
          </div>
          <Badge tone="brand">
            {summary.gradedDoneCount}/{summary.totalGradedCases} kasus selesai
          </Badge>
        </div>

        <div className={styles.summaryStrip} aria-label="Ringkasan status periode">
          <div className={styles.summaryItem}>
            <span className={styles.captionText}>Total periode</span>
            <span className={styles.summaryNumber}>{summary.totalPeriods}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.captionText}>Terbuka</span>
            <span className={styles.summaryNumber}>{summary.openCount}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.captionText}>Terkunci</span>
            <span className={styles.summaryNumber}>{summary.lockedCount}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.captionText}>Selesai</span>
            <span className={styles.summaryNumber}>{summary.doneCount}</span>
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <div className={styles.cardHeader}>
            <span className={styles.captionText}>
              Progres penyelesaian seluruh periode
            </span>
            <span className={`${styles.captionText} ${styles.monoText}`}>
              {summary.percentComplete}%
            </span>
          </div>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-valuenow={summary.percentComplete}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Persentase periode selesai"
          >
            <div
              className={styles.progressFill}
              style={{ width: `${summary.percentComplete}%` }}
            />
          </div>
        </div>
      </section>

      <p className={`${styles.tableScrollHint} ${styles.runTableScrollHint}`}>
        <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
        <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
      </p>

      <div className={`${styles.tableWrap} ${styles.runTableWrap}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Periode</th>
              <th scope="col">Jenis proses</th>
              <th scope="col">Tema</th>
              <th scope="col" className={styles.alignRight}>
                Karyawan
              </th>
              <th scope="col">Tanggal bayar</th>
              <th scope="col">Status</th>
              <th scope="col">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {periods.map((period) => {
              const displayStatus = resolvePayrollRunDisplayStatus(
                period,
                caseStatesById.get(period.caseId)
              );
              const isLocked = period.status === "locked";
              const isSelected = selectedCaseId === period.caseId;
              const actionLabel = getActionLabel(period);

              const rowClasses = [
                styles.rowClickable,
                isLocked ? styles.rowLocked : "",
                isSelected ? styles.rowSelected : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <tr
                  key={period.caseId}
                  data-tour={`run-row-${period.caseId}`}
                  className={rowClasses}
                  tabIndex={0}
                  data-selected={isSelected ? "true" : undefined}
                  aria-disabled={isLocked || undefined}
                  onClick={() => handleSelectPeriod(period)}
                  onKeyDown={(event) => handleRowKeyDown(event, period)}
                >
                  <td>
                    <div className={styles.cellPrimary}>
                      <span className={styles.cellTitle}>
                        {period.displayName} — {period.title}
                      </span>
                      <span className={styles.captionText}>
                        {period.periodLabel} · Tim {period.team}
                      </span>
                      <div className={styles.periodTitleRow}>
                        <Badge tone="warning">Data Contoh</Badge>
                        {!period.isGraded ? (
                          <Badge tone="info">Tidak dinilai</Badge>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td>{period.processType}</td>
                  <td>{period.theme}</td>
                  <td className={styles.alignRight}>
                    {period.employeeCount}
                    <div className={styles.captionText}>
                      {period.workingDays} hari kerja
                    </div>
                  </td>
                  <td className={styles.monoText}>
                    {formatLongDateId(period.payDate)}
                  </td>
                  <td>
                    <div className={styles.cellStatus}>
                      <Badge tone={displayStatus.tone}>
                        <i
                          className={`${displayStatus.icon} ${styles.statusIcon}`}
                          aria-hidden="true"
                        />
                        <span>{displayStatus.label}</span>
                      </Badge>
                      {isLocked ? (
                        <span className={styles.captionText}>
                          Syarat: {period.unlockRequirement}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td>
                    {isLocked ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        iconClassName="fa-solid fa-lock"
                        disabled
                        aria-label={`${period.displayName} ${period.title} terkunci. Syarat: ${period.unlockRequirement}`}
                        onClick={(event) => {
                          event.stopPropagation();
                        }}
                      >
                        {actionLabel}
                      </Button>
                    ) : (
                      <Button
                        variant={
                          period.status === "open" ? "primary" : "secondary"
                        }
                        size="sm"
                        iconClassName="fa-solid fa-arrow-up-right-from-square"
                        aria-label={`${actionLabel} ${period.displayName} ${period.title}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          router.push(
                            PAYROLL_ROUTES.workspaceStep(
                              period.caseId,
                              "persiapan"
                            )
                          );
                        }}
                      >
                        {actionLabel}
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Kartu responsif Payroll Run untuk mobile / tablet (<= 768px) agar aksi selalu terlihat */}
      <div className={styles.runCardList}>
        {periods.map((period) => {
          const displayStatus = resolvePayrollRunDisplayStatus(
            period,
            caseStatesById.get(period.caseId)
          );
          const isLocked = period.status === "locked";
          const isSelected = selectedCaseId === period.caseId;
          const actionLabel = getActionLabel(period);

          const cardClasses = [
            styles.runCard,
            isLocked ? styles.runCardLocked : "",
            isSelected ? styles.runCardSelected : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <article
              key={`card-${period.caseId}`}
              data-tour={`run-row-${period.caseId}`}
              className={cardClasses}
              data-selected={isSelected ? "true" : undefined}
              onClick={() => handleSelectPeriod(period)}
            >
              <div className={styles.runCardTop}>
                <div className={styles.cellPrimary}>
                  <button
                    type="button"
                    className={styles.runCardTitleBtn}
                    aria-pressed={isSelected}
                    aria-disabled={isLocked || undefined}
                    onClick={(event) => {
                      event.stopPropagation();
                      handleSelectPeriod(period);
                    }}
                  >
                    {period.displayName} — {period.title}
                  </button>
                  <span className={styles.captionText}>
                    {period.periodLabel} · Tim {period.team}
                  </span>
                </div>
                <Badge tone={displayStatus.tone}>
                  <i
                    className={`${displayStatus.icon} ${styles.statusIcon}`}
                    aria-hidden="true"
                  />
                  <span>{displayStatus.label}</span>
                </Badge>
              </div>

              <div className={styles.periodTitleRow}>
                <Badge tone="warning">Data Contoh</Badge>
                {!period.isGraded ? (
                  <Badge tone="info">Tidak dinilai</Badge>
                ) : null}
              </div>

              <dl className={styles.runCardMeta}>
                <div className={styles.registerCardRow}>
                  <dt>Jenis proses</dt>
                  <dd>{period.processType}</dd>
                </div>
                <div className={styles.registerCardRow}>
                  <dt>Karyawan</dt>
                  <dd>
                    {period.employeeCount} orang · {period.workingDays} hari kerja
                  </dd>
                </div>
                <div className={styles.registerCardRow}>
                  <dt>Tanggal bayar</dt>
                  <dd className={styles.monoText}>
                    {formatLongDateId(period.payDate)}
                  </dd>
                </div>
              </dl>

              <p className={styles.captionText}>{period.theme}</p>

              <div
                className={`${styles.runCardFooter} ${
                  isLocked ? "" : styles.runCardFooterEnd
                }`}
              >
                {isLocked ? (
                  <>
                    <span className={styles.captionText}>
                      Syarat: {period.unlockRequirement}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      iconClassName="fa-solid fa-lock"
                      disabled
                      aria-label={`${period.displayName} ${period.title} terkunci. Syarat: ${period.unlockRequirement}`}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {actionLabel}
                    </Button>
                  </>
                ) : (
                  <Button
                    variant={period.status === "open" ? "primary" : "secondary"}
                    size="sm"
                    iconClassName="fa-solid fa-arrow-up-right-from-square"
                    aria-label={`${actionLabel} ${period.displayName} ${period.title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      router.push(
                        PAYROLL_ROUTES.workspaceStep(
                          period.caseId,
                          "persiapan"
                        )
                      );
                    }}
                  >
                    {actionLabel}
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {selectedPeriod ? (
        <section
          id="payroll-selected-period-panel"
          ref={detailRef}
          tabIndex={-1}
          className={`${styles.card} ${styles.detailPanel}`}
          aria-labelledby="payroll-selected-period-heading"
        >
          <div className={styles.cardHeader}>
            <div>
              <p className={styles.overlineText}>Detail periode terpilih</p>
              <h3
                id="payroll-selected-period-heading"
                className={styles.cardTitle}
              >
                {selectedPeriod.displayName} — {selectedPeriod.title}
              </h3>
              <p className={styles.mutedText}>{selectedPeriod.theme}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              iconClassName="fa-solid fa-xmark"
              onClick={() => setSelectedCaseId(null)}
            >
              Tutup
            </Button>
          </div>

          <div className={styles.detailMetaGrid}>
            <div className={styles.detailMetaBox}>
              <span className={styles.captionText}>Metode PPh 21</span>
              <span className={styles.cellTitle}>{selectedPeriod.taxMethod}</span>
            </div>
            <div className={styles.detailMetaBox}>
              <span className={styles.captionText}>Tanggal bayar</span>
              <span className={`${styles.cellTitle} ${styles.monoText}`}>
                {formatLongDateId(selectedPeriod.payDate)}
              </span>
            </div>
            <div className={styles.detailMetaBox}>
              <span className={styles.captionText}>Jumlah langkah hitung</span>
              <span className={`${styles.cellTitle} ${styles.monoText}`}>
                {selectedPeriod.ticketCount} langkah
              </span>
            </div>
            <div className={styles.detailMetaBox}>
              <span className={styles.captionText}>Jumlah isian</span>
              <span className={`${styles.cellTitle} ${styles.monoText}`}>
                {selectedPeriod.fieldCount} isian
              </span>
            </div>
          </div>

          <div className={styles.formActions}>
            <Link
              href={PAYROLL_ROUTES.workspaceStep(
                selectedPeriod.caseId,
                "persiapan"
              )}
              className="ioda-btn ioda-btn--primary"
            >
              <i
                className="fa-solid fa-arrow-right ioda-btn__icon"
                aria-hidden="true"
              />
              <span>
                {selectedPeriod.kind === "demo"
                  ? DEMO_LABELS.workspaceAction
                  : "Masuk ke Persiapan"}
              </span>
            </Link>
          </div>

          <Callout tone="info" title={selectedPeriod.kind === "demo" ? "Mode baca contoh terpandu" : "Siap dimulai"}>
            {selectedPeriod.kind === "demo"
              ? "Contoh terpandu (Demo) terbuka dalam mode baca tanpa mengubah status Perlu ditinjau. Buka Demo untuk menjalankan tur interaktif 21 langkah."
              : `Halaman Persiapan, stepper 8 langkah, Kebijakan dan SOP, Verifikasi SOP, serta Aktivitas untuk periode ${selectedPeriod.periodLabel} sudah siap digunakan.`}
          </Callout>
        </section>
      ) : null}
    </PayrollShell>
  );
}

export function PayrollRunView() {
  return (
    <Suspense
      fallback={
        <PayrollShell showWorkspaceNav={false}>
          <section className={styles.card} aria-busy="true" aria-label="Memuat">
            <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
            <div className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
            <div className={styles.skeletonLine} />
          </section>
        </PayrollShell>
      }
    >
      <PayrollRunContent />
    </Suspense>
  );
}
