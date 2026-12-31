"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge, Button, Callout } from "@/shared/ui";
import {
  COMPANY_INFO,
  PAYROLL_ROUTES,
  PROGRAM_OPTIONS,
} from "../constants";
import { saveParticipant, usePayrollMeta } from "../storage";
import type { ProgramOption } from "../types";
import { PayrollShell } from "./PayrollShell";
import { useDialogFocus } from "./useDialogFocus";
import styles from "../styles/payroll.module.css";

interface FormErrors {
  nama?: string;
  program?: string;
  kelas?: string;
}

type InfoModalKind = "bantuan" | "privasi" | null;

export function EntryForm() {
  const router = useRouter();
  const meta = usePayrollMeta();
  const [nama, setNama] = useState("");
  const [program, setProgram] = useState<ProgramOption | "">("");
  const [kelas, setKelas] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [infoModal, setInfoModal] = useState<InfoModalKind>(null);

  const namaRef = useRef<HTMLInputElement>(null);
  const programRef = useRef<HTMLSelectElement>(null);
  const kelasRef = useRef<HTMLInputElement>(null);
  const infoModalRef = useRef<HTMLDivElement>(null);
  const hasAutoFocused = useRef(false);

  useDialogFocus({
    open: Boolean(infoModal),
    containerRef: infoModalRef,
    onClose: () => setInfoModal(null),
  });

  const isReady = Boolean(meta && !meta.participant);

  useEffect(() => {
    if (meta?.participant) {
      router.replace(PAYROLL_ROUTES.dashboard);
    }
  }, [meta, router]);

  useEffect(() => {
    if (isReady && !hasAutoFocused.current) {
      hasAutoFocused.current = true;
      namaRef.current?.focus();
    }
  }, [isReady]);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const trimmedName = nama.trim();
    const letterCount = trimmedName.replace(/[^a-zA-ZÀ-ÿ]/g, "").length;

    if (trimmedName.length === 0) {
      next.nama = "Nama lengkap wajib diisi.";
    } else if (letterCount < 3) {
      next.nama = "Nama lengkap minimal 3 huruf.";
    }

    if (!program || !PROGRAM_OPTIONS.includes(program)) {
      next.program = "Pilih program yang sesuai.";
    }

    if (kelas.trim().length === 0) {
      next.kelas = "Nama kelas wajib diisi.";
    }

    return next;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);

    if (validationErrors.nama) {
      namaRef.current?.focus();
      return;
    }
    if (validationErrors.program) {
      programRef.current?.focus();
      return;
    }
    if (validationErrors.kelas) {
      kelasRef.current?.focus();
      return;
    }

    if (!program) return;

    saveParticipant({
      nama: nama.trim(),
      program,
      kelas: kelas.trim(),
    });
    router.push(PAYROLL_ROUTES.dashboard);
  };

  if (!meta || meta.participant) {
    return (
      <PayrollShell showWorkspaceNav={false}>
        <section className={styles.card} aria-busy="true" aria-label="Memuat">
          <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
          <div className={`${styles.skeletonLine} ${styles.skeletonLineWide}`} />
          <div className={styles.skeletonLine} />
        </section>
      </PayrollShell>
    );
  }

  return (
    <PayrollShell showWorkspaceNav={false}>
      <div className={styles.entryLayout}>
        <section className={styles.card} aria-labelledby="payroll-entry-heading">
          <div className={styles.cardHeader}>
            <div>
              <p className={styles.overlineText}>Identitas peserta</p>
              <h2 id="payroll-entry-heading" className={styles.sectionHeading}>
                Masuk ke ruang latihan Payroll
              </h2>
            </div>
            <Badge tone="warning">Tanpa akun</Badge>
          </div>

          <p className={styles.mutedText}>
            Gunakan data peserta kamu. Nama ini tampil sebagai pengguna di
            seluruh simulator, tanpa perlu akun atau kata sandi.
          </p>

          <form
            className={styles.formStack}
            onSubmit={handleSubmit}
            noValidate
          >
            <div className={styles.fieldGroup}>
              <label htmlFor="payroll-nama" className={styles.fieldLabel}>
                Nama lengkap
              </label>
              <div className={styles.inputWrap}>
                <i
                  className={`fa-regular fa-user ${styles.inputIcon}`}
                  aria-hidden="true"
                />
                <input
                  ref={namaRef}
                  id="payroll-nama"
                  name="nama"
                  type="text"
                  autoComplete="name"
                  value={nama}
                  placeholder="Sesuai nama di kelas"
                  aria-invalid={Boolean(errors.nama)}
                  aria-describedby={
                    errors.nama ? "payroll-nama-error" : undefined
                  }
                  className={`${styles.inputControl} ${styles.inputWithIcon} ${
                    errors.nama ? styles.inputError : ""
                  }`}
                  onChange={(event) => {
                    setNama(event.target.value);
                    if (errors.nama) {
                      setErrors((prev) => ({ ...prev, nama: undefined }));
                    }
                  }}
                />
              </div>
              {errors.nama ? (
                <p
                  id="payroll-nama-error"
                  className={styles.errorMessage}
                  role="alert"
                >
                  <i className="fa-solid fa-circle-xmark" aria-hidden="true" />
                  <span>{errors.nama}</span>
                </p>
              ) : (
                <p className={styles.captionText}>Minimal 3 huruf.</p>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Kelas yang diikuti</span>
              <div className={styles.fieldRow}>
                <div className={styles.fieldGroup}>
                  <select
                    ref={programRef}
                    id="payroll-program"
                    name="program"
                    aria-label="Program"
                    value={program}
                    aria-invalid={Boolean(errors.program)}
                    aria-describedby={
                      errors.program ? "payroll-program-error" : undefined
                    }
                    className={`${styles.inputControl} ${
                      errors.program ? styles.inputError : ""
                    }`}
                    onChange={(event) => {
                      setProgram(event.target.value as ProgramOption | "");
                      if (errors.program) {
                        setErrors((prev) => ({ ...prev, program: undefined }));
                      }
                    }}
                  >
                    <option value="">Pilih program</option>
                    {PROGRAM_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {errors.program ? (
                    <p
                      id="payroll-program-error"
                      className={styles.errorMessage}
                      role="alert"
                    >
                      <i
                        className="fa-solid fa-circle-xmark"
                        aria-hidden="true"
                      />
                      <span>{errors.program}</span>
                    </p>
                  ) : null}
                </div>

                <div className={styles.fieldGroup}>
                  <div className={styles.inputWrap}>
                    <i
                      className={`fa-solid fa-book-open ${styles.inputIcon}`}
                      aria-hidden="true"
                    />
                    <input
                      ref={kelasRef}
                      id="payroll-kelas"
                      name="kelas"
                      type="text"
                      aria-label="Nama kelas"
                      value={kelas}
                      placeholder="Contoh: HR Payroll Batch 5"
                      aria-invalid={Boolean(errors.kelas)}
                      aria-describedby={
                        errors.kelas ? "payroll-kelas-error" : undefined
                      }
                      className={`${styles.inputControl} ${styles.inputWithIcon} ${
                        errors.kelas ? styles.inputError : ""
                      }`}
                      onChange={(event) => {
                        setKelas(event.target.value);
                        if (errors.kelas) {
                          setErrors((prev) => ({ ...prev, kelas: undefined }));
                        }
                      }}
                    />
                  </div>
                  {errors.kelas ? (
                    <p
                      id="payroll-kelas-error"
                      className={styles.errorMessage}
                      role="alert"
                    >
                      <i
                        className="fa-solid fa-circle-xmark"
                        aria-hidden="true"
                      />
                      <span>{errors.kelas}</span>
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className={styles.formActions}>
              <Button
                type="submit"
                variant="primary"
                className={styles.fullWidthBtn}
                iconClassName="fa-solid fa-arrow-right"
              >
                Masuk
              </Button>
            </div>
          </form>

          <Callout tone="info" title="Catatan penyimpanan lokal">
            Identitas dan progres disimpan di perangkat ini (localStorage).
            Nama dan kelas hanya dikirim ke Student Center jika kamu memilih
            Kirim hasil pada tahap akhir nanti.
          </Callout>

          <div className={styles.entryFooter}>
            <span className={styles.captionText}>
              Simulator latihan Ioda Lab · Data Contoh
            </span>
            <div className={styles.entryFooterLinks}>
              <button
                type="button"
                className={styles.textLinkBtn}
                onClick={() => setInfoModal("bantuan")}
              >
                Bantuan
              </button>
              <button
                type="button"
                className={styles.textLinkBtn}
                onClick={() => setInfoModal("privasi")}
              >
                Privasi data
              </button>
            </div>
          </div>
        </section>

        <aside
          className={styles.companyPanel}
          aria-label="Informasi perusahaan simulasi"
        >
          <div className={styles.companyBanner}>
            <div className={styles.periodTitleRow}>
              <Badge tone="brand">Mode Latihan</Badge>
              <Badge tone="warning">Data Contoh</Badge>
            </div>
            <h3 className={styles.companyTitle}>{COMPANY_INFO.name}</h3>
            <p className={styles.mutedText}>
              Kode perusahaan:{" "}
              <span className={styles.monoText}>{COMPANY_INFO.code}</span>
            </p>
          </div>

          <dl className={styles.metaList}>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Peran kamu</dt>
              <dd className={styles.metaValue}>{COMPANY_INFO.role}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Lokasi</dt>
              <dd className={styles.metaValue}>{COMPANY_INFO.location}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Periode tersedia</dt>
              <dd className={styles.metaValue}>1 Demo + 6 kasus latihan</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Aturan akses</dt>
              <dd className={styles.metaValue}>Terbuka berurutan</dd>
            </div>
          </dl>

          <p className={styles.captionText}>
            Seluruh karyawan, angka, dan periode dalam simulator ini merupakan
            Data Contoh fiktif untuk kebutuhan belajar.
          </p>
        </aside>
      </div>

      {infoModal ? (
        <div
          className={styles.modalBackdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setInfoModal(null);
            }
          }}
        >
          <div
            ref={infoModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="payroll-entry-modal-title"
            className={styles.modalPanel}
          >
            <h2 id="payroll-entry-modal-title" className={styles.sectionHeading}>
              {infoModal === "bantuan"
                ? "Bantuan masuk"
                : "Privasi data peserta"}
            </h2>
            <p className={styles.bodyText}>
              {infoModal === "bantuan"
                ? "Tulis nama lengkap sesuai daftar peserta, pilih program (Bootcamp, WPB, Kelas reguler, atau Lainnya), lalu tulis nama kelas kamu. Tidak ada kata sandi di ruang latihan ini."
                : "Nama, program, dan nama kelas disimpan di perangkat ini (localStorage) untuk menampilkan identitas kamu di simulator. Data hanya dikirim ke Student Center jika kamu memilih Kirim hasil di akhir periode. Seluruh data karyawan dan periode adalah Data Contoh."}
            </p>
            <div className={styles.modalActions}>
              <Button variant="primary" onClick={() => setInfoModal(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </PayrollShell>
  );
}
