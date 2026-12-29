import { PAYROLL_ROUTES } from "../constants";
import { PAYROLL_PERIODS } from "./cases";

export type DemoTourDrawerKind = "sop" | "inbox" | null;

export interface DemoTourStep {
  /** Nomor langkah 1–21 (berurutan). */
  number: number;
  /** Indeks array 0–20. */
  index: number;
  title: string;
  description: string;
  /** Route Next.js yang harus aktif pada langkah ini. */
  route: string;
  /** Selector DOM elemen yang disorot oleh spotlight. */
  targetSelector: string;
  /** Drawer yang dibuka otomatis selama langkah ini aktif (SOP / Kotak masuk). */
  drawer: DemoTourDrawerKind;
  /** Buka otomatis elemen `<details>` Langkah kerja dan dasar aturan. */
  expandTips?: boolean;
}

/**
 * Mengembalikan route Persiapan Kasus 1 dari `PAYROLL_PERIODS` (bukan hardcode ID)
 * agar `DemoTourProvider` dan `WorkspaceClient.handleFinishDemo` memakai sumber yang sama.
 */
export function resolvePostDemoRoute(): string {
  const demo = PAYROLL_PERIODS.find((item) => item.kind === "demo");
  const nextPeriod = demo
    ? PAYROLL_PERIODS.find((item) => item.orderNo === demo.orderNo + 1) ?? null
    : null;
  return nextPeriod
    ? PAYROLL_ROUTES.workspaceStep(nextPeriod.caseId, "persiapan")
    : PAYROLL_ROUTES.payrollRun;
}

/**
 * Definisi tepat 21 langkah Tur contoh terpandu (Demo) berdasarkan
 * Prototype v6 (app.js:460–481) dan PRD revisi 3.1 (L212–L223, QA-04).
 *
 * Adaptasi arsitektur website:
 * - Langkah 2 disesuaikan menjadi navigasi horizontal ("Navigasi atas berisi...")
 *   dengan istilah peran "Payroll Officer" sesuai PRD 3.1.
 * - Langkah 8 (SOP) dan 16 (Kotak masuk) membuka SideDrawer di dalam workspace Demo.
 * - Langkah 21 mengarahkan ke daftar Payroll Run tanpa otomatis menandai `demoReviewed`;
 *   `applyFinishDemoToMeta()` baru dipanggil saat tombol "Buka Payroll November 2026" ditekan.
 */
export const DEMO_TOUR_STEPS: ReadonlyArray<DemoTourStep> = [
  {
    number: 1,
    index: 0,
    title: "Simulator Ioda Lab",
    description:
      "Bingkai luar menandakan Anda sedang berada di simulator kerja Ioda Academy, Academy of Human Capital Development. Di dalamnya berjalan Sejawat HR, sistem payroll latihan yang tampil seperti aplikasi perusahaan. Semua karyawan dan angkanya adalah Data Contoh.",
    route: PAYROLL_ROUTES.payrollRun,
    targetSelector: ".ioda-page-header",
    drawer: null,
  },
  {
    number: 2,
    index: 1,
    title: "Menu modul",
    description:
      "Navigasi atas berisi modul yang dipakai Payroll Officer sehari-hari: Beranda, Payroll Run, Kotak masuk, Karyawan, Kehadiran dan lembur, serta menu Lainnya (Kebijakan dan SOP, Laporan, Aktivitas, dan Panduan).",
    route: PAYROLL_ROUTES.payrollRun,
    targetSelector: '[data-tour="payroll-nav"]',
    drawer: null,
  },
  {
    number: 3,
    index: 2,
    title: "Daftar Payroll Run",
    description:
      "Setiap baris adalah satu periode gaji. Periode terbuka berurutan setiap bulan: contoh ini dulu, lalu November 2026 sampai Desember 2027. Ada 6 periode latihan.",
    route: PAYROLL_ROUTES.payrollRun,
    targetSelector: '[data-tour="run-row-demo"]',
    drawer: null,
  },
  {
    number: 4,
    index: 3,
    title: "Header Payroll Run",
    description:
      "Header menampilkan nomor dokumen, status periode (Draft, Menunggu approval, Disetujui, Dipublikasikan), dan tanggal bayar. Tombol Aktivitas membuka jejak audit siapa melakukan apa dan kapan.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "persiapan"),
    targetSelector: '[data-tour="workspace-header"]',
    drawer: null,
  },
  {
    number: 5,
    index: 4,
    title: "Alur proses",
    description:
      "Payroll diproses dalam 8 langkah berurutan, masing-masing dengan tanggal jadwalnya. Langkah berikutnya terbuka setelah langkah sebelumnya disimpan.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "persiapan"),
    targetSelector: '[data-tour="workspace-stepper"]',
    drawer: null,
  },
  {
    number: 6,
    index: 5,
    title: "Checklist persiapan",
    description:
      "Sebelum memproses, periksa perubahan data karyawan, kehadiran dan lembur, lalu baca Kebijakan dan SOP periode ini.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "persiapan"),
    targetSelector: '[data-tour="prep-checklist"]',
    drawer: null,
  },
  {
    number: 7,
    index: 6,
    title: "Verifikasi pemahaman SOP",
    description:
      "Beberapa pertanyaan singkat untuk memastikan aturan sudah dipahami. Setiap jawaban langsung diberi pembahasan. Bagian ini tidak memengaruhi akurasi input.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "persiapan"),
    targetSelector: '[data-tour="prep-quiz"]',
    drawer: null,
  },
  {
    number: 8,
    index: 7,
    title: "Kebijakan dan SOP",
    description:
      "Rumus ditulis per baris: nama komponen di kiri, persamaannya di kanan. Kotak contoh berisi contoh hitung dengan angka.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "persiapan"),
    targetSelector: '[data-tour="sop-drawer-content"]',
    drawer: "sop",
  },
  {
    number: 9,
    index: 8,
    title: "Permintaan kerja",
    description:
      "Setiap langkah dimulai dari permintaan rekan kerja atau atasan, lengkap dengan dokumen pendukung. Permintaan yang sama juga masuk ke Kotak masuk.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-memo"]',
    drawer: null,
  },
  {
    number: 10,
    index: 9,
    title: "Data acuan",
    description:
      "Angka yang dibutuhkan untuk menghitung, seperti hari kerja periode dan catatan karyawan. Di langkah lain ada tombol Tabel TER, timesheet, atau riwayat penghasilan.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-refs"]',
    drawer: null,
  },
  {
    number: 11,
    index: 10,
    title: "Tabel input",
    description:
      "Kolom abu-abu adalah data dari sistem. Kolom putih diisi hasil hitungan Anda, satu baris per karyawan. Tekan Enter untuk validasi. Legenda di bawah tabel menjelaskan arti warna kolom.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-grid"]',
    drawer: null,
  },
  {
    number: 12,
    index: 11,
    title: "Status validasi",
    description:
      "Kolom hijau berarti sesuai. Merah berarti tidak sesuai, dan setelah 3 kali muncul tautan Lihat rincian perhitungan berisi rumus, langkah per baris, dan hasil yang benar.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-first-input"]',
    drawer: null,
  },
  {
    number: 13,
    index: 12,
    title: "Langkah kerja",
    description:
      "Panduan singkat dan dasar aturan untuk langkah ini. Bisa dibuka kapan saja.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-tips"]',
    drawer: null,
    expandTips: true,
  },
  {
    number: 14,
    index: 13,
    title: "Pratinjau slip gaji",
    description:
      "Slip gaji terisi otomatis setiap kali kolom yang terkait valid. Pilih nama karyawan untuk berpindah slip.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-slip-preview"]',
    drawer: null,
  },
  {
    number: 15,
    index: 14,
    title: "Simpan dan lanjutkan",
    description:
      "Langkah bisa disimpan setelah semua kolom terisi. Jika masih ada yang tidak sesuai, pengirim permintaan akan menanggapi dan supervisor mengoreksi angkanya.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="calc-action-bar"]',
    drawer: null,
  },
  {
    number: 16,
    index: 15,
    title: "Kotak masuk",
    description:
      "Pesan dikelompokkan per pengirim: atasan, rekan HR, user departemen lain, Finance, Tax, dan karyawan. Tanggapan atas pekerjaan Anda juga masuk ke sini.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "hitung-1"),
    targetSelector: '[data-tour="inbox-drawer-content"]',
    drawer: "inbox",
  },
  {
    number: 17,
    index: 16,
    title: "Payroll register",
    description:
      "Rekap seluruh karyawan sebelum diajukan. Periksa total bruto, potongan, dan Take Home Pay.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "approval"),
    targetSelector: '[data-tour="approval-register"]',
    drawer: null,
  },
  {
    number: 18,
    index: 17,
    title: "Approval",
    description:
      "Payroll diajukan ke Payroll Supervisor. Approver bisa memberi catatan yang harus ditanggapi, dan setiap tanggapan diberi pembahasan.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "approval"),
    targetSelector: '[data-tour="approval-notes"]',
    drawer: null,
  },
  {
    number: 19,
    index: 18,
    title: "Publikasi dan dokumen",
    description:
      "Setelah dikunci, slip gaji PDF, payroll register Excel, dan file transfer bank CSV bisa diunduh.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "publikasi"),
    targetSelector: '[data-tour="publish-output"]',
    drawer: null,
  },
  {
    number: 20,
    index: 19,
    title: "Ringkasan latihan",
    description:
      "Akurasi input pertama adalah nilai resmi yang dikirim ke Student Center, beserta catatan kolom yang keliru.",
    route: PAYROLL_ROUTES.workspaceStep("demo", "publikasi"),
    targetSelector: '[data-tour="publish-summary"]',
    drawer: null,
  },
  {
    number: 21,
    index: 20,
    title: "Giliran Anda",
    description:
      "Contoh selesai. Tekan Buka Payroll November 2026 untuk menandai contoh sudah ditinjau dan membuka periode tim Produksi dan Gudang.",
    route: PAYROLL_ROUTES.payrollRun,
    targetSelector: '[data-tour="run-row-nov-2026-imn"]',
    drawer: null,
  },
];

export const DEMO_TOUR_TOTAL_STEPS = DEMO_TOUR_STEPS.length;

export function getDemoTourFinishLabel(): string {
  const demo = PAYROLL_PERIODS.find((item) => item.kind === "demo");
  const nextPeriod = demo
    ? PAYROLL_PERIODS.find((item) => item.orderNo === demo.orderNo + 1) ?? null
    : null;
  return nextPeriod
    ? `Buka Payroll ${nextPeriod.periodLabel}`
    : "Kembali ke Payroll Run";
}
