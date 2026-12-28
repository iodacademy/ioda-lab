"use client";

import { useId } from "react";
import { Badge, type BadgeTone } from "@/shared/ui";

export interface SimulatorCaseItem {
  id: string;
  title: string;
  description?: string;
  meta?: string;
  isSample?: boolean;
  badgeLabel?: string;
  badgeTone?: BadgeTone;
}

export interface CaseSelectorProps {
  cases: SimulatorCaseItem[];
  selectedCaseId?: string;
  onSelectCase: (caseId: string) => void;
  heading?: string;
  disabled?: boolean;
}

export function CaseSelector({
  cases,
  selectedCaseId,
  onSelectCase,
  heading = "Pilih kasus",
  disabled = false,
}: CaseSelectorProps) {
  const headingId = useId();

  return (
    <section className="ioda-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="ioda-section-title">
        {heading}
      </h2>

      <div className="ioda-grid">
        {cases.map((item) => {
          const isSelected = item.id === selectedCaseId;
          const showTop = Boolean(
            item.meta || item.isSample || item.badgeLabel
          );

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => onSelectCase(item.id)}
              className={`ioda-case-card${
                isSelected ? " ioda-case-card--selected" : ""
              }`}
            >
              {showTop ? (
                <div className="ioda-case-card__top">
                  <span className="ioda-case-card__meta">
                    {item.meta ?? ""}
                  </span>
                  <div className="ioda-case-card__badges">
                    {item.isSample ? (
                      <Badge tone="warning">Data contoh</Badge>
                    ) : null}
                    {item.badgeLabel ? (
                      <Badge tone={item.badgeTone ?? "neutral"}>
                        {item.badgeLabel}
                      </Badge>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <span className="ioda-case-card__title">{item.title}</span>
              {item.description ? (
                <span className="ioda-case-card__desc">
                  {item.description}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </section>
  );
}