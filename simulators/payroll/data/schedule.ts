/**
 * Data Contoh jadwal 9 tanggal siklus Payroll Run untuk 7 periode.
 * SUMBER: Prototype Sejawat HR Payroll v6 (cases.js, properti `dates`).
 * Catatan: Workbook Excel v6.1 hanya memuat tanggal 5 langkah hitung (tab Tiket)
 * dan tanggal bayar (tab Kasus); tanggal Persiapan, Cut-off input, dan Approval
 * diambil langsung dari Prototype v6 sebagai Data Contoh.
 */

import type { PayrollPeriodSchedule } from "../types";

export const PAYROLL_SCHEDULES: ReadonlyArray<PayrollPeriodSchedule> = [
  {
    caseId: "demo",
    monthYearLabel: "November 2026",
    prepDay: "16",
    cutoffDay: "17",
    calcDays: ["18", "18", "19", "19", "20"],
    approvalDay: "23",
    publishDay: "25",
    dates: ["16", "17", "18", "18", "19", "19", "20", "23", "25"],
  },
  {
    caseId: "nov-2026-imn",
    monthYearLabel: "November 2026",
    prepDay: "16",
    cutoffDay: "17",
    calcDays: ["18", "18", "19", "19", "20"],
    approvalDay: "23",
    publishDay: "25",
    dates: ["16", "17", "18", "18", "19", "19", "20", "23", "25"],
  },
  {
    caseId: "des-2026-imn",
    monthYearLabel: "Desember 2026",
    prepDay: "14",
    cutoffDay: "15",
    calcDays: ["15", "16", "16", "17", "18"],
    approvalDay: "21",
    publishDay: "23",
    dates: ["14", "15", "15", "16", "16", "17", "18", "21", "23"],
  },
  {
    caseId: "jan-2027-imn",
    monthYearLabel: "Januari 2027",
    prepDay: "14",
    cutoffDay: "15",
    calcDays: ["18", "18", "19", "19", "20"],
    approvalDay: "21",
    publishDay: "25",
    dates: ["14", "15", "18", "18", "19", "19", "20", "21", "25"],
  },
  {
    caseId: "feb-2027-imn",
    monthYearLabel: "Februari 2027",
    prepDay: "16",
    cutoffDay: "17",
    calcDays: ["18", "18", "19", "19", "22"],
    approvalDay: "23",
    publishDay: "25",
    dates: ["16", "17", "18", "18", "19", "19", "22", "23", "25"],
  },
  {
    caseId: "mar-2027-imn",
    monthYearLabel: "Maret 2027",
    prepDay: "15",
    cutoffDay: "16",
    calcDays: ["17", "17", "18", "18", "19"],
    approvalDay: "22",
    publishDay: "25",
    dates: ["15", "16", "17", "17", "18", "18", "19", "22", "25"],
  },
  {
    caseId: "des-2027-imn",
    monthYearLabel: "Desember 2027",
    prepDay: "15",
    cutoffDay: "16",
    calcDays: ["17", "17", "20", "20", "21"],
    approvalDay: "22",
    publishDay: "24",
    dates: ["15", "16", "17", "17", "20", "20", "21", "22", "24"],
  },
];

export function getScheduleByCase(
  caseId: string
): PayrollPeriodSchedule | undefined {
  return PAYROLL_SCHEDULES.find((schedule) => schedule.caseId === caseId);
}
