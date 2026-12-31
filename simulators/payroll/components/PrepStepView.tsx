"use client";

import { Badge, Button } from "@/shared/ui";
import type { PayrollWorkspaceContent } from "../content";
import type {
  PayrollCaseState,
  PayrollQuizOption,
} from "../types";
import { formatLongDateId } from "../format";
import { isPreparationComplete } from "../workspace";
import styles from "../styles/payroll.module.css";

const QUIZ_OPTIONS: ReadonlyArray<PayrollQuizOption> = ["A", "B", "C"];

export interface PrepStepViewProps {
  content: PayrollWorkspaceContent;
  caseState: PayrollCaseState;
  isDemoPeriod: boolean;
  onOpenEmployees: () => void;
  onOpenAttendance: () => void;
  onOpenSop: () => void;
  onAnswerSopQuiz: (order: number, option: PayrollQuizOption) => void;
  onStartPayroll: () => void;
}

/**
 * Langkah 1: Persiapan (mengikuti PRD revisi 3.1 dan Prototype v6 app.js:124–137).
 * - 4 butir checklist (butir 1 & 2 otomatis selesai; butir 3 wajib buka SOP; butir 4 wajib jawab 4 soal).
 * - Verifikasi SOP terkunci setelah dijawab, menampilkan pembahasan sesuai sheet "Kuis".
 * - Pada mode Demo: seluruh checklist & jawaban benar tampil dalam mode baca.
 */
export function PrepStepView({
  content,
  caseState,
  isDemoPeriod,
  onOpenEmployees,
  onOpenAttendance,
  onOpenSop,
  onAnswerSopQuiz,
  onStartPayroll,
}: PrepStepViewProps) {
  const { period, documentNumber, schedule, sopQuizzes } = content;
  const isLive = !isDemoPeriod && caseState.currentStage === 0;

  const sopDone = isDemoPeriod ? true : caseState.sopRead;
  const effectiveAnswers: Record<number, PayrollQuizOption> = isDemoPeriod
    ? Object.fromEntries(sopQuizzes.map((q) => [q.order, q.correctOption]))
    : caseState.sopQuizAnswers;

  const answeredCount = sopQuizzes.filter(
    (q) => effectiveAnswers[q.order] !== undefined
  ).length;
  const quizDone = answeredCount === sopQuizzes.length;
  const allReady = isDemoPeriod
    ? true
    : isPreparationComplete(caseState, sopQuizzes.length);

  const checklistItems = [
    {
      number: 1,
      title: "Data karyawan dan perubahan bulan ini",
      description: "Karyawan baru, resign, unpaid leave, dan status PTKP.",
      done: true,
      action: "employees" as const,
    },
    {
      number: 2,
      title: "Kehadiran dan lembur sampai cut-off",
      description: "Hari kerja dibayar dan timesheet lembur yang sudah disetujui.",
      done: true,
      action: "attendance" as const,
    },
    {
      number: 3,
      title: "Kebijakan dan SOP periode ini dibaca",
      description:
        "Rumus per komponen untuk setiap bagian. Wajib dibuka sebelum memulai.",
      done: sopDone,
      action: "sop" as const,
    },
    {
      number: 4,
      title: "Verifikasi pemahaman SOP",
      description: `Jawab ${sopQuizzes.length} pertanyaan di bawah. Pembahasan muncul setelah menjawab. Tidak memengaruhi akurasi input.`,
      done: quizDone,
      action: "quiz" as const,
    },
  ];

  const completedChecklistCount = checklistItems.filter(
    (item) => item.done
  ).length;

  const cutoffMonth = period.periodLabel;
  const taxMethodLabel =
    period.taxMethod === "Pasal 17"
      ? "Pasal 17 setahun, masa pajak terakhir"
      : "TER bulanan (PP 58/2023)";

  return (
    <div className={styles.workspaceGrid}>
      <div className={styles.columnStack}>
        <section
          className={styles.card}
          aria-labelledby="payroll-prep-checklist-heading"
          data-tour="prep-checklist"
        >
          <div className={styles.cardHeader}>
            <h3
              id="payroll-prep-checklist-heading"
              className={styles.cardTitle}
            >
              Checklist sebelum memproses payroll
            </h3>
            <Badge
              tone={
                completedChecklistCount === checklistItems.length
                  ? "success"
                  : "neutral"
              }
            >
              {completedChecklistCount} dari {checklistItems.length} selesai
            </Badge>
          </div>

          <ul className={styles.checklist}>
            {checklistItems.map((item) => (
              <li key={item.number} className={styles.checklistRow}>
                <span
                  className={
                    item.done
                      ? `${styles.checkIcon} ${styles.checkIconDone}`
                      : styles.checkIcon
                  }
                  aria-hidden="true"
                >
                  {item.done ? (
                    <i className="fa-solid fa-check" />
                  ) : null}
                </span>
                <div className={styles.checklistText}>
                  <span className={styles.cellTitle}>
                    {item.number}. {item.title}
                  </span>
                  <span className={styles.captionText}>{item.description}</span>
                </div>
                {item.action === "employees" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconClassName="fa-regular fa-eye"
                    onClick={onOpenEmployees}
                  >
                    Lihat
                  </Button>
                ) : item.action === "attendance" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconClassName="fa-regular fa-eye"
                    onClick={onOpenAttendance}
                  >
                    Lihat
                  </Button>
                ) : item.action === "sop" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    iconClassName="fa-regular fa-file-lines"
                    onClick={onOpenSop}
                  >
                    Baca SOP
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section
          className={styles.card}
          aria-labelledby="payroll-prep-quiz-heading"
          data-tour="prep-quiz"
        >
          <div className={styles.cardHeader}>
            <div>
              <h3 id="payroll-prep-quiz-heading" className={styles.cardTitle}>
                Verifikasi pemahaman SOP
              </h3>
              <p className={styles.captionText}>
                Tidak memengaruhi skor akurasi input pertama.
              </p>
            </div>
            <Badge tone={quizDone ? "success" : "neutral"}>
              {answeredCount} dari {sopQuizzes.length} dijawab
            </Badge>
          </div>

          <div className={styles.quizStack}>
            {sopQuizzes.map((quiz) => {
              const selected = effectiveAnswers[quiz.order];
              const isAnswered = selected !== undefined;
              const isRight = selected === quiz.correctOption;
              const wrongReason =
                isAnswered && !isRight ? quiz.wrongReasons[selected] : null;

              return (
                <div
                  key={`${quiz.caseId}-${quiz.order}`}
                  className={styles.quizCard}
                >
                  <fieldset className={styles.quizItem}>
                    <legend className={styles.quizQuestion}>
                      {quiz.order}. {quiz.question}
                    </legend>

                    <div className={styles.quizOptions}>
                      {QUIZ_OPTIONS.map((opt) => {
                        const isCorrectOption = opt === quiz.correctOption;
                        const isSelected = selected === opt;
                        const optClass = !isAnswered
                          ? styles.quizOption
                          : isCorrectOption
                            ? `${styles.quizOption} ${styles.quizOptionCorrect}`
                            : isSelected
                              ? `${styles.quizOption} ${styles.quizOptionWrong}`
                              : styles.quizOption;

                        return (
                          <label key={opt} className={optClass}>
                            <input
                              type="radio"
                              name={`sop-quiz-${quiz.caseId}-${quiz.order}`}
                              value={opt}
                              checked={isSelected}
                              disabled={isAnswered || !isLive}
                              onChange={() => onAnswerSopQuiz(quiz.order, opt)}
                            />
                            <span className={styles.quizOptionText}>
                              {opt}. {quiz.options[opt]}
                            </span>
                            {isAnswered && isCorrectOption ? (
                              <i
                                className={`fa-solid fa-circle-check ${styles.iconSuccess}`}
                                aria-label="Jawaban benar"
                              />
                            ) : null}
                            {isAnswered && isSelected && !isCorrectOption ? (
                              <i
                                className={`fa-solid fa-circle-xmark ${styles.iconDanger}`}
                                aria-label="Jawaban keliru"
                              />
                            ) : null}
                          </label>
                        );
                      })}
                    </div>

                    {isAnswered ? (
                      <div
                        className={
                          isRight
                            ? `${styles.quizFeedback} ${styles.quizFeedbackCorrect}`
                            : `${styles.quizFeedback} ${styles.quizFeedbackWrong}`
                        }
                        role="status"
                      >
                        <strong className={styles.cellTitle}>
                          {isRight
                            ? "Sesuai SOP."
                            : `Belum sesuai. Jawaban yang benar: ${quiz.correctOption}. ${quiz.options[quiz.correctOption]}.`}
                        </strong>
                        <p className={styles.bodyText}>
                          {quiz.explanationCorrect}
                        </p>
                        {wrongReason ? (
                          <p className={styles.captionText}>
                            Kenapa pilihan kamu keliru: {wrongReason}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </fieldset>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <aside className={styles.columnStack} aria-label="Ringkasan periode">
        <section className={styles.card}>
          <h3 className={styles.cardTitle}>Ringkasan periode</h3>
          <dl className={styles.metaList}>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>No. dokumen</dt>
              <dd className={`${styles.metaValue} ${styles.monoText}`}>
                {documentNumber}
              </dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Periode</dt>
              <dd className={styles.metaValue}>{period.periodLabel}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Jenis proses</dt>
              <dd className={styles.metaValue}>{period.processType}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Unit</dt>
              <dd className={styles.metaValue}>Tim {period.team}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Hari kerja</dt>
              <dd className={styles.metaValue}>
                {period.workingDays} hari, Senin sampai Jumat
              </dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Cut-off input</dt>
              <dd className={styles.metaValue}>
                {schedule.cutoffDay} {cutoffMonth}
              </dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Approval</dt>
              <dd className={styles.metaValue}>
                {schedule.approvalDay} {cutoffMonth}
              </dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Tanggal bayar</dt>
              <dd className={styles.metaValue}>
                {formatLongDateId(period.payDate)}
              </dd>
            </div>
            <div className={styles.metaRow}>
              <dt className={styles.metaTerm}>Metode PPh 21</dt>
              <dd className={styles.metaValue}>{taxMethodLabel}</dd>
            </div>
          </dl>
        </section>
      </aside>

      <div className={styles.workspaceActionBar}>
        {isDemoPeriod ? (
          <>
            <span className={styles.mutedText}>
              Contoh: persiapan sudah selesai (mode baca).
            </span>
            <Button
              variant="primary"
              iconClassName="fa-solid fa-arrow-right"
              onClick={onStartPayroll}
            >
              Langkah berikutnya
            </Button>
          </>
        ) : !isLive ? (
          <>
            <span className={styles.mutedText}>Persiapan sudah selesai.</span>
            <Button
              variant="secondary"
              iconClassName="fa-solid fa-arrow-right"
              onClick={onStartPayroll}
            >
              Ke langkah berikutnya
            </Button>
          </>
        ) : (
          <>
            <span
              className={allReady ? styles.statusTextOk : styles.statusTextWarn}
            >
              {allReady
                ? "Checklist lengkap. Payroll siap diproses."
                : !sopDone
                  ? "Buka Kebijakan dan SOP dulu."
                  : "Jawab semua pertanyaan verifikasi."}
            </span>
            <Button
              variant="primary"
              iconClassName="fa-solid fa-arrow-right"
              disabled={!allReady}
              onClick={onStartPayroll}
            >
              Mulai proses payroll
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
