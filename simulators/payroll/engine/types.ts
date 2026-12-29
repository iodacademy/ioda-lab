/**
 * Tipe khusus mesin perhitungan Payroll (Stage 2.2).
 * Menggunakan ulang tipe dari Data Master Stage 2.1 dan types.ts Tahap 1
 * tanpa menduplikasi atau mengubah tipe Tahap 1.
 */

import type {
  OvertimeDayType,
  OvertimeDayTypeLabel,
  PayrollOvertimeInput,
} from "../data/overtime";
import type { PayrollEmployeeInput } from "../data/employees";
import type {
  Pasal17Bracket,
  PayrollParams,
  PtkpRow,
  PtkpStatus,
  TerBracket,
  TerCategory,
} from "../data/params";
import type { PayrollYtdIncomeInput } from "../data/ytd-income";
import type { PayrollPeriod, PayrollTaxMethod } from "../types";

export type {
  OvertimeDayType,
  OvertimeDayTypeLabel,
  Pasal17Bracket,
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
};

export interface ParsedIsoDate {
  year: number;
  month: number;
  day: number;
  utcMs: number;
}

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  severity: ValidationSeverity;
  code: string;
  message: string;
  caseId?: string;
  empId?: string;
  field?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface PayrollDatasetInput {
  periods: ReadonlyArray<PayrollPeriod>;
  employees: ReadonlyArray<PayrollEmployeeInput>;
  overtimeLogs: ReadonlyArray<PayrollOvertimeInput>;
  ytdInputs: ReadonlyArray<PayrollYtdIncomeInput>;
  params: PayrollParams;
}

export interface BpjsBreakdown {
  bpjsBase: number;
  bpjsKesBase: number;
  jpBase: number;
  bpjsKesEmployee: number;
  jhtEmployee: number;
  jpEmployee: number;
  bpjsKesEmployer: number;
  jkkEmployer: number;
  jkmEmployer: number;
  jhtEmployer: number;
  jpEmployer: number;
  employerPremium: number;
}

export interface YtdComputedRow {
  caseId: string;
  empId: string;
  month: number;
  monthLabel: string;
  monthlyWage: number;
  overtimeEquivalentHours: number;
  overtimePay: number;
  thrAmount: number;
  employerPremium: number;
  grossIncome: number;
  terCategory: TerCategory;
  terRate: number;
  pph21: number;
  employeePensionContribution: number;
}
