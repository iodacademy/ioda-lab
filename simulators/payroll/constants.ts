import type { ProgramOption } from "./types";

export const SIMULATOR_ID = "payroll";
export const SIMULATOR_NAME = "Payroll, BPJS, dan PPh 21 TER";
export const ACADEMY_LABEL = "Academy of Human Capital Development";

export const META_STORAGE_KEY = "meta";
export const CASE_STORAGE_KEY_PREFIX = "case:";
export const SCHEMA_VERSION = 1;

export const COMPANY_INFO = {
  name: "PT Ioda Manufaktur Nusantara",
  code: "IMN-CKR",
  location: "Cikarang (Data Contoh)",
  role: "Payroll Officer",
} as const;

export const PROGRAM_OPTIONS: ReadonlyArray<ProgramOption> = [
  "Bootcamp",
  "WPB",
  "Kelas reguler",
  "Lainnya",
];

export const DEMO_LABELS = {
  statusPending: "Perlu ditinjau",
  statusDone: "Selesai, sudah ditinjau",
  action: "Tinjau",
  bannerTitle: "Mulai dari contoh terpandu.",
  bannerAction: "Buka contoh terpandu",
  workspaceAction: "Tinjau contoh terpandu",
  modeBadge: "Contoh terpandu",
} as const;

export const GUIDE_STEPS: ReadonlyArray<string> = [
  "Pilih periode di Payroll Run. Periode terbuka berurutan.",
  "Persiapan: cek data karyawan, kehadiran, lembur, dan baca SOP.",
  "Kerjakan setiap langkah hitung dari permintaan yang masuk. Kolom putih diisi sendiri.",
  "Ajukan approval dan tanggapi catatan approver.",
  "Kunci payroll, unduh slip gaji, register, dan file transfer.",
  "Kirim hasil ke Student Center, atau ulangi periode.",
];

export const PAYROLL_ROUTES = {
  entry: "/payroll",
  dashboard: "/payroll/beranda",
  payrollRun: "/payroll/payroll-run",
  workspaceStep: (caseId: string, step: string) =>
    `/payroll/payroll-run/${encodeURIComponent(caseId)}/${encodeURIComponent(step)}`,
} as const;
