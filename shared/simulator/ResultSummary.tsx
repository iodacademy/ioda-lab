"use client";

import { useId, type ReactNode } from "react";
import { Button, Callout } from "@/shared/ui";
import type { SimulatorResultPayload } from "./types";

interface FormattedMistake {
  title?: string;
  message: string;
}

function formatMistake(item: unknown): FormattedMistake {
  if (typeof item === "string") {
    return { message: item };
  }

  if (typeof item === "object" && item !== null) {
    const record = item as Record<string, unknown>;
    const step =
      typeof record.stepId === "string"
        ? record.stepId
        : typeof record.step === "string"
          ? record.step
          : undefined;
    const label =
      typeof record.label === "string"
        ? record.label
        : typeof record.fieldId === "string"
          ? record.fieldId
          : typeof record.field === "string"
            ? record.field
            : undefined;
    const title = [step, label].filter(Boolean).join(" — ") || undefined;
    const message =
      typeof record.message === "string"
        ? record.message
        : "Isian belum tepat pada percobaan pertama.";

    return { title, message };
  }

  return { message: "Isian belum tepat pada percobaan pertama." };
}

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

export interface ResultSummaryProps {
  result: SimulatorResultPayload;
  caseTitle?: string;
  heading?: string;
  downloadActions?: ReactNode;
  onSave?: () => void;
  onRestart?: () => void;
  isSaving?: boolean;
  isSaved?: boolean;
  disableSave?: boolean;
  saveError?: string;
}

export function ResultSummary({
  result,
  caseTitle,
  heading = "Hasil pengerjaan",
  downloadActions,
  onSave,
  onRestart,
  isSaving = false,
  isSaved = false,
  disableSave = false,
  saveError,
}: ResultSummaryProps) {
  const headingId = useId();
  const formattedMistakes = result.mistakes.map(formatMistake);

  return (
    <section className="ioda-card" aria-labelledby={headingId}>
      <div className="ioda-card__header">
        <div className="ioda-card__meta">
          <h2 id={headingId} className="ioda-card__title">
            {heading}
          </h2>
          {caseTitle ? (
            <p className="ioda-card__subtitle">{caseTitle}</p>
          ) : null}
        </div>
        <span className="ioda-card__subtitle">
          {formatSavedAt(result.savedAt)}
        </span>
      </div>

      <div className="ioda-result-stats">
        <div className="ioda-result-score">
          <span className="ioda-result-score__value">{result.score}</span>
          <span className="ioda-result-score__label">
            Skor percobaan pertama (0–100)
          </span>
        </div>

        <div className="ioda-result-meta">
          <span>
            Langkah selesai: <strong>{result.stepsDone}</strong> /{" "}
            {result.stepsTotal}
          </span>
          <span>
            Kesalahan percobaan pertama:{" "}
            <strong>{formattedMistakes.length}</strong>
          </span>
        </div>
      </div>

      {formattedMistakes.length === 0 ? (
        <Callout tone="success" title="Tidak ada kesalahan">
          Semua isian kamu benar sejak percobaan pertama.
        </Callout>
      ) : (
        <div className="ioda-section">
          <h3 className="ioda-card__section-title">
            Ringkasan kesalahan percobaan pertama
          </h3>
          <ul className="ioda-mistake-list">
            {formattedMistakes.map((mistake, index) => (
              <li key={index} className="ioda-mistake-item">
                <i
                  className="fa-solid fa-circle-xmark ioda-mistake-item__icon"
                  aria-hidden="true"
                />
                <div className="ioda-mistake-item__body">
                  {mistake.title ? (
                    <strong className="ioda-mistake-item__title">
                      {mistake.title}
                    </strong>
                  ) : null}
                  <span>{mistake.message}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {saveError ? (
        <Callout tone="danger" title="Gagal menyimpan hasil">
          {saveError}
        </Callout>
      ) : isSaved ? (
        <Callout tone="success" title="Hasil tersimpan">
          Hasil pengerjaan kamu sudah dikirim ke Student Center.
        </Callout>
      ) : null}

      <div className="ioda-action-row">
        {onSave ? (
          <Button
            variant="primary"
            iconClassName="fa-solid fa-floppy-disk"
            onClick={onSave}
            disabled={disableSave || isSaving || isSaved}
          >
            {isSaving
              ? "Menyimpan..."
              : isSaved
                ? "Tersimpan"
                : "Simpan hasil"}
          </Button>
        ) : null}

        {downloadActions}

        {onRestart ? (
          <Button
            variant="secondary"
            iconClassName="fa-solid fa-rotate-right"
            onClick={onRestart}
          >
            Mulai ulang
          </Button>
        ) : null}
      </div>
    </section>
  );
}