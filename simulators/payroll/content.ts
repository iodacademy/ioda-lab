/**
 * Lapisan akses konten Simulator Payroll (Stage 3.2).
 *
 * Memisahkan komponen UI dari sumber data langsung (saat ini file TypeScript lokal
 * hasil ekstraksi Stage 3.1). Ketika konten dikelola melalui Admin dan Supabase
 * pada tahap mendatang, cukup file ini yang disesuaikan tanpa mengubah komponen UI.
 *
 * Tidak membuat koneksi Supabase maupun database pada tahap ini.
 */

import { getAttachmentByKey } from "./data/attachments";
import { PAYROLL_PERIODS } from "./data/cases";
import { PAYROLL_EMPLOYEES, type PayrollEmployeeInput } from "./data/employees";
import {
  PAYROLL_OVERTIME_LOGS,
  type PayrollOvertimeInput,
} from "./data/overtime";
import {
  PASAL_17_BRACKETS,
  PAYROLL_PARAMS,
  PTKP_TABLE,
  TER_TABLE,
} from "./data/params";
import { getApprovalQuizzesByCase, getSopQuizzesByCase } from "./data/quizzes";
import { getScheduleByCase } from "./data/schedule";
import { getSopCardsByCase } from "./data/sop-cards";
import { getTicketsByCase } from "./data/tickets";
import {
  PAYROLL_YTD_INCOME_INPUTS,
  type PayrollYtdIncomeInput,
} from "./data/ytd-income";
import {
  calculatePeriodPayroll,
  type Pasal17Bracket,
  type PayrollParams,
  type PeriodPayrollSummary,
  type PtkpRow,
  type TerBracket,
  type TerCategory,
} from "./engine";
import type {
  PayrollPeriod,
  PayrollPeriodSchedule,
  PayrollQuizItem,
  PayrollSopCard,
  PayrollTicket,
  PayrollTicketAttachment,
  PayrollWorkspaceStep,
} from "./types";
import {
  buildDocumentNumber,
  buildWorkspaceSteps,
} from "./workspace";

export interface PayrollWorkspaceContent {
  period: PayrollPeriod;
  documentNumber: string;
  schedule: PayrollPeriodSchedule;
  tickets: PayrollTicket[];
  steps: PayrollWorkspaceStep[];
  sopCards: PayrollSopCard[];
  sopQuizzes: PayrollQuizItem[];
  approvalQuizzes: PayrollQuizItem[];
}

export function listPayrollPeriods(): ReadonlyArray<PayrollPeriod> {
  return PAYROLL_PERIODS;
}

export function getPayrollPeriod(caseId: string): PayrollPeriod | undefined {
  return PAYROLL_PERIODS.find((period) => period.caseId === caseId);
}

export function getPayrollTickets(caseId: string): PayrollTicket[] {
  return getTicketsByCase(caseId);
}

export function getPayrollSopQuizzes(caseId: string): PayrollQuizItem[] {
  return getSopQuizzesByCase(caseId);
}

export function getPayrollApprovalQuizzes(caseId: string): PayrollQuizItem[] {
  return getApprovalQuizzesByCase(caseId);
}

export function getPayrollSopCards(caseId: string): PayrollSopCard[] {
  return getSopCardsByCase(caseId);
}

export function getPayrollSchedule(
  caseId: string
): PayrollPeriodSchedule | undefined {
  return getScheduleByCase(caseId);
}

export function getPayrollEmployees(caseId: string): PayrollEmployeeInput[] {
  return PAYROLL_EMPLOYEES.filter((employee) => employee.caseId === caseId);
}

export function getPayrollOvertimeLogs(caseId: string): PayrollOvertimeInput[] {
  return PAYROLL_OVERTIME_LOGS.filter((log) => log.caseId === caseId);
}

export function getPayrollYtdInputs(caseId: string): PayrollYtdIncomeInput[] {
  return PAYROLL_YTD_INCOME_INPUTS.filter((row) => row.caseId === caseId);
}

export function getPayrollParams(): PayrollParams {
  return PAYROLL_PARAMS;
}

export function getPayrollTerTable(): Record<
  TerCategory,
  ReadonlyArray<TerBracket>
> {
  return TER_TABLE;
}

export function getPayrollPtkpTable(): ReadonlyArray<PtkpRow> {
  return PTKP_TABLE;
}

export function getPayrollPasal17Brackets(): ReadonlyArray<Pasal17Bracket> {
  return PASAL_17_BRACKETS;
}

export function getPayrollAttachment(
  caseId: string,
  ticketCode: string
): PayrollTicketAttachment | undefined {
  return getAttachmentByKey(caseId, ticketCode);
}

/**
 * Menghitung hasil payroll satu periode secara dinamis dari mesin Stage 2.3.
 * Tidak memakai kunci jawaban hardcoded.
 */
export function computePayrollPeriodResult(
  caseId: string
): PeriodPayrollSummary | null {
  const period = getPayrollPeriod(caseId);
  if (!period) return null;

  return calculatePeriodPayroll(
    period,
    getPayrollEmployees(caseId),
    getPayrollOvertimeLogs(caseId),
    getPayrollYtdInputs(caseId),
    PAYROLL_PARAMS,
    {
      terTable: TER_TABLE,
      ptkpTable: PTKP_TABLE,
      pasal17Brackets: PASAL_17_BRACKETS,
    }
  );
}

/**
 * Mengambil paket konten lengkap satu periode untuk workspace 8 langkah.
 * Mengembalikan null bila `caseId` tidak ditemukan atau jadwal belum tersedia.
 */
export function getPayrollWorkspaceContent(
  caseId: string
): PayrollWorkspaceContent | null {
  const period = getPayrollPeriod(caseId);
  if (!period) return null;

  const schedule = getPayrollSchedule(caseId);
  const tickets = getPayrollTickets(caseId);
  if (!schedule || tickets.length !== 5) return null;

  return {
    period,
    documentNumber: buildDocumentNumber(period),
    schedule,
    tickets,
    steps: buildWorkspaceSteps(period, tickets, schedule),
    sopCards: getPayrollSopCards(caseId),
    sopQuizzes: getPayrollSopQuizzes(caseId),
    approvalQuizzes: getPayrollApprovalQuizzes(caseId),
  };
}
