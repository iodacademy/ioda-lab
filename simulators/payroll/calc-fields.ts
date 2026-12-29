/**
 * Builder dinamis baris, kolom sistem, 256 AnswerSpec, dan rincian perhitungan
 * untuk Langkah Hitung 1–5 Simulator Payroll (PR 2).
 *
 * Seluruh nilai kunci jawaban dihitung secara dinamis dari hasil mesin Stage 2.3
 * (`calculatePeriodPayroll` / `PeriodPayrollSummary`), TIDAK disalin dari fixture
 * kunci jawaban hardcoded.
 *
 * Pemetaan kolom & `fieldId` mengikuti sheet "Isian" workbook Data Acuan v6.1:
 *   `m{ticketOrder}_{empId}_{fieldKey}` (total 256 field = 34 Demo + 222 Kasus 1–6).
 */

import type {
  AnswerKind,
  AnswerSpec,
  EmployeePayrollResult,
  Pasal17Bracket,
  PayrollEmployeeInput,
  PayrollOvertimeInput,
  PayrollParams,
  PayrollPeriod,
  PeriodPayrollSummary,
  PtkpRow,
  TerBracket,
  TerCategory,
} from "./engine";
import { formatLongDateId, formatRupiahId } from "./format";
import type { PayrollFieldAttemptSnapshot, PayrollTicket } from "./types";

export type CalcTicketKind =
  | "upah"
  | "thr"
  | "lembur"
  | "bpjs"
  | "pph"
  | "neto"
  | "pphdes"
  | "thp";

export interface CalcDetailLine {
  label: string;
  value: string;
  isResult?: boolean;
}

export interface CalculationDetail {
  fieldId: string;
  title: string;
  employeeName: string;
  employeeNo: string;
  formulaLines: CalcDetailLine[];
  stepLines: CalcDetailLine[];
  answerLabel: string;
  note?: string;
}

export interface CalcReadonlyCell {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
}

export interface CalcFieldSpec extends AnswerSpec {
  ticketOrder: number;
  employeeName: string;
  employeeNo: string;
  stepTitle: string;
  placeholder: string;
  detail: CalculationDetail;
}

export interface CalcEmployeeRow {
  empId: string;
  employeeNo: string;
  name: string;
  department: string;
  position: string;
  ptkp: string;
  infoNote: string | null;
  readonlyCells: CalcReadonlyCell[];
  fields: CalcFieldSpec[];
}

export interface CalcStepModel {
  caseId: string;
  ticketCode: string;
  ticketOrder: number;
  kind: CalcTicketKind;
  title: string;
  readonlyHeaders: string[];
  fieldHeaders: string[];
  rows: CalcEmployeeRow[];
  specs: CalcFieldSpec[];
  referenceKeys: Array<"ter" | "ptkp" | "ytd" | "timesheet">;
}

export interface BuildCalcStepInput {
  period: PayrollPeriod;
  ticket: PayrollTicket;
  summary: PeriodPayrollSummary;
  employees: ReadonlyArray<PayrollEmployeeInput>;
  overtimeLogs: ReadonlyArray<PayrollOvertimeInput>;
  params: PayrollParams;
  terTable: Record<TerCategory, ReadonlyArray<TerBracket>>;
  ptkpTable: ReadonlyArray<PtkpRow>;
  pasal17Brackets: ReadonlyArray<Pasal17Bracket>;
}

const LONG_MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

function assertFinite(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Nilai non-finite terdeteksi pada ${label}: ${String(value)}`);
  }
  return value;
}

export function formatNumberId(value: number): string {
  const safe = assertFinite(value, "formatNumberId");
  const isNegative = safe < 0;
  const abs = Math.abs(safe);
  const [intPart, decPart] = String(abs).split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const formatted = decPart ? `${grouped},${decPart}` : grouped;
  return isNegative ? `-${formatted}` : formatted;
}

export function formatIntId(value: number): string {
  const safe = Math.round(assertFinite(value, "formatIntId"));
  const abs = Math.abs(safe);
  const grouped = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return safe < 0 ? `-${grouped}` : grouped;
}

export function formatSignedRpId(value: number): string {
  const safe = Math.round(assertFinite(value, "formatSignedRpId"));
  return formatRupiahId(safe);
}

export function formatPercentPointsId(decimalRate: number): string {
  const safe = assertFinite(decimalRate, "formatPercentPointsId");
  const pct = Number((safe * 100).toFixed(6));
  return pct.toString().replace(".", ",");
}

export function formatPercentLabelId(decimalRate: number): string {
  return `${formatPercentPointsId(decimalRate)}%`;
}

export function detectCalcTicketKind(ticket: PayrollTicket): CalcTicketKind {
  const stage = ticket.cycleStage.trim().toLowerCase();
  const title = ticket.title.trim().toLowerCase();

  if (stage === "upah") return "upah";
  if (stage === "thr") return "thr";
  if (stage === "lembur") return "lembur";
  if (stage === "bpjs") return "bpjs";
  if (stage === "neto setahun" || stage === "neto") return "neto";
  if (stage === "pph 21 desember" || title.includes("pph 21 desember")) {
    return "pphdes";
  }
  if (stage === "pph 21") return "pph";
  if (stage === "cut-off" || stage === "take home pay") return "thp";

  throw new RangeError(
    `Jenis langkah hitung tidak dikenali untuk tiket "${ticket.caseId}" / "${ticket.ticketCode}" (stage: "${ticket.cycleStage}", title: "${ticket.title}").`
  );
}

export function formatAnswerRaw(spec: AnswerSpec): string {
  if (spec.kind === "ter_category") {
    return String(spec.expected);
  }
  if (spec.kind === "percent") {
    return formatPercentPointsId(Number(spec.expected));
  }
  if (spec.kind === "exact_number") {
    return formatNumberId(Number(spec.expected));
  }
  return formatIntId(Number(spec.expected));
}

export function formatAnswerDisplay(spec: AnswerSpec): string {
  if (spec.kind === "ter_category") {
    return String(spec.expected);
  }
  if (spec.kind === "percent") {
    return formatPercentLabelId(Number(spec.expected));
  }
  if (spec.kind === "exact_number") {
    return formatNumberId(Number(spec.expected));
  }
  return formatSignedRpId(Number(spec.expected));
}

function getMonthName(monthNo: number | null): string {
  if (!monthNo || monthNo < 1 || monthNo > 12) return "-";
  return LONG_MONTHS_ID[monthNo - 1];
}

function findEmployeeTerBracket(
  category: TerCategory,
  grossIncome: number,
  terTable: Record<TerCategory, ReadonlyArray<TerBracket>>
): TerBracket | undefined {
  const brackets = terTable[category];
  return brackets.find(
    (b) => grossIncome >= b.lower && (b.upper === null || grossIncome <= b.upper)
  );
}

function makeFieldSpec(params: {
  ticket: PayrollTicket;
  emp: EmployeePayrollResult;
  fieldKey: string;
  label: string;
  kind: AnswerKind;
  expected: number | TerCategory;
  tolerance: number;
  placeholder: string;
  formulaLines: CalcDetailLine[];
  stepLines: CalcDetailLine[];
  note?: string;
}): CalcFieldSpec {
  const fieldId = `m${params.ticket.order}_${params.emp.empId}_${params.fieldKey}`;
  const specBase: AnswerSpec = {
    fieldId,
    caseId: params.ticket.caseId,
    empId: params.emp.empId,
    ticketCode: params.ticket.ticketCode,
    fieldKey: params.fieldKey,
    label: params.label,
    kind: params.kind,
    expected: params.expected,
    tolerance: params.tolerance,
  };
  return {
    ...specBase,
    ticketOrder: params.ticket.order,
    employeeName: params.emp.name,
    employeeNo: params.emp.employeeNo,
    stepTitle: params.ticket.title,
    placeholder: params.placeholder,
    detail: {
      fieldId,
      title: params.label,
      employeeName: params.emp.name,
      employeeNo: params.emp.employeeNo,
      formulaLines: params.formulaLines,
      stepLines: params.stepLines,
      answerLabel: formatAnswerDisplay(specBase),
      note: params.note,
    },
  };
}

function buildReferenceKeys(
  kind: CalcTicketKind
): Array<"ter" | "ptkp" | "ytd" | "timesheet"> {
  if (kind === "lembur") return ["timesheet"];
  if (kind === "pph") return ["ter", "ptkp"];
  if (kind === "neto") return ["ytd"];
  if (kind === "pphdes") return ["ptkp", "ytd"];
  return [];
}

function getFieldPlaceholder(kind: AnswerKind): string {
  switch (kind) {
    case "rupiah":
      return "Mis. 6.000.000";
    case "exact_number":
      return "Mis. 11";
    case "percent":
      return "Mis. 1,25";
    case "ter_category":
      return "Pilih A/B/C";
  }
}

export function buildCalcStepModel(input: BuildCalcStepInput): CalcStepModel {
  const {
    period,
    ticket,
    summary,
    employees,
    params,
    terTable,
    ptkpTable,
    pasal17Brackets,
  } = input;

  const kind = detectCalcTicketKind(ticket);
  const empInputById = new Map<string, PayrollEmployeeInput>(
    employees.map((e) => [e.empId, e])
  );
  const ptkpMap = new Map<string, PtkpRow>(ptkpTable.map((r) => [r.status, r]));

  const rupiahTol = assertFinite(params.rupiahTolerance, "rupiahTolerance");

  let readonlyHeaders: string[] = [];
  let fieldHeaders: string[] = [];

  switch (kind) {
    case "upah":
      readonlyHeaders = ["Upah tetap/bln", "Hari periode"];
      fieldHeaders = ["Hari kerja dibayar", "Upah periode ini"];
      break;
    case "thr":
      readonlyHeaders = ["Tanggal masuk", "Upah tetap/bln"];
      fieldHeaders = ["Masa kerja", "THR"];
      break;
    case "lembur":
      readonlyHeaders = ["Upah tetap/bln", "Rincian jam"];
      fieldHeaders = ["Upah sejam", "Jam ekuivalen", "Upah lembur"];
      break;
    case "bpjs":
      readonlyHeaders = ["Upah tetap/bln", "Dasar Kes", "Dasar JP"];
      fieldHeaders = ["BPJS Kesehatan", "JHT", "JP"];
      break;
    case "pph":
      readonlyHeaders = ["PTKP", "Upah+Lembur", "Premi persh."];
      fieldHeaders = ["Bruto", "Kategori TER", "Tarif TER", "PPh 21"];
      break;
    case "neto":
      readonlyHeaders = ["Bruto Jan–Nov", "JHT+JP Jan–Nov", "JHT+JP Des"];
      fieldHeaders = [
        "Bruto Desember",
        "Bruto setahun",
        "Biaya jabatan",
        "Neto setahun",
      ];
      break;
    case "pphdes":
      readonlyHeaders = ["PTKP", "Neto setahun", "PPh Jan–Nov"];
      fieldHeaders = ["PTKP setahun", "PKP", "PPh 21 setahun", "PPh 21 Desember"];
      break;
    case "thp":
      readonlyHeaders = ["Penghasilan", "BPJS kary.", "PPh 21"];
      fieldHeaders = ["Total potongan", "Take Home Pay"];
      break;
  }

  const rows: CalcEmployeeRow[] = [];
  const allSpecs: CalcFieldSpec[] = [];

  for (const emp of summary.employees) {
    const empInput = empInputById.get(emp.empId);
    const department = empInput?.department ?? "-";
    const position = empInput?.position ?? "-";
    const infoNote = empInput?.paidDaysNote ?? null;

    if (kind === "lembur" && emp.overtimeLogs.length === 0) {
      continue;
    }

    const rowFields: CalcFieldSpec[] = [];
    const readonlyCells: CalcReadonlyCell[] = [];

    if (kind === "upah") {
      readonlyCells.push(
        {
          key: "monthlyWage",
          label: "Upah tetap/bln",
          value: formatRupiahId(emp.monthlyWage),
          mono: true,
        },
        {
          key: "workingDays",
          label: "Hari periode",
          value: `${emp.workingDays} hari`,
          mono: true,
        }
      );

      if (emp.paidDays < emp.workingDays) {
        const reasonParts: string[] = [];
        if (empInput && empInput.joinDate > period.periodStart) {
          reasonParts.push(`masuk ${formatLongDateId(empInput.joinDate)}`);
        }
        if (empInput?.lastWorkingDay) {
          reasonParts.push(
            `hari kerja terakhir ${formatLongDateId(empInput.lastWorkingDay)}`
          );
        }
        if (empInput && empInput.unpaidLeaveDays > 0) {
          reasonParts.push(`unpaid leave ${empInput.unpaidLeaveDays} hari`);
        }

        rowFields.push(
          makeFieldSpec({
            ticket,
            emp,
            fieldKey: "hk",
            label: "Hari kerja dibayar",
            kind: "exact_number",
            expected: assertFinite(emp.paidDays, "paidDays"),
            tolerance: 0,
            placeholder: getFieldPlaceholder("exact_number"),
            formulaLines: [
              {
                label: "Hari kerja dibayar",
                value: "Hari kerja Senin–Jumat aktif dikurangi unpaid leave",
              },
            ],
            stepLines: [
              {
                label: "Hari kerja periode",
                value: `${emp.workingDays} hari kerja`,
              },
              ...(reasonParts.length > 0
                ? [{ label: "Keterangan", value: reasonParts.join(", ") }]
                : []),
              {
                label: "Hari kerja dibayar",
                value: `${formatNumberId(emp.paidDays)} hari`,
                isResult: true,
              },
            ],
            note: "Hari kerja dihitung Senin sampai Jumat. Libur nasional yang jatuh pada hari kerja tetap dibayar (kebijakan Data Contoh).",
          })
        );
      }

      const isProrated = emp.paidDays < emp.workingDays;
      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "up",
          label: "Upah periode ini",
          kind: "rupiah",
          expected: assertFinite(emp.periodWage, "periodWage"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            { label: "Upah tetap sebulan", value: "Gaji pokok + Tunjangan tetap" },
            {
              label: "Upah periode ini",
              value: isProrated
                ? "(Hari kerja dibayar ÷ Hari kerja periode) × Upah tetap"
                : "Upah tetap sebulan penuh",
            },
          ],
          stepLines: [
            {
              label: "Upah tetap sebulan",
              value: `${formatIntId(emp.baseSalary)} + ${formatIntId(emp.fixedAllowance)} = ${formatIntId(emp.monthlyWage)}`,
            },
            ...(isProrated
              ? [
                  {
                    label: "Prorata",
                    value: `(${formatNumberId(emp.paidDays)} ÷ ${emp.workingDays}) × ${formatIntId(emp.monthlyWage)}`,
                  },
                ]
              : []),
            {
              label: "Upah periode ini",
              value: formatIntId(emp.periodWage),
              isResult: true,
            },
          ],
          note: isProrated
            ? "Dibulatkan ke rupiah terdekat (fungsi ROUND Excel)."
            : undefined,
        })
      );
    } else if (kind === "thr") {
      const tenure = emp.thrTenureMonths ?? 0;
      const isProportional = tenure < 12;

      readonlyCells.push(
        {
          key: "joinDate",
          label: "Tanggal masuk",
          value: formatLongDateId(empInput?.joinDate),
        },
        {
          key: "monthlyWage",
          label: "Upah tetap/bln",
          value: formatRupiahId(emp.monthlyWage),
          mono: true,
        }
      );

      if (isProportional) {
        rowFields.push(
          makeFieldSpec({
            ticket,
            emp,
            fieldKey: "mk",
            label: "Masa kerja",
            kind: "exact_number",
            expected: assertFinite(tenure, "thrTenureMonths"),
            tolerance: 0,
            placeholder: getFieldPlaceholder("exact_number"),
            formulaLines: [
              {
                label: "Masa kerja THR",
                value: "Jumlah bulan penuh dari tanggal masuk hingga hari raya",
              },
            ],
            stepLines: [
              {
                label: "Tanggal masuk",
                value: formatLongDateId(empInput?.joinDate),
              },
              {
                label: "Hari raya",
                value: formatLongDateId(period.thrHolidayDate),
              },
              {
                label: "Masa kerja penuh",
                value: `${formatNumberId(tenure)} bulan`,
                isResult: true,
              },
            ],
            note: "Dihitung dari jumlah bulan penuh antara tanggal masuk dan tanggal hari raya.",
          })
        );
      }

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "thr",
          label: "THR",
          kind: "rupiah",
          expected: assertFinite(emp.thrAmount, "thrAmount"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Masa kerja ≥ 12 bulan",
              value: "1 × Upah tetap sebulan",
            },
            {
              label: "Masa kerja < 12 bulan",
              value: "(Masa kerja bulan ÷ 12) × Upah tetap sebulan",
            },
          ],
          stepLines: [
            {
              label: "Upah tetap sebulan",
              value: formatIntId(emp.monthlyWage),
            },
            {
              label: "Masa kerja",
              value: `${formatNumberId(tenure)} bulan`,
            },
            ...(isProportional
              ? [
                  {
                    label: "THR proporsional",
                    value: `(${formatNumberId(tenure)} ÷ 12) × ${formatIntId(emp.monthlyWage)}`,
                  },
                ]
              : []),
            {
              label: "THR",
              value: formatIntId(emp.thrAmount),
              isResult: true,
            },
          ],
          note: isProportional
            ? "Dibulatkan ke rupiah terdekat."
            : "Masa kerja ≥ 12 bulan menerima THR penuh 1 bulan upah tetap.",
        })
      );
    } else if (kind === "lembur") {
      const logSummary = emp.overtimeLogs
        .map(
          (l) =>
            `${l.workDate.slice(8, 10)}/${l.workDate.slice(5, 7)}: ${formatNumberId(l.hours)} jam (${l.dayTypeLabel})`
        )
        .join("; ");

      readonlyCells.push(
        {
          key: "monthlyWage",
          label: "Upah tetap/bln",
          value: formatRupiahId(emp.monthlyWage),
          mono: true,
        },
        {
          key: "logs",
          label: "Rincian jam",
          value: logSummary,
        }
      );

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "jam",
          label: "Upah sejam",
          kind: "rupiah",
          expected: assertFinite(emp.hourlyRateRounded, "hourlyRateRounded"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Upah sejam",
              value: `Upah tetap sebulan ÷ ${params.hourlyDivisor}`,
            },
          ],
          stepLines: [
            {
              label: "Upah tetap sebulan",
              value: `${formatIntId(emp.baseSalary)} + ${formatIntId(emp.fixedAllowance)} = ${formatIntId(emp.monthlyWage)}`,
            },
            {
              label: "Perhitungan",
              value: `${formatIntId(emp.monthlyWage)} ÷ ${params.hourlyDivisor}`,
            },
            {
              label: "Upah sejam (dibulatkan)",
              value: formatIntId(emp.hourlyRateRounded),
              isResult: true,
            },
          ],
          note: "Nilai upah sejam digunakan sebelum pembulatan agar hasil perhitungan upah lembur lebih akurat.",
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "eq",
          label: "Jam ekuivalen",
          kind: "exact_number",
          expected: assertFinite(
            emp.totalEquivalentHours,
            "totalEquivalentHours"
          ),
          tolerance: 0,
          placeholder: getFieldPlaceholder("exact_number"),
          formulaLines: [
            {
              label: "Hari kerja",
              value: `Jam ke-1 × ${formatNumberId(params.overtimeWorkdayFirstHour)}, jam berikutnya × ${formatNumberId(params.overtimeWorkdayNextHours)}`,
            },
            {
              label: "Hari istirahat / libur resmi",
              value: `Jam 1–8 × ${formatNumberId(params.overtimeRestdayHours1To8)}, jam ke-9 × ${formatNumberId(params.overtimeRestdayHour9)}, jam 10–12 × ${formatNumberId(params.overtimeRestdayHours10To12)}`,
            },
          ],
          stepLines: [
            ...emp.overtimeLogs.map((l) => ({
              label: `${formatLongDateId(l.workDate)} (${l.dayTypeLabel})`,
              value: `${formatNumberId(l.hours)} jam → ${formatNumberId(l.equivalentHours)} ekuivalen`,
            })),
            {
              label: "Total jam ekuivalen",
              value: `${formatNumberId(emp.totalEquivalentHours)} jam`,
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "lb",
          label: "Upah lembur",
          kind: "rupiah",
          expected: assertFinite(emp.overtimePay, "overtimePay"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Upah lembur",
              value: "ROUND((Upah tetap ÷ 173) × Total jam ekuivalen, 0)",
            },
          ],
          stepLines: [
            {
              label: "Upah sejam (tanpa bulatkan)",
              value: `${formatIntId(emp.monthlyWage)} ÷ ${params.hourlyDivisor}`,
            },
            {
              label: "Total jam ekuivalen",
              value: `${formatNumberId(emp.totalEquivalentHours)} jam`,
            },
            {
              label: "Upah lembur",
              value: formatIntId(emp.overtimePay),
              isResult: true,
            },
          ],
          note: "Dibulatkan ke rupiah terdekat setelah perkalian.",
        })
      );
    } else if (kind === "bpjs") {
      readonlyCells.push(
        {
          key: "monthlyWage",
          label: "Upah tetap/bln",
          value: formatRupiahId(emp.monthlyWage),
          mono: true,
        },
        {
          key: "bpjsKesBase",
          label: "Dasar Kes",
          value: formatRupiahId(emp.bpjs.bpjsKesBase),
          mono: true,
        },
        {
          key: "jpBase",
          label: "Dasar JP",
          value: formatRupiahId(emp.bpjs.jpBase),
          mono: true,
        }
      );

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "kes",
          label: "BPJS Kesehatan",
          kind: "rupiah",
          expected: assertFinite(emp.bpjs.bpjsKesEmployee, "bpjsKesEmployee"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Dasar iuran",
              value: `MIN(MAX(Upah tetap, ${formatIntId(params.minimumWage)}), ${formatIntId(params.bpjsKesWageCap)})`,
            },
            {
              label: "Bagian karyawan",
              value: `${formatPercentLabelId(params.bpjsKesEmployeeRate)} × Dasar iuran Kesehatan`,
            },
          ],
          stepLines: [
            { label: "Dasar iuran", value: formatIntId(emp.bpjs.bpjsKesBase) },
            {
              label: "Perhitungan",
              value: `${formatPercentLabelId(params.bpjsKesEmployeeRate)} × ${formatIntId(emp.bpjs.bpjsKesBase)}`,
            },
            {
              label: "BPJS Kesehatan karyawan",
              value: formatIntId(emp.bpjs.bpjsKesEmployee),
              isResult: true,
            },
          ],
          note:
            emp.monthlyWage > params.bpjsKesWageCap
              ? `Dibatasi plafon BPJS Kesehatan ${formatRupiahId(params.bpjsKesWageCap)}.`
              : undefined,
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "jht",
          label: "JHT",
          kind: "rupiah",
          expected: assertFinite(emp.bpjs.jhtEmployee, "jhtEmployee"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Dasar iuran",
              value: `MAX(Upah tetap, ${formatIntId(params.minimumWage)}) (tanpa batas atas)`,
            },
            {
              label: "Bagian karyawan",
              value: `${formatPercentLabelId(params.jhtEmployeeRate)} × Dasar iuran BPJS`,
            },
          ],
          stepLines: [
            { label: "Dasar iuran", value: formatIntId(emp.bpjs.bpjsBase) },
            {
              label: "Perhitungan",
              value: `${formatPercentLabelId(params.jhtEmployeeRate)} × ${formatIntId(emp.bpjs.bpjsBase)}`,
            },
            {
              label: "JHT karyawan",
              value: formatIntId(emp.bpjs.jhtEmployee),
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "jp",
          label: "JP",
          kind: "rupiah",
          expected: assertFinite(emp.bpjs.jpEmployee, "jpEmployee"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Dasar iuran",
              value: `MIN(MAX(Upah tetap, ${formatIntId(params.minimumWage)}), ${formatIntId(params.jpWageCap)})`,
            },
            {
              label: "Bagian karyawan",
              value: `${formatPercentLabelId(params.jpEmployeeRate)} × Dasar iuran JP`,
            },
          ],
          stepLines: [
            { label: "Dasar iuran", value: formatIntId(emp.bpjs.jpBase) },
            {
              label: "Perhitungan",
              value: `${formatPercentLabelId(params.jpEmployeeRate)} × ${formatIntId(emp.bpjs.jpBase)}`,
            },
            {
              label: "JP karyawan",
              value: formatIntId(emp.bpjs.jpEmployee),
              isResult: true,
            },
          ],
          note:
            emp.monthlyWage > params.jpWageCap
              ? `Dibatasi plafon JP ${formatRupiahId(params.jpWageCap)} (Data Contoh).`
              : undefined,
        })
      );
    } else if (kind === "pph") {
      const cashParts = emp.periodWage + emp.overtimePay + emp.thrAmount + emp.bonus;
      const terRate = emp.terRate ?? 0;
      const pphTer = emp.pph21Ter ?? 0;
      const bracket = findEmployeeTerBracket(
        emp.terCategory,
        emp.grossIncome,
        terTable
      );
      const ptkpRow = ptkpMap.get(emp.ptkp);

      readonlyCells.push(
        { key: "ptkp", label: "PTKP", value: emp.ptkp, mono: true },
        {
          key: "cashIncome",
          label: "Upah+Lembur",
          value: formatRupiahId(cashParts),
          mono: true,
        },
        {
          key: "employerPremium",
          label: "Premi persh.",
          value: formatRupiahId(emp.bpjs.employerPremium),
          mono: true,
        }
      );

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "br",
          label: "Bruto",
          kind: "rupiah",
          expected: assertFinite(emp.grossIncome, "grossIncome"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Bruto PPh 21",
              value: `Upah periode + Lembur + THR/Bonus + Premi BPJS perusahaan (Kes 4% + JKK ${formatPercentLabelId(params.jkkEmployerRate)} + JKM 0,30%)`,
            },
          ],
          stepLines: [
            { label: "Upah periode ini", value: formatIntId(emp.periodWage) },
            { label: "Upah lembur", value: formatIntId(emp.overtimePay) },
            ...(emp.thrAmount > 0
              ? [{ label: "THR", value: formatIntId(emp.thrAmount) }]
              : []),
            ...(emp.bonus > 0
              ? [{ label: "Bonus", value: formatIntId(emp.bonus) }]
              : []),
            {
              label: "Premi perusahaan (Kes 4% + JKK + JKM)",
              value: `${formatIntId(emp.bpjs.bpjsKesEmployer)} + ${formatIntId(emp.bpjs.jkkEmployer)} + ${formatIntId(emp.bpjs.jkmEmployer)} = ${formatIntId(emp.bpjs.employerPremium)}`,
            },
            {
              label: "Bruto PPh 21",
              value: formatIntId(emp.grossIncome),
              isResult: true,
            },
          ],
          note: "JHT dan JP bagian perusahaan tidak termasuk penghasilan bruto PPh 21.",
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "cat",
          label: "Kategori TER",
          kind: "ter_category",
          expected: emp.terCategory,
          tolerance: 0,
          placeholder: getFieldPlaceholder("ter_category"),
          formulaLines: [
            { label: "Kategori A", value: "TK/0, TK/1, K/0" },
            { label: "Kategori B", value: "TK/2, TK/3, K/1, K/2" },
            { label: "Kategori C", value: "K/3" },
          ],
          stepLines: [
            {
              label: "Status PTKP",
              value: ptkpRow
                ? `${ptkpRow.status} (${ptkpRow.isMarried ? "Kawin" : "Tidak kawin"}, ${ptkpRow.dependents} tanggungan)`
                : emp.ptkp,
            },
            {
              label: "Kategori TER",
              value: emp.terCategory,
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "rt",
          label: "Tarif TER",
          kind: "percent",
          expected: assertFinite(terRate, "terRate"),
          tolerance: 0,
          placeholder: getFieldPlaceholder("percent"),
          formulaLines: [
            {
              label: "Tabel TER bulanan",
              value: `Cari bruto ${formatRupiahId(emp.grossIncome)} pada Kategori ${emp.terCategory}`,
            },
          ],
          stepLines: [
            {
              label: "Rentang lapisan",
              value: bracket
                ? bracket.upper === null
                  ? `> ${formatRupiahId(bracket.lower - 1)}`
                  : `${formatRupiahId(bracket.lower)} s.d. ${formatRupiahId(bracket.upper)}`
                : "-",
            },
            {
              label: "Tarif TER",
              value: formatPercentLabelId(terRate),
              isResult: true,
            },
          ],
          note: "Boleh dengan atau tanpa tanda %, misalnya 1,25 atau 1,25%.",
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "pph",
          label: "PPh 21",
          kind: "rupiah",
          expected: assertFinite(pphTer, "pph21Ter"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            { label: "PPh 21 bulan ini", value: "ROUND(Bruto × Tarif TER, 0)" },
          ],
          stepLines: [
            {
              label: "Perhitungan",
              value: `${formatIntId(emp.grossIncome)} × ${formatPercentLabelId(terRate)}`,
            },
            {
              label: "PPh 21 bulan ini",
              value: formatIntId(pphTer),
              isResult: true,
            },
          ],
          note: "Dibulatkan ke rupiah terdekat.",
        })
      );
    } else if (kind === "neto") {
      const ytdGross = emp.ytdGrossTotal ?? 0;
      const annualGross = emp.annualGross ?? 0;
      const posAllowance = emp.positionAllowance ?? 0;
      const ytdPension = emp.ytdPensionTotal ?? 0;
      const decPension = emp.bpjs.jhtEmployee + emp.bpjs.jpEmployee;
      const annualPension = emp.annualPension ?? 0;
      const annualNet = emp.annualNetIncome ?? 0;
      const thrMonthName = getMonthName(period.thrHistoryMonth);

      readonlyCells.push(
        {
          key: "ytdGross",
          label: "Bruto Jan–Nov",
          value: formatRupiahId(ytdGross),
          mono: true,
        },
        {
          key: "ytdPension",
          label: "JHT+JP Jan–Nov",
          value: formatRupiahId(ytdPension),
          mono: true,
        },
        {
          key: "decPension",
          label: "JHT+JP Des",
          value: formatRupiahId(decPension),
          mono: true,
        }
      );

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "brd",
          label: "Bruto Desember",
          kind: "rupiah",
          expected: assertFinite(emp.grossIncome, "grossIncome"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Bruto Desember",
              value: "Upah periode + Lembur + Bonus + Premi BPJS perusahaan",
            },
          ],
          stepLines: [
            { label: "Upah periode ini", value: formatIntId(emp.periodWage) },
            { label: "Upah lembur", value: formatIntId(emp.overtimePay) },
            ...(emp.bonus > 0
              ? [{ label: "Bonus", value: formatIntId(emp.bonus) }]
              : []),
            {
              label: "Premi perusahaan (Kes 4% + JKK + JKM)",
              value: formatIntId(emp.bpjs.employerPremium),
            },
            {
              label: "Bruto Desember",
              value: formatIntId(emp.grossIncome),
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "brt",
          label: "Bruto setahun",
          kind: "rupiah",
          expected: assertFinite(annualGross, "annualGross"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Bruto setahun",
              value: "Bruto Januari–November + Bruto Desember",
            },
          ],
          stepLines: [
            {
              label: `Bruto Jan–Nov (termasuk THR ${thrMonthName})`,
              value: formatIntId(ytdGross),
            },
            { label: "Bruto Desember", value: formatIntId(emp.grossIncome) },
            {
              label: "Bruto setahun",
              value: formatIntId(annualGross),
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "bj",
          label: "Biaya jabatan",
          kind: "rupiah",
          expected: assertFinite(posAllowance, "positionAllowance"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Biaya jabatan",
              value: `MIN(ROUND(${formatPercentLabelId(params.positionAllowanceRate)} × Bruto setahun, 0), ${formatIntId(params.positionAllowanceAnnualCap)})`,
            },
          ],
          stepLines: [
            {
              label: "5% × Bruto setahun",
              value: formatIntId(
                Math.round(annualGross * params.positionAllowanceRate)
              ),
            },
            {
              label: "Batas maksimum setahun",
              value: formatIntId(params.positionAllowanceAnnualCap),
            },
            {
              label: "Biaya jabatan",
              value: formatIntId(posAllowance),
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "neto",
          label: "Neto setahun",
          kind: "rupiah",
          expected: assertFinite(annualNet, "annualNetIncome"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Neto setahun",
              value: "Bruto setahun − Biaya jabatan − (JHT + JP karyawan setahun)",
            },
          ],
          stepLines: [
            { label: "Bruto setahun", value: formatIntId(annualGross) },
            { label: "Biaya jabatan", value: formatIntId(posAllowance) },
            {
              label: "JHT + JP karyawan setahun",
              value: `${formatIntId(ytdPension)} + ${formatIntId(decPension)} = ${formatIntId(annualPension)}`,
            },
            {
              label: "Neto setahun",
              value: formatIntId(annualNet),
              isResult: true,
            },
          ],
          note: "BPJS Kesehatan bagian karyawan tidak menjadi pengurang neto pajak.",
        })
      );
    } else if (kind === "pphdes") {
      const ptkpRow = ptkpMap.get(emp.ptkp);
      const ptkpAnnual = emp.ptkpAnnual ?? 0;
      const annualNet = emp.annualNetIncome ?? 0;
      const pkp = emp.pkp ?? 0;
      const annualPph = emp.annualPph21 ?? 0;
      const ytdPph = emp.ytdPph21Total ?? 0;
      const pphDes = emp.pph21December ?? 0;

      readonlyCells.push(
        { key: "ptkp", label: "PTKP", value: emp.ptkp, mono: true },
        {
          key: "annualNet",
          label: "Neto setahun",
          value: formatRupiahId(annualNet),
          mono: true,
        },
        {
          key: "ytdPph",
          label: "PPh Jan–Nov",
          value: formatRupiahId(ytdPph),
          mono: true,
        }
      );

      const bracketSteps: CalcDetailLine[] = [];
      for (const b of pasal17Brackets) {
        if (pkp > b.lowerExclusive) {
          const taxablePart = Math.min(pkp, b.upperInclusive) - b.lowerExclusive;
          const layerTax = taxablePart * b.rate;
          bracketSteps.push({
            label: `${formatPercentLabelId(b.rate)} × ${formatIntId(taxablePart)}`,
            value: formatIntId(Math.round(layerTax)),
          });
        }
      }

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "ptkp",
          label: "PTKP setahun",
          kind: "rupiah",
          expected: assertFinite(ptkpAnnual, "ptkpAnnual"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            { label: "Wajib pajak sendiri (TK/0)", value: formatIntId(params.ptkpBase) },
            {
              label: "Tambahan status kawin",
              value: formatIntId(params.ptkpMarriedAddition),
            },
            {
              label: "Tambahan per tanggungan (maks. 3)",
              value: formatIntId(params.ptkpDependentAddition),
            },
          ],
          stepLines: [
            { label: "Status PTKP", value: emp.ptkp },
            {
              label: "Rincian",
              value: `${formatIntId(params.ptkpBase)}${ptkpRow?.isMarried ? ` + ${formatIntId(params.ptkpMarriedAddition)}` : ""}${ptkpRow && ptkpRow.dependents > 0 ? ` + ${ptkpRow.dependents} × ${formatIntId(params.ptkpDependentAddition)}` : ""}`,
            },
            {
              label: "PTKP setahun",
              value: formatIntId(ptkpAnnual),
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "pkp",
          label: "PKP",
          kind: "rupiah",
          expected: assertFinite(pkp, "pkp"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "PKP",
              value: "MAX(0, ROUNDDOWN((Neto setahun − PTKP) / 1.000, 0) × 1.000)",
            },
          ],
          stepLines: [
            {
              label: "Neto setahun − PTKP",
              value: `${formatIntId(annualNet)} − ${formatIntId(ptkpAnnual)} = ${formatIntId(annualNet - ptkpAnnual)}`,
            },
            {
              label: "PKP (dibulatkan ke bawah ribuan)",
              value: formatIntId(pkp),
              isResult: true,
            },
          ],
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "ppht",
          label: "PPh 21 setahun",
          kind: "rupiah",
          expected: assertFinite(annualPph, "annualPph21"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: pasal17Brackets.map((b) => ({
            label: `Lapisan ${b.layer}`,
            value:
              b.layer === 1
                ? `Sampai ${formatIntId(b.upperInclusive)}: ${formatPercentLabelId(b.rate)}`
                : b.upperInclusive >= 9e15
                  ? `Di atas ${formatIntId(b.lowerExclusive)}: ${formatPercentLabelId(b.rate)}`
                  : `${formatIntId(b.lowerExclusive + 1)} s.d. ${formatIntId(b.upperInclusive)}: ${formatPercentLabelId(b.rate)}`,
          })),
          stepLines: [
            { label: "PKP", value: formatIntId(pkp) },
            ...bracketSteps,
            {
              label: "PPh 21 setahun",
              value: formatIntId(annualPph),
              isResult: true,
            },
          ],
          note: "Tarif progresif Pasal 17 dikenakan berlapis untuk setiap rentang PKP.",
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "pph",
          label: "PPh 21 Desember",
          kind: "rupiah",
          expected: assertFinite(pphDes, "pph21December"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "PPh 21 Desember",
              value: "PPh 21 setahun − Total PPh 21 Januari–November",
            },
          ],
          stepLines: [
            {
              label: "Perhitungan",
              value: `${formatIntId(annualPph)} − ${formatIntId(ytdPph)}`,
            },
            {
              label: "PPh 21 Desember",
              value: formatSignedRpId(pphDes),
              isResult: true,
            },
          ],
          note:
            pphDes < 0
              ? "Hasil minus berarti lebih potong. Ketik dengan tanda minus (-129402) atau kurung ((129.402)); selisihnya dikembalikan ke karyawan."
              : undefined,
        })
      );
    } else if (kind === "thp") {
      const totalEarnings =
        emp.periodWage + emp.overtimePay + emp.thrAmount + emp.bonus;
      const totalBpjsEmp =
        emp.bpjs.bpjsKesEmployee + emp.bpjs.jhtEmployee + emp.bpjs.jpEmployee;

      readonlyCells.push(
        {
          key: "earnings",
          label: "Penghasilan",
          value: formatRupiahId(totalEarnings),
          mono: true,
        },
        {
          key: "bpjsEmp",
          label: "BPJS kary.",
          value: formatRupiahId(totalBpjsEmp),
          mono: true,
        },
        {
          key: "pph",
          label: "PPh 21",
          value: formatRupiahId(emp.pph21Current),
          mono: true,
        }
      );

      rowFields.push(
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "pot",
          label: "Total potongan",
          kind: "rupiah",
          expected: assertFinite(emp.totalDeductions, "totalDeductions"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Total potongan",
              value: "BPJS Kesehatan + JHT + JP + PPh 21",
            },
          ],
          stepLines: [
            {
              label: "Komponen",
              value: `${formatIntId(emp.bpjs.bpjsKesEmployee)} + ${formatIntId(emp.bpjs.jhtEmployee)} + ${formatIntId(emp.bpjs.jpEmployee)} + ${formatSignedRpId(emp.pph21Current)}`,
            },
            {
              label: "Total potongan",
              value: formatSignedRpId(emp.totalDeductions),
              isResult: true,
            },
          ],
          note:
            emp.totalDeductions < 0
              ? "Total potongan minus berarti menambah Take Home Pay."
              : undefined,
        }),
        makeFieldSpec({
          ticket,
          emp,
          fieldKey: "thp",
          label: "Take Home Pay",
          kind: "rupiah",
          expected: assertFinite(emp.takeHomePay, "takeHomePay"),
          tolerance: rupiahTol,
          placeholder: getFieldPlaceholder("rupiah"),
          formulaLines: [
            {
              label: "Take Home Pay",
              value: "Upah periode ini + Lembur + THR/Bonus − Total potongan",
            },
          ],
          stepLines: [
            { label: "Total penghasilan tunai", value: formatIntId(totalEarnings) },
            {
              label: "Total potongan",
              value: formatSignedRpId(emp.totalDeductions),
            },
            {
              label: "Take Home Pay",
              value: formatSignedRpId(emp.takeHomePay),
              isResult: true,
            },
          ],
        })
      );
    }

    rows.push({
      empId: emp.empId,
      employeeNo: emp.employeeNo,
      name: emp.name,
      department,
      position,
      ptkp: emp.ptkp,
      infoNote,
      readonlyCells,
      fields: rowFields,
    });
    allSpecs.push(...rowFields);
  }

  return {
    caseId: period.caseId,
    ticketCode: ticket.ticketCode,
    ticketOrder: ticket.order,
    kind,
    title: ticket.title,
    readonlyHeaders,
    fieldHeaders,
    rows,
    specs: allSpecs,
    referenceKeys: buildReferenceKeys(kind),
  };
}

/**
 * Membangun seluruh 5 model langkah hitung (dan seluruh AnswerSpec periode).
 */
export function buildAllCalcStepModels(
  period: PayrollPeriod,
  tickets: ReadonlyArray<PayrollTicket>,
  summary: PeriodPayrollSummary,
  employees: ReadonlyArray<PayrollEmployeeInput>,
  overtimeLogs: ReadonlyArray<PayrollOvertimeInput>,
  params: PayrollParams,
  tables: {
    terTable: Record<TerCategory, ReadonlyArray<TerBracket>>;
    ptkpTable: ReadonlyArray<PtkpRow>;
    pasal17Brackets: ReadonlyArray<Pasal17Bracket>;
  }
): CalcStepModel[] {
  return [...tickets]
    .sort((a, b) => a.order - b.order)
    .map((ticket) =>
      buildCalcStepModel({
        period,
        ticket,
        summary,
        employees,
        overtimeLogs,
        params,
        ...tables,
      })
    );
}

/**
 * Menghasilkan snapshot field mode baca untuk periode Demo (semua sesuai, tanpa menulis storage).
 */
export function buildDemoFieldStates(
  specs: ReadonlyArray<CalcFieldSpec>
): Record<string, PayrollFieldAttemptSnapshot> {
  const map: Record<string, PayrollFieldAttemptSnapshot> = {};
  for (const spec of specs) {
    map[spec.fieldId] = {
      fieldId: spec.fieldId,
      lastRaw: formatAnswerRaw(spec),
      attempts: 1,
      firstAttemptCorrect: true,
      status: "sesuai",
      isCorrect: true,
      hintOpened: false,
      supervisorCorrected: false,
    };
  }
  return map;
}
