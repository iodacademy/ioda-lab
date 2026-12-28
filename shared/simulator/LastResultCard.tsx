"use client";

import { useId } from "react";
import { Badge, Button } from "@/shared/ui";
import type { SimulatorResultPayload } from "./types";

function formatSavedAt(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export interface LastResultCardProps {
  result: SimulatorResultPayload;
  caseTitle?: string;
  onRestart?: () => void;
  onReset?: () => void;
  disableReset?: boolean;
}

export function LastResultCard({
  result,
  caseTitle,
  onRestart,
  onReset,
  disableReset = false,
}: LastResultCardProps) {
  const headingId = useId();

  return (
    <section className="ioda-card" aria-labelledby={headingId}>
      <div className="ioda-card__header">
        <div className="ioda-card__meta">
          <div className="ioda-case-card__badges">
            <Badge tone="info">Hasil terakhir</Badge>
          </div>
          <h2 id={headingId} className="ioda-card__title">
            {caseTitle ?? result.caseId}
          </h2>
          <p className="ioda-card__subtitle">
            Disimpan pada {formatSavedAt(result.savedAt)}
          </p>
        </div>

        <div className="ioda-result-score">
          <span className="ioda-result-score__value">{result.score}</span>
          <span className="ioda-result-score__label">Skor</span>
        </div>
      </div>

      <div className="ioda-result-meta">
        <span>
          Langkah selesai: <strong>{result.stepsDone}</strong> /{" "}
          {result.stepsTotal}
        </span>
        <span>
          Kesalahan percobaan pertama:{" "}
          <strong>{result.mistakes.length}</strong>
        </span>
      </div>

      {onRestart || onReset ? (
        <div className="ioda-action-row">
          {onRestart ? (
            <Button
              variant="secondary"
              iconClassName="fa-solid fa-rotate-right"
              onClick={onRestart}
            >
              Mulai ulang
            </Button>
          ) : null}

          {onReset ? (
            <Button
              variant="danger"
              iconClassName="fa-solid fa-trash-can"
              onClick={onReset}
              disabled={disableReset}
            >
              Reset
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}