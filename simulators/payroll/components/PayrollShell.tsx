"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { isInIframe } from "@/shared/student-center";
import { Badge, Button, Callout, PageHeader } from "@/shared/ui";
import {
  ACADEMY_LABEL,
  COMPANY_INFO,
  PAYROLL_ROUTES,
  SIMULATOR_NAME,
} from "../constants";
import { getPayrollWorkspaceContent } from "../content";
import type { Participant, PayrollTicketAttachment } from "../types";
import {
  createDefaultCaseState,
  updatePayrollCaseState,
  usePayrollCaseState,
} from "../case-storage";
import { buildDemoInbox } from "../inbox";
import {
  buildActivityLog,
  buildDocumentViewerKey,
  createDemoActivityState,
} from "../workspace";
import { ActivityDrawer } from "./ActivityDrawer";
import { useDemoTour } from "./DemoTourProvider";
import { DocumentViewerModal } from "./DocumentViewerModal";
import { InboxDrawer } from "./InboxDrawer";
import { ProfileDrawer } from "./ProfileDrawer";
import {
  AttendanceDrawer,
  EmployeesDrawer,
  GuideDrawer,
} from "./ReadOnlyDataDrawers";
import { ReportsDrawer } from "./ReportsDrawer";
import { SideDrawer } from "./SideDrawer";
import { SlipPreviewModal } from "./SlipPreviewModal";
import { SopContent } from "./SopContent";
import {
  dismissPayrollStorageError,
  getFirstName,
  logoutParticipantWithResult,
  usePayrollStorageStatus,
} from "../storage";
import { hasOpenDialog, useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export type PayrollNavKey = "beranda" | "payroll-run";

type ShellDrawerKind =
  | "inbox"
  | "employees"
  | "attendance"
  | "sop"
  | "reports"
  | "activity"
  | "guide"
  | "profile"
  | null;

export interface PayrollShellProps {
  participant?: Participant | null;
  activeNav?: PayrollNavKey;
  showWorkspaceNav?: boolean;
  /** Gunakan container lebih lebar (1320px) hanya untuk halaman tabel/workspace lebar. */
  wide?: boolean;
  activeCaseId?: string;
  inboxUnreadCount?: number;
  onOpenInbox?: () => void;
  onResetProgress?: () => void;
  onOpenSop?: () => void;
  onOpenActivity?: () => void;
  caseTitle?: string;
  children: ReactNode;
}

const subscribeNoop = () => () => {};
const getIsStandaloneClient = (): boolean => !isInIframe();
const getIsStandaloneServer = (): boolean => false;

export function PayrollShell({
  participant = null,
  activeNav,
  showWorkspaceNav = false,
  wide = false,
  activeCaseId = "demo",
  inboxUnreadCount = 0,
  onOpenInbox,
  onResetProgress,
  onOpenSop,
  onOpenActivity,
  caseTitle,
  children,
}: PayrollShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const tour = useDemoTour();
  const isStandalone = useSyncExternalStore(
    subscribeNoop,
    getIsStandaloneClient,
    getIsStandaloneServer
  );
  const storageStatus = usePayrollStorageStatus();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [navDrawer, setNavDrawer] = useState<ShellDrawerKind>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreMenuAlign, setMoreMenuAlign] = useState<"left" | "right">("left");
  const moreMenuBtnRef = useRef<HTMLButtonElement>(null);
  const moreMenuWrapRef = useRef<HTMLDivElement>(null);
  const moreMenuPanelRef = useRef<HTMLDivElement>(null);
  const [fallbackDoc, setFallbackDoc] = useState<{
    attachment: PayrollTicketAttachment;
    senderName: string;
    senderRole: string;
  } | null>(null);
  const [reportsSlipOpen, setReportsSlipOpen] = useState(false);
  const confirmPanelRef = useRef<HTMLDivElement>(null);

  useDialogFocus({
    open: confirmOpen,
    containerRef: confirmPanelRef,
    onClose: () => setConfirmOpen(false),
  });

  useEffect(() => {
    if (!moreMenuOpen) return;

    const getMenuItems = (): HTMLButtonElement[] => {
      const panel = moreMenuPanelRef.current;
      if (!panel) return [];
      return Array.from(
        panel.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]:not([disabled])')
      );
    };

    const itemsOnOpen = getMenuItems();
    itemsOnOpen[0]?.focus({ preventScroll: true });

    const handlePointerDown = (event: PointerEvent) => {
      if (hasOpenDialog()) return;
      const target = event.target;
      if (
        target instanceof Node &&
        moreMenuWrapRef.current &&
        !moreMenuWrapRef.current.contains(target)
      ) {
        setMoreMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (hasOpenDialog()) return;

      if (event.key === "Escape") {
        if (event.defaultPrevented || event.repeat) return;
        event.preventDefault();
        event.stopPropagation();
        setMoreMenuOpen(false);
        moreMenuBtnRef.current?.focus({ preventScroll: true });
        return;
      }

      const items = getMenuItems();
      if (items.length === 0) return;

      const activeIndex = items.findIndex((el) => el === document.activeElement);

      if (event.key === "ArrowDown") {
        event.preventDefault();
        const nextIndex = activeIndex === -1 ? 0 : (activeIndex + 1) % items.length;
        items[nextIndex]?.focus({ preventScroll: true });
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        const prevIndex =
          activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
        items[prevIndex]?.focus({ preventScroll: true });
        return;
      }

      if (event.key === "Home") {
        event.preventDefault();
        items[0]?.focus({ preventScroll: true });
        return;
      }

      if (event.key === "End") {
        event.preventDefault();
        items[items.length - 1]?.focus({ preventScroll: true });
        return;
      }

      if (event.key === "Tab") {
        setMoreMenuOpen(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreMenuOpen]);

  const handleConfirmReset = () => {
    setConfirmOpen(false);
    onResetProgress?.();
  };

  const handleLogout = (clearProgress: boolean) => {
    setNavDrawer(null);
    const result = logoutParticipantWithResult({ clearProgress });
    if (!result.ok) {
      return;
    }
    router.push(PAYROLL_ROUTES.entry);
  };

  const openShellAction = (kind: Exclude<ShellDrawerKind, null>) => {
    setMoreMenuOpen(false);
    if (kind === "inbox" && onOpenInbox) {
      onOpenInbox();
      return;
    }
    if (kind === "sop" && onOpenSop) {
      onOpenSop();
      return;
    }
    if (kind === "activity" && onOpenActivity) {
      onOpenActivity();
      return;
    }
    setNavDrawer(kind);
  };

  const fallbackCaseState = usePayrollCaseState(activeCaseId);
  const fallbackContent = useMemo(
    () =>
      navDrawer === "sop" || navDrawer === "activity" || (!onOpenInbox && activeCaseId === "demo")
        ? getPayrollWorkspaceContent(activeCaseId)
        : null,
    [navDrawer, onOpenInbox, activeCaseId]
  );

  const fallbackInboxMessages = useMemo(() => {
    if (onOpenInbox) return [];
    if (activeCaseId === "demo") {
      return fallbackContent ? buildDemoInbox(fallbackContent) : [];
    }
    return fallbackCaseState?.inbox ?? [];
  }, [onOpenInbox, activeCaseId, fallbackContent, fallbackCaseState]);

  const effectiveInboxUnreadCount = onOpenInbox
    ? inboxUnreadCount
    : fallbackInboxMessages.filter((m) => !m.read).length;

  const handleMarkFallbackInboxRead = useCallback(
    (sender: string) => {
      if (onOpenInbox || activeCaseId === "demo") return;
      updatePayrollCaseState(activeCaseId, (prev) => {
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
    [onOpenInbox, activeCaseId]
  );

  const containerClass = wide
    ? `ioda-container ${styles.payrollContainer} ${styles.containerWide}`
    : `ioda-container ${styles.payrollContainer}`;

  return (
    <main className={containerClass}>
      <PageHeader
        simulatorName={SIMULATOR_NAME}
        academy="hcd"
        academyLabel={`${ACADEMY_LABEL} · Mode Latihan`}
        caseTitle={
          caseTitle ??
          `${COMPANY_INFO.name} (${COMPANY_INFO.code}) · Data Contoh`
        }
        openInNewTabHref={pathname || PAYROLL_ROUTES.entry}
      />

      {isStandalone ? (
        <Callout tone="warning" title="Dibuka di luar Student Center">
          Halaman ini sedang dibuka di luar iframe Student Center. Kamu tetap
          dapat berlatih, tetapi hasil latihan tidak dapat disimpan ke Student
          Center dari tab ini.
        </Callout>
      ) : null}

      {storageStatus.lastErrorMessage && !storageStatus.dismissed ? (
        <Callout
          tone="danger"
          title={
            storageStatus.lastErrorReason === "unavailable"
              ? "Penyimpanan lokal tidak tersedia"
              : storageStatus.lastErrorReason === "delete_failed"
                ? "Gagal menghapus progres"
                : "Gagal menyimpan progres"
          }
        >
          <p className={styles.bodyText}>{storageStatus.lastErrorMessage}</p>
          <div className={styles.formActions}>
            <Button
              variant="ghost"
              size="sm"
              iconClassName="fa-solid fa-xmark"
              onClick={dismissPayrollStorageError}
            >
              Tutup pesan
            </Button>
          </div>
        </Callout>
      ) : null}

      {showWorkspaceNav ? (
        <nav
          data-tour="payroll-nav"
          className={`${styles.shellNav} ${
            wide ? styles.shellNavWide : ""
          }`}
          aria-label="Navigasi simulator Payroll"
        >
          <div className={styles.navLinks}>
            <Link
              href={PAYROLL_ROUTES.dashboard}
              className={`${styles.navLink} ${
                activeNav === "beranda" ? styles.navLinkActive : ""
              }`}
              aria-current={activeNav === "beranda" ? "page" : undefined}
            >
              <i className="fa-solid fa-house" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
            <Link
              href={PAYROLL_ROUTES.payrollRun}
              className={`${styles.navLink} ${
                activeNav === "payroll-run" ? styles.navLinkActive : ""
              }`}
              aria-current={activeNav === "payroll-run" ? "page" : undefined}
            >
              <i className="fa-solid fa-calendar-check" aria-hidden="true" />
              <span>Payroll Run</span>
            </Link>

            <button
              type="button"
              className={styles.navLinkBtn}
              onClick={() => openShellAction("inbox")}
            >
              <i className="fa-regular fa-envelope" aria-hidden="true" />
              <span>Kotak masuk</span>
              {effectiveInboxUnreadCount > 0 ? (
                <Badge tone="danger">{effectiveInboxUnreadCount}</Badge>
              ) : null}
            </button>

            <button
              type="button"
              className={styles.navLinkBtn}
              onClick={() => openShellAction("employees")}
            >
              <i className="fa-solid fa-users" aria-hidden="true" />
              <span>Karyawan</span>
            </button>

            <button
              type="button"
              className={styles.navLinkBtn}
              onClick={() => openShellAction("attendance")}
            >
              <i className="fa-regular fa-clock" aria-hidden="true" />
              <span>Kehadiran &amp; lembur</span>
            </button>

            <div ref={moreMenuWrapRef} className={styles.moreMenuWrap}>
              <button
                ref={moreMenuBtnRef}
                type="button"
                className={styles.navLinkBtn}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                aria-controls={moreMenuOpen ? "payroll-more-menu" : undefined}
                onClick={() => {
                  const rect = moreMenuBtnRef.current?.getBoundingClientRect();
                  if (rect && typeof window !== "undefined") {
                    const menuSpaceNeeded = 236;
                    const spaceRight = window.innerWidth - rect.left;
                    setMoreMenuAlign(
                      spaceRight < menuSpaceNeeded && rect.right >= spaceRight
                        ? "right"
                        : "left"
                    );
                  }
                  setMoreMenuOpen((prev) => !prev);
                }}
              >
                <i className="fa-solid fa-ellipsis" aria-hidden="true" />
                <span>Lainnya</span>
              </button>

              {moreMenuOpen ? (
                <div
                  id="payroll-more-menu"
                  ref={moreMenuPanelRef}
                  className={`${styles.moreMenuPanel} ${
                    moreMenuAlign === "right" ? styles.moreMenuPanelRight : ""
                  }`}
                  role="menu"
                  aria-label="Menu modul tambahan"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.moreMenuItem}
                    onClick={() => openShellAction("sop")}
                  >
                    <i className="fa-regular fa-file-lines" aria-hidden="true" />
                    <span>Kebijakan &amp; SOP</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.moreMenuItem}
                    onClick={() => openShellAction("reports")}
                  >
                    <i className="fa-solid fa-chart-column" aria-hidden="true" />
                    <span>Laporan</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.moreMenuItem}
                    onClick={() => openShellAction("activity")}
                  >
                    <i
                      className="fa-solid fa-clock-rotate-left"
                      aria-hidden="true"
                    />
                    <span>Aktivitas</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.moreMenuItem}
                    onClick={() => openShellAction("guide")}
                  >
                    <i
                      className="fa-regular fa-circle-question"
                      aria-hidden="true"
                    />
                    <span>Panduan</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <div className={styles.shellActions}>
            <Badge tone="warning">Data Contoh</Badge>
            <div className={styles.shellUserGroup}>
              {participant ? (
                <button
                  type="button"
                  className={styles.participantChip}
                  aria-haspopup="dialog"
                  aria-expanded={navDrawer === "profile"}
                  aria-label={`Profil peserta ${participant.nama}`}
                  title={`Profil ${participant.nama} · ${participant.program} · ${participant.kelas}`}
                  onClick={() => openShellAction("profile")}
                >
                  <i className="fa-regular fa-user" aria-hidden="true" />
                  <span className={styles.participantLabel}>
                    {participant.nama} ({participant.kelas})
                  </span>
                  <span className={styles.participantShortLabel}>
                    {getFirstName(participant.nama)}
                  </span>
                </button>
              ) : null}
              {onResetProgress ? (
                <Button
                  variant="secondary"
                  size="sm"
                  iconClassName="fa-solid fa-rotate-left"
                  aria-label="Reset progres"
                  onClick={() => setConfirmOpen(true)}
                >
                  <span className={styles.resetLabel}>Reset progres</span>
                </Button>
              ) : null}
            </div>
          </div>
        </nav>
      ) : null}

      {children}

      {!onOpenInbox ? (
        <>
          <InboxDrawer
            open={navDrawer === "inbox"}
            caseId={activeCaseId}
            messages={fallbackInboxMessages}
            periodLabel={
              fallbackContent?.period.periodLabel ??
              getPayrollWorkspaceContent(activeCaseId)?.period.periodLabel ??
              activeCaseId
            }
            onMarkSenderRead={handleMarkFallbackInboxRead}
            onOpenAttachment={(attachment, senderName, senderRole) =>
              setFallbackDoc({ attachment, senderName, senderRole })
            }
            onClose={() => setNavDrawer(null)}
          />
          <DocumentViewerModal
            key={buildDocumentViewerKey(fallbackDoc?.attachment ?? null)}
            attachment={fallbackDoc?.attachment ?? null}
            senderName={fallbackDoc?.senderName}
            senderRole={fallbackDoc?.senderRole}
            onClose={() => setFallbackDoc(null)}
          />
        </>
      ) : null}

      <ReportsDrawer
        open={navDrawer === "reports"}
        caseId={activeCaseId}
        onOpenSlipPreview={() => setReportsSlipOpen(true)}
        onClose={() => setNavDrawer(null)}
      />

      <SlipPreviewModal
        open={reportsSlipOpen}
        caseId={activeCaseId}
        onClose={() => setReportsSlipOpen(false)}
      />

      <EmployeesDrawer
        open={navDrawer === "employees"}
        caseId={activeCaseId}
        onClose={() => setNavDrawer(null)}
      />

      <AttendanceDrawer
        open={navDrawer === "attendance"}
        caseId={activeCaseId}
        onClose={() => setNavDrawer(null)}
      />

      <GuideDrawer
        open={navDrawer === "guide"}
        onRepeatTour={() => {
          setNavDrawer(null);
          tour.startTour(0);
        }}
        onClose={() => setNavDrawer(null)}
      />

      {participant ? (
        <ProfileDrawer
          open={navDrawer === "profile"}
          participant={participant}
          onLogout={handleLogout}
          onClose={() => setNavDrawer(null)}
        />
      ) : null}

      {fallbackContent ? (
        <>
          <SideDrawer
            open={navDrawer === "sop"}
            title="Kebijakan dan SOP"
            subtitle={`Rumus per komponen dan dasar aturan periode ${fallbackContent.period.periodLabel}.`}
            onClose={() => setNavDrawer(null)}
          >
            <SopContent
              periodLabel={fallbackContent.period.periodLabel}
              sopCards={fallbackContent.sopCards}
              tickets={fallbackContent.tickets}
            />
          </SideDrawer>

          <ActivityDrawer
            open={navDrawer === "activity"}
            documentNumber={fallbackContent.documentNumber}
            periodLabel={fallbackContent.period.periodLabel}
            items={buildActivityLog(
              fallbackContent.period,
              participant?.nama ?? "",
              fallbackContent.period.caseId === "demo"
                ? createDemoActivityState(
                    fallbackContent.period.caseId,
                    fallbackContent.tickets
                  )
                : fallbackCaseState &&
                    fallbackCaseState.caseId === fallbackContent.period.caseId
                  ? fallbackCaseState
                  : createDefaultCaseState(fallbackContent.period.caseId),
              fallbackContent.steps
            )}
            onClose={() => setNavDrawer(null)}
          />
        </>
      ) : null}

      {confirmOpen ? (
        <div
          className={styles.modalBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setConfirmOpen(false);
            }
          }}
        >
          <div
            ref={confirmPanelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="payroll-reset-title"
            className={styles.modalPanel}
          >
            <h2 id="payroll-reset-title" className={styles.sectionHeading}>
              Reset progres simulasi?
            </h2>
            <p className={styles.bodyText}>
              Semua progres periode dan status Demo akan dihapus. Nama lengkap,
              program, dan nama kelas kamu tetap tersimpan.
            </p>
            <div className={styles.modalActions}>
              <Button
                variant="secondary"
                onClick={() => setConfirmOpen(false)}
              >
                Batal
              </Button>
              <Button
                variant="danger"
                iconClassName="fa-solid fa-rotate-left"
                onClick={handleConfirmReset}
              >
                Reset progres
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
