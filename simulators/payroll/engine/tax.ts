/**
 * Perhitungan PPh 21 bulanan (skema TER PP 58/2023) dan masa pajak terakhir
 * (skema Pasal 17 UU HPP / PMK 168/2023) beserta riwayat penghasilan Jan–Nov.
 * Sumber formula:
 *   - Sheet "PTKP dan Pasal 17" kolom D, E, G:J
 *   - Sheet "TER" (125 tingkat tarif A/B/C dalam desimal asli Excel)
 *   - Sheet "Riwayat Penghasilan" kolom E:N
 *   - Sheet "Hitung Payroll" kolom F, AF:AR
 */

import { calculateOvertimePay } from "./overtime";
import { roundHalfAwayFromZero, roundPkp } from "./rounding";
import type {
  BpjsBreakdown,
  Pasal17Bracket,
  PayrollParams,
  PayrollPeriod,
  PayrollYtdIncomeInput,
  PtkpRow,
  PtkpStatus,
  TerBracket,
  TerCategory,
  YtdComputedRow,
} from "./types";

export interface FinalTaxBreakdown {
  ytdRows: YtdComputedRow[];
  ytdGrossTotal: number;
  annualGross: number;
  positionAllowance: number;
  ytdPensionTotal: number;
  annualPension: number;
  annualNetIncome: number;
  ptkpAnnual: number;
  pkp: number;
  annualPph21: number;
  ytdPph21Total: number;
  pph21December: number;
}

/**
 * Mengambil baris definisi PTKP berdasarkan status PTKP.
 */
export function getPtkpRow(
  ptkp: PtkpStatus,
  ptkpTable: ReadonlyArray<PtkpRow>
): PtkpRow {
  const row = ptkpTable.find((item) => item.status === ptkp);
  if (!row) {
    throw new RangeError(`Status PTKP tidak ditemukan pada tabel: "${ptkp}"`);
  }
  return row;
}

/**
 * Mengambil kategori TER (A, B, atau C) dari status PTKP.
 * Excel: =INDEX('PTKP dan Pasal 17'!$D$5:$D$12, MATCH(ptkp, 'PTKP dan Pasal 17'!$A$5:$A$12, 0))
 */
export function getTerCategory(
  ptkp: PtkpStatus,
  ptkpTable: ReadonlyArray<PtkpRow>
): TerCategory {
  return getPtkpRow(ptkp, ptkpTable).terCategory;
}

/**
 * Menghitung nominal PTKP setahun dari parameter dasar.
 * Excel: =Parameter!$B$24 + Kawin*Parameter!$B$25 + Tanggungan*Parameter!$B$26
 */
export function calculatePtkpAnnual(
  ptkp: PtkpStatus,
  ptkpTable: ReadonlyArray<PtkpRow>,
  params: PayrollParams
): number {
  const row = getPtkpRow(ptkp, ptkpTable);
  return (
    params.ptkpBase +
    (row.isMarried ? params.ptkpMarriedAddition : 0) +
    row.dependents * params.ptkpDependentAddition
  );
}

/**
 * Mencari tarif TER bulanan berdasarkan kategori dan bruto sebulan.
 * Mereproduksi Excel VLOOKUP(bruto, TER_kat, 3, TRUE): mencari baris dengan
 * batas bawah terbesar yang tidak melebihi bruto (upper === null berarti tak terbatas).
 */
export function lookupTerRate(
  category: TerCategory,
  grossIncome: number,
  terTable: Record<TerCategory, ReadonlyArray<TerBracket>>
): number {
  if (!Number.isFinite(grossIncome) || grossIncome < 0) {
    throw new RangeError(
      `Penghasilan bruto untuk lookup TER tidak valid: ${String(grossIncome)}`
    );
  }

  const brackets = terTable[category];
  let matched: TerBracket | null = null;

  for (const bracket of brackets) {
    if (grossIncome >= bracket.lower) {
      matched = bracket;
    } else {
      break;
    }
  }

  if (!matched) {
    throw new RangeError(
      `Tarif TER tidak ditemukan untuk kategori ${category} dan bruto ${grossIncome}.`
    );
  }

  return matched.rate;
}

/**
 * Menghitung PPh 21 bulanan skema TER.
 * Excel: =ROUND(Bruto * TarifTER, 0)
 */
export function calculateTerTax(grossIncome: number, terRate: number): number {
  return roundHalfAwayFromZero(grossIncome * terRate);
}

/**
 * Menghitung PPh 21 setahun dengan tarif progresif berlapis Pasal 17.
 * Excel: =ROUND(SUMPRODUCT((PKP > lower) * (MIN(PKP, upper) - lower) * rate), 0)
 */
export function calculatePasal17Tax(
  pkp: number,
  brackets: ReadonlyArray<Pasal17Bracket>
): number {
  if (!Number.isFinite(pkp) || pkp < 0) {
    throw new RangeError(`PKP tidak valid untuk Pasal 17: ${String(pkp)}`);
  }

  let total = 0;
  for (const bracket of brackets) {
    if (pkp > bracket.lowerExclusive) {
      const taxableSlice =
        Math.min(pkp, bracket.upperInclusive) - bracket.lowerExclusive;
      total += taxableSlice * bracket.rate;
    }
  }

  return roundHalfAwayFromZero(total);
}

/**
 * Membangun 11 baris riwayat penghasilan Jan–Nov yang telah dihitung ulang
 * sesuai rumus sheet "Riwayat Penghasilan" (kolom E sampai N).
 */
export function buildYtdIncomeRows(
  ytdInputs: ReadonlyArray<PayrollYtdIncomeInput>,
  period: PayrollPeriod,
  monthlyWage: number,
  hourlyRateRaw: number,
  bpjs: BpjsBreakdown,
  terCategory: TerCategory,
  terTable: Record<TerCategory, ReadonlyArray<TerBracket>>
): YtdComputedRow[] {
  const sorted = [...ytdInputs].sort((a, b) => a.month - b.month);
  const monthlyPension = bpjs.jhtEmployee + bpjs.jpEmployee;

  return sorted.map((input) => {
    const overtimePay = calculateOvertimePay(
      hourlyRateRaw,
      input.overtimeEquivalentHours
    );
    const thrAmount =
      period.thrHistoryMonth !== null && input.month === period.thrHistoryMonth
        ? monthlyWage
        : 0;
    const grossIncome =
      monthlyWage + overtimePay + thrAmount + bpjs.employerPremium;
    const terRate = lookupTerRate(terCategory, grossIncome, terTable);
    const pph21 = calculateTerTax(grossIncome, terRate);

    return {
      caseId: input.caseId,
      empId: input.empId,
      month: input.month,
      monthLabel: input.monthLabel,
      monthlyWage,
      overtimeEquivalentHours: input.overtimeEquivalentHours,
      overtimePay,
      thrAmount,
      employerPremium: bpjs.employerPremium,
      grossIncome,
      terCategory,
      terRate,
      pph21,
      employeePensionContribution: monthlyPension,
    };
  });
}

/**
 * Menghitung PPh 21 masa pajak terakhir (Desember) sesuai sheet "Hitung Payroll" AH:AQ.
 * Nilai pph21December negatif berarti lebih potong (restitusi / menambah Take Home Pay).
 */
export function calculateFinalPeriodTax(
  ytdRows: ReadonlyArray<YtdComputedRow>,
  currentGrossIncome: number,
  bpjs: BpjsBreakdown,
  ptkp: PtkpStatus,
  ptkpTable: ReadonlyArray<PtkpRow>,
  pasal17Brackets: ReadonlyArray<Pasal17Bracket>,
  params: PayrollParams
): FinalTaxBreakdown {
  let ytdGrossTotal = 0;
  let ytdPensionTotal = 0;
  let ytdPph21Total = 0;

  for (const row of ytdRows) {
    ytdGrossTotal += row.grossIncome;
    ytdPensionTotal += row.employeePensionContribution;
    ytdPph21Total += row.pph21;
  }

  const annualGross = ytdGrossTotal + currentGrossIncome;
  const positionAllowance = Math.min(
    roundHalfAwayFromZero(annualGross * params.positionAllowanceRate),
    params.positionAllowanceAnnualCap
  );
  const annualPension = ytdPensionTotal + bpjs.jhtEmployee + bpjs.jpEmployee;
  const annualNetIncome = annualGross - positionAllowance - annualPension;
  const ptkpAnnual = calculatePtkpAnnual(ptkp, ptkpTable, params);
  const pkp = roundPkp(annualNetIncome - ptkpAnnual);
  const annualPph21 = calculatePasal17Tax(pkp, pasal17Brackets);
  const pph21December = annualPph21 - ytdPph21Total;

  return {
    ytdRows: [...ytdRows],
    ytdGrossTotal,
    annualGross,
    positionAllowance,
    ytdPensionTotal,
    annualPension,
    annualNetIncome,
    ptkpAnnual,
    pkp,
    annualPph21,
    ytdPph21Total,
    pph21December,
  };
}
