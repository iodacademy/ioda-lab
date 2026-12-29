/**
 * Helper murni TypeScript untuk data publikasi dan ekspor CSV (PR 3.1).
 *
 * Ketentuan:
 * - Seluruh angka slip gaji dan transfer bank diambil langsung dari satu sumber resmi:
 *   `computePayrollPeriodResult()` (`PeriodPayrollSummary` / `EmployeePayrollResult`).
 * - Tidak menghitung ulang rumus payroll dan tidak membaca nilai dari DOM/string terformat.
 * - Tidak membuat generator nomor rekening sintetis sebelum format resminya dikonfirmasi PIC.
 * - Tidak mengimplementasikan PDF/XLSX, UI Publikasi, maupun pengiriman Student Center.
 */

import {
  formatNumberId,
  formatPercentLabelId,
} from "./calc-fields";
import { COMPANY_INFO } from "./constants";
import {
  computePayrollPeriodResult,
  getPayrollEmployees,
  getPayrollParams,
  getPayrollPeriod,
} from "./content";
import type {
  EmployeePayrollResult,
  PayrollEmployeeInput,
  PayrollParams,
  PayrollPeriod,
  PeriodPayrollSummary,
} from "./engine";
import { roundHalfAwayFromZero } from "./engine/rounding";
import { formatLongDateId } from "./format";

/**
 * BLOCKER PIC: Format resmi nama bank dan nomor rekening untuk data contoh
 * belum mendapat konfirmasi final dari PIC Rizal / Product.
 * Karena itu helper `getDemoBankAccount()` sengaja TIDAK dibuat untuk menghasilkan
 * data fiktif. Caller wajib menyuntikkan resolver rekening yang disetujui PIC;
 * jika tidak tersedia, kolom Bank & No rekening pada CSV dikosongkan (`""`).
 */
export const BANK_ACCOUNT_FORMAT_BLOCKER =
  "Format nama bank dan nomor rekening contoh menunggu konfirmasi PIC Rizal; tidak ada data rekening sintetis yang dibuat otomatis.";

export class DemoTransferNotAllowedError extends Error {
  constructor() {
    super(
      "Periode Demo bersifat contoh baca dan tidak menghasilkan file transfer bank fiktif."
    );
    this.name = "DemoTransferNotAllowedError";
  }
}

const TERBILANG_WORDS = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
] as const;

const TERBILANG_MAX_ABS = 1_000_000_000_000_000; // < 1 kuadriliun (aman dalam presisi Number)

function spellPositiveInteger(n: number): string {
  if (n < 12) return TERBILANG_WORDS[n];
  if (n < 20) return `${spellPositiveInteger(n - 10)} belas`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rem = n % 10;
    return rem === 0
      ? `${spellPositiveInteger(tens)} puluh`
      : `${spellPositiveInteger(tens)} puluh ${spellPositiveInteger(rem)}`;
  }
  if (n < 200) {
    const rem = n - 100;
    return rem === 0 ? "seratus" : `seratus ${spellPositiveInteger(rem)}`;
  }
  if (n < 1_000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    return rem === 0
      ? `${spellPositiveInteger(hundreds)} ratus`
      : `${spellPositiveInteger(hundreds)} ratus ${spellPositiveInteger(rem)}`;
  }
  if (n < 2_000) {
    const rem = n - 1_000;
    return rem === 0 ? "seribu" : `seribu ${spellPositiveInteger(rem)}`;
  }
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1_000);
    const rem = n % 1_000;
    return rem === 0
      ? `${spellPositiveInteger(thousands)} ribu`
      : `${spellPositiveInteger(thousands)} ribu ${spellPositiveInteger(rem)}`;
  }
  if (n < 1_000_000_000) {
    const millions = Math.floor(n / 1_000_000);
    const rem = n % 1_000_000;
    return rem === 0
      ? `${spellPositiveInteger(millions)} juta`
      : `${spellPositiveInteger(millions)} juta ${spellPositiveInteger(rem)}`;
  }
  if (n < 1_000_000_000_000) {
    const billions = Math.floor(n / 1_000_000_000);
    const rem = n % 1_000_000_000;
    return rem === 0
      ? `${spellPositiveInteger(billions)} miliar`
      : `${spellPositiveInteger(billions)} miliar ${spellPositiveInteger(rem)}`;
  }

  const trillions = Math.floor(n / 1_000_000_000_000);
  const rem = n % 1_000_000_000_000;
  return rem === 0
    ? `${spellPositiveInteger(trillions)} triliun`
    : `${spellPositiveInteger(trillions)} triliun ${spellPositiveInteger(rem)}`;
}

/**
 * Mengubah nominal rupiah menjadi kalimat terbilang Bahasa Indonesia.
 *
 * Aturan eksplisit:
 * - Hanya menerima bilangan hingga dengan nilai absolut < 1.000.000.000.000.000;
 *   selain itu melempar `RangeError`.
 * - Desimal dibulatkan ke rupiah bulat terdekat menggunakan `roundHalfAwayFromZero`
 *   (konsisten dengan aturan `ROUND(x, 0)` pada workbook Excel; tidak memakai "sen").
 * - `0` (termasuk `-0` dan angka yang membulat ke `0`) -> `"Nol rupiah"`.
 * - Angka negatif diawali `"Minus "`, misalnya `-5000` -> `"Minus lima ribu rupiah"`.
 */
export function terbilang(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(
      `Nilai terbilang harus bilangan hingga: ${String(value)}`
    );
  }
  const rounded = roundHalfAwayFromZero(value);
  const abs = Math.abs(rounded);
  if (abs >= TERBILANG_MAX_ABS) {
    throw new RangeError(
      `Nilai terbilang di luar rentang yang didukung (< 1 kuadriliun): ${String(value)}`
    );
  }
  if (abs === 0) {
    return "Nol rupiah";
  }

  const spelled = spellPositiveInteger(abs);
  if (rounded < 0) {
    return `Minus ${spelled} rupiah`;
  }
  return `${spelled[0].toUpperCase()}${spelled.slice(1)} rupiah`;
}

/* ---- Slip Gaji View Data ---- */

export interface SlipLineItem {
  label: string;
  amount: number;
}

export interface SlipInfoItem {
  label: string;
  value: string;
}

export interface EmployeeSlipViewData {
  caseId: string;
  empId: string;
  employeeNo: string;
  employeeName: string;
  periodLabel: string;
  companyName: string;
  companyLocation: string;
  confidentialLabel: string;
  info: SlipInfoItem[];
  earnings: SlipLineItem[];
  totalEarnings: number;
  deductions: SlipLineItem[];
  totalDeductions: number;
  takeHomePay: number;
  takeHomePayWords: string;
  employerContributions: SlipLineItem[];
  taxGrossIncome: number;
  footerNote: string;
}

export interface PeriodSlipViewData {
  caseId: string;
  periodLabel: string;
  payDate: string;
  payDateLabel: string;
  slips: EmployeeSlipViewData[];
}

export function buildEmployeeSlipViewData(
  period: PayrollPeriod,
  employee: PayrollEmployeeInput,
  result: EmployeePayrollResult,
  params: PayrollParams
): EmployeeSlipViewData {
  const earnings: SlipLineItem[] = [
    { label: "Gaji pokok", amount: result.baseSalary },
    { label: "Tunjangan tetap", amount: result.fixedAllowance },
  ];

  if (result.periodWage !== result.monthlyWage) {
    const adjustment = result.periodWage - result.monthlyWage;
    const isUnpaidLeave =
      employee.unpaidLeaveDays > 0 && employee.lastWorkingDay === null;
    const label = isUnpaidLeave
      ? `Potongan unpaid leave ${employee.unpaidLeaveDays} hari`
      : `Prorata ${result.paidDays} dari ${result.workingDays} hari kerja`;
    earnings.push({ label, amount: adjustment });
  }

  const totalOvertimeHours = result.overtimeLogs.reduce(
    (sum, log) => sum + log.hours,
    0
  );
  earnings.push({
    label:
      totalOvertimeHours > 0
        ? `Lembur (${formatNumberId(totalOvertimeHours)} jam)`
        : "Lembur",
    amount: result.overtimePay,
  });

  if (result.thrAmount > 0) {
    earnings.push({ label: "Tunjangan Hari Raya", amount: result.thrAmount });
  }

  if (result.bonus > 0) {
    earnings.push({ label: "Bonus", amount: result.bonus });
  }

  const totalEarnings =
    result.periodWage + result.overtimePay + result.thrAmount + result.bonus;

  const pph21Label =
    result.taxMethod === "Pasal 17"
      ? result.pph21Current < 0
        ? "PPh 21 Desember, lebih potong dikembalikan"
        : "PPh 21 Desember, masa pajak terakhir"
      : result.terRate !== null
        ? `PPh 21 (TER ${result.terCategory}, ${formatPercentLabelId(result.terRate)})`
        : `PPh 21 (TER ${result.terCategory})`;

  const deductions: SlipLineItem[] = [
    {
      label: `BPJS Kesehatan ${formatPercentLabelId(params.bpjsKesEmployeeRate)}`,
      amount: result.bpjs.bpjsKesEmployee,
    },
    {
      label: `BPJS Jaminan Hari Tua ${formatPercentLabelId(params.jhtEmployeeRate)}`,
      amount: result.bpjs.jhtEmployee,
    },
    {
      label: `BPJS Jaminan Pensiun ${formatPercentLabelId(params.jpEmployeeRate)}`,
      amount: result.bpjs.jpEmployee,
    },
    { label: pph21Label, amount: result.pph21Current },
  ];

  const employerContributions: SlipLineItem[] = [
    {
      label: `BPJS Kesehatan ${formatPercentLabelId(params.bpjsKesEmployerRate)}`,
      amount: result.bpjs.bpjsKesEmployer,
    },
    {
      label: `Jaminan Kecelakaan Kerja ${formatPercentLabelId(params.jkkEmployerRate)}`,
      amount: result.bpjs.jkkEmployer,
    },
    {
      label: `Jaminan Kematian ${formatPercentLabelId(params.jkmEmployerRate)}`,
      amount: result.bpjs.jkmEmployer,
    },
    {
      label: `Jaminan Hari Tua ${formatPercentLabelId(params.jhtEmployerRate)}`,
      amount: result.bpjs.jhtEmployer,
    },
    {
      label: `Jaminan Pensiun ${formatPercentLabelId(params.jpEmployerRate)}`,
      amount: result.bpjs.jpEmployer,
    },
  ];

  const payDateLabel = formatLongDateId(period.payDate);
  const info: SlipInfoItem[] = [
    { label: "Nama", value: result.name },
    { label: "ID karyawan", value: result.employeeNo },
    { label: "Jabatan", value: employee.position },
    { label: "Departemen", value: employee.department },
    { label: "Status PTKP", value: result.ptkp },
    { label: "Tanggal masuk", value: formatLongDateId(employee.joinDate) },
    {
      label: "Hari kerja dibayar",
      value: `${result.paidDays} dari ${result.workingDays} hari`,
    },
    { label: "Tanggal pembayaran", value: payDateLabel },
  ];

  return {
    caseId: period.caseId,
    empId: result.empId,
    employeeNo: result.employeeNo,
    employeeName: result.name,
    periodLabel: period.periodLabel,
    companyName: COMPANY_INFO.name,
    companyLocation: COMPANY_INFO.location,
    confidentialLabel: `Periode ${period.periodLabel} · Rahasia`,
    info,
    earnings,
    totalEarnings,
    deductions,
    totalDeductions: result.totalDeductions,
    takeHomePay: result.takeHomePay,
    takeHomePayWords: terbilang(result.takeHomePay),
    employerContributions,
    taxGrossIncome: result.grossIncome,
    footerNote:
      "Diterbitkan oleh sistem Ioda Payroll dan sah tanpa tanda tangan. Data Contoh untuk latihan.",
  };
}

/**
 * Menyusun data pratinjau slip gaji untuk seluruh karyawan pada satu periode
 * langsung dari hasil resmi `computePayrollPeriodResult(caseId)`.
 */
export function buildSlipViewData(caseId: string): PeriodSlipViewData {
  const period = getPayrollPeriod(caseId);
  if (!period) {
    throw new RangeError(`Periode payroll tidak ditemukan: "${caseId}".`);
  }

  const summary = computePayrollPeriodResult(caseId);
  if (!summary) {
    throw new RangeError(`Hasil perhitungan payroll tidak tersedia: "${caseId}".`);
  }
  const employees = getPayrollEmployees(caseId);
  const params = getPayrollParams();
  const employeeById = new Map(employees.map((e) => [e.empId, e]));

  const slips = summary.employees.map((result) => {
    const employee = employeeById.get(result.empId);
    if (!employee) {
      throw new RangeError(
        `Data karyawan "${result.empId}" tidak ditemukan pada periode "${caseId}".`
      );
    }
    return buildEmployeeSlipViewData(period, employee, result, params);
  });

  return {
    caseId: period.caseId,
    periodLabel: period.periodLabel,
    payDate: period.payDate,
    payDateLabel: formatLongDateId(period.payDate),
    slips,
  };
}

/* ---- File Transfer Bank CSV ---- */

export const TRANSFER_CSV_HEADERS = [
  "No",
  "Nama",
  "ID karyawan",
  "Bank",
  "No rekening",
  "Nominal",
  "Keterangan",
] as const;

export const TRANSFER_CSV_DELIMITER = ";";
export const TRANSFER_CSV_EOL = "\r\n";

export interface TransferBankAccountInfo {
  bank: string;
  accountNumber: string;
}

export type TransferBankAccountResolver = (
  employee: EmployeePayrollResult
) => TransferBankAccountInfo | null | undefined;

export interface TransferCsvRow {
  no: number;
  name: string;
  employeeNo: string;
  bank: string;
  accountNumber: string;
  nominal: number;
  note: string;
}

export interface TransferCsvData {
  caseId: string;
  filename: string;
  headers: ReadonlyArray<string>;
  rows: TransferCsvRow[];
  totalNominal: number;
  expectedTotalTakeHomePay: number;
}

export interface BuildTransferCsvOptions {
  /**
   * Resolver rekening resmi bila sudah disediakan PIC.
   * Jika tidak diisi, kolom Bank & No rekening dikosongkan (`""`) tanpa data fiktif.
   */
  bankAccountResolver?: TransferBankAccountResolver;
}

const CSV_FORMULA_PREFIX_RE = /^(?:[ \t\r\n]*[=+\-@]|[\t\r\n])/;

/**
 * Menetralkan string yang berpotensi ditafsirkan sebagai formula oleh Excel/spreadsheet.
 * Hanya diterapkan pada nilai teks (`string`); idempoten jika string sudah diawali
 * apostrof netralisasi untuk pola formula yang sama.
 */
function neutralizeCsvFormula(text: string): string {
  if (text.startsWith("'") && CSV_FORMULA_PREFIX_RE.test(text.slice(1))) {
    return text;
  }
  if (CSV_FORMULA_PREFIX_RE.test(text)) {
    return `'${text}`;
  }
  return text;
}

/**
 * Meng-escape satu sel CSV untuk separator `;`:
 * - Nilai `number` dibiarkan murni numerik (termasuk nominal negatif) agar tidak rusak.
 * - Nilai `string` dinetralkan terlebih dahulu terhadap formula injection (`=`, `+`, `-`,
 *   `@`, tab, CR, LF termasuk setelah whitespace awal) dengan awalan apostrof `'`.
 * - Dibungkus tanda kutip ganda (dengan menggandakan `"`) apabila mengandung
 *   `;`, `,`, `"`, `\r`, atau `\n`.
 */
export function escapeCsvCell(value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new RangeError(`Nilai numerik CSV harus hingga: ${String(value)}`);
    }
    return String(value === 0 ? 0 : value);
  }
  const safeText = neutralizeCsvFormula(String(value));
  if (/[;,"\r\n]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return safeText;
}

/**
 * Menyusun data baris transfer bank dari `PeriodPayrollSummary`.
 * Menolak periode `"demo"` agar tidak pernah menghasilkan file transfer fiktif.
 */
export function buildTransferCsvDataFromSummary(
  period: PayrollPeriod,
  summary: PeriodPayrollSummary,
  options?: BuildTransferCsvOptions
): TransferCsvData {
  if (period.kind === "demo" || period.caseId === "demo") {
    throw new DemoTransferNotAllowedError();
  }

  const rows: TransferCsvRow[] = summary.employees.map((employee, idx) => {
    const account = options?.bankAccountResolver?.(employee);
    return {
      no: idx + 1,
      name: employee.name,
      employeeNo: employee.employeeNo,
      bank: account?.bank ?? "",
      accountNumber: account?.accountNumber ?? "",
      nominal: employee.takeHomePay,
      note: `Gaji ${period.periodLabel}`,
    };
  });

  const totalNominal = rows.reduce((sum, row) => sum + row.nominal, 0);

  return {
    caseId: period.caseId,
    filename: `Transfer gaji ${period.periodLabel}.csv`,
    headers: TRANSFER_CSV_HEADERS,
    rows,
    totalNominal,
    expectedTotalTakeHomePay: summary.totalTakeHomePay,
  };
}

/**
 * Menyusun data transfer bank CSV langsung dari `computePayrollPeriodResult(caseId)`.
 */
export function buildTransferCsvData(
  caseId: string,
  options?: BuildTransferCsvOptions
): TransferCsvData {
  const period = getPayrollPeriod(caseId);
  if (!period) {
    throw new RangeError(`Periode payroll tidak ditemukan: "${caseId}".`);
  }
  if (period.kind === "demo" || period.caseId === "demo") {
    throw new DemoTransferNotAllowedError();
  }

  const summary = computePayrollPeriodResult(caseId);
  if (!summary) {
    throw new RangeError(`Hasil perhitungan payroll tidak tersedia: "${caseId}".`);
  }
  return buildTransferCsvDataFromSummary(period, summary, options);
}

/**
 * Mengubah daftar baris transfer menjadi string CSV ber-separator `;` dan CRLF.
 */
export function serializeTransferCsvRows(
  rows: ReadonlyArray<TransferCsvRow>
): string {
  const headerLine = TRANSFER_CSV_HEADERS.map((h) => escapeCsvCell(h)).join(
    TRANSFER_CSV_DELIMITER
  );
  const dataLines = rows.map((row) =>
    [
      row.no,
      row.name,
      row.employeeNo,
      row.bank,
      row.accountNumber,
      row.nominal,
      row.note,
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(TRANSFER_CSV_DELIMITER)
  );
  return [headerLine, ...dataLines].join(TRANSFER_CSV_EOL);
}

/**
 * Membentuk string CSV transfer bank untuk satu periode latihan.
 */
export function buildTransferCsvString(
  caseId: string,
  options?: BuildTransferCsvOptions
): string {
  const data = buildTransferCsvData(caseId, options);
  return serializeTransferCsvRows(data.rows);
}

/**
 * Membentuk `Blob` CSV transfer bank (`text/csv;charset=utf-8`).
 */
export function buildTransferCsvBlob(
  caseId: string,
  options?: BuildTransferCsvOptions
): Blob {
  const csv = buildTransferCsvString(caseId, options);
  return new Blob([csv], { type: "text/csv;charset=utf-8" });
}
