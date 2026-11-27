import type { AssessmentRecord, DashboardStats, MemberProfile } from '../types/pdss';

// Token kept strictly in JS memory (never in localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;
  missingQuestions?: number[];

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
    missingQuestions?: number[]
  ) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.missingQuestions = missingQuestions;
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(
      data?.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์',
      res.status,
      data?.fieldErrors,
      data?.missingQuestions
    );
  }

  return data as T;
}

export async function checkAvailability(params: { username?: string; email?: string }) {
  const query = new URLSearchParams();
  if (params.username) query.set('username', params.username);
  if (params.email) query.set('email', params.email);
  return apiFetch<{ usernameAvailable: boolean; emailAvailable: boolean }>(
    `/api/auth/check-availability?${query.toString()}`
  );
}

export async function registerMember(payload: {
  username: string;
  password: string;
  full_name: string;
  gender: string;
  birth_date: string;
  email: string;
  phone: string;
}) {
  const data = await apiFetch<{
    token: string;
    member: MemberProfile;
    sheets_synced: boolean;
  }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function loginMember(identifier: string, password: string) {
  const data = await apiFetch<{ token: string; member: MemberProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier, password }),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchCurrentMember() {
  return apiFetch<{ member: MemberProfile }>('/api/auth/me');
}

export async function logoutMember() {
  try {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken(null);
  }
}

export async function submitPdssAssessment(scores: {
  q1_score: number;
  q2_score: number;
  q3_score: number;
  q4_score: number;
  q5_score: number;
  q6_score: number;
  q7_score: number;
}) {
  return apiFetch<{ assessment: AssessmentRecord }>('/api/assessments', {
    method: 'POST',
    body: JSON.stringify(scores),
  });
}

export async function fetchMyAssessments(severity = 'all') {
  const query = severity && severity !== 'all' ? `?severity=${encodeURIComponent(severity)}` : '';
  return apiFetch<{ assessments: AssessmentRecord[] }>(`/api/assessments/my${query}`);
}

export async function fetchDashboardStats() {
  return apiFetch<DashboardStats>('/api/dashboard');
}

export async function syncPendingToSheets() {
  return apiFetch<{
    configured: boolean;
    syncedMembers: number;
    syncedAssessments: number;
  }>('/api/sheets/sync-all', { method: 'POST' });
}

export async function downloadMyAssessmentsCsv() {
  const headers: Record<string, string> = {};
  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch('/api/export/assessments.csv', { headers });
  if (!res.ok) {
    throw new Error('ไม่สามารถดาวน์โหลดไฟล์ CSV ได้');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = 'PDSS_ASSESSMENT_LOG.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
