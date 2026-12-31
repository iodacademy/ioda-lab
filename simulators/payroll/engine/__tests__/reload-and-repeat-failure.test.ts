import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  buildAllCalcStepModels,
  formatAnswerRaw,
  type CalcFieldSpec,
} from "../../calc-fields";
import {
  clearPayrollCaseCache,
  createDefaultCaseState,
  loadPayrollCaseState,
  savePayrollCaseState,
  updatePayrollCaseState,
} from "../../case-storage";
import { evaluateCalcStepSaveReadiness } from "../../components/CalcStepView";
import {
  computePayrollPeriodResult,
  getPayrollEmployees,
  getPayrollOvertimeLogs,
  getPayrollParams,
  getPayrollPasal17Brackets,
  getPayrollPeriod,
  getPayrollPtkpTable,
  getPayrollTerTable,
  getPayrollTickets,
} from "../../content";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  applyRepeatPeriodToMeta,
  createDefaultMeta,
  getLastStorageWriteOk,
  getPayrollStorageStatus,
  getPeriodStatus,
  loadPayrollMeta,
  repeatPeriodWithResult,
  resetPayrollStorageStatus,
  savePayrollMeta,
  subscribePayrollCacheSync,
  subscribePayrollReset,
} from "../../storage";
import {
  applySupervisorCorrection,
  recordFieldAttempt,
  scorePeriod,
  type ScoreFieldInput,
} from "../index";
import type {
  PayrollCaseState,
  PayrollFieldAttemptSnapshot,
  PayrollFieldStatus,
  PayrollMetaState,
} from "../../types";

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
    localStorage?: StorageMock;
    addEventListener: () => void;
    removeEventListener: () => void;
  };
};

let hadWindow = false;
let prevWindow: typeof globalWithWindow.window;

function createConfigurableStorage(opts: {
  initial?: Map<string, string>;
  failSetKeys?: Set<string>;
  failRemoveKeys?: Set<string>;
  silentFailRemoveKeys?: Set<string>;
} = {}): {
  storage: StorageMock;
  data: Map<string, string>;
  removeCalls: string[];
  setCalls: string[];
} {
  const data = new Map<string, string>(opts.initial);
  const removeCalls: string[] = [];
  const setCalls: string[] = [];
  return {
    data,
    removeCalls,
    setCalls,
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
        removeCalls.push(key);
        if (opts.failRemoveKeys?.has(key)) {
          throw new Error(`RemoveFailed:${key}`);
        }
        if (opts.silentFailRemoveKeys?.has(key)) {
          return;
        }
        data.delete(key);
      },
      setItem(key: string, value: string) {
        setCalls.push(key);
        if (opts.failSetKeys?.has(key)) {
          const err = new Error(`QuotaExceededError:${key}`);
          err.name = "QuotaExceededError";
          throw err;
        }
        data.set(key, String(value));
      },
    },
  };
}

function getStepSpecs(caseId: string, ticketOrder: number): CalcFieldSpec[] {
  const period = getPayrollPeriod(caseId);
  const summary = computePayrollPeriodResult(caseId);
  assert.ok(period, `Periode ${caseId} harus tersedia`);
  assert.ok(summary, `Hasil hitung ${caseId} harus tersedia`);

  const models = buildAllCalcStepModels(
    period,
    getPayrollTickets(caseId),
    summary,
    getPayrollEmployees(caseId),
    getPayrollOvertimeLogs(caseId),
    getPayrollParams(),
    {
      terTable: getPayrollTerTable(),
      ptkpTable: getPayrollPtkpTable(),
      pasal17Brackets: getPayrollPasal17Brackets(),
    }
  );
  const model = models.find((m) => m.ticketOrder === ticketOrder);
  assert.ok(model, `Model langkah ${ticketOrder} pada ${caseId} harus tersedia`);
  return model.specs;
}

function deriveStatus(state: {
  supervisorCorrected: boolean;
  isCorrect: boolean;
  attempts: number;
}): PayrollFieldStatus {
  if (state.supervisorCorrected) return "dikoreksi";
  if (state.isCorrect) return "sesuai";
  if (state.attempts > 0) return "tidak_sesuai";
  return "belum";
}

function toSnapshot(
  spec: CalcFieldSpec,
  raw: string,
  prev?: PayrollFieldAttemptSnapshot
): PayrollFieldAttemptSnapshot {
  const result = recordFieldAttempt(spec, prev, raw, {
    rupiahTolerance: getPayrollParams().rupiahTolerance,
    exactCompareDecimals: getPayrollParams().exactCompareDecimals,
  });
  return {
    ...result.state,
    status: deriveStatus(result.state),
  };
}

function buildScoreInputs(
  specs: ReadonlyArray<CalcFieldSpec>,
  caseState: PayrollCaseState
): ScoreFieldInput[] {
  return specs.map((spec) => ({
    fieldId: spec.fieldId,
    caseId: spec.caseId,
    empId: spec.empId,
    ticketCode: spec.ticketCode,
    stepTitle: "Langkah 1",
    label: spec.label,
    employeeName: spec.employeeName,
    state: caseState.fields[spec.fieldId],
  }));
}

const CASE_1_ID = "nov-2026-imn";
const CASE_2_ID = "des-2026-imn";

function seedPublishedCase1(storage: StorageMock): PayrollMetaState {
  globalWithWindow.window = {
    localStorage: storage,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  savePayrollCaseState({
    ...createDefaultCaseState(CASE_1_ID),
    started: true,
    currentStage: 7,
    published: true,
    approvalStatus: "approved",
  });
  let meta: PayrollMetaState = {
    ...createDefaultMeta(),
    participant: {
      nama: "Selvi Ijayanti",
      program: "Bootcamp",
      kelas: "Batch 5",
    },
    lastCaseId: CASE_1_ID,
  };
  meta = applyFinishDemoToMeta(meta);
  meta = applyPublishToMeta(meta, CASE_1_ID);
  return savePayrollMeta(meta);
}

describe("G-47 Batch 2A — Pemulihan progres setelah reload", () => {
  beforeEach(() => {
    hadWindow = "window" in globalWithWindow;
    prevWindow = globalWithWindow.window;
    const mock = createConfigurableStorage();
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

  it("memulihkan jawaban benar, salah, invalid diabaikan, dan koreksi supervisor dengan skor & save-readiness identik", () => {
    const specs = getStepSpecs(CASE_1_ID, 1);
    assert.ok(specs.length >= 3, "Langkah 1 Kasus 1 harus memiliki minimal 3 kolom");

    const fields: Record<string, PayrollFieldAttemptSnapshot> = {};

    // Kolom 0: benar pada percobaan pertama
    fields[specs[0].fieldId] = toSnapshot(specs[0], formatAnswerRaw(specs[0]));

    // Kolom 1: salah pertama -> input invalid (tidak menambah percobaan) -> salah kedua
    const wrongFirst = toSnapshot(specs[1], "1");
    const invalidIgnored = toSnapshot(specs[1], "abc-invalid", wrongFirst);
    const wrongSecond = toSnapshot(specs[1], "2", invalidIgnored);
    fields[specs[1].fieldId] = wrongSecond;

    // Kolom 2: salah pertama lalu dikoreksi supervisor (firstAttemptCorrect tetap false)
    const beforeCorrection = toSnapshot(specs[2], "3");
    const correctedBase = applySupervisorCorrection(
      beforeCorrection,
      formatAnswerRaw(specs[2])
    );
    fields[specs[2].fieldId] = {
      ...correctedBase,
      status: deriveStatus(correctedBase),
    };

    const beforeSave: PayrollCaseState = {
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 1,
      fields,
    };
    savePayrollCaseState(beforeSave);

    const scoreBefore = scorePeriod(CASE_1_ID, buildScoreInputs(specs, beforeSave));
    const readinessBefore = evaluateCalcStepSaveReadiness(
      specs,
      beforeSave.fields,
      {},
      false
    );

    // Simulasi reload halaman: kosongkan cache in-memory lalu muat ulang dari localStorage
    clearPayrollCaseCache();
    const reloaded = loadPayrollCaseState(CASE_1_ID);

    const scoreAfter = scorePeriod(CASE_1_ID, buildScoreInputs(specs, reloaded));
    const readinessAfter = evaluateCalcStepSaveReadiness(
      specs,
      reloaded.fields,
      {},
      false
    );

    assert.deepEqual(reloaded.fields, beforeSave.fields);
    assert.equal(reloaded.fields[specs[0].fieldId]?.firstAttemptCorrect, true);
    assert.equal(reloaded.fields[specs[0].fieldId]?.attempts, 1);
    assert.equal(reloaded.fields[specs[1].fieldId]?.firstAttemptCorrect, false);
    assert.equal(reloaded.fields[specs[1].fieldId]?.attempts, 2);
    assert.equal(reloaded.fields[specs[1].fieldId]?.status, "tidak_sesuai");
    assert.equal(reloaded.fields[specs[2].fieldId]?.firstAttemptCorrect, false);
    assert.equal(reloaded.fields[specs[2].fieldId]?.supervisorCorrected, true);
    assert.equal(reloaded.fields[specs[2].fieldId]?.status, "dikoreksi");

    assert.deepEqual(scoreAfter, scoreBefore);
    assert.deepEqual(readinessAfter, readinessBefore);
    assert.equal(scoreAfter.firstAttemptCorrectCount, 1);
    assert.equal(scoreAfter.supervisorCorrectedCount, 1);

    // Jika peserta menghapus nilai kolom salah di draft setelah reload, Simpan langkah kembali nonaktif
    const readinessAfterDraftCleared = evaluateCalcStepSaveReadiness(
      specs,
      reloaded.fields,
      { [specs[1].fieldId]: "" },
      false
    );
    assert.equal(readinessAfterDraftCleared.canSave, false);
    assert.ok(readinessAfterDraftCleared.emptyFieldIds.includes(specs[1].fieldId));
  });

  it("menahan Simpan langkah setelah reload bila masih ada kolom kosong yang belum diisi", () => {
    const specs = getStepSpecs(CASE_1_ID, 1);
    assert.ok(specs.length >= 2);

    const onlyFirst: PayrollCaseState = {
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 1,
      fields: {
        [specs[0].fieldId]: toSnapshot(specs[0], formatAnswerRaw(specs[0])),
      },
    };
    savePayrollCaseState(onlyFirst);

    clearPayrollCaseCache();
    const reloaded = loadPayrollCaseState(CASE_1_ID);
    const readiness = evaluateCalcStepSaveReadiness(
      specs,
      reloaded.fields,
      {},
      false
    );

    assert.equal(readiness.canSave, false);
    assert.equal(readiness.emptyCount, specs.length - 1);
    assert.equal(readiness.invalidCount, 0);
  });
});

describe("G-47 Batch 3 — Keamanan operasi ulangi periode (repeatPeriodWithResult)", () => {
  beforeEach(() => {
    hadWindow = "window" in globalWithWindow;
    prevWindow = globalWithWindow.window;
    const mock = createConfigurableStorage();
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

  it("removeItem() melempar error -> ok false, rollback meta & data kasus, error tercatat tanpa notifikasi reset/cacheSync", () => {
    const seed = createConfigurableStorage();
    const publishedMeta = seedPublishedCase1(seed.storage);
    const metaBefore = seed.data.get(`payroll:meta`);
    const case1Before = seed.data.get(`payroll:case:${CASE_1_ID}`);

    const failingRemove = createConfigurableStorage({
      initial: seed.data,
      failRemoveKeys: new Set([`payroll:case:${CASE_1_ID}`]),
    });
    globalWithWindow.window = {
      localStorage: failingRemove.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let resetCalls = 0;
    let cacheSyncCalls = 0;
    const unsubReset = subscribePayrollReset(() => {
      resetCalls += 1;
    });
    const unsubCacheSync = subscribePayrollCacheSync(() => {
      cacheSyncCalls += 1;
    });

    try {
      const result = repeatPeriodWithResult(
        CASE_1_ID,
        applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
      );
      assert.equal(result.ok, false);
      assert.equal(result.rolledBack, true);
      assert.equal(result.partialFailure, false);
      assert.equal(result.reason, "delete_failed");
      assert.deepEqual(result.failedKeys, [`payroll:case:${CASE_1_ID}`]);
      assert.equal(failingRemove.data.get("payroll:meta"), metaBefore);
      assert.equal(failingRemove.data.get(`payroll:case:${CASE_1_ID}`), case1Before);
      assert.equal(getLastStorageWriteOk(), false);
      assert.equal(getPayrollStorageStatus().lastErrorReason, "delete_failed");
      assert.equal(getPayrollStorageStatus().failedWrites, 1);
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 0);
      assert.equal(loadPayrollCaseState(CASE_1_ID).published, true);
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });

  it("removeItem() gagal diam-diam (silent no-op) -> terdeteksi lewat verifikasi baca ulang & rollback utuh", () => {
    const seed = createConfigurableStorage();
    const publishedMeta = seedPublishedCase1(seed.storage);
    const metaBefore = seed.data.get("payroll:meta");

    const silentRemove = createConfigurableStorage({
      initial: seed.data,
      silentFailRemoveKeys: new Set([`payroll:case:${CASE_1_ID}`]),
    });
    globalWithWindow.window = {
      localStorage: silentRemove.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const result = repeatPeriodWithResult(
      CASE_1_ID,
      applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
    );
    assert.equal(result.ok, false);
    assert.equal(result.rolledBack, true);
    assert.equal(result.partialFailure, false);
    assert.equal(result.reason, "delete_failed");
    assert.equal(silentRemove.data.get("payroll:meta"), metaBefore);
    assert.equal(silentRemove.data.has(`payroll:case:${CASE_1_ID}`), true);
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(getPayrollStorageStatus().failedWrites, 1);
  });

  it("savePayrollMeta() gagal -> abort sebelum removeItem(), rolledBack false, tanpa notifikasi, seluruh data lama utuh", () => {
    const seed = createConfigurableStorage();
    const publishedMeta = seedPublishedCase1(seed.storage);
    const metaBefore = seed.data.get("payroll:meta");
    const case1Before = seed.data.get(`payroll:case:${CASE_1_ID}`);

    const failingMeta = createConfigurableStorage({
      initial: seed.data,
      failSetKeys: new Set(["payroll:meta"]),
    });
    globalWithWindow.window = {
      localStorage: failingMeta.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let resetCalls = 0;
    let cacheSyncCalls = 0;
    const unsubReset = subscribePayrollReset(() => {
      resetCalls += 1;
    });
    const unsubCacheSync = subscribePayrollCacheSync(() => {
      cacheSyncCalls += 1;
    });

    try {
      const result = repeatPeriodWithResult(
        CASE_1_ID,
        applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
      );
      assert.equal(result.ok, false);
      assert.equal(result.rolledBack, false);
      assert.equal(result.partialFailure, false);
      assert.equal(result.reason, "write_failed");
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 0);
      assert.equal(failingMeta.removeCalls.length, 0);
      assert.equal(failingMeta.data.get("payroll:meta"), metaBefore);
      assert.equal(failingMeta.data.get(`payroll:case:${CASE_1_ID}`), case1Before);
      assert.equal(getLastStorageWriteOk(), false);
      assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:meta");
      assert.equal(getPayrollStorageStatus().lastErrorReason, "write_failed");
      assert.deepEqual(loadPayrollMeta().publishedCaseIds, [CASE_1_ID]);
      assert.equal(loadPayrollCaseState(CASE_1_ID).published, true);
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });

  it("rollback gagal saat ulangi periode -> partialFailure true & cache/meta/disk konsisten tanpa data stale", () => {
    const seed = createConfigurableStorage();
    const publishedMeta = seedPublishedCase1(seed.storage);

    // Simulasi cache memori yang berbeda dari disk sebelum partialFailure
    // agar terbukti cache invalidation benar-benar memuat ulang kondisi aktual disk.
    const diskCaseRaw = JSON.stringify({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 7,
      published: true,
    });
    seed.data.set(`payroll:case:${CASE_1_ID}`, diskCaseRaw);
    const staleCacheTrigger = createConfigurableStorage({
      initial: seed.data,
      failSetKeys: new Set([`payroll:case:${CASE_1_ID}`]),
    });
    globalWithWindow.window = {
      localStorage: staleCacheTrigger.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
      currentStage: 1,
      published: false,
    });

    // Paksa removeItem gagal diam-diam pada CASE_1 dan gagal setItem meta saat rollback
    const partial = createConfigurableStorage({
      initial: seed.data,
      silentFailRemoveKeys: new Set([`payroll:case:${CASE_1_ID}`]),
    });
    const origSet = partial.storage.setItem.bind(partial.storage);
    let metaWrites = 0;
    partial.storage.setItem = (key: string, value: string) => {
      if (key === "payroll:meta") {
        metaWrites += 1;
        if (metaWrites >= 2) {
          throw new Error("QuotaExceededError:meta-rollback");
        }
      }
      origSet(key, value);
    };
    globalWithWindow.window = {
      localStorage: partial.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let resetCalls = 0;
    let cacheSyncCalls = 0;
    const unsubReset = subscribePayrollReset(() => {
      resetCalls += 1;
    });
    const unsubCacheSync = subscribePayrollCacheSync(() => {
      cacheSyncCalls += 1;
    });

    try {
      const result = repeatPeriodWithResult(
        CASE_1_ID,
        applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
      );
      assert.equal(result.ok, false);
      assert.equal(result.rolledBack, false);
      assert.equal(result.partialFailure, true);
      assert.ok(result.failedKeys.includes(`payroll:case:${CASE_1_ID}`));
      assert.ok(result.failedKeys.includes("payroll:meta"));
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 1);
      assert.ok(
        getPayrollStorageStatus().lastErrorMessage?.includes("Sebagian data progres gagal")
      );

      // Metadata mencerminkan kondisi aktual di disk (meta baru sempat tertulis lalu rollback gagal)
      assert.deepEqual(loadPayrollMeta().publishedCaseIds, []);
      assert.deepEqual(result.meta.publishedCaseIds, []);

      // Data kasus mencerminkan kondisi aktual di disk (masih published: true, stage: 7)
      const diskCase = loadPayrollCaseState(CASE_1_ID);
      assert.equal(diskCase.published, true);
      assert.equal(diskCase.currentStage, 7);

      // updatePayrollCaseState tidak boleh membaca cache stale (stage: 1, published: false)
      let observedPublished = false;
      let observedStage = -1;
      updatePayrollCaseState(CASE_1_ID, (prev) => {
        observedPublished = prev.published;
        observedStage = prev.currentStage;
        return prev;
      });
      assert.equal(observedPublished, true);
      assert.equal(observedStage, 7);
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });

  it("operasi ulangi periode sukses -> menghapus key target, memperbarui meta, menjaga periode lain, dan hanya memicu cacheSync", () => {
    const seed = createConfigurableStorage();
    const publishedMeta = seedPublishedCase1(seed.storage);
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_2_ID),
      started: true,
      currentStage: 2,
    });

    // Simulasikan error tulis sebelumnya pada CASE_1 agar terbukti ikut dibersihkan saat sukses
    const failOnce = createConfigurableStorage({
      initial: seed.data,
      failSetKeys: new Set([`payroll:case:${CASE_1_ID}`]),
    });
    globalWithWindow.window = {
      localStorage: failOnce.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({
      ...createDefaultCaseState(CASE_1_ID),
      started: true,
    });
    assert.equal(getLastStorageWriteOk(), false);

    // Storage pulih -> jalankan repeatPeriodWithResult
    globalWithWindow.window = {
      localStorage: seed.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let resetCalls = 0;
    let cacheSyncCalls = 0;
    let okInsideCacheSync: boolean | null = null;
    const unsubReset = subscribePayrollReset(() => {
      resetCalls += 1;
    });
    const unsubCacheSync = subscribePayrollCacheSync(() => {
      cacheSyncCalls += 1;
      okInsideCacheSync = getLastStorageWriteOk();
    });

    try {
      const result = repeatPeriodWithResult(
        CASE_1_ID,
        applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
      );
      assert.equal(result.ok, true);
      assert.deepEqual(result.failedKeys, []);
      assert.equal(result.rolledBack, false);
      assert.equal(result.partialFailure, false);
      assert.equal(seed.data.has(`payroll:case:${CASE_1_ID}`), false);
      assert.equal(seed.data.has(`payroll:case:${CASE_2_ID}`), true);
      assert.deepEqual(result.meta.publishedCaseIds, []);
      assert.deepEqual(result.meta.unlockedCaseIds, [CASE_2_ID]);
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 1);
      assert.equal(okInsideCacheSync, true);
      assert.equal(getLastStorageWriteOk(), true);

      // Pastikan cache CASE_1 sudah terinvalidasi lewat updatePayrollCaseState
      let observedPublished = true;
      updatePayrollCaseState(CASE_1_ID, (prev) => {
        observedPublished = prev.published;
        return prev;
      });
      assert.equal(observedPublished, false);
      assert.equal(loadPayrollCaseState(CASE_2_ID).currentStage, 2);
      assert.equal(
        getPeriodStatus(
          {
            caseId: CASE_1_ID,
            orderNo: 1,
            kind: "case",
            displayName: "Kasus 1",
            title: "Nov",
            periodLabel: "November 2026",
            team: "Produksi",
            processType: "Reguler",
            periodStart: "2026-10-18",
            periodEnd: "2026-11-17",
            workingDays: 21,
            taxMethod: "TER",
            payDate: "2026-11-25",
            payDateLabel: "25 November 2026",
            thrHolidayDate: null,
            thrHistoryMonth: null,
            unlockRequirement: "Selesaikan Demo",
            theme: "Reguler",
            employeeCount: 3,
            ticketCount: 5,
            fieldCount: 40,
            isGraded: true,
          },
          result.meta
        ),
        "open"
      );
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });

  it("abort awal (SSR, getItem meta throw, dan caseId demo) mengembalikan ok false dan rolledBack false", () => {
    const seed = createConfigurableStorage();
    const publishedMeta = seedPublishedCase1(seed.storage);

    // 1. caseId demo
    const demoResult = repeatPeriodWithResult("demo", publishedMeta);
    assert.equal(demoResult.ok, false);
    assert.equal(demoResult.rolledBack, false);
    assert.equal(demoResult.partialFailure, false);
    assert.equal(seed.data.has(`payroll:case:${CASE_1_ID}`), true);

    // 2. getItem(FULL_META_KEY) melempar error sebelum mutasi apa pun
    const metaReadFail = createConfigurableStorage({ initial: seed.data });
    const origGet = metaReadFail.storage.getItem.bind(metaReadFail.storage);
    metaReadFail.storage.getItem = (key: string) => {
      if (key === "payroll:meta") {
        throw new Error("SecurityError: getItem meta blocked");
      }
      return origGet(key);
    };
    globalWithWindow.window = {
      localStorage: metaReadFail.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const readFailResult = repeatPeriodWithResult(
      CASE_1_ID,
      applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
    );
    assert.equal(readFailResult.ok, false);
    assert.equal(readFailResult.rolledBack, false);
    assert.equal(readFailResult.partialFailure, false);
    assert.equal(readFailResult.reason, "unavailable");
    assert.equal(metaReadFail.setCalls.length, 0);
    assert.equal(metaReadFail.removeCalls.length, 0);

    // 3. localStorage tidak tersedia (SSR)
    delete globalWithWindow.window;
    const ssrResult = repeatPeriodWithResult(
      CASE_1_ID,
      applyRepeatPeriodToMeta(publishedMeta, CASE_1_ID)
    );
    assert.equal(ssrResult.ok, false);
    assert.equal(ssrResult.rolledBack, false);
    assert.equal(ssrResult.partialFailure, false);
    assert.equal(ssrResult.reason, "unavailable");
    assert.equal(getLastStorageWriteOk(), false);
  });
});
