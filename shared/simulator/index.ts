export {
  CaseSelector,
  type CaseSelectorProps,
  type SimulatorCaseItem,
} from "./CaseSelector";
export {
  LastResultCard,
  type LastResultCardProps,
} from "./LastResultCard";
export {
  ResultSummary,
  type ResultSummaryProps,
} from "./ResultSummary";
export {
  buildResultPayload,
  calculateFirstAttemptScore,
  collectMistakes,
  recordFieldAttempt,
  type FieldAttempt,
  type FieldAttemptMap,
  type SimulatorMistake,
} from "./scoring";
export {
  SimulatorShell,
  type SimulatorShellProps,
} from "./SimulatorShell";
export { createSimulatorStorage, type SimulatorStorage } from "./storage";
export { StepIndicator, type StepIndicatorProps } from "./StepIndicator";
export {
  useStudentCenterBridge,
  type UseStudentCenterBridgeOptions,
  type UseStudentCenterBridgeReturn,
} from "./useStudentCenterBridge";
export type {
  SimulatorResultPayload,
  SimulatorStepItem,
  SimulatorStepStatus,
} from "./types";