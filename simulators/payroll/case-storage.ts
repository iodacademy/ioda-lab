/**
 * Penyimpanan progres per periode Payroll (Stage 3.1).
 *
 * Menggunakan kembali instance tunggal `payrollStorage` (prefix `payroll:`)
 * dari `./storage` sehingga seluruh state berada di `payroll:case:<caseId>`
 * dan otomatis terhapus saat `resetSimulationProgress()` dijalankan.
 *
 * Ketentuan isolasi:
 * - Tidak ada mekanisme penyimpanan kedua.
 * - Setiap periode memiliki kunci terpisah `payroll:case:<caseId>`.
 * - Periode "demo" tidak ditulis ke localStorage (sesuai prototipe v6 app.js:26
 *   dan PRD revisi 3.1: Demo tidak dinilai dan tidak dikirim).
 */

import { useCallback, useSyncExternalStore } from "react";
import { CASE_STORAGE_KEY_PREFIX, SCHEMA_VERSION } from "./constants";
import {
  payrollStorage,
  reportStorageWriteResult,
  subscribePayrollCacheSync,
  subscribePayrollReset,
} from "./storage";
import type {
  PayrollActivityEvent,
  PayrollActivityEventType,
  PayrollApprovalStatus,
  PayrollCaseState,
  PayrollFieldAttemptSnapshot,
  PayrollFieldStatus,
  PayrollInboxMessage,
  PayrollInboxTag,
  PayrollQuizOption,
} from "./types";

const VALID_FIELD_STATUSES = new Set<PayrollFieldStatus>([
  "belum",
  "sesuai",
  "tidak_sesuai",
  "dikoreksi",
]);
const VALID_INBOX_TAGS = new Set<PayrollInboxTag>([
  "memo",
  "konfirmasi",
  "keluhan",
  "koreksi",
  "approval",
  "sistem",
]);
const VALID_EVENT_TYPES = new Set<PayrollActivityEventType>([
  "check_answer",
  "cell_status_change",
  "open_tips",
  "open_hint",
  "save_progress",
  "supervisor_correction",
  "submit_approval",
  "answer_approval_note",
  "approve_payroll",
]);
const MAX_ACTIVITY_EVENTS = 150;

const VALID_QUIZ_OPTIONS = new Set<PayrollQuizOption>(["A", "B", "C"]);
const VALID_APPROVAL_STATUSES = new Set<PayrollApprovalStatus>([
  "draft",
  "pending",
  "approved",
]);

const caseCache = new Map<string, PayrollCaseState>();
const caseListeners = new Map<string, Set<() => void>>();

let resetSubscriptionReady = false;

function invalidateAllCaseCache(): void {
  caseCache.clear();
  for (const listeners of caseListeners.values()) {
    for (const listener of listeners) {
      listener();
    }
  }
}

function ensureResetSubscription(): void {
  if (resetSubscriptionReady) return;
  resetSubscriptionReady = true;
  subscribePayrollReset(invalidateAllCaseCache);
  subscribePayrollCacheSync(invalidateAllCaseCache);
}

function getStorageKey(caseId: string): string {
  const trimmed = caseId.trim();
  if (!trimmed) {
    throw new RangeError("caseId tidak boleh kosong untuk penyimpanan periode.");
  }
  return `${CASE_STORAGE_KEY_PREFIX}${trimmed}`;
}

function getFullStorageKey(caseId: string): string {
  return `${payrollStorage.prefix}${getStorageKey(caseId)}`;
}

function notifyCaseListeners(caseId: string): void {
  const listeners = caseListeners.get(caseId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function normalizeQuizAnswers(raw: unknown): Record<number, PayrollQuizOption> {
  if (!isPlainObject(raw)) return {};
  const result: Record<number, PayrollQuizOption> = {};
  for (const [key, value] of Object.entries(raw)) {
    const order = Number(key);
    if (
      Number.isInteger(order) &&
      order > 0 &&
      typeof value === "string" &&
      VALID_QUIZ_OPTIONS.has(value as PayrollQuizOption)
    ) {
      result[order] = value as PayrollQuizOption;
    }
  }
  return result;
}

function normalizeNumberMap(raw: unknown): Record<string, number> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
      result[key] = value;
    }
  }
  return result;
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function normalizeBooleanMap(raw: unknown): Record<string, boolean> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "boolean") {
      result[key] = value;
    }
  }
  return result;
}

function normalizeInbox(raw: unknown): PayrollInboxMessage[] {
  if (!Array.isArray(raw)) return [];
  const items: PayrollInboxMessage[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (typeof item.id !== "string" || typeof item.sender !== "string") continue;
    const tag =
      typeof item.tag === "string" &&
      VALID_INBOX_TAGS.has(item.tag as PayrollInboxTag)
        ? (item.tag as PayrollInboxTag)
        : "sistem";
    items.push({
      id: item.id,
      sender: item.sender,
      senderRole: typeof item.senderRole === "string" ? item.senderRole : "",
      timestampLabel:
        typeof item.timestampLabel === "string" ? item.timestampLabel : "",
      tag,
      ticketCode: typeof item.ticketCode === "string" ? item.ticketCode : null,
      lines: normalizeStringArray(item.lines),
      read: Boolean(item.read),
    });
  }
  return items;
}

function normalizeEvents(raw: unknown): PayrollActivityEvent[] {
  if (!Array.isArray(raw)) return [];
  const items: PayrollActivityEvent[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (
      typeof item.id !== "string" ||
      typeof item.type !== "string" ||
      !VALID_EVENT_TYPES.has(item.type as PayrollActivityEventType)
    ) {
      continue;
    }
    items.push({
      id: item.id,
      type: item.type as PayrollActivityEventType,
      timestampLabel:
        typeof item.timestampLabel === "string" ? item.timestampLabel : "",
      actor: typeof item.actor === "string" ? item.actor : "Sistem",
      description:
        typeof item.description === "string" ? item.description : "",
    });
  }
  return items.slice(-MAX_ACTIVITY_EVENTS);
}

function deriveFieldStatus(
  attempts: number,
  isCorrect: boolean,
  supervisorCorrected: boolean
): PayrollFieldStatus {
  if (supervisorCorrected) return "dikoreksi";
  if (isCorrect) return "sesuai";
  if (attempts > 0) return "tidak_sesuai";
  return "belum";
}

function normalizeFieldAttempts(
  raw: unknown
): Record<string, PayrollFieldAttemptSnapshot> {
  if (!isPlainObject(raw)) return {};
  const result: Record<string, PayrollFieldAttemptSnapshot> = {};
  for (const [fieldId, item] of Object.entries(raw)) {
    if (!isPlainObject(item)) continue;
    const attempts =
      typeof item.attempts === "number" &&
      Number.isInteger(item.attempts) &&
      item.attempts >= 0
        ? item.attempts
        : 0;
    const firstAttemptCorrect =
      typeof item.firstAttemptCorrect === "boolean"
        ? item.firstAttemptCorrect
        : null;
    const isCorrect = Boolean(item.isCorrect);
    const supervisorCorrected = Boolean(item.supervisorCorrected);
    const status =
      typeof item.status === "string" &&
      VALID_FIELD_STATUSES.has(item.status as PayrollFieldStatus)
        ? (item.status as PayrollFieldStatus)
        : deriveFieldStatus(attempts, isCorrect, supervisorCorrected);

    result[fieldId] = {
      fieldId: typeof item.fieldId === "string" ? item.fieldId : fieldId,
      lastRaw: typeof item.lastRaw === "string" ? item.lastRaw : "",
      attempts,
      firstAttemptCorrect,
      status,
      isCorrect,
      hintOpened: Boolean(item.hintOpened),
      supervisorCorrected,
    };
  }
  return result;
}

function normalizeStage(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw)) return 0;
  return Math.min(7, Math.max(0, raw));
}

function normalizeNonNegativeInt(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) return 0;
  return raw;
}

/**
 * Membuat state awal kosong untuk satu periode Payroll.
 */
export function createDefaultCaseState(caseId: string): PayrollCaseState {
  getStorageKey(caseId);
  return {
    schemaVersion: SCHEMA_VERSION,
    caseId,
    started: false,
    currentStage: 0,
    sopRead: false,
    sopQuizAnswers: {},
    approvalQuizAnswers: {},
    approvalStatus: "draft",
    completedTicketCodes: [],
    correctedCountsByTicket: {},
    fields: {},
    tipsOpenedByTicket: {},
    hintsOpenedCount: 0,
    tipsOpenedCount: 0,
    selectedEmpId: null,
    inbox: [],
    events: [],
    published: false,
    submitted: false,
    updatedAt: null,
  };
}

/**
 * Membaca state tersimpan satu periode dari `payroll:case:<caseId>`.
 * Untuk periode "demo", selalu mengembalikan state default tanpa membaca storage.
 */
export function loadPayrollCaseState(caseId: string): PayrollCaseState {
  ensureResetSubscription();
  const key = getStorageKey(caseId);
  if (caseId === "demo") {
    return createDefaultCaseState("demo");
  }

  const raw = payrollStorage.get<unknown>(key, null);
  if (!isPlainObject(raw)) {
    return createDefaultCaseState(caseId);
  }

  const approvalStatus =
    typeof raw.approvalStatus === "string" &&
    VALID_APPROVAL_STATUSES.has(raw.approvalStatus as PayrollApprovalStatus)
      ? (raw.approvalStatus as PayrollApprovalStatus)
      : "draft";

  return {
    schemaVersion: SCHEMA_VERSION,
    caseId,
    started: Boolean(raw.started),
    currentStage: normalizeStage(raw.currentStage),
    sopRead: Boolean(raw.sopRead),
    sopQuizAnswers: normalizeQuizAnswers(raw.sopQuizAnswers),
    approvalQuizAnswers: normalizeQuizAnswers(raw.approvalQuizAnswers),
    approvalStatus,
    completedTicketCodes: normalizeStringArray(raw.completedTicketCodes),
    correctedCountsByTicket: normalizeNumberMap(raw.correctedCountsByTicket),
    fields: normalizeFieldAttempts(raw.fields),
    tipsOpenedByTicket: normalizeBooleanMap(raw.tipsOpenedByTicket),
    hintsOpenedCount: normalizeNonNegativeInt(raw.hintsOpenedCount),
    tipsOpenedCount: normalizeNonNegativeInt(raw.tipsOpenedCount),
    selectedEmpId:
      typeof raw.selectedEmpId === "string" ? raw.selectedEmpId : null,
    inbox: normalizeInbox(raw.inbox),
    events: normalizeEvents(raw.events),
    published: Boolean(raw.published),
    submitted: Boolean(raw.submitted),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
  };
}

/**
 * Menyimpan state satu periode ke `payroll:case:<caseId>`.
 * Periode "demo" tidak disimpan ke localStorage (hanya dikembalikan sebagai snapshot).
 */
export function savePayrollCaseState(
  state: PayrollCaseState
): PayrollCaseState {
  ensureResetSubscription();
  const key = getStorageKey(state.caseId);
  const next: PayrollCaseState = {
    ...state,
    schemaVersion: SCHEMA_VERSION,
    currentStage: normalizeStage(state.currentStage),
    updatedAt: new Date().toISOString(),
  };

  if (state.caseId !== "demo") {
    const persisted = payrollStorage.set(key, next);
    reportStorageWriteResult(`${payrollStorage.prefix}${key}`, persisted);
  }

  caseCache.set(state.caseId, next);
  notifyCaseListeners(state.caseId);
  return next;
}

/**
 * Memperbarui state satu periode secara fungsional tanpa memengaruhi periode lain.
 */
export function updatePayrollCaseState(
  caseId: string,
  updater: (prev: PayrollCaseState) => PayrollCaseState
): PayrollCaseState {
  const prev = caseCache.get(caseId) ?? loadPayrollCaseState(caseId);
  const updated = updater(prev);
  return savePayrollCaseState({
    ...updated,
    caseId,
  });
}

/**
 * Menghapus state tersimpan satu periode (mis. aksi "Ulangi periode").
 * Tidak memengaruhi identitas peserta maupun periode lain.
 */
export function removePayrollCaseState(caseId: string): void {
  ensureResetSubscription();
  const key = getStorageKey(caseId);
  if (caseId !== "demo") {
    payrollStorage.remove(key);
  }
  caseCache.delete(caseId);
  notifyCaseListeners(caseId);
}

/**
 * Mengosongkan cache memori per kasus (berguna untuk pengujian isolasi).
 */
export function clearPayrollCaseCache(): void {
  caseCache.clear();
}

/**
 * Menambahkan pesan Kotak Masuk secara idempoten (deduplikasi berdasarkan `message.id`).
 */
export function appendInboxMessages(
  inbox: ReadonlyArray<PayrollInboxMessage>,
  additions: ReadonlyArray<PayrollInboxMessage>
): PayrollInboxMessage[] {
  const existingIds = new Set(inbox.map((item) => item.id));
  const next = [...inbox];
  for (const msg of additions) {
    if (existingIds.has(msg.id)) continue;
    existingIds.add(msg.id);
    next.push(msg);
  }
  return next;
}

/**
 * Menambahkan event log aktivitas secara idempoten (deduplikasi berdasarkan `event.id`).
 */
export function appendActivityEvents(
  events: ReadonlyArray<PayrollActivityEvent>,
  additions: ReadonlyArray<PayrollActivityEvent>
): PayrollActivityEvent[] {
  const existingIds = new Set(events.map((item) => item.id));
  const next = [...events];
  for (const evt of additions) {
    if (existingIds.has(evt.id)) continue;
    existingIds.add(evt.id);
    next.push(evt);
  }
  return next.slice(-MAX_ACTIVITY_EVENTS);
}

/**
 * Hook SSR-safe untuk membaca state workspace satu periode dari `payroll:case:<caseId>`.
 * Mengembalikan null saat render server & hidrasi awal.
 */
export function usePayrollCaseState(caseId: string): PayrollCaseState | null {
  ensureResetSubscription();

  const subscribe = useCallback(
    (listener: () => void) => {
      let listeners = caseListeners.get(caseId);
      if (!listeners) {
        listeners = new Set<() => void>();
        caseListeners.set(caseId, listeners);
      }
      listeners.add(listener);

      const fullKey = getFullStorageKey(caseId);
      const handleStorage = (event: StorageEvent) => {
        if (event.key === null || event.key === fullKey) {
          caseCache.delete(caseId);
          listener();
        }
      };

      if (typeof window !== "undefined") {
        window.addEventListener("storage", handleStorage);
      }

      return () => {
        listeners?.delete(listener);
        if (typeof window !== "undefined") {
          window.removeEventListener("storage", handleStorage);
        }
      };
    },
    [caseId]
  );

  const getSnapshot = useCallback((): PayrollCaseState => {
    const cached = caseCache.get(caseId);
    if (cached) return cached;
    const loaded = loadPayrollCaseState(caseId);
    caseCache.set(caseId, loaded);
    return loaded;
  }, [caseId]);

  const getServerSnapshot = useCallback((): PayrollCaseState | null => null, []);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
