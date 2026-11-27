/**
 * Google Apps Script Backend (Code.gs)
 * ระบบประเมินความรุนแรงโรคแพนิค PDSS
 * เชื่อมต่อ Google Sheet ID: 1er2mhN1F92QWEBl_O_5CC-jiMyGtSKPiExR_xXet4aA
 *
 * รองรับทั้ง:
 * 1) เปิดใช้งานเป็น Web App โดยตรงผ่านไฟล์ index.html (HtmlService)
 * 2) รับคำขอ JSON API (doPost) จากเว็บแอปภายนอก (Google AI Studio / Vercel)
 */

var SPREADSHEET_ID = '1er2mhN1F92QWEBl_O_5CC-jiMyGtSKPiExR_xXet4aA';

var MEMBER_HEADERS = [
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

var ASSESSMENT_HEADERS = [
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

function getSpreadsheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function getOrCreateSheet(ss, sheetName, headers) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function hashPasswordSalted(password, salt) {
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ':' + password,
    Utilities.Charset.UTF_8
  );
  return raw
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function createPasswordRecord(password) {
  var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  return salt + ':' + hashPasswordSalted(password, salt);
}

function verifyPasswordRecord(password, stored) {
  var parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  return hashPasswordSalted(password, parts[0]) === parts[1];
}

function interpretSeverity(totalScore) {
  if (totalScore <= 2) return 'อยู่ในเกณฑ์ปกติ';
  if (totalScore <= 7) return 'เริ่มมีอาการเล็กน้อย';
  if (totalScore <= 10) return 'มีอาการแพนิคระดับเริ่มต้น';
  if (totalScore <= 15) return 'อาการส่งผลต่อการใช้ชีวิต';
  return 'อาการรุนแรงมาก';
}

function computeAge(birthDateStr) {
  if (!birthDateStr) return null;
  var d = new Date(birthDateStr);
  if (isNaN(d.getTime())) return null;
  var now = new Date();
  var age = now.getFullYear() - d.getFullYear();
  var m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age >= 0 && age <= 130 ? age : null;
}

function getNextId(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 1;
  var vals = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var maxId = 0;
  for (var i = 0; i < vals.length; i++) {
    var num = Number(vals[i][0]);
    if (!isNaN(num) && num > maxId) maxId = num;
  }
  return maxId + 1;
}

function idExistsInFirstColumn(sheet, idValue) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  var values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var target = String(idValue);
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]) === target) return true;
  }
  return false;
}

function registerMember(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var username = String(payload.username || '').trim();
    var password = String(payload.password || '');
    var fullName = String(payload.full_name || '').trim();
    var gender = String(payload.gender || 'ไม่ระบุ').trim();
    var birthDate = String(payload.birth_date || '').trim();
    var email = String(payload.email || '').trim().toLowerCase();
    var phone = String(payload.phone || '').trim();

    if (!username || username.length < 3) {
      return { ok: false, error: 'ชื่อผู้ใช้งานต้องมีอย่างน้อย 3 ตัวอักษร' };
    }
    if (!password || password.length < 6) {
      return { ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร' };
    }
    if (!fullName) {
      return { ok: false, error: 'กรุณากรอกชื่อ-นามสกุล' };
    }
    if (!email || email.indexOf('@') === -1) {
      return { ok: false, error: 'รูปแบบอีเมลไม่ถูกต้อง' };
    }

    var ss = getSpreadsheet();
    var sheet = getOrCreateSheet(ss, 'MEMBER', MEMBER_HEADERS);
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var rows = sheet.getRange(2, 1, lastRow - 1, MEMBER_HEADERS.length).getValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][1]).toLowerCase() === username.toLowerCase()) {
          return { ok: false, error: 'ชื่อผู้ใช้งานนี้ถูกใช้แล้ว' };
        }
        if (String(rows[i][6]).toLowerCase() === email) {
          return { ok: false, error: 'อีเมลนี้ถูกลงทะเบียนแล้ว' };
        }
      }
    }

    var memberId = getNextId(sheet);
    var createdAt = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
    var passwordHash = createPasswordRecord(password);

    sheet.appendRow([
      memberId,
      username,
      passwordHash,
      fullName,
      gender,
      birthDate,
      email,
      phone,
      createdAt,
    ]);

    return {
      ok: true,
      member: {
        member_id: memberId,
        username: username,
        full_name: fullName,
        gender: gender,
        birth_date: birthDate || null,
        age: computeAge(birthDate),
        email: email,
        phone: phone || null,
        created_at: createdAt,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function loginMember(payload) {
  var identifier = String(payload.identifier || '').trim().toLowerCase();
  var password = String(payload.password || '');
  if (!identifier || !password) {
    return { ok: false, error: 'กรุณากรอกชื่อผู้ใช้งาน/อีเมล และรหัสผ่าน' };
  }

  var ss = getSpreadsheet();
  var sheet = getOrCreateSheet(ss, 'MEMBER', MEMBER_HEADERS);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return { ok: false, error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' };
  }

  var rows = sheet.getRange(2, 1, lastRow - 1, MEMBER_HEADERS.length).getValues();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var u = String(row[1] || '').toLowerCase();
    var em = String(row[6] || '').toLowerCase();
    if ((u === identifier || em === identifier) && verifyPasswordRecord(password, row[2])) {
      var birthStr = row[5] ? String(row[5]) : '';
      return {
        ok: true,
        member: {
          member_id: Number(row[0]),
          username: String(row[1]),
          full_name: String(row[3]),
          gender: String(row[4] || 'ไม่ระบุ'),
          birth_date: birthStr || null,
          age: computeAge(birthStr),
          email: String(row[6]),
          phone: row[7] ? String(row[7]) : null,
          created_at: String(row[8]),
        },
      };
    }
  }
  return { ok: false, error: 'ชื่อผู้ใช้งาน อีเมล หรือรหัสผ่านไม่ถูกต้อง' };
}

function saveAssessment(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var scores = [];
    for (var i = 1; i <= 7; i++) {
      var val = Number(payload['q' + i + '_score']);
      if (isNaN(val) || val < 0 || val > 4) {
        return { ok: false, error: 'กรุณาตอบแบบประเมินให้ครบทุกข้อ (ข้อ ' + i + ')' };
      }
      scores.push(val);
    }

    var total = scores.reduce(function (a, b) {
      return a + b;
    }, 0);
    var hasAgoraphobia = scores[3] >= 1;
    var severity = interpretSeverity(total);
    var memberId = payload.member_id ? Number(payload.member_id) : '';
    var assessedAt = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');

    var ss = getSpreadsheet();
    var sheet = getOrCreateSheet(ss, 'ASSESSMENT_LOG', ASSESSMENT_HEADERS);
    var logId = getNextId(sheet);

    sheet.appendRow([
      logId,
      memberId,
      scores[0],
      scores[1],
      scores[2],
      scores[3],
      scores[4],
      scores[5],
      scores[6],
      total,
      hasAgoraphobia ? 'TRUE' : 'FALSE',
      severity,
      assessedAt,
    ]);

    return {
      ok: true,
      assessment: {
        log_id: logId,
        member_id: memberId === '' ? null : memberId,
        q1_score: scores[0],
        q2_score: scores[1],
        q3_score: scores[2],
        q4_score: scores[3],
        q5_score: scores[4],
        q6_score: scores[5],
        q7_score: scores[6],
        total_score: total,
        has_agoraphobia: hasAgoraphobia,
        severity_level: severity,
        assessed_at: assessedAt,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function getMemberHistory(memberId) {
  if (!memberId) return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อน' };
  var ss = getSpreadsheet();
  var sheet = getOrCreateSheet(ss, 'ASSESSMENT_LOG', ASSESSMENT_HEADERS);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return { ok: true, assessments: [] };

  var rows = sheet.getRange(2, 1, lastRow - 1, ASSESSMENT_HEADERS.length).getValues();
  var list = [];
  for (var i = rows.length - 1; i >= 0; i--) {
    var r = rows[i];
    if (String(r[1]) === String(memberId)) {
      list.push({
        log_id: Number(r[0]),
        member_id: Number(r[1]),
        q1_score: Number(r[2]),
        q2_score: Number(r[3]),
        q3_score: Number(r[4]),
        q4_score: Number(r[5]),
        q5_score: Number(r[6]),
        q6_score: Number(r[7]),
        q7_score: Number(r[8]),
        total_score: Number(r[9]),
        has_agoraphobia: String(r[10]).toUpperCase() === 'TRUE' || r[10] === true,
        severity_level: String(r[11]),
        assessed_at: String(r[12]),
      });
    }
  }
  return { ok: true, assessments: list };
}

function getDashboardStats() {
  var ss = getSpreadsheet();
  var memberSheet = getOrCreateSheet(ss, 'MEMBER', MEMBER_HEADERS);
  var logSheet = getOrCreateSheet(ss, 'ASSESSMENT_LOG', ASSESSMENT_HEADERS);

  var totalMembers = Math.max(0, memberSheet.getLastRow() - 1);
  var lastLogRow = logSheet.getLastRow();
  var totalAssessments = Math.max(0, lastLogRow - 1);

  var sumScore = 0;
  var agoraphobiaCount = 0;
  var distMap = {
    'อยู่ในเกณฑ์ปกติ': 0,
    'เริ่มมีอาการเล็กน้อย': 0,
    'มีอาการแพนิคระดับเริ่มต้น': 0,
    'อาการส่งผลต่อการใช้ชีวิต': 0,
    'อาการรุนแรงมาก': 0,
  };

  if (lastLogRow > 1) {
    var rows = logSheet.getRange(2, 1, lastLogRow - 1, ASSESSMENT_HEADERS.length).getValues();
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var sc = Number(r[9]) || 0;
      sumScore += sc;
      if (String(r[10]).toUpperCase() === 'TRUE' || r[10] === true) agoraphobiaCount++;
      var lv = String(r[11]);
      if (distMap.hasOwnProperty(lv)) distMap[lv]++;
    }
  }

  return {
    ok: true,
    totalMembers: totalMembers,
    totalAssessments: totalAssessments,
    averageScore: totalAssessments > 0 ? Math.round((sumScore / totalAssessments) * 10) / 10 : 0,
    agoraphobiaCount: agoraphobiaCount,
    agoraphobiaRate:
      totalAssessments > 0 ? Math.round((agoraphobiaCount / totalAssessments) * 1000) / 10 : 0,
    severityDistribution: distMap,
  };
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
      if (!idExistsInFirstColumn(ms, body.row[0])) {
        ms.appendRow(body.row);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
        ContentService.MimeType.JSON
      );
    }

    if (body.action === 'append_assessment' && Array.isArray(body.row)) {
      var as = getOrCreateSheet(ss, 'ASSESSMENT_LOG', ASSESSMENT_HEADERS);
      if (!idExistsInFirstColumn(as, body.row[0])) {
        as.appendRow(body.row);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(
        ContentService.MimeType.JSON
      );
    }

    if (body.action === 'register') {
      return ContentService.createTextOutput(JSON.stringify(registerMember(body))).setMimeType(
        ContentService.MimeType.JSON
      );
    }
    if (body.action === 'login') {
      return ContentService.createTextOutput(JSON.stringify(loginMember(body))).setMimeType(
        ContentService.MimeType.JSON
      );
    }
    if (body.action === 'assess') {
      return ContentService.createTextOutput(JSON.stringify(saveAssessment(body))).setMimeType(
        ContentService.MimeType.JSON
      );
    }
    if (body.action === 'history') {
      return ContentService.createTextOutput(
        JSON.stringify(getMemberHistory(body.member_id))
      ).setMimeType(ContentService.MimeType.JSON);
    }
    if (body.action === 'dashboard') {
      return ContentService.createTextOutput(JSON.stringify(getDashboardStats())).setMimeType(
        ContentService.MimeType.JSON
      );
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: 'Invalid action' })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
