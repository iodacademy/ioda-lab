"use client";

import { useRef, useState } from "react";
import { Button, Callout } from "@/shared/ui";
import { COMPANY_INFO } from "../constants";
import type { Participant } from "../types";
import { SideDrawer } from "./SideDrawer";
import { useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export interface ProfileDrawerProps {
  open: boolean;
  participant: Participant;
  onLogout: (clearProgress: boolean) => void;
  onClose: () => void;
}

export interface ProfileInfoRow {
  label: string;
  value: string;
}

export function buildProfileRows(participant: Participant): ProfileInfoRow[] {
  return [
    { label: "Nama", value: participant.nama },
    { label: "Program", value: participant.program },
    { label: "Kelas", value: participant.kelas },
    { label: "Peran di sistem", value: COMPANY_INFO.role },
  ];
}

/**
 * Drawer Profil peserta & tindakan Keluar sesuai PRD revisi 3.1 (L329)
 * dan Prototype v6 (app.js:526–527).
 * - Opsi hapus progres lokal bersifat opsional dan default TIDAK dicentang.
 * - Konfirmasi keluar memakai dialog terpisah dengan `captureEscape: true`
 *   agar Escape pertama hanya menutup dialog konfirmasi.
 */
export function ProfileDrawer({
  open,
  participant,
  onLogout,
  onClose,
}: ProfileDrawerProps) {
  const [clearProgress, setClearProgress] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const confirmPanelRef = useRef<HTMLDivElement>(null);
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useDialogFocus({
    open: confirmOpen,
    containerRef: confirmPanelRef,
    initialFocusRef: cancelBtnRef,
    onClose: () => setConfirmOpen(false),
    captureEscape: true,
  });

  const rows = buildProfileRows(participant);

  const handleCloseDrawer = () => {
    setConfirmOpen(false);
    setClearProgress(false);
    onClose();
  };

  const handleConfirmLogout = () => {
    const shouldClear = clearProgress;
    setConfirmOpen(false);
    setClearProgress(false);
    onLogout(shouldClear);
  };

  return (
    <>
      <SideDrawer
        open={open}
        title="Profil peserta"
        subtitle="Identitas peserta pada perangkat ini."
        onClose={handleCloseDrawer}
      >
        <div className={styles.columnStack}>
          <dl className={styles.metaList}>
            {rows.map((row) => (
              <div key={row.label} className={styles.metaRow}>
                <dt className={styles.metaTerm}>{row.label}</dt>
                <dd className={styles.metaValue}>{row.value}</dd>
              </div>
            ))}
          </dl>

          <Callout tone="info" title="Penyimpanan lokal">
            Progres latihan tersimpan di perangkat ini. Hasil dikirim ke Student
            Center hanya jika kamu memilihnya di akhir periode.
          </Callout>

          <label className={styles.profileCheckboxLabel}>
            <input
              type="checkbox"
              className={styles.profileCheckbox}
              checked={clearProgress}
              onChange={(event) => setClearProgress(event.target.checked)}
            />
            <span>
              Hapus juga progres latihan di perangkat ini (untuk peserta lain
              yang memakai perangkat yang sama)
            </span>
          </label>

          <div className={styles.profileActions}>
            <Button
              variant={clearProgress ? "danger" : "secondary"}
              iconClassName="fa-solid fa-right-from-bracket"
              onClick={() => setConfirmOpen(true)}
            >
              Keluar
            </Button>
          </div>
        </div>
      </SideDrawer>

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
            aria-labelledby="payroll-logout-title"
            className={styles.modalPanel}
          >
            <h2 id="payroll-logout-title" className={styles.sectionHeading}>
              Keluar dari ruang latihan?
            </h2>
            <p className={styles.bodyText}>
              {clearProgress
                ? "Identitas peserta dan seluruh progres latihan Payroll di perangkat ini akan dihapus. Semua kasus akan kembali terkunci kecuali Demo. Data simulator lain tidak terpengaruh."
                : "Kamu akan kembali ke halaman masuk. Progres latihan Payroll di perangkat ini tetap tersimpan."}
            </p>
            <div className={styles.modalActions}>
              <button
                ref={cancelBtnRef}
                type="button"
                className="ioda-btn ioda-btn--secondary"
                onClick={() => setConfirmOpen(false)}
              >
                <span>Batal</span>
              </button>
              <Button
                variant={clearProgress ? "danger" : "primary"}
                iconClassName="fa-solid fa-right-from-bracket"
                onClick={handleConfirmLogout}
              >
                Ya, keluar
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
