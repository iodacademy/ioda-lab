import Link from "next/link";
import type { SimulatorStepItem } from "./types";

export interface StepIndicatorProps {
  steps: SimulatorStepItem[];
  ariaLabel?: string;
}

export function StepIndicator({
  steps,
  ariaLabel = "Langkah simulator",
}: StepIndicatorProps) {
  return (
    <nav aria-label={ariaLabel}>
      <ol className="ioda-steps">
        {steps.map((step) => {
          const icon =
            step.status === "done"
              ? "fa-solid fa-check"
              : step.status === "locked"
                ? "fa-solid fa-lock"
                : null;

          const className = `ioda-step ioda-step--${step.status}`;

          if (step.status === "locked") {
            return (
              <li key={step.id}>
                <span className={className} aria-disabled="true">
                  {icon ? <i className={icon} aria-hidden="true" /> : null}
                  <span>
                    {step.number}. {step.label}
                  </span>
                </span>
              </li>
            );
          }

          return (
            <li key={step.id}>
              <Link
                href={step.href}
                className={className}
                aria-current={step.status === "active" ? "step" : undefined}
              >
                {icon ? <i className={icon} aria-hidden="true" /> : null}
                <span>
                  {step.number}. {step.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}