import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { PAYROLL_PERIODS } from "../../data/cases";
import {
  clearPayrollCaseCache,
  createDefaultCaseState,
  loadPayrollCaseState,
  removePayrollCaseState,
  savePayrollCaseState,
} from "../../case-storage";
import {
  applyPublishToMeta,
  applyRepeatPeriodToMeta,
  createDefaultMeta,
  getPeriodStatus,
  getProgressSummary,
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
const CASE_3_ID = "jan-2027-imn";

describe("QA-24 — Tidak, ulangi periode", () => {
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

  it("mereset progres & status periode saat ini ke open, menjaga periode berikutnya tetap open, dan mengosongkan laporan", () => {
    const initialMeta = savePayrollMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
      demoReviewed: true,
    });

    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), initialMeta), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), initialMeta), "locked");

    // 1. Publikasikan Kasus 1
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 7,
      published: true,
      approvalStatus: "approved",
    });
    const publishedMeta = savePayrollMeta(
      applyPublishToMeta(initialMeta, CASE_1_ID)
    );

    // 2. Pastikan Kasus 1 selesai, Kasus 2 terbuka, dan Laporan Kasus 1 tersedia
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), publishedMeta), "done");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), publishedMeta), "open");
    assert.equal(loadPayrollCaseState(CASE_1_ID).published, true);
    assert.deepEqual(publishedMeta.publishedCaseIds, [CASE_1_ID]);
    assert.deepEqual(publishedMeta.unlockedCaseIds, [CASE_2_ID]);

    // 3. Pilih "Tidak, ulangi periode"
    removePayrollCaseState(CASE_1_ID);
    const repeatedMeta = savePayrollMeta(
      applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
    );

    // 4. Pastikan progres Kasus 1 di-reset & tidak ada hasil terkirim
    const repeatedCaseState = loadPayrollCaseState(CASE_1_ID);
    assert.equal(repeatedCaseState.published, false);
    assert.equal(repeatedCaseState.started, false);
    assert.equal(repeatedCaseState.currentStage, 0);
    assert.deepEqual(repeatedCaseState.fields, {});
    assert.deepEqual(repeatedCaseState.inbox, []);
    assert.deepEqual(repeatedCaseState.events, []);
    assert.deepEqual(repeatedMeta.publishedCaseIds, []);
    assert.deepEqual(repeatedMeta.submittedCaseIds, []);

    // 5. Pastikan status Kasus 1 kembali open, Kasus 2 tetap open, Kasus 3 tetap locked
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), repeatedMeta), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), repeatedMeta), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_3_ID), repeatedMeta), "locked");

    // 6. Laporan Kasus 1 mengikuti `isDemoPeriod || Boolean(caseState.published)` -> empty state
    const isCase1ReportPublished = false || Boolean(repeatedCaseState.published);
    assert.equal(isCase1ReportPublished, false);

    // 7. Ringkasan progres merefleksikan hanya Demo yang selesai
    const summary = getProgressSummary(repeatedMeta);
    assert.equal(summary.doneCount, 1);
    assert.equal(summary.gradedDoneCount, 0);
    assert.equal(summary.openCount, 2);
  });

  it("kompatibel dengan data localStorage lama tanpa unlockedCaseIds", () => {
    memoryStorage.setItem(
      "payroll:meta",
      JSON.stringify({
        schemaVersion: 1,
        participant: {
          nama: "Selvi Ijayanti",
          program: "Bootcamp",
          kelas: "Batch 5",
        },
        demoReviewed: true,
        publishedCaseIds: [CASE_1_ID],
        submittedCaseIds: [CASE_1_ID],
        lastCaseId: CASE_1_ID,
        updatedAt: "2026-12-28T00:00:00.000Z",
      })
    );

    const legacyMeta = loadPayrollMeta();
    assert.deepEqual(legacyMeta.unlockedCaseIds, []);
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), legacyMeta), "done");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), legacyMeta), "open");

    const repeatedLegacy = applyRepeatPeriodToMeta(legacyMeta, CASE_1_ID);
    assert.deepEqual(repeatedLegacy.publishedCaseIds, []);
    assert.deepEqual(repeatedLegacy.submittedCaseIds, []);
    assert.deepEqual(repeatedLegacy.unlockedCaseIds, [CASE_2_ID]);
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), repeatedLegacy), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), repeatedLegacy), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_3_ID), repeatedLegacy), "locked");
  });

  it("menjaga Kasus 2 tetap done dan Kasus 3 tetap open ketika Kasus 1 diulang belakangan", () => {
    let meta = {
      ...createDefaultMeta(),
      demoReviewed: true,
    };
    meta = applyPublishToMeta(meta, CASE_1_ID);
    meta = applyPublishToMeta(meta, CASE_2_ID);
    meta = applyRepeatPeriodToMeta(meta, CASE_1_ID);

    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), meta), "open");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), meta), "done");
    assert.equal(getPeriodStatus(getPeriod(CASE_3_ID), meta), "open");
  });

  it("tidak mengubah metadata untuk Demo maupun membuka periode berikutnya jika belum pernah dipublikasikan", () => {
    const meta = {
      ...createDefaultMeta(),
      demoReviewed: true,
    };

    assert.deepEqual(applyPublishToMeta(meta, DEMO_ID), meta);
    assert.deepEqual(applyRepeatPeriodToMeta(meta, DEMO_ID), meta);

    const repeatUnpublished = applyRepeatPeriodToMeta(meta, CASE_2_ID);
    assert.deepEqual(repeatUnpublished.unlockedCaseIds, []);
    assert.equal(getPeriodStatus(getPeriod(CASE_3_ID), repeatUnpublished), "locked");
  });

  it("resetSimulationProgress mengosongkan unlockedCaseIds sambil mempertahankan peserta", () => {
    savePayrollMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
      demoReviewed: true,
      publishedCaseIds: [CASE_1_ID],
      unlockedCaseIds: [CASE_2_ID],
      submittedCaseIds: [],
    });

    const afterReset = resetSimulationProgress();
    assert.equal(afterReset.demoReviewed, false);
    assert.deepEqual(afterReset.publishedCaseIds, []);
    assert.deepEqual(afterReset.unlockedCaseIds, []);
    assert.deepEqual(afterReset.submittedCaseIds, []);
    assert.equal(afterReset.participant?.nama, "Selvi Ijayanti");
    assert.equal(getPeriodStatus(getPeriod(CASE_1_ID), afterReset), "locked");
    assert.equal(getPeriodStatus(getPeriod(CASE_2_ID), afterReset), "locked");
  });
});
