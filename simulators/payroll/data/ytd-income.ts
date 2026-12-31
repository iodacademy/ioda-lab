/**
 * Data Contoh input riwayat penghasilan Januari sampai November (seluruh 66 baris:
 * 6 karyawan × 11 bulan untuk periode Pasal 17 des-2026-imn dan des-2027-imn).
 * Sumber tunggal: sheet "Riwayat Penghasilan" (A5:N70) pada workbook
 * "Data Acuan Simulator Payroll v6 (6 periode latihan) .xlsx".
 *
 * Ketentuan:
 * - Diurutkan mengikuti kolom "Urutan" (orderNo) pada sheet "Kasus"
 *   (des-2026-imn lalu des-2027-imn), dengan urutan karyawan dan bulan mengikuti workbook.
 * - Sesuai catatan baris 2 sheet "Riwayat Penghasilan": "Input hanya jam lembur ekuivalen
 *   per bulan." Terdapat 4 baris bernilai non-nol:
 *     - wahyu (des-2026-imn): Mei = 5.5, September = 3.5
 *     - rudi (des-2027-imn): Maret = 7, Agustus = 11
 * - Seluruh kolom formula Excel (E: Upah sebulan, G: Upah lembur, H: THR,
 *   I: Premi perusahaan, J: Bruto, K: Kategori TER, L: Tarif TER, M: PPh 21,
 *   N: JHT + JP karyawan) TIDAK disimpan sebagai input mentah karena dihitung dari
 *   sheet Hitung Payroll, Parameter, TER, dan Kasus.thrHistoryMonth.
 */

export interface PayrollYtdIncomeInput {
  caseId: string;
  empId: string;
  month: number;
  monthLabel: string;
  overtimeEquivalentHours: number;
}

export const PAYROLL_YTD_INCOME_INPUTS: ReadonlyArray<PayrollYtdIncomeInput> = [
  { caseId: "des-2026-imn", empId: "wahyu", month: 1, monthLabel: "Januari", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 2, monthLabel: "Februari", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 3, monthLabel: "Maret", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 4, monthLabel: "April", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 5, monthLabel: "Mei", overtimeEquivalentHours: 5.5 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 6, monthLabel: "Juni", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 7, monthLabel: "Juli", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 8, monthLabel: "Agustus", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 9, monthLabel: "September", overtimeEquivalentHours: 3.5 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 10, monthLabel: "Oktober", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "wahyu", month: 11, monthLabel: "November", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 1, monthLabel: "Januari", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 2, monthLabel: "Februari", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 3, monthLabel: "Maret", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 4, monthLabel: "April", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 5, monthLabel: "Mei", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 6, monthLabel: "Juni", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 7, monthLabel: "Juli", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 8, monthLabel: "Agustus", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 9, monthLabel: "September", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 10, monthLabel: "Oktober", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "nadia", month: 11, monthLabel: "November", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 1, monthLabel: "Januari", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 2, monthLabel: "Februari", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 3, monthLabel: "Maret", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 4, monthLabel: "April", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 5, monthLabel: "Mei", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 6, monthLabel: "Juni", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 7, monthLabel: "Juli", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 8, monthLabel: "Agustus", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 9, monthLabel: "September", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 10, monthLabel: "Oktober", overtimeEquivalentHours: 0 },
  { caseId: "des-2026-imn", empId: "irwan", month: 11, monthLabel: "November", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 1, monthLabel: "Januari", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 2, monthLabel: "Februari", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 3, monthLabel: "Maret", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 4, monthLabel: "April", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 5, monthLabel: "Mei", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 6, monthLabel: "Juni", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 7, monthLabel: "Juli", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 8, monthLabel: "Agustus", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 9, monthLabel: "September", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 10, monthLabel: "Oktober", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "yulia", month: 11, monthLabel: "November", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 1, monthLabel: "Januari", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 2, monthLabel: "Februari", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 3, monthLabel: "Maret", overtimeEquivalentHours: 7 },
  { caseId: "des-2027-imn", empId: "rudi", month: 4, monthLabel: "April", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 5, monthLabel: "Mei", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 6, monthLabel: "Juni", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 7, monthLabel: "Juli", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 8, monthLabel: "Agustus", overtimeEquivalentHours: 11 },
  { caseId: "des-2027-imn", empId: "rudi", month: 9, monthLabel: "September", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 10, monthLabel: "Oktober", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "rudi", month: 11, monthLabel: "November", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 1, monthLabel: "Januari", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 2, monthLabel: "Februari", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 3, monthLabel: "Maret", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 4, monthLabel: "April", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 5, monthLabel: "Mei", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 6, monthLabel: "Juni", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 7, monthLabel: "Juli", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 8, monthLabel: "Agustus", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 9, monthLabel: "September", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 10, monthLabel: "Oktober", overtimeEquivalentHours: 0 },
  { caseId: "des-2027-imn", empId: "agus", month: 11, monthLabel: "November", overtimeEquivalentHours: 0 },
];
