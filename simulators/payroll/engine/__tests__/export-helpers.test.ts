import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computePayrollPeriodResult, listPayrollPeriods } from "../../content";
import {
  BANK_ACCOUNT_FORMAT_BLOCKER,
  DemoTransferNotAllowedError,
  TRANSFER_CSV_DELIMITER,
  TRANSFER_CSV_EOL,
  TRANSFER_CSV_HEADERS,
  buildSlipViewData,
  buildTransferCsvBlob,
  buildTransferCsvData,
  buildTransferCsvString,
  escapeCsvCell,
  serializeTransferCsvRows,
  terbilang,
} from "../../export-helpers";

describe("PR 3.1 — terbilang()", () => {
  it("menangani nol, -0, dan satuan 1–11", () => {
    assert.equal(terbilang(0), "Nol rupiah");
    assert.equal(terbilang(-0), "Nol rupiah");
    assert.equal(terbilang(1), "Satu rupiah");
    assert.equal(terbilang(7), "Tujuh rupiah");
    assert.equal(terbilang(10), "Sepuluh rupiah");
    assert.equal(terbilang(11), "Sebelas rupiah");
  });

  it("menangani belasan, puluhan, dan ratusan", () => {
    assert.equal(terbilang(12), "Dua belas rupiah");
    assert.equal(terbilang(19), "Sembilan belas rupiah");
    assert.equal(terbilang(20), "Dua puluh rupiah");
    assert.equal(terbilang(45), "Empat puluh lima rupiah");
    assert.equal(terbilang(100), "Seratus rupiah");
    assert.equal(terbilang(101), "Seratus satu rupiah");
    assert.equal(terbilang(115), "Seratus lima belas rupiah");
    assert.equal(terbilang(999), "Sembilan ratus sembilan puluh sembilan rupiah");
  });

  it("menangani ribuan, jutaan, dan nominal besar (miliar/triliun)", () => {
    assert.equal(terbilang(1_000), "Seribu rupiah");
    assert.equal(terbilang(1_250), "Seribu dua ratus lima puluh rupiah");
    assert.equal(
      terbilang(6_661_248),
      "Enam juta enam ratus enam puluh satu ribu dua ratus empat puluh delapan rupiah"
    );
    assert.equal(
      terbilang(47_509_326),
      "Empat puluh tujuh juta lima ratus sembilan ribu tiga ratus dua puluh enam rupiah"
    );
    assert.equal(
      terbilang(1_250_000_000),
      "Satu miliar dua ratus lima puluh juta rupiah"
    );
    assert.equal(
      terbilang(2_000_000_000_000),
      "Dua triliun rupiah"
    );
  });

  it("menangani angka negatif dan desimal (ROUND half away from zero)", () => {
    assert.equal(terbilang(-5_000), "Minus lima ribu rupiah");
    assert.equal(
      terbilang(-354_231),
      "Minus tiga ratus lima puluh empat ribu dua ratus tiga puluh satu rupiah"
    );
    assert.equal(terbilang(100.4), "Seratus rupiah");
    assert.equal(terbilang(100.5), "Seratus satu rupiah");
    assert.equal(terbilang(-100.5), "Minus seratus satu rupiah");
    assert.equal(terbilang(0.4), "Nol rupiah");
    assert.equal(terbilang(-0.4), "Nol rupiah");
  });

  it("menolak nilai non-finite atau melebihi batas rentang", () => {
    assert.throws(() => terbilang(Number.NaN), RangeError);
    assert.throws(() => terbilang(Number.POSITIVE_INFINITY), RangeError);
    assert.throws(() => terbilang(1_000_000_000_000_000), RangeError);
  });
});

describe("PR 3.1 — buildSlipViewData()", () => {
  it("menyusun slip gaji lengkap untuk seluruh 7 periode dari engine resmi", () => {
    const periods = listPayrollPeriods();
    assert.equal(periods.length, 7);

    for (const period of periods) {
      const summary = computePayrollPeriodResult(period.caseId);
      assert.ok(summary, `Summary hilang untuk ${period.caseId}`);
      const slipData = buildSlipViewData(period.caseId);

      assert.equal(slipData.caseId, period.caseId);
      assert.equal(slipData.periodLabel, period.periodLabel);
      assert.equal(slipData.slips.length, summary.employees.length);

      for (const empResult of summary.employees) {
        const slip = slipData.slips.find((s) => s.empId === empResult.empId);
        assert.ok(slip, `Slip hilang untuk ${empResult.empId}`);

        const expectedTotalEarnings =
          empResult.periodWage +
          empResult.overtimePay +
          empResult.thrAmount +
          empResult.bonus;

        assert.equal(slip.totalEarnings, expectedTotalEarnings);
        assert.equal(slip.totalDeductions, empResult.totalDeductions);
        assert.equal(slip.takeHomePay, empResult.takeHomePay);
        assert.equal(slip.taxGrossIncome, empResult.grossIncome);
        assert.equal(slip.takeHomePayWords, terbilang(empResult.takeHomePay));

        // Memastikan rincian penghasilan & potongan menjumlah persis ke total
        const sumEarnings = slip.earnings.reduce((a, b) => a + b.amount, 0);
        const sumDeductions = slip.deductions.reduce((a, b) => a + b.amount, 0);
        const sumEmployer = slip.employerContributions.reduce(
          (a, b) => a + b.amount,
          0
        );

        const expectedAllEmployerBpjs =
          empResult.bpjs.bpjsKesEmployer +
          empResult.bpjs.jkkEmployer +
          empResult.bpjs.jkmEmployer +
          empResult.bpjs.jhtEmployer +
          empResult.bpjs.jpEmployer;

        assert.equal(sumEarnings, slip.totalEarnings);
        assert.equal(sumDeductions, slip.totalDeductions);
        // Slip menampilkan 5 komponen beban perusahaan (termasuk JHT 3,7% & JP 2%),
        // bukan hanya `employerPremium` (objek pajak Kes + JKK + JKM).
        assert.equal(sumEmployer, expectedAllEmployerBpjs);
        assert.equal(slip.info.length, 8);
      }
    }
  });

  it("menampilkan angka Demo Sinta Maharani sesuai Data Acuan", () => {
    const demo = buildSlipViewData("demo");
    const sinta = demo.slips.find((s) => s.empId === "sinta");
    assert.ok(sinta);
    assert.equal(sinta.totalEarnings, 7_023_121);
    assert.equal(sinta.totalDeductions, 361_873);
    assert.equal(sinta.takeHomePay, 6_661_248);
    assert.equal(sinta.taxGrossIncome, 7_349_821);
  });

  it("melempar RangeError bila periode tidak ditemukan", () => {
    assert.throws(() => buildSlipViewData("kasus-tidak-ada"), RangeError);
  });
});

describe("PR 3.1 — Transfer Bank CSV", () => {
  it("mendokumentasikan blocker format rekening tanpa generator fiktif", () => {
    assert.ok(BANK_ACCOUNT_FORMAT_BLOCKER.includes("PIC Rizal"));
  });

  it("menggunakan header PRD, separator titik koma, CRLF, dan escaping benar", () => {
    assert.deepEqual(TRANSFER_CSV_HEADERS, [
      "No",
      "Nama",
      "ID karyawan",
      "Bank",
      "No rekening",
      "Nominal",
      "Keterangan",
    ]);
    assert.equal(TRANSFER_CSV_DELIMITER, ";");
    assert.equal(TRANSFER_CSV_EOL, "\r\n");

    assert.equal(escapeCsvCell('Budi; "Senior", QC'), '"Budi; ""Senior"", QC"');
    assert.equal(escapeCsvCell("Baris\nKedua"), '"Baris\nKedua"');
    assert.equal(escapeCsvCell("Sinta Maharani"), "Sinta Maharani");
    assert.equal(escapeCsvCell(-5000), "-5000");
    assert.equal(escapeCsvCell(-123456), "-123456");
    assert.equal(escapeCsvCell(1234.56), "1234.56");
    assert.equal(escapeCsvCell(2500000), "2500000");
    assert.equal(escapeCsvCell(0), "0");
    assert.equal(escapeCsvCell(-0), "0");
    assert.throws(() => escapeCsvCell(Number.NaN), RangeError);

    // Mitigasi CSV formula injection hanya untuk string (termasuk whitespace di awal)
    assert.equal(escapeCsvCell("=1+1"), "'=1+1");
    assert.equal(escapeCsvCell("+1+1"), "'+1+1");
    assert.equal(escapeCsvCell("-2+3"), "'-2+3");
    assert.equal(escapeCsvCell("@SUM(1+1)"), "'@SUM(1+1)");
    assert.equal(escapeCsvCell("  =1+1"), "'  =1+1");
    assert.equal(escapeCsvCell("\t=1+1"), "'\t=1+1");
    assert.equal(escapeCsvCell("\r=1+1"), "\"'\r=1+1\"");
    assert.equal(escapeCsvCell("\n=1+1"), "\"'\n=1+1\"");
    assert.equal(escapeCsvCell("\r\n=1+1"), "\"'\r\n=1+1\"");
    // Idempotensi: tidak menggandakan apostrof bila nilai sudah dinetralkan
    assert.equal(escapeCsvCell(escapeCsvCell("=1+1")), "'=1+1");
    assert.equal(escapeCsvCell(escapeCsvCell("  =1+1")), "'  =1+1");
    assert.equal(escapeCsvCell(escapeCsvCell("\t=1+1")), "'\t=1+1");

    const sampleCsv = serializeTransferCsvRows([
      {
        no: 1,
        name: 'Uji; "Nama", Koma',
        employeeNo: "IMN-0001",
        bank: "",
        accountNumber: "",
        nominal: -1500.25,
        note: "Gaji Uji; Des",
      },
      {
        no: 2,
        name: "=SUM(A1)",
        employeeNo: "+IMN",
        bank: "@BANK",
        accountNumber: "-001",
        nominal: -5000,
        note: "\t=CMD|'/C calc'!A0",
      },
    ]);
    const lines = sampleCsv.split("\r\n");
    assert.equal(lines.length, 3);
    assert.equal(
      lines[0],
      "No;Nama;ID karyawan;Bank;No rekening;Nominal;Keterangan"
    );
    assert.equal(
      lines[1],
      '1;"Uji; ""Nama"", Koma";IMN-0001;;;-1500.25;"Gaji Uji; Des"'
    );
    assert.equal(
      lines[2],
      "2;'=SUM(A1);'+IMN;'@BANK;'-001;-5000;'\t=CMD|'/C calc'!A0"
    );
  });

  it("menolak periode Demo agar tidak menghasilkan data transfer fiktif", () => {
    assert.throws(() => buildTransferCsvData("demo"), DemoTransferNotAllowedError);
    assert.throws(
      () => buildTransferCsvString("demo"),
      DemoTransferNotAllowedError
    );
    assert.throws(() => buildTransferCsvBlob("demo"), DemoTransferNotAllowedError);
  });

  it("menghasilkan CSV konsisten dengan total THP untuk seluruh 6 kasus latihan tanpa rekening fiktif", async () => {
    const gradedPeriods = listPayrollPeriods().filter((p) => p.kind === "case");
    assert.equal(gradedPeriods.length, 6);

    for (const period of gradedPeriods) {
      const summary = computePayrollPeriodResult(period.caseId);
      assert.ok(summary, `Summary hilang untuk ${period.caseId}`);
      const data = buildTransferCsvData(period.caseId);

      assert.equal(data.filename, `Transfer gaji ${period.periodLabel}.csv`);
      assert.equal(data.rows.length, summary.employees.length);
      assert.equal(data.totalNominal, summary.totalTakeHomePay);
      assert.equal(data.expectedTotalTakeHomePay, summary.totalTakeHomePay);

      // Default tanpa resolver resmi PIC: Bank & No rekening wajib kosong (tidak mengarang data)
      for (const row of data.rows) {
        assert.equal(row.bank, "");
        assert.equal(row.accountNumber, "");
      }

      const csv = buildTransferCsvString(period.caseId);
      const lines = csv.split("\r\n");
      assert.equal(lines.length, 1 + summary.employees.length);
      assert.equal(
        lines[0],
        "No;Nama;ID karyawan;Bank;No rekening;Nominal;Keterangan"
      );

      const blob = buildTransferCsvBlob(period.caseId);
      assert.equal(blob.type, "text/csv;charset=utf-8");
      const blobText = await blob.text();
      assert.equal(blobText, csv);
    }
  });
});
