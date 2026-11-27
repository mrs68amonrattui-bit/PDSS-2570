import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Check, ClipboardCheck, Loader2, RotateCcw } from 'lucide-react';
import { ApiError, submitPdssAssessment } from '../lib/api';
import {
  PDSS_OPTIONS,
  PDSS_QUESTIONS,
  type AssessmentRecord,
  type MemberProfile,
} from '../types/pdss';

interface AssessmentFormProps {
  member: MemberProfile | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onComplete: (assessment: AssessmentRecord) => void;
}

export function AssessmentForm({ member, onOpenAuth, onComplete }: AssessmentFormProps) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [missingIds, setMissingIds] = useState<number[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const questionRefs = useRef<Record<number, HTMLElement | null>>({});

  const answeredCount = Object.keys(answers).length;
  const progressPct = Math.round((answeredCount / PDSS_QUESTIONS.length) * 100);

  const handleSelectOption = (questionId: number, score: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: score }));
    setMissingIds((prev) => prev.filter((id) => id !== questionId));
    if (errorMsg) setErrorMsg(null);
  };

  const handleReset = () => {
    setAnswers({});
    setMissingIds([]);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const missing = PDSS_QUESTIONS.filter((q) => answers[q.id] === undefined).map((q) => q.id);
    if (missing.length > 0) {
      setMissingIds(missing);
      setErrorMsg(`กรุณาเลือกคำตอบให้ครบทั้ง 7 ข้อ (ยังขาดข้อที่ ${missing.join(', ')})`);
      const firstMissingEl = questionRefs.current[missing[0]];
      if (firstMissingEl) {
        firstMissingEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPdssAssessment({
        q1_score: answers[1],
        q2_score: answers[2],
        q3_score: answers[3],
        q4_score: answers[4],
        q5_score: answers[5],
        q6_score: answers[6],
        q7_score: answers[7],
      });
      onComplete(res.assessment);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.missingQuestions) {
          setMissingIds(err.missingQuestions);
        }
      } else {
        setErrorMsg('ไม่สามารถส่งแบบประเมินได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Header Section */}
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800">
              <span>Panic Disorder Severity Scale (PDSS)</span>
              <span aria-hidden="true">·</span>
              <span>7 คำถามมาตรฐาน</span>
              <span aria-hidden="true">·</span>
              <span>ประเมินอาการในช่วง 1 สัปดาห์ที่ผ่านมา</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-emerald-950 leading-tight">
              แบบประเมินความรุนแรงโรคแพนิค
            </h1>

            <p className="max-w-2xl text-base text-emerald-950/75 leading-relaxed">
              ประเมินความถี่ ความรุนแรง ความกังวล และผลกระทบต่อการใช้ชีวิตในช่วงสัปดาห์ที่ผ่านมา
              ระบบจะคำนวณคะแนนรวมอัตโนมัติ (0–28 คะแนน) ตรวจสอบภาวะกลัวที่ชุมชน
              พร้อมแนะนำแนวทางดูแลใจที่เหมาะสมกับคุณ
            </p>

            {member ? (
              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-emerald-900">
                <span>
                  กำลังทำแบบประเมินในชื่อ:{' '}
                  <strong className="font-semibold text-emerald-950">{member.full_name}</strong>
                </span>
                <span aria-hidden="true" className="text-emerald-950/30">
                  |
                </span>
                <span className="text-emerald-700">
                  ผลประเมินจะถูกบันทึกลงประวัติส่วนตัวและตาราง ASSESSMENT_LOG โดยอัตโนมัติ
                </span>
              </div>
            ) : (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-pink-600 px-4 text-sm font-semibold text-white hover:bg-pink-700 transition-colors whitespace-nowrap"
                >
                  สมัครสมาชิกเพื่อเก็บประวัติ
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors whitespace-nowrap"
                >
                  เข้าสู่ระบบ
                </button>
                <span className="text-xs text-emerald-950/60">
                  หรือทำแบบประเมินแบบไม่ระบุตัวตนได้ทันทีด้านล่าง
                </span>
              </div>
            )}
          </div>

          {/* Right Summary Progress Block */}
          <div className="lg:col-span-4 rounded-xl bg-emerald-50/70 p-5 border border-emerald-200/70 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-emerald-950">ความคืบหน้าแบบประเมิน</span>
              <span className="font-mono text-sm font-semibold text-pink-600 tabular-nums">
                {answeredCount} / {PDSS_QUESTIONS.length} ข้อ
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white border border-emerald-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-pink-500 transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="grid grid-cols-7 gap-1.5 pt-1">
              {PDSS_QUESTIONS.map((q) => {
                const isAnswered = answers[q.id] !== undefined;
                const isMissing = missingIds.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() =>
                      questionRefs.current[q.id]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      })
                    }
                    className={`h-9 rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors ${
                      isMissing
                        ? 'border border-rose-400 bg-rose-50 text-rose-700'
                        : isAnswered
                          ? 'bg-emerald-600 text-white'
                          : 'border border-emerald-200 bg-white text-emerald-900/60 hover:border-pink-400'
                    }`}
                    title={`ไปยังข้อที่ ${q.id}`}
                  >
                    {q.id}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-emerald-950/65 leading-relaxed">
              ให้คะแนนตามความรู้สึกจริงในรอบ 1 สัปดาห์ที่ผ่านมา (0 = ไม่มีอาการ ถึง 4 = รุนแรงมาก)
            </p>
          </div>
        </div>
      </section>

      {/* Validation Error Alert */}
      {errorMsg && (
        <div
          className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900"
          role="alert"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">{errorMsg}</p>
            <p className="mt-0.5 text-xs text-rose-800/80">
              ระบบได้เน้นกรอบสีแดงในข้อที่ยังไม่ได้เลือกคำตอบไว้ให้แล้ว
            </p>
          </div>
        </div>
      )}

      {/* 7 PDSS Questions */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {PDSS_QUESTIONS.map((q) => {
          const selectedScore = answers[q.id];
          const isMissing = missingIds.includes(q.id);

          return (
            <section
              key={q.id}
              ref={(el) => {
                questionRefs.current[q.id] = el;
              }}
              className={`rounded-2xl border bg-white p-5 sm:p-7 transition-colors ${
                isMissing
                  ? 'border-rose-400 ring-2 ring-rose-100'
                  : selectedScore !== undefined
                    ? 'border-emerald-300'
                    : 'border-emerald-950/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <span className="font-mono tabular-nums">ข้อที่ {q.id} / 7</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.shortTitle}</span>
                  {q.isAgoraphobiaIndicator && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-pink-600">ตัวชี้วัดภาวะกลัวที่ชุมชน</span>
                    </>
                  )}
                </div>

                {selectedScore !== undefined && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 tabular-nums">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    เลือก {selectedScore} คะแนน
                  </span>
                )}
              </div>

              <h2 className="text-base sm:text-lg font-semibold text-emerald-950 leading-relaxed">
                {q.question}
              </h2>

              {q.note && (
                <p className="mt-2 text-xs text-emerald-950/65 leading-relaxed">{q.note}</p>
              )}

              {/* 5 Tactile Score Options (0-4) */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                {PDSS_OPTIONS.map((opt) => {
                  const active = selectedScore === opt.score;
                  return (
                    <button
                      key={opt.score}
                      type="button"
                      onClick={() => handleSelectOption(q.id, opt.score)}
                      aria-pressed={active}
                      className={`flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 rounded-xl border p-3.5 text-left min-h-[48px] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-500 ${
                        active
                          ? 'border-pink-500 bg-pink-50/70 text-emerald-950 ring-1 ring-pink-500'
                          : 'border-emerald-950/10 bg-emerald-50/30 text-emerald-950/80 hover:border-emerald-400 hover:bg-emerald-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full sm:mb-1">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            active ? 'text-pink-600' : 'text-emerald-700'
                          }`}
                        >
                          {opt.label}
                        </span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border text-xs ${
                            active
                              ? 'border-pink-600 bg-pink-600 text-white'
                              : 'border-emerald-300 bg-white text-transparent'
                          }`}
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3" />
                        </span>
                      </div>
                      <span className="text-xs leading-snug text-emerald-950/80">
                        {opt.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Action Bar */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 rounded-2xl border border-emerald-950/10 bg-white p-5">
          <button
            type="button"
            onClick={handleReset}
            disabled={submitting || answeredCount === 0}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-950/15 bg-white px-5 text-sm font-medium text-emerald-900 hover:bg-emerald-50 disabled:opacity-45 transition-colors"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>ล้างคำตอบทั้งหมด</span>
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-pink-600 px-7 text-sm font-semibold text-white hover:from-emerald-700 hover:to-pink-700 disabled:opacity-60 transition-all shadow-sm"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            )}
            <span>คำนวณคะแนนและดูผลประเมิน</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
}
