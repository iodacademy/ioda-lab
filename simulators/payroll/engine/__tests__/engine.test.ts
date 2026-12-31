/**
 * Unit test permanen untuk mesin perhitungan, parser, checker, scoring, dan
 * fixture 256 kunci jawaban sheet "Isian" (Stage 2.5).
 *
 * Menggunakan modul bawaan Node (`node:test` dan `node:assert/strict`) tanpa
 * dependency npm baru. Cara menjalankan dengan TypeScript devDependency yang ada:
 *
 *   node --input-type=module -e "..."  (lihat laporan Stage 2.5 atau helper loader TS)
 *
 * Catatan penting:
 * - Pengujian toleransi produksi (±Rp5 untuk Angka rupiah, 0 untuk Bilangan persis
 *   dan Persen persis) dipisahkan secara tegas dari pengujian strict (`rupiahTolerance: 0`).
 * - Seluruh 256 kunci jawaban diambil dari fixture `excel-reference.ts` yang mengacu
 *   pada "Data Acuan Simulator Payroll v6.1 (update catatan web developer, 28 Des 2026)".
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PAYROLL_PERIODS } from "../../data/cases";
import { PAYROLL_EMPLOYEES } from "../../data/employees";
import { PAYROLL_OVERTIME_LOGS } from "../../data/overtime";
import {
  PASAL_17_BRACKETS,
  PAYROLL_PARAMS,
  PTKP_TABLE,
  TER_TABLE,
} from "../../data/params";
import { PAYROLL_YTD_INCOME_INPUTS } from "../../data/ytd-income";
import {
  type EmployeePayrollResult,
  type FieldAttemptState,
  PayrollValidationError,
  type ScoreFieldInput,
  type TerCategory,
  applySupervisorCorrection,
  calculateDatasetPayroll,
  calculateEquivalentHours,
  calculateFirstAttemptScore,
  calculateMonthlyWage,
  calculatePaidDays,
  checkAnswer,
  createInitialFieldAttemptState,
  decimalToPercentPoints,
  parseExactNumberInput,
  parsePercentInput,
  parseRupiahInput,
  parseTerCategoryInput,
  percentPointsToDecimal,
  recordFieldAttempt,
  scorePeriod,
  shouldShowCalculationDetails,
  validateEmployee,
  validateOvertimeLog,
} from "../index";
import {
  EXCEL_ISIAN_KEYS,
  EXCEL_ISIAN_SUMMARY,
  type ExcelAnswerKeyFixture,
} from "./fixtures/excel-reference";

function formatParticipantInput(spec: ExcelAnswerKeyFixture, value: number | string): string {
  if (spec.kind === "percent" && typeof value === "number") {
    return String(decimalToPercentPoints(value)).replace(".", ",");
  }
  if (spec.kind === "exact_number" && typeof value === "number") {
    return String(value).replace(".", ",");
  }
  if (spec.kind === "rupiah" && typeof value === "number") {
    const absStr = Math.abs(value)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return value < 0 ? `(${absStr})` : absStr;
  }
  return String(value);
}

function getEngineFieldValue(
  employee: EmployeePayrollResult,
  fieldKey: string
): number | string | null {
  switch (fieldKey) {
    case "hk":
      return employee.paidDays;
    case "up":
      return employee.periodWage;
    case "jam":
      return employee.hourlyRateRounded;
    case "eq":
      return employee.totalEquivalentHours;
    case "lb":
      return employee.overtimePay;
    case "mk":
      return employee.thrTenureMonths;
    case "thr":
      return employee.thrAmount;
    case "kes":
      return employee.bpjs.bpjsKesEmployee;
    case "jht":
      return employee.bpjs.jhtEmployee;
    case "jp":
      return employee.bpjs.jpEmployee;
    case "br":
      return employee.grossIncome;
    case "cat":
      return employee.terCategory;
    case "rt":
      return employee.terRate;
    case "pph":
      return employee.pph21Current;
    case "brd":
      return employee.grossIncome;
    case "brt":
      return employee.annualGross;
    case "bj":
      return employee.positionAllowance;
    case "neto":
      return employee.annualNetIncome;
    case "ptkp":
      return employee.ptkpAnnual;
    case "pkp":
      return employee.pkp;
    case "ppht":
      return employee.annualPph21;
    case "pot":
      return employee.totalDeductions;
    case "thp":
      return employee.takeHomePay;
    default:
      throw new Error(`fieldKey tidak dikenal: "${fieldKey}"`);
  }
}

describe("Fixture 256 kunci jawaban sheet Isian", () => {
  it("memuat tepat 256 kunci (34 Demo + 222 Kasus 1–6) dan sesuai ringkasan jenis", () => {
    assert.equal(EXCEL_ISIAN_KEYS.length, EXCEL_ISIAN_SUMMARY.totalKeys);
    assert.equal(
      EXCEL_ISIAN_KEYS.filter((k) => !k.isGraded).length,
      EXCEL_ISIAN_SUMMARY.demoKeys
    );
    assert.equal(
      EXCEL_ISIAN_KEYS.filter((k) => k.isGraded).length,
      EXCEL_ISIAN_SUMMARY.gradedKeys
    );
    assert.equal(
      new Set(EXCEL_ISIAN_KEYS.map((k) => k.caseId)).size,
      EXCEL_ISIAN_SUMMARY.periodCount
    );
    assert.equal(
      EXCEL_ISIAN_KEYS.filter((k) => k.kind === "rupiah").length,
      EXCEL_ISIAN_SUMMARY.rupiahKeys
    );
    assert.equal(
      EXCEL_ISIAN_KEYS.filter((k) => k.kind === "exact_number").length,
      EXCEL_ISIAN_SUMMARY.exactNumberKeys
    );
    assert.equal(
      EXCEL_ISIAN_KEYS.filter((k) => k.kind === "percent").length,
      EXCEL_ISIAN_SUMMARY.percentKeys
    );
    assert.equal(
      EXCEL_ISIAN_KEYS.filter((k) => k.kind === "ter_category").length,
      EXCEL_ISIAN_SUMMARY.terCategoryKeys
    );
    assert.ok(EXCEL_ISIAN_KEYS.every((k) => k.matchesPrototypeV6));
  });

  it("menjaga toleransi bawaan sesuai Excel Parameter!B27 dan sheet Isian", () => {
    for (const spec of EXCEL_ISIAN_KEYS) {
      if (spec.kind === "rupiah") {
        assert.equal(
          spec.tolerance,
          PAYROLL_PARAMS.rupiahTolerance,
          `Toleransi rupiah salah pada ${spec.caseId}/${spec.fieldId}`
        );
      } else {
        assert.equal(
          spec.tolerance,
          0,
          `Toleransi non-rupiah harus 0 pada ${spec.caseId}/${spec.fieldId}`
        );
      }
    }
  });

  it("bebas duplikasi fieldId/relasi dan konsisten dengan kasus serta karyawan Stage 2.1", () => {
    const periodMap = new Map(PAYROLL_PERIODS.map((p) => [p.caseId, p]));
    const employeeMap = new Map(
      PAYROLL_EMPLOYEES.map((e) => [`${e.caseId}|${e.empId}`, e])
    );
    const seenFieldIds = new Set<string>();
    const seenCaseEmpKeys = new Set<string>();

    for (const spec of EXCEL_ISIAN_KEYS) {
      assert.equal(
        seenFieldIds.has(spec.fieldId),
        false,
        `Duplikasi fieldId: ${spec.fieldId}`
      );
      seenFieldIds.add(spec.fieldId);

      const tripleKey = `${spec.caseId}|${spec.empId}|${spec.fieldKey}`;
      assert.equal(
        seenCaseEmpKeys.has(tripleKey),
        false,
        `Duplikasi (caseId, empId, fieldKey): ${tripleKey}`
      );
      seenCaseEmpKeys.add(tripleKey);

      const period = periodMap.get(spec.caseId);
      assert.ok(period, `caseId tidak ditemukan: ${spec.caseId}`);
      assert.equal(spec.orderNo, period.orderNo);
      assert.equal(spec.isGraded, period.isGraded);

      const emp = employeeMap.get(`${spec.caseId}|${spec.empId}`);
      assert.ok(emp, `Relasi karyawan tidak ditemukan: ${spec.caseId}|${spec.empId}`);
      assert.equal(spec.employeeName, emp.name);
    }

    // Pastikan jumlah isian per periode cocok dengan cases.ts
    for (const period of PAYROLL_PERIODS) {
      const actualCount = EXCEL_ISIAN_KEYS.filter(
        (k) => k.caseId === period.caseId
      ).length;
      assert.equal(
        actualCount,
        period.fieldCount,
        `Jumlah field periode ${period.caseId} tidak cocok`
      );
    }
  });
});

describe("Mesin Payroll Stage 2.3 terhadap 256 kunci jawaban (mode strict)", () => {
  const datasetResult = calculateDatasetPayroll(
    {
      periods: PAYROLL_PERIODS,
      employees: PAYROLL_EMPLOYEES,
      overtimeLogs: PAYROLL_OVERTIME_LOGS,
      ytdInputs: PAYROLL_YTD_INCOME_INPUTS,
      params: PAYROLL_PARAMS,
    },
    {
      terTable: TER_TABLE,
      ptkpTable: PTKP_TABLE,
      pasal17Brackets: PASAL_17_BRACKETS,
    }
  );

  it("seluruh 256 kunci jawaban cocok eksak pada toleransi nol", () => {
    const empResults = new Map<string, EmployeePayrollResult>();
    for (const period of datasetResult.periods) {
      for (const emp of period.employees) {
        empResults.set(`${emp.caseId}|${emp.empId}`, emp);
      }
    }

    for (const spec of EXCEL_ISIAN_KEYS) {
      const emp = empResults.get(`${spec.caseId}|${spec.empId}`);
      assert.ok(emp, `Hasil karyawan tidak ditemukan: ${spec.caseId}|${spec.empId}`);

      const actual = getEngineFieldValue(emp, spec.fieldKey);
      assert.notEqual(
        actual,
        null,
        `Nilai null untuk ${spec.caseId}/${spec.fieldId} (${spec.fieldKey})`
      );

      const formatted = formatParticipantInput(spec, actual as number | string);
      const checked = checkAnswer(spec, formatted, { rupiahTolerance: 0 });
      assert.equal(
        checked.isCorrect,
        true,
        `Selisih strict pada ${spec.caseId}/${spec.fieldId}: actual=${String(actual)} expected=${String(spec.expected)}`
      );
      if (spec.kind !== "ter_category") {
        assert.equal(checked.difference, 0);
      }
    }
  });

  it("memvalidasi nilai THP & PPh 21 Desember negatif sesuai PRD QA-16 s.d. QA-21", () => {
    const byKey = new Map<string, EmployeePayrollResult>();
    for (const p of datasetResult.periods) {
      for (const e of p.employees) byKey.set(`${e.caseId}|${e.empId}`, e);
    }
    // Kasus 1
    assert.equal(byKey.get("nov-2026-imn|andi")?.takeHomePay, 6006114);
    assert.equal(byKey.get("nov-2026-imn|rina")?.takeHomePay, 2951238);
    assert.equal(byKey.get("nov-2026-imn|budi")?.takeHomePay, 13538166);
    // Kasus 2 (PPh 21 Desember negatif / restitusi)
    assert.equal(byKey.get("des-2026-imn|wahyu")?.pph21December, -354231);
    assert.equal(byKey.get("des-2026-imn|nadia")?.pph21December, -186438);
    assert.equal(byKey.get("des-2026-imn|irwan")?.pph21December, -881368);
    // Kasus 6 (bonus positif & PPh negatif)
    assert.equal(byKey.get("des-2027-imn|yulia")?.pph21December, -129402);
    assert.equal(byKey.get("des-2027-imn|rudi")?.pph21December, -526062);
    assert.equal(byKey.get("des-2027-imn|agus")?.takeHomePay, 47509326);
  });

  it("menolak dataset invalid (bulan YTD hilang pada periode Pasal 17)", () => {
    const incompleteYtd = PAYROLL_YTD_INCOME_INPUTS.filter(
      (row) =>
        !(
          row.caseId === "des-2026-imn" &&
          row.empId === "wahyu" &&
          row.month === 6
        )
    );
    assert.throws(
      () =>
        calculateDatasetPayroll(
          {
            periods: PAYROLL_PERIODS,
            employees: PAYROLL_EMPLOYEES,
            overtimeLogs: PAYROLL_OVERTIME_LOGS,
            ytdInputs: incompleteYtd,
            params: PAYROLL_PARAMS,
          },
          {
            terTable: TER_TABLE,
            ptkpTable: PTKP_TABLE,
            pasal17Brackets: PASAL_17_BRACKETS,
          }
        ),
      (err: unknown) =>
        err instanceof PayrollValidationError &&
        err.validation.errors.some((e) => e.code === "YTD_MISSING_MONTHS")
    );
  });
});

describe("Parser input peserta", () => {
  it("menerima seluruh format rupiah valid termasuk negatif tanda minus/Unicode/kurung", () => {
    assert.equal(parseRupiahInput("6000000").ok, true);
    assert.deepEqual(parseRupiahInput("6.000.000"), {
      ok: true,
      value: 6000000,
      raw: "6.000.000",
    });
    const minusPlain = parseRupiahInput("-129402");
    assert.ok(minusPlain.ok && minusPlain.value === -129402);
    const minusDot = parseRupiahInput("-129.402");
    assert.ok(minusDot.ok && minusDot.value === -129402);
    const unicodeMinus = parseRupiahInput("−129.402");
    assert.ok(unicodeMinus.ok && unicodeMinus.value === -129402);
    const paren = parseRupiahInput("(129.402)");
    assert.ok(paren.ok && paren.value === -129402);
    const commaDec = parseRupiahInput("312138,7");
    assert.ok(commaDec.ok && commaDec.value === 312138.7);
    const negZero = parseRupiahInput("-0");
    assert.ok(negZero.ok && Object.is(negZero.value, 0));
  });

  it("menolak rupiah kosong, format tidak dikenali, grouping salah, dan nilai non-finite", () => {
    for (const empty of ["", "   ", null, undefined]) {
      const res = parseRupiahInput(empty);
      assert.ok(!res.ok && res.code === "EMPTY");
    }
    for (const bad of ["abc", "6,000,000", "6abc", "312138,755", "-", "()", "(-129)", "--5", "6.00.0", "1..000", "6.5"]) {
      const res = parseRupiahInput(bad);
      assert.ok(!res.ok && res.code === "INVALID_FORMAT", `Seharusnya ditolak: ${bad}`);
      assert.ok(res.message.includes("Format tidak dikenali, tidak dihitung percobaan"));
    }
    for (const nf of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const res = parseRupiahInput(nf);
      assert.ok(!res.ok && res.code === "NON_FINITE");
    }
  });

  it("memvalidasi bilangan persis, persen persis, dan kategori TER sesuai PRD 3.1", () => {
    const eqComma = parseExactNumberInput("22,5");
    assert.ok(eqComma.ok && eqComma.value === 22.5);
    const eqDot = parseExactNumberInput("22.5");
    assert.ok(eqDot.ok && eqDot.value === 22.5);
    const eqTwoDec = parseExactNumberInput("22,50");
    assert.ok(eqTwoDec.ok && eqTwoDec.value === 22.5);
    assert.ok(!parseExactNumberInput("22,555").ok);
    assert.ok(!parseExactNumberInput("1.2.3").ok);
    assert.ok(!parseExactNumberInput("1.000,5").ok);

    const pct = parsePercentInput("1,25");
    assert.ok(pct.ok && pct.value === 1.25);
    const pctWithSign = parsePercentInput("1,25%");
    assert.ok(pctWithSign.ok && pctWithSign.value === 1.25);
    assert.equal(percentPointsToDecimal(1.25), 0.0125);
    assert.equal(decimalToPercentPoints(0.14), 14);
    assert.ok(!parsePercentInput("1,25%%").ok);
    assert.ok(!parsePercentInput("1,255%").ok);
    const negPct = parsePercentInput("-1");
    assert.ok(!negPct.ok && negPct.code === "NEGATIVE_NOT_ALLOWED");

    const catA = parseTerCategoryInput(" A ");
    assert.ok(catA.ok && catA.value === "A");
    const catLower = parseTerCategoryInput("a");
    assert.ok(catLower.ok && catLower.value === "A");
    const catSpaceLower = parseTerCategoryInput(" b ");
    assert.ok(catSpaceLower.ok && catSpaceLower.value === "B");
    const catBad = parseTerCategoryInput("D");
    assert.ok(!catBad.ok && catBad.code === "INVALID_FORMAT");
    assert.ok(catBad.message.includes("Format tidak dikenali, tidak dihitung percobaan"));
    assert.ok(!parseTerCategoryInput("").ok);
  });
});

describe("Checker: toleransi produksi vs strict & siklus percobaan", () => {
  it("menerima seluruh 256 kunci jawaban dengan toleransi bawaan produksi", () => {
    for (const spec of EXCEL_ISIAN_KEYS) {
      const input = formatParticipantInput(spec, spec.expected);
      const res = checkAnswer(spec, input);
      assert.equal(
        res.isCorrect,
        true,
        `Gagal cek produksi ${spec.caseId}/${spec.fieldId}: input=${input}`
      );
      assert.equal(res.tolerance, spec.kind === "rupiah" ? 5 : 0);
    }
  });

  it("menerapkan batas toleransi produksi ±Rp5 untuk rupiah (selisih Rp5 lolos, Rp6 ditolak)", () => {
    const up = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m1_andi_up");
    assert.ok(up);
    assert.equal(checkAnswer(up, "6000005").isCorrect, true);
    assert.equal(checkAnswer(up, "5999995").isCorrect, true);
    assert.equal(checkAnswer(up, "6000006").isCorrect, false);
    assert.equal(checkAnswer(up, "5999994").isCorrect, false);

    // Negatif PPh 21 Desember (-354.231)
    const neg = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m4_wahyu_pph");
    assert.ok(neg);
    assert.equal(checkAnswer(neg, "-354236").isCorrect, true);
    assert.equal(checkAnswer(neg, "(354.226)").isCorrect, true);
    assert.equal(checkAnswer(neg, "-354237").isCorrect, false);
    assert.equal(checkAnswer(neg, "354231").isCorrect, false);
  });

  it("mode strict rupiahTolerance: 0 dipisahkan dan menolak selisih Rp1", () => {
    const up = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m1_andi_up");
    assert.ok(up);
    assert.equal(checkAnswer(up, "6000001", { rupiahTolerance: 0 }).isCorrect, false);
    assert.equal(checkAnswer(up, "6000000", { rupiahTolerance: 0 }).isCorrect, true);
  });

  it("membandingkan bilangan & persen pada 2 desimal (dalam satuan titik persen) dan menolak >2 desimal string", () => {
    const eq = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m2_dedi_eq");
    assert.ok(eq);
    assert.equal(checkAnswer(eq, "22,5").isCorrect, true);
    assert.equal(checkAnswer(eq, "22.50").isCorrect, true);
    assert.equal(checkAnswer(eq, 22.504).isCorrect, true);
    assert.equal(checkAnswer(eq, 22.506).isCorrect, false);
    assert.equal(checkAnswer(eq, "22,5005").status, "invalid");

    const rt = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m4_sinta_rt");
    assert.ok(rt);
    assert.equal(checkAnswer(rt, "1,25").isCorrect, true);
    assert.equal(checkAnswer(rt, "1,25%").isCorrect, true);
    assert.equal(checkAnswer(rt, "1,25 %").isCorrect, true);
    assert.equal(checkAnswer(rt, 1.254).isCorrect, true);
    assert.equal(checkAnswer(rt, 1.256).isCorrect, false);
    assert.equal(checkAnswer(rt, "0,0125").status, "invalid");
    assert.equal(checkAnswer(rt, "1,251").status, "invalid");

    const cat = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m4_sinta_cat");
    assert.ok(cat);
    assert.equal(checkAnswer(cat, "A").isCorrect, true);
    assert.equal(checkAnswer(cat, " a ").isCorrect, true);
    assert.equal(checkAnswer(cat, "B").isCorrect, false);
    assert.equal(checkAnswer(cat, "D").status, "invalid");
  });

  it("mengelola siklus percobaan, ambang rincian 3x, dan koreksi supervisor", () => {
    const up = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m1_andi_up");
    assert.ok(up);

    // Kosong tidak dihitung
    let step = recordFieldAttempt(up, undefined, "   ");
    assert.equal(step.countedAttempt, false);
    assert.equal(step.state.attempts, 0);

    // Salah pertama mengunci firstAttemptCorrect = false
    step = recordFieldAttempt(up, step.state, "5000000");
    assert.equal(step.countedAttempt, true);
    assert.equal(step.state.firstAttemptCorrect, false);
    assert.equal(shouldShowCalculationDetails(step.state), false);

    // Teks salah identik tidak dihitung ulang
    step = recordFieldAttempt(up, step.state, "5000000");
    assert.equal(step.countedAttempt, false);
    assert.equal(step.state.attempts, 1);

    // Salah ke-2 & ke-3 memunculkan rincian
    step = recordFieldAttempt(up, step.state, "5500000");
    step = recordFieldAttempt(up, step.state, "5900000");
    assert.equal(step.state.attempts, 3);
    assert.equal(shouldShowCalculationDetails(step.state), true);

    // Diperbaiki jadi benar -> terkunci, tetapi percobaan pertama tetap salah
    step = recordFieldAttempt(up, step.state, "6000000");
    assert.equal(step.state.isCorrect, true);
    assert.equal(step.state.firstAttemptCorrect, false);
    step = recordFieldAttempt(up, step.state, "123");
    assert.equal(step.countedAttempt, false);
    assert.equal(step.state.isCorrect, true);

    // Koreksi supervisor tidak mengubah percobaan pertama menjadi benar
    let sup = createInitialFieldAttemptState(up.fieldId);
    sup = recordFieldAttempt(up, sup, "5000000").state;
    sup = applySupervisorCorrection(sup, "6.000.000");
    assert.equal(sup.isCorrect, true);
    assert.equal(sup.supervisorCorrected, true);
    assert.equal(sup.firstAttemptCorrect, false);
    assert.equal(shouldShowCalculationDetails(sup), true);

    // Koreksi supervisor dari state kosong mengunci firstAttemptCorrect = false
    const supFromNull = applySupervisorCorrection(
      createInitialFieldAttemptState(up.fieldId),
      "6.000.000"
    );
    assert.equal(supFromNull.firstAttemptCorrect, false);
  });

  it("melempar RangeError bila toleransi atau kunci tidak valid", () => {
    const up = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m1_andi_up");
    const cat = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m4_sinta_cat");
    assert.ok(up && cat);
    assert.throws(() => checkAnswer(up, "6000000", { rupiahTolerance: -1 }), RangeError);
    assert.throws(() => checkAnswer({ ...up, expected: Number.NaN }, "6000000"), RangeError);
    assert.throws(
      () => checkAnswer({ ...cat, expected: "Z" as TerCategory }, "A"),
      RangeError
    );
  });
});

describe("Scoring akurasi percobaan pertama & integritas periode", () => {
  it("menghitung persentase pembulatan dan menolak argumen invalid", () => {
    assert.equal(calculateFirstAttemptScore(0, 0), 0);
    assert.equal(calculateFirstAttemptScore(3, 4), 75);
    assert.equal(calculateFirstAttemptScore(1, 3), 33);
    assert.equal(calculateFirstAttemptScore(2, 3), 67);
    assert.equal(calculateFirstAttemptScore(222, 222), 100);
    assert.throws(() => calculateFirstAttemptScore(5, 4), RangeError);
    assert.throws(() => calculateFirstAttemptScore(-1, 4), RangeError);
    assert.throws(() => calculateFirstAttemptScore(Number.NaN, 4), RangeError);
  });

  it("jawaban diperbaiki / koreksi supervisor / SOP / approval tidak menambah skor", () => {
    const novSpecs = EXCEL_ISIAN_KEYS.filter((k) => k.caseId === "nov-2026-imn");
    assert.equal(novSpecs.length, 34);

    const fields: ScoreFieldInput[] = novSpecs.map((spec, idx) => {
      let state: FieldAttemptState;
      if (idx < 17) {
        // 17 benar pada percobaan pertama
        state = recordFieldAttempt(
          spec,
          undefined,
          formatParticipantInput(spec, spec.expected)
        ).state;
      } else if (idx < 25) {
        // 8 salah dulu lalu diperbaiki -> tetap salah percobaan pertama
        const wrong = recordFieldAttempt(
          spec,
          undefined,
          spec.kind === "ter_category"
            ? spec.expected === "C"
              ? "A"
              : "C"
            : "999999999"
        ).state;
        state = recordFieldAttempt(
          spec,
          wrong,
          formatParticipantInput(spec, spec.expected)
        ).state;
      } else {
        // 9 salah lalu dikoreksi supervisor -> tetap salah percobaan pertama
        const wrong = recordFieldAttempt(
          spec,
          undefined,
          spec.kind === "ter_category"
            ? spec.expected === "C"
              ? "A"
              : "C"
            : "999999999"
        ).state;
        state = applySupervisorCorrection(
          wrong,
          formatParticipantInput(spec, spec.expected)
        );
      }

      return {
        fieldId: spec.fieldId,
        caseId: spec.caseId,
        empId: spec.empId,
        ticketCode: spec.ticketCode,
        stepTitle: spec.stepTitle,
        label: spec.label,
        employeeName: spec.employeeName,
        state,
      };
    });

    const summary = scorePeriod("nov-2026-imn", fields, {
      isGraded: true,
      auxiliary: {
        sopCorrect: 4,
        sopTotal: 4,
        approvalCorrect: 3,
        approvalTotal: 3,
        tipsOpened: 5,
      },
    });

    assert.equal(summary.totalFields, 34);
    assert.equal(summary.firstAttemptCorrectCount, 17);
    assert.equal(summary.firstAttemptIncorrectCount, 17);
    assert.equal(summary.correctFields, 34);
    assert.equal(summary.supervisorCorrectedCount, 9);
    assert.equal(summary.score, 50); // 17 / 34 = 50%
    assert.equal(
      summary.mistakes.reduce((sum, g) => sum + g.fields.length, 0),
      17
    );
  });

  it("Demo tidak dinilai dan menampilkan skor 100", () => {
    const demoSpec = EXCEL_ISIAN_KEYS.find((k) => k.caseId === "demo");
    assert.ok(demoSpec);
    const wrongState = recordFieldAttempt(demoSpec, undefined, "0").state;
    const summary = scorePeriod(
      "demo",
      [
        {
          fieldId: demoSpec.fieldId,
          caseId: demoSpec.caseId,
          empId: demoSpec.empId,
          ticketCode: demoSpec.ticketCode,
          stepTitle: demoSpec.stepTitle,
          label: demoSpec.label,
          employeeName: demoSpec.employeeName,
          state: wrongState,
        },
      ],
      { isGraded: false }
    );
    assert.equal(summary.isGraded, false);
    assert.equal(summary.score, 100);
  });

  it("menolak duplikasi fieldId dan pencampuran caseId antar periode", () => {
    const demoSpec = EXCEL_ISIAN_KEYS.find((k) => k.caseId === "demo");
    const novSpec = EXCEL_ISIAN_KEYS.find((k) => k.caseId === "nov-2026-imn");
    assert.ok(demoSpec && novSpec);

    const fDemo: ScoreFieldInput = {
      fieldId: demoSpec.fieldId,
      caseId: demoSpec.caseId,
      empId: demoSpec.empId,
      ticketCode: demoSpec.ticketCode,
      stepTitle: demoSpec.stepTitle,
      label: demoSpec.label,
      employeeName: demoSpec.employeeName,
      state: undefined,
    };
    const fNov: ScoreFieldInput = {
      fieldId: novSpec.fieldId,
      caseId: novSpec.caseId,
      empId: novSpec.empId,
      ticketCode: novSpec.ticketCode,
      stepTitle: novSpec.stepTitle,
      label: novSpec.label,
      employeeName: novSpec.employeeName,
      state: undefined,
    };

    assert.throws(() => scorePeriod("demo", [fDemo, fDemo]), RangeError);
    assert.throws(() => scorePeriod("demo", [fNov]), RangeError);
  });
});

describe("Revisi 3.1 & Data Acuan v6.1 (QA-08, QA-29 s.d. QA-35)", () => {
  it("QA-33: rumus lembur proporsional hari kerja dan hari istirahat/libur", () => {
    assert.equal(calculateEquivalentHours(0.5, "workday", PAYROLL_PARAMS), 0.75);
    assert.equal(calculateEquivalentHours(1, "workday", PAYROLL_PARAMS), 1.5);
    assert.equal(calculateEquivalentHours(1.5, "workday", PAYROLL_PARAMS), 2.5);
    assert.equal(calculateEquivalentHours(2, "workday", PAYROLL_PARAMS), 3.5);
    assert.equal(calculateEquivalentHours(3, "workday", PAYROLL_PARAMS), 5.5);

    assert.equal(calculateEquivalentHours(8, "restday", PAYROLL_PARAMS), 16);
    assert.equal(calculateEquivalentHours(8.5, "restday", PAYROLL_PARAMS), 17.5);
    assert.equal(calculateEquivalentHours(8.5, "holiday", PAYROLL_PARAMS), 17.5);
    assert.equal(calculateEquivalentHours(9, "restday", PAYROLL_PARAMS), 19);
    assert.equal(calculateEquivalentHours(10, "restday", PAYROLL_PARAMS), 23);
    assert.equal(calculateEquivalentHours(12, "restday", PAYROLL_PARAMS), 31);
  });

  it("QA-34: validasi jam lembur (>0, kelipatan 0,5, maks. 4 hari kerja / 12 istirahat-libur)", () => {
    assert.equal(PAYROLL_PARAMS.maxOvertimeWorkdayHours, 4);
    assert.equal(PAYROLL_PARAMS.maxOvertimeRestdayHours, 12);
    assert.equal(PAYROLL_PARAMS.exactCompareDecimals, 2);

    const periodMap = new Map(PAYROLL_PERIODS.map((p) => [p.caseId, p]));
    const empMap = new Map(PAYROLL_EMPLOYEES.map((e) => [`${e.caseId}|${e.empId}`, e]));
    const baseLog = {
      caseId: "nov-2026-imn",
      empId: "andi",
      workDate: "2026-11-04",
      dayType: "workday" as const,
      dayTypeLabel: "Hari kerja" as const,
      description: "Uji batas",
    };

    const validWorkdayMax = validateOvertimeLog({ ...baseLog, hours: 4 }, periodMap, empMap, PAYROLL_PARAMS);
    assert.equal(validWorkdayMax.filter((i) => i.severity === "error").length, 0);

    const validRestdayMax = validateOvertimeLog(
      { ...baseLog, dayType: "restday", dayTypeLabel: "Hari istirahat", hours: 12 },
      periodMap,
      empMap,
      PAYROLL_PARAMS
    );
    assert.equal(validRestdayMax.filter((i) => i.severity === "error").length, 0);

    for (const badHours of [0, -1, 1.25, 5]) {
      const errs = validateOvertimeLog({ ...baseLog, hours: badHours }, periodMap, empMap, PAYROLL_PARAMS)
        .filter((i) => i.severity === "error");
      assert.ok(errs.length > 0, `Seharusnya error untuk jam hari kerja ${badHours}`);
    }

    const over12Rest = validateOvertimeLog(
      { ...baseLog, dayType: "restday", dayTypeLabel: "Hari istirahat", hours: 13 },
      periodMap,
      empMap,
      PAYROLL_PARAMS
    ).filter((i) => i.severity === "error");
    assert.ok(over12Rest.some((e) => e.code === "OVERTIME_RESTDAY_OVER_MAX"));

    const over12Holiday = validateOvertimeLog(
      { ...baseLog, dayType: "holiday", dayTypeLabel: "Hari libur resmi", hours: 13 },
      periodMap,
      empMap,
      PAYROLL_PARAMS
    ).filter((i) => i.severity === "error");
    assert.ok(over12Holiday.some((e) => e.code === "OVERTIME_RESTDAY_OVER_MAX"));
  });

  it("QA-35: lastWorkingDay setelah akhir periode dibatasi periodEnd & minimal 0 hari (warning tetap ada)", () => {
    const dec2026 = PAYROLL_PERIODS.find((p) => p.caseId === "des-2026-imn");
    const baseEmp = PAYROLL_EMPLOYEES.find((e) => e.caseId === "des-2026-imn");
    assert.ok(dec2026 && baseEmp);

    const empAfterEnd = { ...baseEmp, joinDate: "2020-01-01", lastWorkingDay: "2027-01-08", unpaidLeaveDays: 0 };
    assert.equal(calculatePaidDays(empAfterEnd, dec2026), dec2026.workingDays);

    const issues = validateEmployee(empAfterEnd, dec2026);
    assert.ok(issues.some((i) => i.severity === "warning" && i.code === "EMPLOYEE_LAST_DAY_AFTER_PERIOD"));

    const empExcessiveUnpaid = { ...baseEmp, joinDate: "2020-01-01", lastWorkingDay: null, unpaidLeaveDays: 99 };
    assert.equal(calculatePaidDays(empExcessiveUnpaid, dec2026), 0);
  });

  it("QA-08 & QA-29: format Rp/spasi diterima; format invalid tidak menambah percobaan & tidak mengunci skor pertama", () => {
    const up = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m1_andi_up");
    assert.ok(up);

    assert.equal(checkAnswer(up, "Rp6.000.000").isCorrect, true);
    assert.equal(checkAnswer(up, "Rp 6.000.000").isCorrect, true);
    assert.equal(checkAnswer(up, "6.000.000").isCorrect, true);
    assert.equal(checkAnswer(up, "6000003").isCorrect, true);
    assert.equal(checkAnswer(up, "6000006").isCorrect, false);

    // Format tidak valid tidak dihitung percobaan
    let step = recordFieldAttempt(up, undefined, "6,000,000");
    assert.equal(step.check.status, "invalid");
    assert.equal(step.countedAttempt, false);
    assert.equal(step.state.attempts, 0);
    assert.equal(step.state.firstAttemptCorrect, null);
    assert.ok(step.check.message?.includes("Format tidak dikenali, tidak dihitung percobaan"));

    // Setelah mengetik angka benar, tetap benar pada percobaan pertama!
    step = recordFieldAttempt(up, step.state, "Rp 6.000.000");
    assert.equal(step.countedAttempt, true);
    assert.equal(step.state.attempts, 1);
    assert.equal(step.state.firstAttemptCorrect, true);
    assert.equal(step.state.isCorrect, true);
  });

  it("QA-30, QA-31 & QA-32: persen dengan/tanpa %, variasi 0,25%/0%/12%, dan TER huruf kecil/tidak valid", () => {
    const cases = [
      { kind: "percent" as const, expected: 0.0125, inputs: ["1,25", "1,25%", "1.25%"] },
      { kind: "percent" as const, expected: 0.0025, inputs: ["0,25", "0,25%", "0.25%"] },
      { kind: "percent" as const, expected: 0, inputs: ["0", "0%", "0,00%"] },
      { kind: "percent" as const, expected: 0.12, inputs: ["12", "12%", "12,00%"] },
    ];
    for (const c of cases) {
      const spec = {
        fieldId: `test_${c.expected}`,
        caseId: "demo",
        empId: "sinta",
        ticketCode: "PAY-0414",
        fieldKey: "rt",
        label: "Tarif TER",
        kind: c.kind,
        expected: c.expected,
        tolerance: 0,
      };
      for (const inp of c.inputs) {
        assert.equal(checkAnswer(spec, inp).isCorrect, true, `Gagal untuk ${inp} vs ${c.expected}`);
      }
    }

    const catSpec = EXCEL_ISIAN_KEYS.find((k) => k.fieldId === "m4_sinta_cat");
    assert.ok(catSpec);
    let catStep = recordFieldAttempt(catSpec, undefined, "D");
    assert.equal(catStep.check.status, "invalid");
    assert.equal(catStep.countedAttempt, false);
    assert.equal(catStep.state.attempts, 0);
    assert.equal(catStep.state.firstAttemptCorrect, null);

    catStep = recordFieldAttempt(catSpec, catStep.state, " a ");
    assert.equal(catStep.countedAttempt, true);
    assert.equal(catStep.state.firstAttemptCorrect, true);
    assert.equal(catStep.state.isCorrect, true);
  });

  it("QA-36: Total upah sebulan Beranda sesuai penjumlahan gaji pokok + tunjangan tetap periode aktif", () => {
    const demoSum = PAYROLL_EMPLOYEES.filter((e) => e.caseId === "demo")
      .reduce((acc, e) => acc + calculateMonthlyWage(e), 0);
    const novSum = PAYROLL_EMPLOYEES.filter((e) => e.caseId === "nov-2026-imn")
      .reduce((acc, e) => acc + calculateMonthlyWage(e), 0);
    assert.equal(demoSum, 31600000);
    assert.equal(novSum, 27100000);
  });
});
