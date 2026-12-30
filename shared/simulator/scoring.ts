import type { SimulatorResultPayload } from "./types";

export interface SimulatorMistake {
  stepId: string;
  fieldId: string;
  label?: string;
  message: string;
}

export interface FieldAttempt {
  stepId: string;
  fieldId: string;
  firstCorrect: boolean;
  label?: string;
  firstMistakeMessage?: string;
}

export type FieldAttemptMap = Record<string, FieldAttempt>;

function makeAttemptKey(stepId: string, fieldId: string): string {
  return JSON.stringify([stepId, fieldId]);
}

/**
 * Mencatat hasil pengecekan satu isian.
 * Hanya percobaan pertama yang memengaruhi skor; perbaikan setelah salah tidak menimpa hasil awal.
 */
export function recordFieldAttempt(
  attempts: FieldAttemptMap,
  input: {
    stepId: string;
    fieldId: string;
    isCorrect: boolean;
    label?: string;
    mistakeMessage?: string;
  }
): FieldAttemptMap {
  const key = makeAttemptKey(input.stepId, input.fieldId);
  if (Object.prototype.hasOwnProperty.call(attempts, key)) {
    return attempts;
  }

  return {
    ...attempts,
    [key]: {
      stepId: input.stepId,
      fieldId: input.fieldId,
      firstCorrect: input.isCorrect,
      ...(input.label !== undefined ? { label: input.label } : {}),
      ...(!input.isCorrect && input.mistakeMessage !== undefined
        ? { firstMistakeMessage: input.mistakeMessage }
        : {}),
    },
  };
}

/**
 * Menghitung skor persentase (0-100) dari isian yang benar pada percobaan pertama.
 */
export function calculateFirstAttemptScore(
  attempts: FieldAttemptMap,
  totalFields?: number
): number {
  const list = Object.values(attempts);
  const denominator = totalFields ?? list.length;
  if (denominator <= 0) return 0;

  const correctCount = list.filter((item) => item.firstCorrect).length;
  const rawScore = Math.round((correctCount / denominator) * 100);
  return Math.max(0, Math.min(100, rawScore));
}

/**
 * Mengumpulkan daftar kesalahan dari isian yang salah pada percobaan pertama.
 */
export function collectMistakes(attempts: FieldAttemptMap): SimulatorMistake[] {
  return Object.values(attempts)
    .filter((item) => !item.firstCorrect)
    .map((item) => ({
      stepId: item.stepId,
      fieldId: item.fieldId,
      ...(item.label !== undefined ? { label: item.label } : {}),
      message:
        item.firstMistakeMessage ??
        "Isian belum tepat pada percobaan pertama.",
    }));
}

/**
 * Menyusun payload hasil sesuai kontrak SimulatorResultPayload untuk Student Center.
 */
export function buildResultPayload(input: {
  simulatorId: string;
  caseId: string;
  stepsDone: number;
  stepsTotal: number;
  attempts: FieldAttemptMap;
  totalFields?: number;
  detail?: Record<string, unknown>;
  savedAt?: string;
}): SimulatorResultPayload {
  return {
    simulatorId: input.simulatorId,
    caseId: input.caseId,
    score: calculateFirstAttemptScore(input.attempts, input.totalFields),
    stepsDone: input.stepsDone,
    stepsTotal: input.stepsTotal,
    mistakes: collectMistakes(input.attempts),
    detail: input.detail ?? {},
    savedAt: input.savedAt ?? new Date().toISOString(),
  };
}