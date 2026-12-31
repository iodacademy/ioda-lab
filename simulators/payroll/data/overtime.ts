/**
 * Data Contoh catatan lembur (12 baris).
 * Sumber tunggal: sheet "Timesheet Lembur" (A5:G16) pada workbook
 * "Data Acuan Simulator Payroll v6 (6 periode latihan) .xlsx".
 *
 * Ketentuan:
 * - Diurutkan mengikuti kolom "Urutan" (orderNo: 0–6) pada sheet "Kasus",
 *   dengan urutan baris di dalam tiap periode tetap mengikuti workbook.
 * - dayTypeLabel menyimpan teks asli Excel ("Hari kerja", "Hari istirahat",
 *   "Hari libur resmi") dan dayType memetakannya sesuai sheet "Usulan Tabel"
 *   ("workday", "restday", "holiday").
 * - Kolom formula Excel (F: "Jam ekuivalen") tidak disimpan sebagai input mentah
 *   karena akan dihitung oleh mesin perhitungan dari parameter lembur.
 * - Periode des-2027-imn tidak memiliki catatan lembur pada workbook.
 */

export type OvertimeDayType = "workday" | "restday" | "holiday";

export type OvertimeDayTypeLabel =
  | "Hari kerja"
  | "Hari istirahat"
  | "Hari libur resmi";

export interface PayrollOvertimeInput {
  caseId: string;
  empId: string;
  workDate: string;
  dayType: OvertimeDayType;
  dayTypeLabel: OvertimeDayTypeLabel;
  hours: number;
  description: string | null;
}

export const PAYROLL_OVERTIME_LOGS: ReadonlyArray<PayrollOvertimeInput> = [
  {
    caseId: "demo",
    empId: "sinta",
    workDate: "2026-11-06",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 2,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "demo",
    empId: "sinta",
    workDate: "2026-11-13",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 2,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "nov-2026-imn",
    empId: "andi",
    workDate: "2026-11-04",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 3,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "nov-2026-imn",
    empId: "andi",
    workDate: "2026-11-11",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 2,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "des-2026-imn",
    empId: "wahyu",
    workDate: "2026-12-12",
    dayType: "restday",
    dayTypeLabel: "Hari istirahat",
    hours: 8,
    description: "Sabtu, hari istirahat mingguan. Shutdown utility akhir tahun.",
  },
  {
    caseId: "des-2026-imn",
    empId: "wahyu",
    workDate: "2026-12-10",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 3,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "jan-2027-imn",
    empId: "joko",
    workDate: "2027-01-05",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 3,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "jan-2027-imn",
    empId: "joko",
    workDate: "2027-01-06",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 2,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "feb-2027-imn",
    empId: "dedi",
    workDate: "2027-02-13",
    dayType: "restday",
    dayTypeLabel: "Hari istirahat",
    hours: 9,
    description: "Sabtu, hari istirahat mingguan. Overhaul mesin.",
  },
  {
    caseId: "feb-2027-imn",
    empId: "dedi",
    workDate: "2027-02-17",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 2,
    description: "Lembur setelah jam kerja.",
  },
  {
    caseId: "mar-2027-imn",
    empId: "eko",
    workDate: "2027-03-10",
    dayType: "holiday",
    dayTypeLabel: "Hari libur resmi",
    hours: 8,
    description: "Hari libur resmi Idulfitri. Jaga operasi boiler dan kompresor.",
  },
  {
    caseId: "mar-2027-imn",
    empId: "eko",
    workDate: "2027-03-16",
    dayType: "workday",
    dayTypeLabel: "Hari kerja",
    hours: 2,
    description: "Lembur setelah jam kerja.",
  },
];
