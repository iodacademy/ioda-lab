/**
 * Pemetaan 13 lampiran dokumen memo dari Prototype Sejawat HR Payroll v6 (cases.js).
 * Setiap lampiran dipasangkan secara unik dengan (caseId, ticketCode) dan dirender
 * sebagai tampilan HTML/CSS di DocumentViewerModal tanpa library eksternal baru.
 *
 * Catatan: periode "demo" tidak memiliki lampiran memo khusus pada cases.js.
 */

import type { PayrollTicketAttachment } from "../types";

export const PAYROLL_ATTACHMENTS: ReadonlyArray<PayrollTicketAttachment> = [
  {
    caseId: "nov-2026-imn",
    ticketCode: "PAY-0411",
    filename: "Offering letter Rina Wulandari.pdf",
    kind: "pdf",
    caption: "Offering letter-nya aku lampirkan.",
  },
  {
    caseId: "nov-2026-imn",
    ticketCode: "PAY-0412",
    filename: "Timesheet lembur Produksi Nov.xlsx",
    kind: "xlsx",
    caption: "4 Nov: 3 jam. 11 Nov: 2 jam.",
  },
  {
    caseId: "des-2026-imn",
    ticketCode: "PAY-1201",
    filename: "Surat perintah lembur Engineering Des.pdf",
    kind: "pdf",
    caption: "SPL sudah saya tanda tangani.",
  },
  {
    caseId: "des-2026-imn",
    ticketCode: "PAY-1203",
    filename: "Riwayat penghasilan Jan-Nov 2026.xlsx",
    kind: "xlsx",
    caption:
      "Riwayat Januari sampai November aku lampirkan, termasuk THR di bulan Maret.",
  },
  {
    caseId: "jan-2027-imn",
    ticketCode: "PAY-0111",
    filename: "SK kenaikan gaji 2027.pdf",
    kind: "pdf",
    caption: "SK kenaikan gajinya aku lampirkan.",
  },
  {
    caseId: "jan-2027-imn",
    ticketCode: "PAY-0112",
    filename: "Timesheet lembur Gudang Jan.xlsx",
    kind: "xlsx",
    caption: "5 Jan: 3 jam. 6 Jan: 2 jam.",
  },
  {
    caseId: "jan-2027-imn",
    ticketCode: "PAY-0114",
    filename: "Formulir perubahan status PTKP Rina Wulandari.pdf",
    kind: "pdf",
    caption: "Formulir perubahan status dan buku nikahnya sudah diverifikasi.",
  },
  {
    caseId: "feb-2027-imn",
    ticketCode: "PAY-0211",
    filename: "Daftar penerima THR 2027.xlsx",
    kind: "xlsx",
    caption:
      "Fitri baru masuk 1 September 2026, jadi THR-nya dihitung proporsional.",
  },
  {
    caseId: "feb-2027-imn",
    ticketCode: "PAY-0212",
    filename: "Surat perintah lembur Maintenance Feb.pdf",
    kind: "pdf",
    caption: "SPL sudah saya tanda tangani.",
  },
  {
    caseId: "mar-2027-imn",
    ticketCode: "PAY-0311",
    filename: "Form resign Lina Marlina.pdf",
    kind: "pdf",
    caption: "Form resign dan serah terimanya sudah lengkap.",
  },
  {
    caseId: "mar-2027-imn",
    ticketCode: "PAY-0312",
    filename: "Surat perintah lembur Utility Mar.pdf",
    kind: "pdf",
    caption: "SPL sudah saya tanda tangani.",
  },
  {
    caseId: "des-2027-imn",
    ticketCode: "PAY-1211",
    filename: "Form resign Rudi Hermawan.pdf",
    kind: "pdf",
    caption: "Form resign dan form unpaid leave aku lampirkan.",
  },
  {
    caseId: "des-2027-imn",
    ticketCode: "PAY-1213",
    filename: "Riwayat penghasilan Jan-Nov 2027.xlsx",
    kind: "xlsx",
    caption:
      "Ini rekap bruto, iuran pensiun, dan PPh 21 yang sudah dipotong.",
  },
];

export function getAttachmentByKey(
  caseId: string,
  ticketCode: string
): PayrollTicketAttachment | undefined {
  return PAYROLL_ATTACHMENTS.find(
    (item) => item.caseId === caseId && item.ticketCode === ticketCode
  );
}
