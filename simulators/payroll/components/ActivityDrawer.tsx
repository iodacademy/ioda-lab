"use client";

import type { PayrollActivityItem } from "../types";
import { SideDrawer } from "./SideDrawer";
import styles from "../styles/payroll.module.css";

export interface ActivityDrawerProps {
  open: boolean;
  documentNumber: string;
  periodLabel: string;
  items: ReadonlyArray<PayrollActivityItem>;
  onClose: () => void;
}

export function ActivityDrawer({
  open,
  documentNumber,
  periodLabel,
  items,
  onClose,
}: ActivityDrawerProps) {
  return (
    <SideDrawer
      open={open}
      title={`Aktivitas ${documentNumber}`}
      subtitle={`Jejak audit Payroll Run ${periodLabel}. Tercatat otomatis oleh sistem.`}
      onClose={onClose}
    >
      <ul className={styles.activityList}>
        {items.map((item, idx) => (
          <li key={`${item.timestampLabel}-${idx}`} className={styles.activityItem}>
            <span className={`${styles.captionText} ${styles.monoText}`}>
              {item.timestampLabel}
            </span>
            <div className={styles.activityContent}>
              <strong className={styles.cellTitle}>{item.actor}</strong>
              <p className={styles.bodyText}>{item.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </SideDrawer>
  );
}
