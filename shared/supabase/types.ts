import type { AcademyCode } from "@/shared/ui";

/**
 * Tipe data tabel bersama Supabase.
 * Catatan: skema ini diselaraskan dengan revisi Draft PR #8 (`shared/tabel-bersama`)
 * dan Brief Proyek Ioda Lab, dan masih menunggu finalisasi Draft PR #8.
 */
export type SimulatorStatus = "aktif" | "draf" | "coming_soon";

export interface SimulatorRecord {
  id: string;
  nama: string;
  academy: string;
  url: string;
  status: SimulatorStatus;
  created_at: string;
}

export interface AdminProfileRecord {
  id: string;
  nama: string;
  allowed_simulators: string[];
  created_at: string;
}

export interface SettingRecord {
  id: string;
  simulator_id: string;
  nama_pengaturan: string;
  nilai: Record<string, unknown>;
  updated_at: string;
}

const VALID_SIMULATOR_STATUSES: ReadonlySet<SimulatorStatus> = new Set([
  "aktif",
  "draf",
  "coming_soon",
]);

export function normalizeSimulatorFolder(urlOrFolder: string): string {
  return urlOrFolder.trim().replace(/^\/+|\/+$/g, "");
}

export function normalizeSimulatorUrl(urlOrFolder: string): string {
  const folder = normalizeSimulatorFolder(urlOrFolder);
  return folder ? `/${folder}` : "/";
}

export function isSimulatorStatus(value: unknown): value is SimulatorStatus {
  return (
    typeof value === "string" &&
    VALID_SIMULATOR_STATUSES.has(value as SimulatorStatus)
  );
}

export function isSimulatorRecord(value: unknown): value is SimulatorRecord {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.nama === "string" &&
    typeof record.academy === "string" &&
    typeof record.url === "string" &&
    isSimulatorStatus(record.status) &&
    typeof record.created_at === "string"
  );
}

export function isAdminProfileRecord(
  value: unknown,
): value is AdminProfileRecord {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.nama === "string" &&
    Array.isArray(record.allowed_simulators) &&
    record.allowed_simulators.every((item) => typeof item === "string") &&
    typeof record.created_at === "string"
  );
}

const ACADEMY_BY_FOLDER: Readonly<Record<string, AcademyCode>> = {
  "legal-contract": "law",
  ldd: "law",
  "oss-perizinan": "law",
  ppic: "sco",
  "procure-to-pay": "sco",
  warehouse: "sco",
  payroll: "hcd",
  "talent-mapping": "hcd",
  "hris-sandbox": "hcd",
  "quality-regulatory": "qar",
  "dokumen-hse": "hse",
};

/**
 * Memetakan nama academy (atau folder simulator) ke kode token warna academy.
 */
export function resolveAcademyCode(
  academy: string,
  simulatorUrl?: string,
): AcademyCode {
  const normalized = academy.trim().toLowerCase();

  if (
    normalized === "law" ||
    normalized.includes("legal") ||
    normalized.includes("law")
  ) {
    return "law";
  }
  if (
    normalized === "sco" ||
    normalized.includes("supply chain") ||
    normalized.includes("operations")
  ) {
    return "sco";
  }
  if (
    normalized === "hcd" ||
    normalized.includes("human capital") ||
    normalized.includes("hr")
  ) {
    return "hcd";
  }
  if (
    normalized === "qar" ||
    normalized.includes("quality") ||
    normalized.includes("regulatory")
  ) {
    return "qar";
  }
  if (normalized === "hse" || normalized.includes("hse")) {
    return "hse";
  }

  if (simulatorUrl) {
    const folder = normalizeSimulatorFolder(simulatorUrl);
    if (folder in ACADEMY_BY_FOLDER) {
      return ACADEMY_BY_FOLDER[folder];
    }
  }

  return "law";
}

/**
 * Katalog 11 data contoh simulator sesuai ownership.json dan app/page.tsx.
 * Hanya dipakai pada mode pratinjau ketika env Supabase belum diisi;
 * struktur kolom masih menunggu finalisasi Draft PR #8 (`shared/tabel-bersama`).
 */
export const SAMPLE_SIMULATORS: ReadonlyArray<SimulatorRecord> = [
  {
    id: "sample-legal-contract",
    nama: "Legal Contract",
    academy: "Academy of Legal and Law",
    url: "/legal-contract",
    status: "draf",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-ldd",
    nama: "Legal Due Diligence Data Room",
    academy: "Academy of Legal and Law",
    url: "/ldd",
    status: "draf",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-oss-perizinan",
    nama: "OSS Perizinan",
    academy: "Academy of Legal and Law",
    url: "/oss-perizinan",
    status: "coming_soon",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-ppic",
    nama: "PPIC dan Demand Planning",
    academy: "Academy of Supply Chain and Operations",
    url: "/ppic",
    status: "draf",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-procure-to-pay",
    nama: "Procure-to-Pay",
    academy: "Academy of Supply Chain and Operations",
    url: "/procure-to-pay",
    status: "draf",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-warehouse",
    nama: "Warehouse Stock Accuracy dan Cycle Count",
    academy: "Academy of Supply Chain and Operations",
    url: "/warehouse",
    status: "coming_soon",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-payroll",
    nama: "Payroll, BPJS, dan PPh 21 TER",
    academy: "Academy of Human Capital Development",
    url: "/payroll",
    status: "aktif",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-talent-mapping",
    nama: "Talent Mapping dan Learning Development",
    academy: "Academy of Human Capital Development",
    url: "/talent-mapping",
    status: "draf",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-hris-sandbox",
    nama: "HRIS Practice Sandbox",
    academy: "Academy of Human Capital Development",
    url: "/hris-sandbox",
    status: "coming_soon",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-quality-regulatory",
    nama: "Quality and Regulatory",
    academy: "Academy of Quality and Regulatory",
    url: "/quality-regulatory",
    status: "draf",
    created_at: "2027-01-02T00:00:00.000Z",
  },
  {
    id: "sample-dokumen-hse",
    nama: "Dokumen HSE",
    academy: "Academy of HSE",
    url: "/dokumen-hse",
    status: "coming_soon",
    created_at: "2027-01-02T00:00:00.000Z",
  },
];
