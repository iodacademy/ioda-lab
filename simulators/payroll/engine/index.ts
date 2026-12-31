/**
 * Barrel ekspor publik mesin perhitungan, validasi, parser, checker, dan scoring Payroll.
 * Stage 2.2 (types, dates, rounding, validation) +
 * Stage 2.3 (wage, overtime, bpjs, tax, calculator) +
 * Stage 2.4 (parser, checker, scoring).
 *
 * Catatan konfirmasi PIC Rizal yang masih terbuka (bukan asumsi di kode):
 *   1. Perilaku lembur hari kerja dengan durasi 0 < jam < 1.
 *   2. Validitas lastWorkingDay yang melewati akhir periode.
 *   3. Apakah token "Rp" atau "%" boleh diterima pada input peserta.
 *   4. Toleransi 0 ("Sama persis") vs `< 0.001` prototipe untuk bilangan/persen.
 */

export * from "./types";
export * from "./dates";
export * from "./rounding";
export * from "./validation";
export * from "./wage";
export * from "./overtime";
export * from "./bpjs";
export * from "./tax";
export * from "./calculator";
export * from "./parser";
export * from "./checker";
export * from "./scoring";
