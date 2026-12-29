"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/shared/ui";
import { isTopmostDialog, popDialog, pushDialog } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export interface SideDrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((element) => {
    if (element.hasAttribute("disabled")) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

/**
 * Panel samping kanan lokal Payroll mengikuti token docs/design.md.
 * - Menyimpan `onClose` di ref agar re-render parent tidak mengulang effect fokus.
 * - Memasang focus trap untuk Tab / Shift+Tab karena menggunakan `aria-modal="true"`.
 * - Mendukung penutupan via tombol Tutup, klik backdrop, dan tombol Escape,
 *   lalu mengembalikan fokus ke elemen pemicu sebelumnya.
 */
export function SideDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: SideDrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const dialogId = Symbol("payroll-drawer");
    pushDialog(dialogId);

    const trigger = document.activeElement;
    previousFocusRef.current = trigger instanceof HTMLElement ? trigger : null;
    panelRef.current?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostDialog(dialogId)) return;

      if (event.key === "Escape") {
        if (event.defaultPrevented || event.repeat) return;
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;

      const focusables = getFocusableElements(panel);
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || active === panel || !panel.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      popDialog(dialogId);
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      if (previous && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className={styles.drawerBackdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCloseRef.current();
        }
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={styles.drawerPanel}
      >
        <div className={styles.drawerHeader}>
          <div className={styles.heroMeta}>
            <h2 className={styles.sectionHeading}>{title}</h2>
            {subtitle ? <p className={styles.captionText}>{subtitle}</p> : null}
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconClassName="fa-solid fa-xmark"
            aria-label={`Tutup ${title}`}
            onClick={() => onCloseRef.current()}
          >
            Tutup
          </Button>
        </div>

        <div className={styles.drawerBody}>{children}</div>
      </div>
    </div>
  );
}
