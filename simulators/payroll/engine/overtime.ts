/**
 * Perhitungan upah sejam, jam lembur ekuivalen, dan upah lembur.
 * Sumber formula:
 *   - Sheet "Timesheet Lembur" kolom F (Jam ekuivalen)
 *   - Sheet "Hitung Payroll" kolom M (Upah sejam raw), N (Upah sejam dibulatkan),
 *     O (Jam lembur ekuivalen), dan P (Upah lembur)
 *
 * Catatan presisi workbook: upah lembur wajib dikalikan dengan upah sejam yang
 * BELUM dibulatkan (monthlyWage / hourlyDivisor), baru hasil akhirnya dibulatkan.
 */

import { roundHalfAwayFromZero } from "./rounding";
import type {
  OvertimeDayType,
  PayrollOvertimeInput,
  PayrollParams,
} from "./types";

/**
 * Upah sejam tanpa pembulatan (dipakai sebagai nilai antara upah lembur).
 * Excel: =UpahSebulan / Parameter!$B$16
 */
export function calculateHourlyRateRaw(
  monthlyWage: number,
  hourlyDivisor: number
): number {
  if (hourlyDivisor <= 0) {
    throw new RangeError(`Pembagi upah sejam harus > 0, diterima: ${hourlyDivisor}`);
  }
  return monthlyWage / hourlyDivisor;
}

/**
 * Upah sejam dibulatkan ke rupiah terdekat (untuk ditampilkan).
 * Excel: =ROUND(UpahSejamRaw, 0)
 */
export function calculateHourlyRateRounded(hourlyRateRaw: number): number {
  return roundHalfAwayFromZero(hourlyRateRaw);
}

/**
 * Jam lembur ekuivalen untuk satu baris timesheet lembur (Data Acuan v6.1 / PRD 3.1).
 * Excel:
 *   =IF(dayType="Hari kerja",
 *       firstHour * MIN(hours, 1) + nextHours * MAX(0, hours - 1),
 *       h1To8 * MIN(hours, 8) + h9 * MIN(MAX(hours - 8, 0), 1) + h10To12 * MAX(0, hours - 9))
 *
 * Pecahan jam dihitung proporsional (mis. hari kerja 0,5 jam = 0,75; 1,5 jam = 2,5;
 * hari istirahat/libur 8,5 jam = 17,5).
 * Hari libur resmi ("holiday") memakai pengali yang sama dengan hari istirahat ("restday").
 */
export function calculateEquivalentHours(
  hours: number,
  dayType: OvertimeDayType,
  params: PayrollParams
): number {
  if (hours <= 0) {
    return 0;
  }

  if (dayType === "workday") {
    return (
      params.overtimeWorkdayFirstHour * Math.min(hours, 1) +
      params.overtimeWorkdayNextHours * Math.max(0, hours - 1)
    );
  }

  return (
    params.overtimeRestdayHours1To8 * Math.min(hours, 8) +
    params.overtimeRestdayHour9 * Math.min(Math.max(hours - 8, 0), 1) +
    params.overtimeRestdayHours10To12 * Math.max(0, hours - 9)
  );
}

/**
 * Total jam lembur ekuivalen dari sekumpulan catatan lembur satu karyawan pada satu periode.
 * Excel: =SUMIFS('Timesheet Lembur'!$F:$F, ...)
 */
export function calculateTotalEquivalentHours(
  logs: ReadonlyArray<PayrollOvertimeInput>,
  params: PayrollParams
): number {
  let total = 0;
  for (const log of logs) {
    total += calculateEquivalentHours(log.hours, log.dayType, params);
  }
  return total;
}

/**
 * Upah lembur dibulatkan ke rupiah terdekat memakai upah sejam yang belum dibulatkan.
 * Excel: =ROUND(UpahSejamRaw * TotalJamEkuivalen, 0)
 */
export function calculateOvertimePay(
  hourlyRateRaw: number,
  totalEquivalentHours: number
): number {
  return roundHalfAwayFromZero(hourlyRateRaw * totalEquivalentHours);
}
