/**
 * Perhitungan upah bulanan, hari kerja dibayar (prorata), dan THR Keagamaan.
 * Sumber formula:
 *   - Sheet "Karyawan" kolom M (Hari kerja dibayar) dan kolom O (Masa kerja THR)
 *   - Sheet "Hitung Payroll" kolom I (Upah sebulan), L (Upah periode ini), R (THR)
 */

import {
  countWeekdaysInclusive,
  diffFullMonths,
  maxIsoDate,
  minIsoDate,
} from "./dates";
import { roundHalfAwayFromZero } from "./rounding";
import type { PayrollEmployeeInput, PayrollPeriod } from "./types";

/**
 * Menghitung hari kerja dibayar karyawan dalam periode berjalan (Data Acuan v6.1 / PRD 3.1).
 * Excel:
 *   =MAX(0, NETWORKDAYS(MAX(joinDate, periodStart), MIN(IF(lastWorkingDay="", periodEnd, lastWorkingDay), periodEnd)) - unpaidLeaveDays)
 */
export function calculatePaidDays(
  employee: PayrollEmployeeInput,
  period: PayrollPeriod
): number {
  const startIso = maxIsoDate(employee.joinDate, period.periodStart);
  const rawEndIso =
    employee.lastWorkingDay !== null
      ? employee.lastWorkingDay
      : period.periodEnd;
  const endIso = minIsoDate(rawEndIso, period.periodEnd);

  return Math.max(
    0,
    countWeekdaysInclusive(startIso, endIso) - employee.unpaidLeaveDays
  );
}

/**
 * Menghitung upah sebulan (gaji pokok + tunjangan tetap).
 * Excel: =GajiPokok + TunjanganTetap
 */
export function calculateMonthlyWage(employee: PayrollEmployeeInput): number {
  return employee.baseSalary + employee.fixedAllowance;
}

/**
 * Menghitung upah periode ini (termasuk prorata karyawan baru, resign, unpaid leave).
 * Excel: =ROUND(UpahSebulan * HariKerjaDibayar / HariKerjaSebulan, 0)
 */
export function calculatePeriodWage(
  monthlyWage: number,
  paidDays: number,
  workingDays: number
): number {
  if (workingDays <= 0) {
    throw new RangeError(`Hari kerja sebulan harus > 0, diterima: ${workingDays}`);
  }
  return roundHalfAwayFromZero((monthlyWage * paidDays) / workingDays);
}

/**
 * Menghitung masa kerja dalam bulan kalender penuh sampai Tanggal Hari Raya.
 * Mengembalikan null bila periode tidak membayar THR (thrHolidayDate === null).
 * Excel: =IF(thrHolidayDate="", "", DATEDIF(joinDate, thrHolidayDate, "M"))
 */
export function calculateThrTenureMonths(
  joinDate: string,
  thrHolidayDate: string | null
): number | null {
  if (thrHolidayDate === null) {
    return null;
  }
  return diffFullMonths(joinDate, thrHolidayDate);
}

/**
 * Menghitung nominal THR Keagamaan.
 * Excel: =IF(masaKerja="", 0, IF(masaKerja>=12, UpahSebulan, ROUND(UpahSebulan * masaKerja / 12, 0)))
 */
export function calculateThr(
  monthlyWage: number,
  tenureMonths: number | null
): number {
  if (tenureMonths === null) {
    return 0;
  }
  if (tenureMonths >= 12) {
    return monthlyWage;
  }
  return roundHalfAwayFromZero((monthlyWage * tenureMonths) / 12);
}
