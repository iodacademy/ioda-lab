/**
 * Builder pesan Kotak Masuk deterministik untuk Simulator Payroll (PR 2).
 * Seluruh pesan berasal dari data tiket workbook ("Tiket"), Prototype v6 (app.js),
 * serta daftar koreksi aktual dari penyimpanan langkah peserta.
 *
 * Setiap pesan memiliki `id` deterministik sehingga penambahan melalui
 * `appendInboxMessages()` selalu idempoten (tidak duplikat saat render ulang).
 */

import { formatAnswerDisplay, type CalcFieldSpec } from "./calc-fields";
import type { PayrollWorkspaceContent } from "./content";
import { formatLongDateId } from "./format";
import type { PayrollInboxMessage, PayrollTicket } from "./types";

function atTime(dateLabel: string | undefined, time: string): string {
  return dateLabel ? `${dateLabel} ${time}` : time;
}

export function buildMemoMessage(
  caseId: string,
  ticket: PayrollTicket,
  dateLabel: string | undefined
): PayrollInboxMessage {
  return {
    id: `memo:${caseId}:${ticket.ticketCode}`,
    sender: ticket.sender,
    senderRole: ticket.senderRole,
    timestampLabel: atTime(dateLabel, "08.30"),
    tag: "memo",
    ticketCode: ticket.ticketCode,
    lines: [ticket.openingMessage],
    read: caseId === "demo",
  };
}

export function buildConfirmationMessage(
  caseId: string,
  ticket: PayrollTicket,
  dateLabel: string | undefined
): PayrollInboxMessage {
  return {
    id: `reply:${caseId}:${ticket.ticketCode}`,
    sender: ticket.sender,
    senderRole: ticket.senderRole,
    timestampLabel: atTime(dateLabel, "13.40"),
    tag: "konfirmasi",
    ticketCode: ticket.ticketCode,
    lines: [
      ticket.replyWhenCorrect ??
        "Sudah saya cek, angkanya sesuai. Terima kasih.",
    ],
    read: caseId === "demo",
  };
}

export function buildComplaintMessage(
  caseId: string,
  ticket: PayrollTicket,
  dateLabel: string | undefined
): PayrollInboxMessage | null {
  if (!ticket.complaintMessage) return null;
  return {
    id: `complaint:${caseId}:${ticket.ticketCode}`,
    sender: ticket.complaintSender ?? ticket.sender,
    senderRole: ticket.complaintSender ? "Pihak terdampak" : ticket.senderRole,
    timestampLabel: atTime(dateLabel, "13.50"),
    tag: "keluhan",
    ticketCode: ticket.ticketCode,
    lines: [ticket.complaintMessage],
    read: false,
  };
}

export function buildCorrectionMessage(
  caseId: string,
  ticket: PayrollTicket,
  correctedSpecs: ReadonlyArray<CalcFieldSpec>,
  dateLabel: string | undefined
): PayrollInboxMessage {
  const details = correctedSpecs.map(
    (spec) =>
      `${spec.label} (${spec.employeeName}): ${formatAnswerDisplay(spec)}`
  );
  return {
    id: `correction:${caseId}:${ticket.ticketCode}`,
    sender: "Bu Ratna",
    senderRole: "Payroll Supervisor",
    timestampLabel: atTime(dateLabel, "14.05"),
    tag: "koreksi",
    ticketCode: ticket.ticketCode,
    lines: [
      `Ada ${correctedSpecs.length} kolom pada ${ticket.ticketCode} (${ticket.title}) yang perlu saya koreksi sebelum masuk langkah berikutnya:`,
      ...details,
      "Nilai benar sudah dimasukkan ke sistem agar perhitungan berikutnya akurat. Status percobaan pertama pada laporan akhir tetap tercatat.",
    ],
    read: false,
  };
}

export function buildApprovalSubmittedMessages(
  content: PayrollWorkspaceContent
): PayrollInboxMessage[] {
  const { period, steps, approvalQuizzes } = content;
  const dateLabel = steps[6]?.dateLabel;
  return [
    {
      id: `approval:submit:${period.caseId}`,
      sender: "Ioda Payroll",
      senderRole: "Notifikasi sistem",
      timestampLabel: atTime(dateLabel, "10.30"),
      tag: "sistem",
      ticketCode: null,
      lines: [
        `Pengajuan approval payroll ${period.periodLabel} dikirim ke Bu Ratna.`,
      ],
      read: false,
    },
    {
      id: `approval:pending:${period.caseId}`,
      sender: "Bu Ratna",
      senderRole: "Payroll Supervisor",
      timestampLabel: atTime(dateLabel, "11.00"),
      tag: "approval",
      ticketCode: null,
      lines: [
        `Saya sudah lihat register-nya. Ada ${approvalQuizzes.length} catatan yang perlu kamu tanggapi di halaman approval sebelum saya setujui.`,
      ],
      read: false,
    },
  ];
}

export function buildApprovalApprovedMessage(
  content: PayrollWorkspaceContent
): PayrollInboxMessage {
  const { period, steps } = content;
  const dateLabel = steps[6]?.dateLabel;
  return {
    id: `approval:approved:${period.caseId}`,
    sender: "Bu Ratna",
    senderRole: "Payroll Supervisor",
    timestampLabel: atTime(dateLabel, "15.10"),
    tag: "approval",
    ticketCode: null,
    lines: [
      `Payroll ${period.periodLabel} sudah saya setujui. Silakan dipublikasikan dan kirim file transfer ke Finance.`,
    ],
    read: false,
  };
}

/**
 * Notifikasi Sistem dan Tim Finance saat peserta mengunci dan memublikasikan payroll (QA-15).
 */
export function buildPublishMessages(
  content: PayrollWorkspaceContent
): PayrollInboxMessage[] {
  const { period, steps } = content;
  const dateLabel = steps[7]?.dateLabel;
  return [
    {
      id: `publish:system:${period.caseId}`,
      sender: "Ioda Payroll",
      senderRole: "Notifikasi sistem",
      timestampLabel: atTime(dateLabel, "08.00"),
      tag: "sistem",
      ticketCode: null,
      lines: [
        `Payroll ${period.periodLabel} dikunci. Slip gaji terbit untuk ${period.employeeCount} karyawan.`,
      ],
      read: false,
    },
    {
      id: `publish:finance:${period.caseId}`,
      sender: "Tim Finance",
      senderRole: "Finance",
      timestampLabel: atTime(dateLabel, "09.00"),
      tag: "sistem",
      ticketCode: null,
      lines: [
        `File transfer gaji ${period.periodLabel} sudah kami terima. Pembayaran dijadwalkan ${formatLongDateId(period.payDate)}.`,
      ],
      read: false,
    },
  ];
}

/**
 * Daftar pesan contoh read-only untuk periode Demo (mengikuti Prototype v6 app.js:63–69).
 */
export function buildDemoInbox(
  content: PayrollWorkspaceContent
): PayrollInboxMessage[] {
  const { period, steps, tickets } = content;
  const messages: PayrollInboxMessage[] = [
    {
      id: "demo:intro",
      sender: "Bu Ratna",
      senderRole: "Payroll Supervisor",
      timestampLabel: atTime(steps[0]?.dateLabel, "08.00"),
      tag: "sistem",
      ticketCode: null,
      lines: [
        `Payroll tim ${period.team} ${period.periodLabel} sudah siap diproses. Ini contoh yang sudah selesai dikerjakan, jadi semua isian sudah benar.`,
      ],
      read: true,
    },
  ];

  tickets.forEach((ticket, i) => {
    const stepDate = steps[i + 1]?.dateLabel;
    messages.push(
      buildMemoMessage(period.caseId, ticket, stepDate),
      buildConfirmationMessage(period.caseId, ticket, stepDate)
    );
  });

  messages.push(
    {
      ...buildApprovalApprovedMessage(content),
      id: "demo:approved",
      read: true,
    },
    {
      id: "demo:finance",
      sender: "Tim Finance",
      senderRole: "Finance",
      timestampLabel: atTime(steps[7]?.dateLabel, "09.00"),
      tag: "sistem",
      ticketCode: null,
      lines: [
        `File transfer gaji sudah kami terima dan dijadwalkan untuk ${formatLongDateId(period.payDate)}.`,
      ],
      read: true,
    }
  );

  return messages;
}
