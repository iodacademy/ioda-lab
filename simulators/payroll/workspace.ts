/**
 * Helper workspace 8 langkah, nomor dokumen, status langkah, dan jejak aktivitas
 * untuk Simulator Payroll (Stage 3.1).
 *
 * Seluruh data diambil dari sumber yang sudah tervalidasi:
 *   - `cases.ts` (periode, periodStart, payDate, thrHistoryMonth, employeeCount)
 *   - `tickets.ts` (35 tiket dari sheet "Tiket", keyed `(caseId, ticketCode)`)
 *   - `schedule.ts` (9 tanggal siklus dari Prototype v6 cases.js)
 */

import { getScheduleByCase } from "./data/schedule";
import { getTicketsByCase } from "./data/tickets";
import { createDefaultCaseState } from "./case-storage";
import type {
  PayrollActivityItem,
  PayrollCaseState,
  PayrollPeriod,
  PayrollPeriodSchedule,
  PayrollStepAccessStatus,
  PayrollStepSlug,
  PayrollTicket,
  PayrollTicketAttachment,
  PayrollWorkspaceStep,
} from "./types";

export const WORKSPACE_STEP_SLUGS: ReadonlyArray<PayrollStepSlug> = [
  "persiapan",
  "hitung-1",
  "hitung-2",
  "hitung-3",
  "hitung-4",
  "hitung-5",
  "approval",
  "publikasi",
];

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export interface PayrollCalendarEntry {
  key: string;
  dayOfMonth: string;
  dateLabel: string;
  label: string;
  stepSlug: PayrollStepSlug | null;
}

/**
 * Key React stabil dan ber-namespace untuk panel langkah hitung agar tidak bertabrakan
 * dengan elemen saudara lain di dalam WorkspaceShell (mis. DocumentViewerModal).
 */
export function buildCalcStepKey(caseId: string, ticketCode: string): string {
  return `calc-step:${caseId}:${ticketCode}`;
}

/**
 * Key React stabil dan ber-namespace untuk DocumentViewerModal.
 * Menyertakan `filename` agar tetap unik apabila satu tiket memiliki lebih dari satu lampiran.
 */
export function buildDocumentViewerKey(
  attachment: Pick<
    PayrollTicketAttachment,
    "caseId" | "ticketCode" | "filename"
  > | null
): string {
  if (!attachment) return "doc-viewer:closed";
  return `doc-viewer:${attachment.caseId}:${attachment.ticketCode}:${attachment.filename}`;
}

/**
 * Mengambil slug langkah dari indeks 0–7. Melempar RangeError jika di luar rentang.
 */
export function getStepSlugByIndex(index: number): PayrollStepSlug {
  const slug = WORKSPACE_STEP_SLUGS[index];
  if (!slug) {
    throw new RangeError(`Indeks langkah tidak valid (harus 0–7): ${index}`);
  }
  return slug;
}

/**
 * Mengambil indeks langkah (0–7) dari slug URL. Mengembalikan -1 jika tidak dikenal.
 */
export function getStepIndexBySlug(slug: string): number {
  return WORKSPACE_STEP_SLUGS.indexOf(slug as PayrollStepSlug);
}

/**
 * Membentuk nomor dokumen resmi periode sesuai Prototype v6 app.js:34:
 *   PR/<YYYY>/<MM>/<QA-01 untuk demo | PRD-01 untuk kasus latihan>
 */
export function buildDocumentNumber(period: PayrollPeriod): string {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(period.periodStart);
  if (!match) {
    throw new RangeError(
      `periodStart tidak valid untuk nomor dokumen "${period.caseId}": "${period.periodStart}"`
    );
  }
  const year = match[1];
  const month = match[2];
  const suffix = period.kind === "demo" ? "QA-01" : "PRD-01";
  return `PR/${year}/${month}/${suffix}`;
}

function getShortMonthLabel(period: PayrollPeriod): string {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(period.periodStart);
  if (!match) return period.periodLabel.slice(0, 3);
  const monthIdx = Number(match[2]) - 1;
  return SHORT_MONTHS_ID[monthIdx] ?? period.periodLabel.slice(0, 3);
}

/**
 * Memetakan label pendek tiap langkah hitung agar konsisten lintas 7 periode
 * tanpa menyamakan nama ketika struktur periode berbeda (mis. THR Feb 2027,
 * Neto & PPh 21 Desember pada Des 2026 & Des 2027).
 */
export function getShortTicketLabel(ticket: PayrollTicket): string {
  const stage = ticket.cycleStage.trim();
  const title = ticket.title.trim();

  if (stage === "Upah") return "Upah dan kehadiran";
  if (stage === "THR") return "THR";
  if (stage === "Lembur") return "Lembur";
  if (stage === "BPJS") return "Iuran BPJS";
  if (stage === "Neto setahun" || stage === "Neto") return "Neto setahun";
  if (stage === "PPh 21 Desember" || title === "PPh 21 Desember") {
    return "PPh 21 Desember";
  }
  if (stage === "PPh 21") return "PPh 21";
  if (stage === "Cut-off" || stage === "Take Home Pay") return "Take Home Pay";
  return title;
}

/**
 * Membentuk tepat 8 langkah workspace untuk satu periode berdasarkan data tiket
 * dan jadwal periode tersebut. Melempar RangeError jika tiket ≠ 5 atau jadwal hilang.
 */
export function buildWorkspaceSteps(
  period: PayrollPeriod,
  customTickets?: ReadonlyArray<PayrollTicket>,
  customSchedule?: PayrollPeriodSchedule
): PayrollWorkspaceStep[] {
  const tickets = customTickets
    ? [...customTickets]
        .filter((ticket) => ticket.caseId === period.caseId)
        .sort((a, b) => a.order - b.order)
    : getTicketsByCase(period.caseId);

  if (tickets.length !== 5) {
    throw new RangeError(
      `Periode "${period.caseId}" harus memiliki tepat 5 tiket hitung, ditemukan: ${tickets.length}.`
    );
  }

  const schedule = customSchedule ?? getScheduleByCase(period.caseId);
  if (!schedule) {
    throw new RangeError(
      `Jadwal siklus tidak ditemukan untuk periode "${period.caseId}".`
    );
  }

  const mon3 = getShortMonthLabel(period);

  const prepStep: PayrollWorkspaceStep = {
    index: 0,
    slug: "persiapan",
    kind: "prep",
    label: "Persiapan",
    shortLabel: "Persiapan",
    dayOfMonth: schedule.prepDay,
    dateLabel: `${schedule.prepDay} ${mon3}`,
    ticketCode: null,
    ticket: null,
  };

  const calcSteps: PayrollWorkspaceStep[] = tickets.map((ticket, i) => {
    const shortLabel = getShortTicketLabel(ticket);
    const day = schedule.calcDays[i];
    return {
      index: i + 1,
      slug: getStepSlugByIndex(i + 1),
      kind: "calc",
      label: shortLabel,
      shortLabel,
      dayOfMonth: day,
      dateLabel: `${day} ${mon3}`,
      ticketCode: ticket.ticketCode,
      ticket,
    };
  });

  const approvalStep: PayrollWorkspaceStep = {
    index: 6,
    slug: "approval",
    kind: "approval",
    label: "Review dan approval",
    shortLabel: "Review dan approval",
    dayOfMonth: schedule.approvalDay,
    dateLabel: `${schedule.approvalDay} ${mon3}`,
    ticketCode: null,
    ticket: null,
  };

  const publishStep: PayrollWorkspaceStep = {
    index: 7,
    slug: "publikasi",
    kind: "publish",
    label: "Publikasi",
    shortLabel: "Publikasi",
    dayOfMonth: schedule.publishDay,
    dateLabel: `${schedule.publishDay} ${mon3}`,
    ticketCode: null,
    ticket: null,
  };

  return [prepStep, ...calcSteps, approvalStep, publishStep];
}

/**
 * Menentukan status akses satu langkah (0–7).
 * - Demo: semua 8 langkah dapat ditinjau (mode baca).
 * - Kasus latihan: terbuka berurutan berdasarkan `caseState.currentStage`.
 */
export function getStepAccessStatus(
  stepIndex: number,
  caseState: PayrollCaseState,
  isDemoPeriod: boolean
): PayrollStepAccessStatus {
  if (stepIndex < 0 || stepIndex > 7) {
    throw new RangeError(`Indeks langkah tidak valid (0–7): ${stepIndex}`);
  }
  if (isDemoPeriod) {
    return "done";
  }
  if (caseState.published) {
    return "done";
  }
  if (stepIndex < caseState.currentStage) {
    return "done";
  }
  if (stepIndex === caseState.currentStage) {
    return "active";
  }
  return "locked";
}

/**
 * Memeriksa kelengkapan langkah Persiapan sebelum masuk langkah hitung 1:
 * SOP wajib dibuka dan seluruh pertanyaan Verifikasi SOP wajib dijawab.
 */
export function isPreparationComplete(
  caseState: PayrollCaseState,
  sopQuizCount: number
): boolean {
  if (!caseState.sopRead) return false;
  return Object.keys(caseState.sopQuizAnswers).length >= sopQuizCount;
}

/**
 * Membentuk daftar 9 item Kalender Payroll periode aktif (untuk Beranda Stage 3.3).
 */
export function buildPeriodCalendarEntries(
  period: PayrollPeriod,
  customTickets?: ReadonlyArray<PayrollTicket>,
  customSchedule?: PayrollPeriodSchedule
): PayrollCalendarEntry[] {
  const schedule = customSchedule ?? getScheduleByCase(period.caseId);
  if (!schedule) {
    throw new RangeError(
      `Jadwal siklus tidak ditemukan untuk periode "${period.caseId}".`
    );
  }
  const steps = buildWorkspaceSteps(period, customTickets, schedule);
  const mon3 = getShortMonthLabel(period);

  return [
    {
      key: `${period.caseId}:prep`,
      dayOfMonth: schedule.prepDay,
      dateLabel: `${schedule.prepDay} ${mon3}`,
      label: "Persiapan",
      stepSlug: "persiapan",
    },
    {
      key: `${period.caseId}:cutoff`,
      dayOfMonth: schedule.cutoffDay,
      dateLabel: `${schedule.cutoffDay} ${mon3}`,
      label: "Cut-off input data",
      stepSlug: null,
    },
    ...steps.slice(1).map((step) => ({
      key: `${period.caseId}:${step.slug}`,
      dayOfMonth: step.dayOfMonth,
      dateLabel: step.dateLabel,
      label: step.label,
      stepSlug: step.slug,
    })),
  ];
}

/**
 * Membentuk state simulasi selesai (hanya baca di memori, TIDAK ditulis ke localStorage)
 * untuk menampilkan jejak audit lengkap pada mode Demo sesuai Prototype v6 app.js:36–43.
 */
export function createDemoActivityState(
  caseId: string,
  tickets: ReadonlyArray<PayrollTicket>
): PayrollCaseState {
  const base = createDefaultCaseState(caseId);
  return {
    ...base,
    started: true,
    currentStage: 7,
    sopRead: true,
    completedTicketCodes: tickets.map((ticket) => ticket.ticketCode),
    approvalStatus: "approved",
    published: true,
  };
}

/**
 * Membentuk jejak aktivitas otomatis (terbaru di atas) sesuai Prototype v6 app.js:36–44.
 */
export function buildActivityLog(
  period: PayrollPeriod,
  participantName: string,
  caseState: PayrollCaseState,
  steps: ReadonlyArray<PayrollWorkspaceStep>
): PayrollActivityItem[] {
  const docNo = buildDocumentNumber(period);
  const actorName = participantName.trim() || "Payroll Officer";
  const at = (index: number, time: string): string => {
    const safeStep = steps[Math.min(Math.max(index, 0), steps.length - 1)];
    return `${safeStep?.dateLabel ?? period.periodLabel} ${time}`;
  };

  const entries: PayrollActivityItem[] = [
    {
      timestampLabel: at(0, "08.00"),
      actor: "Sistem",
      description: `Payroll Run ${docNo} dibuat dari jadwal payroll bulanan.`,
    },
  ];

  if (caseState.started) {
    entries.push({
      timestampLabel: at(0, "08.05"),
      actor: actorName,
      description: "Membuka Payroll Run dan memulai persiapan.",
    });
  }

  if (caseState.currentStage > 0) {
    entries.push({
      timestampLabel: at(0, "10.15"),
      actor: actorName,
      description: "Checklist persiapan dan verifikasi SOP selesai.",
    });
  }

  for (let i = 1; i <= 5; i += 1) {
    const step = steps[i];
    if (!step?.ticketCode) continue;
    if (caseState.completedTicketCodes.includes(step.ticketCode)) {
      entries.push({
        timestampLabel: at(i, "13.30"),
        actor: actorName,
        description: `${step.ticketCode} ${step.shortLabel} disimpan.`,
      });
      const correctedCount =
        caseState.correctedCountsByTicket[step.ticketCode] ?? 0;
      if (correctedCount > 0) {
        entries.push({
          timestampLabel: at(i, "14.05"),
          actor: "Bu Ratna",
          description: `${correctedCount} kolom pada ${step.ticketCode} dikoreksi.`,
        });
      }
    }
  }

  if (caseState.approvalStatus !== "draft") {
    entries.push({
      timestampLabel: at(6, "10.30"),
      actor: actorName,
      description: "Payroll diajukan untuk approval ke Bu Ratna.",
    });
  }

  if (caseState.approvalStatus === "approved") {
    entries.push({
      timestampLabel: at(6, "15.10"),
      actor: "Bu Ratna",
      description: "Payroll disetujui.",
    });
  }

  if (caseState.published) {
    entries.push(
      {
        timestampLabel: at(7, "08.00"),
        actor: "Sistem",
        description: `Payroll dikunci. Slip gaji terbit untuk ${period.employeeCount} karyawan.`,
      },
      {
        timestampLabel: at(7, "09.00"),
        actor: "Finance",
        description: "File transfer bank diterima.",
      }
    );
  }

  // Gabungkan event eksplisit (pemeriksaan, status sel, buka rincian/tips, approval, dll.)
  // yang sudah dideduplikasi di caseState.events.
  for (const evt of caseState.events) {
    entries.push({
      timestampLabel: evt.timestampLabel,
      actor: evt.actor,
      description: evt.description,
    });
  }

  return entries.reverse();
}
