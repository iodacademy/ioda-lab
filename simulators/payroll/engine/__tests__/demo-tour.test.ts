import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { clearPayrollCaseCache } from "../../case-storage";
import {
  TARGET_SEARCH_TIMEOUT_MS,
  shouldRetryTargetSearch,
} from "../../components/DemoTourOverlay";
import { resolveTourRouteSyncAction } from "../../components/DemoTourProvider";
import { GuideDrawer } from "../../components/ReadOnlyDataDrawers";
import { PAYROLL_ROUTES } from "../../constants";
import {
  DEMO_TOUR_STEPS,
  DEMO_TOUR_TOTAL_STEPS,
  getDemoTourFinishLabel,
  resolvePostDemoRoute,
} from "../../data/demo-tour";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  createDefaultMeta,
  getPeriodStatus,
  resetPayrollStorageStatus,
  resetSimulationProgress,
  savePayrollMeta,
} from "../../storage";
import { PAYROLL_PERIODS } from "../../data/cases";
import type { PayrollMetaState, PayrollPeriod } from "../../types";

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

describe("PR 4 — Demo Tour Interaktif 21 Langkah", () => {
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

  it("memuat tepat 21 langkah berurutan dengan target selector dan route valid", () => {
    assert.equal(DEMO_TOUR_TOTAL_STEPS, 21);
    assert.equal(DEMO_TOUR_STEPS.length, 21);

    const allowedRoutes = new Set<string>([
      PAYROLL_ROUTES.payrollRun,
      PAYROLL_ROUTES.workspaceStep("demo", "persiapan"),
      PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
      PAYROLL_ROUTES.workspaceStep("demo", "approval"),
      PAYROLL_ROUTES.workspaceStep("demo", "publikasi"),
    ]);

    DEMO_TOUR_STEPS.forEach((step, idx) => {
      assert.equal(step.index, idx);
      assert.equal(step.number, idx + 1);
      assert.ok(step.title.trim().length > 0);
      assert.ok(step.description.trim().length > 0);
      assert.ok(step.targetSelector.trim().length > 0);
      assert.ok(
        allowedRoutes.has(step.route),
        `Route tidak valid pada langkah ${step.number}: ${step.route}`
      );
      assert.equal(step.description.toLowerCase().includes("sidebar"), false);
      assert.equal(
        step.description.toLowerCase().includes("staf payroll"),
        false
      );
    });
  });

  it("mengadaptasi Langkah 2 ke navigasi horizontal, serta menandai drawer SOP/Inbox & tips", () => {
    const step2 = DEMO_TOUR_STEPS[1];
    assert.ok(step2);
    assert.ok(step2.description.startsWith("Navigasi atas berisi"));
    assert.ok(step2.description.includes("Payroll Officer"));

    assert.equal(DEMO_TOUR_STEPS[7]?.drawer, "sop");
    assert.equal(DEMO_TOUR_STEPS[12]?.expandTips, true);
    assert.equal(DEMO_TOUR_STEPS[15]?.drawer, "inbox");
    assert.equal(DEMO_TOUR_STEPS[20]?.route, PAYROLL_ROUTES.payrollRun);
  });

  it("resolvePostDemoRoute dan tombol akhir mengarah tepat ke Persiapan Kasus 1", () => {
    assert.equal(resolvePostDemoRoute(), "/payroll/payroll-run/nov-2026-imn/persiapan");
    assert.equal(getDemoTourFinishLabel(), "Buka Payroll November 2026");
  });

  it("memastikan langkah 21 saja tidak menandai demoReviewed dan finish menjaga progres Kasus 1–6", () => {
    // 1. Belum selesai: hanya sampai langkah 21 tanpa klik tombol akhir
    const beforeFinish = savePayrollMeta({
      ...createDefaultMeta(),
      participant: {
        nama: "Selvi Ijayanti",
        program: "Bootcamp",
        kelas: "Batch 5",
      },
      demoReviewed: false,
    });
    assert.equal(beforeFinish.demoReviewed, false);
    assert.equal(getPeriodStatus(getPeriod("nov-2026-imn"), beforeFinish), "locked");
    assert.equal(memoryStorage.getItem("payroll:case:demo"), null);

    // 2. Peserta menekan "Buka Payroll November 2026" -> applyFinishDemoToMeta dipanggil
    const finished = savePayrollMeta(applyFinishDemoToMeta(beforeFinish));
    assert.equal(finished.demoReviewed, true);
    assert.equal(getPeriodStatus(getPeriod("demo"), finished), "done");
    assert.equal(getPeriodStatus(getPeriod("nov-2026-imn"), finished), "open");
    assert.equal(memoryStorage.getItem("payroll:case:demo"), null);

    // 3. Tur ulang setelah Kasus 1–2 punya progres tidak mengubah progres kasus tersebut
    let progressed: PayrollMetaState = {
      ...finished,
      submittedCaseIds: ["nov-2026-imn"],
    };
    progressed = applyPublishToMeta(progressed, "nov-2026-imn");
    const afterRevisit = applyFinishDemoToMeta(progressed);
    assert.equal(afterRevisit, progressed);
    assert.deepEqual(afterRevisit.publishedCaseIds, ["nov-2026-imn"]);
    assert.deepEqual(afterRevisit.unlockedCaseIds, ["des-2026-imn"]);
    assert.deepEqual(afterRevisit.submittedCaseIds, ["nov-2026-imn"]);
  });

  it("PR4-M1: shouldRetryTargetSearch memakai batas waktu wall-clock 3 detik", () => {
    assert.equal(TARGET_SEARCH_TIMEOUT_MS, 3000);
    assert.equal(shouldRetryTargetSearch(0), true);
    assert.equal(shouldRetryTargetSearch(1500), true);
    assert.equal(shouldRetryTargetSearch(2999), true);
    assert.equal(shouldRetryTargetSearch(3000), false);
    assert.equal(shouldRetryTargetSearch(4500), false);
    assert.equal(shouldRetryTargetSearch(Number.NaN), false);
  });

  it("PR4-M2: resolveTourRouteSyncAction menyinkronkan Back/Forward tanpa infinite redirect", () => {
    const stepRoute = PAYROLL_ROUTES.workspaceStep("demo", "persiapan");

    // Tur tidak aktif / sudah sesuai route / navigasi in-flight -> none
    assert.equal(
      resolveTourRouteSyncAction({
        isActive: false,
        isFirstRun: true,
        inFlightRoute: null,
        pathname: PAYROLL_ROUTES.payrollRun,
        stepRoute,
      }),
      "none"
    );
    assert.equal(
      resolveTourRouteSyncAction({
        isActive: true,
        isFirstRun: true,
        inFlightRoute: null,
        pathname: stepRoute,
        stepRoute,
      }),
      "none"
    );
    assert.equal(
      resolveTourRouteSyncAction({
        isActive: true,
        isFirstRun: true,
        inFlightRoute: stepRoute,
        pathname: PAYROLL_ROUTES.payrollRun,
        stepRoute,
      }),
      "none"
    );

    // Back/Forward saat tur pertama -> sync_route (sekali saja karena dijaga inFlightRoute)
    assert.equal(
      resolveTourRouteSyncAction({
        isActive: true,
        isFirstRun: true,
        inFlightRoute: null,
        pathname: PAYROLL_ROUTES.payrollRun,
        stepRoute,
      }),
      "sync_route"
    );

    // Back/Forward saat tur ulang -> close_tour tanpa redirect paksa
    assert.equal(
      resolveTourRouteSyncAction({
        isActive: true,
        isFirstRun: false,
        inFlightRoute: null,
        pathname: PAYROLL_ROUTES.payrollRun,
        stepRoute,
      }),
      "close_tour"
    );
  });

  it("G-40: GuideDrawer selalu menampilkan tombol ulangi tur tanpa fallback 'Segera tersedia'", () => {
    let repeatCalls = 0;
    const handleRepeat = () => {
      repeatCalls += 1;
    };

    const element = GuideDrawer({
      open: true,
      onRepeatTour: handleRepeat,
      onClose: () => {},
    });

    const texts: string[] = [];
    let repeatButtonOnClick: (() => void) | undefined;

    const visit = (node: unknown): void => {
      if (node === null || node === undefined || typeof node === "boolean") {
        return;
      }
      if (typeof node === "string" || typeof node === "number") {
        texts.push(String(node));
        return;
      }
      if (Array.isArray(node)) {
        for (const item of node) visit(item);
        return;
      }
      if (typeof node === "object" && "props" in node) {
        const props = (node as { props?: Record<string, unknown> }).props;
        if (!props) return;
        if (
          typeof props.children === "string" &&
          props.children === "Ulangi tur contoh terpandu" &&
          typeof props.onClick === "function"
        ) {
          repeatButtonOnClick = props.onClick as () => void;
        }
        visit(props.children);
      }
    };

    visit(element);

    const joined = texts.join(" ");
    assert.equal(joined.includes("Segera tersedia"), false);
    assert.ok(joined.includes("Ulangi tur contoh terpandu"));
    assert.equal(typeof repeatButtonOnClick, "function");
    repeatButtonOnClick?.();
    assert.equal(repeatCalls, 1);
  });
});
