import { useSyncExternalStore } from "react";
import { createSimulatorStorage } from "@/shared/simulator";
import {
  CASE_STORAGE_KEY_PREFIX,
  META_STORAGE_KEY,
  PROGRAM_OPTIONS,
  SCHEMA_VERSION,
  SIMULATOR_ID,
} from "./constants";
import { PAYROLL_PERIODS } from "./data/cases";
import type {
  Participant,
  PayrollMetaState,
  PayrollPeriod,
  PayrollPeriodStatus,
  PayrollPeriodWithStatus,
  PayrollProgressSummary,
  ProgramOption,
} from "./types";

export const payrollStorage = createSimulatorStorage(SIMULATOR_ID);
const FULL_META_KEY = `${payrollStorage.prefix}${META_STORAGE_KEY}`;

const resetListeners = new Set<() => void>();

export function subscribePayrollReset(listener: () => void): () => void {
  resetListeners.add(listener);
  return () => {
    resetListeners.delete(listener);
  };
}

let cachedMeta: PayrollMetaState | null = null;
const metaListeners = new Set<() => void>();

function notifyMetaListeners(): void {
  for (const listener of metaListeners) {
    listener();
  }
}

const STATUS_LABELS: Record<PayrollPeriodStatus, string> = {
  open: "Terbuka",
  locked: "Terkunci",
  done: "Selesai",
};

function isProgramOption(value: unknown): value is ProgramOption {
  return (
    typeof value === "string" &&
    PROGRAM_OPTIONS.includes(value as ProgramOption)
  );
}

function normalizeParticipant(raw: unknown): Participant | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  const nama = typeof candidate.nama === "string" ? candidate.nama.trim() : "";
  const kelas =
    typeof candidate.kelas === "string" ? candidate.kelas.trim() : "";
  const program = candidate.program;

  const letterCount = nama.replace(/[^a-zA-ZÀ-ÿ]/g, "").length;
  if (letterCount < 3 || kelas.length === 0 || !isProgramOption(program)) {
    return null;
  }

  return { nama, program, kelas };
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

export function createDefaultMeta(): PayrollMetaState {
  return {
    schemaVersion: SCHEMA_VERSION,
    participant: null,
    demoReviewed: false,
    publishedCaseIds: [],
    unlockedCaseIds: [],
    submittedCaseIds: [],
    lastCaseId: null,
    updatedAt: null,
  };
}

export function loadPayrollMeta(): PayrollMetaState {
  const fallback = createDefaultMeta();
  const raw = payrollStorage.get<unknown>(META_STORAGE_KEY, null);
  if (!raw || typeof raw !== "object") return fallback;

  const data = raw as Record<string, unknown>;
  return {
    schemaVersion: SCHEMA_VERSION,
    participant: normalizeParticipant(data.participant),
    demoReviewed: Boolean(data.demoReviewed),
    publishedCaseIds: normalizeStringArray(data.publishedCaseIds),
    unlockedCaseIds: normalizeStringArray(data.unlockedCaseIds),
    submittedCaseIds: normalizeStringArray(data.submittedCaseIds),
    lastCaseId: typeof data.lastCaseId === "string" ? data.lastCaseId : null,
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null,
  };
}

export function savePayrollMeta(meta: PayrollMetaState): PayrollMetaState {
  const next: PayrollMetaState = {
    ...meta,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
  payrollStorage.set(META_STORAGE_KEY, next);
  cachedMeta = next;
  notifyMetaListeners();
  return next;
}

function getPayrollMetaSnapshot(): PayrollMetaState {
  if (cachedMeta === null) {
    cachedMeta = loadPayrollMeta();
  }
  return cachedMeta;
}

function getPayrollMetaServerSnapshot(): PayrollMetaState | null {
  return null;
}

function subscribePayrollMeta(listener: () => void): () => void {
  metaListeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === FULL_META_KEY) {
      cachedMeta = loadPayrollMeta();
      listener();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    metaListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

/**
 * Hook SSR-safe untuk membaca metadata Payroll dari localStorage (prefix payroll:).
 * Mengembalikan null saat render server & hidrasi awal agar tidak terjadi mismatch.
 */
export function usePayrollMeta(): PayrollMetaState | null {
  return useSyncExternalStore(
    subscribePayrollMeta,
    getPayrollMetaSnapshot,
    getPayrollMetaServerSnapshot
  );
}

export function saveParticipant(participant: Participant): PayrollMetaState {
  const current = loadPayrollMeta();
  return savePayrollMeta({
    ...current,
    participant: {
      nama: participant.nama.trim(),
      program: participant.program,
      kelas: participant.kelas.trim(),
    },
  });
}

function clearPayrollCaseKeys(): void {
  for (const period of PAYROLL_PERIODS) {
    payrollStorage.remove(`${CASE_STORAGE_KEY_PREFIX}${period.caseId}`);
  }
  for (const listener of resetListeners) {
    listener();
  }
}

/**
 * Reset progres simulasi saja.
 * Identitas peserta (nama, program, kelas) tetap dipertahankan sesuai PRD revisi 3.1.
 * Key progres per kasus (payroll:case:*) juga dibersihkan jika kelak sudah tersimpan.
 */
export function resetSimulationProgress(): PayrollMetaState {
  const current = loadPayrollMeta();
  clearPayrollCaseKeys();
  return savePayrollMeta({
    schemaVersion: SCHEMA_VERSION,
    participant: current.participant,
    demoReviewed: false,
    publishedCaseIds: [],
    unlockedCaseIds: [],
    submittedCaseIds: [],
    lastCaseId: null,
    updatedAt: new Date().toISOString(),
  });
}

/**
 * Mengeluarkan peserta aktif dari sesi lokal (`participant = null`) sesuai PRD 3.1 (L329).
 * - `clearProgress: false` (bawaan): hanya menghapus identitas sesi; seluruh progres
 *   periode (`payroll:case:*` dan status di `payroll:meta`) tetap tersimpan.
 * - `clearProgress: true`: menghapus seluruh progres simulasi ber-prefix `payroll:`
 *   (termasuk cache memori via `resetListeners`) sekaligus mengosongkan `participant`.
 * Tidak menyentuh data simulator lain atau key di luar namespace `payroll:`.
 */
export function logoutParticipant(
  options: { clearProgress?: boolean } = {}
): PayrollMetaState {
  if (options.clearProgress) {
    clearPayrollCaseKeys();
    return savePayrollMeta(createDefaultMeta());
  }

  const current = loadPayrollMeta();
  return savePayrollMeta({
    ...current,
    participant: null,
  });
}

function getNextCaseId(
  caseId: string,
  allPeriods: ReadonlyArray<PayrollPeriod>
): string | null {
  const current = allPeriods.find((item) => item.caseId === caseId);
  if (!current || current.kind === "demo") return null;
  const next = allPeriods.find((item) => item.orderNo === current.orderNo + 1);
  return next ? next.caseId : null;
}

/**
 * Memperbarui metadata saat periode dikunci dan dipublikasikan:
 * - Menandai periode saat ini sebagai terpublikasi.
 * - Membuka periode berikutnya secara permanen (tetap terbuka walau periode ini diulang).
 */
export function applyPublishToMeta(
  meta: PayrollMetaState,
  caseId: string,
  allPeriods: ReadonlyArray<PayrollPeriod> = PAYROLL_PERIODS
): PayrollMetaState {
  const current = allPeriods.find((item) => item.caseId === caseId);
  if (!current || current.kind === "demo") return meta;

  const nextCaseId = getNextCaseId(caseId, allPeriods);
  const publishedCaseIds = meta.publishedCaseIds.includes(caseId)
    ? meta.publishedCaseIds
    : [...meta.publishedCaseIds, caseId];
  const unlockedCaseIds =
    nextCaseId && !meta.unlockedCaseIds.includes(nextCaseId)
      ? [...meta.unlockedCaseIds, nextCaseId]
      : meta.unlockedCaseIds;

  return {
    ...meta,
    publishedCaseIds,
    unlockedCaseIds,
  };
}

/**
 * Memperbarui metadata saat peserta memilih "Tidak, ulangi periode" (PRD 3.1 QA-24):
 * - Menghapus status terpublikasi dan terkirim untuk periode yang diulang.
 * - Menjaga periode berikutnya tetap terbuka (termasuk kompatibilitas data localStorage lama
 *   yang belum memiliki `unlockedCaseIds`).
 */
export function applyRepeatPeriodToMeta(
  meta: PayrollMetaState,
  caseId: string,
  allPeriods: ReadonlyArray<PayrollPeriod> = PAYROLL_PERIODS
): PayrollMetaState {
  const current = allPeriods.find((item) => item.caseId === caseId);
  if (!current || current.kind === "demo") return meta;

  const wasPublished = meta.publishedCaseIds.includes(caseId);
  const nextCaseId = wasPublished ? getNextCaseId(caseId, allPeriods) : null;
  const unlockedCaseIds =
    nextCaseId && !meta.unlockedCaseIds.includes(nextCaseId)
      ? [...meta.unlockedCaseIds, nextCaseId]
      : meta.unlockedCaseIds;

  return {
    ...meta,
    publishedCaseIds: meta.publishedCaseIds.filter((id) => id !== caseId),
    submittedCaseIds: meta.submittedCaseIds.filter((id) => id !== caseId),
    unlockedCaseIds,
  };
}

/**
 * Menandai Demo telah selesai ditinjau agar Kasus 1 terbuka (PRD 3.1 L151, QA-04).
 * Tidak menyentuh daftar publikasi, pembukaan lanjutan, pengiriman hasil, maupun progres kasus.
 */
export function applyFinishDemoToMeta(meta: PayrollMetaState): PayrollMetaState {
  if (meta.demoReviewed) return meta;
  return {
    ...meta,
    demoReviewed: true,
  };
}

export function getFirstName(fullName: string): string {
  const trimmed = fullName.trim();
  if (!trimmed) return "";
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

/**
 * Aturan pembukaan periode berurutan (PRD revisi 3.1 & QA-24):
 * - Demo (orderNo 0): selalu terbuka; menjadi Selesai jika demoReviewed = true.
 * - Kasus 1 (orderNo 1): terbuka setelah Demo selesai ditinjau.
 * - Kasus 2–6 (orderNo >= 2): terbuka setelah kasus sebelumnya dipublikasikan,
 *   dan tetap terbuka meskipun kasus sebelumnya kemudian diulang (`unlockedCaseIds`).
 */
export function getPeriodStatus(
  period: PayrollPeriod,
  meta: PayrollMetaState,
  allPeriods: ReadonlyArray<PayrollPeriod> = PAYROLL_PERIODS
): PayrollPeriodStatus {
  if (period.kind === "demo") {
    return meta.demoReviewed ? "done" : "open";
  }

  if (meta.publishedCaseIds.includes(period.caseId)) {
    return "done";
  }

  if (period.orderNo === 1) {
    return meta.demoReviewed ? "open" : "locked";
  }

  const previous = allPeriods.find((item) => item.orderNo === period.orderNo - 1);
  if (!previous) return "open";

  return meta.unlockedCaseIds.includes(period.caseId) ||
    meta.publishedCaseIds.includes(previous.caseId)
    ? "open"
    : "locked";
}

export function getPeriodsWithStatus(
  meta: PayrollMetaState,
  allPeriods: ReadonlyArray<PayrollPeriod> = PAYROLL_PERIODS
): PayrollPeriodWithStatus[] {
  return [...allPeriods]
    .sort((a, b) => a.orderNo - b.orderNo)
    .map((period) => {
      const status = getPeriodStatus(period, meta, allPeriods);
      return {
        ...period,
        status,
        statusLabel: STATUS_LABELS[status],
      };
    });
}

export function getProgressSummary(
  meta: PayrollMetaState,
  allPeriods: ReadonlyArray<PayrollPeriod> = PAYROLL_PERIODS
): PayrollProgressSummary {
  const periods = getPeriodsWithStatus(meta, allPeriods);
  const demo = periods.find((item) => item.kind === "demo");
  const openCount = periods.filter((item) => item.status === "open").length;
  const lockedCount = periods.filter((item) => item.status === "locked").length;
  const doneCount = periods.filter((item) => item.status === "done").length;
  const gradedCases = periods.filter((item) => item.isGraded);
  const gradedDoneCount = gradedCases.filter(
    (item) => item.status === "done"
  ).length;
  const nextActionPeriod =
    periods.find((item) => item.status === "open") ?? null;

  return {
    totalPeriods: periods.length,
    totalGradedCases: gradedCases.length,
    demoStatus: demo?.status ?? "open",
    openCount,
    lockedCount,
    doneCount,
    gradedDoneCount,
    percentComplete:
      periods.length === 0 ? 0 : Math.round((doneCount / periods.length) * 100),
    nextActionPeriod,
  };
}
