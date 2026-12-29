"use client";

import { Badge } from "@/shared/ui";
import type { PayrollSopCard, PayrollTicket } from "../types";
import { getShortTicketLabel } from "../workspace";
import styles from "../styles/payroll.module.css";

export interface SopContentProps {
  periodLabel: string;
  sopCards: ReadonlyArray<PayrollSopCard>;
  tickets: ReadonlyArray<PayrollTicket>;
}

/**
 * Menampilkan seluruh kartu rumus Kebijakan & SOP (verbatim dari Data Acuan)
 * serta dasar aturan per langkah dalam bentuk stacked cards agar bebas
 * horizontal scroll di dalam drawer pada desktop maupun mobile.
 */
export function SopContent({
  periodLabel,
  sopCards,
  tickets,
}: SopContentProps) {
  return (
    <div className={styles.columnStack}>
      <div className={styles.periodTitleRow}>
        <Badge tone="brand">Berlaku: {periodLabel}</Badge>
        <Badge tone="warning">Data Contoh</Badge>
      </div>

      {sopCards.map((card) => (
        <article key={`${card.caseId}-${card.order}`} className={styles.sopCard}>
          <div className={styles.sopFormulaCol}>
            <h3 className={styles.cardTitle}>
              {card.order}. {card.title}
            </h3>
            <ul className={styles.sopList}>
              {card.formulas.map((line) => (
                <li key={line} className={styles.bodyText}>
                  {line}
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.sopExampleCol}>
            <p className={styles.overlineText}>Contoh hitung</p>
            <p className={styles.bodyText}>{card.examplePrompt}</p>
            <ul className={styles.sopExampleSteps}>
              {card.exampleSteps.map((stepLine, idx) => {
                const isAnswer = idx === card.exampleSteps.length - 1;
                return (
                  <li
                    key={`${card.order}-${idx}`}
                    className={
                      isAnswer
                        ? `${styles.monoText} ${styles.sopAnswerLine}`
                        : styles.monoText
                    }
                  >
                    {stepLine}
                  </li>
                );
              })}
            </ul>
          </div>
        </article>
      ))}

      <section
        className={styles.card}
        aria-labelledby="payroll-sop-rules-heading"
      >
        <div className={styles.cardHeader}>
          <h3 id="payroll-sop-rules-heading" className={styles.cardTitle}>
            Dasar aturan per langkah
          </h3>
          <Badge tone="neutral">{tickets.length} langkah hitung</Badge>
        </div>

        <ul className={styles.stackedCardList}>
          {tickets.map((ticket) => (
            <li
              key={`${ticket.caseId}|${ticket.ticketCode}`}
              className={styles.stackedCard}
            >
              <div className={styles.cardHeader}>
                <span className={styles.cellTitle}>
                  {getShortTicketLabel(ticket)}
                </span>
                <Badge tone="neutral">
                  <span className={styles.monoText}>{ticket.ticketCode}</span>
                </Badge>
              </div>
              <p className={styles.bodyText}>{ticket.hintRegulation}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
