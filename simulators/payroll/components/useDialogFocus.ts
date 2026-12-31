"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/**
 * Tumpukan LIFO global lokal Payroll untuk menentukan dialog/drawer paling atas.
 * Memastikan hanya lapisan paling atas yang memproses tombol Escape dan trap Tab.
 */
const dialogStack: symbol[] = [];

export function pushDialog(id: symbol): void {
  const existing = dialogStack.indexOf(id);
  if (existing !== -1) {
    dialogStack.splice(existing, 1);
  }
  dialogStack.push(id);
}

export function popDialog(id: symbol): void {
  const idx = dialogStack.indexOf(id);
  if (idx !== -1) {
    dialogStack.splice(idx, 1);
  }
}

export function isTopmostDialog(id: symbol): boolean {
  return dialogStack.length > 0 && dialogStack[dialogStack.length - 1] === id;
}

export function hasOpenDialog(): boolean {
  return dialogStack.length > 0;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((element) => {
    if (element.hasAttribute("disabled")) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden";
  });
}

export interface UseDialogFocusOptions {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Tangkap Escape pada fase capture agar modal di atas drawer tidak ikut menutup drawer induk. */
  captureEscape?: boolean;
}

/**
 * Pengelolaan fokus aksesibel untuk modal/dialog lokal Payroll:
 * - Fokus awal masuk ke `initialFocusRef` atau `containerRef`.
 * - Mendaftarkan dialog ke tumpukan LIFO agar hanya lapisan paling atas yang merespons Escape/Tab.
 * - Trap `Tab` dan `Shift+Tab` agar tidak keluar dari modal saat terbuka.
 * - `Escape` menutup modal (menyimpan `onClose` via ref agar re-render tidak mengulang effect).
 * - Mengabaikan `event.repeat` agar satu tahanan tombol Escape tidak menutup dua dialog berturut-turut.
 * - Fokus dikembalikan ke elemen pemicu setelah modal ditutup.
 *
 * Catatan: `SideDrawer.tsx` tetap memakai focus trap miliknya sendiri namun ikut memakai
 * `pushDialog`/`popDialog`/`isTopmostDialog` agar urutan Escape antar-lapisan konsisten.
 */
export function useDialogFocus({
  open,
  containerRef,
  initialFocusRef,
  onClose,
  captureEscape = false,
}: UseDialogFocusOptions): void {
  const onCloseRef = useRef(onClose);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const dialogId = Symbol("payroll-dialog");
    pushDialog(dialogId);

    const trigger = document.activeElement;
    previousFocusRef.current = trigger instanceof HTMLElement ? trigger : null;

    const initialTarget = initialFocusRef?.current ?? containerRef.current;
    initialTarget?.focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isTopmostDialog(dialogId)) return;

      if (event.key === "Escape") {
        if (event.defaultPrevented || event.repeat) return;
        event.preventDefault();
        event.stopPropagation();
        if (captureEscape) {
          event.stopImmediatePropagation();
        }
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const container = containerRef.current;
      if (!container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || active === container || !container.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (active === last || !container.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    window.addEventListener("keydown", handleKeyDown, captureEscape);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, captureEscape);
      popDialog(dialogId);
      const previous = previousFocusRef.current;
      previousFocusRef.current = null;
      if (previous && previous.isConnected) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [open, captureEscape, containerRef, initialFocusRef]);
}
