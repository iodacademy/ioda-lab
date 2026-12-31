/**
 * Data Contoh parameter perhitungan, tabel TER bulanan, status PTKP, dan lapisan Pasal 17.
 * Sumber tunggal: workbook "Data Acuan Simulator Payroll v6.1 (update catatan web developer, 28 Des 2026) acuan aktif.xlsx"
 *   - Sheet "Parameter" (baris 5–30: 26 parameter numerik)
 *   - Sheet "TER" (A5:D48 = 44, F5:I44 = 40, K5:N45 = 41 -> total 125 tingkat tarif)
 *   - Sheet "PTKP dan Pasal 17" (A5:D12 = 8 status PTKP input, G5:J9 = 5 lapisan Pasal 17)
 *
 * Catatan:
 * - Seluruh nilai tarif/persentase dipertahankan sebagai desimal asli Excel (mis. 0.0125 untuk 1,25%).
 * - Nilai hasil formula Excel (PTKP setahun di kolom E sheet "PTKP dan Pasal 17") tidak disimpan
 *   sebagai input mentah karena dihitung dari parameter dasar PTKP.
 * - Baris 7 kategori C TER sudah memakai nilai koreksi workbook: 0.015 (1,5%) sesuai Lampiran PP 58/2023.
 */

export type TerCategory = "A" | "B" | "C";

export type PtkpStatus =
  | "TK/0"
  | "TK/1"
  | "TK/2"
  | "TK/3"
  | "K/0"
  | "K/1"
  | "K/2"
  | "K/3";

export interface PayrollParameterRow {
  row: number;
  name: string;
  value: number;
  source: string;
}

export interface PayrollParams {
  minimumWage: number;
  bpjsKesWageCap: number;
  jpWageCap: number;
  bpjsKesEmployerRate: number;
  bpjsKesEmployeeRate: number;
  jhtEmployerRate: number;
  jhtEmployeeRate: number;
  jpEmployerRate: number;
  jpEmployeeRate: number;
  jkkEmployerRate: number;
  jkmEmployerRate: number;
  hourlyDivisor: number;
  overtimeWorkdayFirstHour: number;
  overtimeWorkdayNextHours: number;
  overtimeRestdayHours1To8: number;
  overtimeRestdayHour9: number;
  overtimeRestdayHours10To12: number;
  positionAllowanceRate: number;
  positionAllowanceAnnualCap: number;
  ptkpBase: number;
  ptkpMarriedAddition: number;
  ptkpDependentAddition: number;
  rupiahTolerance: number;
  maxOvertimeWorkdayHours: number;
  maxOvertimeRestdayHours: number;
  exactCompareDecimals: number;
}

export interface TerBracket {
  bracket: number;
  lower: number;
  upper: number | null;
  rate: number;
}

export interface PtkpRow {
  status: PtkpStatus;
  isMarried: boolean;
  dependents: number;
  terCategory: TerCategory;
}

export interface Pasal17Bracket {
  layer: number;
  lowerExclusive: number;
  upperInclusive: number;
  rate: number;
}

/**
 * 26 parameter mentah sesuai urutan baris pada sheet "Parameter" (B5:B30).
 */
export const PAYROLL_PARAMETER_ROWS: ReadonlyArray<PayrollParameterRow> = [
  { row: 5, name: "Upah minimum contoh (lantai dasar iuran BPJS)", value: 5400000, source: "Data Contoh. Ganti dengan UMK kota tempat kasus. Dasar iuran BPJS tidak boleh di bawah nilai ini." },
  { row: 6, name: "Batas upah BPJS Kesehatan", value: 12000000, source: "Perpres 64/2020: batas paling tinggi gaji sebagai dasar iuran Rp12.000.000." },
  { row: 7, name: "Batas upah Jaminan Pensiun", value: 10547400, source: "BPJS Ketenagakerjaan, berlaku mulai Maret 2025 (Rp10.547.400). Nilai ini disesuaikan tiap Maret. Data Contoh: perbarui sesuai pengumuman terbaru." },
  { row: 8, name: "BPJS Kesehatan, bagian perusahaan", value: 0.04, source: "Perpres 64/2020. Masuk bruto PPh 21." },
  { row: 9, name: "BPJS Kesehatan, bagian karyawan", value: 0.01, source: "Perpres 64/2020. Dipotong dari gaji. Tidak mengurangi neto pajak." },
  { row: 10, name: "JHT, bagian perusahaan", value: 0.037, source: "PP 46/2015. Tidak masuk bruto PPh 21." },
  { row: 11, name: "JHT, bagian karyawan", value: 0.02, source: "PP 46/2015. Dipotong dari gaji. Pengurang neto di masa pajak terakhir." },
  { row: 12, name: "Jaminan Pensiun, bagian perusahaan", value: 0.02, source: "PP 45/2015. Tidak masuk bruto PPh 21." },
  { row: 13, name: "Jaminan Pensiun, bagian karyawan", value: 0.01, source: "PP 45/2015. Dipotong dari gaji. Pengurang neto di masa pajak terakhir." },
  { row: 14, name: "JKK, ditanggung perusahaan", value: 0.0054, source: "PP 44/2015, kelompok risiko rendah 0,54%. Data Contoh. Masuk bruto PPh 21." },
  { row: 15, name: "JKM, ditanggung perusahaan", value: 0.003, source: "PP 44/2015. Masuk bruto PPh 21." },
  { row: 16, name: "Pembagi upah sejam", value: 173, source: "PP 35/2021: upah sejam = 1/173 upah sebulan." },
  { row: 17, name: "Lembur hari kerja, pengali jam pertama", value: 1.5, source: "PP 35/2021 Pasal 31." },
  { row: 18, name: "Lembur hari kerja, pengali jam berikutnya", value: 2, source: "PP 35/2021 Pasal 31." },
  { row: 19, name: "Lembur hari istirahat (5 hari kerja), pengali jam ke-1 sampai ke-8", value: 2, source: "PP 35/2021 Pasal 31." },
  { row: 20, name: "Lembur hari istirahat, pengali jam ke-9", value: 3, source: "PP 35/2021 Pasal 31." },
  { row: 21, name: "Lembur hari istirahat, pengali jam ke-10 sampai ke-12", value: 4, source: "PP 35/2021 Pasal 31." },
  { row: 22, name: "Biaya jabatan", value: 0.05, source: "PMK 168/2023: 5% dari penghasilan bruto." },
  { row: 23, name: "Biaya jabatan, maksimal setahun", value: 6000000, source: "PMK 168/2023: maksimal Rp6.000.000 setahun atau Rp500.000 sebulan." },
  { row: 24, name: "PTKP dasar (TK/0)", value: 54000000, source: "PMK 101/PMK.010/2016." },
  { row: 25, name: "PTKP tambahan status kawin", value: 4500000, source: "PMK 101/PMK.010/2016." },
  { row: 26, name: "PTKP tambahan tiap tanggungan (maksimal 3)", value: 4500000, source: "PMK 101/PMK.010/2016." },
  { row: 27, name: "Toleransi jawaban angka rupiah", value: 5, source: "Keputusan produk: selisih sampai Rp5 dianggap benar (beda pembulatan). Diatur PIC LD." },
  { row: 28, name: "Batas lembur hari kerja (jam per hari)", value: 4, source: "PP 35/2021 Pasal 26: lembur paling lama 4 jam sehari dan 18 jam seminggu, di luar lembur hari istirahat mingguan dan hari libur resmi. Dipakai untuk validasi input jam lembur (v6.1)." },
  { row: 29, name: "Batas lembur hari istirahat dan hari libur resmi (jam per hari)", value: 12, source: "PP 35/2021 Pasal 31: untuk 5 hari kerja seminggu, pengali tersedia sampai jam ke-12. Dipakai untuk validasi input jam lembur (v6.1)." },
  { row: 30, name: "Pembanding jawaban bilangan dan persen (jumlah desimal)", value: 2, source: "Keputusan produk 28 Des 2026: toleransi bisnis 0 (persis). Jawaban dan kunci dibulatkan ke 2 desimal lalu harus sama. Ini pengaman pecahan komputer, bukan kelonggaran." },
];

/**
 * Objek parameter terpetakan langsung dari nilai sheet "Parameter" (B5:B30).
 * Nilai yang bersifat Data Contoh dipertahankan apa adanya dari workbook.
 */
export const PAYROLL_PARAMS: PayrollParams = {
  minimumWage: 5400000,
  bpjsKesWageCap: 12000000,
  jpWageCap: 10547400,
  bpjsKesEmployerRate: 0.04,
  bpjsKesEmployeeRate: 0.01,
  jhtEmployerRate: 0.037,
  jhtEmployeeRate: 0.02,
  jpEmployerRate: 0.02,
  jpEmployeeRate: 0.01,
  jkkEmployerRate: 0.0054,
  jkmEmployerRate: 0.003,
  hourlyDivisor: 173,
  overtimeWorkdayFirstHour: 1.5,
  overtimeWorkdayNextHours: 2,
  overtimeRestdayHours1To8: 2,
  overtimeRestdayHour9: 3,
  overtimeRestdayHours10To12: 4,
  positionAllowanceRate: 0.05,
  positionAllowanceAnnualCap: 6000000,
  ptkpBase: 54000000,
  ptkpMarriedAddition: 4500000,
  ptkpDependentAddition: 4500000,
  rupiahTolerance: 5,
  maxOvertimeWorkdayHours: 4,
  maxOvertimeRestdayHours: 12,
  exactCompareDecimals: 2,
};

/**
 * 125 tingkat tarif efektif rata-rata (TER) bulanan sesuai sheet "TER" (PP 58/2023).
 * upper: null mewakili baris terakhir "dan seterusnya" di Excel.
 */
export const TER_TABLE: Record<TerCategory, ReadonlyArray<TerBracket>> = {
  A: [
    { bracket: 1, lower: 0, upper: 5400000, rate: 0 },
    { bracket: 2, lower: 5400001, upper: 5650000, rate: 0.0025 },
    { bracket: 3, lower: 5650001, upper: 5950000, rate: 0.005 },
    { bracket: 4, lower: 5950001, upper: 6300000, rate: 0.0075 },
    { bracket: 5, lower: 6300001, upper: 6750000, rate: 0.01 },
    { bracket: 6, lower: 6750001, upper: 7500000, rate: 0.0125 },
    { bracket: 7, lower: 7500001, upper: 8550000, rate: 0.015 },
    { bracket: 8, lower: 8550001, upper: 9650000, rate: 0.0175 },
    { bracket: 9, lower: 9650001, upper: 10050000, rate: 0.02 },
    { bracket: 10, lower: 10050001, upper: 10350000, rate: 0.0225 },
    { bracket: 11, lower: 10350001, upper: 10700000, rate: 0.025 },
    { bracket: 12, lower: 10700001, upper: 11050000, rate: 0.03 },
    { bracket: 13, lower: 11050001, upper: 11600000, rate: 0.035 },
    { bracket: 14, lower: 11600001, upper: 12500000, rate: 0.04 },
    { bracket: 15, lower: 12500001, upper: 13750000, rate: 0.05 },
    { bracket: 16, lower: 13750001, upper: 15100000, rate: 0.06 },
    { bracket: 17, lower: 15100001, upper: 16950000, rate: 0.07 },
    { bracket: 18, lower: 16950001, upper: 19750000, rate: 0.08 },
    { bracket: 19, lower: 19750001, upper: 24150000, rate: 0.09 },
    { bracket: 20, lower: 24150001, upper: 26450000, rate: 0.1 },
    { bracket: 21, lower: 26450001, upper: 28000000, rate: 0.11 },
    { bracket: 22, lower: 28000001, upper: 30050000, rate: 0.12 },
    { bracket: 23, lower: 30050001, upper: 32400000, rate: 0.13 },
    { bracket: 24, lower: 32400001, upper: 35400000, rate: 0.14 },
    { bracket: 25, lower: 35400001, upper: 39100000, rate: 0.15 },
    { bracket: 26, lower: 39100001, upper: 43850000, rate: 0.16 },
    { bracket: 27, lower: 43850001, upper: 47800000, rate: 0.17 },
    { bracket: 28, lower: 47800001, upper: 51400000, rate: 0.18 },
    { bracket: 29, lower: 51400001, upper: 56300000, rate: 0.19 },
    { bracket: 30, lower: 56300001, upper: 62200000, rate: 0.2 },
    { bracket: 31, lower: 62200001, upper: 68600000, rate: 0.21 },
    { bracket: 32, lower: 68600001, upper: 77500000, rate: 0.22 },
    { bracket: 33, lower: 77500001, upper: 89000000, rate: 0.23 },
    { bracket: 34, lower: 89000001, upper: 103000000, rate: 0.24 },
    { bracket: 35, lower: 103000001, upper: 125000000, rate: 0.25 },
    { bracket: 36, lower: 125000001, upper: 157000000, rate: 0.26 },
    { bracket: 37, lower: 157000001, upper: 206000000, rate: 0.27 },
    { bracket: 38, lower: 206000001, upper: 337000000, rate: 0.28 },
    { bracket: 39, lower: 337000001, upper: 454000000, rate: 0.29 },
    { bracket: 40, lower: 454000001, upper: 550000000, rate: 0.3 },
    { bracket: 41, lower: 550000001, upper: 695000000, rate: 0.31 },
    { bracket: 42, lower: 695000001, upper: 910000000, rate: 0.32 },
    { bracket: 43, lower: 910000001, upper: 1400000000, rate: 0.33 },
    { bracket: 44, lower: 1400000001, upper: null, rate: 0.34 },
  ],
  B: [
    { bracket: 1, lower: 0, upper: 6200000, rate: 0 },
    { bracket: 2, lower: 6200001, upper: 6500000, rate: 0.0025 },
    { bracket: 3, lower: 6500001, upper: 6850000, rate: 0.005 },
    { bracket: 4, lower: 6850001, upper: 7300000, rate: 0.0075 },
    { bracket: 5, lower: 7300001, upper: 9200000, rate: 0.01 },
    { bracket: 6, lower: 9200001, upper: 10750000, rate: 0.015 },
    { bracket: 7, lower: 10750001, upper: 11250000, rate: 0.02 },
    { bracket: 8, lower: 11250001, upper: 11600000, rate: 0.025 },
    { bracket: 9, lower: 11600001, upper: 12600000, rate: 0.03 },
    { bracket: 10, lower: 12600001, upper: 13600000, rate: 0.04 },
    { bracket: 11, lower: 13600001, upper: 14950000, rate: 0.05 },
    { bracket: 12, lower: 14950001, upper: 16400000, rate: 0.06 },
    { bracket: 13, lower: 16400001, upper: 18450000, rate: 0.07 },
    { bracket: 14, lower: 18450001, upper: 21850000, rate: 0.08 },
    { bracket: 15, lower: 21850001, upper: 26000000, rate: 0.09 },
    { bracket: 16, lower: 26000001, upper: 27700000, rate: 0.1 },
    { bracket: 17, lower: 27700001, upper: 29350000, rate: 0.11 },
    { bracket: 18, lower: 29350001, upper: 31450000, rate: 0.12 },
    { bracket: 19, lower: 31450001, upper: 33950000, rate: 0.13 },
    { bracket: 20, lower: 33950001, upper: 37100000, rate: 0.14 },
    { bracket: 21, lower: 37100001, upper: 41100000, rate: 0.15 },
    { bracket: 22, lower: 41100001, upper: 45800000, rate: 0.16 },
    { bracket: 23, lower: 45800001, upper: 49500000, rate: 0.17 },
    { bracket: 24, lower: 49500001, upper: 53800000, rate: 0.18 },
    { bracket: 25, lower: 53800001, upper: 58500000, rate: 0.19 },
    { bracket: 26, lower: 58500001, upper: 64000000, rate: 0.2 },
    { bracket: 27, lower: 64000001, upper: 71000000, rate: 0.21 },
    { bracket: 28, lower: 71000001, upper: 80000000, rate: 0.22 },
    { bracket: 29, lower: 80000001, upper: 93000000, rate: 0.23 },
    { bracket: 30, lower: 93000001, upper: 109000000, rate: 0.24 },
    { bracket: 31, lower: 109000001, upper: 129000000, rate: 0.25 },
    { bracket: 32, lower: 129000001, upper: 163000000, rate: 0.26 },
    { bracket: 33, lower: 163000001, upper: 211000000, rate: 0.27 },
    { bracket: 34, lower: 211000001, upper: 374000000, rate: 0.28 },
    { bracket: 35, lower: 374000001, upper: 459000000, rate: 0.29 },
    { bracket: 36, lower: 459000001, upper: 555000000, rate: 0.3 },
    { bracket: 37, lower: 555000001, upper: 704000000, rate: 0.31 },
    { bracket: 38, lower: 704000001, upper: 957000000, rate: 0.32 },
    { bracket: 39, lower: 957000001, upper: 1405000000, rate: 0.33 },
    { bracket: 40, lower: 1405000001, upper: null, rate: 0.34 },
  ],
  C: [
    { bracket: 1, lower: 0, upper: 6600000, rate: 0 },
    { bracket: 2, lower: 6600001, upper: 6950000, rate: 0.0025 },
    { bracket: 3, lower: 6950001, upper: 7350000, rate: 0.005 },
    { bracket: 4, lower: 7350001, upper: 7800000, rate: 0.0075 },
    { bracket: 5, lower: 7800001, upper: 8850000, rate: 0.01 },
    { bracket: 6, lower: 8850001, upper: 9800000, rate: 0.0125 },
    { bracket: 7, lower: 9800001, upper: 10950000, rate: 0.015 },
    { bracket: 8, lower: 10950001, upper: 11200000, rate: 0.0175 },
    { bracket: 9, lower: 11200001, upper: 12050000, rate: 0.02 },
    { bracket: 10, lower: 12050001, upper: 12950000, rate: 0.03 },
    { bracket: 11, lower: 12950001, upper: 14150000, rate: 0.04 },
    { bracket: 12, lower: 14150001, upper: 15550000, rate: 0.05 },
    { bracket: 13, lower: 15550001, upper: 17050000, rate: 0.06 },
    { bracket: 14, lower: 17050001, upper: 19500000, rate: 0.07 },
    { bracket: 15, lower: 19500001, upper: 22700000, rate: 0.08 },
    { bracket: 16, lower: 22700001, upper: 26600000, rate: 0.09 },
    { bracket: 17, lower: 26600001, upper: 28100000, rate: 0.1 },
    { bracket: 18, lower: 28100001, upper: 30100000, rate: 0.11 },
    { bracket: 19, lower: 30100001, upper: 32600000, rate: 0.12 },
    { bracket: 20, lower: 32600001, upper: 35400000, rate: 0.13 },
    { bracket: 21, lower: 35400001, upper: 38900000, rate: 0.14 },
    { bracket: 22, lower: 38900001, upper: 43000000, rate: 0.15 },
    { bracket: 23, lower: 43000001, upper: 47400000, rate: 0.16 },
    { bracket: 24, lower: 47400001, upper: 51200000, rate: 0.17 },
    { bracket: 25, lower: 51200001, upper: 55800000, rate: 0.18 },
    { bracket: 26, lower: 55800001, upper: 60400000, rate: 0.19 },
    { bracket: 27, lower: 60400001, upper: 66700000, rate: 0.2 },
    { bracket: 28, lower: 66700001, upper: 74500000, rate: 0.21 },
    { bracket: 29, lower: 74500001, upper: 83200000, rate: 0.22 },
    { bracket: 30, lower: 83200001, upper: 95600000, rate: 0.23 },
    { bracket: 31, lower: 95600001, upper: 110000000, rate: 0.24 },
    { bracket: 32, lower: 110000001, upper: 134000000, rate: 0.25 },
    { bracket: 33, lower: 134000001, upper: 169000000, rate: 0.26 },
    { bracket: 34, lower: 169000001, upper: 221000000, rate: 0.27 },
    { bracket: 35, lower: 221000001, upper: 390000000, rate: 0.28 },
    { bracket: 36, lower: 390000001, upper: 463000000, rate: 0.29 },
    { bracket: 37, lower: 463000001, upper: 561000000, rate: 0.3 },
    { bracket: 38, lower: 561000001, upper: 709000000, rate: 0.31 },
    { bracket: 39, lower: 709000001, upper: 965000000, rate: 0.32 },
    { bracket: 40, lower: 965000001, upper: 1419000000, rate: 0.33 },
    { bracket: 41, lower: 1419000001, upper: null, rate: 0.34 },
  ],
};

/**
 * 8 status PTKP input sesuai sheet "PTKP dan Pasal 17" (A5:D12).
 * Kolom E (PTKP setahun) di Excel berupa formula sehingga tidak disimpan di sini.
 */
export const PTKP_TABLE: ReadonlyArray<PtkpRow> = [
  { status: "TK/0", isMarried: false, dependents: 0, terCategory: "A" },
  { status: "TK/1", isMarried: false, dependents: 1, terCategory: "A" },
  { status: "TK/2", isMarried: false, dependents: 2, terCategory: "B" },
  { status: "TK/3", isMarried: false, dependents: 3, terCategory: "B" },
  { status: "K/0", isMarried: true, dependents: 0, terCategory: "A" },
  { status: "K/1", isMarried: true, dependents: 1, terCategory: "B" },
  { status: "K/2", isMarried: true, dependents: 2, terCategory: "B" },
  { status: "K/3", isMarried: true, dependents: 3, terCategory: "C" },
];

/**
 * 5 lapisan tarif progresif Pasal 17 sesuai sheet "PTKP dan Pasal 17" (G5:J9).
 * Nilai upperInclusive lapisan 5 (9990000000000000) disalin persis dari sel I9 workbook
 * ("Lapisan teratas tidak punya batas. Angka besar dipakai agar rumus tetap berjalan.").
 */
export const PASAL_17_BRACKETS: ReadonlyArray<Pasal17Bracket> = [
  { layer: 1, lowerExclusive: 0, upperInclusive: 60000000, rate: 0.05 },
  { layer: 2, lowerExclusive: 60000000, upperInclusive: 250000000, rate: 0.15 },
  { layer: 3, lowerExclusive: 250000000, upperInclusive: 500000000, rate: 0.25 },
  { layer: 4, lowerExclusive: 500000000, upperInclusive: 5000000000, rate: 0.3 },
  { layer: 5, lowerExclusive: 5000000000, upperInclusive: 9990000000000000, rate: 0.35 },
];
