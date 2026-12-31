import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { buildProfileRows } from "../../components/ProfileDrawer";
import { COMPANY_INFO, PAYROLL_ROUTES } from "../../constants";
import {
  clearPayrollCaseCache,
  createDefaultCaseState,
  loadPayrollCaseState,
  savePayrollCaseState,
} from "../../case-storage";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  createDefaultMeta,
  getPeriodStatus,
  loadPayrollMeta,
  logoutParticipant,
  resetPayrollStorageStatus,
  resetSimulationProgress,
  saveParticipant,
  savePayrollMeta,
} from "../../storage";
import { PAYROLL_PERIODS } from "../../data/cases";
import type { Participant, PayrollMetaState, PayrollPeriod } from "../../types";

interface StorageMock {
  length: number;
  clear(): void;
  getItem(key: string): string | null;
  key(index: number): string | null;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

function createMemoryLocalStorage(): StorageMock {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const memoryStorage = createMemoryLocalStorage();

const globalWithWindow = globalThis as unknown as {
  window?: {
    localStorage: StorageMock;
    addEventListener: () => void;
    removeEventListener: () => void;
  };
};

let hadWindow = false;
let prevWindow: typeof globalWithWindow.window;

function getPeriod(caseId: string): PayrollPeriod {
  const found = PAYROLL_PERIODS.find((item) => item.caseId === caseId);
  if (!found) {
    throw new Error(`Periode ${caseId} tidak ditemukan`);
  }
  return found;
}

const SAMPLE_PARTICIPANT: Participant = {
  nama: "Selvi Ijayanti",
  program: "Bootcamp",
  kelas: "HR Payroll Batch 5",
};

const CASE_1_ID = "nov-2026-imn";
const CASE_2_ID = "des-2026-imn";

describe("Profil peserta & Keluar (PRD 3.1 L329 & Prototype v6)", () => {
  beforeEach(() => {
    hadWindow = "window" in globalWithWindow;
    prevWindow = globalWithWindow.window;
    memoryStorage.clear();
    globalWithWindow.window = {
      localStorage: memoryStorage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    resetSimulationProgress();
  });

  afterEach(() => {
    memoryStorage.clear();
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    if (hadWindow) {
      globalWithWindow.window = prevWindow;
    } else {
      delete globalWithWindow.window;
    }
  });

  it("buildProfileRows menampilkan nama, program, kelas, dan peran sesuai data tersimpan", () => {
    const saved = saveParticipant(SAMPLE_PARTICIPANT);
    assert.ok(saved.participant);

    const rows = buildProfileRows(saved.participant);
    assert.deepEqual(rows, [
      { label: "Nama", value: "Selvi Ijayanti" },
      { label: "Program", value: "Bootcamp" },
      { label: "Kelas", value: "HR Payroll Batch 5" },
      { label: "Peran di sistem", value: COMPANY_INFO.role },
    ]);
  });

  it("keluar tanpa menghapus progres (default) mengosongkan participant dan mempertahankan seluruh progres payroll", () => {
    memoryStorage.setItem("legal-contract:meta", '{"status":"keep"}');
    memoryStorage.setItem("ppic:case:1", '{"step":3}');

    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 7,
      published: true,
      approvalStatus: "approved",
    });

    let meta: PayrollMetaState = {
      ...createDefaultMeta(),
      participant: SAMPLE_PARTICIPANT,
      lastCaseId: CASE_1_ID,
    };
    meta = applyFinishDemoToMeta(meta);
    meta = applyPublishToMeta(meta, CASE_1_ID);
    savePayrollMeta(meta);

    const afterLogout = logoutParticipant();
    assert.equal(afterLogout.participant, null);
    assert.equal(loadPayrollMeta().participant, null);
    assert.equal(PAYROLL_ROUTES.entry, "/payroll");

    // Progres tetap tersimpan utuh
    assert.equal(afterLogout.demoReviewed, true);
    assert.deepEqual(afterLogout.publishedCaseIds, [CASE_1_ID]);
    assert.deepEqual(afterLogout.unlockedCaseIds, [CASE_2_ID]);
    assert.equal(afterLogout.lastCaseId, CASE_1_ID);
    assert.equal(loadPayrollCaseState(CASE_1_ID).published, true);
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), afterLogout), "done");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), afterLogout), "open");

    // Data simulator lain tetap utuh
    assert.equal(
      memoryStorage.getItem("legal-contract:meta"),
      '{"status":"keep"}'
    );
    assert.equal(memoryStorage.getItem("ppic:case:1"), '{"step":3}');
  });

  it("keluar dengan menghapus progres membersihkan seluruh data payroll: dan tidak menyentuh simulator lain", () => {
    memoryStorage.setItem("legal-contract:meta", '{"status":"keep"}');
    memoryStorage.setItem("warehouse:case:1", '{"count":12}');
    memoryStorage.setItem("custom-app-setting", "true");

    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 5,
      published: true,
      approvalStatus: "approved",
    });
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_2_ID),
      started: true,
      currentStage: 2,
    });

    let meta: PayrollMetaState = {
      ...createDefaultMeta(),
      participant: SAMPLE_PARTICIPANT,
      submittedCaseIds: [CASE_1_ID],
      lastCaseId: CASE_2_ID,
    };
    meta = applyFinishDemoToMeta(meta);
    meta = applyPublishToMeta(meta, CASE_1_ID);
    savePayrollMeta(meta);

    const afterLogout = logoutParticipant({ clearProgress: true });
    assert.equal(afterLogout.participant, null);
    assert.equal(afterLogout.demoReviewed, false);
    assert.deepEqual(afterLogout.publishedCaseIds, []);
    assert.deepEqual(afterLogout.unlockedCaseIds, []);
    assert.deepEqual(afterLogout.submittedCaseIds, []);
    assert.equal(afterLogout.lastCaseId, null);

    // Seluruh key payroll:case:* dan cache memori terhapus
    assert.equal(memoryStorage.getItem(`payroll:case:${CASE_1_ID}`), null);
    assert.equal(memoryStorage.getItem(`payroll:case:${CASE_2_ID}`), null);
    assert.equal(loadPayrollCaseState(CASE_1_ID).published, false);
    assert.equal(loadPayrollCaseState(CASE_1_ID).currentStage, 0);
    assert.equal(loadPayrollCaseState(CASE_2_ID).started, false);
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), afterLogout), "locked");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), afterLogout), "locked");

    // Redirect target valid
    assert.equal(PAYROLL_ROUTES.entry, "/payroll");

    // Data di luar cakupan payroll: tetap aman 100%
    assert.equal(
      memoryStorage.getItem("legal-contract:meta"),
      '{"status":"keep"}'
    );
    assert.equal(memoryStorage.getItem("warehouse:case:1"), '{"count":12}');
    assert.equal(memoryStorage.getItem("custom-app-setting"), "true");
  });
});
