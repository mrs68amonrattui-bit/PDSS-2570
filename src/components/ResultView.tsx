import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import {
  PDSS_QUESTIONS,
  getSeverityMeta,
  type AssessmentRecord,
  type MemberProfile,
} from '../types/pdss';

interface ResultViewProps {
  assessment: AssessmentRecord;
  member: MemberProfile | null;
  onRetake: () => void;
  onViewHistory: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export function ResultView({
  assessment,
  member,
  onRetake,
  onViewHistory,
  onOpenAuth,
}: ResultViewProps) {
  const meta = getSeverityMeta(assessment.total_score);
  const [breathingActive, setBreathingActive] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'เข้า' | 'กลั้น' | 'ผ่อน'>('เข้า');
  const [secondsLeft, setSecondsLeft] = useState(4);

  useEffect(() => {
    if (!breathingActive) {
      setBreathPhase('เข้า');
      setSecondsLeft(4);
      return;
    }

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setBreathPhase((curr) => {
          if (curr === 'เข้า') {
            setSecondsLeft(4);
            return 'กลั้น';
          }
          if (curr === 'กลั้น') {
            setSecondsLeft(6);
            return 'ผ่อน';
          }
          setSecondsLeft(4);
          return 'เข้า';
        });
        return 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [breathingActive]);

  const itemScores = [
    assessment.q1_score,
    assessment.q2_score,
    assessment.q3_score,
    assessment.q4_score,
    assessment.q5_score,
    assessment.q6_score,
    assessment.q7_score,
  ];

  // SVG Radial Gauge math
  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0, assessment.total_score / 28));
  const strokeDashoffset = circumference * (1 - pct);

  return (
    <div className="space-y-8">
      {/* Main Visual Result Hero */}
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-4 mb-6 text-xs text-emerald-950/65">
          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
            <span>รหัสผลประเมิน #{assessment.log_id}</span>
            <span aria-hidden="true">·</span>
            <span>{assessment.assessed_at}</span>
            {member && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-medium text-emerald-800">{member.full_name}</span>
              </>
            )}
          </div>
          <span className="text-emerald-700 font-medium">
            {assessment.sheets_synced
              ? 'บันทึกลงฐานข้อมูลและ Google Sheets (ASSESSMENT_LOG) แล้ว'
              : 'บันทึกผลลงตาราง ASSESSMENT_LOG เรียบร้อยแล้ว'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* SVG Score Gauge + Emoji */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center py-2">
            <div className="relative flex h-48 w-48 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 180 180" aria-hidden="true">
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke="#E6F4EE"
                  strokeWidth="14"
                />
                <circle
                  cx="90"
                  cy="90"
                  r={radius}
                  fill="none"
                  stroke={meta.accentHex}
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-4xl leading-none" role="img" aria-label={meta.level}>
                  {meta.emoji}
                </span>
                <div className="mt-2 font-mono text-3xl font-bold text-emerald-950 tabular-nums">
                  {assessment.total_score}
                  <span className="text-base font-normal text-emerald-950/50"> / 28</span>
                </div>
                <span className="text-xs font-medium text-emerald-950/65">{meta.rangeLabel}</span>
              </div>
            </div>
          </div>

          {/* Interpretation Copy & Agoraphobia Condition */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              <span style={{ color: meta.accentHex }}>ผลการแปลความหมาย: {meta.level}</span>
              <span aria-hidden="true" className="text-emerald-950/30">
                ·
              </span>
              <span className="text-emerald-950/70">เกณฑ์ {meta.shortLabel}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950 leading-snug">
              {meta.headline}
            </h1>

            <p className="text-base text-emerald-950/80 leading-relaxed">{meta.summary}</p>

            {/* Q4 Agoraphobia Detection */}
            <div
              className={`rounded-xl border p-4 ${
                assessment.has_agoraphobia
                  ? 'border-pink-200 bg-pink-50/70 text-pink-950'
                  : 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
              }`}
            >
              <div className="flex items-start gap-3">
                {assessment.has_agoraphobia ? (
                  <ShieldAlert className="h-5 w-5 shrink-0 text-pink-600 mt-0.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <p className="text-sm font-semibold">
                    {assessment.has_agoraphobia
                      ? `ตรวจพบแนวโน้มภาวะกลัวที่ชุมชน (Agoraphobia) ร่วมด้วย — ข้อ 4 ได้ ${assessment.q4_score} คะแนน`
                      : 'ไม่พบแนวโน้มภาวะกลัวที่ชุมชน (Agoraphobia) — ข้อ 4 ได้ 0 คะแนน'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed opacity-85">
                    {assessment.has_agoraphobia
                      ? 'คุณอาจมีความกังวลหรือหลีกเลี่ยงสถานที่ที่รู้สึกว่าออกยากเมื่อเกิดอาการ ควรค่อยๆ ฝึกเทคนิคผ่อนคลายก่อนเข้าสู่สถานการณ์จริง หรือปรึกษานักจิตวิทยาเพื่อฝึกการเผชิญหน้าอย่างปลอดภัย'
                      : 'คุณยังไม่มีพฤติกรรมหลีกเลี่ยงสถานที่สาธารณะหรือสถานการณ์ปิดทึบเนื่องจากความกลัวอาการแพนิค'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two-Column Breakdown & Personalized Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Item Score Breakdown */}
        <section className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-emerald-950 mb-1">
            คะแนนรายข้อทั้ง 7 ด้าน
          </h2>
          <p className="text-xs text-emerald-950/60 mb-5">
            แสดงระดับคะแนนรายมิติตั้งแต่ 0 (ไม่มีอาการ) ถึง 4 (รุนแรงมาก)
          </p>

          <div className="space-y-4">
            {PDSS_QUESTIONS.map((q, idx) => {
              const score = itemScores[idx];
              const barPct = (score / 4) * 100;
              return (
                <div key={q.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-emerald-950">
                      <span className="font-mono text-emerald-700 mr-1.5 tabular-nums">
                        Q{q.id}
                      </span>
                      {q.shortTitle}
                    </span>
                    <span className="font-mono font-semibold text-emerald-950 tabular-nums">
                      {score} / 4
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-50">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        score >= 3
                          ? 'bg-pink-500'
                          : score >= 1
                            ? 'bg-emerald-500'
                            : 'bg-emerald-200'
                      }`}
                      style={{ width: `${Math.max(barPct, score === 0 ? 4 : barPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Tailored Self-Care & Interactive Breathing Tool */}
        <section className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-white p-6 flex flex-col justify-between space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-emerald-950 mb-1">
              คำแนะนำการดูแลตนเองตามผลประเมิน
            </h2>
            <p className="text-xs text-emerald-950/60 mb-4">
              แนวทางปฏิบัติที่เหมาะสมกับระดับคะแนนของคุณในขณะนี้
            </p>

            <ul className="space-y-3">
              {meta.recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-emerald-950/85">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 font-mono text-xs font-semibold text-emerald-800 tabular-nums">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{rec}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Interactive 4-4-6 Box Breathing Helper */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Wind className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-emerald-950">ฝึกหายใจคลายแพนิค (4-4-6)</p>
                  <p className="text-xs text-emerald-950/65">
                    {breathingActive
                      ? `หายใจ${breathPhase} · นับ ${secondsLeft} วินาที`
                      : 'ช่วยชะลออัตราการเต้นของหัวใจเมื่อรู้สึกตื่นตระหนก'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBreathingActive((prev) => !prev)}
                className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  breathingActive
                    ? 'bg-pink-600 text-white hover:bg-pink-700'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {breathingActive ? 'หยุดฝึก' : 'เริ่มฝึกหายใจ'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Hotline Support Banner when elevated */}
      {meta.needsMedicalCare && (
        <section className="rounded-2xl border border-pink-200 bg-pink-50/70 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <PhoneCall className="h-6 w-6 shrink-0 text-pink-600 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="font-display text-base font-bold text-pink-950">
                  ต้องการคำปรึกษาจากผู้เชี่ยวชาญด้านสุขภาพจิต
                </h3>
                <p className="mt-1 text-sm text-pink-900/80">
                  สามารถติดต่อสายด่วนสุขภาพจิต กรมสุขภาพจิต โทร. 1323 (บริการฟรีตลอด 24 ชั่วโมง)
                  หรือนำผลคะแนนนี้ไปปรึกษาแพทย์/นักจิตวิทยาใกล้บ้าน
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Bottom Navigation Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onRetake}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-emerald-950/15 bg-white px-5 text-sm font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>ทำแบบประเมินใหม่อีกครั้ง</span>
        </button>

        {member ? (
          <button
            type="button"
            onClick={onViewHistory}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-pink-600 px-6 text-sm font-semibold text-white hover:bg-pink-700 transition-colors"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>ดูประวัติการประเมินของฉัน</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-pink-600 px-6 text-sm font-semibold text-white hover:bg-pink-700 transition-colors"
          >
            <span>สมัครสมาชิกเพื่อเก็บประวัติครั้งถัดไป</span>
          </button>
        )}
      </div>
    </div>
  );
}
