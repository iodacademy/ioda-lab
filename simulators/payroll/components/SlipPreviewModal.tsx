"use client";

import { useMemo, useRef, useState } from "react";
import { Badge, Button } from "@/shared/ui";
import { buildSlipViewData } from "../export-helpers";
import { formatRupiahId } from "../format";
import { useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export interface SlipPreviewModalProps {
  open: boolean;
  caseId: string;
  initialEmpId?: string | null;
  onClose: () => void;
}

function formatSlipAmount(amount: number): string {
  if (amount < 0) return `(${formatRupiahId(Math.abs(amount))})`;
  return formatRupiahId(amount);
}

/**
 * Modal pratinjau slip gaji per karyawan dari helper resmi `buildSlipViewData()`
 * dan `terbilang()`. Tanpa dependency PDF eksternal.
 */
export function SlipPreviewModal({
  open,
  caseId,
  initialEmpId = null,
  onClose,
}: SlipPreviewModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const slipData = useMemo(() => {
    if (!open) return null;
    try {
      return buildSlipViewData(caseId);
    } catch {
      return null;
    }
  }, [open, caseId]);

  const [selectedEmpId, setSelectedEmpId] = useState<string>("");

  useDialogFocus({
    open: Boolean(open && slipData),
    containerRef: overlayRef,
    initialFocusRef: closeBtnRef,
    onClose,
    captureEscape: true,
  });

  if (!open || !slipData || slipData.slips.length === 0) return null;

  const activeSlip =
    slipData.slips.find((s) => s.empId === selectedEmpId) ??
    slipData.slips.find((s) => s.empId === initialEmpId) ??
    slipData.slips[0];

  return (
    <div
      ref={overlayRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau slip gaji ${slipData.periodLabel}`}
      className={styles.viewerOverlay}
    >
      <div className={styles.viewerToolbar}>
        <button
          ref={closeBtnRef}
          type="button"
          className="ioda-btn ioda-btn--secondary ioda-btn--sm"
          onClick={onClose}
        >
          <i className="fa-solid fa-arrow-left ioda-btn__icon" aria-hidden="true" />
          <span>Kembali</span>
        </button>

        <Badge tone="brand">Slip gaji</Badge>

        <div className={styles.viewerTitleWrap}>
          <strong className={styles.cellTitle}>
            Slip gaji {slipData.periodLabel}
          </strong>
          <span className={styles.captionText}>
            {slipData.slips.length} karyawan · Pratinjau HTML · Data Contoh
          </span>
        </div>

        <Button
          variant="secondary"
          size="sm"
          iconClassName="fa-solid fa-file-pdf"
          disabled
          title="Unduhan file PDF menunggu persetujuan dependency jspdf dari Ilma."
        >
          Unduh PDF (segera)
        </Button>
      </div>

      <div className={styles.viewerBody}>
        <div className={styles.slipModalInner}>
          <div
            className={styles.slipEmployeeTabs}
            role="tablist"
            aria-label="Pilih karyawan untuk pratinjau slip gaji"
          >
            {slipData.slips.map((slip) => {
              const isSelected = slip.empId === activeSlip.empId;
              return (
                <button
                  key={slip.empId}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`${styles.tabBtn} ${
                    isSelected ? styles.tabBtnActive : ""
                  }`}
                  onClick={() => setSelectedEmpId(slip.empId)}
                >
                  {slip.employeeName}
                </button>
              );
            })}
          </div>

          <article
            className={styles.slipModalSheet}
            aria-label={`Slip gaji ${activeSlip.employeeName}`}
          >
            <header className={styles.docLetterhead}>
              <div className={styles.slipModalBrand}>
                <div className={styles.docBrandRow}>
                  <div className={styles.docLogoMark} aria-hidden="true">
                    IMN
                  </div>
                  <div>
                    <strong className={styles.cardTitle}>
                      {activeSlip.companyName}
                    </strong>
                    <p className={styles.captionText}>
                      {activeSlip.companyLocation}
                    </p>
                  </div>
                </div>
                <div className={styles.slipModalTitleBlock}>
                  <h2 className={styles.sectionHeading}>SLIP GAJI</h2>
                  <p className={styles.mutedText}>
                    Periode {activeSlip.periodLabel}
                  </p>
                  <Badge tone="neutral">{activeSlip.confidentialLabel}</Badge>
                </div>
              </div>
            </header>

            <dl className={styles.slipModalInfoGrid}>
              {activeSlip.info.map((item) => (
                <div key={item.label} className={styles.slipModalInfoRow}>
                  <dt className={styles.metaTerm}>{item.label}</dt>
                  <dd className={styles.metaValue}>{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className={styles.slipModalColumns}>
              <div className={styles.slipModalCol}>
                <h3 className={styles.slipModalSectionTitle}>Penghasilan</h3>
                <ul className={styles.slipList}>
                  {activeSlip.earnings.map((row) => (
                    <li key={row.label} className={styles.slipRow}>
                      <span>{row.label}</span>
                      <span className={styles.monoText}>
                        {formatSlipAmount(row.amount)}
                      </span>
                    </li>
                  ))}
                  <li className={`${styles.slipRow} ${styles.slipRowTotal}`}>
                    <span>Total penghasilan</span>
                    <span className={styles.monoText}>
                      {formatSlipAmount(activeSlip.totalEarnings)}
                    </span>
                  </li>
                </ul>
              </div>

              <div className={styles.slipModalCol}>
                <h3 className={styles.slipModalSectionTitle}>Potongan</h3>
                <ul className={styles.slipList}>
                  {activeSlip.deductions.map((row) => (
                    <li key={row.label} className={styles.slipRow}>
                      <span>{row.label}</span>
                      <span className={styles.monoText}>
                        {formatSlipAmount(row.amount)}
                      </span>
                    </li>
                  ))}
                  <li className={`${styles.slipRow} ${styles.slipRowTotal}`}>
                    <span>Total potongan</span>
                    <span className={styles.monoText}>
                      {formatSlipAmount(activeSlip.totalDeductions)}
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            <div className={styles.slipModalThpBanner}>
              <div className={styles.slipModalThpTop}>
                <span className={styles.cardTitle}>Take Home Pay</span>
                <strong className={`${styles.sectionHeading} ${styles.monoText}`}>
                  {formatRupiahId(activeSlip.takeHomePay)}
                </strong>
              </div>
              <p className={styles.captionText}>
                Terbilang: <em>{activeSlip.takeHomePayWords}</em>
              </p>
            </div>

            <div className={styles.slipModalCol}>
              <h3 className={styles.slipModalSectionTitle}>
                Ditanggung perusahaan, tidak mengurangi Take Home Pay
              </h3>
              <ul className={styles.slipList}>
                {activeSlip.employerContributions.map((row) => (
                  <li key={row.label} className={styles.slipRow}>
                    <span>{row.label}</span>
                    <span className={styles.monoText}>
                      {formatSlipAmount(row.amount)}
                    </span>
                  </li>
                ))}
                <li className={`${styles.slipRow} ${styles.slipRowTotal}`}>
                  <span>Penghasilan bruto untuk PPh 21</span>
                  <span className={styles.monoText}>
                    {formatSlipAmount(activeSlip.taxGrossIncome)}
                  </span>
                </li>
              </ul>
            </div>

            <footer className={styles.slipModalFooter}>
              <p className={styles.captionText}>{activeSlip.footerNote}</p>
              <p className={styles.captionText}>
                Pembayaran: {slipData.payDateLabel} · Data Contoh untuk latihan
                di Ioda Lab.
              </p>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}
