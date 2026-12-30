"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Callout, PageHeader, type AcademyCode } from "@/shared/ui";
import { isInIframe } from "@/shared/student-center";
import { StepIndicator } from "./StepIndicator";
import type { SimulatorStepItem } from "./types";

const subscribeNoop = () => () => {};

function getOpenedOutsideIframe(): boolean {
  try {
    return !isInIframe();
  } catch {
    return true;
  }
}

export interface SimulatorShellProps {
  simulatorName: string;
  academyLabel?: string;
  academy?: AcademyCode;
  caseTitle?: string;
  openInNewTabHref?: string;
  steps?: SimulatorStepItem[];
  stepsAriaLabel?: string;
  showStandaloneWarning?: boolean;
  children: ReactNode;
}

export function SimulatorShell({
  simulatorName,
  academyLabel,
  academy,
  caseTitle,
  openInNewTabHref,
  steps,
  stepsAriaLabel,
  showStandaloneWarning = true,
  children,
}: SimulatorShellProps) {
  const openedOutsideIframe = useSyncExternalStore(
    subscribeNoop,
    getOpenedOutsideIframe,
    () => false
  );

  return (
    <div className="ioda-container">
      <PageHeader
        simulatorName={simulatorName}
        academyLabel={academyLabel}
        academy={academy}
        caseTitle={caseTitle}
        openInNewTabHref={openInNewTabHref}
      />

      {showStandaloneWarning && openedOutsideIframe ? (
        <Callout tone="warning" title="Dibuka di luar Student Center">
          Hasil pengerjaan tidak bisa disimpan otomatis saat halaman ini dibuka
          di tab baru. Jika kamu ingin nilai tersimpan, buka kembali simulator
          ini melalui Student Center.
        </Callout>
      ) : null}

      {steps && steps.length > 0 ? (
        <StepIndicator steps={steps} ariaLabel={stepsAriaLabel} />
      ) : null}

      {children}
    </div>
  );
}