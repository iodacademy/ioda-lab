/**
 * Orkestrasi mesin perhitungan Payroll (Stage 2.3).
 * Menggabungkan validasi Stage 2.2 dengan seluruh modul hitung murni (upah, lembur,
 * THR, BPJS, PPh 21 TER, dan PPh 21 masa pajak terakhir Pasal 17).
 *
 * Ketentuan:
 * - Dataset yang tidak lolos validasi (errors > 0) TIDAK dihitung diam-diam;
 *   engine melempar PayrollValidationError dengan rincian ValidationResult.
 * - Identitas karyawan selalu memakai empId (dan pasangan caseId + empId),
 *   bukan employeeNo atau nama.
 */

import { calculateBpjs } from "./bpjs";
import {
  calculateEquivalentHours,
  calculateHourlyRateRaw,
  calculateHourlyRateRounded,
  calculateOvertimePay,
  calculateTotalEquivalentHours,
} from "./overtime";
import {
  buildYtdIncomeRows,
  calculateFinalPeriodTax,
  calculateTerTax,
  getTerCategory,
  lookupTerRate,
} from "./tax";
import type {
  BpjsBreakdown,
  Pasal17Bracket,
  PayrollDatasetInput,
  PayrollEmployeeInput,
  PayrollOvertimeInput,
  PayrollParams,
  PayrollPeriod,
  PayrollTaxMethod,
  PayrollYtdIncomeInput,
  PtkpRow,
  PtkpStatus,
  TerBracket,
  TerCategory,
  ValidationResult,
  YtdComputedRow,
} from "./types";
import { validatePayrollDataset } from "./validation";
import {
  calculateMonthlyWage,
  calculatePaidDays,
  calculatePeriodWage,
  calculateThr,
  calculateThrTenureMonths,
} from "./wage";

export interface PayrollReferenceTables {
  terTable: Record<TerCategory, ReadonlyArray<TerBracket>>;
  ptkpTable: ReadonlyArray<PtkpRow>;
  pasal17Brackets: ReadonlyArray<Pasal17Bracket>;
}

export interface OvertimeLogBreakdown {
  workDate: string;
  dayType: PayrollOvertimeInput["dayType"];
  dayTypeLabel: PayrollOvertimeInput["dayTypeLabel"];
  hours: number;
  equivalentHours: number;
  description: string | null;
}

export interface EmployeePayrollResult {
  caseId: string;
  empId: string;
  employeeNo: string;
  name: string;
  ptkp: PtkpStatus;
  terCategory: TerCategory;
  baseSalary: number;
  fixedAllowance: number;
  monthlyWage: number;
  workingDays: number;
  paidDays: number;
  periodWage: number;
  hourlyRateRaw: number;
  hourlyRateRounded: number;
  overtimeLogs: OvertimeLogBreakdown[];
  totalEquivalentHours: number;
  overtimePay: number;
  thrTenureMonths: number | null;
  thrAmount: number;
  bonus: number;
  bpjs: BpjsBreakdown;
  grossIncome: number;
  taxMethod: PayrollTaxMethod;
  terRate: number | null;
  pph21Ter: number | null;
  ytdRows: YtdComputedRow[];
  ytdGrossTotal: number | null;
  annualGross: number | null;
  positionAllowance: number | null;
  ytdPensionTotal: number | null;
  annualPension: number | null;
  annualNetIncome: number | null;
  ptkpAnnual: number | null;
  pkp: number | null;
  annualPph21: number | null;
  ytdPph21Total: number | null;
  pph21December: number | null;
  pph21Current: number;
  totalDeductions: number;
  takeHomePay: number;
}

export interface PeriodPayrollSummary {
  caseId: string;
  orderNo: number;
  taxMethod: PayrollTaxMethod;
  employeeCount: number;
  totalPeriodWage: number;
  totalOvertimePay: number;
  totalThr: number;
  totalBonus: number;
  totalGrossIncome: number;
  totalEmployeeBpjs: number;
  totalEmployerBpjs: number;
  totalPph21: number;
  totalDeductions: number;
  totalTakeHomePay: number;
  employees: EmployeePayrollResult[];
}

export class PayrollValidationError extends Error {
  readonly validation: ValidationResult;

  constructor(validation: ValidationResult) {
    const first = validation.errors[0];
    const summary = first
      ? `${first.code}: ${first.message}`
      : "Dataset payroll tidak valid.";
    super(
      `Perhitungan payroll dibatalkan karena ${validation.errors.length} error validasi. ${summary}`
    );
    this.name = "PayrollValidationError";
    this.validation = validation;
  }
}

function computeEmployeeInternal(
  period: PayrollPeriod,
  employee: PayrollEmployeeInput,
  employeeOvertimeLogs: ReadonlyArray<PayrollOvertimeInput>,
  employeeYtdInputs: ReadonlyArray<PayrollYtdIncomeInput>,
  params: PayrollParams,
  tables: PayrollReferenceTables
): EmployeePayrollResult {
  const terCategory = getTerCategory(employee.ptkp, tables.ptkpTable);
  const monthlyWage = calculateMonthlyWage(employee);
  const paidDays = calculatePaidDays(employee, period);
  const periodWage = calculatePeriodWage(
    monthlyWage,
    paidDays,
    period.workingDays
  );

  const hourlyRateRaw = calculateHourlyRateRaw(monthlyWage, params.hourlyDivisor);
  const hourlyRateRounded = calculateHourlyRateRounded(hourlyRateRaw);
  const overtimeLogs: OvertimeLogBreakdown[] = employeeOvertimeLogs.map(
    (log) => ({
      workDate: log.workDate,
      dayType: log.dayType,
      dayTypeLabel: log.dayTypeLabel,
      hours: log.hours,
      equivalentHours: calculateEquivalentHours(log.hours, log.dayType, params),
      description: log.description,
    })
  );
  const totalEquivalentHours = calculateTotalEquivalentHours(
    employeeOvertimeLogs,
    params
  );
  const overtimePay = calculateOvertimePay(hourlyRateRaw, totalEquivalentHours);

  const thrTenureMonths = calculateThrTenureMonths(
    employee.joinDate,
    period.thrHolidayDate
  );
  const thrAmount = calculateThr(monthlyWage, thrTenureMonths);
  const bpjs = calculateBpjs(monthlyWage, params);

  const grossIncome =
    periodWage + overtimePay + thrAmount + employee.bonus + bpjs.employerPremium;

  let terRate: number | null = null;
  let pph21Ter: number | null = null;
  let ytdRows: YtdComputedRow[] = [];
  let ytdGrossTotal: number | null = null;
  let annualGross: number | null = null;
  let positionAllowance: number | null = null;
  let ytdPensionTotal: number | null = null;
  let annualPension: number | null = null;
  let annualNetIncome: number | null = null;
  let ptkpAnnual: number | null = null;
  let pkp: number | null = null;
  let annualPph21: number | null = null;
  let ytdPph21Total: number | null = null;
  let pph21December: number | null = null;
  let pph21Current = 0;

  if (period.taxMethod === "TER") {
    terRate = lookupTerRate(terCategory, grossIncome, tables.terTable);
    pph21Ter = calculateTerTax(grossIncome, terRate);
    pph21Current = pph21Ter;
  } else {
    ytdRows = buildYtdIncomeRows(
      employeeYtdInputs,
      period,
      monthlyWage,
      hourlyRateRaw,
      bpjs,
      terCategory,
      tables.terTable
    );
    const finalTax = calculateFinalPeriodTax(
      ytdRows,
      grossIncome,
      bpjs,
      employee.ptkp,
      tables.ptkpTable,
      tables.pasal17Brackets,
      params
    );
    ytdGrossTotal = finalTax.ytdGrossTotal;
    annualGross = finalTax.annualGross;
    positionAllowance = finalTax.positionAllowance;
    ytdPensionTotal = finalTax.ytdPensionTotal;
    annualPension = finalTax.annualPension;
    annualNetIncome = finalTax.annualNetIncome;
    ptkpAnnual = finalTax.ptkpAnnual;
    pkp = finalTax.pkp;
    annualPph21 = finalTax.annualPph21;
    ytdPph21Total = finalTax.ytdPph21Total;
    pph21December = finalTax.pph21December;
    pph21Current = finalTax.pph21December;
  }

  const totalDeductions =
    bpjs.bpjsKesEmployee + bpjs.jhtEmployee + bpjs.jpEmployee + pph21Current;
  const takeHomePay =
    periodWage + overtimePay + thrAmount + employee.bonus - totalDeductions;

  return {
    caseId: period.caseId,
    empId: employee.empId,
    employeeNo: employee.employeeNo,
    name: employee.name,
    ptkp: employee.ptkp,
    terCategory,
    baseSalary: employee.baseSalary,
    fixedAllowance: employee.fixedAllowance,
    monthlyWage,
    workingDays: period.workingDays,
    paidDays,
    periodWage,
    hourlyRateRaw,
    hourlyRateRounded,
    overtimeLogs,
    totalEquivalentHours,
    overtimePay,
    thrTenureMonths,
    thrAmount,
    bonus: employee.bonus,
    bpjs,
    grossIncome,
    taxMethod: period.taxMethod,
    terRate,
    pph21Ter,
    ytdRows,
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
    pph21Current,
    totalDeductions,
    takeHomePay,
  };
}

/**
 * Menghitung payroll untuk satu karyawan setelah memvalidasi slice dataset terkait.
 * Melempar PayrollValidationError bila ditemukan error validasi.
 */
export function calculateEmployeePayroll(
  period: PayrollPeriod,
  employee: PayrollEmployeeInput,
  overtimeLogs: ReadonlyArray<PayrollOvertimeInput>,
  ytdInputs: ReadonlyArray<PayrollYtdIncomeInput>,
  params: PayrollParams,
  tables: PayrollReferenceTables
): EmployeePayrollResult {
  const validation = validatePayrollDataset({
    periods: [period],
    employees: [employee],
    overtimeLogs,
    ytdInputs,
    params,
  });

  if (!validation.valid) {
    throw new PayrollValidationError(validation);
  }

  return computeEmployeeInternal(
    period,
    employee,
    overtimeLogs,
    ytdInputs,
    params,
    tables
  );
}

/**
 * Menghitung payroll seluruh karyawan pada satu periode setelah validasi penuh.
 * Melempar PayrollValidationError bila ditemukan error validasi.
 */
export function calculatePeriodPayroll(
  period: PayrollPeriod,
  employees: ReadonlyArray<PayrollEmployeeInput>,
  overtimeLogs: ReadonlyArray<PayrollOvertimeInput>,
  ytdInputs: ReadonlyArray<PayrollYtdIncomeInput>,
  params: PayrollParams,
  tables: PayrollReferenceTables
): PeriodPayrollSummary {
  const periodEmployees = employees.filter((e) => e.caseId === period.caseId);
  const periodOvertime = overtimeLogs.filter((o) => o.caseId === period.caseId);
  const periodYtd = ytdInputs.filter((y) => y.caseId === period.caseId);

  const validation = validatePayrollDataset({
    periods: [period],
    employees: periodEmployees,
    overtimeLogs: periodOvertime,
    ytdInputs: periodYtd,
    params,
  });

  if (!validation.valid) {
    throw new PayrollValidationError(validation);
  }

  const results = periodEmployees.map((emp) => {
    const empLogs = periodOvertime.filter((o) => o.empId === emp.empId);
    const empYtd = periodYtd.filter((y) => y.empId === emp.empId);
    return computeEmployeeInternal(
      period,
      emp,
      empLogs,
      empYtd,
      params,
      tables
    );
  });

  let totalPeriodWage = 0;
  let totalOvertimePay = 0;
  let totalThr = 0;
  let totalBonus = 0;
  let totalGrossIncome = 0;
  let totalEmployeeBpjs = 0;
  let totalEmployerBpjs = 0;
  let totalPph21 = 0;
  let totalDeductions = 0;
  let totalTakeHomePay = 0;

  for (const r of results) {
    totalPeriodWage += r.periodWage;
    totalOvertimePay += r.overtimePay;
    totalThr += r.thrAmount;
    totalBonus += r.bonus;
    totalGrossIncome += r.grossIncome;
    totalEmployeeBpjs +=
      r.bpjs.bpjsKesEmployee + r.bpjs.jhtEmployee + r.bpjs.jpEmployee;
    totalEmployerBpjs +=
      r.bpjs.bpjsKesEmployer +
      r.bpjs.jkkEmployer +
      r.bpjs.jkmEmployer +
      r.bpjs.jhtEmployer +
      r.bpjs.jpEmployer;
    totalPph21 += r.pph21Current;
    totalDeductions += r.totalDeductions;
    totalTakeHomePay += r.takeHomePay;
  }

  return {
    caseId: period.caseId,
    orderNo: period.orderNo,
    taxMethod: period.taxMethod,
    employeeCount: results.length,
    totalPeriodWage,
    totalOvertimePay,
    totalThr,
    totalBonus,
    totalGrossIncome,
    totalEmployeeBpjs,
    totalEmployerBpjs,
    totalPph21,
    totalDeductions,
    totalTakeHomePay,
    employees: results,
  };
}

/**
 * Menghitung seluruh periode pada dataset setelah validasi global Stage 2.2.
 * Hasil diurutkan berdasarkan orderNo (0–6).
 */
export function calculateDatasetPayroll(
  dataset: PayrollDatasetInput,
  tables: PayrollReferenceTables
): { validation: ValidationResult; periods: PeriodPayrollSummary[] } {
  const validation = validatePayrollDataset(dataset);
  if (!validation.valid) {
    throw new PayrollValidationError(validation);
  }

  const orderedPeriods = [...dataset.periods].sort(
    (a, b) => a.orderNo - b.orderNo
  );

  const periods = orderedPeriods.map((period) => {
    const periodEmployees = dataset.employees.filter(
      (e) => e.caseId === period.caseId
    );
    const periodOvertime = dataset.overtimeLogs.filter(
      (o) => o.caseId === period.caseId
    );
    const periodYtd = dataset.ytdInputs.filter(
      (y) => y.caseId === period.caseId
    );

    const results = periodEmployees.map((emp) => {
      const empLogs = periodOvertime.filter((o) => o.empId === emp.empId);
      const empYtd = periodYtd.filter((y) => y.empId === emp.empId);
      return computeEmployeeInternal(
        period,
        emp,
        empLogs,
        empYtd,
        dataset.params,
        tables
      );
    });

    let totalPeriodWage = 0;
    let totalOvertimePay = 0;
    let totalThr = 0;
    let totalBonus = 0;
    let totalGrossIncome = 0;
    let totalEmployeeBpjs = 0;
    let totalEmployerBpjs = 0;
    let totalPph21 = 0;
    let totalDeductions = 0;
    let totalTakeHomePay = 0;

    for (const r of results) {
      totalPeriodWage += r.periodWage;
      totalOvertimePay += r.overtimePay;
      totalThr += r.thrAmount;
      totalBonus += r.bonus;
      totalGrossIncome += r.grossIncome;
      totalEmployeeBpjs +=
        r.bpjs.bpjsKesEmployee + r.bpjs.jhtEmployee + r.bpjs.jpEmployee;
      totalEmployerBpjs +=
        r.bpjs.bpjsKesEmployer +
        r.bpjs.jkkEmployer +
        r.bpjs.jkmEmployer +
        r.bpjs.jhtEmployer +
        r.bpjs.jpEmployer;
      totalPph21 += r.pph21Current;
      totalDeductions += r.totalDeductions;
      totalTakeHomePay += r.takeHomePay;
    }

    return {
      caseId: period.caseId,
      orderNo: period.orderNo,
      taxMethod: period.taxMethod,
      employeeCount: results.length,
      totalPeriodWage,
      totalOvertimePay,
      totalThr,
      totalBonus,
      totalGrossIncome,
      totalEmployeeBpjs,
      totalEmployerBpjs,
      totalPph21,
      totalDeductions,
      totalTakeHomePay,
      employees: results,
    };
  });

  return { validation, periods };
}
