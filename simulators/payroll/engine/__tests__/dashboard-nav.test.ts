import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveActivePeriodHref } from "../../components/DashboardView";
import { PAYROLL_ROUTES } from "../../constants";
import { PAYROLL_PERIODS } from "../../data/cases";
import {
  applyFinishDemoToMeta,
  applyPublishToMeta,
  createDefaultMeta,
  getPeriodsWithStatus,
  getProgressSummary,
} from "../../storage";
import type { PayrollPeriodWithStatus } from "../../types";

describe("Navigasi Beranda (DashboardView — resolveActivePeriodHref)", () => {
  it("Demo belum ditinjau mengarahkan CTA utama & kartu tugas langsung ke Persiapan Demo", () => {
    const meta = createDefaultMeta();
    const summary = getProgressSummary(meta);

    assert.equal(summary.nextActionPeriod?.caseId, "demo");
    assert.equal(
      resolveActivePeriodHref(summary.nextActionPeriod, "persiapan"),
      PAYROLL_ROUTES.workspaceStep("demo", "persiapan")
    );
    assert.equal(
      resolveActivePeriodHref(summary.nextActionPeriod, null),
      "/payroll/payroll-run/demo/persiapan"
    );
  });

  it("Demo sudah ditinjau mengarahkan ke Persiapan Kasus 1 dan mengikuti tahap aktif saat berjalan", () => {
    const meta = applyFinishDemoToMeta(createDefaultMeta());
    const summary = getProgressSummary(meta);

    assert.equal(summary.nextActionPeriod?.caseId, "nov-2026-imn");
    assert.equal(
      resolveActivePeriodHref(summary.nextActionPeriod, "persiapan"),
      "/payroll/payroll-run/nov-2026-imn/persiapan"
    );
    assert.equal(
      resolveActivePeriodHref(summary.nextActionPeriod, "hitung-2"),
      "/payroll/payroll-run/nov-2026-imn/hitung-2"
    );
  });

  it("periode terkunci atau tidak ada periode aktif (semua selesai) fallback ke daftar Payroll Run", () => {
    let meta = applyFinishDemoToMeta(createDefaultMeta());
    const case1 = getPeriodsWithStatus(meta).find(
      (item) => item.caseId === "nov-2026-imn"
    );
    if (!case1) {
      throw new Error("Kasus 1 tidak ditemukan");
    }
    const case1Locked: PayrollPeriodWithStatus = {
      ...case1,
      status: "locked",
      statusLabel: "Terkunci",
    };

    assert.equal(
      resolveActivePeriodHref(case1Locked, "persiapan"),
      PAYROLL_ROUTES.payrollRun
    );
    assert.equal(
      resolveActivePeriodHref(null, null),
      PAYROLL_ROUTES.payrollRun
    );

    // Selesaikan seluruh Kasus 1–6
    for (const period of PAYROLL_PERIODS) {
      if (period.kind === "case") {
        meta = applyPublishToMeta(meta, period.caseId);
      }
    }
    const allDoneSummary = getProgressSummary(meta);
    assert.equal(allDoneSummary.nextActionPeriod, null);
    assert.equal(
      resolveActivePeriodHref(allDoneSummary.nextActionPeriod, null),
      PAYROLL_ROUTES.payrollRun
    );
  });
});
