"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { PayrollStepAccessStatus } from "../types";
import styles from "../styles/payroll.module.css";

export interface PayrollStepperItem {
  id: string;
  number: number;
  label: string;
  dateLabel: string;
  href: string;
  status: PayrollStepAccessStatus;
  isViewing: boolean;
}

export interface PayrollStepperProps {
  steps: ReadonlyArray<PayrollStepperItem>;
  ariaLabel?: string;
}

/**
 * Stepper horizontal lokal khusus Payroll (8 langkah dalam satu baris pada desktop
 * beserta tanggal siklus; horizontal scroll internal pada layar sempit/mobile).
 *
 * Dibuat lokal di folder Payroll karena `shared/simulator/StepIndicator` memakai
 * `flex-wrap: wrap` dan belum memiliki slot tanggal siklus (`dateLabel`).
 * File `shared/simulator/StepIndicator.tsx` tidak diubah.
 */
export function PayrollStepper({
  steps,
  ariaLabel = "Langkah payroll",
}: PayrollStepperProps) {
  const scrollRef = useRef<HTMLElement>(null);
  const viewingId = steps.find((step) => step.isViewing)?.id ?? "";

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || !viewingId) return;

    const alignActiveStep = (instant = false) => {
      if (container.scrollWidth <= container.clientWidth + 1) return;

      const activeEl = container.querySelector<HTMLElement>(
        '[aria-current="step"]'
      );
      if (!activeEl) return;

      const containerRect = container.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      const rawTarget =
        container.scrollLeft +
        (activeRect.left - containerRect.left) -
        containerRect.width / 2 +
        activeRect.width / 2;
      const maxScroll = Math.max(
        0,
        container.scrollWidth - container.clientWidth
      );
      const targetLeft = Math.max(0, Math.min(rawTarget, maxScroll));

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      container.scrollTo({
        left: targetLeft,
        behavior: instant || prefersReduced ? "auto" : "smooth",
      });
    };

    const rafId = window.requestAnimationFrame(() => alignActiveStep(false));

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => alignActiveStep(true));
      resizeObserver.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [viewingId]);

  return (
    <div className={styles.stepperBlock}>
      <p className={styles.stepperScrollHint}>
        <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
        <span>Geser ke samping untuk melihat seluruh 8 langkah.</span>
      </p>
      <nav
        ref={scrollRef}
        className={styles.stepperScroll}
        aria-label={ariaLabel}
      >
        <ol className={styles.stepperRow}>
        {steps.map((step) => {
          const isLocked = step.status === "locked";
          const isDone = step.status === "done";
          const isActive = step.status === "active";

          const itemClass = [
            styles.stepperItem,
            isDone ? styles.stepperItemDone : "",
            isActive ? styles.stepperItemActive : "",
            isLocked ? styles.stepperItemLocked : "",
            step.isViewing ? styles.stepperItemViewing : "",
          ]
            .filter(Boolean)
            .join(" ");

          const content = (
            <>
              <span className={styles.stepperCircle} aria-hidden="true">
                {isDone ? (
                  <i className="fa-solid fa-check" />
                ) : isLocked ? (
                  <i className="fa-solid fa-lock" />
                ) : (
                  step.number
                )}
              </span>
              <span className={styles.stepperLabel}>{step.label}</span>
              <span className={`${styles.stepperDate} ${styles.monoText}`}>
                {step.dateLabel}
              </span>
            </>
          );

          return (
            <li key={step.id} className={styles.stepperCell}>
              {isLocked ? (
                <span className={itemClass} aria-disabled="true">
                  {content}
                </span>
              ) : (
                <Link
                  href={step.href}
                  className={itemClass}
                  aria-current={step.isViewing ? "step" : undefined}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
    </div>
  );
}
