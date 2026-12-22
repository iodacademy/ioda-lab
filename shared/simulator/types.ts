export interface SimulatorResultPayload {
  simulatorId: string;
  caseId: string;
  score: number;
  stepsDone: number;
  stepsTotal: number;
  mistakes: unknown[];
  detail: Record<string, unknown>;
  savedAt: string;
}

export type SimulatorStepStatus = "locked" | "active" | "done";

export interface SimulatorStepItem {
  id: string;
  number: number;
  label: string;
  href: string;
  status: SimulatorStepStatus;
}