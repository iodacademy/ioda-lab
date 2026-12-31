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

const cacheSyncListeners = new Set<() => void>();

/**
 * Langganan invalidasi cache kasus ketika terjadi kondisi `partialFailure`
 * (data disk tidak lagi identik dengan cache memori sehingga cache harus dibaca ulang).
 * Terpisah dari `subscribePayrollReset()` agar tidak disalahartikan sebagai reset berhasil.
 */
export function subscribePayrollCacheSync(listener: () => void): () => void {
  cacheSyncListeners.add(listener);
  return () => {
    cacheSyncListeners.delete(listener);
  };
}

function notifyCacheSyncListeners(): void {
  for (const listener of cacheSyncListeners) {
    listener();
  }
}

let cachedMeta: PayrollMetaState | null = null;
const metaListeners = new Set<() => void>();

function notifyMetaListeners(): void {
  for (const listener of metaListeners) {
    listener();
  }
}

export type StorageFailureReason =
  | "unavailable"
  | "write_failed"
  | "delete_failed";

export interface PayrollStorageStatus {
  lastWriteSucceeded: boolean;
  failedWrites: number;
  lastErrorKey: string | null;
  lastErrorReason: StorageFailureReason | null;
  lastErrorMessage: string | null;
  dismissed: boolean;
}

export interface PayrollStorageOperationResult {
  ok: boolean;
  meta: PayrollMetaState;
  failedKeys: string[];
  rolledBack: boolean;
  partialFailure: boolean;
  reason: StorageFailureReason | null;
}

const DEFAULT_STORAGE_STATUS: PayrollStorageStatus = Object.freeze({
  lastWriteSucceeded: true,
  failedWrites: 0,
  lastErrorKey: null,
  lastErrorReason: null,
  lastErrorMessage: null,
  dismissed: false,
});

interface FailedStorageEntry {
  reason: StorageFailureReason;
  message: string;
  isPartialFailure: boolean;
}

let storageStatus: PayrollStorageStatus = DEFAULT_STORAGE_STATUS;
const failedStorageEntries = new Map<string, FailedStorageEntry>();
const storageStatusListeners = new Set<() => void>();

function notifyStorageStatusListeners(): void {
  for (const listener of storageStatusListeners) {
    listener();
  }
}

function getLocalStorageSafely(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function detectStorageFailureReason(): StorageFailureReason {
  return getLocalStorageSafely() ? "write_failed" : "unavailable";
}

function getStorageFailureMessage(reason: StorageFailureReason): string {
  if (reason === "unavailable") {
    return "Penyimpanan lokal (localStorage) tidak tersedia atau diblokir oleh peramban. Progres sementara hanya aktif di memori tab ini dan dapat hilang saat halaman dimuat ulang.";
  }
  if (reason === "delete_failed") {
    return "Gagal menghapus data progres lama dari penyimpanan lokal. Data progres lama dipulihkan dan belum dinyatakan terhapus.";
  }
  return "Gagal menyimpan progres ke penyimpanan lokal (kuota penuh atau akses ditolak oleh peramban). Progres terbaru belum tersimpan di perangkat ini; data lama yang sudah tersimpan tidak dihapus.";
}

function selectActiveFailure(
  preferredKey: string | null = null
): { key: string; entry: FailedStorageEntry } | null {
  if (failedStorageEntries.size === 0) return null;

  // Prioritaskan kegagalan `partialFailure` agar tidak pernah tertimpa error biasa
  // dari kunci lain selama status parsial masih belum diselesaikan.
  let latestPartial: { key: string; entry: FailedStorageEntry } | null = null;
  let latestAny: { key: string; entry: FailedStorageEntry } | null = null;
  for (const [key, entry] of failedStorageEntries) {
    latestAny = { key, entry };
    if (entry.isPartialFailure) {
      latestPartial = { key, entry };
    }
  }
  if (latestPartial) return latestPartial;

  if (preferredKey !== null) {
    const preferred = failedStorageEntries.get(preferredKey);
    if (preferred) {
      return { key: preferredKey, entry: preferred };
    }
  }

  return latestAny;
}

function upsertFailedStorageEntry(
  fullKey: string,
  reason: StorageFailureReason,
  options?: { message?: string; isPartialFailure?: boolean }
): void {
  const existing = failedStorageEntries.get(fullKey);
  const incomingPartial = Boolean(options?.isPartialFailure);
  const keepExistingPartial = Boolean(existing?.isPartialFailure && !incomingPartial);

  const entry: FailedStorageEntry = keepExistingPartial && existing
    ? {
        reason: existing.reason,
        message: existing.message,
        isPartialFailure: true,
      }
    : {
        reason,
        message: options?.message ?? getStorageFailureMessage(reason),
        isPartialFailure: incomingPartial,
      };

  // Hapus lalu masukkan kembali agar urutan insertion selalu menempatkan update terbaru di akhir.
  failedStorageEntries.delete(fullKey);
  failedStorageEntries.set(fullKey, entry);
}

function recordStorageFailure(
  fullKey: string,
  reason: StorageFailureReason,
  options?: { message?: string; isPartialFailure?: boolean }
): void {
  upsertFailedStorageEntry(fullKey, reason, options);
  const active = selectActiveFailure(fullKey);
  if (!active) return;

  storageStatus = {
    lastWriteSucceeded: false,
    failedWrites: storageStatus.failedWrites + 1,
    lastErrorKey: active.key,
    lastErrorReason: active.entry.reason,
    lastErrorMessage: active.entry.message,
    dismissed: false,
  };
  notifyStorageStatusListeners();
}

function recordStorageFailures(
  fullKeys: ReadonlyArray<string>,
  reason: StorageFailureReason,
  options?: { message?: string; isPartialFailure?: boolean }
): void {
  if (fullKeys.length === 0) return;
  for (const fullKey of fullKeys) {
    upsertFailedStorageEntry(fullKey, reason, options);
  }
  const lastKey = fullKeys[fullKeys.length - 1] ?? null;
  const active = selectActiveFailure(lastKey);
  if (!active) return;

  storageStatus = {
    lastWriteSucceeded: false,
    failedWrites: storageStatus.failedWrites + 1,
    lastErrorKey: active.key,
    lastErrorReason: active.entry.reason,
    lastErrorMessage: active.entry.message,
    dismissed: false,
  };
  notifyStorageStatusListeners();
}

function clearResolvedStorageKeys(fullKeys: ReadonlyArray<string>): void {
  let removedAny = false;
  for (const fullKey of fullKeys) {
    if (failedStorageEntries.delete(fullKey)) {
      removedAny = true;
    }
  }

  const active = selectActiveFailure(storageStatus.lastErrorKey);
  if (active === null) {
    if (
      storageStatus.lastWriteSucceeded &&
      storageStatus.lastErrorKey === null &&
      storageStatus.lastErrorMessage === null &&
      !removedAny
    ) {
      return;
    }
    storageStatus = {
      ...storageStatus,
      lastWriteSucceeded: true,
      lastErrorKey: null,
      lastErrorReason: null,
      lastErrorMessage: null,
      dismissed: false,
    };
    notifyStorageStatusListeners();
    return;
  }

  if (
    !storageStatus.lastWriteSucceeded &&
    storageStatus.lastErrorKey === active.key &&
    storageStatus.lastErrorReason === active.entry.reason &&
    storageStatus.lastErrorMessage === active.entry.message &&
    !removedAny
  ) {
    return;
  }

  storageStatus = {
    ...storageStatus,
    lastWriteSucceeded: false,
    lastErrorKey: active.key,
    lastErrorReason: active.entry.reason,
    lastErrorMessage: active.entry.message,
  };
  notifyStorageStatusListeners();
}

/**
 * Mencatat hasil penyimpanan `payrollStorage.set()` ke status reaktif lokal Payroll.
 * - Tidak pernah menganggap kegagalan (`ok === false`) sebagai keberhasilan.
 * - Melacak kunci yang gagal agar pesan peringatan tidak hilang prematur sebelum
 *   seluruh kunci yang gagal berhasil ditulis ulang atau dibersihkan.
 */
export function reportStorageWriteResult(fullKey: string, ok: boolean): void {
  if (ok) {
    clearResolvedStorageKeys([fullKey]);
    return;
  }
  recordStorageFailure(fullKey, detectStorageFailureReason());
}

export function getPayrollStorageStatus(): PayrollStorageStatus {
  return storageStatus;
}

export function getLastStorageWriteOk(): boolean {
  return storageStatus.lastWriteSucceeded;
}

export function dismissPayrollStorageError(): void {
  if (storageStatus.dismissed) return;
  storageStatus = {
    ...storageStatus,
    dismissed: true,
  };
  notifyStorageStatusListeners();
}

export function resetPayrollStorageStatus(): void {
  failedStorageEntries.clear();
  storageStatus = DEFAULT_STORAGE_STATUS;
  notifyStorageStatusListeners();
}

function subscribePayrollStorageStatus(listener: () => void): () => void {
  storageStatusListeners.add(listener);
  return () => {
    storageStatusListeners.delete(listener);
  };
}

function getPayrollStorageStatusServerSnapshot(): PayrollStorageStatus {
  return DEFAULT_STORAGE_STATUS;
}

/**
 * Hook SSR-safe untuk memantau kegagalan penulisan localStorage di seluruh halaman Payroll.
 */
export function usePayrollStorageStatus(): PayrollStorageStatus {
  return useSyncExternalStore(
    subscribePayrollStorageStatus,
    getPayrollStorageStatus,
    getPayrollStorageStatusServerSnapshot
  );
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
  const persisted = payrollStorage.set(META_STORAGE_KEY, next);
  reportStorageWriteResult(FULL_META_KEY, persisted);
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

interface CaseSnapshotEntry {
  key: string;
  fullKey: string;
  raw: string;
}

function getPayrollCaseKeyEntries(): Array<{ key: string; fullKey: string }> {
  return PAYROLL_PERIODS.map((period) => {
    const key = `${CASE_STORAGE_KEY_PREFIX}${period.caseId}`;
    return {
      key,
      fullKey: `${payrollStorage.prefix}${key}`,
    };
  });
}

function clearPayrollCaseKeys(
  storage: Storage,
  targetEntries: ReadonlyArray<{ key: string; fullKey: string }>
): {
  deletedEntries: CaseSnapshotEntry[];
  failedKeys: string[];
  reason: StorageFailureReason | null;
} {
  const deletedEntries: CaseSnapshotEntry[] = [];
  const failedKeys: string[] = [];
  let failureReason: StorageFailureReason | null = null;

  for (const { key, fullKey } of targetEntries) {
    let previousRaw: string | null = null;
    try {
      previousRaw = storage.getItem(fullKey);
    } catch {
      failedKeys.push(fullKey);
      failureReason = "unavailable";
      continue;
    }

    // Gunakan helper shared untuk menghapus; karena `remove()` mengembalikan void
    // dan menelan error, verifikasi keberadaan kunci lewat `getItem()`.
    payrollStorage.remove(key);

    try {
      if (storage.getItem(fullKey) !== null) {
        failedKeys.push(fullKey);
        if (failureReason === null) {
          failureReason = "delete_failed";
        }
      } else if (previousRaw !== null) {
        deletedEntries.push({ key, fullKey, raw: previousRaw });
      }
    } catch {
      failedKeys.push(fullKey);
      failureReason = "unavailable";
    }
  }

  return {
    deletedEntries,
    failedKeys,
    reason: failureReason,
  };
}

function executeProgressReset(
  nextMeta: PayrollMetaState,
  currentMeta: PayrollMetaState,
  targetEntries: ReadonlyArray<{ key: string; fullKey: string }> = getPayrollCaseKeyEntries(),
  options: { mode?: "reset" | "repeat" } = {}
): PayrollStorageOperationResult {
  const mode = options.mode ?? "reset";
  const storage = getLocalStorageSafely();
  if (!storage) {
    recordStorageFailure(FULL_META_KEY, "unavailable");
    return {
      ok: false,
      meta: currentMeta,
      failedKeys: [FULL_META_KEY],
      rolledBack: false,
      partialFailure: false,
      reason: "unavailable",
    };
  }

  // Snapshot metadata lama sebelum menulis apa pun agar rollback best-effort bisa dicoba.
  let previousMetaRaw: string | null = null;
  try {
    previousMetaRaw = storage.getItem(FULL_META_KEY);
  } catch {
    recordStorageFailure(FULL_META_KEY, "unavailable");
    return {
      ok: false,
      meta: currentMeta,
      failedKeys: [FULL_META_KEY],
      rolledBack: false,
      partialFailure: false,
      reason: "unavailable",
    };
  }

  const normalizedNext: PayrollMetaState = {
    ...nextMeta,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };

  // Tulis metadata terlebih dahulu: jika gagal, tidak ada key kasus yang dihapus.
  const metaPersisted = payrollStorage.set(META_STORAGE_KEY, normalizedNext);
  if (!metaPersisted) {
    const reason = detectStorageFailureReason();
    recordStorageFailure(FULL_META_KEY, reason);
    return {
      ok: false,
      meta: currentMeta,
      failedKeys: [FULL_META_KEY],
      rolledBack: false,
      partialFailure: false,
      reason,
    };
  }

  // Hapus key kasus target dengan verifikasi baca ulang.
  const { deletedEntries, failedKeys, reason } = clearPayrollCaseKeys(
    storage,
    targetEntries
  );

  if (failedKeys.length > 0) {
    const rollbackFailedKeys: string[] = [];

    // Rollback best-effort untuk key kasus yang sudah terhapus terlebih dahulu.
    for (const entry of deletedEntries) {
      try {
        storage.setItem(entry.fullKey, entry.raw);
        if (storage.getItem(entry.fullKey) !== entry.raw) {
          rollbackFailedKeys.push(entry.fullKey);
        }
      } catch {
        rollbackFailedKeys.push(entry.fullKey);
      }
    }

    // Rollback best-effort metadata lama.
    try {
      if (previousMetaRaw === null) {
        payrollStorage.remove(META_STORAGE_KEY);
        if (storage.getItem(FULL_META_KEY) !== null) {
          rollbackFailedKeys.push(FULL_META_KEY);
        }
      } else {
        storage.setItem(FULL_META_KEY, previousMetaRaw);
        if (storage.getItem(FULL_META_KEY) !== previousMetaRaw) {
          rollbackFailedKeys.push(FULL_META_KEY);
        }
      }
    } catch {
      rollbackFailedKeys.push(FULL_META_KEY);
    }

    const effectiveReason = reason ?? "delete_failed";
    const partialFailure = rollbackFailedKeys.length > 0;
    const message = partialFailure
      ? "Sebagian data progres gagal dihapus atau dipulihkan di penyimpanan lokal. Periksa kembali status periode dan coba muat ulang halaman."
      : effectiveReason === "unavailable"
        ? getStorageFailureMessage("unavailable")
        : getStorageFailureMessage("delete_failed");

    const allFailedKeys = Array.from(
      new Set([...failedKeys, ...rollbackFailedKeys])
    );
    recordStorageFailures(allFailedKeys, effectiveReason, {
      message,
      isPartialFailure: partialFailure,
    });

    if (partialFailure) {
      const actualMeta = loadPayrollMeta();
      cachedMeta = actualMeta;
      // Invalidasi cache kasus agar usePayrollCaseState() & updatePayrollCaseState()
      // membaca kondisi aktual di localStorage dan tidak mengalami split-brain.
      notifyCacheSyncListeners();
      notifyMetaListeners();
      return {
        ok: false,
        meta: actualMeta,
        failedKeys: allFailedKeys,
        rolledBack: false,
        partialFailure: true,
        reason: effectiveReason,
      };
    }

    return {
      ok: false,
      meta: currentMeta,
      failedKeys: allFailedKeys,
      rolledBack: true,
      partialFailure: false,
      reason: effectiveReason,
    };
  }

  // Semua penghapusan key kasus dan penulisan metadata terkonfirmasi berhasil.
  // Bersihkan status error lebih dulu agar listener yang membaca status secara sinkron
  // langsung melihat status terbaru.
  const resolvedKeys = [
    FULL_META_KEY,
    ...targetEntries.map((entry) => entry.fullKey),
  ];
  clearResolvedStorageKeys(resolvedKeys);

  cachedMeta = normalizedNext;
  notifyMetaListeners();
  if (mode === "reset") {
    for (const listener of resetListeners) {
      listener();
    }
  } else {
    // Pada ulangi satu periode, cukup invalidasi cache kasus tanpa memicu reset penuh
    // (yang juga akan mereset state DemoTourProvider).
    notifyCacheSyncListeners();
  }

  return {
    ok: true,
    meta: normalizedNext,
    failedKeys: [],
    rolledBack: false,
    partialFailure: false,
    reason: null,
  };
}

/**
 * Mengulangi satu periode secara aman dengan pola G-43:
 * - Cek ketersediaan `localStorage` dan snapshot metadata lama.
 * - Tulis metadata baru lebih dulu agar gagal tulis tidak menghapus progres kasus.
 * - Hapus `payroll:case:<caseId>` dengan verifikasi baca ulang; bila gagal, lakukan
 *   rollback best-effort, catat error per-key, dan bedakan rollback berhasil vs partial failure.
 * - Hanya menyinkronkan `caseCache` (bukan `resetListeners` penuh) agar tidak memengaruhi
 *   state global seperti DemoTourProvider.
 */
export function repeatPeriodWithResult(
  caseId: string,
  nextMeta: PayrollMetaState
): PayrollStorageOperationResult {
  const trimmed = caseId.trim();
  if (!trimmed) {
    throw new RangeError("caseId tidak boleh kosong untuk mengulang periode.");
  }
  const current = loadPayrollMeta();
  if (trimmed === "demo") {
    return {
      ok: false,
      meta: current,
      failedKeys: [],
      rolledBack: false,
      partialFailure: false,
      reason: null,
    };
  }
  const key = `${CASE_STORAGE_KEY_PREFIX}${trimmed}`;
  const fullKey = `${payrollStorage.prefix}${key}`;
  return executeProgressReset(nextMeta, current, [{ key, fullKey }], {
    mode: "repeat",
  });
}

/**
 * Reset progres simulasi dengan hasil eksplisit.
 * Identitas peserta (nama, program, kelas) tetap dipertahankan sesuai PRD revisi 3.1.
 * Menulis metadata reset terlebih dahulu lalu memverifikasi penghapusan seluruh
 * `payroll:case:*`; bila ada kegagalan, melakukan rollback best-effort dan tidak
 * pernah menyatakan reset berhasil.
 */
export function resetSimulationProgressWithResult(): PayrollStorageOperationResult {
  const current = loadPayrollMeta();
  return executeProgressReset(
    {
      schemaVersion: SCHEMA_VERSION,
      participant: current.participant,
      demoReviewed: false,
      publishedCaseIds: [],
      unlockedCaseIds: [],
      submittedCaseIds: [],
      lastCaseId: null,
      updatedAt: new Date().toISOString(),
    },
    current
  );
}

/**
 * Reset progres simulasi saja.
 * Identitas peserta (nama, program, kelas) tetap dipertahankan sesuai PRD revisi 3.1.
 * Key progres per kasus (payroll:case:*) juga dibersihkan jika kelak sudah tersimpan.
 */
export function resetSimulationProgress(): PayrollMetaState {
  return resetSimulationProgressWithResult().meta;
}

/**
 * Mengeluarkan peserta aktif dari sesi lokal (`participant = null`) dengan hasil eksplisit.
 * - `clearProgress: false` (bawaan): hanya menghapus identitas sesi; seluruh progres
 *   periode (`payroll:case:*` dan status di `payroll:meta`) tetap tersimpan.
 * - `clearProgress: true`: menghapus seluruh progres simulasi ber-prefix `payroll:`
 *   secara aman (tulis metadata dulu, verifikasi hapus, rollback best-effort bila gagal)
 *   sekaligus mengosongkan `participant`.
 * Tidak menyentuh data simulator lain atau key di luar namespace `payroll:`.
 */
export function logoutParticipantWithResult(
  options: { clearProgress?: boolean } = {}
): PayrollStorageOperationResult {
  const current = loadPayrollMeta();
  if (options.clearProgress) {
    return executeProgressReset(createDefaultMeta(), current);
  }

  const nextMeta: PayrollMetaState = {
    ...current,
    participant: null,
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
  const persisted = payrollStorage.set(META_STORAGE_KEY, nextMeta);
  if (!persisted) {
    const reason = detectStorageFailureReason();
    recordStorageFailure(FULL_META_KEY, reason);
    return {
      ok: false,
      meta: current,
      failedKeys: [FULL_META_KEY],
      rolledBack: false,
      partialFailure: false,
      reason,
    };
  }

  clearResolvedStorageKeys([FULL_META_KEY]);
  cachedMeta = nextMeta;
  notifyMetaListeners();
  return {
    ok: true,
    meta: nextMeta,
    failedKeys: [],
    rolledBack: false,
    partialFailure: false,
    reason: null,
  };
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
  return logoutParticipantWithResult(options).meta;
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
