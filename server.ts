import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import db, {
  createSession,
  deleteSession,
  getMemberBySessionToken,
  hashPassword,
  interpretSeverity,
  toPublicMember,
  verifyPassword,
  type DbAssessmentLog,
  type DbMember,
} from './server/db.ts';
import {
  getSheetsSyncConfig,
  syncAllPendingToGoogleSheets,
  syncAssessmentToGoogleSheets,
  syncMemberToGoogleSheets,
} from './server/sheetsSync.ts';

interface AuthenticatedRequest extends Request {
  member?: DbMember;
  sessionToken?: string;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (token) {
    const member = getMemberBySessionToken(token);
    if (member) {
      req.member = member;
      req.sessionToken = token;
    }
  }
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งานส่วนนี้' });
    return;
  }
  const member = getMemberBySessionToken(token);
  if (!member) {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่อีกครั้ง' });
    return;
  }
  req.member = member;
  req.sessionToken = token;
  next();
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,30}$/;
const PHONE_REGEX = /^[0-9+\-\s]{8,15}$/;

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '64kb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Check username / email availability
  app.get('/api/auth/check-availability', (req, res) => {
    const username = typeof req.query.username === 'string' ? req.query.username.trim() : '';
    const email = typeof req.query.email === 'string' ? req.query.email.trim() : '';

    let usernameAvailable = true;
    let emailAvailable = true;

    if (username) {
      const existingUser = db
        .prepare('SELECT member_id FROM MEMBER WHERE username = ?')
        .get(username);
      usernameAvailable = !existingUser;
    }

    if (email) {
      const existingEmail = db
        .prepare('SELECT member_id FROM MEMBER WHERE email = ?')
        .get(email);
      emailAvailable = !existingEmail;
    }

    res.json({ usernameAvailable, emailAvailable });
  });

  // Register new member (saved to MEMBER table & synced to Google Sheets MEMBER)
  app.post('/api/auth/register', async (req, res) => {
    try {
      const body = req.body ?? {};
      const username = typeof body.username === 'string' ? body.username.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const full_name = typeof body.full_name === 'string' ? body.full_name.trim() : '';
      const gender = typeof body.gender === 'string' ? body.gender.trim() : '';
      const birth_date = typeof body.birth_date === 'string' ? body.birth_date.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const phone = typeof body.phone === 'string' ? body.phone.trim() : '';

      const fieldErrors: Record<string, string> = {};

      if (!username || !USERNAME_REGEX.test(username)) {
        fieldErrors.username = 'ชื่อผู้ใช้งานต้องมี 3–30 ตัวอักษร (ภาษาอังกฤษ ตัวเลข _ . -)';
      }
      if (!password || password.length < 6 || password.length > 100) {
        fieldErrors.password = 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร';
      }
      if (!full_name || full_name.length < 2 || full_name.length > 100) {
        fieldErrors.full_name = 'กรุณากรอกชื่อ-นามสกุลให้ครบถ้วน';
      }
      if (!email || !EMAIL_REGEX.test(email) || email.length > 100) {
        fieldErrors.email = 'รูปแบบอีเมลไม่ถูกต้อง';
      }
      if (phone && !PHONE_REGEX.test(phone)) {
        fieldErrors.phone = 'เบอร์โทรศัพท์ควรเป็นตัวเลข 8–15 หลัก';
      }
      if (birth_date) {
        const parsedDate = new Date(birth_date);
        if (Number.isNaN(parsedDate.getTime()) || parsedDate > new Date()) {
          fieldErrors.birth_date = 'วันเดือนปีเกิดไม่ถูกต้อง';
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        res.status(400).json({
          error: 'ข้อมูลไม่ครบถ้วนหรือไม่ถูกต้อง กรุณาตรวจสอบช่องที่ระบุ',
          fieldErrors,
        });
        return;
      }

      const dupUser = db
        .prepare('SELECT member_id FROM MEMBER WHERE username = ?')
        .get(username);
      if (dupUser) {
        res.status(409).json({
          error: 'ชื่อผู้ใช้งานนี้ถูกใช้แล้ว กรุณาเลือกชื่อผู้ใช้งานอื่น',
          fieldErrors: { username: 'ชื่อผู้ใช้งานนี้มีอยู่ในระบบแล้ว' },
        });
        return;
      }

      const dupEmail = db
        .prepare('SELECT member_id FROM MEMBER WHERE email = ?')
        .get(email);
      if (dupEmail) {
        res.status(409).json({
          error: 'อีเมลนี้ถูกลงทะเบียนแล้ว กรุณาใช้อีเมลอื่นหรือเข้าสู่ระบบ',
          fieldErrors: { email: 'อีเมลนี้ถูกลงทะเบียนแล้ว' },
        });
        return;
      }

      const passwordHash = hashPassword(password);
      const allowedGender = ['ชาย', 'หญิง', 'ไม่ระบุ', 'อื่นๆ'].includes(gender) ? gender : 'ไม่ระบุ';

      const insertResult = db
        .prepare(
          `INSERT INTO MEMBER (username, password, full_name, gender, birth_date, email, phone)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          username,
          passwordHash,
          full_name,
          allowedGender,
          birth_date || null,
          email,
          phone || null
        );

      const newMember = db
        .prepare('SELECT * FROM MEMBER WHERE member_id = ?')
        .get(insertResult.lastInsertRowid) as DbMember;

      const sheetsSynced = await syncMemberToGoogleSheets(newMember);
      const token = createSession(newMember.member_id);

      res.status(201).json({
        token,
        member: toPublicMember(newMember),
        sheets_synced: sheetsSynced,
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'เกิดข้อผิดพลาดในการสมัครสมาชิก กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Login using username or email + password
  app.post('/api/auth/login', (req, res) => {
    try {
      const body = req.body ?? {};
      const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!identifier || !password) {
        res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้งาน/อีเมล และรหัสผ่านให้ครบถ้วน' });
        return;
      }

      const member = db
        .prepare('SELECT * FROM MEMBER WHERE username = ? OR email = ?')
        .get(identifier, identifier.toLowerCase()) as DbMember | undefined;

      if (!member || !verifyPassword(password, member.password)) {
        res.status(401).json({ error: 'ชื่อผู้ใช้งาน อีเมล หรือรหัสผ่านไม่ถูกต้อง' });
        return;
      }

      const token = createSession(member.member_id);
      res.json({
        token,
        member: toPublicMember(member),
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Verify current user session
  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ member: toPublicMember(req.member!) });
  });

  // Logout and revoke token
  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      deleteSession(token);
    }
    res.json({ ok: true });
  });

  // Submit PDSS assessment (calculates total_score, has_agoraphobia, severity_level & saves to ASSESSMENT_LOG)
  app.post('/api/assessments', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body ?? {};
      const scores: number[] = [];
      const missingQuestions: number[] = [];

      for (let i = 1; i <= 7; i++) {
        const raw = body[`q${i}_score`];
        if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw > 4) {
          missingQuestions.push(i);
        } else {
          scores.push(raw);
        }
      }

      if (missingQuestions.length > 0) {
        res.status(400).json({
          error: `กรุณาตอบแบบประเมินให้ครบทุกข้อ (ข้อที่ยังไม่สมบูรณ์: ${missingQuestions.join(', ')})`,
          missingQuestions,
        });
        return;
      }

      const totalScore = scores.reduce((sum, val) => sum + val, 0);
      const hasAgoraphobia = scores[3] >= 1 ? 1 : 0; // Question 4 >= 1 indicates agoraphobia
      const severityLevel = interpretSeverity(totalScore);
      const memberId = req.member ? req.member.member_id : null;

      const insertRes = db
        .prepare(
          `INSERT INTO ASSESSMENT_LOG (
            member_id, q1_score, q2_score, q3_score, q4_score, q5_score, q6_score, q7_score,
            total_score, has_agoraphobia, severity_level
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          memberId,
          scores[0],
          scores[1],
          scores[2],
          scores[3],
          scores[4],
          scores[5],
          scores[6],
          totalScore,
          hasAgoraphobia,
          severityLevel
        );

      const savedLog = db
        .prepare('SELECT * FROM ASSESSMENT_LOG WHERE log_id = ?')
        .get(insertRes.lastInsertRowid) as DbAssessmentLog;

      const sheetsSynced = await syncAssessmentToGoogleSheets(savedLog);

      res.status(201).json({
        assessment: {
          ...savedLog,
          has_agoraphobia: savedLog.has_agoraphobia === 1,
          sheets_synced: sheetsSynced,
        },
      });
    } catch (err) {
      console.error('Assessment submit error:', err);
      res.status(500).json({ error: 'เกิดข้อผิดพลาดในการบันทึกผลประเมิน กรุณาลองใหม่อีกครั้ง' });
    }
  });

  // Personal assessment history (authenticated member only)
  app.get('/api/assessments/my', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const severityFilter =
        typeof req.query.severity === 'string' && req.query.severity !== 'all'
          ? req.query.severity.trim()
          : null;

      const rows = severityFilter
        ? (db
            .prepare(
              `SELECT * FROM ASSESSMENT_LOG
               WHERE member_id = ? AND severity_level = ?
               ORDER BY assessed_at DESC, log_id DESC`
            )
            .all(req.member!.member_id, severityFilter) as DbAssessmentLog[])
        : (db
            .prepare(
              `SELECT * FROM ASSESSMENT_LOG
               WHERE member_id = ?
               ORDER BY assessed_at DESC, log_id DESC`
            )
            .all(req.member!.member_id) as DbAssessmentLog[]);

      res.json({
        assessments: rows.map((row) => ({
          ...row,
          has_agoraphobia: row.has_agoraphobia === 1,
        })),
      });
    } catch (err) {
      console.error('History fetch error:', err);
      res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลประวัติการประเมินได้' });
    }
  });

  // Export authenticated user's own assessments as CSV (Google Sheets ready)
  app.get('/api/export/assessments.csv', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const rows = db
        .prepare(
          `SELECT * FROM ASSESSMENT_LOG
           WHERE member_id = ?
           ORDER BY assessed_at DESC, log_id DESC`
        )
        .all(req.member!.member_id) as DbAssessmentLog[];

      const header =
        'log_id,member_id,q1_score,q2_score,q3_score,q4_score,q5_score,q6_score,q7_score,total_score,has_agoraphobia,severity_level,assessed_at';
      const lines = rows.map((r) =>
        [
          r.log_id,
          r.member_id ?? '',
          r.q1_score,
          r.q2_score,
          r.q3_score,
          r.q4_score,
          r.q5_score,
          r.q6_score,
          r.q7_score,
          r.total_score,
          r.has_agoraphobia === 1 ? 'TRUE' : 'FALSE',
          `"${r.severity_level.replace(/"/g, '""')}"`,
          `"${r.assessed_at}"`,
        ].join(',')
      );

      const csv = '\uFEFF' + [header, ...lines].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="PDSS_ASSESSMENT_LOG_member_${req.member!.member_id}.csv"`
      );
      res.send(csv);
    } catch (err) {
      console.error('CSV export error:', err);
      res.status(500).json({ error: 'ไม่สามารถส่งออกไฟล์ CSV ได้' });
    }
  });

  // Public anonymized aggregate dashboard statistics (no PII exposed)
  app.get('/api/dashboard', (_req, res) => {
    try {
      const counts = db
        .prepare(
          `SELECT
             COUNT(*) AS totalAssessments,
             COALESCE(AVG(total_score), 0) AS averageScore,
             COALESCE(SUM(has_agoraphobia), 0) AS agoraphobiaCount
           FROM ASSESSMENT_LOG`
        )
        .get() as { totalAssessments: number; averageScore: number; agoraphobiaCount: number };

      const memberCountRow = db
        .prepare('SELECT COUNT(*) AS totalMembers FROM MEMBER')
        .get() as { totalMembers: number };

      const qAvgs = db
        .prepare(
          `SELECT
             COALESCE(AVG(q1_score), 0) AS q1,
             COALESCE(AVG(q2_score), 0) AS q2,
             COALESCE(AVG(q3_score), 0) AS q3,
             COALESCE(AVG(q4_score), 0) AS q4,
             COALESCE(AVG(q5_score), 0) AS q5,
             COALESCE(AVG(q6_score), 0) AS q6,
             COALESCE(AVG(q7_score), 0) AS q7
           FROM ASSESSMENT_LOG`
        )
        .get() as Record<'q1' | 'q2' | 'q3' | 'q4' | 'q5' | 'q6' | 'q7', number>;

      const severityCountsRaw = db
        .prepare(
          `SELECT severity_level, COUNT(*) AS count
           FROM ASSESSMENT_LOG
           GROUP BY severity_level`
        )
        .all() as Array<{ severity_level: string; count: number }>;

      const countByLevel = new Map(severityCountsRaw.map((r) => [r.severity_level, r.count]));
      const total = counts.totalAssessments || 0;

      const severityBuckets = [
        { level: 'อยู่ในเกณฑ์ปกติ', shortLabel: 'ปกติ (0–2)', color: '#10B981' },
        { level: 'เริ่มมีอาการเล็กน้อย', shortLabel: 'เล็กน้อย (3–7)', color: '#14B8A6' },
        { level: 'มีอาการแพนิคระดับเริ่มต้น', shortLabel: 'เริ่มต้น (8–10)', color: '#F59E0B' },
        { level: 'อาการส่งผลต่อการใช้ชีวิต', shortLabel: 'ปานกลาง (11–15)', color: '#EC4899' },
        { level: 'อาการรุนแรงมาก', shortLabel: 'รุนแรงมาก (16+)', color: '#E11D48' },
      ];

      const severityDistribution = severityBuckets.map((b) => {
        const count = countByLevel.get(b.level) || 0;
        return {
          ...b,
          count,
          percentage: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
        };
      });

      const dailyTrendRaw = db
        .prepare(
          `SELECT
             substr(assessed_at, 1, 10) AS date,
             COUNT(*) AS count,
             ROUND(AVG(total_score), 1) AS avgScore
           FROM ASSESSMENT_LOG
           GROUP BY substr(assessed_at, 1, 10)
           ORDER BY date DESC
           LIMIT 14`
        )
        .all() as Array<{ date: string; count: number; avgScore: number }>;

      const recentLogsRaw = db
        .prepare(
          `SELECT log_id, member_id, total_score, has_agoraphobia, severity_level, assessed_at
           FROM ASSESSMENT_LOG
           ORDER BY assessed_at DESC, log_id DESC
           LIMIT 8`
        )
        .all() as Array<{
        log_id: number;
        member_id: number | null;
        total_score: number;
        has_agoraphobia: number;
        severity_level: string;
        assessed_at: string;
      }>;

      const sheetsCfg = getSheetsSyncConfig();
      const pendingMemberRow = db
        .prepare('SELECT COUNT(*) AS count FROM MEMBER WHERE synced_to_sheets = 0')
        .get() as { count: number };
      const pendingAssessmentRow = db
        .prepare('SELECT COUNT(*) AS count FROM ASSESSMENT_LOG WHERE synced_to_sheets = 0')
        .get() as { count: number };

      res.json({
        totalAssessments: total,
        totalMembers: memberCountRow.totalMembers || 0,
        averageScore: Math.round((counts.averageScore || 0) * 10) / 10,
        agoraphobiaCount: counts.agoraphobiaCount || 0,
        agoraphobiaRate:
          total > 0 ? Math.round(((counts.agoraphobiaCount || 0) / total) * 1000) / 10 : 0,
        severityDistribution,
        questionAverages: [
          { key: 'Q1', shortTitle: 'ความถี่อาการ', average: Math.round(qAvgs.q1 * 100) / 100 },
          { key: 'Q2', shortTitle: 'รบกวนจิตใจ', average: Math.round(qAvgs.q2 * 100) / 100 },
          { key: 'Q3', shortTitle: 'กลัวเกิดซ้ำ', average: Math.round(qAvgs.q3 * 100) / 100 },
          { key: 'Q4', shortTitle: 'กลัวสถานที่', average: Math.round(qAvgs.q4 * 100) / 100 },
          { key: 'Q5', shortTitle: 'เลี่ยงกิจกรรม', average: Math.round(qAvgs.q5 * 100) / 100 },
          { key: 'Q6', shortTitle: 'กระทบงาน/บ้าน', average: Math.round(qAvgs.q6 * 100) / 100 },
          { key: 'Q7', shortTitle: 'กระทบสังคม', average: Math.round(qAvgs.q7 * 100) / 100 },
        ],
        dailyTrend: dailyTrendRaw.reverse(),
        recentLogs: recentLogsRaw.map((r) => ({
          log_id: r.log_id,
          total_score: r.total_score,
          has_agoraphobia: r.has_agoraphobia === 1,
          severity_level: r.severity_level,
          assessed_at: r.assessed_at,
          is_member: r.member_id !== null,
        })),
        sheetsStatus: {
          spreadsheetId: sheetsCfg.spreadsheetId,
          mode: sheetsCfg.mode,
          configured: sheetsCfg.configured,
          pendingMembers: pendingMemberRow.count || 0,
          pendingAssessments: pendingAssessmentRow.count || 0,
        },
      });
    } catch (err) {
      console.error('Dashboard stats error:', err);
      res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลสถิติแดชบอร์ดได้' });
    }
  });

  // Sync pending local records to Google Sheets (authenticated member)
  app.post('/api/sheets/sync-all', requireAuth, async (_req: AuthenticatedRequest, res) => {
    try {
      const result = await syncAllPendingToGoogleSheets();
      res.json(result);
    } catch (err) {
      console.error('Batch Google Sheets sync error:', err);
      res.status(500).json({ error: 'ไม่สามารถซิงค์ข้อมูลไปยัง Google Sheets ได้' });
    }
  });

  // Vite middleware for dev, static serving for production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PDSS MindCare server listening on http://localhost:${PORT}`);
  });
}

startServer();
