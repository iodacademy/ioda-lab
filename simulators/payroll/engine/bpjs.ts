/**
 * Perhitungan dasar upah dan iuran BPJS Kesehatan serta BPJS Ketenagakerjaan
 * (porsi karyawan dan porsi perusahaan).
 * Sumber formula: sheet "Hitung Payroll" kolom T sampai AC.
 *
 * Catatan workbook:
 * - Dasar upah BPJS adalah MAX(UpahSebulan, UpahMinimum); tidak diprorata, tanpa THR/bonus/lembur.
 * - Premi perusahaan yang masuk bruto PPh 21 hanya BPJS Kesehatan 4% + JKK + JKM.
 *   JHT 3,7% dan JP 2% bagian perusahaan tidak masuk bruto PPh 21.
 */

import { roundHalfAwayFromZero } from "./rounding";
import type { BpjsBreakdown, PayrollParams } from "./types";

export function calculateBpjs(
  monthlyWage: number,
  params: PayrollParams
): BpjsBreakdown {
  const bpjsBase = Math.max(monthlyWage, params.minimumWage);
  const bpjsKesBase = Math.min(bpjsBase, params.bpjsKesWageCap);
  const jpBase = Math.min(bpjsBase, params.jpWageCap);

  const bpjsKesEmployee = roundHalfAwayFromZero(
    bpjsKesBase * params.bpjsKesEmployeeRate
  );
  const jhtEmployee = roundHalfAwayFromZero(bpjsBase * params.jhtEmployeeRate);
  const jpEmployee = roundHalfAwayFromZero(jpBase * params.jpEmployeeRate);

  const bpjsKesEmployer = roundHalfAwayFromZero(
    bpjsKesBase * params.bpjsKesEmployerRate
  );
  const jkkEmployer = roundHalfAwayFromZero(bpjsBase * params.jkkEmployerRate);
  const jkmEmployer = roundHalfAwayFromZero(bpjsBase * params.jkmEmployerRate);
  const jhtEmployer = roundHalfAwayFromZero(bpjsBase * params.jhtEmployerRate);
  const jpEmployer = roundHalfAwayFromZero(jpBase * params.jpEmployerRate);

  const employerPremium = bpjsKesEmployer + jkkEmployer + jkmEmployer;

  return {
    bpjsBase,
    bpjsKesBase,
    jpBase,
    bpjsKesEmployee,
    jhtEmployee,
    jpEmployee,
    bpjsKesEmployer,
    jkkEmployer,
    jkmEmployer,
    jhtEmployer,
    jpEmployer,
    employerPremium,
  };
}
