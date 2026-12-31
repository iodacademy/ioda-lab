/**
 * Validasi integritas data input mesin Payroll berdasarkan struktur Stage 2.1.
 * Memisahkan error (data tidak valid / melanggar integritas relasi & tipe)
 * dari warning (anomali yang perlu ditinjau tanpa menciptakan aturan bisnis baru).
 */

import {
  countWeekdaysInclusive,
  maxIsoDate,
  minIsoDate,
  parseIsoDate,
} from "./dates";
import type {
  PayrollDatasetInput,
  PayrollEmployeeInput,
  PayrollOvertimeInput,
  PayrollParams,
  PayrollPeriod,
  PayrollYtdIncomeInput,
  ValidationIssue,
  ValidationResult,
} from "./types";

const VALID_DAY_TYPES = new Set(["workday", "restday", "holiday"]);
const VALID_PTKP_STATUSES = new Set([
  "TK/0",
  "TK/1",
  "TK/2",
  "TK/3",
  "K/0",
  "K/1",
  "K/2",
  "K/3",
]);

function toValidationResult(issues: ValidationIssue[]): ValidationResult {
  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");
  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function isNonNegativeFinite(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function isRate(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

/**
 * Validasi parameter perhitungan (sheet "Parameter").
 */
export function validateParams(params: PayrollParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const positiveFields: Array<keyof PayrollParams> = [
    "minimumWage",
    "bpjsKesWageCap",
    "jpWageCap",
    "hourlyDivisor",
    "positionAllowanceAnnualCap",
  ];

  for (const field of positiveFields) {
    if (!isPositiveFinite(params[field])) {
      issues.push({
        severity: "error",
        code: "PARAM_NOT_POSITIVE",
        field,
        message: `Parameter ${field} harus bilangan positif.`,
      });
    }
  }

  const rateFields: Array<keyof PayrollParams> = [
    "bpjsKesEmployerRate",
    "bpjsKesEmployeeRate",
    "jhtEmployerRate",
    "jhtEmployeeRate",
    "jpEmployerRate",
    "jpEmployeeRate",
    "jkkEmployerRate",
    "jkmEmployerRate",
    "positionAllowanceRate",
  ];

  for (const field of rateFields) {
    if (!isRate(params[field])) {
      issues.push({
        severity: "error",
        code: "PARAM_RATE_INVALID",
        field,
        message: `Tarif ${field} harus berada di antara 0 dan 1.`,
      });
    }
  }

  const nonNegativeFields: Array<keyof PayrollParams> = [
    "overtimeWorkdayFirstHour",
    "overtimeWorkdayNextHours",
    "overtimeRestdayHours1To8",
    "overtimeRestdayHour9",
    "overtimeRestdayHours10To12",
    "ptkpBase",
    "ptkpMarriedAddition",
    "ptkpDependentAddition",
    "rupiahTolerance",
  ];

  for (const field of nonNegativeFields) {
    if (!isNonNegativeFinite(params[field])) {
      issues.push({
        severity: "error",
        code: "PARAM_NEGATIVE",
        field,
        message: `Parameter ${field} tidak boleh negatif.`,
      });
    }
  }

  return issues;
}

/**
 * Validasi struktur satu periode payroll (sheet "Kasus").
 */
export function validatePeriod(period: PayrollPeriod): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const start = parseIsoDate(period.periodStart);
  const end = parseIsoDate(period.periodEnd);
  const pay = parseIsoDate(period.payDate);

  if (!start) {
    issues.push({
      severity: "error",
      code: "PERIOD_START_INVALID",
      caseId: period.caseId,
      field: "periodStart",
      message: `Tanggal awal periode "${period.periodStart}" tidak valid.`,
    });
  }

  if (!end) {
    issues.push({
      severity: "error",
      code: "PERIOD_END_INVALID",
      caseId: period.caseId,
      field: "periodEnd",
      message: `Tanggal akhir periode "${period.periodEnd}" tidak valid.`,
    });
  }

  if (start && end && start.utcMs > end.utcMs) {
    issues.push({
      severity: "error",
      code: "PERIOD_RANGE_INVALID",
      caseId: period.caseId,
      field: "periodEnd",
      message: "Tanggal akhir periode tidak boleh sebelum tanggal awal periode.",
    });
  }

  if (!pay) {
    issues.push({
      severity: "error",
      code: "PERIOD_PAYDATE_INVALID",
      caseId: period.caseId,
      field: "payDate",
      message: `Tanggal pembayaran "${period.payDate}" tidak valid.`,
    });
  }

  if (start && end && start.utcMs <= end.utcMs) {
    const computedWorkingDays = countWeekdaysInclusive(
      period.periodStart,
      period.periodEnd
    );
    if (period.workingDays !== computedWorkingDays) {
      issues.push({
        severity: "error",
        code: "PERIOD_WORKING_DAYS_MISMATCH",
        caseId: period.caseId,
        field: "workingDays",
        message: `Hari kerja periode (${period.workingDays}) tidak sama dengan hasil NETWORKDAYS (${computedWorkingDays}).`,
      });
    }
  }

  if (period.thrHolidayDate !== null && !parseIsoDate(period.thrHolidayDate)) {
    issues.push({
      severity: "error",
      code: "PERIOD_THR_DATE_INVALID",
      caseId: period.caseId,
      field: "thrHolidayDate",
      message: `Tanggal Hari Raya "${period.thrHolidayDate}" tidak valid.`,
    });
  }

  if (
    period.thrHistoryMonth !== null &&
    (!Number.isInteger(period.thrHistoryMonth) ||
      period.thrHistoryMonth < 1 ||
      period.thrHistoryMonth > 11)
  ) {
    issues.push({
      severity: "error",
      code: "PERIOD_THR_HISTORY_MONTH_INVALID",
      caseId: period.caseId,
      field: "thrHistoryMonth",
      message: "Bulan THR di riwayat harus bilangan bulat 1 sampai 11.",
    });
  }

  return issues;
}

/**
 * Validasi satu baris input karyawan terhadap periodenya (sheet "Karyawan").
 */
export function validateEmployee(
  employee: PayrollEmployeeInput,
  period: PayrollPeriod | undefined
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!period) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_CASE_NOT_FOUND",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "caseId",
      message: `caseId "${employee.caseId}" tidak ditemukan pada daftar periode.`,
    });
    return issues;
  }

  if (!VALID_PTKP_STATUSES.has(employee.ptkp)) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_PTKP_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "ptkp",
      message: `Status PTKP "${employee.ptkp}" tidak valid.`,
    });
  }

  if (!isNonNegativeFinite(employee.baseSalary)) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_BASE_SALARY_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "baseSalary",
      message: "Gaji pokok harus bilangan hingga dan tidak boleh negatif.",
    });
  }

  if (!isNonNegativeFinite(employee.fixedAllowance)) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_ALLOWANCE_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "fixedAllowance",
      message: "Tunjangan tetap harus bilangan hingga dan tidak boleh negatif.",
    });
  }

  if (!isNonNegativeFinite(employee.bonus)) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_BONUS_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "bonus",
      message: "Bonus harus bilangan hingga dan tidak boleh negatif.",
    });
  }

  if (
    !Number.isInteger(employee.unpaidLeaveDays) ||
    employee.unpaidLeaveDays < 0
  ) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_UNPAID_LEAVE_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "unpaidLeaveDays",
      message: "Hari unpaid leave harus bilangan bulat tidak negatif.",
    });
  }

  const joinDate = parseIsoDate(employee.joinDate);
  const periodStart = parseIsoDate(period.periodStart);
  const periodEnd = parseIsoDate(period.periodEnd);

  if (!joinDate) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_JOIN_DATE_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "joinDate",
      message: `Tanggal masuk "${employee.joinDate}" tidak valid.`,
    });
  } else if (periodEnd && joinDate.utcMs > periodEnd.utcMs) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_JOIN_AFTER_PERIOD",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "joinDate",
      message: "Tanggal masuk melewati tanggal akhir periode.",
    });
  }

  const lastWorking =
    employee.lastWorkingDay !== null
      ? parseIsoDate(employee.lastWorkingDay)
      : null;

  const lastWorkingBeforePeriod =
    Boolean(periodStart && lastWorking && lastWorking.utcMs < periodStart.utcMs);
  const lastWorkingBeforeJoin =
    Boolean(joinDate && lastWorking && lastWorking.utcMs < joinDate.utcMs);

  if (employee.lastWorkingDay !== null && !lastWorking) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_LAST_DAY_INVALID",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "lastWorkingDay",
      message: `Hari kerja terakhir "${employee.lastWorkingDay}" tidak valid.`,
    });
  } else if (lastWorkingBeforeJoin) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_LAST_DAY_BEFORE_JOIN",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "lastWorkingDay",
      message: "Hari kerja terakhir tidak boleh sebelum tanggal masuk.",
    });
  } else if (lastWorkingBeforePeriod) {
    issues.push({
      severity: "error",
      code: "EMPLOYEE_LAST_DAY_BEFORE_PERIOD",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "lastWorkingDay",
      message: `Hari kerja terakhir (${employee.lastWorkingDay}) untuk empId "${employee.empId}" pada caseId "${employee.caseId}" lebih awal daripada tanggal awal periode (${period.periodStart}).`,
    });
  } else if (periodEnd && lastWorking && lastWorking.utcMs > periodEnd.utcMs) {
    issues.push({
      severity: "warning",
      code: "EMPLOYEE_LAST_DAY_AFTER_PERIOD",
      caseId: employee.caseId,
      empId: employee.empId,
      field: "lastWorkingDay",
      message:
        "Hari kerja terakhir melewati akhir periode berjalan; perlu ditinjau.",
    });
  }

  if (
    joinDate &&
    periodStart &&
    periodEnd &&
    joinDate.utcMs <= periodEnd.utcMs &&
    (employee.lastWorkingDay === null ||
      (lastWorking !== null &&
        !lastWorkingBeforeJoin &&
        !lastWorkingBeforePeriod)) &&
    Number.isInteger(employee.unpaidLeaveDays) &&
    employee.unpaidLeaveDays >= 0
  ) {
    const startIso = maxIsoDate(employee.joinDate, period.periodStart);
    const rawEndIso =
      employee.lastWorkingDay !== null
        ? employee.lastWorkingDay
        : period.periodEnd;
    const endIso = minIsoDate(rawEndIso, period.periodEnd);
    const rawDays = countWeekdaysInclusive(startIso, endIso);
    const paidDays = rawDays - employee.unpaidLeaveDays;

    if (paidDays < 0) {
      issues.push({
        severity: "error",
        code: "EMPLOYEE_PAID_DAYS_NEGATIVE",
        caseId: employee.caseId,
        empId: employee.empId,
        field: "unpaidLeaveDays",
        message: "Hari unpaid leave melebihi hari kerja pada rentang aktif karyawan.",
      });
    } else if (paidDays === 0) {
      issues.push({
        severity: "warning",
        code: "EMPLOYEE_PAID_DAYS_ZERO",
        caseId: employee.caseId,
        empId: employee.empId,
        field: "unpaidLeaveDays",
        message: "Hari kerja dibayar karyawan bernilai 0.",
      });
    }
  }

  return issues;
}

/**
 * Validasi satu catatan lembur terhadap periode dan karyawan (sheet "Timesheet Lembur").
 */
export function validateOvertimeLog(
  log: PayrollOvertimeInput,
  periodMap: ReadonlyMap<string, PayrollPeriod>,
  employeeMap: ReadonlyMap<string, PayrollEmployeeInput>,
  limits?: Pick<PayrollParams, "maxOvertimeWorkdayHours" | "maxOvertimeRestdayHours">
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const period = periodMap.get(log.caseId);
  const employee = employeeMap.get(`${log.caseId}|${log.empId}`);

  if (!period) {
    issues.push({
      severity: "error",
      code: "OVERTIME_CASE_NOT_FOUND",
      caseId: log.caseId,
      empId: log.empId,
      field: "caseId",
      message: `caseId "${log.caseId}" pada lembur tidak ditemukan.`,
    });
  }

  if (!employee) {
    issues.push({
      severity: "error",
      code: "OVERTIME_EMPLOYEE_NOT_FOUND",
      caseId: log.caseId,
      empId: log.empId,
      field: "empId",
      message: `Relasi (${log.caseId}, ${log.empId}) pada lembur tidak ditemukan di data karyawan.`,
    });
  } else if (!employee.overtimeEligible) {
    issues.push({
      severity: "warning",
      code: "OVERTIME_INELIGIBLE_EMPLOYEE",
      caseId: log.caseId,
      empId: log.empId,
      field: "empId",
      message: `Karyawan ${employee.name} ditandai tidak berhak lembur pada data master.`,
    });
  }

  const workDate = parseIsoDate(log.workDate);
  if (!workDate) {
    issues.push({
      severity: "error",
      code: "OVERTIME_DATE_INVALID",
      caseId: log.caseId,
      empId: log.empId,
      field: "workDate",
      message: `Tanggal lembur "${log.workDate}" tidak valid.`,
    });
  } else if (period) {
    const start = parseIsoDate(period.periodStart);
    const end = parseIsoDate(period.periodEnd);
    if (start && end && (workDate.utcMs < start.utcMs || workDate.utcMs > end.utcMs)) {
      issues.push({
        severity: "warning",
        code: "OVERTIME_DATE_OUTSIDE_PERIOD",
        caseId: log.caseId,
        empId: log.empId,
        field: "workDate",
        message: `Tanggal lembur "${log.workDate}" berada di luar rentang periode ${period.periodLabel}.`,
      });
    }
  }

  if (!VALID_DAY_TYPES.has(log.dayType)) {
    issues.push({
      severity: "error",
      code: "OVERTIME_DAY_TYPE_INVALID",
      caseId: log.caseId,
      empId: log.empId,
      field: "dayType",
      message: `Jenis hari lembur "${log.dayType}" tidak valid.`,
    });
  }

  const maxWorkdayHours = limits?.maxOvertimeWorkdayHours ?? 4;
  const maxRestdayHours = limits?.maxOvertimeRestdayHours ?? 12;
  const isHalfHourMultiple =
    Number.isFinite(log.hours) &&
    Math.abs(log.hours * 2 - Math.round(log.hours * 2)) < 1e-9;

  if (!isPositiveFinite(log.hours)) {
    issues.push({
      severity: "error",
      code: "OVERTIME_HOURS_INVALID",
      caseId: log.caseId,
      empId: log.empId,
      field: "hours",
      message: "Jam lembur harus bilangan lebih besar dari 0.",
    });
  } else if (!isHalfHourMultiple) {
    issues.push({
      severity: "error",
      code: "OVERTIME_HOURS_STEP_INVALID",
      caseId: log.caseId,
      empId: log.empId,
      field: "hours",
      message: "Jam lembur harus kelipatan 0,5 jam (30 menit).",
    });
  } else if (log.dayType === "workday" && log.hours > maxWorkdayHours) {
    issues.push({
      severity: "error",
      code: "OVERTIME_WORKDAY_OVER_MAX",
      caseId: log.caseId,
      empId: log.empId,
      field: "hours",
      message: `Jam lembur hari kerja maksimal ${maxWorkdayHours} jam per hari (PP 35/2021 Pasal 26).`,
    });
  } else if (
    (log.dayType === "restday" || log.dayType === "holiday") &&
    log.hours > maxRestdayHours
  ) {
    issues.push({
      severity: "error",
      code: "OVERTIME_RESTDAY_OVER_MAX",
      caseId: log.caseId,
      empId: log.empId,
      field: "hours",
      message: `Jam lembur hari istirahat/libur resmi maksimal ${maxRestdayHours} jam per hari (PP 35/2021 Pasal 31).`,
    });
  }

  return issues;
}

/**
 * Validasi satu baris input riwayat penghasilan Jan–Nov (sheet "Riwayat Penghasilan").
 */
export function validateYtdIncomeInput(
  row: PayrollYtdIncomeInput,
  periodMap: ReadonlyMap<string, PayrollPeriod>,
  employeeMap: ReadonlyMap<string, PayrollEmployeeInput>
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const period = periodMap.get(row.caseId);
  const employee = employeeMap.get(`${row.caseId}|${row.empId}`);

  if (!period) {
    issues.push({
      severity: "error",
      code: "YTD_CASE_NOT_FOUND",
      caseId: row.caseId,
      empId: row.empId,
      field: "caseId",
      message: `caseId "${row.caseId}" pada riwayat penghasilan tidak ditemukan.`,
    });
  } else if (period.taxMethod !== "Pasal 17") {
    issues.push({
      severity: "warning",
      code: "YTD_NON_FINAL_PERIOD",
      caseId: row.caseId,
      empId: row.empId,
      field: "caseId",
      message: `Periode "${row.caseId}" tidak memakai metode Pasal 17.`,
    });
  }

  if (!employee) {
    issues.push({
      severity: "error",
      code: "YTD_EMPLOYEE_NOT_FOUND",
      caseId: row.caseId,
      empId: row.empId,
      field: "empId",
      message: `Relasi (${row.caseId}, ${row.empId}) pada riwayat penghasilan tidak ditemukan.`,
    });
  }

  if (!Number.isInteger(row.month) || row.month < 1 || row.month > 11) {
    issues.push({
      severity: "error",
      code: "YTD_MONTH_INVALID",
      caseId: row.caseId,
      empId: row.empId,
      field: "month",
      message: "Bulan riwayat penghasilan harus bilangan bulat 1 sampai 11.",
    });
  }

  if (!isNonNegativeFinite(row.overtimeEquivalentHours)) {
    issues.push({
      severity: "error",
      code: "YTD_OVERTIME_EQ_INVALID",
      caseId: row.caseId,
      empId: row.empId,
      field: "overtimeEquivalentHours",
      message:
        "Jam lembur ekuivalen riwayat harus bilangan hingga dan tidak boleh negatif.",
    });
  }

  return issues;
}

/**
 * Validasi menyeluruh seluruh dataset input Payroll (integritas & relasi antar-tabel).
 * Catatan: duplikasi employeeNo (seperti IMN-0661 untuk rina dan rina2) DIPERBOLEHKAN
 * sesuai data workbook; yang wajib unik adalah empId dan (caseId, empId).
 */
export function validatePayrollDataset(
  dataset: PayrollDatasetInput
): ValidationResult {
  const issues: ValidationIssue[] = [];
  issues.push(...validateParams(dataset.params));

  const periodMap = new Map<string, PayrollPeriod>();
  for (const period of dataset.periods) {
    if (periodMap.has(period.caseId)) {
      issues.push({
        severity: "error",
        code: "PERIOD_DUPLICATE_ID",
        caseId: period.caseId,
        field: "caseId",
        message: `Duplikasi caseId "${period.caseId}" pada daftar periode.`,
      });
    } else {
      periodMap.set(period.caseId, period);
    }
    issues.push(...validatePeriod(period));
  }

  const seenEmpIds = new Set<string>();
  const employeeMap = new Map<string, PayrollEmployeeInput>();
  for (const emp of dataset.employees) {
    const pairKey = `${emp.caseId}|${emp.empId}`;
    if (employeeMap.has(pairKey)) {
      issues.push({
        severity: "error",
        code: "EMPLOYEE_DUPLICATE_CASE_EMP",
        caseId: emp.caseId,
        empId: emp.empId,
        field: "empId",
        message: `Duplikasi relasi (${emp.caseId}, ${emp.empId}) pada data karyawan.`,
      });
    } else {
      if (seenEmpIds.has(emp.empId)) {
        issues.push({
          severity: "error",
          code: "EMPLOYEE_DUPLICATE_EMP_ID",
          caseId: emp.caseId,
          empId: emp.empId,
          field: "empId",
          message: `Duplikasi empId "${emp.empId}" lintas periode pada data karyawan.`,
        });
      }
      seenEmpIds.add(emp.empId);
      employeeMap.set(pairKey, emp);
    }

    issues.push(...validateEmployee(emp, periodMap.get(emp.caseId)));
  }

  for (const log of dataset.overtimeLogs) {
    issues.push(
      ...validateOvertimeLog(log, periodMap, employeeMap, {
        maxOvertimeWorkdayHours: dataset.params.maxOvertimeWorkdayHours,
        maxOvertimeRestdayHours: dataset.params.maxOvertimeRestdayHours,
      })
    );
  }

  const seenYtdKeys = new Set<string>();
  const ytdMonthsByPair = new Map<string, Set<number>>();
  for (const row of dataset.ytdInputs) {
    const pairKey = `${row.caseId}|${row.empId}`;
    const ytdKey = `${pairKey}|${row.month}`;
    if (seenYtdKeys.has(ytdKey)) {
      issues.push({
        severity: "error",
        code: "YTD_DUPLICATE_ROW",
        caseId: row.caseId,
        empId: row.empId,
        field: "month",
        message: `Duplikasi baris riwayat (${row.caseId}, ${row.empId}, bulan ${row.month}).`,
      });
    } else {
      seenYtdKeys.add(ytdKey);
    }

    if (Number.isInteger(row.month) && row.month >= 1 && row.month <= 11) {
      let months = ytdMonthsByPair.get(pairKey);
      if (!months) {
        months = new Set<number>();
        ytdMonthsByPair.set(pairKey, months);
      }
      months.add(row.month);
    }

    issues.push(...validateYtdIncomeInput(row, periodMap, employeeMap));
  }

  // Untuk setiap karyawan pada periode Pasal 17, pastikan data YTD bulan 1–11 lengkap
  // (termasuk baris bulan dengan jam lembur ekuivalen 0).
  for (const [pairKey, emp] of employeeMap.entries()) {
    const period = periodMap.get(emp.caseId);
    if (!period || period.taxMethod !== "Pasal 17") {
      continue;
    }

    const availableMonths = ytdMonthsByPair.get(pairKey);
    const missingMonths: number[] = [];
    for (let month = 1; month <= 11; month += 1) {
      if (!availableMonths || !availableMonths.has(month)) {
        missingMonths.push(month);
      }
    }

    if (missingMonths.length > 0) {
      issues.push({
        severity: "error",
        code: "YTD_MISSING_MONTHS",
        caseId: emp.caseId,
        empId: emp.empId,
        field: "month",
        message: `Data riwayat penghasilan (YTD) tidak lengkap untuk empId "${emp.empId}" pada periode Pasal 17 "${emp.caseId}". Bulan yang hilang: ${missingMonths.join(", ")}.`,
      });
    }
  }

  return toValidationResult(issues);
}
