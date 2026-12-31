import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAllCalcStepModels,
  formatAnswerRaw,
  type CalcFieldSpec,
} from "../../calc-fields";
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
import { getSopQuizzesByCase } from "../../data/quizzes";
import {
  checkAnswer,
  createInitialFieldAttemptState,
  parsePercentInput,
  recordFieldAttempt,
  scorePeriod,
} from "../index";
import type { PayrollFieldAttemptSnapshot } from "../../types";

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

function toSnapshot(
  spec: CalcFieldSpec,
  raw: string,
  prev?: PayrollFieldAttemptSnapshot
): PayrollFieldAttemptSnapshot {
  const result = recordFieldAttempt(spec, prev, raw, {
    rupiahTolerance: getPayrollParams().rupiahTolerance,
  });
  const status = result.state.supervisorCorrected
    ? "dikoreksi"
    : result.state.isCorrect
      ? "sesuai"
      : result.state.attempts > 0
        ? "tidak_sesuai"
        : "belum";
  return { ...result.state, status };
}

describe("Tahap 1 — BUG-01: Artefak angka pada opsi kuis", () => {
  it("menampilkan opsi A='12' dan B='16' pada Kasus 2 Verifikasi SOP #3 tanpa mengubah opsi C maupun kunci", () => {
    const sopQuizzes = getSopQuizzesByCase("des-2026-imn");
    const q3 = sopQuizzes.find((q) => q.order === 3);
    assert.ok(q3, "Soal Verifikasi SOP #3 Kasus 2 harus ada");
    assert.equal(q3.options.A, "12");
    assert.equal(q3.options.B, "16");
    assert.equal(q3.options.C, "17,5");
    assert.equal(q3.correctOption, "B");
    assert.equal(q3.wrongReasons.B, null);
    assert.ok(q3.wrongReasons.A && q3.wrongReasons.C);
  });
});

describe("Tahap 1 — BUG-02: Validasi tombol Simpan langkah", () => {
  it("1. semua kolom kosong -> tombol tidak aktif", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const readiness = evaluateCalcStepSaveReadiness(specs, {}, {}, false);
    assert.equal(readiness.canSave, false);
    assert.equal(readiness.emptyCount, specs.length);
    assert.equal(readiness.invalidCount, 0);
  });

  it("2. sebagian kolom terisi valid -> tombol tidak aktif", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const first = specs[0];
    const states: Record<string, PayrollFieldAttemptSnapshot> = {
      [first.fieldId]: toSnapshot(first, formatAnswerRaw(first)),
    };
    const readiness = evaluateCalcStepSaveReadiness(specs, states, {}, false);
    assert.equal(readiness.canSave, false);
    assert.equal(readiness.emptyCount, specs.length - 1);
    assert.equal(readiness.invalidCount, 0);
  });

  it("3. ada input berformat tidak valid (draft atau menggantikan nilai lama) -> tombol tidak aktif", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const states: Record<string, PayrollFieldAttemptSnapshot> = {};
    const drafts: Record<string, string> = {};

    specs.forEach((spec, idx) => {
      if (idx === 0) {
        // Peserta pernah isi salah valid, lalu mengetik format Inggris tidak valid tanpa blur
        states[spec.fieldId] = toSnapshot(spec, "1000");
        drafts[spec.fieldId] = "6,000,000";
      } else {
        states[spec.fieldId] = toSnapshot(spec, formatAnswerRaw(spec));
      }
    });

    const readiness = evaluateCalcStepSaveReadiness(
      specs,
      states,
      drafts,
      false
    );
    assert.equal(readiness.canSave, false);
    assert.equal(readiness.emptyCount, 0);
    assert.equal(readiness.invalidCount, 1);
    assert.deepEqual(readiness.invalidFieldIds, [specs[0].fieldId]);
  });

  it("3b. mengosongkan kembali draft kolom yang sebelumnya salah valid -> tombol kembali tidak aktif", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const states: Record<string, PayrollFieldAttemptSnapshot> = {};
    for (const spec of specs) {
      states[spec.fieldId] = toSnapshot(spec, "1000");
    }
    const drafts: Record<string, string> = { [specs[0].fieldId]: "   " };

    const readiness = evaluateCalcStepSaveReadiness(
      specs,
      states,
      drafts,
      false
    );
    assert.equal(readiness.canSave, false);
    assert.equal(readiness.emptyCount, 1);
    assert.deepEqual(readiness.emptyFieldIds, [specs[0].fieldId]);
  });

  it("4. semua kolom terisi format valid dan jawaban benar -> dapat disimpan tanpa koreksi supervisor", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const states: Record<string, PayrollFieldAttemptSnapshot> = {};
    for (const spec of specs) {
      states[spec.fieldId] = toSnapshot(spec, formatAnswerRaw(spec));
    }

    const readiness = evaluateCalcStepSaveReadiness(specs, states, {}, false);
    assert.equal(readiness.canSave, true);
    assert.equal(readiness.emptyCount, 0);
    assert.equal(readiness.invalidCount, 0);
    assert.equal(readiness.pendingCorrectionCount, 0);
  });

  it("5. semua kolom terisi format valid tetapi ada jawaban salah -> dapat disimpan (masuk alur koreksi supervisor)", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const states: Record<string, PayrollFieldAttemptSnapshot> = {};
    const drafts: Record<string, string> = {};

    specs.forEach((spec, idx) => {
      if (idx === specs.length - 1) {
        // Draft valid (format Rp) namun nilainya salah
        drafts[spec.fieldId] = "Rp 1.000.000";
      } else {
        states[spec.fieldId] = toSnapshot(spec, formatAnswerRaw(spec));
      }
    });

    const readiness = evaluateCalcStepSaveReadiness(
      specs,
      states,
      drafts,
      false
    );
    assert.equal(readiness.canSave, true);
    assert.equal(readiness.emptyCount, 0);
    assert.equal(readiness.invalidCount, 0);
    assert.equal(readiness.pendingCorrectionCount, 1);
  });

  it("6. jawaban kosong tidak pernah tercatat sebagai percobaan salah atau menurunkan skor", () => {
    const specs = getStepSpecs("nov-2026-imn", 1);
    const target = specs[0];
    const initial = createInitialFieldAttemptState(target.fieldId);

    const emptyAttempt = recordFieldAttempt(target, initial, "   ", {
      rupiahTolerance: getPayrollParams().rupiahTolerance,
    });
    assert.equal(emptyAttempt.check.status, "empty");
    assert.equal(emptyAttempt.countedAttempt, false);
    assert.equal(emptyAttempt.state.attempts, 0);
    assert.equal(emptyAttempt.state.firstAttemptCorrect, null);

    // Setelah itu peserta mengisi benar -> percobaan pertama tetap dihitung benar (skor 100%)
    const validCorrect = recordFieldAttempt(
      target,
      emptyAttempt.state,
      formatAnswerRaw(target),
      { rupiahTolerance: getPayrollParams().rupiahTolerance }
    );
    assert.equal(validCorrect.countedAttempt, true);
    assert.equal(validCorrect.state.attempts, 1);
    assert.equal(validCorrect.state.firstAttemptCorrect, true);

    const summary = scorePeriod(
      target.caseId,
      [
        {
          fieldId: target.fieldId,
          caseId: target.caseId,
          empId: target.empId,
          ticketCode: target.ticketCode,
          stepTitle: target.stepTitle,
          label: target.label,
          employeeName: target.employeeName,
          state: validCorrect.state,
        },
      ],
      { isGraded: true }
    );
    assert.equal(summary.score, 100);
    assert.equal(summary.firstAttemptIncorrectCount, 0);
  });

  it("mendukung pemulihan state dari lastRaw valid pasca-reload ketika drafts kosong", () => {
    const specs = getStepSpecs("nov-2026-imn", 4); // PPh 21 (memiliki rupiah, kategori TER, persen)
    const states: Record<string, PayrollFieldAttemptSnapshot> = {};
    for (const spec of specs) {
      states[spec.fieldId] = toSnapshot(spec, formatAnswerRaw(spec));
    }

    const readiness = evaluateCalcStepSaveReadiness(specs, states, {}, false);
    assert.equal(readiness.canSave, true);
    assert.equal(readiness.emptyCount, 0);
    assert.equal(readiness.invalidCount, 0);
  });
});

describe("Tahap 1 — BUG-03: Catatan input Tarif TER", () => {
  it("menampilkan instruksi baru yang menyatakan tanda % boleh dipakai atau dihilangkan", () => {
    const specs = getStepSpecs("nov-2026-imn", 4);
    const rateSpec = specs.find((s) => s.fieldKey === "rt");
    assert.ok(rateSpec, "Field Tarif TER (rt) harus ada pada Kasus 1 langkah 4");
    assert.equal(
      rateSpec.detail.note,
      "Boleh dengan atau tanpa tanda %, misalnya 1,25 atau 1,25%."
    );
  });

  it("parser dan checker tetap menerima format tanpa % ('1,25') maupun dengan % ('1,25%')", () => {
    const withoutPct = parsePercentInput("1,25");
    const withPct = parsePercentInput("1,25%");
    assert.equal(withoutPct.ok, true);
    assert.equal(withPct.ok, true);
    if (withoutPct.ok && withPct.ok) {
      assert.equal(withoutPct.value, 1.25);
      assert.equal(withPct.value, 1.25);
    }

    const specs = getStepSpecs("nov-2026-imn", 4);
    const rateSpec = specs.find((s) => s.fieldKey === "rt");
    assert.ok(rateSpec);
    const expectedRaw = formatAnswerRaw(rateSpec);
    assert.equal(checkAnswer(rateSpec, expectedRaw).isCorrect, true);
    assert.equal(checkAnswer(rateSpec, `${expectedRaw}%`).isCorrect, true);
  });
});
