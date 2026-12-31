/**
 * Pengecekan jawaban deterministik berbasis kunci jawaban dan aturan toleransi (Stage 2.4).
 * Tidak menggunakan AI.
 *
 * Acuan sumber:
 *   - Sheet "Isian" kolom H (Jenis jawaban), kolom I (Toleransi), kolom K (Kunci jawaban)
 *     serta sheet "Parameter" baris 27 (toleransi rupiah = 5) dan baris 30
 *     (desimal pembanding = 2) pada Data Acuan Simulator Payroll v6.1.
 *   - PRD revisi 3.1 bagian "Pengecekan jawaban" (QA-08, QA-29 s.d. QA-32).
 *   - Prototipe v6 app.js (baris 156–158, 186–192) untuk pencatatan percobaan,
 *     kunci benar-pertama, ambang rincian 3 kali salah, dan koreksi supervisor.
 *
 * Catatan kesesuaian sumber:
 *   - Rupiah memakai batas toleransi `|jawaban - kunci| <= rupiahTolerance` (bawaan Rp5).
 *   - Bilangan persis (`exact_number`) dan persen persis (`percent`) memiliki toleransi
 *     bisnis 0 dan dibandingkan setelah pembulatan ke 2 desimal (`exactCompareDecimals`,
 *     bawaan Parameter!B30) sebagai pengaman pecahan floating-point, menggantikan batas
 *     `< 0.001` pada prototipe v6 lama.
 *   - Untuk `percent`, `spec.expected` menggunakan satuan DESIMAL asli Excel/engine
 *     (mis. 0.0125 untuk 1,25%), sementara input peserta menggunakan angka persen ("1,25"
 *     atau "1,25%"), sehingga `spec.expected` dikonversi ke satuan titik persen lewat
 *     `decimalToPercentPoints()` sebelum pembulatan dan pembandingan.
 *   - Input dengan format tidak dikenali (mis. "6,000,000", "6abc", >2 desimal, atau "D")
 *     menghasilkan `status: "invalid"`, tidak menambah percobaan, dan tidak mengunci
 *     `firstAttemptCorrect`.
 */

import {
  type AnswerKind,
  type ParseErrorCode,
  decimalToPercentPoints,
  parseAnswerInput,
  percentPointsToDecimal,
} from "./parser";
import type { TerCategory } from "./types";

export type AnswerCheckStatus = "empty" | "invalid" | "correct" | "incorrect";

export interface AnswerSpec {
  fieldId: string;
  caseId: string;
  empId: string;
  ticketCode: string;
  fieldKey: string;
  label: string;
  kind: AnswerKind;
  expected: number | TerCategory;
  tolerance: number;
}

export interface CheckAnswerOptions {
  /** Override toleransi khusus jenis "rupiah" (mis. dari params.rupiahTolerance). */
  rupiahTolerance?: number;
  /** Jumlah desimal pembanding untuk bilangan dan persen (bawaan: 2, Parameter!B30). */
  exactCompareDecimals?: number;
}

export interface CheckAnswerResult {
  fieldId: string;
  caseId: string;
  empId: string;
  kind: AnswerKind;
  status: AnswerCheckStatus;
  isCorrect: boolean;
  raw: string;
  parsedValue: number | TerCategory | null;
  expected: number | TerCategory;
  tolerance: number;
  difference: number | null;
  errorCode?: ParseErrorCode;
  message?: string;
}

export interface FieldAttemptState {
  fieldId: string;
  lastRaw: string;
  attempts: number;
  firstAttemptCorrect: boolean | null;
  isCorrect: boolean;
  hintOpened: boolean;
  supervisorCorrected: boolean;
}

export interface RecordAttemptResult {
  check: CheckAnswerResult;
  state: FieldAttemptState;
  /** False bila input kosong, format tidak valid, kolom sudah benar (terkunci), atau mengulang jawaban salah yang sama. */
  countedAttempt: boolean;
}

const MAX_ATTEMPTS_BEFORE_DETAILS = 3;

function assertValidTolerance(tolerance: number, label: string): number {
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new RangeError(
      `Toleransi ${label} harus bilangan hingga >= 0, diterima: ${String(tolerance)}`
    );
  }
  return tolerance;
}

function assertValidNumericExpected(expected: number | TerCategory, fieldId: string): number {
  if (typeof expected !== "number" || !Number.isFinite(expected)) {
    throw new RangeError(
      `Kunci jawaban numerik untuk "${fieldId}" tidak valid: ${String(expected)}`
    );
  }
  return expected;
}

/**
 * Memeriksa satu jawaban peserta terhadap AnswerSpec secara deterministik.
 * - `rupiah`: |parsed - expected| <= tolerance (bawaan Rp5; mendukung nilai negatif PPh 21 Desember).
 * - `exact_number`: toleransi bisnis 0, dibandingkan setelah dibulatkan ke `exactCompareDecimals` desimal (bawaan 2).
 * - `percent`: toleransi bisnis 0, dikonversi ke titik persen lalu dibandingkan setelah dibulatkan ke `exactCompareDecimals` desimal (bawaan 2).
 * - `ter_category`: sama persis ("A", "B", atau "C") setelah `TRIM` dan `UPPER`.
 */
export function checkAnswer(
  spec: AnswerSpec,
  raw: string | number | null | undefined,
  options?: CheckAnswerOptions
): CheckAnswerResult {
  const effectiveTolerance =
    spec.kind === "rupiah"
      ? assertValidTolerance(options?.rupiahTolerance ?? spec.tolerance, spec.fieldId)
      : assertValidTolerance(0, spec.fieldId);

  const parsed = parseAnswerInput(spec.kind, raw);

  if (!parsed.ok) {
    return {
      fieldId: spec.fieldId,
      caseId: spec.caseId,
      empId: spec.empId,
      kind: spec.kind,
      status: parsed.code === "EMPTY" ? "empty" : "invalid",
      isCorrect: false,
      raw: parsed.raw,
      parsedValue: null,
      expected: spec.expected,
      tolerance: effectiveTolerance,
      difference: null,
      errorCode: parsed.code,
      message: parsed.message,
    };
  }

  if (spec.kind === "ter_category") {
    if (spec.expected !== "A" && spec.expected !== "B" && spec.expected !== "C") {
      throw new RangeError(
        `Kunci jawaban kategori TER untuk "${spec.fieldId}" tidak valid: ${String(spec.expected)}`
      );
    }
    const isCorrect = parsed.value === spec.expected;
    return {
      fieldId: spec.fieldId,
      caseId: spec.caseId,
      empId: spec.empId,
      kind: spec.kind,
      status: isCorrect ? "correct" : "incorrect",
      isCorrect,
      raw: parsed.raw,
      parsedValue: parsed.value,
      expected: spec.expected,
      tolerance: 0,
      difference: null,
    };
  }

  const expectedNum = assertValidNumericExpected(spec.expected, spec.fieldId);
  const parsedNum = parsed.value as number;

  const compareDecimals = options?.exactCompareDecimals ?? 2;
  const compareFactor = 10 ** compareDecimals;

  if (spec.kind === "percent") {
    // Bandingkan dalam SATUAN TITIK PERSEN (mis. 1.25 vs 1.25), bukan desimal (0.0125),
    // agar Math.round(x * 100) === Math.round(answer * 100) menjaga ketelitian 2 desimal persen.
    const expectedPercentPoints = decimalToPercentPoints(expectedNum);
    const asDecimal = percentPointsToDecimal(parsedNum);
    const difference = asDecimal - expectedNum;
    const isCorrect =
      Math.round(parsedNum * compareFactor) ===
      Math.round(expectedPercentPoints * compareFactor);
    return {
      fieldId: spec.fieldId,
      caseId: spec.caseId,
      empId: spec.empId,
      kind: spec.kind,
      status: isCorrect ? "correct" : "incorrect",
      isCorrect,
      raw: parsed.raw,
      parsedValue: asDecimal,
      expected: expectedNum,
      tolerance: 0,
      difference: difference === 0 ? 0 : difference,
    };
  }

  const difference = parsedNum - expectedNum;
  const isCorrect =
    spec.kind === "exact_number"
      ? Math.round(parsedNum * compareFactor) ===
        Math.round(expectedNum * compareFactor)
      : Math.abs(difference) <= effectiveTolerance;

  return {
    fieldId: spec.fieldId,
    caseId: spec.caseId,
    empId: spec.empId,
    kind: spec.kind,
    status: isCorrect ? "correct" : "incorrect",
    isCorrect,
    raw: parsed.raw,
    parsedValue: parsedNum,
    expected: expectedNum,
    tolerance: effectiveTolerance,
    difference: difference === 0 ? 0 : difference,
  };
}

/**
 * Membuat state awal kosong untuk satu kolom isian peserta.
 */
export function createInitialFieldAttemptState(fieldId: string): FieldAttemptState {
  return {
    fieldId,
    lastRaw: "",
    attempts: 0,
    firstAttemptCorrect: null,
    isCorrect: false,
    hintOpened: false,
    supervisorCorrected: false,
  };
}

/**
 * Mencatat satu pengecekan kolom mengikuti aturan PRD revisi 3.1 & prototipe v6:
 * - Kolom kosong atau berformat tidak dikenali (`invalid`) tidak menambah percobaan
 *   dan tidak mengunci `firstAttemptCorrect`.
 * - Kolom yang sudah sesuai terkunci (tidak dicek ulang).
 * - Mengirim teks salah yang sama persis dengan percobaan sebelumnya tidak menambah hitungan.
 * - `firstAttemptCorrect` dikunci satu kali saat pengecekan pertama yang valid/tidak kosong.
 */
export function recordFieldAttempt(
  spec: AnswerSpec,
  prevState: FieldAttemptState | undefined,
  raw: string | number | null | undefined,
  options?: CheckAnswerOptions
): RecordAttemptResult {
  const current = prevState ?? createInitialFieldAttemptState(spec.fieldId);
  const check = checkAnswer(spec, raw, options);

  if (check.status === "empty" || check.status === "invalid") {
    return { check, state: current, countedAttempt: false };
  }

  if (current.isCorrect) {
    return { check, state: current, countedAttempt: false };
  }

  const normalizedRaw = check.raw.trim();
  if (
    current.attempts > 0 &&
    !current.isCorrect &&
    current.lastRaw === normalizedRaw
  ) {
    return { check, state: current, countedAttempt: false };
  }

  const nextState: FieldAttemptState = {
    ...current,
    lastRaw: normalizedRaw,
    attempts: current.attempts + 1,
    firstAttemptCorrect:
      current.firstAttemptCorrect === null
        ? check.isCorrect
        : current.firstAttemptCorrect,
    isCorrect: check.isCorrect,
  };

  return { check, state: nextState, countedAttempt: true };
}

/**
 * Menentukan apakah tautan "Lihat rincian perhitungan" boleh tampil.
 * Sesuai PRD QA-09 & prototipe app.js:152: tampil setelah >= 3 kali tidak sesuai
 * atau setelah dikoreksi supervisor.
 */
export function shouldShowCalculationDetails(state: FieldAttemptState): boolean {
  if (state.supervisorCorrected) return true;
  return !state.isCorrect && state.attempts >= MAX_ATTEMPTS_BEFORE_DETAILS;
}

/**
 * Menandai kolom telah dikoreksi supervisor saat langkah disimpan dengan nilai masih salah.
 * Sesuai PRD revisi 3.1: kolom diisi nilai benar agar langkah berikutnya memakai angka benar,
 * namun status percobaan pertama TETAP salah (tidak berubah menjadi benar).
 */
export function applySupervisorCorrection(
  state: FieldAttemptState,
  correctedDisplayRaw: string
): FieldAttemptState {
  return {
    ...state,
    lastRaw: correctedDisplayRaw,
    isCorrect: true,
    supervisorCorrected: true,
    firstAttemptCorrect:
      state.firstAttemptCorrect === null ? false : state.firstAttemptCorrect,
  };
}
