/**
 * Helper pemformatan tampilan tanggal dan rupiah Bahasa Indonesia (PR 1).
 * Murni presentasi; tidak mengubah nilai perhitungan maupun data sumber.
 */

const LONG_MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Memformat tanggal ISO "YYYY-MM-DD" menjadi format panjang Indonesia,
 * misalnya "2026-11-25" -> "25 November 2026".
 */
export function formatLongDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return "-";
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = LONG_MONTHS_ID[monthIdx];
  if (!monthName) return isoDate;
  return `${day} ${monthName} ${year}`;
}

/**
 * Memformat angka rupiah dengan pemisah ribuan titik dan kurung untuk negatif
 * sesuai docs/design.md dan PRD revisi 3.1.
 */
export function formatRupiahId(value: number): string {
  const abs = Math.abs(Math.round(value));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return value < 0 ? `(Rp${formatted})` : `Rp${formatted}`;
}
