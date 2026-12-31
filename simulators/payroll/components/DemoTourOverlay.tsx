"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/shared/ui";
import {
  DEMO_TOUR_TOTAL_STEPS,
  getDemoTourFinishLabel,
  type DemoTourStep,
} from "../data/demo-tour";
import { isTopmostDialog, popDialog, pushDialog } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface DemoTourOverlayProps {
  open: boolean;
  step: DemoTourStep;
  isFirstRun: boolean;
  isRouteReady: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onFinish: () => void;
}

const SPOTLIGHT_PAD = 6;
const VIEWPORT_MARGIN = 12;
export const TARGET_SEARCH_TIMEOUT_MS = 3000;

export function shouldRetryTargetSearch(
  elapsedMs: number,
  timeoutMs: number = TARGET_SEARCH_TIMEOUT_MS
): boolean {
  return Number.isFinite(elapsedMs) && elapsedMs < timeoutMs;
}

function findVisibleTarget(selector: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

function getClampedSpotlight(rect: DOMRect): RectBox {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const top = Math.max(4, rect.top - SPOTLIGHT_PAD);
  const left = Math.max(4, rect.left - SPOTLIGHT_PAD);
  const right = Math.min(vw - 4, rect.right + SPOTLIGHT_PAD);
  const bottom = Math.min(vh - 4, rect.bottom + SPOTLIGHT_PAD);
  return {
    top,
    left,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

function computeCardPosition(
  spot: RectBox | null,
  cardWidth: number,
  cardHeight: number
): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clampedWidth = Math.min(cardWidth, vw - VIEWPORT_MARGIN * 2);

  if (!spot || (spot.width === 0 && spot.height === 0)) {
    return {
      left: Math.max(VIEWPORT_MARGIN, (vw - clampedWidth) / 2),
      top: Math.max(VIEWPORT_MARGIN, (vh - cardHeight) / 2),
    };
  }

  const below = spot.top + spot.height + VIEWPORT_MARGIN;
  const above = spot.top - cardHeight - VIEWPORT_MARGIN;
  const top =
    below + cardHeight <= vh - VIEWPORT_MARGIN
      ? below
      : above >= VIEWPORT_MARGIN
        ? above
        : Math.max(VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);

  const left = Math.min(
    Math.max(VIEWPORT_MARGIN, spot.left),
    Math.max(VIEWPORT_MARGIN, vw - clampedWidth - VIEWPORT_MARGIN)
  );

  return { top, left };
}

export function canCloseDemoTour(isFirstRun: boolean): boolean {
  return !isFirstRun;
}

/**
 * Overlay sorotan (spotlight) dan kartu tooltip untuk Tur contoh terpandu 21 langkah.
 * - Menggunakan token dari `docs/design.md` melalui `payroll.module.css`.
 * - Pada tur pertama (`isFirstRun === true`): tanpa tombol tutup dan `Escape` diblokir.
 * - Pada tur ulang (`isFirstRun === false`): menyediakan tombol "Tutup tur" dan `Escape`.
 * - Memasang dialogId ke `dialogStack` di atas drawer/modal agar focus trap tidak bentrok.
 */
export function DemoTourOverlay({
  open,
  step,
  isFirstRun,
  isRouteReady,
  onPrev,
  onNext,
  onClose,
  onFinish,
}: DemoTourOverlayProps) {
  const [spotlight, setSpotlight] = useState<RectBox | null>(null);
  const [cardPos, setCardPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const cardRef = useRef<HTMLDivElement>(null);
  const primaryBtnRef = useRef<HTMLButtonElement>(null);
  const dialogIdRef = useRef<symbol | null>(null);

  const isFirstStep = step.index === 0;
  const isLastStep = step.index === DEMO_TOUR_TOTAL_STEPS - 1;
  const canClose = canCloseDemoTour(isFirstRun);

  const isFirstRunRef = useRef(isFirstRun);
  const canCloseRef = useRef(canClose);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    isFirstRunRef.current = isFirstRun;
    canCloseRef.current = canClose;
    onCloseRef.current = onClose;
  }, [isFirstRun, canClose, onClose]);

  const measureAndPosition = useCallback(() => {
    if (!open) return;
    const target = isRouteReady
      ? findVisibleTarget(step.targetSelector)
      : null;

    if (target) {
      const box = getClampedSpotlight(target.getBoundingClientRect());
      setSpotlight(box);
      const cardEl = cardRef.current;
      const cardRect = cardEl?.getBoundingClientRect();
      setCardPos(
        computeCardPosition(
          box,
          cardRect?.width ?? 360,
          cardRect?.height ?? 200
        )
      );
    } else {
      setSpotlight(null);
      const cardEl = cardRef.current;
      const cardRect = cardEl?.getBoundingClientRect();
      setCardPos(
        computeCardPosition(
          null,
          cardRect?.width ?? 360,
          cardRect?.height ?? 200
        )
      );
    }
  }, [open, isRouteReady, step.targetSelector]);

  // Pastikan DemoTourOverlay selalu berada di puncak dialogStack (termasuk di atas SideDrawer SOP/Inbox).
  useEffect(() => {
    if (!open) return;
    if (!dialogIdRef.current) {
      dialogIdRef.current = Symbol("demo-tour-overlay");
    }
    const dialogId = dialogIdRef.current;
    pushDialog(dialogId);

    const rafId = window.requestAnimationFrame(() => {
      pushDialog(dialogId);
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostDialog(dialogId)) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        if (!event.repeat && !isFirstRunRef.current && canCloseRef.current) {
          onCloseRef.current();
        }
        return;
      }

      if (event.key !== "Tab") return;
      const card = cardRef.current;
      if (!card) return;
      const focusables = Array.from(
        card.querySelectorAll<HTMLButtonElement>("button:not([disabled])")
      );
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !card.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !card.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown, true);
      popDialog(dialogId);
    };
  }, [open, step.index, step.drawer]);

  // Cari target setelah route dan drawer selesai dirender, scroll ke tengah, lalu ukur spotlight.
  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let rafId = 0;
    let settleTimer: number | null = null;
    const searchStartedAt =
      typeof performance !== "undefined" ? performance.now() : Date.now();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const locate = () => {
      if (cancelled) return;
      const target = isRouteReady
        ? findVisibleTarget(step.targetSelector)
        : null;
      const elapsedMs =
        (typeof performance !== "undefined" ? performance.now() : Date.now()) -
        searchStartedAt;

      if (!target && shouldRetryTargetSearch(elapsedMs)) {
        rafId = window.requestAnimationFrame(locate);
        return;
      }

      if (target) {
        if (step.expandTips && target instanceof HTMLDetailsElement) {
          target.open = true;
        }
        target.scrollIntoView({
          behavior: prefersReduced ? "auto" : "smooth",
          block: "center",
          inline: "nearest",
        });
      }

      measureAndPosition();
      settleTimer = window.setTimeout(() => {
        if (cancelled) return;
        measureAndPosition();
        primaryBtnRef.current?.focus({ preventScroll: true });
      }, step.drawer ? 220 : 120);
    };

    rafId = window.requestAnimationFrame(locate);

    const handleReflow = () => measureAndPosition();
    window.addEventListener("resize", handleReflow);
    window.addEventListener("scroll", handleReflow, true);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (settleTimer !== null) window.clearTimeout(settleTimer);
      window.removeEventListener("resize", handleReflow);
      window.removeEventListener("scroll", handleReflow, true);
    };
  }, [
    open,
    isRouteReady,
    step.index,
    step.targetSelector,
    step.drawer,
    step.expandTips,
    measureAndPosition,
  ]);

  if (!open) return null;

  const finishLabel = getDemoTourFinishLabel();

  return (
    <>
      <div className={styles.tourBlock} aria-hidden="true" />
      {spotlight ? (
        <div
          className={styles.tourSpotlight}
          style={{
            top: `${spotlight.top}px`,
            left: `${spotlight.left}px`,
            width: `${spotlight.width}px`,
            height: `${spotlight.height}px`,
          }}
          aria-hidden="true"
        />
      ) : (
        <div className={styles.tourFallbackScrim} aria-hidden="true" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-tour-title"
        aria-describedby="demo-tour-desc"
        className={styles.tourCard}
        style={
          cardPos
            ? {
                top: `${cardPos.top}px`,
                left: `${cardPos.left}px`,
                visibility: "visible",
              }
            : {
                top: "0px",
                left: "0px",
                visibility: "hidden",
              }
        }
      >
        <p className={styles.tourStepMeta}>
          Tur contoh terpandu · {step.number} dari {DEMO_TOUR_TOTAL_STEPS}
        </p>
        <h2 id="demo-tour-title" className={styles.tourTitle}>
          {step.title}
        </h2>
        <p id="demo-tour-desc" className={styles.bodyText}>
          {step.description}
        </p>

        <div className={styles.tourFooter}>
          <div className={styles.tourFooterLeft}>
            {!isFirstStep ? (
              <Button variant="secondary" size="sm" onClick={onPrev}>
                Sebelumnya
              </Button>
            ) : null}
          </div>

          <div className={styles.tourFooterRight}>
            {canClose ? (
              <Button variant="ghost" size="sm" onClick={onClose}>
                Tutup tur
              </Button>
            ) : null}

            <button
              ref={primaryBtnRef}
              type="button"
              className="ioda-btn ioda-btn--primary ioda-btn--sm"
              onClick={isLastStep ? onFinish : onNext}
            >
              <span>{isLastStep ? finishLabel : "Berikutnya"}</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
