import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'pdss.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Exact database schema matching the System Design document (MEMBER & ASSESSMENT_LOG)
db.exec(`
  CREATE TABLE IF NOT EXISTS MEMBER (
    member_id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password TEXT NOT NULL,
    full_name TEXT NOT NULL,
    gender TEXT,
    birth_date TEXT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS ASSESSMENT_LOG (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER REFERENCES MEMBER(member_id) ON DELETE SET NULL,
    q1_score INTEGER NOT NULL CHECK (q1_score BETWEEN 0 AND 4),
    q2_score INTEGER NOT NULL CHECK (q2_score BETWEEN 0 AND 4),
    q3_score INTEGER NOT NULL CHECK (q3_score BETWEEN 0 AND 4),
    q4_score INTEGER NOT NULL CHECK (q4_score BETWEEN 0 AND 4),
    q5_score INTEGER NOT NULL CHECK (q5_score BETWEEN 0 AND 4),
    q6_score INTEGER NOT NULL CHECK (q6_score BETWEEN 0 AND 4),
    q7_score INTEGER NOT NULL CHECK (q7_score BETWEEN 0 AND 4),
    total_score INTEGER NOT NULL CHECK (total_score BETWEEN 0 AND 28),
    has_agoraphobia INTEGER NOT NULL CHECK (has_agoraphobia IN (0, 1)),
    severity_level TEXT NOT NULL,
    assessed_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS SESSIONS (
    token TEXT PRIMARY KEY,
    member_id INTEGER NOT NULL REFERENCES MEMBER(member_id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    expires_at TEXT NOT NULL
  );
`);

function ensureColumn(tableName: string, columnName: string, columnDef: string) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

ensureColumn('MEMBER', 'synced_to_sheets', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('ASSESSMENT_LOG', 'synced_to_sheets', 'INTEGER NOT NULL DEFAULT 0');

export interface DbMember {
  member_id: number;
  username: string;
  password: string;
  full_name: string;
  gender: string | null;
  birth_date: string | null;
  email: string;
  phone: string | null;
  created_at: string;
  synced_to_sheets: number;
}

export interface DbAssessmentLog {
  log_id: number;
  member_id: number | null;
  q1_score: number;
  q2_score: number;
  q3_score: number;
  q4_score: number;
  q5_score: number;
  q6_score: number;
  q7_score: number;
  total_score: number;
  has_agoraphobia: number;
  severity_level: string;
  assessed_at: string;
  synced_to_sheets: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function calculateAge(birthDate: string | null): number | null {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const monthDiff = now.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function toPublicMember(row: DbMember) {
  return {
    member_id: row.member_id,
    username: row.username,
    full_name: row.full_name,
    gender: row.gender,
    birth_date: row.birth_date,
    age: calculateAge(row.birth_date),
    email: row.email,
    phone: row.phone,
    created_at: row.created_at,
  };
}

export function interpretSeverity(totalScore: number): string {
  if (totalScore <= 2) return 'อยู่ในเกณฑ์ปกติ';
  if (totalScore <= 7) return 'เริ่มมีอาการเล็กน้อย';
  if (totalScore <= 10) return 'มีอาการแพนิคระดับเริ่มต้น';
  if (totalScore <= 15) return 'อาการส่งผลต่อการใช้ชีวิต';
  return 'อาการรุนแรงมาก';
}

export function createSession(memberId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO SESSIONS (token, member_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    memberId,
    expiresAt
  );
  return token;
}

export function getMemberBySessionToken(token: string): DbMember | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT m.* FROM SESSIONS s
       JOIN MEMBER m ON m.member_id = s.member_id
       WHERE s.token = ? AND s.expires_at > ?`
    )
    .get(token, new Date().toISOString()) as DbMember | undefined;
  return row ?? null;
}

export function deleteSession(token: string): void {
  db.prepare('DELETE FROM SESSIONS WHERE token = ?').run(token);
}

export default db;
