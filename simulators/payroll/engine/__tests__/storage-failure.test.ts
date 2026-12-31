import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  clearPayrollCaseCache,
  createDefaultCaseState,
  loadPayrollCaseState,
  savePayrollCaseState,
  updatePayrollCaseState,
} from "../../case-storage";
import type { PayrollMetaState } from "../../types";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  createDefaultMeta,
  dismissPayrollStorageError,
  getLastStorageWriteOk,
  getPayrollStorageStatus,
  loadPayrollMeta,
  logoutParticipantWithResult,
  resetPayrollStorageStatus,
  resetSimulationProgressWithResult,
  savePayrollMeta,
  saveParticipant,
  subscribePayrollCacheSync,
  subscribePayrollReset,
} from "../../storage";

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

function captureWindowState(): void {
  hadWindow = "window" in globalWithWindow;
  prevWindow = globalWithWindow.window;
}

function restoreWindowState(): void {
  if (hadWindow) {
    globalWithWindow.window = prevWindow;
  } else {
    delete globalWithWindow.window;
  }
}

function createWorkingStorage(): { storage: StorageMock; data: Map<string, string> } {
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

function createFailingStorage(initial?: Map<string, string>): {
  storage: StorageMock;
  data: Map<string, string>;
} {
  const data = new Map<string, string>(initial);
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
      setItem() {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      },
    },
  };
}

describe("Batch 2 — G-43: Penanganan kegagalan penyimpanan localStorage", () => {
  beforeEach(() => {
    captureWindowState();
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
  });

  afterEach(() => {
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    restoreWindowState();
  });

  it("1. penyimpanan meta & case berhasil -> status OK tanpa pesan error", () => {
    const mock = createWorkingStorage();
    globalWithWindow.window = {
      localStorage: mock.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    saveParticipant({
      nama: "Budi Santoso",
      program: "Bootcamp",
      kelas: "HR Payroll 1",
    });
    savePayrollCaseState({
      ...createDefaultCaseState("nov-2026-imn"),
      started: true,
    });

    const status = getPayrollStorageStatus();
    assert.equal(getLastStorageWriteOk(), true);
    assert.equal(status.lastWriteSucceeded, true);
    assert.equal(status.failedWrites, 0);
    assert.equal(status.lastErrorReason, null);
    assert.equal(status.lastErrorMessage, null);
    assert.ok(mock.data.has("payroll:meta"));
    assert.ok(mock.data.has("payroll:case:nov-2026-imn"));
  });

  it("2. penyimpanan gagal (QuotaExceededError) -> tidak dianggap berhasil & data lama tetap utuh", () => {
    const initial = new Map<string, string>([
      [
        "payroll:meta",
        JSON.stringify({
          ...createDefaultMeta(),
          participant: {
            nama: "Peserta Lama",
            program: "WPB",
            kelas: "Kelas Lama",
          },
        }),
      ],
    ]);
    const failing = createFailingStorage(initial);
    globalWithWindow.window = {
      localStorage: failing.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    saveParticipant({
      nama: "Peserta Baru",
      program: "Bootcamp",
      kelas: "Kelas Baru",
    });

    const status = getPayrollStorageStatus();
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(status.lastWriteSucceeded, false);
    assert.equal(status.failedWrites, 1);
    assert.equal(status.lastErrorKey, "payroll:meta");
    assert.equal(status.lastErrorReason, "write_failed");
    assert.ok(status.lastErrorMessage?.includes("Gagal menyimpan progres"));
    assert.equal(status.dismissed, false);

    // Data lama di localStorage tidak terhapus atau tertimpa
    const persisted = JSON.parse(failing.data.get("payroll:meta") ?? "{}");
    assert.equal(persisted.participant?.nama, "Peserta Lama");
  });

  it("3. localStorage tidak tersedia (window undefined / diblokir) -> reason 'unavailable' & tidak dianggap berhasil", () => {
    delete globalWithWindow.window;

    savePayrollCaseState({
      ...createDefaultCaseState("des-2026-imn"),
      started: true,
    });

    let status = getPayrollStorageStatus();
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(status.lastErrorReason, "unavailable");
    assert.equal(status.lastErrorKey, "payroll:case:des-2026-imn");
    assert.ok(status.lastErrorMessage?.includes("tidak tersedia"));

    // Simulasi getter window.localStorage melempar SecurityError
    resetPayrollStorageStatus();
    const blockedWindow = {
      addEventListener: () => {},
      removeEventListener: () => {},
    } as {
      localStorage?: StorageMock;
      addEventListener: () => void;
      removeEventListener: () => void;
    };
    Object.defineProperty(blockedWindow, "localStorage", {
      get() {
        throw new Error("SecurityError: Access is denied");
      },
    });
    globalWithWindow.window = blockedWindow;

    savePayrollMeta(createDefaultMeta());
    status = getPayrollStorageStatus();
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(status.lastErrorReason, "unavailable");
    assert.equal(status.failedWrites, 1);
  });

  it("4. pesan error tetap muncul bila kunci lain gagal dan baru bersih setelah kunci yang gagal berhasil ditulis", () => {
    const failing = createFailingStorage();
    globalWithWindow.window = {
      localStorage: failing.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    savePayrollCaseState({
      ...createDefaultCaseState("nov-2026-imn"),
      started: true,
    });
    assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:case:nov-2026-imn");

    // User menutup pesan secara manual
    dismissPayrollStorageError();
    assert.equal(getPayrollStorageStatus().dismissed, true);

    // Ganti ke storage normal: simpan payroll:meta tidak boleh menghapus error payroll:case:nov-2026-imn
    const working = createWorkingStorage();
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    savePayrollMeta(createDefaultMeta());
    assert.equal(
      getPayrollStorageStatus().lastErrorKey,
      "payroll:case:nov-2026-imn"
    );
    assert.ok(getPayrollStorageStatus().lastErrorMessage !== null);

    // Baru setelah kunci yang gagal berhasil disimpan, pesan error bersih
    savePayrollCaseState({
      ...createDefaultCaseState("nov-2026-imn"),
      started: true,
    });
    assert.equal(getPayrollStorageStatus().lastErrorKey, null);
    assert.equal(getPayrollStorageStatus().lastErrorMessage, null);
    assert.equal(getLastStorageWriteOk(), true);
  });

  it("5. periode demo tidak memicu status gagal simpan meski localStorage tidak tersedia", () => {
    delete globalWithWindow.window;

    savePayrollCaseState({
      ...createDefaultCaseState("demo"),
      started: true,
    });

    const status = getPayrollStorageStatus();
    assert.equal(getLastStorageWriteOk(), true);
    assert.equal(status.failedWrites, 0);
    assert.equal(status.lastErrorMessage, null);
  });
});

interface ConfigurableStorageOptions {
  initial?: Map<string, string>;
  failSetKeys?: Set<string> | "all";
  failRemoveKeys?: Set<string> | "all";
  silentFailRemoveKeys?: Set<string>;
}

function createConfigurableStorage(opts: ConfigurableStorageOptions = {}): {
  storage: StorageMock;
  data: Map<string, string>;
  setCalls: string[];
  removeCalls: string[];
} {
  const data = new Map<string, string>(opts.initial);
  const setCalls: string[] = [];
  const removeCalls: string[] = [];
  return {
    data,
    setCalls,
    removeCalls,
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
        if (
          opts.failRemoveKeys === "all" ||
          opts.failRemoveKeys?.has(key)
        ) {
          throw new Error(`RemoveFailed:${key}`);
        }
        if (opts.silentFailRemoveKeys?.has(key)) {
          return;
        }
        data.delete(key);
      },
      setItem(key: string, value: string) {
        setCalls.push(key);
        if (opts.failSetKeys === "all" || opts.failSetKeys?.has(key)) {
          const err = new Error(`QuotaExceededError:${key}`);
          err.name = "QuotaExceededError";
          throw err;
        }
        data.set(key, String(value));
      },
    },
  };
}

function seedTwoCasesProgress(mock: { storage: StorageMock; data: Map<string, string> }) {
  globalWithWindow.window = {
    localStorage: mock.storage,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  savePayrollCaseState({
    ...createDefaultCaseState("nov-2026-imn"),
    started: true,
    currentStage: 7,
    published: true,
    approvalStatus: "approved",
  });
  savePayrollCaseState({
    ...createDefaultCaseState("des-2026-imn"),
    started: true,
    currentStage: 3,
  });

  let meta: PayrollMetaState = {
    ...createDefaultMeta(),
    participant: {
      nama: "Selvi Ijayanti",
      program: "Bootcamp",
      kelas: "Batch 5",
    },
    lastCaseId: "des-2026-imn",
  };
  meta = applyFinishDemoToMeta(meta);
  meta = applyPublishToMeta(meta, "nov-2026-imn");
  savePayrollMeta(meta);
}

describe("Batch 2.1 — G-43: Keamanan reset progres & logout", () => {
  beforeEach(() => {
    captureWindowState();
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
  });

  afterEach(() => {
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    restoreWindowState();
  });

  it("6. reset gagal saat penulisan metadata gagal -> tidak ada key kasus yang dihapus", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);
    const metaBefore = working.data.get("payroll:meta");
    const case1Before = working.data.get("payroll:case:nov-2026-imn");
    const case2Before = working.data.get("payroll:case:des-2026-imn");

    const failingMeta = createConfigurableStorage({
      initial: working.data,
      failSetKeys: new Set(["payroll:meta"]),
    });
    globalWithWindow.window = {
      localStorage: failingMeta.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const result = resetSimulationProgressWithResult();
    assert.equal(result.ok, false);
    assert.equal(result.rolledBack, false);
    assert.equal(result.partialFailure, false);
    assert.equal(result.reason, "write_failed");
    assert.deepEqual(result.failedKeys, ["payroll:meta"]);
    assert.equal(failingMeta.removeCalls.length, 0);

    // Seluruh data lama tetap utuh
    assert.equal(failingMeta.data.get("payroll:meta"), metaBefore);
    assert.equal(failingMeta.data.get("payroll:case:nov-2026-imn"), case1Before);
    assert.equal(failingMeta.data.get("payroll:case:des-2026-imn"), case2Before);
    assert.equal(result.meta.demoReviewed, true);
    assert.deepEqual(result.meta.publishedCaseIds, ["nov-2026-imn"]);
    assert.equal(loadPayrollCaseState("nov-2026-imn").published, true);
    assert.equal(getLastStorageWriteOk(), false);
  });

  it("7. reset gagal saat satu key kasus gagal dihapus -> rollback meta & key lain yang sempat terhapus", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);
    const metaBefore = working.data.get("payroll:meta");
    const case1Before = working.data.get("payroll:case:nov-2026-imn");
    const case2Before = working.data.get("payroll:case:des-2026-imn");

    const failingRemove = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingRemove.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const result = resetSimulationProgressWithResult();
    assert.equal(result.ok, false);
    assert.equal(result.rolledBack, true);
    assert.equal(result.partialFailure, false);
    assert.equal(result.reason, "delete_failed");
    assert.deepEqual(result.failedKeys, ["payroll:case:des-2026-imn"]);

    // Data lama tidak dinyatakan terhapus dan dipulihkan utuh
    assert.equal(failingRemove.data.get("payroll:meta"), metaBefore);
    assert.equal(failingRemove.data.get("payroll:case:nov-2026-imn"), case1Before);
    assert.equal(failingRemove.data.get("payroll:case:des-2026-imn"), case2Before);
    assert.equal(loadPayrollMeta().demoReviewed, true);
    assert.equal(loadPayrollCaseState("nov-2026-imn").published, true);
    assert.equal(loadPayrollCaseState("des-2026-imn").currentStage, 3);
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(getPayrollStorageStatus().lastErrorReason, "delete_failed");
    assert.ok(
      getPayrollStorageStatus().lastErrorMessage?.includes("belum dinyatakan terhapus")
    );
  });

  it("8. reset gagal pada dua key kasus sekaligus -> kedua key tercatat gagal & rollback utuh", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);
    const metaBefore = working.data.get("payroll:meta");

    const failingTwo = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:nov-2026-imn"]),
      silentFailRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingTwo.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const result = resetSimulationProgressWithResult();
    assert.equal(result.ok, false);
    assert.equal(result.rolledBack, true);
    assert.deepEqual(result.failedKeys.sort(), [
      "payroll:case:des-2026-imn",
      "payroll:case:nov-2026-imn",
    ]);
    assert.equal(failingTwo.data.get("payroll:meta"), metaBefore);
    assert.ok(failingTwo.data.has("payroll:case:nov-2026-imn"));
    assert.ok(failingTwo.data.has("payroll:case:des-2026-imn"));
    assert.equal(getLastStorageWriteOk(), false);
  });

  it("9. dua key berbeda gagal ditulis, pulih satu saja -> error tetap aktif hingga keduanya pulih", () => {
    const failing = createConfigurableStorage({ failSetKeys: "all" });
    globalWithWindow.window = {
      localStorage: failing.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    savePayrollCaseState({ ...createDefaultCaseState("des-2026-imn"), started: true });

    assert.equal(getPayrollStorageStatus().failedWrites, 2);
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:case:des-2026-imn");

    // Pulihkan storage dan simpan hanya des-2026-imn
    const working = createConfigurableStorage();
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    savePayrollCaseState({ ...createDefaultCaseState("des-2026-imn"), started: true });
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:case:nov-2026-imn");
    assert.ok(getPayrollStorageStatus().lastErrorMessage !== null);

    // Baru setelah nov-2026-imn juga berhasil ditulis, error benar-benar bersih
    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getLastStorageWriteOk(), true);
    assert.equal(getPayrollStorageStatus().lastErrorKey, null);
    assert.equal(getPayrollStorageStatus().lastErrorMessage, null);
  });

  it("10. reset gagal lalu rollback juga gagal -> partialFailure true & tidak dinyatakan sukses", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    const partialStorage = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    const origSetItem = partialStorage.storage.setItem.bind(partialStorage.storage);
    let metaWriteCount = 0;
    partialStorage.storage.setItem = (key: string, value: string) => {
      if (key === "payroll:meta") {
        metaWriteCount += 1;
        if (metaWriteCount >= 2) {
          throw new Error("QuotaExceededError:rollback");
        }
      }
      if (key === "payroll:case:nov-2026-imn") {
        throw new Error("QuotaExceededError:restore-case1");
      }
      origSetItem(key, value);
    };
    globalWithWindow.window = {
      localStorage: partialStorage.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const result = resetSimulationProgressWithResult();
    assert.equal(result.ok, false);
    assert.equal(result.rolledBack, false);
    assert.equal(result.partialFailure, true);
    assert.ok(result.failedKeys.includes("payroll:case:des-2026-imn"));
    assert.ok(result.failedKeys.includes("payroll:case:nov-2026-imn"));
    assert.ok(result.failedKeys.includes("payroll:meta"));
    assert.ok(
      getPayrollStorageStatus().lastErrorMessage?.includes("Sebagian data progres gagal")
    );
  });

  it("11. reset berhasil sepenuhnya -> key kasus bersih, error lama ikut bersih, identitas tetap utuh", () => {
    const working = createConfigurableStorage();
    working.data.set("legal-contract:meta", '{"keep":true}');
    seedTwoCasesProgress(working);

    // Simulasikan error tulis sebelumnya pada nov-2026-imn
    const failingOnce = createConfigurableStorage({
      initial: working.data,
      failSetKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingOnce.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getLastStorageWriteOk(), false);

    // Kini storage pulih dan reset dijalankan
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const result = resetSimulationProgressWithResult();
    assert.equal(result.ok, true);
    assert.deepEqual(result.failedKeys, []);
    assert.equal(result.rolledBack, false);
    assert.equal(result.partialFailure, false);
    assert.equal(result.meta.participant?.nama, "Selvi Ijayanti");
    assert.equal(result.meta.demoReviewed, false);
    assert.deepEqual(result.meta.publishedCaseIds, []);
    assert.equal(working.data.has("payroll:case:nov-2026-imn"), false);
    assert.equal(working.data.has("payroll:case:des-2026-imn"), false);
    assert.equal(working.data.get("legal-contract:meta"), '{"keep":true}');
    assert.equal(loadPayrollCaseState("nov-2026-imn").published, false);
    assert.equal(getLastStorageWriteOk(), true);
    assert.equal(getPayrollStorageStatus().lastErrorMessage, null);
  });

  it("12. logout tanpa hapus progres: sukses menjaga progres, gagal tidak mengosongkan peserta", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    // Gagal menulis metadata saat logout
    const failingMeta = createConfigurableStorage({
      initial: working.data,
      failSetKeys: new Set(["payroll:meta"]),
    });
    globalWithWindow.window = {
      localStorage: failingMeta.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const failedResult = logoutParticipantWithResult({ clearProgress: false });
    assert.equal(failedResult.ok, false);
    assert.equal(failedResult.meta.participant?.nama, "Selvi Ijayanti");
    assert.equal(loadPayrollMeta().participant?.nama, "Selvi Ijayanti");
    assert.equal(getLastStorageWriteOk(), false);

    // Berhasil logout tanpa hapus progres
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const okResult = logoutParticipantWithResult({ clearProgress: false });
    assert.equal(okResult.ok, true);
    assert.equal(okResult.meta.participant, null);
    assert.equal(okResult.meta.demoReviewed, true);
    assert.deepEqual(okResult.meta.publishedCaseIds, ["nov-2026-imn"]);
    assert.ok(working.data.has("payroll:case:nov-2026-imn"));
    assert.ok(working.data.has("payroll:case:des-2026-imn"));
    assert.equal(getLastStorageWriteOk(), true);
  });

  it("13. logout dengan hapus progres: gagal hapus melakukan rollback, sukses membersihkan seluruh payroll:", () => {
    const working = createConfigurableStorage();
    working.data.set("ppic:case:1", '{"keep":true}');
    seedTwoCasesProgress(working);
    const metaBefore = working.data.get("payroll:meta");

    // Gagal hapus satu key kasus
    const failingRemove = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingRemove.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const failedLogout = logoutParticipantWithResult({ clearProgress: true });
    assert.equal(failedLogout.ok, false);
    assert.equal(failedLogout.rolledBack, true);
    assert.equal(failedLogout.reason, "delete_failed");
    assert.equal(failingRemove.data.get("payroll:meta"), metaBefore);
    assert.ok(failingRemove.data.has("payroll:case:nov-2026-imn"));
    assert.ok(failingRemove.data.has("payroll:case:des-2026-imn"));
    assert.equal(failedLogout.meta.participant?.nama, "Selvi Ijayanti");

    // Berhasil logout & hapus progres
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const okLogout = logoutParticipantWithResult({ clearProgress: true });
    assert.equal(okLogout.ok, true);
    assert.equal(okLogout.meta.participant, null);
    assert.equal(okLogout.meta.demoReviewed, false);
    assert.equal(working.data.has("payroll:case:nov-2026-imn"), false);
    assert.equal(working.data.has("payroll:case:des-2026-imn"), false);
    assert.equal(working.data.get("ppic:case:1"), '{"keep":true}');
    assert.equal(getLastStorageWriteOk(), true);
  });

  it("14. kegagalan baru setelah pesan error ditutup memunculkan kembali pesan (dismissed = false)", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    const failingWrite = createConfigurableStorage({
      initial: working.data,
      failSetKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingWrite.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getPayrollStorageStatus().dismissed, false);

    dismissPayrollStorageError();
    assert.equal(getPayrollStorageStatus().dismissed, true);

    // Kegagalan baru saat reset (gagal hapus des-2026-imn)
    const failingDelete = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingDelete.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const resetResult = resetSimulationProgressWithResult();
    assert.equal(resetResult.ok, false);
    assert.equal(getPayrollStorageStatus().dismissed, false);
    assert.equal(getPayrollStorageStatus().lastErrorReason, "delete_failed");
    assert.ok(getPayrollStorageStatus().lastErrorMessage !== null);
  });

  it("15. reset saat localStorage tidak tersedia (SSR) mengembalikan ok false & reason unavailable", () => {
    delete globalWithWindow.window;

    const resetResult = resetSimulationProgressWithResult();
    assert.equal(resetResult.ok, false);
    assert.equal(resetResult.reason, "unavailable");
    assert.equal(getLastStorageWriteOk(), false);

    const logoutResult = logoutParticipantWithResult({ clearProgress: true });
    assert.equal(logoutResult.ok, false);
    assert.equal(logoutResult.reason, "unavailable");
  });

  it("16. rollback saat payroll:meta semula tidak ada menghapus kembali payroll:meta yang baru dibuat", () => {
    const failingRemove = createConfigurableStorage({
      initial: new Map<string, string>([
        ["payroll:case:nov-2026-imn", JSON.stringify({ ...createDefaultCaseState("nov-2026-imn"), started: true })],
      ]),
      failRemoveKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failingRemove.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const result = resetSimulationProgressWithResult();
    assert.equal(result.ok, false);
    assert.equal(result.rolledBack, true);
    assert.equal(failingRemove.data.has("payroll:meta"), false);
    assert.ok(failingRemove.data.has("payroll:case:nov-2026-imn"));
  });
});

describe("Batch 2.2 — G-43: Perbaikan wajib cache sync, error per-key & regresi rollback", () => {
  beforeEach(() => {
    captureWindowState();
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
  });

  afterEach(() => {
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    restoreWindowState();
  });

  it("17. partialFailure menginvalidasi caseCache agar pembacaan state tidak stale dibanding localStorage", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    const partialStorage = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    const origSetItem = partialStorage.storage.setItem.bind(partialStorage.storage);
    let metaWriteCount = 0;
    partialStorage.storage.setItem = (key: string, value: string) => {
      if (key === "payroll:meta") {
        metaWriteCount += 1;
        if (metaWriteCount >= 2) {
          throw new Error("QuotaExceededError:meta-rollback");
        }
      }
      if (key === "payroll:case:nov-2026-imn") {
        throw new Error("QuotaExceededError:case1-rollback");
      }
      origSetItem(key, value);
    };
    globalWithWindow.window = {
      localStorage: partialStorage.storage,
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
      const result = resetSimulationProgressWithResult();
      assert.equal(result.ok, false);
      assert.equal(result.partialFailure, true);
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 1);

      // Pastikan localStorage untuk nov-2026-imn memang sudah terhapus
      assert.equal(partialStorage.data.has("payroll:case:nov-2026-imn"), false);

      // updatePayrollCaseState() membaca caseCache ?? loadPayrollCaseState() —
      // tidak boleh lagi mengembalikan data cache lama (published: true, stage: 7).
      let observedPrevPublished = true;
      let observedPrevStage = -1;
      updatePayrollCaseState("nov-2026-imn", (prev) => {
        observedPrevPublished = prev.published;
        observedPrevStage = prev.currentStage;
        return prev;
      });
      const loadedFromDisk = loadPayrollCaseState("nov-2026-imn");
      assert.equal(observedPrevPublished, false);
      assert.equal(observedPrevStage, 0);
      assert.equal(loadedFromDisk.published, false);
      assert.equal(loadedFromDisk.currentStage, 0);
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });

  it("18. error per-key: kombinasi write_failed + delete_failed dan prioritas partialFailure tetap akurat", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    // 1) nov-2026-imn gagal tulis (write_failed)
    const failWriteNov = createConfigurableStorage({
      initial: working.data,
      failSetKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failWriteNov.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:case:nov-2026-imn");
    assert.equal(getPayrollStorageStatus().lastErrorReason, "write_failed");

    // 2) des-2026-imn gagal hapus saat reset (delete_failed, rollback berhasil)
    const failDeleteDes = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failDeleteDes.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const resetResult = resetSimulationProgressWithResult();
    assert.equal(resetResult.ok, false);
    assert.equal(resetResult.rolledBack, true);
    assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:case:des-2026-imn");
    assert.equal(getPayrollStorageStatus().lastErrorReason, "delete_failed");
    assert.ok(
      getPayrollStorageStatus().lastErrorMessage?.includes("Gagal menghapus data progres lama")
    );

    // 3) pulihkan hanya des-2026-imn -> status harus kembali ke error milik nov-2026-imn (write_failed)
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({ ...createDefaultCaseState("des-2026-imn"), started: true });
    assert.equal(getLastStorageWriteOk(), false);
    assert.equal(getPayrollStorageStatus().lastErrorKey, "payroll:case:nov-2026-imn");
    assert.equal(getPayrollStorageStatus().lastErrorReason, "write_failed");
    assert.ok(
      getPayrollStorageStatus().lastErrorMessage?.includes("Gagal menyimpan progres")
    );

    // 4) pulihkan nov-2026-imn -> baru seluruh error bersih
    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getLastStorageWriteOk(), true);
    assert.equal(getPayrollStorageStatus().lastErrorKey, null);
    assert.equal(getPayrollStorageStatus().lastErrorMessage, null);

    // 5) Pastikan partialFailure tidak tertimpa oleh write_failed biasa dari key lain
    const partialStorage = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    const origSetItem = partialStorage.storage.setItem.bind(partialStorage.storage);
    let metaWriteCount = 0;
    partialStorage.storage.setItem = (key: string, value: string) => {
      if (key === "payroll:meta") {
        metaWriteCount += 1;
        if (metaWriteCount >= 2) {
          throw new Error("QuotaExceededError:meta-rollback");
        }
      }
      origSetItem(key, value);
    };
    globalWithWindow.window = {
      localStorage: partialStorage.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const partialRes = resetSimulationProgressWithResult();
    assert.equal(partialRes.partialFailure, true);
    dismissPayrollStorageError();
    assert.equal(getPayrollStorageStatus().dismissed, true);

    // write_failed biasa pada nov-2026-imn harus memunculkan banner lagi namun tetap menampilkan pesan partialFailure
    const failWriteNovAgain = createConfigurableStorage({
      initial: partialStorage.data,
      failSetKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failWriteNovAgain.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getPayrollStorageStatus().dismissed, false);
    assert.ok(
      getPayrollStorageStatus().lastErrorMessage?.includes("Sebagian data progres gagal")
    );
  });

  it("19. listener reset membaca status storage yang sudah dibersihkan saat reset sukses", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    // Picu kegagalan tulis sebelumnya pada nov-2026-imn
    const failNov = createConfigurableStorage({
      initial: working.data,
      failSetKeys: new Set(["payroll:case:nov-2026-imn"]),
    });
    globalWithWindow.window = {
      localStorage: failNov.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    savePayrollCaseState({ ...createDefaultCaseState("nov-2026-imn"), started: true });
    assert.equal(getLastStorageWriteOk(), false);

    // Kembalikan ke storage normal dan pantau status di dalam callback resetListener
    globalWithWindow.window = {
      localStorage: working.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let listenerCalls = 0;
    let okInsideListener: boolean | null = null;
    let errorKeyInsideListener: string | null = "not-checked";
    const unsub = subscribePayrollReset(() => {
      listenerCalls += 1;
      okInsideListener = getLastStorageWriteOk();
      errorKeyInsideListener = getPayrollStorageStatus().lastErrorKey;
    });

    try {
      const result = resetSimulationProgressWithResult();
      assert.equal(result.ok, true);
      assert.equal(listenerCalls, 1);
      assert.equal(okInsideListener, true);
      assert.equal(errorKeyInsideListener, null);
    } finally {
      unsub();
    }
  });

  it("20. getItem(FULL_META_KEY) gagal saat snapshot awal -> batal tanpa mutasi atau notifikasi reset", () => {
    const mock = createConfigurableStorage();
    seedTwoCasesProgress(mock);
    const origGetItem = mock.storage.getItem.bind(mock.storage);
    mock.storage.getItem = (key: string) => {
      if (key === "payroll:meta") {
        throw new Error("SecurityError: getItem meta blocked");
      }
      return origGetItem(key);
    };
    mock.setCalls.length = 0;
    mock.removeCalls.length = 0;

    let resetCalls = 0;
    let cacheSyncCalls = 0;
    const unsubReset = subscribePayrollReset(() => {
      resetCalls += 1;
    });
    const unsubCacheSync = subscribePayrollCacheSync(() => {
      cacheSyncCalls += 1;
    });

    try {
      const result = resetSimulationProgressWithResult();
      assert.equal(result.ok, false);
      assert.equal(result.reason, "unavailable");
      assert.equal(mock.setCalls.length, 0);
      assert.equal(mock.removeCalls.length, 0);
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 0);
      assert.equal(getLastStorageWriteOk(), false);
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });

  it("21. getItem() gagal saat pra-baca atau verifikasi penghapusan -> rollback penuh", () => {
    // Subtest A: getItem throws saat pra-baca des-2026-imn
    const workingA = createConfigurableStorage();
    seedTwoCasesProgress(workingA);
    const metaBeforeA = workingA.data.get("payroll:meta");
    const case1BeforeA = workingA.data.get("payroll:case:nov-2026-imn");

    const preReadFail = createConfigurableStorage({ initial: workingA.data });
    const origGetA = preReadFail.storage.getItem.bind(preReadFail.storage);
    preReadFail.storage.getItem = (key: string) => {
      if (key === "payroll:case:des-2026-imn") {
        throw new Error("SecurityError: pre-read failed");
      }
      return origGetA(key);
    };
    globalWithWindow.window = {
      localStorage: preReadFail.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const resultA = resetSimulationProgressWithResult();
    assert.equal(resultA.ok, false);
    assert.equal(resultA.rolledBack, true);
    assert.equal(resultA.reason, "unavailable");
    assert.deepEqual(resultA.failedKeys, ["payroll:case:des-2026-imn"]);
    assert.equal(preReadFail.data.get("payroll:meta"), metaBeforeA);
    assert.equal(preReadFail.data.get("payroll:case:nov-2026-imn"), case1BeforeA);

    // Subtest B: getItem throws saat verifikasi baca ulang sesudah removeItem(des-2026-imn)
    resetPayrollStorageStatus();
    clearPayrollCaseCache();
    const workingB = createConfigurableStorage();
    seedTwoCasesProgress(workingB);
    const metaBeforeB = workingB.data.get("payroll:meta");
    const case1BeforeB = workingB.data.get("payroll:case:nov-2026-imn");

    const verifyFail = createConfigurableStorage({ initial: workingB.data });
    const origGetB = verifyFail.storage.getItem.bind(verifyFail.storage);
    const origRemoveB = verifyFail.storage.removeItem.bind(verifyFail.storage);
    let desRemoveAttempted = false;
    verifyFail.storage.removeItem = (key: string) => {
      if (key === "payroll:case:des-2026-imn") {
        desRemoveAttempted = true;
      }
      origRemoveB(key);
    };
    verifyFail.storage.getItem = (key: string) => {
      if (key === "payroll:case:des-2026-imn" && desRemoveAttempted) {
        throw new Error("SecurityError: verify-read failed");
      }
      return origGetB(key);
    };
    globalWithWindow.window = {
      localStorage: verifyFail.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    const resultB = resetSimulationProgressWithResult();
    assert.equal(resultB.ok, false);
    assert.equal(resultB.rolledBack, true);
    assert.equal(resultB.reason, "unavailable");
    assert.deepEqual(resultB.failedKeys, ["payroll:case:des-2026-imn"]);
    assert.equal(verifyFail.data.get("payroll:meta"), metaBeforeB);
    assert.equal(verifyFail.data.get("payroll:case:nov-2026-imn"), case1BeforeB);
  });

  it("22. rollback setItem() gagal diam-diam (silent no-op) terdeteksi lewat verifikasi baca ulang", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    const silentRollback = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set(["payroll:case:des-2026-imn"]),
    });
    const origSetItem = silentRollback.storage.setItem.bind(silentRollback.storage);
    let metaWriteCount = 0;
    silentRollback.storage.setItem = (key: string, value: string) => {
      // Tidak melempar error, namun diam-diam mengabaikan rollback
      if (key === "payroll:meta") {
        metaWriteCount += 1;
        if (metaWriteCount >= 2) {
          return;
        }
      }
      if (key === "payroll:case:nov-2026-imn") {
        return;
      }
      origSetItem(key, value);
    };
    globalWithWindow.window = {
      localStorage: silentRollback.storage,
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    let cacheSyncCalls = 0;
    const unsubCacheSync = subscribePayrollCacheSync(() => {
      cacheSyncCalls += 1;
    });

    try {
      const result = resetSimulationProgressWithResult();
      assert.equal(result.ok, false);
      assert.equal(result.rolledBack, false);
      assert.equal(result.partialFailure, true);
      assert.deepEqual(result.failedKeys.sort(), [
        "payroll:case:des-2026-imn",
        "payroll:case:nov-2026-imn",
        "payroll:meta",
      ]);
      assert.equal(cacheSyncCalls, 1);
      assert.equal(
        loadPayrollCaseState("nov-2026-imn").published,
        false
      );
      assert.ok(
        getPayrollStorageStatus().lastErrorMessage?.includes("Sebagian data progres gagal")
      );
    } finally {
      unsubCacheSync();
    }
  });

  it("23. rollback berhasil tidak memicu resetListeners maupun cacheSyncListeners dan failedWrites hanya naik 1", () => {
    const working = createConfigurableStorage();
    seedTwoCasesProgress(working);

    const failRemoveBoth = createConfigurableStorage({
      initial: working.data,
      failRemoveKeys: new Set([
        "payroll:case:des-2026-imn",
        "payroll:case:jan-2027-imn",
      ]),
    });
    globalWithWindow.window = {
      localStorage: failRemoveBoth.storage,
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
      const result = resetSimulationProgressWithResult();
      assert.equal(result.ok, false);
      assert.equal(result.rolledBack, true);
      assert.equal(result.partialFailure, false);
      assert.equal(resetCalls, 0);
      assert.equal(cacheSyncCalls, 0);
      assert.ok(failRemoveBoth.setCalls.includes("payroll:case:nov-2026-imn"));
      assert.equal(getPayrollStorageStatus().failedWrites, 1);
    } finally {
      unsubReset();
      unsubCacheSync();
    }
  });
});
