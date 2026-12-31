import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { PAYROLL_ROUTES } from "../../constants";
import { PAYROLL_PERIODS } from "../../data/cases";
import {
  clearPayrollCaseCache,
  createDefaultCaseState,
  loadPayrollCaseState,
  savePayrollCaseState,
} from "../../case-storage";
import {
  applyFinishDemoToMeta,
  createDefaultMeta,
  getPeriodStatus,
  loadPayrollMeta,
  resetPayrollStorageStatus,
  resetSimulationProgress,
  savePayrollMeta,
} from "../../storage";
import type { PayrollPeriod } from "../../types";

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

const DEMO_ID = "demo";
const CASE_1_ID = "nov-2026-imn";
const CASE_2_ID = "des-2026-imn";

describe("Transisi akhir Demo ke Kasus 1 (PRD 3.1 & Prototype v6)", () => {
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

  it("menandai demoReviewed = true, membuka Kasus 1, tidak menulis payroll:case:demo, dan mengarah ke Persiapan Kasus 1", () => {
    const initialMeta = savePayrollMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
      demoReviewed: false,
    });

    assert.equal(getPeriodStatus(getPeriod(DEMO_ID), initialMeta), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), initialMeta), "locked");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), initialMeta), "locked");

    const finishedMeta = savePayrollMeta(applyFinishDemoToMeta(initialMeta));

    assert.equal(finishedMeta.demoReviewed, true);
    assert.equal(getPeriodStatus(getPeriod(DEMO_ID), finishedMeta), "done");
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), finishedMeta), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), finishedMeta), "locked");

    // Pastikan tidak menyentuh daftar publikasi, unlocked, submitted, atau localStorage demo
    assert.deepEqual(finishedMeta.publishedCaseIds, []);
    assert.deepEqual(finishedMeta.unlockedCaseIds, []);
    assert.deepEqual(finishedMeta.submittedCaseIds, []);
    assert.equal(memoryStorage.getItem("payroll:case:demo"), null);

    // Pastikan nextPeriod dari PAYROLL_PERIODS menunjuk tepat ke Kasus 1
    const demo = getPeriod(DEMO_ID);
    const nextPeriod =
      PAYROLL_PERIODS.find((item) => item.orderNo === demo.orderNo + 1) ?? null;
    assert.ok(nextPeriod);
    assert.equal(nextPeriod.caseId, CASE_1_ID);
    assert.equal(`Buka Payroll ${nextPeriod.periodLabel}`, "Buka Payroll November 2026");
    assert.equal(
      PAYROLL_ROUTES.workspaceStep(nextPeriod.caseId, "persiapan"),
      "/payroll/payroll-run/nov-2026-imn/persiapan"
    );
  });

  it("membuka ulang Demo tidak merusak progres Kasus 1–6 maupun daftar metadata yang sudah ada", () => {
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 7,
      published: true,
      approvalStatus: "approved",
    });

    const existingMeta = savePayrollMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
      demoReviewed: true,
      publishedCaseIds: [CASE_1_ID],
      unlockedCaseIds: [CASE_2_ID],
      submittedCaseIds: [CASE_1_ID],
      lastCaseId: CASE_2_ID,
    });

    const afterRevisit = applyFinishDemoToMeta(existingMeta);
    assert.equal(afterRevisit, existingMeta);

    const persistedMeta = loadPayrollMeta();
    assert.equal(persistedMeta.demoReviewed, true);
    assert.deepEqual(persistedMeta.publishedCaseIds, [CASE_1_ID]);
    assert.deepEqual(persistedMeta.unlockedCaseIds, [CASE_2_ID]);
    assert.deepEqual(persistedMeta.submittedCaseIds, [CASE_1_ID]);
    assert.equal(persistedMeta.lastCaseId, CASE_2_ID);

    const case1State = loadPayrollCaseState(CASE_1_ID);
    assert.equal(case1State.published, true);
    assert.equal(case1State.currentStage, 7);
    assert.equal(memoryStorage.getItem("payroll:case:demo"), null);
  });
});
