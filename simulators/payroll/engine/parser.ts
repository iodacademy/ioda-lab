/**
 * Parser input jawaban peserta untuk mesin pengecekan Payroll (Stage 2.4 / revisi 3.1).
 *
 * Acuan sumber:
 *   - Sheet "Isian" kolom H (Jenis jawaban) dan kolom L (Input yang diterima)
 *     serta sheet "Aturan" baris 28 & 30 pada Data Acuan Simulator Payroll v6.1.
 *   - PRD revisi 3.1 bagian "Pengecekan jawaban" (QA-08, QA-29 s.d. QA-32).
 *
 * Aturan normalisasi:
 *   - Rupiah: buang awalan "Rp" (case-insensitive) dan spasi; titik hanya untuk ribuan
 *     per 3 digit; koma hanya untuk desimal (maks. 2 digit); minus dengan "-" / "−" / "(...)".
 *   - Bilangan persis: desimal koma atau titik (maks. 2 digit).
 *   - Persen persis: boleh dengan atau tanpa satu simbol "%" di akhir; desimal koma/titik (maks. 2 digit).
 *   - Kategori TER: UPPER(TRIM(input)); hanya "A", "B", atau "C".
 *   - Format tidak terbaca (mis. "6,000,000", "6abc", dua tanda desimal, >2 desimal, atau "D")
 *     ditolak dengan pesan "Format tidak dikenali, tidak dihitung percobaan".
 */

import type { TerCategory } from "./types";

export type AnswerKind = "rupiah" | "exact_number" | "percent" | "ter_category";

export type ParseErrorCode =
  | "EMPTY"
  | "INVALID_FORMAT"
  | "NON_FINITE"
  | "NEGATIVE_NOT_ALLOWED";

export type ParseResult<T> =
  | { ok: true; value: T; raw: string }
  | { ok: false; code: ParseErrorCode; message: string; raw: string };

const INVALID_FORMAT_PREFIX = "Format tidak dikenali, tidak dihitung percobaan";
const RUPIAH_DOT_THOUSANDS_RE = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;
const RUPIAH_PLAIN_RE = /^\d+(?:,\d{1,2})?$/;
const DECIMAL_NUMBER_RE = /^\d+(?:[.,]\d{1,2})?$/;
const VALID_TER_CATEGORIES = new Set<TerCategory>(["A", "B", "C"]);

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function toRawString(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  return typeof raw === "number" ? String(raw) : raw;
}

function stripLeadingRp(text: string): string {
  return /^rp/i.test(text) ? text.slice(2) : text;
}

function parseUnsignedRupiahNumber(raw: number): ParseResult<number> {
  if (!Number.isFinite(raw)) {
    return {
      ok: false,
      code: "NON_FINITE",
      message: `${INVALID_FORMAT_PREFIX}. Nilai angka rupiah harus bilangan hingga.`,
      raw: String(raw),
    };
  }
  return { ok: true, value: normalizeZero(raw), raw: String(raw) };
}

/**
 * Mengurai input angka rupiah sesuai PRD revisi 3.1 dan Data Acuan v6.1:
 * - Terima: "6000000", "6.000.000", "Rp6.000.000", "Rp 6.000.000", "-129402", "(129.402)".
 * - Koma hanya untuk desimal, paling banyak 2 angka (mis. "312138,75").
 * - Tolak: "6,000,000", "6abc", dua tanda desimal, >2 desimal, grouping titik salah, tanda ganda.
 */
export function parseRupiahInput(
  raw: string | number | null | undefined
): ParseResult<number> {
  if (typeof raw === "number") {
    return parseUnsignedRupiahNumber(raw);
  }

  const rawText = toRawString(raw);
  const trimmed = rawText.trim();

  if (trimmed === "") {
    return {
      ok: false,
      code: "EMPTY",
      message: "Isian angka rupiah masih kosong.",
      raw: rawText,
    };
  }

  const compact = trimmed.replace(/\s+/g, "");
  let isNegative = false;
  let body = compact;

  if (body.startsWith("(") && body.endsWith(")")) {
    isNegative = true;
    body = body.slice(1, -1);
    body = stripLeadingRp(body);
  } else {
    body = stripLeadingRp(body);
    if (body.startsWith("-") || body.startsWith("−")) {
      isNegative = true;
      body = stripLeadingRp(body.slice(1));
    } else if (body.startsWith("+")) {
      body = stripLeadingRp(body.slice(1));
    }
  }

  if (
    body === "" ||
    (!RUPIAH_DOT_THOUSANDS_RE.test(body) && !RUPIAH_PLAIN_RE.test(body))
  ) {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      message: `${INVALID_FORMAT_PREFIX}. Contoh: 6000000, 6.000.000, Rp6.000.000, atau -129402.`,
      raw: rawText,
    };
  }

  const normalized = body.replace(/\./g, "").replace(",", ".");
  const parsed = Number(normalized);

  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      code: "NON_FINITE",
      message: `${INVALID_FORMAT_PREFIX}. Nilai angka rupiah melebihi batas bilangan hingga.`,
      raw: rawText,
    };
  }

  return {
    ok: true,
    value: normalizeZero(isNegative ? -parsed : parsed),
    raw: rawText,
  };
}

/**
 * Mengurai input bilangan persis (hari kerja dibayar, jam ekuivalen, masa kerja):
 * - Boleh desimal dengan koma atau titik, paling banyak 2 angka desimal ("15", "21,5", "22.50").
 * - Menolak pemisah ribuan, huruf, dua tanda desimal, >2 desimal, dan nilai non-finite.
 */
export function parseExactNumberInput(
  raw: string | number | null | undefined
): ParseResult<number> {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return {
        ok: false,
        code: "NON_FINITE",
        message: `${INVALID_FORMAT_PREFIX}. Nilai bilangan harus bilangan hingga.`,
        raw: String(raw),
      };
    }
    return { ok: true, value: normalizeZero(raw), raw: String(raw) };
  }

  const rawText = toRawString(raw);
  const trimmed = rawText.trim();

  if (trimmed === "") {
    return {
      ok: false,
      code: "EMPTY",
      message: "Isian bilangan masih kosong.",
      raw: rawText,
    };
  }

  const compact = trimmed.replace(/\s+/g, "");
  let isNegative = false;
  let body = compact;

  if (body.startsWith("-") || body.startsWith("−")) {
    isNegative = true;
    body = body.slice(1);
  } else if (body.startsWith("+")) {
    body = body.slice(1);
  }

  if (body === "" || !DECIMAL_NUMBER_RE.test(body)) {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      message: `${INVALID_FORMAT_PREFIX}. Contoh: 15, 21,5, atau 21.5 (maksimal 2 desimal).`,
      raw: rawText,
    };
  }

  const parsed = Number(body.replace(",", "."));
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      code: "NON_FINITE",
      message: `${INVALID_FORMAT_PREFIX}. Nilai bilangan melebihi batas bilangan hingga.`,
      raw: rawText,
    };
  }

  return {
    ok: true,
    value: normalizeZero(isNegative ? -parsed : parsed),
    raw: rawText,
  };
}

/**
 * Mengurai input tarif persen (contoh: "1,25" atau "1,25%" -> 1.25 untuk tarif 1,25%).
 * Sesuai PRD revisi 3.1 dan Data Acuan v6.1: spasi dan satu tanda "%" di akhir dibuang;
 * desimal koma/titik maksimal 2 angka. Menolak negatif, huruf, "%%", dan >2 desimal.
 */
export function parsePercentInput(
  raw: string | number | null | undefined
): ParseResult<number> {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return {
        ok: false,
        code: "NON_FINITE",
        message: `${INVALID_FORMAT_PREFIX}. Nilai tarif persen harus bilangan hingga.`,
        raw: String(raw),
      };
    }
    if (raw < 0) {
      return {
        ok: false,
        code: "NEGATIVE_NOT_ALLOWED",
        message: `${INVALID_FORMAT_PREFIX}. Tarif persen tidak boleh negatif.`,
        raw: String(raw),
      };
    }
    return { ok: true, value: normalizeZero(raw), raw: String(raw) };
  }

  const rawText = toRawString(raw);
  const trimmed = rawText.trim();

  if (trimmed === "") {
    return {
      ok: false,
      code: "EMPTY",
      message: "Isian tarif persen masih kosong.",
      raw: rawText,
    };
  }

  const compact = trimmed.replace(/\s+/g, "");
  const withoutPercent = compact.endsWith("%") ? compact.slice(0, -1) : compact;

  if (withoutPercent.startsWith("-") || withoutPercent.startsWith("−")) {
    return {
      ok: false,
      code: "NEGATIVE_NOT_ALLOWED",
      message: `${INVALID_FORMAT_PREFIX}. Tarif persen tidak boleh negatif.`,
      raw: rawText,
    };
  }

  const body = withoutPercent.startsWith("+")
    ? withoutPercent.slice(1)
    : withoutPercent;

  if (body === "" || !DECIMAL_NUMBER_RE.test(body)) {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      message: `${INVALID_FORMAT_PREFIX}. Contoh: 1,25 atau 1,25% (maksimal 2 desimal).`,
      raw: rawText,
    };
  }

  const parsed = Number(body.replace(",", "."));
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      code: "NON_FINITE",
      message: `${INVALID_FORMAT_PREFIX}. Nilai tarif persen melebihi batas bilangan hingga.`,
      raw: rawText,
    };
  }

  return { ok: true, value: normalizeZero(parsed), raw: rawText };
}

/**
 * Mengurai pilihan kategori TER (dropdown "A", "B", atau "C").
 * Sesuai PRD 3.1 dan Data Acuan v6.1: spasi dibuang dan huruf dibesarkan (UPPER(TRIM)).
 * Nilai selain A, B, C ditolak sebagai format tidak dikenali (tidak dihitung percobaan).
 */
export function parseTerCategoryInput(
  raw: string | null | undefined
): ParseResult<TerCategory> {
  const rawText = toRawString(raw);
  const normalized = rawText.trim().toUpperCase();

  if (normalized === "") {
    return {
      ok: false,
      code: "EMPTY",
      message: "Kategori TER belum dipilih.",
      raw: rawText,
    };
  }

  if (!VALID_TER_CATEGORIES.has(normalized as TerCategory)) {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      message: `${INVALID_FORMAT_PREFIX}. Pilih kategori A, B, atau C.`,
      raw: rawText,
    };
  }

  return { ok: true, value: normalized as TerCategory, raw: rawText };
}

/**
 * Menggeser titik desimal bilangan finite menggunakan representasi string
 * agar konversi persen <-> desimal bebas noise IEEE-754 (mis. 0.14 * 100 -> 14,
 * bukan 14.000000000000002).
 */
function shiftDecimalPlaces(value: number, shift: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Nilai tidak hingga tidak dapat dikonversi: ${String(value)}`);
  }
  if (value === 0) return 0;

  const str = value.toString();
  const [mantissa, expPart] = str.split("e");
  const exponent = expPart ? Number(expPart) : 0;
  const sign = mantissa.startsWith("-") ? "-" : "";
  const unsigned = sign ? mantissa.slice(1) : mantissa;
  const [intPart, fracPart = ""] = unsigned.split(".");
  const digits = intPart + fracPart;
  const newExp = exponent + shift - fracPart.length;

  const shifted = Number(`${sign}${digits}e${newExp}`);
  return normalizeZero(shifted);
}

/**
 * Mengonversi nilai persen yang diketik peserta ke bentuk desimal Excel/engine.
 * Contoh: 1.25 -> 0.0125, 0.25 -> 0.0025, 16 -> 0.16.
 */
export function percentPointsToDecimal(percentPoints: number): number {
  return shiftDecimalPlaces(percentPoints, -2);
}

/**
 * Mengonversi nilai tarif desimal Excel/engine ke bentuk angka persen untuk tampilan.
 * Contoh: 0.0125 -> 1.25, 0.14 -> 14.
 */
export function decimalToPercentPoints(decimalRate: number): number {
  return shiftDecimalPlaces(decimalRate, 2);
}

/**
 * Dispatcher parser berdasarkan jenis isian.
 */
export function parseAnswerInput(
  kind: AnswerKind,
  raw: string | number | null | undefined
): ParseResult<number | TerCategory> {
  switch (kind) {
    case "rupiah":
      return parseRupiahInput(raw);
    case "exact_number":
      return parseExactNumberInput(raw);
    case "percent":
      return parsePercentInput(raw);
    case "ter_category":
      return parseTerCategoryInput(
        typeof raw === "number" ? String(raw) : raw
      );
  }
}
