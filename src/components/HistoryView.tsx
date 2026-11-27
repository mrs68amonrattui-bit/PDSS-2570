import { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Download,
  Loader2,
  UserCheck,
} from 'lucide-react';
import {
  downloadMyAssessmentsCsv,
  fetchMyAssessments,
} from '../lib/api';
import {
  PDSS_QUESTIONS,
  getSeverityMeta,
  type AssessmentRecord,
  type MemberProfile,
} from '../types/pdss';

interface HistoryViewProps {
  member: MemberProfile | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onStartAssessment: () => void;
}

const SEVERITY_FILTERS = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'อยู่ในเกณฑ์ปกติ', label: 'ปกติ' },
  { value: 'เริ่มมีอาการเล็กน้อย', label: 'เล็กน้อย' },
  { value: 'มีอาการแพนิคระดับเริ่มต้น', label: 'เริ่มต้น' },
  { value: 'อาการส่งผลต่อการใช้ชีวิต', label: 'ปานกลาง' },
  { value: 'อาการรุนแรงมาก', label: 'รุนแรงมาก' },
];

export function HistoryView({ member, onOpenAuth, onStartAssessment }: HistoryViewProps) {
  const [records, setRecords] = useState<AssessmentRecord[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!member) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyAssessments(filter);
      setRecords(res.assessments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติการประเมินได้');
    } finally {
      setLoading(false);
    }
  }, [member, filter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleDownloadCsv = async () => {
    setExporting(true);
    try {
      await downloadMyAssessmentsCsv();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถส่งออกไฟล์ CSV ได้');
    } finally {
      setExporting(false);
    }
  };

  if (!member) {
    return (
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-8 sm:p-12 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-50 text-pink-600">
          <UserCheck className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-emerald-950">
          เข้าสู่ระบบเพื่อดูประวัติการประเมินรายบุคคล
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-emerald-950/70 leading-relaxed">
          ระบบจะแสดงแนวโน้มคะแนน PDSS ย้อนหลัง ข้อมูลสมาชิกที่ยืนยันตัวตนแล้ว และส่งออกประวัติเป็นไฟล์ CSV สำหรับ Google Sheets ได้ทันที
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="min-h-[44px] rounded-xl bg-pink-600 px-6 text-sm font-semibold text-white hover:bg-pink-700 transition-colors"
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('register')}
            className="min-h-[44px] rounded-xl border border-emerald-300 bg-emerald-50 px-6 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
          >
            สมัครสมาชิกใหม่
          </button>
        </div>
      </section>
    );
  }

  // Chronological points for SVG trend line
  const chronological = [...records].reverse();

  return (
    <div className="space-y-6">
      {/* Member Verification Strip */}
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-700">
              <span>ตรวจสอบผู้ใช้งานสำเร็จ</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">MEMBER ID #{member.member_id}</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-emerald-950">
              {member.full_name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-emerald-950/70">
              <span>@{member.username}</span>
              <span aria-hidden="true">·</span>
              <span>{member.email}</span>
              {member.gender && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>เพศ: {member.gender}</span>
                </>
              )}
              {member.age !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">อายุ {member.age} ปี</span>
                </>
              )}
              {member.phone && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">โทร {member.phone}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={exporting || records.length === 0}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>ส่งออก CSV (ASSESSMENT_LOG)</span>
            </button>
            <button
              type="button"
              onClick={onStartAssessment}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-pink-600 px-4 text-xs font-semibold text-white hover:bg-pink-700 transition-colors whitespace-nowrap"
            >
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              <span>ประเมินครั้งใหม่</span>
            </button>
          </div>
        </div>
      </section>

      {/* Personal Trend Line Chart (when >= 2 assessments exist in current list) */}
      {chronological.length >= 2 && (
        <section className="rounded-2xl border border-emerald-950/10 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-emerald-950">
                แนวโน้มคะแนนความรุนแรงโรคแพนิครายบุคคล
              </h2>
              <p className="text-xs text-emerald-950/60">
                เปรียบเทียบคะแนนรวม (0–28 คะแนน) จากครั้งเก่าสุดไปล่าสุด
              </p>
            </div>
            <span className="font-mono text-xs text-emerald-800 tabular-nums">
              {chronological.length} ครั้ง
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 640 200" className="w-full min-w-[440px] h-48">
              {/* Grid lines at 0, 7, 14, 21, 28 */}
              {[0, 7, 14, 21, 28].map((val) => {
                const y = 170 - (val / 28) * 140;
                return (
                  <g key={val}>
                    <line
                      x1="44"
                      y1={y}
                      x2="620"
                      y2={y}
                      stroke="#E2F1EA"
                      strokeDasharray={val === 0 ? undefined : '4 4'}
                    />
                    <text
                      x="34"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-emerald-950/50 text-[10px] font-mono"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Polyline */}
              <polyline
                fill="none"
                stroke="#EC4899"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chronological
                  .map((r, i) => {
                    const x =
                      chronological.length === 1
                        ? 330
                        : 56 + (i / (chronological.length - 1)) * 548;
                    const y = 170 - (r.total_score / 28) * 140;
                    return `${x},${y}`;
                  })
                  .join(' ')}
              />

              {/* Data Points */}
              {chronological.map((r, i) => {
                const x =
                  chronological.length === 1
                    ? 330
                    : 56 + (i / (chronological.length - 1)) * 548;
                const y = 170 - (r.total_score / 28) * 140;
                return (
                  <g key={r.log_id}>
                    <circle
                      cx={x}
                      cy={y}
                      r="5.5"
                      fill="#10B981"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <text
                      x={x}
                      y={y - 10}
                      textAnchor="middle"
                      className="fill-emerald-950 text-[11px] font-mono font-semibold"
                    >
                      {r.total_score}
                    </text>
                    <text
                      x={x}
                      y="190"
                      textAnchor="middle"
                      className="fill-emerald-950/55 text-[9px] font-mono"
                    >
                      #{r.log_id}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      )}

      {/* Filter & Records Table */}
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <h2 className="font-display text-lg font-bold text-emerald-950">
            ประวัติการประเมิน ({records.length})
          </h2>

          {/* Interactive Filter Segmented Bar */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-emerald-50 p-1">
            {SEVERITY_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === f.value
                    ? 'bg-white text-pink-600 font-semibold shadow-xs'
                    : 'text-emerald-950/70 hover:text-emerald-950'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-16 rounded-xl bg-emerald-50/70 animate-pulse" />
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-emerald-950/75">
              {filter === 'all'
                ? 'ยังไม่มีประวัติการประเมินในบัญชีของคุณ'
                : 'ไม่พบประวัติการประเมินในระดับความรุนแรงที่เลือก'}
            </p>
            <button
              type="button"
              onClick={filter === 'all' ? onStartAssessment : () => setFilter('all')}
              className="mt-4 min-h-[42px] rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
            >
              {filter === 'all' ? 'เริ่มทำแบบประเมินครั้งแรก' : 'แสดงประวัติทั้งหมด'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-emerald-950/10">
            {records.map((rec) => {
              const meta = getSeverityMeta(rec.total_score);
              const isOpen = expandedId === rec.log_id;
              const scores = [
                rec.q1_score,
                rec.q2_score,
                rec.q3_score,
                rec.q4_score,
                rec.q5_score,
                rec.q6_score,
                rec.q7_score,
              ];

              return (
                <div key={rec.log_id} className="py-4 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : rec.log_id)}
                    className="flex w-full items-center justify-between gap-4 text-left hover:bg-emerald-50/40 rounded-xl p-2 -mx-2 transition-colors"
                    aria-expanded={isOpen}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="text-2xl shrink-0" role="img" aria-label={meta.level}>
                        {meta.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-emerald-950">
                            {rec.severity_level}
                          </span>
                          <span aria-hidden="true" className="text-emerald-950/30">
                            ·
                          </span>
                          <span className="font-mono text-xs text-emerald-950/60 tabular-nums">
                            #{rec.log_id}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-emerald-950/65 tabular-nums">
                          <span>{rec.assessed_at}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              rec.has_agoraphobia ? 'text-pink-700 font-medium' : 'text-emerald-700'
                            }
                          >
                            {rec.has_agoraphobia
                              ? 'พบภาวะกลัวที่ชุมชน (Q4 ≥ 1)'
                              : 'ไม่พบภาวะกลัวที่ชุมชน'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <div className="font-mono text-lg font-bold text-emerald-950 tabular-nums">
                          {rec.total_score}
                          <span className="text-xs font-normal text-emerald-950/50"> / 28</span>
                        </div>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-emerald-950/50" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-emerald-950/50" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="mt-3 rounded-xl bg-emerald-50/50 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      {PDSS_QUESTIONS.map((q, idx) => (
                        <div
                          key={q.id}
                          className="flex items-center justify-between border-b border-emerald-950/5 pb-1.5 sm:border-b-0 sm:pb-0"
                        >
                          <span className="text-emerald-950/75">
                            ข้อ {q.id}. {q.shortTitle}
                          </span>
                          <span className="font-mono font-semibold text-emerald-950 tabular-nums">
                            {scores[idx]} / 4
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
