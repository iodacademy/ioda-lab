export type ProgramOption = "Bootcamp" | "WPB" | "Kelas reguler" | "Lainnya";

export interface Participant {
  nama: string;
  program: ProgramOption;
  kelas: string;
}

export type PayrollTaxMethod = "TER" | "Pasal 17";

export type PayrollPeriodKind = "demo" | "case";

export interface PayrollPeriod {
  caseId: string;
  orderNo: number;
  kind: PayrollPeriodKind;
  displayName: string;
  title: string;
  periodLabel: string;
  team: string;
  processType: string;
  periodStart: string;
  periodEnd: string;
  workingDays: number;
  taxMethod: PayrollTaxMethod;
  payDate: string;
  payDateLabel: string;
  thrHolidayDate: string | null;
  thrHistoryMonth: number | null;
  unlockRequirement: string;
  theme: string;
  employeeCount: number;
  ticketCount: number;
  fieldCount: number;
  isGraded: boolean;
}

export type PayrollPeriodStatus = "open" | "locked" | "done";

export interface PayrollPeriodWithStatus extends PayrollPeriod {
  status: PayrollPeriodStatus;
  statusLabel: string;
}

export interface PayrollMetaState {
  schemaVersion: number;
  participant: Participant | null;
  demoReviewed: boolean;
  publishedCaseIds: string[];
  unlockedCaseIds: string[];
  submittedCaseIds: string[];
  lastCaseId: string | null;
  updatedAt: string | null;
}

export interface PayrollProgressSummary {
  totalPeriods: number;
  totalGradedCases: number;
  demoStatus: PayrollPeriodStatus;
  openCount: number;
  lockedCount: number;
  doneCount: number;
  gradedDoneCount: number;
  percentComplete: number;
  nextActionPeriod: PayrollPeriodWithStatus | null;
}

/* ---- Stage 3.1: Data konten & state workspace ---- */

export type PayrollStepSlug =
  | "persiapan"
  | "hitung-1"
  | "hitung-2"
  | "hitung-3"
  | "hitung-4"
  | "hitung-5"
  | "approval"
  | "publikasi";

export type PayrollStepKind = "prep" | "calc" | "approval" | "publish";

export type PayrollStepAccessStatus = "done" | "active" | "locked";

export type PayrollQuizKind = "Verifikasi SOP" | "Approval";

export type PayrollQuizOption = "A" | "B" | "C";

export type PayrollApprovalStatus = "draft" | "pending" | "approved";

export interface PayrollTicket {
  row: number;
  caseId: string;
  order: number;
  ticketCode: string;
  cycleStage: string;
  cycleDateLabel: string;
  title: string;
  instruction: string;
  sender: string;
  senderRole: string;
  openingMessage: string;
  hintPeer: string | null;
  hintSupervisor: string | null;
  hintRegulation: string;
  replyWhenCorrect: string | null;
  complaintSender: string | null;
  complaintMessage: string | null;
  worksheetColumns: string;
  fieldCount: number;
}

export interface PayrollQuizItem {
  row: number;
  caseId: string;
  kind: PayrollQuizKind;
  order: number;
  question: string;
  options: Record<PayrollQuizOption, string>;
  correctOption: PayrollQuizOption;
  explanationCorrect: string;
  wrongReasons: Record<PayrollQuizOption, string | null>;
}

export interface PayrollSopCard {
  row: number;
  caseId: string;
  order: number;
  title: string;
  formulas: ReadonlyArray<string>;
  examplePrompt: string;
  exampleSteps: ReadonlyArray<string>;
}

export interface PayrollPeriodSchedule {
  caseId: string;
  monthYearLabel: string;
  prepDay: string;
  cutoffDay: string;
  calcDays: readonly [string, string, string, string, string];
  approvalDay: string;
  publishDay: string;
  /** Urutan 9 tanggal siklus (persiapan, cut-off, hitung 1–5, approval, publikasi) sesuai Prototype v6 cases.js. */
  dates: readonly [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
}

export type PayrollFieldStatus =
  | "belum"
  | "sesuai"
  | "tidak_sesuai"
  | "dikoreksi";

export interface PayrollFieldAttemptSnapshot {
  fieldId: string;
  lastRaw: string;
  attempts: number;
  firstAttemptCorrect: boolean | null;
  status: PayrollFieldStatus;
  isCorrect: boolean;
  hintOpened: boolean;
  supervisorCorrected: boolean;
}

export type PayrollInboxTag =
  | "memo"
  | "konfirmasi"
  | "keluhan"
  | "koreksi"
  | "approval"
  | "sistem";

export interface PayrollInboxMessage {
  id: string;
  sender: string;
  senderRole: string;
  timestampLabel: string;
  tag: PayrollInboxTag;
  ticketCode: string | null;
  lines: string[];
  read: boolean;
}

export type PayrollActivityEventType =
  | "check_answer"
  | "cell_status_change"
  | "open_tips"
  | "open_hint"
  | "save_progress"
  | "supervisor_correction"
  | "submit_approval"
  | "answer_approval_note"
  | "approve_payroll";

export interface PayrollActivityEvent {
  id: string;
  type: PayrollActivityEventType;
  timestampLabel: string;
  actor: string;
  description: string;
}

export type PayrollAttachmentKind = "pdf" | "xlsx";

export interface PayrollTicketAttachment {
  caseId: string;
  ticketCode: string;
  filename: string;
  kind: PayrollAttachmentKind;
  caption: string;
}

export interface PayrollCaseState {
  schemaVersion: number;
  caseId: string;
  started: boolean;
  currentStage: number;
  sopRead: boolean;
  sopQuizAnswers: Record<number, PayrollQuizOption>;
  approvalQuizAnswers: Record<number, PayrollQuizOption>;
  approvalStatus: PayrollApprovalStatus;
  completedTicketCodes: string[];
  correctedCountsByTicket: Record<string, number>;
  fields: Record<string, PayrollFieldAttemptSnapshot>;
  tipsOpenedByTicket: Record<string, boolean>;
  hintsOpenedCount: number;
  tipsOpenedCount: number;
  selectedEmpId: string | null;
  inbox: PayrollInboxMessage[];
  events: PayrollActivityEvent[];
  published: boolean;
  submitted: boolean;
  updatedAt: string | null;
}

export interface PayrollWorkspaceStep {
  index: number;
  slug: PayrollStepSlug;
  kind: PayrollStepKind;
  label: string;
  shortLabel: string;
  dayOfMonth: string;
  dateLabel: string;
  ticketCode: string | null;
  ticket: PayrollTicket | null;
}

export interface PayrollActivityItem {
  timestampLabel: string;
  actor: string;
  description: string;
}
