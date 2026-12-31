/**
 * Fungsi tanggal date-only bebas pergeseran timezone (UTC).
 * Mereproduksi rumus Excel pada workbook Data Acuan Simulator Payroll v6.1:
 *   - NETWORKDAYS(start_date, end_date) -> Senin sampai Jumat secara inklusif
 *     (tanpa pengurangan hari libur nasional, sesuai kebijakan workbook).
 *   - DATEDIF(start_date, end_date, "M") -> jumlah bulan kalender penuh.
 */

import type { ParsedIsoDate } from "./types";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/**
 * Mengurai string tanggal format YYYY-MM-DD menjadi komponen date-only UTC.
 * Mengembalikan null bila format salah atau tanggal tidak valid di kalender.
 */
export function parseIsoDate(iso: string): ParsedIsoDate | null {
  const match = ISO_DATE_PATTERN.exec(iso.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);

  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day, utcMs };
}

function requireIsoDate(iso: string, label: string): ParsedIsoDate {
  const parsed = parseIsoDate(iso);
  if (!parsed) {
    throw new RangeError(`Tanggal ${label} tidak valid (harus YYYY-MM-DD): "${iso}"`);
  }
  return parsed;
}

/**
 * Membandingkan dua tanggal ISO date-only.
 * Negatif bila a < b, 0 bila sama, positif bila a > b.
 */
export function compareIsoDates(a: string, b: string): number {
  const da = requireIsoDate(a, "a");
  const db = requireIsoDate(b, "b");
  return da.utcMs - db.utcMs;
}

/**
 * Mengembalikan tanggal yang lebih besar di antara dua tanggal ISO (setara Excel MAX).
 */
export function maxIsoDate(a: string, b: string): string {
  return compareIsoDates(a, b) >= 0 ? a : b;
}

/**
 * Mengembalikan tanggal yang lebih kecil di antara dua tanggal ISO (setara Excel MIN).
 */
export function minIsoDate(a: string, b: string): string {
  return compareIsoDates(a, b) <= 0 ? a : b;
}

/**
 * Menghitung jumlah hari Senin sampai Jumat secara inklusif antara startIso dan endIso.
 * Setara dengan Excel NETWORKDAYS(startIso, endIso) tanpa parameter holidays.
 * Mengembalikan 0 apabila startIso > endIso.
 */
export function countWeekdaysInclusive(
  startIso: string,
  endIso: string
): number {
  const start = requireIsoDate(startIso, "mulai");
  const end = requireIsoDate(endIso, "akhir");

  if (start.utcMs > end.utcMs) {
    return 0;
  }

  const totalDays = Math.floor((end.utcMs - start.utcMs) / MS_PER_DAY) + 1;
  const fullWeeks = Math.floor(totalDays / 7);
  const remainder = totalDays % 7;

  let weekdays = fullWeeks * 5;
  const startDayOfWeek = new Date(start.utcMs).getUTCDay(); // 0=Minggu .. 6=Sabtu

  for (let offset = 0; offset < remainder; offset += 1) {
    const dow = (startDayOfWeek + offset) % 7;
    if (dow >= 1 && dow <= 5) {
      weekdays += 1;
    }
  }

  return weekdays;
}

/**
 * Menghitung jumlah bulan kalender penuh antara startIso dan endIso.
 * Setara dengan Excel DATEDIF(startIso, endIso, "M").
 * Mengembalikan 0 apabila endIso < startIso.
 */
export function diffFullMonths(startIso: string, endIso: string): number {
  const start = requireIsoDate(startIso, "mulai");
  const end = requireIsoDate(endIso, "akhir");

  if (end.utcMs < start.utcMs) {
    return 0;
  }

  let months = (end.year - start.year) * 12 + (end.month - start.month);
  if (end.day < start.day) {
    months -= 1;
  }

  return Math.max(0, months);
}
