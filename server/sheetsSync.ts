import crypto from 'node:crypto';
import db, { type DbAssessmentLog, type DbMember } from './db.ts';

const DEFAULT_SPREADSHEET_ID = '1er2mhN1F92QWEBl_O_5CC-jiMyGtSKPiExR_xXet4aA';

export function getSpreadsheetId(): string {
  return process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() || DEFAULT_SPREADSHEET_ID;
}

export function getSheetsSyncConfig() {
  const spreadsheetId = getSpreadsheetId();
  const saEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() || '';
  const saKey = (process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  const appsScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim() || '';

  if (saEmail && saKey) {
    return {
      spreadsheetId,
      mode: 'service_account' as const,
      configured: true,
      saEmail,
      saKey,
      appsScriptUrl: '',
    };
  }

  if (appsScriptUrl) {
    return {
      spreadsheetId,
      mode: 'apps_script' as const,
      configured: true,
      saEmail: '',
      saKey: '',
      appsScriptUrl,
    };
  }

  return {
    spreadsheetId,
    mode: 'local_with_export' as const,
    configured: false,
    saEmail: '',
    saKey: '',
    appsScriptUrl: '',
  };
}

let cachedServiceToken: { token: string; expiresAt: number } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function getServiceAccountAccessToken(email: string, privateKey: string): Promise<string> {
  if (cachedServiceToken && cachedServiceToken.expiresAt > Date.now() + 60_000) {
    return cachedServiceToken.token;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google token exchange failed (${tokenRes.status})`);
  }

  const data = (await tokenRes.json()) as { access_token: string; expires_in: number };
  cachedServiceToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return data.access_token;
}

async function ensureSheetTabAndHeaders(
  spreadsheetId: string,
  accessToken: string,
  sheetName: string,
  headers: string[]
) {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    throw new Error(`Failed to fetch spreadsheet metadata (${metaRes.status})`);
  }
  const meta = (await metaRes.json()) as { sheets?: Array<{ properties?: { title?: string } }> };
  const exists = meta.sheets?.some((s) => s.properties?.title === sheetName);

  if (!exists) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: sheetName } } }],
        }),
      }
    );
  }

  const headerCheck = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${sheetName}!A1:Z1`)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (headerCheck.ok) {
    const valData = (await headerCheck.json()) as { values?: string[][] };
    if (!valData.values || valData.values.length === 0) {
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${sheetName}!A1`)}?valueInputOption=USER_ENTERED`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: [headers] }),
        }
      );
    }
  }
}

async function appendSheetRow(
  spreadsheetId: string,
  accessToken: string,
  sheetName: string,
  headers: string[],
  rowValues: (string | number | boolean)[]
): Promise<boolean> {
  await ensureSheetTabAndHeaders(spreadsheetId, accessToken, sheetName, headers);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${sheetName}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [rowValues] }),
    }
  );
  return res.ok;
}

async function postToAppsScript(url: string, payload: Record<string, unknown>): Promise<boolean> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });
  if (!res.ok) return false;
  const text = await res.text();
  try {
    const parsed = JSON.parse(text) as { ok?: boolean };
    return parsed.ok === true;
  } catch {
    return true;
  }
}

export async function syncMemberToGoogleSheets(member: DbMember): Promise<boolean> {
  const config = getSheetsSyncConfig();
  if (!config.configured) return false;

  const headers = [
    'member_id',
    'username',
    'password',
    'full_name',
    'gender',
    'birth_date',
    'email',
    'phone',
    'created_at',
  ];
  const row = [
    member.member_id,
    member.username,
    '[ENCRYPTED]',
    member.full_name,
    member.gender || '',
    member.birth_date || '',
    member.email,
    member.phone || '',
    member.created_at,
  ];

  let synced = false;
  try {
    if (config.mode === 'service_account') {
      const token = await getServiceAccountAccessToken(config.saEmail, config.saKey);
      synced = await appendSheetRow(config.spreadsheetId, token, 'MEMBER', headers, row);
    } else if (config.mode === 'apps_script') {
      synced = await postToAppsScript(config.appsScriptUrl, {
        action: 'append_member',
        spreadsheetId: config.spreadsheetId,
        sheetName: 'MEMBER',
        row,
      });
    }
  } catch (err) {
    console.error('Google Sheets MEMBER sync error:', err);
  }

  if (synced) {
    db.prepare('UPDATE MEMBER SET synced_to_sheets = 1 WHERE member_id = ?').run(member.member_id);
  }
  return synced;
}

export async function syncAssessmentToGoogleSheets(log: DbAssessmentLog): Promise<boolean> {
  const config = getSheetsSyncConfig();
  if (!config.configured) return false;

  const headers = [
    'log_id',
    'member_id',
    'q1_score',
    'q2_score',
    'q3_score',
    'q4_score',
    'q5_score',
    'q6_score',
    'q7_score',
    'total_score',
    'has_agoraphobia',
    'severity_level',
    'assessed_at',
  ];
  const row = [
    log.log_id,
    log.member_id ?? '',
    log.q1_score,
    log.q2_score,
    log.q3_score,
    log.q4_score,
    log.q5_score,
    log.q6_score,
    log.q7_score,
    log.total_score,
    log.has_agoraphobia === 1 ? 'TRUE' : 'FALSE',
    log.severity_level,
    log.assessed_at,
  ];

  let synced = false;
  try {
    if (config.mode === 'service_account') {
      const token = await getServiceAccountAccessToken(config.saEmail, config.saKey);
      synced = await appendSheetRow(config.spreadsheetId, token, 'ASSESSMENT_LOG', headers, row);
    } else if (config.mode === 'apps_script') {
      synced = await postToAppsScript(config.appsScriptUrl, {
        action: 'append_assessment',
        spreadsheetId: config.spreadsheetId,
        sheetName: 'ASSESSMENT_LOG',
        row,
      });
    }
  } catch (err) {
    console.error('Google Sheets ASSESSMENT_LOG sync error:', err);
  }

  if (synced) {
    db.prepare('UPDATE ASSESSMENT_LOG SET synced_to_sheets = 1 WHERE log_id = ?').run(log.log_id);
  }
  return synced;
}

export async function syncAllPendingToGoogleSheets() {
  const config = getSheetsSyncConfig();
  if (!config.configured) {
    return {
      configured: false,
      syncedMembers: 0,
      syncedAssessments: 0,
    };
  }

  const pendingMembers = db
    .prepare('SELECT * FROM MEMBER WHERE synced_to_sheets = 0 ORDER BY member_id ASC')
    .all() as DbMember[];
  const pendingAssessments = db
    .prepare('SELECT * FROM ASSESSMENT_LOG WHERE synced_to_sheets = 0 ORDER BY log_id ASC')
    .all() as DbAssessmentLog[];

  let syncedMembers = 0;
  for (const m of pendingMembers) {
    if (await syncMemberToGoogleSheets(m)) {
      syncedMembers += 1;
    }
  }

  let syncedAssessments = 0;
  for (const a of pendingAssessments) {
    if (await syncAssessmentToGoogleSheets(a)) {
      syncedAssessments += 1;
    }
  }

  return {
    configured: true,
    syncedMembers,
    syncedAssessments,
  };
}
