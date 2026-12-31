import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildFieldCheckOptions } from "../../components/CalcStepView";
import { PAYROLL_PARAMS } from "../../data/params";
import {
  type AnswerSpec,
  recordFieldAttempt,
} from "../checker";

function makeExactNumberSpec(expected: number): AnswerSpec {
  return {
    fieldId: "test:emp:exact",
    caseId: "nov-2026-imn",
    empId: "EMP-1",
    ticketCode: "TIK-1",
    fieldKey: "jam_ekuivalen",
    label: "Jam lembur ekuivalen",
    kind: "exact_number",
    expected,
    tolerance: 0,
  };
}

function makePercentSpec(expectedDecimal: number): AnswerSpec {
  return {
    fieldId: "test:emp:percent",
    caseId: "nov-2026-imn",
    empId: "EMP-1",
    ticketCode: "TIK-1",
    fieldKey: "tarif_ter",
    label: "Tarif TER",
    kind: "percent",
    expected: expectedDecimal,
    tolerance: 0,
  };
}

function makeRupiahSpec(expected: number): AnswerSpec {
  return {
    fieldId: "test:emp:rupiah",
    caseId: "nov-2026-imn",
    empId: "EMP-1",
    ticketCode: "TIK-1",
    fieldKey: "upah_pokok",
    label: "Upah pokok",
    kind: "rupiah",
    expected,
    tolerance: PAYROLL_PARAMS.rupiahTolerance,
  };
}

describe("G-23 — Forward exactCompareDecimals ke recordFieldAttempt", () => {
  it("buildFieldCheckOptions meneruskan exactCompareDecimals bila diberikan dan memakai default saat undefined", () => {
    assert.deepEqual(buildFieldCheckOptions(5), { rupiahTolerance: 5 });
    assert.deepEqual(buildFieldCheckOptions(5, undefined), {
      rupiahTolerance: 5,
    });
    assert.deepEqual(buildFieldCheckOptions(5, 0), {
      rupiahTolerance: 5,
      exactCompareDecimals: 0,
    });
    assert.deepEqual(buildFieldCheckOptions(5, 1), {
      rupiahTolerance: 5,
      exactCompareDecimals: 1,
    });
    assert.deepEqual(
      buildFieldCheckOptions(
        PAYROLL_PARAMS.rupiahTolerance,
        PAYROLL_PARAMS.exactCompareDecimals
      ),
      {
        rupiahTolerance: 5,
        exactCompareDecimals: 2,
      }
    );
    assert.deepEqual(buildFieldCheckOptions(5, 3), {
      rupiahTolerance: 5,
      exactCompareDecimals: 3,
    });
  });

  it("exact_number mematuhi presisi exactCompareDecimals yang berbeda (0, 1, 2, dan 3)", () => {
    // Kunci 10.123 vs input string 10,12:
    // - pada 2 desimal (default): round(10.12*100) === round(10.123*100) -> benar
    // - pada 3 desimal: round(10.12*1000) !== round(10.123*1000) -> salah
    const spec = makeExactNumberSpec(10.123);
    const defaultRes = recordFieldAttempt(
      spec,
      undefined,
      "10,12",
      buildFieldCheckOptions(5)
    );
    assert.equal(defaultRes.check.isCorrect, true);
    assert.equal(defaultRes.countedAttempt, true);
    assert.equal(defaultRes.state.firstAttemptCorrect, true);

    const decimals2Res = recordFieldAttempt(
      spec,
      undefined,
      "10,12",
      buildFieldCheckOptions(5, 2)
    );
    assert.equal(decimals2Res.check.isCorrect, true);

    const decimals3Res = recordFieldAttempt(
      spec,
      undefined,
      "10,12",
      buildFieldCheckOptions(5, 3)
    );
    assert.equal(decimals3Res.check.isCorrect, false);
    assert.equal(decimals3Res.countedAttempt, true);
    assert.equal(decimals3Res.state.firstAttemptCorrect, false);

    // Kunci 10.2 vs input 10,24:
    // - pada 0 desimal: round(10.24) === round(10.2) -> benar
    // - pada 1 desimal: round(10.24*10)=102 === round(10.2*10)=102 -> benar
    // - pada 2 desimal: 1024 !== 1020 -> salah
    const specTenths = makeExactNumberSpec(10.2);
    assert.equal(
      recordFieldAttempt(
        specTenths,
        undefined,
        "10,24",
        buildFieldCheckOptions(5, 0)
      ).check.isCorrect,
      true
    );
    assert.equal(
      recordFieldAttempt(
        specTenths,
        undefined,
        "10,24",
        buildFieldCheckOptions(5, 1)
      ).check.isCorrect,
      true
    );
    assert.equal(
      recordFieldAttempt(
        specTenths,
        undefined,
        "10,24",
        buildFieldCheckOptions(5, 2)
      ).check.isCorrect,
      false
    );
  });

  it("percent mematuhi presisi exactCompareDecimals (dalam satuan titik persen)", () => {
    // 1.25% (0.0125) vs input "1,2%" (1.2):
    // - pada 0 desimal: round(1.2) === round(1.25) -> 1 === 1 -> benar
    // - pada 1 desimal: round(1.2*10)=12 vs round(1.25*10)=13 -> salah
    // - pada 2 desimal (default): 120 !== 125 -> salah
    const spec = makePercentSpec(0.0125);
    assert.equal(
      recordFieldAttempt(spec, undefined, "1,2%", buildFieldCheckOptions(5, 0))
        .check.isCorrect,
      true
    );
    assert.equal(
      recordFieldAttempt(spec, undefined, "1,2%", buildFieldCheckOptions(5, 1))
        .check.isCorrect,
      false
    );
    assert.equal(
      recordFieldAttempt(spec, undefined, "1,2%", buildFieldCheckOptions(5))
        .check.isCorrect,
      false
    );

    // 1.254% (0.01254) vs input "1,25%":
    // - pada 2 desimal: benar
    // - pada 3 desimal: salah
    const specFine = makePercentSpec(0.01254);
    assert.equal(
      recordFieldAttempt(
        specFine,
        undefined,
        "1,25%",
        buildFieldCheckOptions(5, 2)
      ).check.isCorrect,
      true
    );
    assert.equal(
      recordFieldAttempt(
        specFine,
        undefined,
        "1,25%",
        buildFieldCheckOptions(5, 3)
      ).check.isCorrect,
      false
    );
  });

  it("first-attempt scoring, toleransi rupiah, dan penolakan format invalid tidak berubah", () => {
    const exactSpec = makeExactNumberSpec(10.123);
    const invalidRes = recordFieldAttempt(
      exactSpec,
      undefined,
      "10,123",
      buildFieldCheckOptions(5, 3)
    );
    assert.equal(invalidRes.check.status, "invalid");
    assert.equal(invalidRes.countedAttempt, false);
    assert.equal(invalidRes.state.attempts, 0);
    assert.equal(invalidRes.state.firstAttemptCorrect, null);

    // Percobaan valid pertama salah pada 3 desimal -> mengunci firstAttemptCorrect = false
    const wrongFirst = recordFieldAttempt(
      exactSpec,
      invalidRes.state,
      "10,12",
      buildFieldCheckOptions(5, 3)
    );
    assert.equal(wrongFirst.check.status, "incorrect");
    assert.equal(wrongFirst.countedAttempt, true);
    assert.equal(wrongFirst.state.attempts, 1);
    assert.equal(wrongFirst.state.firstAttemptCorrect, false);

    // Rupiah tetap menggunakan rupiahTolerance (tidak terpengaruh exactCompareDecimals)
    const rupiahSpec = makeRupiahSpec(6000000);
    assert.equal(
      recordFieldAttempt(
        rupiahSpec,
        undefined,
        "6000005",
        buildFieldCheckOptions(5, 3)
      ).check.isCorrect,
      true
    );
    assert.equal(
      recordFieldAttempt(
        rupiahSpec,
        undefined,
        "6000006",
        buildFieldCheckOptions(5, 3)
      ).check.isCorrect,
      false
    );
  });
});
