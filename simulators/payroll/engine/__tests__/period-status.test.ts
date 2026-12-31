import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  clearPayrollCaseCache,
  createDefaultCaseState,
  loadPayrollCaseState,
  removePayrollCaseState,
  savePayrollCaseState,
} from "../../case-storage";
import { resolvePayrollRunDisplayStatus } from "../../components/PayrollRunView";
import { DEMO_LABELS } from "../../constants";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  applyRepeatPeriodToMeta,
  createDefaultMeta,
  getPeriodsWithStatus,
  getProgressSummary,
  resetPayrollStorageStatus,
  resetSimulationProgressWithResult,
  savePayrollMeta,
} from "../../storage";
import type { PayrollMetaState, PayrollPeriodWithStatus } from "../../types";

interface StorageMock {
  length: number;
  clear(): void;
  getItem(key: string): string | null;
  key(index: number): string | null;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

const globalWithWindow = globalThis as unknown as {
  window?: {
    localStorage: StorageMock;
    addEventListener: () => void;
    removeEventListener: () => void;
  };
};

let hadWindow = false;
let prevWindow: typeof globalWithWindow.window;

function createMemoryStorage(): { storage: StorageMock; data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    storage: {
      get length() {
        return data.size;
      },
      clear() {
        data.clear();
      },
      getItem(key: string) {
        return data.has(key) ? (data.get(key) ?? null) : null;
      },
      key(index: number) {
        return Array.from(data.keys())[index] ?? null;
      },
      removeItem(key: string) {
        data.delete(key);
      },
      setItem(key: string, value: string) {
        data.set(key, String(value));
      },
    },
  };
}

function findPeriod(
  periods: ReadonlyArray<PayrollPeriodWithStatus>,
  caseId: string
): PayrollPeriodWithStatus {
  const found = periods.find((item) => item.caseId === caseId);
  assert.ok(found, `Periode ${caseId} tidak ditemukan`);
  return found;
}

function labelFor(meta: PayrollMetaState, caseId: string): string {
  const periods = getPeriodsWithStatus(meta);
  const period = findPeriod(periods, caseId);
  const caseState =
    period.kind === "demo" || period.status !== "open"
      ? null
      : loadPayrollCaseState(caseId);
  return resolvePayrollRunDisplayStatus(period, caseState).label;
}

const DEMO_ID = "demo";
const CASE_1_ID = "nov-2026-imn";
const CASE_2_ID = "des-2026-imn";
const CASE_3_ID = "jan-2027-imn";

describe("G-10 — Ketepatan status periode pada Payroll Run (PRD 3.1 baris 209)", () => {
  beforeEach(() => {
    hadWindow = "window" in globalWithWindow;
    prevWindow = globalWithWindow.window;
    const mock = createMemoryStorage();
    globalWithWindow.window = {
      localStorage: mock.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
  });

  afterEach(() => {
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    if (hadWindow) {
      globalWithWindow.window = prevWindow;
    } else {
      delete globalWithWindow.window;
    }
  });

  it("memetakan seluruh transisi status dari awal -> Demo selesai -> dikerjakan -> dipublikasikan -> ulangi -> reset", () => {
    // 1. Awal: hanya Demo yang terbuka, Kasus 1–6 terkunci berurutan
    let meta = savePayrollMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
    });
    const initialPeriods = getPeriodsWithStatus(meta);
    assert.deepEqual(
      initialPeriods.map((p) => p.orderNo),
      [0, 1, 2, 3, 4, 5, 6]
    );
    assert.equal(labelFor(meta, DEMO_ID), DEMO_LABELS.statusPending);
    assert.equal(labelFor(meta, CASE_1_ID), "Terkunci");
    assert.equal(labelFor(meta, CASE_2_ID), "Terkunci");

    // 2. Demo selesai ditinjau -> Kasus 1 terbuka ("Belum dimulai"), Kasus 2–6 tetap terkunci
    meta = savePayrollMeta(applyFinishDemoToMeta(meta));
    assert.equal(labelFor(meta, DEMO_ID), DEMO_LABELS.statusDone);
    assert.equal(labelFor(meta, CASE_1_ID), "Belum dimulai");
    assert.equal(labelFor(meta, CASE_2_ID), "Terkunci");

    // 3. Kasus 1 mulai dikerjakan (`started: true`) -> "Sedang dikerjakan"
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 2,
    });
    assert.equal(labelFor(meta, CASE_1_ID), "Sedang dikerjakan");
    assert.equal(
      resolvePayrollRunDisplayStatus(
        findPeriod(getPeriodsWithStatus(meta), CASE_1_ID),
        loadPayrollCaseState(CASE_1_ID)
      ).tone,
      "info"
    );
    assert.equal(labelFor(meta, CASE_2_ID), "Terkunci");

    // 4. Kasus 1 dipublikasikan -> "Dipublikasikan", Kasus 2 menjadi "Belum dimulai"
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 7,
      published: true,
      approvalStatus: "approved",
    });
    meta = savePayrollMeta(applyPublishToMeta(meta, CASE_1_ID));
    assert.equal(labelFor(meta, CASE_1_ID), "Dipublikasikan");
    assert.equal(labelFor(meta, CASE_2_ID), "Belum dimulai");
    assert.equal(labelFor(meta, CASE_3_ID), "Terkunci");

    const summary = getProgressSummary(meta);
    assert.equal(summary.doneCount, 2);
    assert.equal(summary.gradedDoneCount, 1);
    assert.equal(summary.openCount, 1);
    assert.equal(summary.lockedCount, 4);

    // 5. Kasus 1 diulangi ("Tidak, ulangi periode") -> Kasus 1 kembali "Belum dimulai",
    // Kasus 2 tetap "Belum dimulai", Kasus 3 tetap "Terkunci"
    removePayrollCaseState(CASE_1_ID);
    meta = savePayrollMeta(applyRepeatPeriodToMeta(meta, CASE_1_ID));
    assert.equal(labelFor(meta, CASE_1_ID), "Belum dimulai");
    assert.equal(labelFor(meta, CASE_2_ID), "Belum dimulai");
    assert.equal(labelFor(meta, CASE_3_ID), "Terkunci");

    // 6. Kasus 1 dibuka kembali setelah diulangi -> "Sedang dikerjakan"
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
    });
    assert.equal(labelFor(meta, CASE_1_ID), "Sedang dikerjakan");

    // 7. Reset progres -> Demo kembali "Perlu ditinjau", Kasus 1–6 kembali "Terkunci"
    const resetRes = resetSimulationProgressWithResult();
    assert.equal(resetRes.ok, true);
    assert.equal(labelFor(resetRes.meta, DEMO_ID), DEMO_LABELS.statusPending);
    assert.equal(labelFor(resetRes.meta, CASE_1_ID), "Terkunci");
    assert.equal(labelFor(resetRes.meta, CASE_2_ID), "Terkunci");
  });

  it("tidak menampilkan status 'Hasil terkirim' palsu walau submittedCaseIds terisi karena integrasi Student Center belum tersedia", () => {
    let meta: PayrollMetaState = {
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
      submittedCaseIds: [CASE_1_ID],
    };
    meta = applyFinishDemoToMeta(meta);
    meta = applyPublishToMeta(meta, CASE_1_ID);
    meta = savePayrollMeta(meta);

    const status = labelFor(meta, CASE_1_ID);
    assert.equal(status, "Dipublikasikan");
    assert.notEqual(status, "Hasil terkirim");
  });

  it("mengikuti sumber penguncian meta bila caseState memiliki flag published yang tidak sinkron", () => {
    let meta = applyFinishDemoToMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
    });
    meta = savePayrollMeta(meta);

    // Simulasi disk memiliki published: true tetapi meta.publishedCaseIds belum memuat CASE_1_ID
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      published: true,
    });

    assert.equal(labelFor(meta, CASE_1_ID), "Sedang dikerjakan");
    assert.equal(labelFor(meta, CASE_2_ID), "Terkunci");
  });
});
