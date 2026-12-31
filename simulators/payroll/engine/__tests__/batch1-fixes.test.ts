import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldClearInlineErrorOnChange } from "../../components/CalcStepView";
import { canCloseDemoTour } from "../../components/DemoTourOverlay";
import {
  formatHourMinutes,
  parseDayStartEnd,
} from "../../components/DocumentViewerModal";
import { DEMO_TOUR_STEPS, DEMO_TOUR_TOTAL_STEPS } from "../../data/demo-tour";

describe("Batch 1 — G-21: Stale inlineErrors pada onChange", () => {
  it("menghapus error lama saat input rupiah diubah menjadi format valid atau kosong", () => {
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "6000000"), true);
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "Rp 6.000.000"), true);
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "(129.402)"), true);
    assert.equal(shouldClearInlineErrorOnChange("rupiah", ""), true);
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "   "), true);
  });

  it("tetap mempertahankan error saat input rupiah masih berformat invalid", () => {
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "6,000,000"), false);
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "6abc"), false);
    assert.equal(shouldClearInlineErrorOnChange("rupiah", "1000,123"), false);
  });

  it("bekerja konsisten untuk bilangan desimal dan persen", () => {
    assert.equal(shouldClearInlineErrorOnChange("exact_number", "21,5"), true);
    assert.equal(shouldClearInlineErrorOnChange("exact_number", "21.50"), true);
    assert.equal(shouldClearInlineErrorOnChange("exact_number", "21,555"), false);

    assert.equal(shouldClearInlineErrorOnChange("percent", "1,25"), true);
    assert.equal(shouldClearInlineErrorOnChange("percent", "1,25%"), true);
    assert.equal(shouldClearInlineErrorOnChange("percent", "1,25%%"), false);
  });
});

describe("Batch 1 — G-13: Tutup tur & Escape pada langkah 21 mode pengulangan", () => {
  it("tidak mengizinkan penutupan pada tur pertama di seluruh 21 langkah (termasuk langkah 21)", () => {
    assert.equal(DEMO_TOUR_STEPS.length, DEMO_TOUR_TOTAL_STEPS);
    assert.equal(DEMO_TOUR_TOTAL_STEPS, 21);
    assert.equal(canCloseDemoTour(true), false);
  });

  it("mengizinkan penutupan pada mode pengulangan di seluruh langkah termasuk langkah 21", () => {
    assert.equal(canCloseDemoTour(false), true);
  });
});

describe("Batch 1 — G-38: Format jam lembur pecahan dan pergantian hari", () => {
  it("memformat jam pecahan tanpa memotong menit (mis. 17,5 -> 17.30)", () => {
    assert.equal(formatHourMinutes(17.5), "17.30");
    assert.deepEqual(parseDayStartEnd("workday", 0.5), {
      start: "17.00",
      end: "17.30",
    });
    assert.deepEqual(parseDayStartEnd("workday", 1.5), {
      start: "17.00",
      end: "18.30",
    });
    assert.deepEqual(parseDayStartEnd("restday", 8.5), {
      start: "07.00",
      end: "16.30",
    });
    assert.deepEqual(parseDayStartEnd("holiday", 4.5), {
      start: "07.00",
      end: "12.30",
    });
  });

  it("menjaga format angka bulat tetap benar (dengan & tanpa jam istirahat)", () => {
    assert.deepEqual(parseDayStartEnd("workday", 3), {
      start: "17.00",
      end: "20.00",
    });
    assert.deepEqual(parseDayStartEnd("restday", 4), {
      start: "07.00",
      end: "11.00",
    });
    assert.deepEqual(parseDayStartEnd("restday", 8), {
      start: "07.00",
      end: "16.00",
    });
    assert.deepEqual(parseDayStartEnd("holiday", 8), {
      start: "07.00",
      end: "16.00",
    });
  });

  it("menangani pergantian hari (lewat pukul 24.00) dengan benar", () => {
    assert.equal(formatHourMinutes(24), "00.00");
    assert.equal(formatHourMinutes(24.5), "00.30");
    assert.deepEqual(parseDayStartEnd("workday", 7.5), {
      start: "17.00",
      end: "00.30",
    });
    assert.equal(formatHourMinutes(23.9999), "00.00");
  });
});
