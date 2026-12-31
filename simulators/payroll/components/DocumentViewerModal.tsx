"use client";

import { useMemo, useRef, useState } from "react";
import { Badge, Button } from "@/shared/ui";
import {
  formatNumberId,
  formatPercentLabelId,
  formatSignedRpId,
} from "../calc-fields";
import { COMPANY_INFO } from "../constants";
import {
  computePayrollPeriodResult,
  getPayrollEmployees,
  getPayrollOvertimeLogs,
  getPayrollPeriod,
  getPayrollSchedule,
} from "../content";
import { formatLongDateId, formatRupiahId } from "../format";
import type { PayrollTicketAttachment } from "../types";
import { useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

export interface DocumentViewerModalProps {
  attachment: PayrollTicketAttachment | null;
  senderName?: string;
  senderRole?: string;
  onClose: () => void;
}

const SHORT_MONTHS_ROMAN = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
] as const;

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

function addDaysIso(isoDate: string, deltaDays: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  d.setUTCDate(d.getUTCDate() + deltaDays);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getIsoYear(isoDate: string): number {
  return Number(isoDate.slice(0, 4)) || 2026;
}

function getIsoMonthIndex(isoDate: string): number {
  return Math.max(0, Math.min(11, (Number(isoDate.slice(5, 7)) || 1) - 1));
}

export function formatHourMinutes(totalHours: number): string {
  const totalMinutes = Math.round(totalHours * 60);
  const normalizedMinutes = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalizedMinutes / 60);
  const mm = normalizedMinutes % 60;
  return `${String(hh).padStart(2, "0")}.${String(mm).padStart(2, "0")}`;
}

export function parseDayStartEnd(
  dayType: "workday" | "restday" | "holiday",
  hours: number
): { start: string; end: string } {
  const isOff = dayType === "restday" || dayType === "holiday";
  const startHour = isOff ? 7 : 17;
  const endHour = startHour + hours + (isOff && hours > 4 ? 1 : 0);
  return {
    start: formatHourMinutes(startHour),
    end: formatHourMinutes(endHour),
  };
}

/**
 * Penampil dokumen lampiran memo (13 lampiran PDF/XLSX) dirender sebagai HTML/CSS
 * murni mengikuti token docs/design.md dan struktur Prototype v6 (app.js:397–448).
 * Tidak menggunakan library PDF/XLSX eksternal.
 */
export function DocumentViewerModal({
  attachment,
  senderName,
  senderRole,
  onClose,
}: DocumentViewerModalProps) {
  const [zoom, setZoom] = useState(100);
  const [activeSheet, setActiveSheet] = useState(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const backBtnRef = useRef<HTMLButtonElement>(null);

  const data = useMemo(() => {
    if (!attachment) return null;
    const period = getPayrollPeriod(attachment.caseId);
    const schedule = getPayrollSchedule(attachment.caseId);
    const employees = getPayrollEmployees(attachment.caseId);
    const overtimeLogs = getPayrollOvertimeLogs(attachment.caseId);
    const summary = computePayrollPeriodResult(attachment.caseId);
    return { period, schedule, employees, overtimeLogs, summary };
  }, [attachment]);

  useDialogFocus({
    open: Boolean(attachment && data?.period),
    containerRef: overlayRef,
    initialFocusRef: backBtnRef,
    onClose,
    captureEscape: true,
  });

  if (!attachment || !data?.period) return null;

  const { period, schedule, employees, overtimeLogs, summary } = data;
  const year = getIsoYear(period.periodStart);
  const monthIdx = getIsoMonthIndex(period.periodStart);
  const empById = new Map(employees.map((e) => [e.empId, e]));
  const filename = attachment.filename;

  const renderLetterhead = (docNo?: string, dateText?: string) => (
    <div className={styles.docLetterhead}>
      <div className={styles.docBrandRow}>
        <div className={styles.docLogoMark} aria-hidden="true">
          IMN
        </div>
        <div>
          <strong className={styles.cardTitle}>{COMPANY_INFO.name}</strong>
          <p className={styles.captionText}>
            Kawasan Industri Cikarang · Telp. (021) 8990 1200 · Data Contoh
          </p>
        </div>
      </div>
      {docNo ? (
        <div className={styles.docMetaStrip}>
          <span>Nomor: {docNo}</span>
          <span>{dateText}</span>
        </div>
      ) : null}
    </div>
  );

  const renderSignatures = (
    items: ReadonlyArray<{ role: string; name: string; title: string; mark?: string }>
  ) => (
    <div className={styles.docSignatures}>
      {items.map((item) => (
        <div key={item.role + item.name} className={styles.docSigBlock}>
          <span className={styles.captionText}>{item.role}</span>
          <span className={styles.docSigMark}>{item.mark ?? ""}</span>
          <strong className={styles.cellTitle}>{item.name}</strong>
          <span className={styles.captionText}>{item.title}</span>
        </div>
      ))}
    </div>
  );

  const renderKv = (rows: ReadonlyArray<[string, string]>) => (
    <table className={styles.docKvTable}>
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td className={styles.docKvKey}>{k}</td>
            <td className={styles.docKvSep}>:</td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const renderPdfPages = (): React.ReactNode[] => {
    if (filename.startsWith("Offering letter")) {
      const emp =
        employees.find((e) => filename.includes(e.name)) ?? employees[0];
      if (!emp) return [];
      const issued = addDaysIso(emp.joinDate, -14);
      const roman = SHORT_MONTHS_ROMAN[getIsoMonthIndex(issued)];
      return [
        <article key="offer" className={styles.docPage}>
          {renderLetterhead(
            `087/HC-REC/${roman}/${getIsoYear(issued)}`,
            `Cikarang, ${formatLongDateId(issued)}`
          )}
          <h3 className={styles.docTitle}>SURAT PENAWARAN KERJA</h3>
          <p className={styles.bodyText}>
            Kepada Yth.
            <br />
            <strong>{emp.name}</strong>
            <br />
            di tempat
          </p>
          <p className={styles.bodyText}>
            Dengan hormat, menindaklanjuti rangkaian proses rekrutmen yang telah
            diikuti, {COMPANY_INFO.name} menawarkan posisi dengan ketentuan:
          </p>
          {renderKv([
            ["Jabatan", emp.position],
            ["Departemen", emp.department],
            ["Status", "Karyawan kontrak (PKWT) 12 bulan"],
            ["Tanggal mulai bekerja", formatLongDateId(emp.joinDate)],
            ["Lokasi kerja", "Kantor Pusat Cikarang"],
            ["Hari dan jam kerja", "Senin sampai Jumat, 08.00–17.00 WIB"],
            ["Status PTKP (sesuai data)", emp.ptkp],
          ])}
          <div className={styles.docTableWrap}>
            <table className={styles.docTable}>
              <thead>
                <tr>
                  <th>Komponen</th>
                  <th className={styles.alignRight}>Jumlah (Rp)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Gaji pokok</td>
                  <td className={styles.alignRight}>
                    {formatRupiahId(emp.baseSalary)}
                  </td>
                </tr>
                <tr>
                  <td>Tunjangan tetap</td>
                  <td className={styles.alignRight}>
                    {formatRupiahId(emp.fixedAllowance)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr>
                  <td>Total upah tetap per bulan</td>
                  <td className={styles.alignRight}>
                    {formatRupiahId(emp.baseSalary + emp.fixedAllowance)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <ol className={styles.docOrderList}>
            <li>
              Gaji dibayarkan setiap tanggal 25. Upah bulan pertama dihitung
              sesuai hari kerja sejak tanggal mulai bekerja.
            </li>
            <li>
              Karyawan diikutsertakan dalam program BPJS Kesehatan dan BPJS
              Ketenagakerjaan sesuai ketentuan yang berlaku.
            </li>
            <li>
              PPh Pasal 21 dipotong oleh perusahaan sesuai ketentuan perpajakan.
            </li>
          </ol>
          {renderSignatures([
            {
              role: "Hormat kami,",
              name: "Laras Pertiwi",
              title: "HR Manager",
              mark: "L. Pertiwi",
            },
            {
              role: "Menyetujui,",
              name: emp.name,
              title: "Calon karyawan",
              mark: emp.name.split(" ")[0],
            },
          ])}
          <p className={styles.docFooterNote}>
            Dokumen latihan Ioda Lab · Data Contoh
          </p>
        </article>,
      ];
    }

    if (filename.startsWith("SK kenaikan gaji")) {
      const raised = employees.filter(
        (e) => e.paidDaysNote?.toLowerCase().includes("kenaikan gaji")
      );
      return [
        <article key="sk" className={styles.docPage}>
          {renderLetterhead(
            `SK/HC/${String(raised.length * 7 + 12).padStart(3, "0")}/XII/${year - 1}`,
            `Cikarang, 18 Desember ${year - 1}`
          )}
          <h3 className={styles.docTitle}>
            SURAT KEPUTUSAN KENAIKAN GAJI BERKALA
          </h3>
          <p className={`${styles.captionText} ${styles.docCenter}`}>
            Tahun {year}
          </p>
          <p className={styles.bodyText}>
            Berdasarkan penilaian kinerja tahun {year - 1}, Direksi{" "}
            {COMPANY_INFO.name} menetapkan penyesuaian gaji pokok berikut mulai{" "}
            <strong>1 Januari {year}</strong>:
          </p>
          <p className={styles.tableScrollHint}>
            <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
            <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
          </p>
          <div className={styles.docTableWrap}>
            <table className={styles.docTable}>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama / ID</th>
                  <th>Jabatan</th>
                  <th>Rincian penyesuaian</th>
                  <th className={styles.alignRight}>Gaji pokok baru</th>
                </tr>
              </thead>
              <tbody>
                {raised.map((e, i) => (
                  <tr key={e.empId}>
                    <td>{i + 1}</td>
                    <td>
                      <strong>{e.name}</strong>
                      <div className={`${styles.captionText} ${styles.monoText}`}>
                        {e.employeeNo}
                      </div>
                    </td>
                    <td>{e.position}</td>
                    <td>{e.paidDaysNote}</td>
                    <td className={styles.alignRight}>
                      {formatRupiahId(e.baseSalary)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.bodyText}>
            Tunjangan tetap tidak berubah. Ketentuan lain mengikuti Peraturan
            Perusahaan.
          </p>
          {renderSignatures([
            {
              role: "Ditetapkan oleh,",
              name: "Andreas Wijaya",
              title: "Direktur Utama",
              mark: "A. Wijaya",
            },
            {
              role: "Disiapkan oleh,",
              name: "Laras Pertiwi",
              title: "HR Manager",
              mark: "L. Pertiwi",
            },
          ])}
          <p className={styles.docFooterNote}>
            Dokumen latihan Ioda Lab · Data Contoh
          </p>
        </article>,
      ];
    }

    if (filename.startsWith("Formulir perubahan status PTKP")) {
      const emp =
        employees.find((e) => filename.includes(e.name)) ?? employees[0];
      if (!emp) return [];
      const matchPtkp = /([A-Z]+\/\d)\s+menjadi\s+([A-Z]+\/\d)/.exec(
        emp.paidDaysNote ?? ""
      );
      const oldPtkp = matchPtkp?.[1] ?? "-";
      const newPtkp = matchPtkp?.[2] ?? emp.ptkp;
      return [
        <article key="ptkp" className={styles.docPage}>
          {renderLetterhead()}
          <h3 className={styles.docTitle}>FORMULIR PERUBAHAN DATA KARYAWAN</h3>
          <p className={`${styles.captionText} ${styles.docCenter}`}>
            HC-F-03 · Status keluarga dan PTKP
          </p>
          {renderKv([
            ["Nama", emp.name],
            ["ID karyawan", emp.employeeNo],
            ["Jabatan", emp.position],
            ["Departemen", emp.department],
            ["Jenis perubahan", "Status perkawinan"],
            ["Catatan verifikasi", emp.paidDaysNote ?? "-"],
            ["Dokumen pendukung", "Buku nikah, kartu keluarga terbaru"],
          ])}
          <div className={styles.docTableWrap}>
            <table className={styles.docTable}>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Sebelum</th>
                  <th>Sesudah</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Status PTKP</td>
                  <td className={styles.monoText}>
                    <strong>{oldPtkp}</strong>
                  </td>
                  <td className={styles.monoText}>
                    <strong>{newPtkp}</strong>
                  </td>
                </tr>
                <tr>
                  <td>Berlaku untuk PPh 21</td>
                  <td>Tahun pajak {year - 1}</td>
                  <td>Mulai 1 Januari {year}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className={styles.captionText}>
            Status PTKP ditentukan menurut keadaan pada awal tahun pajak (UU PPh
            Pasal 7 ayat 2). Perubahan di tengah tahun berlaku mulai tahun pajak
            berikutnya.
          </p>
          {renderSignatures([
            {
              role: "Pemohon,",
              name: emp.name,
              title: emp.position,
              mark: emp.name.split(" ")[0],
            },
            {
              role: "Diverifikasi,",
              name: "Dina Puspita",
              title: "HR Admin",
              mark: "✓ Dina",
            },
            {
              role: "Diketahui Tax,",
              name: "Maya Sari",
              title: "Tax Officer",
            },
          ])}
          <p className={styles.docFooterNote}>
            Dokumen latihan Ioda Lab · Data Contoh
          </p>
        </article>,
      ];
    }

    if (filename.startsWith("Surat perintah lembur")) {
      const dept = empById.get(overtimeLogs[0]?.empId ?? "")?.department ?? "-";
      const issuedDay = schedule?.cutoffDay ?? "01";
      return [
        <article key="spl" className={styles.docPage}>
          {renderLetterhead(
            `SPL/${dept.slice(0, 3).toUpperCase()}/${SHORT_MONTHS_ROMAN[monthIdx]}/${year}/014`,
            `Cikarang, ${issuedDay} ${LONG_MONTHS_ID[monthIdx]} ${year}`
          )}
          <h3 className={styles.docTitle}>SURAT PERINTAH LEMBUR (SPL)</h3>
          {renderKv([
            ["Departemen", dept],
            ["Periode", period.periodLabel],
            [
              "Pemberi perintah",
              `${senderName ?? "Atasan departemen"}${senderRole ? `, ${senderRole}` : ""}`,
            ],
          ])}
          <p className={styles.tableScrollHint}>
            <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
            <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
          </p>
          <div className={styles.docTableWrap}>
            <table className={styles.docTable}>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama / ID</th>
                  <th>Tanggal</th>
                  <th>Jenis hari</th>
                  <th>Mulai</th>
                  <th>Selesai</th>
                  <th className={styles.alignRight}>Jam</th>
                  <th>Uraian</th>
                </tr>
              </thead>
              <tbody>
                {overtimeLogs.map((log, i) => {
                  const emp = empById.get(log.empId);
                  const times = parseDayStartEnd(log.dayType, log.hours);
                  return (
                    <tr key={`${log.empId}|${log.workDate}|${i}`}>
                      <td>{i + 1}</td>
                      <td>
                        <strong>{emp?.name ?? log.empId}</strong>
                        <div
                          className={`${styles.captionText} ${styles.monoText}`}
                        >
                          {emp?.employeeNo ?? "-"}
                        </div>
                      </td>
                      <td>{formatLongDateId(log.workDate)}</td>
                      <td>{log.dayTypeLabel}</td>
                      <td className={styles.monoText}>{times.start}</td>
                      <td className={styles.monoText}>{times.end}</td>
                      <td className={styles.alignRight}>
                        {formatNumberId(log.hours)}
                      </td>
                      <td>{log.description ?? "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.captionText}>
            Jam lembur di atas adalah jam kerja efektif, tidak termasuk waktu
            istirahat. Lembur pada hari istirahat mingguan dan hari libur resmi
            mengikuti PP 35/2021 Pasal 31.
          </p>
          {renderSignatures([
            {
              role: "Diperintahkan oleh,",
              name: senderName ?? "Atasan departemen",
              title: senderRole ?? "Pemberi perintah",
              mark: `✓ ${senderName ?? "Disetujui"}`,
            },
            {
              role: "Diketahui,",
              name: "Laras Pertiwi",
              title: "HR Manager",
            },
          ])}
          <p className={styles.docFooterNote}>
            Dokumen latihan Ioda Lab · Data Contoh
          </p>
        </article>,
      ];
    }

    if (filename.startsWith("Form resign")) {
      const pages: React.ReactNode[] = [];
      for (const emp of employees.filter((e) => e.lastWorkingDay !== null)) {
        const lastDay = emp.lastWorkingDay ?? period.periodEnd;
        const submitDate = addDaysIso(lastDay, -30);
        pages.push(
          <article key={`resign-${emp.empId}`} className={styles.docPage}>
            {renderLetterhead()}
            <h3 className={styles.docTitle}>FORMULIR PENGUNDURAN DIRI</h3>
            <p className={`${styles.captionText} ${styles.docCenter}`}>
              HC-F-07 · Revisi 2
            </p>
            {renderKv([
              ["Nama", emp.name],
              ["ID karyawan", emp.employeeNo],
              ["Jabatan", emp.position],
              ["Departemen", emp.department],
              ["Tanggal masuk", formatLongDateId(emp.joinDate)],
              ["Tanggal pengajuan", formatLongDateId(submitDate)],
              ["Hari kerja terakhir", formatLongDateId(lastDay)],
              ["Keterangan", emp.paidDaysNote ?? "Resign"],
            ])}
            <p className={styles.bodyText}>
              Serah terima perlengkapan dan dokumen pekerjaan telah diselesaikan
              sesuai Peraturan Perusahaan.
            </p>
            <div className={styles.docTableWrap}>
              <table className={styles.docTable}>
                <thead>
                  <tr>
                    <th>Item serah terima</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    "ID card dan akses gedung",
                    "Laptop dan perlengkapan kerja",
                    "Dokumen pekerjaan ke atasan",
                    "Pengembalian kasbon",
                  ].map((item) => (
                    <tr key={item}>
                      <td>{item}</td>
                      <td>Selesai</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {renderSignatures([
              {
                role: "Diajukan oleh,",
                name: emp.name,
                title: emp.position,
                mark: emp.name.split(" ")[0],
              },
              {
                role: "Disetujui atasan,",
                name: `Kepala ${emp.department}`,
                title: "Atasan langsung",
                mark: "✓ Disetujui",
              },
              {
                role: "Diterima HC,",
                name: "Laras Pertiwi",
                title: "HR Manager",
              },
            ])}
            <p className={styles.docFooterNote}>
              Dokumen latihan Ioda Lab · Data Contoh
            </p>
          </article>
        );
      }

      for (const emp of employees.filter((e) => e.unpaidLeaveDays > 0)) {
        pages.push(
          <article key={`unpaid-${emp.empId}`} className={styles.docPage}>
            {renderLetterhead()}
            <h3 className={styles.docTitle}>
              FORMULIR CUTI DI LUAR TANGGUNGAN
            </h3>
            <p className={`${styles.captionText} ${styles.docCenter}`}>
              HC-F-11 · Unpaid leave
            </p>
            {renderKv([
              ["Nama", emp.name],
              ["ID karyawan", emp.employeeNo],
              ["Jabatan", emp.position],
              ["Departemen", emp.department],
              ["Jumlah hari kerja", `${emp.unpaidLeaveDays} hari`],
              ["Keterangan tanggal", emp.paidDaysNote ?? "-"],
              ["Jenis cuti", "Cuti di luar tanggungan (tidak dibayar)"],
            ])}
            <p className={styles.bodyText}>
              Selama cuti di luar tanggungan, upah tidak dibayarkan untuk hari
              kerja yang ditinggalkan dan diperhitungkan pada payroll periode{" "}
              {period.periodLabel}.
            </p>
            {renderSignatures([
              {
                role: "Pemohon,",
                name: emp.name,
                title: emp.position,
                mark: emp.name.split(" ")[0],
              },
              {
                role: "Diketahui HC,",
                name: "Laras Pertiwi",
                title: "HR Manager",
                mark: "✓ Disetujui",
              },
            ])}
            <p className={styles.docFooterNote}>
              Dokumen latihan Ioda Lab · Data Contoh
            </p>
          </article>
        );
      }
      return pages;
    }

    return [
      <article key="generic" className={styles.docPage}>
        {renderLetterhead()}
        <h3 className={styles.docTitle}>{filename}</h3>
        <p className={styles.bodyText}>{attachment.caption}</p>
        <p className={styles.docFooterNote}>
          Dokumen latihan Ioda Lab · Data Contoh
        </p>
      </article>,
    ];
  };

  interface XlsxSheet {
    name: string;
    title: string;
    headers: string[];
    rows: Array<Array<{ v: string; num?: boolean; pending?: boolean }>>;
    foot?: Array<{ v: string; num?: boolean }>;
  }

  const buildXlsxSheets = (): XlsxSheet[] => {
    if (filename.startsWith("Timesheet lembur")) {
      const totalHours = overtimeLogs.reduce((acc, log) => acc + log.hours, 0);
      const dept = empById.get(overtimeLogs[0]?.empId ?? "")?.department ?? "-";
      return [
        {
          name: "Timesheet",
          title: `Rekap timesheet lembur, departemen ${dept}, ${period.periodLabel}`,
          headers: [
            "No",
            "ID karyawan",
            "Nama",
            "Tanggal",
            "Jenis hari",
            "Mulai",
            "Selesai",
            "Jam lembur",
            "Status",
          ],
          rows: overtimeLogs.map((log, i) => {
            const emp = empById.get(log.empId);
            const times = parseDayStartEnd(log.dayType, log.hours);
            return [
              { v: String(i + 1) },
              { v: emp?.employeeNo ?? "-" },
              { v: emp?.name ?? log.empId },
              { v: formatLongDateId(log.workDate) },
              { v: log.dayTypeLabel },
              { v: times.start },
              { v: times.end },
              { v: formatNumberId(log.hours), num: true },
              { v: "Approved" },
            ];
          }),
          foot: [
            { v: "" },
            { v: "" },
            { v: "Total" },
            { v: "" },
            { v: "" },
            { v: "" },
            { v: "" },
            { v: formatNumberId(totalHours), num: true },
            { v: "" },
          ],
        },
      ];
    }

    if (filename.startsWith("Daftar penerima THR")) {
      return [
        {
          name: "Penerima THR",
          title: `Daftar penerima THR Keagamaan ${year}. Hari Raya ${formatLongDateId(period.thrHolidayDate)}, dibayar bersama gaji ${period.periodLabel}`,
          headers: [
            "No",
            "ID karyawan",
            "Nama",
            "Departemen",
            "Jabatan",
            "Tanggal masuk",
            "Gaji pokok",
            "Tunjangan tetap",
            "Masa kerja (bulan)",
            "THR",
          ],
          rows: employees.map((e, i) => [
            { v: String(i + 1) },
            { v: e.employeeNo },
            { v: e.name },
            { v: e.department },
            { v: e.position },
            { v: formatLongDateId(e.joinDate) },
            { v: formatRupiahId(e.baseSalary), num: true },
            { v: formatRupiahId(e.fixedAllowance), num: true },
            { v: "diisi Payroll", pending: true },
            { v: "diisi Payroll", pending: true },
          ]),
        },
      ];
    }

    if (filename.startsWith("Riwayat penghasilan") && summary) {
      const thrMonthName = period.thrHistoryMonth
        ? LONG_MONTHS_ID[period.thrHistoryMonth - 1]
        : null;
      return summary.employees.map((emp) => ({
        name: emp.name.split(" ")[0],
        title: `Riwayat penghasilan ${emp.name} (${emp.employeeNo}, ${emp.ptkp}), Januari–November ${year}${thrMonthName ? ` · THR pada bulan ${thrMonthName}` : ""}`,
        headers: [
          "Bulan",
          "Upah",
          "Lembur",
          "THR",
          "Premi persh.",
          "Bruto",
          "Tarif TER",
          "PPh 21",
          "JHT + JP",
        ],
        rows: emp.ytdRows.map((row) => [
          { v: row.monthLabel },
          { v: formatRupiahId(row.monthlyWage), num: true },
          { v: formatRupiahId(row.overtimePay), num: true },
          { v: formatRupiahId(row.thrAmount), num: true },
          { v: formatRupiahId(row.employerPremium), num: true },
          { v: formatRupiahId(row.grossIncome), num: true },
          { v: formatPercentLabelId(row.terRate), num: true },
          { v: formatSignedRpId(row.pph21), num: true },
          { v: formatRupiahId(row.employeePensionContribution), num: true },
        ]),
        foot: [
          { v: "Jan–Nov" },
          { v: "" },
          { v: "" },
          { v: "" },
          { v: "" },
          { v: formatRupiahId(emp.ytdGrossTotal ?? 0), num: true },
          { v: "" },
          { v: formatSignedRpId(emp.ytdPph21Total ?? 0), num: true },
          { v: formatRupiahId(emp.ytdPensionTotal ?? 0), num: true },
        ],
      }));
    }

    return [
      {
        name: "Data",
        title: filename,
        headers: ["Keterangan"],
        rows: [[{ v: attachment.caption }]],
      },
    ];
  };

  const isPdf = attachment.kind === "pdf";
  const pdfPages = isPdf ? renderPdfPages() : [];
  const xlsxSheets = !isPdf ? buildXlsxSheets() : [];
  const currentSheet = xlsxSheets[activeSheet] ?? xlsxSheets[0];

  return (
    <div
      ref={overlayRef}
      tabIndex={-1}
      className={styles.viewerOverlay}
      role="dialog"
      aria-modal="true"
      aria-label={`Lampiran ${filename}`}
    >
      <div className={styles.viewerToolbar}>
        <button
          ref={backBtnRef}
          type="button"
          className="ioda-btn ioda-btn--secondary ioda-btn--sm"
          onClick={onClose}
        >
          <i className="fa-solid fa-arrow-left ioda-btn__icon" aria-hidden="true" />
          <span>Kembali</span>
        </button>

        <Badge tone={isPdf ? "danger" : "success"}>
          {isPdf ? "PDF" : "XLSX"}
        </Badge>

        <div className={styles.viewerTitleWrap}>
          <strong className={styles.cellTitle}>{filename}</strong>
          <span className={styles.captionText}>
            {isPdf
              ? `${pdfPages.length} halaman`
              : `${xlsxSheets.length} sheet`}{" "}
            · mode baca · Data Contoh
          </span>
        </div>

        <div className={styles.viewerZoom}>
          <Button
            variant="ghost"
            size="sm"
            iconClassName="fa-solid fa-minus"
            aria-label="Perkecil tampilan"
            disabled={zoom <= 60}
            onClick={() => setZoom((z) => Math.max(60, z - 10))}
          >
            <span className={styles.srOnly}>Perkecil</span>
          </Button>
          <button
            type="button"
            className={`${styles.viewerZoomResetBtn} ${styles.monoText}`}
            aria-label="Reset zoom ke 100%"
            title="Reset zoom ke 100%"
            disabled={zoom === 100}
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <Button
            variant="ghost"
            size="sm"
            iconClassName="fa-solid fa-plus"
            aria-label="Perbesar tampilan"
            disabled={zoom >= 160}
            onClick={() => setZoom((z) => Math.min(160, z + 10))}
          >
            <span className={styles.srOnly}>Perbesar</span>
          </Button>
        </div>
      </div>

      <div className={styles.viewerBody}>
        <div
          className={styles.viewerZoomInner}
          style={{ zoom: zoom / 100 }}
        >
          {isPdf ? (
            <div className={styles.docPdfStack}>
              {pdfPages.map((page, idx) => (
                <div key={idx} className={styles.docPageWrap}>
                  {page}
                  <div className={styles.captionText}>
                    Halaman {idx + 1} dari {pdfPages.length}
                  </div>
                </div>
              ))}
            </div>
          ) : currentSheet ? (
            <div className={styles.xlsxWrap}>
              <div className={styles.xlsxFormulaBar}>
                <span className={styles.xlsxCellRef}>A1</span>
                <span className={styles.xlsxFx}>fx</span>
                <span className={styles.wrapText}>{currentSheet.title}</span>
              </div>
              <p className={`${styles.tableScrollHint} ${styles.xlsxScrollHint}`}>
                <i className="fa-solid fa-arrows-left-right" aria-hidden="true" />
                <span>Geser tabel ke samping untuk melihat seluruh kolom.</span>
              </p>
              <div className={styles.tableWrap}>
                <table className={styles.xlsxTable}>
                  <thead>
                    <tr>
                      <th className={styles.xlsxRowNum} />
                      {currentSheet.headers.map((_, colIdx) => (
                        <th key={colIdx}>
                          {String.fromCharCode(65 + colIdx)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className={styles.xlsxRowNum}>1</td>
                      <td
                        colSpan={currentSheet.headers.length}
                        className={styles.xlsxTitleCell}
                      >
                        {currentSheet.title}
                      </td>
                    </tr>
                    <tr className={styles.xlsxHeaderRow}>
                      <td className={styles.xlsxRowNum}>2</td>
                      {currentSheet.headers.map((header) => (
                        <td key={header}>{header}</td>
                      ))}
                    </tr>
                    {currentSheet.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className={styles.xlsxRowNum}>{rIdx + 3}</td>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={[
                              cell.num ? styles.alignRight : "",
                              cell.pending ? styles.xlsxPendingCell : "",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          >
                            {cell.v}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {currentSheet.foot ? (
                      <tr className={styles.xlsxFootRow}>
                        <td className={styles.xlsxRowNum}>
                          {currentSheet.rows.length + 3}
                        </td>
                        {currentSheet.foot.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={cell.num ? styles.alignRight : undefined}
                          >
                            {cell.v}
                          </td>
                        ))}
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              {xlsxSheets.length > 1 ? (
                <div
                  className={styles.xlsxTabs}
                  role="tablist"
                  aria-label="Daftar sheet"
                >
                  {xlsxSheets.map((sheet, idx) => (
                    <button
                      key={sheet.name}
                      type="button"
                      role="tab"
                      aria-selected={idx === activeSheet}
                      className={`${styles.xlsxTabBtn} ${
                        idx === activeSheet ? styles.xlsxTabBtnActive : ""
                      }`}
                      onClick={() => setActiveSheet(idx)}
                    >
                      {sheet.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
