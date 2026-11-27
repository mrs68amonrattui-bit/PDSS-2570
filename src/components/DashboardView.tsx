import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  ShieldAlert,
  UploadCloud,
  Users,
} from 'lucide-react';
import { fetchDashboardStats, getAuthToken, syncPendingToSheets } from '../lib/api';
import { getSeverityMeta, type DashboardStats } from '../types/pdss';

const APPS_SCRIPT_CODE = `var SPREADSHEET_ID = '1er2mhN1F92QWEBl_O_5CC-jiMyGtSKPiExR_xXet4aA';
var MEMBER_HEADERS = ['member_id','username','password','full_name','gender','birth_date','email','phone','created_at'];
var ASSESSMENT_HEADERS = ['log_id','member_id','q1_score','q2_score','q3_score','q4_score','q5_score','q6_score','q7_score','total_score','has_agoraphobia','severity_level','assessed_at'];

function getOrCreateSheet(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}
function idExists(sheet, idValue) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  var vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]) === String(idValue)) return true;
  return false;
}
function doGet() {
  try {
    return HtmlService.createHtmlOutputFromFile('index')
      .setTitle('PDSS MindCare — ระบบประเมินความรุนแรงโรคแพนิค')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
  } catch (e) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, service: 'PDSS MindCare Google Sheets API' })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var ss = SpreadsheetApp.openById(body.spreadsheetId || SPREADSHEET_ID);
    if (body.action === 'append_member' && Array.isArray(body.row)) {
      var ms = getOrCreateSheet(ss, 'MEMBER', MEMBER_HEADERS);
      if (!idExists(ms, body.row[0])) ms.appendRow(body.row);
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }
    if (body.action === 'append_assessment' && Array.isArray(body.row)) {
      var as = getOrCreateSheet(ss, 'ASSESSMENT_LOG', ASSESSMENT_HEADERS);
      if (!idExists(as, body.row[0])) as.appendRow(body.row);
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: false })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}`;

interface DashboardViewProps {
  onStartAssessment: () => void;
}

export function DashboardView({ onStartAssessment }: DashboardViewProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดแดชบอร์ดสถิติได้');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSyncPending = async () => {
    if (!getAuthToken()) {
      setSyncMsg('กรุณาเข้าสู่ระบบก่อนกดซิงค์ข้อมูลย้อนหลัง');
      return;
    }
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await syncPendingToSheets();
      if (!res.configured) {
        setSyncMsg('ยังไม่ได้ตั้งค่า GOOGLE_APPS_SCRIPT_URL หรือ Service Account ใน Secrets');
      } else {
        setSyncMsg(
          `ซิงค์เข้า Google Sheets สำเร็จ: สมาชิก ${res.syncedMembers} รายการ, ผลประเมิน ${res.syncedAssessments} รายการ`
        );
        await loadStats();
      }
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'ไม่สามารถซิงค์ข้อมูลได้');
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-emerald-950/10 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-white border border-emerald-950/10 animate-pulse" />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-sm font-semibold text-rose-900">{error || 'ไม่พบข้อมูลสถิติ'}</p>
        <button
          type="button"
          onClick={loadStats}
          className="mt-4 min-h-[42px] rounded-xl bg-pink-600 px-5 text-xs font-semibold text-white hover:bg-pink-700"
        >
          โหลดข้อมูลอีกครั้ง
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950">
            แดชบอร์ดสถิติการประเมิน PDSS
          </h1>
          <p className="mt-1 text-sm text-emerald-950/65">
            ภาพรวมข้อมูลแบบไม่ระบุตัวตนจากตาราง MEMBER และ ASSESSMENT_LOG
          </p>
        </div>

        <button
          type="button"
          onClick={loadStats}
          className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-emerald-950/15 bg-white px-4 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors self-start sm:self-auto"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>รีเฟรชสถิติ</span>
        </button>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-950/65">
            <span>จำนวนการประเมินทั้งหมด</span>
            <Activity className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-950 tabular-nums">
            {stats.totalAssessments}
          </div>
          <p className="mt-1 text-xs text-emerald-700">บันทึกใน ASSESSMENT_LOG</p>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-950/65">
            <span>สมาชิกที่ลงทะเบียน</span>
            <Users className="h-4 w-4 text-pink-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-950 tabular-nums">
            {stats.totalMembers}
          </div>
          <p className="mt-1 text-xs text-pink-700">บันทึกใน MEMBER</p>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-950/65">
            <span>คะแนนเฉลี่ยรวม</span>
            <BarChart3 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-950 tabular-nums">
            {stats.averageScore.toFixed(1)}
            <span className="text-sm font-normal text-emerald-950/50"> / 28</span>
          </div>
          <p className="mt-1 text-xs text-emerald-950/65">
            {stats.totalAssessments > 0
              ? getSeverityMeta(Math.round(stats.averageScore)).level
              : 'ยังไม่มีข้อมูลประเมิน'}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-950/65">
            <span>พบภาวะกลัวที่ชุมชน (Q4 ≥ 1)</span>
            <ShieldAlert className="h-4 w-4 text-pink-600" aria-hidden="true" />
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-950 tabular-nums">
            {stats.agoraphobiaRate.toFixed(1)}%
          </div>
          <p className="mt-1 text-xs text-emerald-950/65 tabular-nums">
            {stats.agoraphobiaCount} จาก {stats.totalAssessments} ครั้ง
          </p>
        </div>
      </div>

      {stats.totalAssessments === 0 ? (
        <section className="rounded-2xl border border-emerald-950/10 bg-white p-10 text-center">
          <h2 className="font-display text-xl font-bold text-emerald-950">
            ยังไม่มีข้อมูลการประเมินในระบบ
          </h2>
          <p className="mt-2 text-sm text-emerald-950/70">
            เมื่อมีการส่งแบบประเมิน PDSS กราฟสถิติการกระจายระดับความรุนแรงและค่าเฉลี่ยรายข้อจะแสดงที่นี่ทันที
          </p>
          <button
            type="button"
            onClick={onStartAssessment}
            className="mt-5 min-h-[44px] rounded-xl bg-pink-600 px-6 text-sm font-semibold text-white hover:bg-pink-700 transition-colors"
          >
            ทำแบบประเมินแรก
          </button>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Severity Distribution */}
          <section className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-emerald-950 mb-1">
              สัดส่วนระดับความรุนแรง 5 ระดับ
            </h2>
            <p className="text-xs text-emerald-950/60 mb-5">
              จำแนกตามเกณฑ์คะแนนรวม PDSS (0–28 คะแนน)
            </p>

            <div className="space-y-4">
              {stats.severityDistribution.map((bucket) => (
                <div key={bucket.level} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-emerald-950">{bucket.level}</span>
                    <span className="font-mono text-xs text-emerald-950/75 tabular-nums">
                      {bucket.count} ครั้ง ({bucket.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-emerald-50">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.max(bucket.percentage, bucket.count > 0 ? 4 : 0)}%`,
                        backgroundColor: bucket.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Question Averages Q1-Q7 */}
          <section className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-emerald-950 mb-1">
              คะแนนเฉลี่ยรายคำถาม (Q1–Q7)
            </h2>
            <p className="text-xs text-emerald-950/60 mb-5">
              ค่าเฉลี่ยคะแนนแต่ละมิติ (เต็ม 4.00 คะแนน) เพื่อดูด้านที่ส่งผลกระทบมากที่สุด
            </p>

            <div className="space-y-4">
              {stats.questionAverages.map((q) => {
                const widthPct = (q.average / 4) * 100;
                return (
                  <div key={q.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-emerald-950">
                        <span className="font-mono text-pink-600 mr-1.5">{q.key}</span>
                        {q.shortTitle}
                      </span>
                      <span className="font-mono text-xs font-semibold text-emerald-950 tabular-nums">
                        {q.average.toFixed(2)} / 4.00
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-50">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-pink-500 transition-all duration-300"
                        style={{ width: `${Math.max(widthPct, q.average > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Recent Assessment Activity Table (Anonymized) */}
      {stats.recentLogs.length > 0 && (
        <section className="rounded-2xl border border-emerald-950/10 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-emerald-950 mb-1">
            รายการประเมินล่าสุดในระบบ
          </h2>
          <p className="text-xs text-emerald-950/60 mb-4">
            แสดงเฉพาะข้อมูลเชิงสถิติโดยไม่เปิดเผยชื่อหรือข้อมูลส่วนบุคคลของผู้ทำแบบประเมิน
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-emerald-950/10 text-xs font-semibold text-emerald-950/65">
                  <th className="py-2.5 pr-4">Log ID</th>
                  <th className="py-2.5 px-4">วันเวลาที่ประเมิน</th>
                  <th className="py-2.5 px-4">ประเภทผู้ประเมิน</th>
                  <th className="py-2.5 px-4 text-right">คะแนนรวม</th>
                  <th className="py-2.5 px-4">ภาวะกลัวที่ชุมชน</th>
                  <th className="py-2.5 pl-4">ผลการแปลความหมาย</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/10 text-sm">
                {stats.recentLogs.map((row) => {
                  const meta = getSeverityMeta(row.total_score);
                  return (
                    <tr key={row.log_id} className="hover:bg-emerald-50/40">
                      <td className="py-3 pr-4 font-mono text-xs text-emerald-950/70 tabular-nums">
                        #{row.log_id}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-emerald-950/80 tabular-nums whitespace-nowrap">
                        {row.assessed_at}
                      </td>
                      <td className="py-3 px-4 text-xs text-emerald-950/75">
                        {row.is_member ? 'สมาชิกในระบบ' : 'ผู้เยี่ยมชมทั่วไป'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-950 tabular-nums">
                        {row.total_score} / 28
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className={row.has_agoraphobia ? 'text-pink-700 font-medium' : 'text-emerald-700'}>
                          {row.has_agoraphobia ? 'มีแนวโน้ม (Q4 ≥ 1)' : 'ไม่มี'}
                        </span>
                      </td>
                      <td className="py-3 pl-4 text-xs font-medium text-emerald-950 whitespace-nowrap">
                        <span className="mr-1.5" aria-hidden="true">
                          {meta.emoji}
                        </span>
                        {row.severity_level}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Google Sheets Integration Info */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-emerald-950">
                การเชื่อมต่อฐานข้อมูล Google Sheets (MEMBER &amp; ASSESSMENT_LOG)
              </h3>
              <p className="mt-1 text-xs text-emerald-950/75 leading-relaxed">
                Target Spreadsheet ID:{' '}
                <code className="font-mono text-emerald-900 bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                  {stats.sheetsStatus.spreadsheetId}
                </code>
              </p>
              <p className="mt-1 text-xs text-emerald-950/70 tabular-nums">
                {stats.sheetsStatus.configured
                  ? `เชื่อมต่อซิงค์อัตโนมัติแล้ว (${stats.sheetsStatus.mode === 'service_account' ? 'Service Account' : 'Apps Script Web App'}) · รอซิงค์: สมาชิก ${stats.sheetsStatus.pendingMembers} / ผลประเมิน ${stats.sheetsStatus.pendingAssessments}`
                  : `พร้อมซิงค์เข้าชีตอัตโนมัติ (รอตั้งค่า GOOGLE_APPS_SCRIPT_URL ใน Secrets · รอซิงค์: สมาชิก ${stats.sheetsStatus.pendingMembers} / ผลประเมิน ${stats.sheetsStatus.pendingAssessments})`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={`https://docs.google.com/spreadsheets/d/${stats.sheetsStatus.spreadsheetId}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>เปิด Google Sheet</span>
            </a>

            {stats.sheetsStatus.configured && (
              <button
                type="button"
                onClick={handleSyncPending}
                disabled={syncing}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {syncing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>ซิงค์ข้อมูลที่ค้าง</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-pink-600 px-3.5 text-xs font-semibold text-white hover:bg-pink-700 transition-colors whitespace-nowrap"
            >
              {showGuide ? 'ซ่อนวิธีตั้งค่า Code.gs' : 'วิธีเชื่อม Google Sheets (Code.gs)'}
            </button>
          </div>
        </div>

        {syncMsg && (
          <p className="rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            {syncMsg}
          </p>
        )}

        {showGuide && (
          <div className="rounded-xl border border-emerald-200 bg-white p-4 space-y-3 text-xs text-emerald-950/85">
            <p className="font-semibold text-emerald-950">
              ขั้นตอนเชื่อม Google Sheet ID <span className="font-mono">1er2mhN1F92QWEBl_O_5CC-jiMyGtSKPiExR_xXet4aA</span> ให้บันทึกอัตโนมัติ (1 นาที):
            </p>
            <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
              <li>
                เปิด Google Sheet ของคุณ แล้วคลิกเมนู <strong>Extensions (ส่วนขยาย) &gt; Apps Script</strong>
              </li>
              <li>
                คัดลอกโค้ดด้านล่างไปวางแทนที่ทั้งหมดแล้วกด Save จากนั้นกด <strong>Deploy &gt; New deployment &gt; Web app</strong> (เลือก <em>Execute as: Me</em> และ <em>Who has access: Anyone</em>)
              </li>
              <li>
                นำ Web app URL ที่ได้ ไปเพิ่มในเมนู <strong>Secrets</strong> ของโปรเจกต์นี้ในชื่อ{' '}
                <code className="font-mono bg-emerald-50 px-1 py-0.5 rounded">GOOGLE_APPS_SCRIPT_URL</code>{' '}
                แล้วข้อมูลสมาชิก (<code className="font-mono">MEMBER</code>) และผลประเมิน (<code className="font-mono">ASSESSMENT_LOG</code>) จะบันทึกลงชีตจริงทันที
              </li>
            </ol>

            <div className="relative">
              <button
                type="button"
                onClick={handleCopyCode}
                className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>คัดลอก Code.gs</span>
                  </>
                )}
              </button>
              <pre className="overflow-x-auto rounded-lg bg-emerald-950 p-3.5 pr-28 text-[11px] font-mono text-emerald-50 leading-relaxed">
                {APPS_SCRIPT_CODE}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
