/**
 * Perhitungan skor resmi (akurasi input pertama) dan ringkasan kesalahan periode (Stage 2.4).
 *
 * Acuan sumber:
 *   - PRD revisi 3.1 bagian "Penilaian" dan "Pesan hasil".
 *   - Prototipe v6 app.js baris 257–258 dan 275.
 *
 * Aturan bisnis wajib:
 *   - Skor resmi = ROUND((jumlah kolom benar pada percobaan pertama / total kolom) * 100).
 *   - Verifikasi SOP, tanggapan approval, membuka langkah kerja, membuka rincian perhitungan,
 *     dan koreksi supervisor dicatat sebagai informasi tambahan dan TIDAK mengubah skor resmi.
 *   - Kolom yang dikoreksi supervisor tetap dihitung salah pada percobaan pertama.
 *   - Periode Demo tidak dinilai dan tidak dikirim; ringkasan Demo menampilkan skor 100.
 */

import type { FieldAttemptState } from "./checker";

export interface ScoreFieldInput {
  fieldId: string;
  caseId: string;
  empId: string;
  ticketCode: string;
  stepTitle: string;
  label: string;
  employeeName: string;
  state: FieldAttemptState | undefined;
}

export interface ScoreAuxiliaryMetrics {
  sopCorrect?: number;
  sopTotal?: number;
  approvalCorrect?: number;
  approvalTotal?: number;
  tipsOpened?: number;
}

export interface PeriodMistakeGroup {
  ticketCode: string;
  stepTitle: string;
  fields: string[];
}

export interface PeriodScoreSummary {
  caseId: string;
  isGraded: boolean;
  totalFields: number;
  attemptedFields: number;
  correctFields: number;
  firstAttemptCorrectCount: number;
  firstAttemptIncorrectCount: number;
  unattemptedCount: number;
  supervisorCorrectedCount: number;
  hintsOpenedCount: number;
  score: number;
  mistakes: PeriodMistakeGroup[];
  auxiliary: ScoreAuxiliaryMetrics;
}

export interface ScorePeriodOptions {
  /** Set false untuk periode Demo (tidak dinilai, skor ringkasan = 100). Default: true. */
  isGraded?: boolean;
  auxiliary?: ScoreAuxiliaryMetrics;
}

/**
 * Menghitung persentase akurasi input pertama (0 sampai 100), dibulatkan ke integer terdekat.
 * Mengembalikan 0 bila totalFields === 0 agar tidak menghasilkan NaN.
 */
export function calculateFirstAttemptScore(
  firstAttemptCorrectCount: number,
  totalFields: number
): number {
  if (!Number.isFinite(firstAttemptCorrectCount) || !Number.isFinite(totalFields)) {
    throw new RangeError("Nilai skor harus bilangan hingga.");
  }
  if (firstAttemptCorrectCount < 0 || totalFields < 0) {
    throw new RangeError("Jumlah kolom untuk skor tidak boleh negatif.");
  }
  if (firstAttemptCorrectCount > totalFields) {
    throw new RangeError(
      `Jumlah benar (${firstAttemptCorrectCount}) tidak boleh melebihi total kolom (${totalFields}).`
    );
  }
  if (totalFields === 0) {
    return 0;
  }
  return Math.round((firstAttemptCorrectCount / totalFields) * 100);
}

/**
 * Menyusun daftar kolom yang keliru pada percobaan pertama, dikelompokkan per tiket/langkah.
 * Mengikuti struktur payload `mistakes` pada PRD revisi 3.1 dan prototipe app.js:275.
 */
export function buildPeriodMistakes(
  fields: ReadonlyArray<ScoreFieldInput>
): PeriodMistakeGroup[] {
  const groups = new Map<string, PeriodMistakeGroup>();

  for (const field of fields) {
    if (field.state?.firstAttemptCorrect !== false) {
      continue;
    }

    const key = `${field.ticketCode}|${field.stepTitle}`;
    let group = groups.get(key);
    if (!group) {
      group = {
        ticketCode: field.ticketCode,
        stepTitle: field.stepTitle,
        fields: [],
      };
      groups.set(key, group);
    }

    group.fields.push(`${field.label} (${field.employeeName})`);
  }

  return Array.from(groups.values());
}

/**
 * Menghitung ringkasan skor satu periode beserta metrik pendukung non-skor.
 * Menolak duplikasi `fieldId` dan ketidaksesuaian `caseId` dengan `RangeError`.
 */
export function scorePeriod(
  caseId: string,
  fields: ReadonlyArray<ScoreFieldInput>,
  options?: ScorePeriodOptions
): PeriodScoreSummary {
  const isGraded = options?.isGraded ?? true;
  const seenFieldIds = new Set<string>();

  let attemptedFields = 0;
  let correctFields = 0;
  let firstAttemptCorrectCount = 0;
  let firstAttemptIncorrectCount = 0;
  let supervisorCorrectedCount = 0;
  let hintsOpenedCount = 0;

  for (const field of fields) {
    if (field.caseId !== caseId) {
      throw new RangeError(
        `Ketidaksesuaian caseId pada field "${field.fieldId}": diharapkan "${caseId}", diterima "${field.caseId}".`
      );
    }
    if (seenFieldIds.has(field.fieldId)) {
      throw new RangeError(
        `Duplikasi fieldId "${field.fieldId}" pada perhitungan skor periode "${caseId}".`
      );
    }
    seenFieldIds.add(field.fieldId);

    const state = field.state;
    if (!state) continue;

    if (state.attempts > 0 || state.firstAttemptCorrect !== null) {
      attemptedFields += 1;
    }
    if (state.isCorrect) {
      correctFields += 1;
    }
    if (state.firstAttemptCorrect === true) {
      firstAttemptCorrectCount += 1;
    } else if (state.firstAttemptCorrect === false) {
      firstAttemptIncorrectCount += 1;
    }
    if (state.supervisorCorrected) {
      supervisorCorrectedCount += 1;
    }
    if (state.hintOpened) {
      hintsOpenedCount += 1;
    }
  }

  const totalFields = fields.length;
  const unattemptedCount = Math.max(0, totalFields - attemptedFields);
  const score = isGraded
    ? calculateFirstAttemptScore(firstAttemptCorrectCount, totalFields)
    : 100;

  return {
    caseId,
    isGraded,
    totalFields,
    attemptedFields,
    correctFields,
    firstAttemptCorrectCount,
    firstAttemptIncorrectCount,
    unattemptedCount,
    supervisorCorrectedCount,
    hintsOpenedCount,
    score,
    mistakes: buildPeriodMistakes(fields),
    auxiliary: options?.auxiliary ? { ...options.auxiliary } : {},
  };
}
