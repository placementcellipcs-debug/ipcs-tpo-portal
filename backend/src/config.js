const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { GoogleSpreadsheet } = require('google-spreadsheet');
const { JWT } = require('google-auth-library');
const { google } = require('googleapis');
const { randomUUID } = require('crypto');
const { uploadToDrive } = require('./driveUploads');
const mysqlPool = require('./mysqlPool');
const { formatIndiaTimestamp } = require('./utils/dateTime');
const { createEmailService } = require('./emailService');
const { createPortalAuditLogger } = require('./portalAuditLog');
const { isMysqlFeatureEnabled } = require('./mysqlFeatureFlags');
const { assertGoogleSheetsWriteAllowed, guardGoogleSheetsClient, guardGoogleSpreadsheet } = require('./mysqlSheetsWriteGuard');
const { MysqlSheetArchiveService, createArchiveSheetsApi, createArchiveSpreadsheet } = require('./mysqlSheetArchiveService');
const mysqlSheetArchiveEnabled = String(process.env.MYSQL_SHEET_ARCHIVE_ENABLED || '').trim().toLowerCase() === 'true';
const cacheSourceLabel = mysqlSheetArchiveEnabled ? 'MySQL archive' : 'Google Sheets';
if (mysqlSheetArchiveEnabled && !mysqlPool.isEnabled()) {
  throw new Error('MYSQL_SHEET_ARCHIVE_ENABLED requires MYSQL_ENABLED=true.');
}

const serviceAccountAuth = new JWT({
  email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: process.env.GOOGLE_PRIVATE_KEY ? process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n') : '',
  scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
});
const googleSheetsFactory = google.sheets.bind(google);
google.sheets = (...args) => mysqlSheetArchiveEnabled
  ? createArchiveSheetsApi()
  : guardGoogleSheetsClient(googleSheetsFactory(...args));

const recordMysqlAuditEvent = event => {
  try {
    const actor = event?.actor || {};
    const details = JSON.stringify({
      actorType: event?.actorType || (actor.email ? 'Human' : actor.name ? 'Unverified' : 'Public visitor'),
      actorName: event?.actorName || actor.name || '',
      actorEmail: event?.actorEmail || actor.email || '',
      actorRole: event?.actorRole || actor.role || '',
      source: event?.source || 'API',
      method: event?.method || '',
      route: event?.route || '',
      result: event?.result || 'Recorded',
      httpStatus: event?.httpStatus ?? null,
      durationMs: event?.durationMs ?? null,
      details: event?.details || {},
    });
    const action = String(event?.action || 'Portal action').slice(0, 180);
    const row = [randomUUID(), formatIndiaTimestamp(), actor.name || event?.actorName || '', actor.email || event?.actorEmail || '', actor.role || event?.actorRole || '', action, '', '', '', '', String(event?.entityId || ''), '', '', String(event?.source || 'API'), details];
    void MysqlSheetArchiveService.appendRows('Placement_Audit_Log', [row])
      .catch(error => console.error('[MYSQL PORTAL AUDIT] Could not save audit event:', error.message));
    return true;
  } catch (error) {
    console.error('[MYSQL PORTAL AUDIT] Could not prepare audit event:', error.message);
    return false;
  }
};
const logPortalAuditEvent = event => mysqlPool.isEnabled()
  ? recordMysqlAuditEvent(event)
  : portalAuditLogger.log(event);
const flushPortalAuditEvents = () => mysqlPool.isEnabled()
  ? Promise.resolve(true)
  : portalAuditLogger.flush();

const portalAuditSpreadsheetId = String(process.env.PORTAL_AUDIT_SPREADSHEET_ID || '11FH7p5rYIc0EmKvT6fd0PIIoc2ns8Vj-EjksX1BLZ-w').trim();
const portalAuditLogger = createPortalAuditLogger({
  sheetsApi: google.sheets({ version: 'v4', auth: serviceAccountAuth }),
  spreadsheetId: portalAuditSpreadsheetId
});
const logEmailAuditEvent = event => logPortalAuditEvent({
  ...event,
  action: event?.action || 'Email operation',
  resource: event?.resource || 'Email',
});
const logCacheAuditEvent = event => {
  try {
    return logPortalAuditEvent(event);
  } catch (error) {
    // Audit logging must never stop the operational cache from refreshing.
    console.error('[PORTAL AUDIT] Could not queue cache-refresh event:', error.message);
    return false;
  }
};

const legacySpreadsheetId = String(process.env.SPREADSHEET_ID || '').trim();
const defaultSpreadsheetIds = {
  students: '14WvBO50cY66NLQVQXs1OrR-jcOD6AQSKz9Yya60KG3o',
  placements: '1eSMP6u8G11ErXOYS1XTU0qR4RvyCNcFQtP19dHkNz5c',
  learning: '18alS1bVj33kZ8wX7VcQiwrPzLSfOyQWkc8fRooTD7Nk',
  operations: '1qLS3e0xJX0IVhNoGFGM8uPtet7mxI6QHzpz-AwfoBnI',
  gamepal: '12RupXBnUo61InzNP9tWApVmDSY-h7QZCj6YAer_9jcs',
};
const configuredLearningSpreadsheetId = String(process.env.LEARNING_SPREADSHEET_ID || defaultSpreadsheetIds.learning).trim();
// The previous academic controller used this workbook directly, so preserve
// that existing setup even when ACADEMIC_SPREADSHEET_ID is not in Render.
const legacyAcademicSpreadsheetId = String(
  process.env.ACADEMIC_SPREADSHEET_ID || '1mhTuK_3dXLKk1DcUCTA7KFWHiCKirwmYP6l7wMLYPlo'
).trim();
const spreadsheetGroupIds = {
  students: String(process.env.STUDENT_DATA_SPREADSHEET_ID || defaultSpreadsheetIds.students).trim(),
  placements: String(process.env.PLACEMENT_SPREADSHEET_ID || defaultSpreadsheetIds.placements).trim(),
  learning: configuredLearningSpreadsheetId || legacySpreadsheetId,
  operations: String(process.env.OPERATIONS_SPREADSHEET_ID || defaultSpreadsheetIds.operations).trim(),
  gamepal: String(process.env.GAMEPAL_SPREADSHEET_ID || defaultSpreadsheetIds.gamepal).trim(),
};
const learningUsesLegacySources = Boolean(legacySpreadsheetId) && configuredLearningSpreadsheetId === legacySpreadsheetId;

const normalizeSheetTitle = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const normalizePlacementCell = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const sheetColumnName = index => {
  let column = Number(index) + 1;
  let name = '';
  while (column > 0) {
    const remainder = (column - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    column = Math.floor((column - 1) / 26);
  }
  return name;
};

async function syncPlacedStatusesToStudentDirectory(studentSheet, studentRows, placementRows) {
  if (isMysqlFeatureEnabled('MYSQL_STUDENT_DIRECTORY_ENABLED')) return 0;
  const headers = studentSheet?.headerValues || [];
  const normalizedHeaders = headers.map(normalizePlacementCell);
  const statusIndex = normalizedHeaders.findIndex(header => [
    'placementstatus', 'placementstatuscurrent', 'studentplacementstatus', 'placementstatustpo'
  ].includes(header));
  if (statusIndex < 0) return 0;

  const indexFor = aliases => {
    const wanted = new Set(aliases.map(normalizePlacementCell));
    return normalizedHeaders.findIndex(header => wanted.has(header));
  };
  const studentIndexes = {
    roll: indexFor(['IPCS Roll Number', 'Roll Number', 'Roll No', 'Roll']),
    name: indexFor(['Name', 'Student Name', 'Name of Student']),
    branch: indexFor(['Branch', 'Branch Name', 'Sitting Branch']),
    phone: indexFor(['Contact Number', 'Phone', 'Phone Number', 'Mobile Number', 'Student Phone']),
    email: indexFor(['Mail ID', 'Email', 'Student Email']),
  };
  const studentValue = (row, field) => {
    const index = studentIndexes[field];
    return index >= 0 ? String(row?._rawData?.[index] ?? '').trim() : '';
  };
  const branchKey = value => normalizePlacementCell(value).replace(/branch/g, '');
  const normalizePhone = value => String(value || '').replace(/\D/g, '');
  const usable = value => value && !['na', 'none', 'null', 'unknown', 'notavailable', '0'].includes(normalizePlacementCell(value));
  const rowsByField = field => {
    const map = new Map();
    for (const row of studentRows || []) {
      const value = studentValue(row, field);
      const key = field === 'phone' ? normalizePhone(value) : normalizePlacementCell(value);
      if (key) map.set(key, [...(map.get(key) || []), row]);
    }
    return map;
  };
  const studentMaps = Object.fromEntries(['roll', 'phone', 'email'].map(field => [field, rowsByField(field)]));
  const valuesFor = (row, aliases) => {
    const rowHeaders = row?._worksheet?.headerValues || [];
    const targetHeaders = new Set(aliases.map(normalizePlacementCell));
    const index = rowHeaders.findIndex(header => targetHeaders.has(normalizePlacementCell(header)));
    return index >= 0 ? String(row?._rawData?.[index] ?? '').trim() : '';
  };
  const queued = new Map();
  const findUnique = rows => rows?.length === 1 ? rows[0] : null;

  for (const log of placementRows || []) {
    if (normalizePlacementCell(valuesFor(log, ['Status'])) !== 'placed') continue;
    if (/^(yes|true|1)$/i.test(valuesFor(log, ['TPO Action Log']))) continue;
    const roll = valuesFor(log, ['Roll Number', 'Roll No', 'IPCS Roll Number', 'Roll']);
    const phone = valuesFor(log, ['Contact', 'Phone', 'Mobile Number']);
    const email = valuesFor(log, ['Mail ID', 'Email', 'Student Email']);
    const name = valuesFor(log, ['Student Name', 'Name']);
    const branch = valuesFor(log, ['Branch', 'Sitting Branch']);
    const logBranch = branchKey(branch);
    const sameBranch = row => {
      if (!logBranch) return true;
      const studentBranch = branchKey(studentValue(row, 'branch'));
      return !studentBranch || studentBranch === logBranch;
    };
    let match = null;
    if (usable(roll)) match = findUnique(studentMaps.roll.get(normalizePlacementCell(roll)));
    if (!match && usable(phone)) match = findUnique((studentMaps.phone.get(normalizePhone(phone)) || []).filter(sameBranch));
    if (!match && usable(email)) match = findUnique((studentMaps.email.get(normalizePlacementCell(email)) || []).filter(sameBranch));
    if (!match && usable(name)) {
      const nameKey = normalizePlacementCell(name);
      const nameMatches = (studentRows || []).filter(row => normalizePlacementCell(studentValue(row, 'name')) === nameKey && sameBranch(row));
      match = findUnique(nameMatches);
    }
    if (!match || !Number.isInteger(Number(match.rowNumber))) continue;
    if (normalizePlacementCell(match?._rawData?.[statusIndex]) === 'placed') continue;
    queued.set(Number(match.rowNumber), match);
  }

  if (!queued.size) return 0;
  const updates = [...queued.entries()].map(([rowNumber, row]) => ({
    rowNumber,
    row,
    range: `'${String(studentSheet.title).replace(/'/g, "''")}'!${sheetColumnName(statusIndex)}${rowNumber}`,
    value: 'Placed',
  }));
  await google.sheets({ version: 'v4', auth: serviceAccountAuth }).spreadsheets.values.batchUpdate({
    spreadsheetId: getSpreadsheetIdForSheetName(studentSheet.title),
    requestBody: {
      valueInputOption: 'USER_ENTERED',
      data: updates.map(update => ({ range: update.range, values: [[update.value]] })),
    },
  });
  updates.forEach(({ row, value }) => { row._rawData[statusIndex] = value; });
  return updates.length;
}

const sheetGroups = {
  students: ['Data', 'Student_Diary', 'Leave_Applications'],
  placements: ['NewsLetter', 'Event', 'Drive_Registration', 'Opening_Applied', 'Clients', 'TPO_Log', 'Placed_Students', 'TPO_Stats', 'Corporate Training Inquiries', 'Hiring Inquiries'],
  learning: [
    'Talentino_Schedule', 'Talentino_Attendance', 'Talentino_Online_Attendance', 'Talentino_Daily_Report_Log', 'Courses', 'Study_Materials', 'StudyMaterials',
    'Tech_Questions', 'Tech_Results', 'Aptitude_Questions', 'Aptitude_Results', 'Talentino_Questions', 'Talentino_Results',
    'Training', 'Batches', 'Topics', 'Sessions', 'Attendance', 'Topic_Progress', 'Diary', 'Trainer_Remarks',
    'Assignments', 'Assessments', 'Assessment_Results', 'Activities', 'Certificate_Requests', 'Certificates',
    'Attendance_Corrections', 'Audit_Log'
  ],
  operations: [
    // Placement_Audit_Log is append-only and contains hundreds of thousands
    // of rows. It is queried directly for audit work and backed up separately;
    // including the whole log in every portal cache refresh exhausted the
    // API's small heap and caused student/placement requests to lose the API.
    'Issues', 'Contact', 'User', 'Branches', 'Mail', 'EmailQueue', 'EmailQuotaUsage', 'MailDeliveryAttempts', 'Mail_Usage_Dashboard', 'Mail_Usage_History', 'Security_Logs',
    'Auth_Sessions', 'Password_Reset_Tokens', 'Trainer/TL_Log', 'TPO_Delete_Requests', 'Student_Edit_Requests'
  ],
  gamepal: ['GamePal_Stats', 'GamePal_Logs', 'GamePal_Challenges', 'GamePal_Rooms', 'GamePal_Room_Members'],
};
const sheetGroupByNormalizedTitle = new Map(
  Object.entries(sheetGroups).flatMap(([group, titles]) => titles.map(title => [normalizeSheetTitle(title), group]))
);
const getSheetGroup = title => {
  const normalized = normalizeSheetTitle(title);
  const exact = sheetGroupByNormalizedTitle.get(normalized);
  if (exact) return exact;
  if (normalized.length < 4) return null;
  const possibleGroups = new Set([...sheetGroupByNormalizedTitle.entries()]
    .filter(([knownTitle]) => knownTitle.includes(normalized))
    .map(([, group]) => group));
  return possibleGroups.size === 1 ? [...possibleGroups][0] : null;
};
const documentsById = new Map();
const getDocument = spreadsheetId => {
  if (!spreadsheetId) return null;
  if (mysqlSheetArchiveEnabled) {
    if (!documentsById.has('mysql:archive')) documentsById.set('mysql:archive', createArchiveSpreadsheet());
    return documentsById.get('mysql:archive');
  }
  let spreadsheet = documentsById.get(spreadsheetId);
  if (!spreadsheet) {
    spreadsheet = guardGoogleSpreadsheet(new GoogleSpreadsheet(spreadsheetId, serviceAccountAuth));
    documentsById.set(spreadsheetId, spreadsheet);
  }
  return spreadsheet;
};
const uniqueDocuments = spreadsheetIds => [...new Set(spreadsheetIds.filter(Boolean))].map(getDocument);
const documentsByGroup = {
  students: uniqueDocuments([spreadsheetGroupIds.students]),
  placements: uniqueDocuments([spreadsheetGroupIds.placements]),
  learning: learningUsesLegacySources
    ? uniqueDocuments([legacySpreadsheetId, legacyAcademicSpreadsheetId])
    : uniqueDocuments([configuredLearningSpreadsheetId]),
  operations: uniqueDocuments([spreadsheetGroupIds.operations]),
  gamepal: uniqueDocuments([spreadsheetGroupIds.gamepal]),
};
const allDocuments = [...new Set(Object.values(documentsByGroup).flat())];
const legacyAcademicOnlyLearningTabs = new Set([
  'Training', 'Batches', 'Topics', 'Sessions', 'Attendance', 'Topic_Progress', 'Diary', 'Trainer_Remarks',
  'Assignments', 'Assessments', 'Assessment_Results', 'Activities', 'Certificate_Requests', 'Certificates',
  'Attendance_Corrections', 'Audit_Log'
].map(normalizeSheetTitle));
const getPreferredDocumentForSheet = title => {
  const group = getSheetGroup(title);
  if (group === 'learning' && learningUsesLegacySources && legacyAcademicOnlyLearningTabs.has(normalizeSheetTitle(title))) {
    return getDocument(legacyAcademicSpreadsheetId) || documentsByGroup.learning[0];
  }
  return documentsByGroup[group]?.[0] || documentsByGroup.placements?.[0] || allDocuments[0];
};

const doc = {
  get sheetsByTitle() {
    const sheets = {};
    for (const [group, spreadsheets] of Object.entries(documentsByGroup)) {
      for (const spreadsheet of spreadsheets) {
        // A partial loadInfo() failure leaves that GoogleSpreadsheet instance
        // without metadata. Its sheetsByTitle getter throws until a later
        // retry; skip it here so a healthy workbook can still serve requests.
        if (!spreadsheet?._rawProperties) continue;
        for (const [title, sheet] of Object.entries(spreadsheet.sheetsByTitle || {})) {
          if (getSheetGroup(title) === group || !sheets[title]) sheets[title] = sheet;
        }
      }
    }
    return sheets;
  },
  get sheetsByIndex() {
    return allDocuments.flatMap(spreadsheet => spreadsheet?._rawProperties ? spreadsheet.sheetsByIndex || [] : []);
  },
  loadInfo: async () => Promise.all(allDocuments
    .filter(spreadsheet => !spreadsheet?._rawProperties)
    .map(spreadsheet => spreadsheet.loadInfo())),
  addSheet: async options => {
    assertGoogleSheetsWriteAllowed();
    const spreadsheet = getPreferredDocumentForSheet(options?.title);
    if (!spreadsheet) throw new Error('No Google Sheets document is configured. Set the spreadsheet IDs in the backend environment.');
    const sheet = await spreadsheet.addSheet(options);
    docInfoCachedUntil = 0;
    return sheet;
  },
};
const getPreferredSheetForTitle = title => {
  const spreadsheet = getPreferredDocumentForSheet(title);
  if (!spreadsheet?._rawProperties) return null;
  return spreadsheet.sheetsByTitle?.[title] || null;
};
const getSpreadsheetIdForSheetName = title => mysqlSheetArchiveEnabled
  ? 'mysql:archive'
  : (spreadsheetGroupIds[getSheetGroup(title)] || legacySpreadsheetId);
const getActiveSpreadsheetIds = () => [...new Set([
  ...Object.values(spreadsheetGroupIds),
  ...(learningUsesLegacySources ? [legacyAcademicSpreadsheetId] : [])
].filter(Boolean))];
const drive = google.drive({ version: 'v3', auth: serviceAccountAuth });

let globalCache = null;
let isFetching = false;
let cacheRefreshPromise = null;
let cacheRefreshRequested = false;
let scheduledCacheRetryTimer = null;
let consecutiveCacheRefreshFailures = 0;
let consecutiveDocInfoFailures = 0;
let docInfoLoading = null;
let docInfoCachedUntil = 0;
const docInfoCacheMs = Math.max(15000, Number(process.env.SHEETS_METADATA_CACHE_MS) || 300000);
let spreadsheetDateFormatPromise = null;
let placedStudentsBackupSheetId = null;

const placedStudentsHeaders = [
  'Record Key', 'Student Name', 'Contact', 'Mail ID', 'Roll Number', 'Course', 'Branch', 'Qualification', 'Resume',
  'Job ID', 'Company Name', 'Position', 'Placement Officer', 'Status', 'Remarks', 'DATE PLACED', 'PACKAGE (LPA)',
  'Joining Status', 'Offer Letter', 'International Placement', 'Source Sheet', 'Source Row', 'Updated At'
];

async function ensurePlacedStudentsSheet() {
  const spreadsheet = getPreferredDocumentForSheet('Placed_Students');
  if (!spreadsheet) throw new Error('No placements workbook is configured for Placed_Students.');
  let sheet = spreadsheet.sheetsByTitle['Placed_Students'];
  if (!sheet) {
    try {
      sheet = await spreadsheet.addSheet({ title: 'Placed_Students', headerValues: placedStudentsHeaders });
      return sheet;
    } catch (error) {
      // Render deploys can overlap briefly. Another instance may create this
      // required tab after our loadInfo() but before this addSheet() call.
      if (!/already exists/i.test(String(error.message || error))) throw error;
      await spreadsheet.loadInfo();
      sheet = spreadsheet.sheetsByTitle['Placed_Students'];
      if (!sheet) throw error;
      console.info('[SHEETS] Reusing Placed_Students created by another running instance.');
    }
  }

  if (!Array.isArray(sheet._headerValues) || !sheet._headerValues.length) await sheet.loadHeaderRow();
  let headers = [...(sheet.headerValues || [])];
  const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const missing = placedStudentsHeaders.filter(title => !headers.some(header => normalized(header) === normalized(title)));
  if (missing.length) {
    const requiredColumns = headers.length + missing.length;
    if ((Number(sheet.columnCount) || 0) < requiredColumns) await sheet.resize({ columnCount: requiredColumns });
    headers = [...headers, ...missing];
    await sheet.setHeaderRow(headers);
    sheet._headerValues = headers;
  }
  return sheet;
}

const placementRowValue = (row, aliases) => {
  if (!row?._worksheet) return '';
  const headers = row._worksheet.headerValues || [];
  const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const alias of aliases) {
    const key = normalize(alias);
    const index = headers.findIndex(header => normalize(header) === key);
    if (index >= 0 && row._rawData?.[index] !== undefined) return String(row._rawData[index] ?? '').trim();
  }
  return '';
};

const normalizedPlacementStatus = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const tpoLogStatus = row => {
  const headers = row?._worksheet?.headerValues || [];
  const normalizedHeaders = headers.map(header => String(header || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
  const statusIndex = normalizedHeaders[13] === 'status' ? 13 : normalizedHeaders.indexOf('status');
  const value = statusIndex >= 0 ? row?._rawData?.[statusIndex] : row?._rawData?.[13];
  return String(value ?? '').trim();
};
async function backupPlacedStudents(sheet, existingRows = []) {
  if (!existingRows.length) return 0;
  const spreadsheetId = getSpreadsheetIdForSheetName(sheet.title);
  const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
  const backupTitle = 'Placed_Students_Backup';
  let backupSheetId = placedStudentsBackupSheetId || doc.sheetsByTitle[backupTitle]?.sheetId;
  const snapshotRows = existingRows.length + 1;
  const snapshotColumns = Math.max(1, (sheet.headerValues || []).length);

  if (!Number.isInteger(backupSheetId)) {
    const created = await sheetsApi.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ addSheet: { properties: {
          title: backupTitle,
          hidden: true,
          gridProperties: { rowCount: snapshotRows, columnCount: snapshotColumns }
        } } }]
      }
    });
    backupSheetId = created.data?.replies?.[0]?.addSheet?.properties?.sheetId;
  }
  if (!Number.isInteger(backupSheetId)) throw new Error('Could not create or locate the Placed_Students backup sheet.');
  placedStudentsBackupSheetId = backupSheetId;

  await sheetsApi.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        { updateSheetProperties: {
          properties: { sheetId: backupSheetId, hidden: true, gridProperties: { rowCount: snapshotRows, columnCount: snapshotColumns } },
          fields: 'hidden,gridProperties.rowCount,gridProperties.columnCount'
        } },
        { copyPaste: {
          source: { sheetId: sheet.sheetId, startRowIndex: 0, endRowIndex: snapshotRows, startColumnIndex: 0, endColumnIndex: snapshotColumns },
          destination: { sheetId: backupSheetId, startRowIndex: 0, startColumnIndex: 0 },
          pasteType: 'PASTE_NORMAL',
          pasteOrientation: 'NORMAL'
        } }
      ]
    }
  });
  return existingRows.length;
}

async function writePlacedStudentRow(sheet, rowNumber, rowData) {
  const headers = sheet.headerValues || [];
  const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const data = Object.entries(rowData).flatMap(([key, value]) => {
    const columnIndex = headers.findIndex(header => normalized(header) === normalized(key));
    return columnIndex < 0 ? [] : [{
      range: `'${String(sheet.title).replace(/'/g, "''")}'!${sheetColumnName(columnIndex)}${rowNumber}`,
      values: [[value ?? '']]
    }];
  });
  if (!data.length) return;
  const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
  await sheetsApi.spreadsheets.values.batchUpdate({
    spreadsheetId: getSpreadsheetIdForSheetName(sheet.title),
    requestBody: { valueInputOption: 'USER_ENTERED', data }
  });
}

const cachePlacedRow = (sheet, rowNumber, rowData) => {
  const headers = sheet.headerValues || [];
  const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const rawData = headers.map(header => {
    const valueKey = Object.keys(rowData).find(key => normalized(key) === normalized(header));
    return valueKey === undefined ? '' : String(rowData[valueKey] ?? '');
  });
  return {
    _worksheet: sheet,
    _rawData: rawData,
    rowNumber,
    get(header) {
      const index = headers.indexOf(header);
      return index < 0 ? undefined : (rawData[index] ?? '');
    },
    toObject() {
      return Object.fromEntries(headers.map((header, index) => [header, rawData[index] ?? '']).filter(([header]) => Boolean(header)));
    }
  };
};

async function rebuildPlacedStudents(sheet, tpoLogs = [], existingRows = []) {
  const toAdd = (tpoLogs || []).flatMap((row, index) => {
    // Keep every actual placement event, including repeat placements. Action
    // history rows are snapshots of edits, not additional placement events.
    if (normalizedPlacementStatus(tpoLogStatus(row)) !== 'placed') return [];
    if (/^(yes|true|1)$/i.test(placementRowValue(row, ['tpoactionlog']))) return [];
    const sourceRow = Number(row?.rowNumber) || index + 2;
    const recordKey = `TPO_Log:${sourceRow}`;
    const value = aliases => placementRowValue(row, aliases);
    const rawJoiningStatus = value(['joiningstatus']);
    const legacyMultiple = /^(yes|true|1|marked)$/i.test(value(['multipleplacement']));
    const legacyDual = /^(yes|true|1|marked)$/i.test(value(['dualplacement']));
    const joiningStatus = rawJoiningStatus || (legacyMultiple ? 'Multiple Placement' : legacyDual ? 'Dual Placement' : '');
    return [{
      'Record Key': recordKey,
      'Student Name': value(['studentname', 'name', 'candidate']),
      Contact: value(['contact', 'phone', 'mobilenumber']),
      'Mail ID': value(['mailid', 'studentemail', 'email', 'mail']),
      'Roll Number': value(['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
      Course: value(['course', 'program']),
      Branch: value(['branch', 'sittingbranch']),
      Qualification: value(['qualification', 'qual']),
      Resume: value(['resume', 'cv']),
      'Job ID': value(['jobid', 'job id']),
      'Company Name': value(['companyname', 'company']),
      Position: value(['position', 'role']),
      'Placement Officer': value(['placementofficer', 'tpo', 'tponame', 'createdby']),
      Status: tpoLogStatus(row),
      Remarks: value(['remarks', 'studentremarks']),
      'DATE PLACED': value(['dateplaced', 'timestamp', 'date', 'time']),
      'PACKAGE (LPA)': value(['package', 'packagelpa']),
      'Joining Status': joiningStatus,
      'Offer Letter': value(['offerletterstatus', 'offerletter']),
      'International Placement': value(['internationalplacement', 'isinternationalplacement', 'international']),
      'Dual Placement': 'No',
      'Multiple Placement': 'No',
      'Source Sheet': 'TPO_Log',
      'Source Row': sourceRow,
      'Updated At': value(['timestamp', 'updatedat', 'dateplaced'])
    }];
  });

  const headers = sheet.headerValues || [];
  const normalizedHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const valuesForRecord = record => headers.map(header => {
    const key = Object.keys(record).find(candidate => normalizedHeader(candidate) === normalizedHeader(header));
    return key === undefined ? '' : String(record[key] ?? '');
  });
  const desiredProjection = toAdd.map(valuesForRecord);
  const currentProjection = (existingRows || []).map(row => headers.map(header => String(placementRowValue(row, [header]) ?? '')));
  if (JSON.stringify(currentProjection) === JSON.stringify(desiredProjection)) {
    return null;
  }

  try {
    const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
    const spreadsheetId = getSpreadsheetIdForSheetName(sheet.title);
    const backupCount = await backupPlacedStudents(sheet, existingRows);
    if (backupCount) console.info(`Backed up ${backupCount} existing Placed_Students rows before rebuild.`);
    await sheetsApi.spreadsheets.values.clear({ spreadsheetId, range: `'${sheet.title}'!A2:ZZ` });
    if (toAdd.length) {
      const values = desiredProjection;
      const update = await sheetsApi.spreadsheets.values.update({
        spreadsheetId,
        range: `'${sheet.title}'!A2:${sheetColumnName(Math.max(0, headers.length - 1))}${toAdd.length + 1}`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values }
      });
      if (Number(update.data?.updatedRows) !== toAdd.length) {
        throw new Error(`Rebuild count check failed: attempted to write ${toAdd.length} rows, but Sheets confirmed ${update.data?.updatedRows ?? 0}.`);
      }
    }
    const rebuiltRows = toAdd.map((row, index) => cachePlacedRow(sheet, index + 2, row));
    console.info(`Placed_Students rebuild count check passed: TPO_Log has ${toAdd.length} Placed row(s), and Sheets confirmed ${toAdd.length} written row(s).`);
    return rebuiltRows;
  } catch (error) {
    console.error('Could not rebuild Placed_Students from TPO_Log:', error.message);
    throw error;
  }
}

async function rebuildPlacedStudentsFromTpoLogs() {
  await loadDocInfo();
  const cache = globalCache;
  if (!cache || cache.cacheSheetHealth?.tpoLogs !== true) {
    throw new Error('TPO_Log is not confirmed healthy in the current cache. Refresh it successfully before rebuilding the placed-student projection.');
  }
  const sheet = await ensurePlacedStudentsSheet();
  const existingRows = await sheet.getRows();
  const desiredCount = (cache.tpoLogs || []).filter(row => normalizedPlacementStatus(tpoLogStatus(row)) === 'placed'
    && !/^(yes|true|1)$/i.test(placementRowValue(row, ['tpoactionlog']))).length;
  const rebuiltRows = await rebuildPlacedStudents(sheet, cache.tpoLogs || [], existingRows);
  return { rebuilt: Array.isArray(rebuiltRows), sourceCount: desiredCount, projectionCount: Array.isArray(rebuiltRows) ? rebuiltRows.length : existingRows.length };
}

async function syncPlacedStudent(record = {}) {
  const sheet = await ensurePlacedStudentsSheet();
  const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const sourceRow = Number(record.sourceRow);
  const sourceKey = record.sourceSheet === 'TPO_Log' && Number.isInteger(sourceRow) && sourceRow >= 2
    ? `TPO_Log:${sourceRow}`
    : '';
  const identity = sourceKey || normalize(record.roll || record.rollNumber || record.ipcsRollNumber) || normalize(record.name || record.studentName);
  if (!identity) throw new Error('A TPO_Log source row or student roll number/name is required to update the placed-student sheet.');
  const rows = Array.isArray(globalCache?.placedStudents) ? globalCache.placedStudents : [];
  const existing = rows.find(row => normalize(placementRowValue(row, ['recordkey'])) === normalize(identity)) ||
    (!sourceKey ? rows.find(row => normalize(placementRowValue(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']) || placementRowValue(row, ['studentname', 'name'])) === identity) : null);
  const positive = normalizedPlacementStatus(record.status) === 'placed';
  if (!positive) {
    const existingSource = placementRowValue(existing, ['sourcesheet']);
    const shouldRemove = Boolean(existing && (sourceKey || !record.sourceSheet || existingSource === record.sourceSheet || record.sourceSheet === 'Placed_Students'));
    if (shouldRemove) {
      const rowNumber = Number(existing.rowNumber);
      if (Number.isInteger(rowNumber) && rowNumber >= 2) {
        const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
        await sheetsApi.spreadsheets.batchUpdate({
          spreadsheetId: getSpreadsheetIdForSheetName(sheet.title),
          requestBody: { requests: [{ deleteDimension: {
            range: { sheetId: sheet.sheetId, dimension: 'ROWS', startIndex: rowNumber - 1, endIndex: rowNumber }
          } }] }
        });
        if (globalCache) globalCache.placedStudents = rows
          .filter(row => row !== existing)
          .map(row => row.rowNumber > rowNumber ? { ...row, rowNumber: row.rowNumber - 1 } : row);
      }
    }
    return { removed: shouldRemove };
  }
  const values = {
    'Record Key': identity,
    'Student Name': record.name || record.studentName || '',
    Contact: record.phone || record.contact || '',
    'Mail ID': record.email || record.mailId || '',
    'Roll Number': record.roll || record.rollNumber || record.ipcsRollNumber || '',
    Course: record.course || '',
    Branch: record.branch || '',
    Qualification: record.qual || record.qualification || '',
    Resume: record.resume || '',
    'Job ID': record.jobId || '',
    'Company Name': record.company || record.companyName || '',
    Position: record.position || '',
    'Placement Officer': record.placementOfficer || record.tpoName || '',
    Status: record.status || record.joiningStatus || 'Placed',
    Remarks: record.remarks || '',
    'DATE PLACED': record.datePlaced || record.date || '',
    'PACKAGE (LPA)': record.packageLpa || record.package || '',
    'Joining Status': record.joiningStatus || '',
    'Offer Letter': record.offerLetter || '',
    'International Placement': record.internationalPlacement ?? record.isInternationalPlacement ?? '',
    'Dual Placement': 'No',
    'Multiple Placement': 'No',
    'Source Sheet': record.sourceSheet === 'Placed_Students' && existing
      ? placementRowValue(existing, ['sourcesheet']) || 'Placed_Students'
      : record.sourceSheet || '',
    'Source Row': record.sourceRow || '',
    'Updated At': formatIndiaTimestamp()
  };
  const headerByKey = new Map((sheet.headerValues || []).map(header => [normalize(header), header]));
  const rowData = Object.fromEntries(Object.entries(values).map(([key, value]) => {
    const header = headerByKey.get(normalize(key));
    const prior = existing ? placementRowValue(existing, [key]) : '';
    return [header, value === '' && prior && record.sourceSheet !== 'Placed_Students' ? prior : value];
  }).filter(([header]) => Boolean(header)));
  if (existing) {
    await writePlacedStudentRow(sheet, existing.rowNumber, rowData);
    const headers = sheet.headerValues || [];
    Object.entries(rowData).forEach(([key, value]) => {
      const index = headers.findIndex(header => normalize(header) === normalize(key));
      if (index >= 0) existing._rawData[index] = String(value ?? '');
    });
  } else {
    const addedRow = await sheet.addRow(rowData);
    if (globalCache && Number.isInteger(Number(addedRow?.rowNumber))) {
      globalCache.placedStudents = [...rows, cachePlacedRow(sheet, Number(addedRow.rowNumber), rowData)];
    }
  }
  return { added: !existing, updated: Boolean(existing) };
}

const getCache = () => globalCache;
const isCacheRefreshInProgress = () => Boolean(cacheRefreshPromise);
async function loadDocInfo() {
  if (Date.now() < docInfoCachedUntil) return;
  if (!docInfoLoading) {
    // Retry only workbooks that did not load. Re-requesting metadata for the
    // already loaded documents on each partial retry needlessly consumes the
    // service account's Sheets read quota.
    const pendingDocuments = allDocuments.filter(spreadsheet => !spreadsheet?._rawProperties);
    docInfoLoading = Promise.allSettled(pendingDocuments.map(spreadsheet => spreadsheet.loadInfo())).then(results => {
      const failures = results.filter(result => result.status === 'rejected');
      if (failures.length && !allDocuments.some(spreadsheet => spreadsheet?._rawProperties)) throw failures[0].reason;
      failures.forEach(result => console.warn('Could not load one configured spreadsheet:', result.reason?.message || result.reason));
      // Keep retrying a failed workbook soon, while the successful workbooks
      // stay loaded and are not fetched again.
      if (failures.length) {
        consecutiveDocInfoFailures += 1;
        const retryDelay = Math.min(600000, 60000 * (2 ** Math.min(consecutiveDocInfoFailures - 1, 4)));
        docInfoCachedUntil = Date.now() + retryDelay;
      } else {
        consecutiveDocInfoFailures = 0;
        docInfoCachedUntil = Date.now() + docInfoCacheMs;
      }
    }).catch(error => {
      // Avoid retrying all workbook metadata requests on every API call while
      // Google Sheets is rate limiting this service account.
      if (docInfoCachedUntil <= Date.now()) {
        consecutiveDocInfoFailures += 1;
        docInfoCachedUntil = Date.now() + Math.min(600000, 60000 * (2 ** Math.min(consecutiveDocInfoFailures - 1, 4)));
      }
      throw error;
    });
  }
  const pendingLoad = docInfoLoading;
  try {
    return await pendingLoad;
  } finally {
    if (docInfoLoading === pendingLoad) docInfoLoading = null;
  }
}

async function ensureSpreadsheetDateFormats() {
  if (!spreadsheetDateFormatPromise) {
    spreadsheetDateFormatPromise = (async () => {
      // Sheet formats persist between deployments. Keep this multi-workbook
      // migration opt-in so startup does not spend Sheets read quota before
      // loading the portal cache. Set APPLY_SPREADSHEET_DATE_FORMATS=true when
      // explicitly applying formats to newly added or migrated tabs.
      if (String(process.env.APPLY_SPREADSHEET_DATE_FORMATS || '').toLowerCase() !== 'true') return [];
      if (mysqlSheetArchiveEnabled) return [];

      const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
      const summaries = [];
      for (const spreadsheetId of getActiveSpreadsheetIds()) {
        const metadata = await sheetsApi.spreadsheets.get({ spreadsheetId, fields: 'sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))' });
        const sheets = metadata.data?.sheets || [];
        const ranges = sheets.map(({ properties }) => `'${String(properties?.title || '').replace(/'/g, "''")}'!1:1`);
        const headerResponse = ranges.length
          ? await sheetsApi.spreadsheets.values.batchGet({ spreadsheetId, ranges, valueRenderOption: 'FORMATTED_VALUE' })
          : { data: { valueRanges: [] } };
        const headerRows = headerResponse.data?.valueRanges || [];
        const requests = [{
          updateSpreadsheetProperties: {
            properties: { locale: 'en_GB', timeZone: 'Asia/Kolkata' },
            fields: 'locale,timeZone'
          }
        }];
        let formattedColumns = 0;

        sheets.forEach(({ properties }, sheetIndex) => {
          const headerCells = headerRows[sheetIndex]?.values?.[0] || [];
          headerCells.forEach((header, columnIndex) => {
            const key = String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (!key) return;
            let numberFormat = null;
            const isDateTime = /(timestamp|datetime|dateandtime|createdat|updatedat|submittedat|modifiedat|sentat|assignedat|loggedat|resolvedat|approvedat|rejectedat|publishedat|lastupdated|lastlogin|checkinat|checkoutat|addedat|changedat|notificationat)/.test(key) ||
              (/date/.test(key) && /time/.test(key));
            if (isDateTime) {
              numberFormat = { type: 'DATE_TIME', pattern: 'dd/MM/yyyy HH:mm:ss' };
            } else if (/time/.test(key)) {
              numberFormat = { type: 'TIME', pattern: 'HH:mm:ss' };
            } else if (/(date|birthday|dob|deadline|expiry|warranty|purchasedate|dateplaced|validuntil|duedate)/.test(key)) {
              numberFormat = { type: 'DATE', pattern: 'dd/MM/yyyy' };
            }
            if (!numberFormat) return;
            formattedColumns += 1;
            requests.push({
              repeatCell: {
                range: {
                  sheetId: properties.sheetId,
                  startRowIndex: 1,
                  endRowIndex: Math.max(2, Number(properties.gridProperties?.rowCount) || 1000),
                  startColumnIndex: columnIndex,
                  endColumnIndex: columnIndex + 1
                },
                cell: { userEnteredFormat: { numberFormat } },
                fields: 'userEnteredFormat.numberFormat'
              }
            });
          });
        });

        await sheetsApi.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
        summaries.push({ spreadsheetId, tabCount: sheets.length, formattedColumns });
        console.log(`🗓️ Applied DD/MM/YYYY, HH:MM:SS, and combined timestamp formats across ${formattedColumns} columns in ${sheets.length} spreadsheet tabs.`);
      }
      return summaries;
    })().catch(error => {
      spreadsheetDateFormatPromise = null;
      throw error;
    });
  }
  return spreadsheetDateFormatPromise;
}
async function fetchCacheBatch(sheetsApi, spreadsheetId, ranges) {
  return sheetsApi.spreadsheets.values.batchGet({
    spreadsheetId,
    ranges,
    valueRenderOption: 'FORMATTED_VALUE',
  });
}

function scheduleCacheRetry() {
  if (scheduledCacheRetryTimer) return;
  consecutiveCacheRefreshFailures += 1;
  const waitMs = Math.min(600000, 60000 * (2 ** Math.min(consecutiveCacheRefreshFailures - 1, 4)));
  console.warn(`⚠️ Cache refresh will retry in ${Math.round(waitMs / 1000)} seconds.`);
  scheduledCacheRetryTimer = setTimeout(() => {
    scheduledCacheRetryTimer = null;
    refreshCache();
  }, waitMs);
}

function clearCacheRetry() {
  consecutiveCacheRefreshFailures = 0;
  if (scheduledCacheRetryTimer) clearTimeout(scheduledCacheRetryTimer);
  scheduledCacheRetryTimer = null;
}

function setWorksheetHeaderValues(sheet, values) {
  const headers = (Array.isArray(values) ? values : []).map(value => String(value ?? '').trim());
  // google-spreadsheet only populates headerValues through loadHeaderRow(),
  // which would issue one extra API read per tab. Cache the headers from the
  // batchGet response instead, so worksheet and cached-row consumers share the
  // same headers without making more Google Sheets requests.
  if (sheet) sheet._headerValues = headers;
  return headers;
}

const cachedRowPrototype = {
  get(header) {
    const columnIndex = (this._worksheet?.headerValues || []).indexOf(header);
    return columnIndex < 0 ? undefined : (this._rawData[columnIndex] ?? '');
  },
  toObject() {
    const headers = this._worksheet?.headerValues || [];
    return Object.fromEntries(headers
      .map((header, columnIndex) => [header, this._rawData[columnIndex] ?? ''])
      .filter(([header]) => Boolean(header)));
  },
};

function createCachedRows(sheet, values, headerValues) {
  const headers = Array.isArray(headerValues)
    ? setWorksheetHeaderValues(sheet, headerValues)
    : (sheet.headerValues || []);
  return (values || []).map((rawData, index) => Object.assign(Object.create(cachedRowPrototype), {
    _worksheet: sheet,
    _rawData: rawData,
    rowNumber: index + 2,
  }));
}

async function performCacheRefresh() {
  const requestId = randomUUID();
  if (isFetching) {
    logCacheAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Sheet cache refresh coalesced', resource: `${cacheSourceLabel} cache`, result: 'Skipped', details: { reason: 'A refresh is already in progress.' } });
    return false;
  }
  isFetching = true;
  const startedAt = Date.now();
  logCacheAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Sheet cache refresh started', resource: `${cacheSourceLabel} cache`, result: 'Started' });
  try {
    await loadDocInfo();
    const placedStudentsSheet = await ensurePlacedStudentsSheet();
    try {
      await ensureSpreadsheetDateFormats();
    } catch (error) {
      // A formatting issue should not keep the portal from serving data.
      console.warn('Could not apply spreadsheet date formats:', error.message);
    }
    
    const getSheetFuzzy = (keyword) => {
      const cleanKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '');
      const preferredGroup = getSheetGroup(keyword);
      const preferredDocument = getPreferredDocumentForSheet(keyword);
      const preferredWorkbookSheets = preferredDocument?.sheetsByIndex || [];
      const exactPreferred = preferredWorkbookSheets.find(sheet => normalizeSheetTitle(sheet.title) === cleanKeyword);
      if (exactPreferred) return exactPreferred;
      const preferredWorkbookMatches = preferredWorkbookSheets.filter(sheet =>
        getSheetGroup(sheet.title) === preferredGroup && normalizeSheetTitle(sheet.title).includes(cleanKeyword)
      );
      if (preferredWorkbookMatches.length === 1) return preferredWorkbookMatches[0];

      const preferredSheets = Object.entries(doc.sheetsByTitle || {});
      const exactPreferredGroup = preferredSheets.find(([title]) => normalizeSheetTitle(title) === cleanKeyword);
      if (exactPreferredGroup) return exactPreferredGroup[1];
      const groupMatches = preferredSheets.filter(([title]) =>
        getSheetGroup(title) === preferredGroup && normalizeSheetTitle(title).includes(cleanKeyword)
      );
      if (groupMatches.length === 1) return groupMatches[0][1];

      // Keep legacy aliases only when the requested name resolves to one
      // unambiguous tab. Never silently route an unknown or duplicate tab.
      const fallbackMatches = doc.sheetsByIndex.filter(sheet =>
        normalizeSheetTitle(sheet.title).includes(cleanKeyword)
        && (!preferredGroup || getSheetGroup(sheet.title) === preferredGroup)
      );
      return fallbackMatches.length === 1 ? fallbackMatches[0] : null;
    };

    const sheetsToFetch = [
      getSheetFuzzy("Data"), getSheetFuzzy("OpeningApplied"), getSheetFuzzy("NewsLetter"), getSheetFuzzy("Event"), getSheetFuzzy("Issues"), 
      getSheetFuzzy("TalentinoSchedule"), getSheetFuzzy("TalentinoAttendance"), getSheetFuzzy("Clients"), getSheetFuzzy("TPOLog"), 
      getSheetFuzzy("StudyMaterials"), getSheetFuzzy("TechQuestions"), getSheetFuzzy("TechResults"),
      getSheetFuzzy("AptitudeQuestions"), getSheetFuzzy("AptitudeResults"), getSheetFuzzy("TalentinoQuestions"), getSheetFuzzy("TalentinoResults"),
      getSheetFuzzy("Courses"), getSheetFuzzy("DriveRegistration"), getSheetFuzzy("Contact"), getSheetFuzzy("User"), getSheetFuzzy("Branches"), getSheetFuzzy("Mail"),
      doc.sheetsByTitle['Trainer/TL_Log'] || getSheetFuzzy("TrainerTLLog"), getSheetFuzzy("security"), getSheetFuzzy("TPOStats"), placedStudentsSheet,
      getSheetFuzzy("HiringInquiries"), getSheetFuzzy("StudentEditRequests"), getSheetFuzzy("TPODeleteRequests"),
      getSheetFuzzy("CorporateTrainingInquiries")
    ];

    const cacheFields = [
      'students', 'applications', 'vacancies', 'events', 'issues', 'tSched', 'tAtt', 'clients', 'tpoLogs',
      'materials', 'techQuestions', 'techResults', 'aptQuestions', 'aptResults', 'talQuestions', 'talResults',
      'coursesRows', 'drives', 'contacts', 'users', 'branches', 'mails', 'trainerLogs', 'securityLogs', 'tpoStats', 'placedStudents', 'hiringInquiries', 'studentEditRequests', 'tpoDeleteRequests', 'corporateTrainingInquiries'
    ];
    const emptyCache = {
      students: [], applications: [], vacancies: [], events: [], issues: [], tSched: [], tAtt: [], clients: [],
      tpoLogs: [], materials: [], techQuestions: [], techResults: [], aptQuestions: [], aptResults: [],
      talQuestions: [], talResults: [], coursesRows: [], drives: [], contacts: [], users: [], branches: [],
      mails: [], trainerLogs: [], securityLogs: [], tpoStats: [], placedStudents: [], hiringInquiries: [],
      studentEditRequests: [], tpoDeleteRequests: [], corporateTrainingInquiries: [], coursesDict: {}
    };
    const previousCache = globalCache || {};
    const cacheFailedSheets = [];
    const optionalCacheFields = new Set(['hiringInquiries', 'studentEditRequests', 'tpoDeleteRequests', 'corporateTrainingInquiries']);
    const fetchedData = new Array(sheetsToFetch.length);
    const groupedIndexes = new Map();
    sheetsToFetch.forEach((sheet, index) => {
      if (!sheet) {
        if (!optionalCacheFields.has(cacheFields[index])) cacheFailedSheets.push(cacheFields[index]);
        fetchedData[index] = previousCache[cacheFields[index]] || emptyCache[cacheFields[index]];
        return;
      }
      const spreadsheetId = getSpreadsheetIdForSheetName(sheet.title);
      if (!groupedIndexes.has(spreadsheetId)) groupedIndexes.set(spreadsheetId, []);
      groupedIndexes.get(spreadsheetId).push(index);
    });

    const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
    const readSpreadsheetGroup = async (spreadsheetId, indexes) => {
      const selectedSheets = new Set(indexes.map(index => sheetsToFetch[index]));
      const additionalHeaderSheets = (documentsById.get(spreadsheetId)?.sheetsByIndex || [])
        .filter(sheet => !selectedSheets.has(sheet) && !Array.isArray(sheet._headerValues));
      const dataRanges = indexes.map(index => {
        const title = String(sheetsToFetch[index].title).replace(/'/g, "''");
        return `'${title}'!A1:ZZ`;
      });
      const headerRanges = additionalHeaderSheets.map(sheet => {
        const title = String(sheet.title).replace(/'/g, "''");
        return `'${title}'!1:1`;
      });
      try {
        // Fetch cached-tab contents and any other tab headers together. This
        // avoids the per-tab loadHeaderRow reads that exhausted Sheets quota
        // after splitting the old workbook into multiple spreadsheets.
        const response = await fetchCacheBatch(sheetsApi, spreadsheetId, [...dataRanges, ...headerRanges]);
        const valueRanges = response.data.valueRanges || [];
        indexes.forEach((index, rangeIndex) => {
          const valueRange = valueRanges[rangeIndex];
          if (valueRange?.archiveReadError) {
            const sheet = sheetsToFetch[index];
            const field = cacheFields[index];
            cacheFailedSheets.push(field);
            if (sheet?.title) cacheFailedSheets.push(sheet.title);
            fetchedData[index] = Array.isArray(previousCache[field]) ? previousCache[field] : emptyCache[field];
            console.warn(`⚠️ Could not refresh ${sheet?.title || field}; keeping its previous cached rows:`, valueRange.archiveReadError);
            return;
          }
          const sheetValues = valueRange?.values || [];
          const headers = setWorksheetHeaderValues(sheetsToFetch[index], sheetValues[0] || []);
          fetchedData[index] = createCachedRows(sheetsToFetch[index], sheetValues.slice(1), headers);
        });
        additionalHeaderSheets.forEach((sheet, index) => {
          const valueRange = valueRanges[indexes.length + index];
          if (valueRange?.archiveReadError) {
            console.warn(`⚠️ Could not refresh the ${sheet.title} table header:`, valueRange.archiveReadError);
            return;
          }
          setWorksheetHeaderValues(sheet, valueRange?.values?.[0] || []);
        });
      } catch (error) {
        indexes.forEach(index => {
          const sheet = sheetsToFetch[index];
          const field = cacheFields[index];
          cacheFailedSheets.push(field);
          if (sheet?.title) cacheFailedSheets.push(sheet.title);
          fetchedData[index] = Array.isArray(previousCache[field]) ? previousCache[field] : emptyCache[field];
        });
        console.error(`⚠️ Could not refresh workbook group ${spreadsheetId}; keeping its previous cached tabs:`, error.message);
      }
    };

    // Load account records in their own batch so login is ready even if a
    // larger log tab fails to refresh. This is still one API read for both.
    const operationsSpreadsheetId = spreadsheetGroupIds.operations;
    let remainingOperationIndexes = [];
    if (groupedIndexes.has(operationsSpreadsheetId)) {
      const operationIndexes = groupedIndexes.get(operationsSpreadsheetId);
      const authIndexes = operationIndexes.filter(index => index === 18 || index === 19);
      await readSpreadsheetGroup(operationsSpreadsheetId, authIndexes);
      groupedIndexes.delete(operationsSpreadsheetId);
      remainingOperationIndexes = operationIndexes.filter(index => index !== 18 && index !== 19);
    }
    const contactRows = fetchedData[18] || previousCache.contacts || [];
    const userRows = fetchedData[19] || previousCache.users || [];
    globalCache = {
      ...emptyCache,
      ...previousCache,
      contacts: contactRows,
      users: userRows,
      authCacheReady: true,
      authSheetsHealthy: {
        contacts: !cacheFailedSheets.includes(sheetsToFetch[18]?.title || 'contacts'),
        users: !cacheFailedSheets.includes(sheetsToFetch[19]?.title || 'users'),
      },
    };

    // The MySQL archive adapter materializes each full table before returning
    // it in the worksheet-compatible response. Load archive groups one at a
    // time to avoid holding several large table copies at once on Render's
    // limited heap. Google Sheets groups remain parallel as before.
    const cacheReadGroups = [
      ...[...groupedIndexes].map(([spreadsheetId, indexes]) => () => readSpreadsheetGroup(spreadsheetId, indexes)),
      ...(remainingOperationIndexes.length
        ? [() => readSpreadsheetGroup(operationsSpreadsheetId, remainingOperationIndexes)]
        : []),
    ];
    if (mysqlSheetArchiveEnabled) {
      for (const readGroup of cacheReadGroups) await readGroup();
    } else {
      await Promise.all(cacheReadGroups.map(readGroup => readGroup()));
    }

    const [
      stuRows, appRows, vacRows, eventRows, issueRows, tSchedRows, tAttRows, clientRows, tpoLogRows, 
      matRows, tqRows, trRows, aptQRows, aptRRows, talQRows, talRRows,
      courseRows, driveRows
    ] = fetchedData;
    const branchRows = fetchedData[20] || [];
    const mailRows = fetchedData[21] || [];
    const trainerLogRows = fetchedData[22] || [];
    const securityRows = fetchedData[23] || [];
    const tpoStatsRows = fetchedData[24] || [];
    const placedStudentsRows = fetchedData[25] || [];
    const hiringInquiryRows = fetchedData[26] || previousCache.hiringInquiries || [];
    const studentEditRequestRows = fetchedData[27] || previousCache.studentEditRequests || [];
    const tpoDeleteRequestRows = fetchedData[28] || previousCache.tpoDeleteRequests || [];
    const corporateTrainingInquiryRows = fetchedData[29] || previousCache.corporateTrainingInquiries || [];
    // Keep timed cache refreshes read-only for Placed_Students. A full-sheet
    // clear/rebuild from one cached TPO_Log read could erase existing rows if
    // that source read is incomplete. Portal placement/status writes still
    // sync individual rows; a full rebuild remains an explicit admin action.
    const cacheSheetHealth = Object.fromEntries(cacheFields.map((field, index) => {
      const sheetTitle = sheetsToFetch[index]?.title;
      const healthy = !cacheFailedSheets.includes(field) && (!sheetTitle || !cacheFailedSheets.includes(sheetTitle));
      return [field, healthy];
    }));
    const cacheRefreshAt = new Date().toISOString();
    const cacheSheetUpdatedAt = Object.fromEntries(cacheFields.map(field => [
      field,
      cacheSheetHealth[field] ? cacheRefreshAt : (previousCache.cacheSheetUpdatedAt?.[field] || '')
    ]));
    const uniqueCacheFailedSheets = [...new Set(cacheFailedSheets)];

    // Course names come from spreadsheet values and can collide with inherited
    // object keys (for example "constructor"). Use a null-prototype map and
    // only append to arrays so a malformed row cannot abort the full cache sync.
    let coursesDict = Object.create(null);
    const courseSheet = sheetsToFetch[16];
    if (courseSheet) {
      const cRows = courseRows || [];
      let currentMain = "General";
      const headers = courseSheet.headerValues;
      if (headers[0] && headers[0].trim() !== '' && headers[0].trim() !== '__headers_later__') { currentMain = headers[0].replace(/^\d+\.\s*/, '').trim(); coursesDict[currentMain] = []; }
      if (headers[1] && headers[1].trim() !== '' && headers[1].trim() !== '__headers_later__') {
        if (!Array.isArray(coursesDict[currentMain])) coursesDict[currentMain] = [];
        coursesDict[currentMain].push(headers[1].trim());
      }

      cRows.forEach(r => {
         const valA = String(r._rawData[0] || '').trim(); const valB = String(r._rawData[1] || '').trim();
         if (valA && valA !== '__headers_later__') { currentMain = valA.replace(/^\d+\.\s*/, '').trim(); if (!Array.isArray(coursesDict[currentMain])) coursesDict[currentMain] = []; }
         if (valB && valB !== '__headers_later__') { if (!Array.isArray(coursesDict[currentMain])) coursesDict[currentMain] = []; coursesDict[currentMain].push(valB); }
      });
    }

    globalCache = { 
      students: stuRows, applications: appRows, vacancies: vacRows, events: eventRows, issues: issueRows, 
      tSched: tSchedRows, tAtt: tAttRows, clients: clientRows, tpoLogs: tpoLogRows, materials: matRows, 
      techQuestions: tqRows, techResults: trRows, aptQuestions: aptQRows, aptResults: aptRRows, 
      talQuestions: talQRows, talResults: talRRows, coursesDict: coursesDict, drives: driveRows,
      contacts: contactRows, users: userRows, branches: branchRows, mails: mailRows,
      trainerLogs: trainerLogRows,
      securityLogs: securityRows,
      tpoStats: tpoStatsRows,
      placedStudents: placedStudentsRows,
      hiringInquiries: hiringInquiryRows,
      studentEditRequests: studentEditRequestRows,
      tpoDeleteRequests: tpoDeleteRequestRows,
      corporateTrainingInquiries: corporateTrainingInquiryRows,
      authCacheReady: true,
      authSheetsHealthy: globalCache.authSheetsHealthy,
      cacheSheetHealth,
      cacheSheetUpdatedAt,
      cacheFailedSheets: uniqueCacheFailedSheets,
      cacheRefreshStatus: uniqueCacheFailedSheets.length ? 'partial' : 'success',
      cacheUpdatedAt: cacheRefreshAt
    };

    if (cacheSheetHealth.students && cacheSheetHealth.tpoLogs) {
      try {
        const syncedStatuses = await syncPlacedStatusesToStudentDirectory(sheetsToFetch[0], stuRows || [], tpoLogRows || []);
        if (syncedStatuses) console.log(`[PLACEMENT SYNC] Marked ${syncedStatuses} matching student row(s) as Placed in Data.`);
      } catch (error) {
        console.warn('[PLACEMENT SYNC] Could not copy placed statuses into the student Data sheet:', error.message);
      }
    }
    
    if (cacheFailedSheets.length) {
      console.warn(`⚠️ Cache refresh completed with ${cacheFailedSheets.length} unavailable sheet(s): ${[...new Set(cacheFailedSheets)].join(', ')}`);
      scheduleCacheRetry();
      logCacheAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Sheet cache refresh completed with errors', resource: `${cacheSourceLabel} cache`, result: 'Partial', durationMs: Date.now() - startedAt, details: { unavailableSheets: uniqueCacheFailedSheets } });
    } else {
      clearCacheRetry();
      console.log(`✅ Cache successfully synced with ${cacheSourceLabel}!`);
      logCacheAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Sheet cache refresh completed', resource: `${cacheSourceLabel} cache`, result: 'Success', durationMs: Date.now() - startedAt });
    }
    isFetching = false;
    return cacheFailedSheets.length === 0;
  } catch (err) { 
    console.error("❌ Cache sync failed:", err.message); 
    logCacheAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Sheet cache refresh failed', resource: `${cacheSourceLabel} cache`, result: 'Error', durationMs: Date.now() - startedAt, details: { error: String(err.message || err).slice(0, 500) } });
    isFetching = false;
    scheduleCacheRetry();
    return false;
  }
}

function refreshCache() {
  if (cacheRefreshPromise) {
    // If a sheet write happens during a refresh, run one more pass as soon as
    // the current pass finishes so the cache can't remain one write behind.
    // Initial startup requests are read-only and should not queue a duplicate
    // full-workbook pass while the first cache is still being built.
    if (globalCache?.cacheUpdatedAt) cacheRefreshRequested = true;
    return cacheRefreshPromise;
  }
  const currentRefresh = performCacheRefresh();
  cacheRefreshPromise = currentRefresh;
  currentRefresh.then(succeeded => {
    if (cacheRefreshPromise === currentRefresh) cacheRefreshPromise = null;
    if (cacheRefreshRequested) {
      cacheRefreshRequested = false;
      // A successful pass can immediately catch a write that landed mid-read.
      // Failed passes use the scheduled one- or two-minute retry instead.
      if (succeeded) refreshCache();
    }
  }).catch(error => {
    if (cacheRefreshPromise === currentRefresh) cacheRefreshPromise = null;
    // Recover the refresh lock if an unexpected rejection escaped the main
    // refresh handler, so scheduled retries can make progress again.
    isFetching = false;
    scheduleCacheRetry();
    console.error('Unexpected cache refresh error:', error.message);
  });
  return currentRefresh;
}

async function waitForCacheReady() {
  if (globalCache?.cacheUpdatedAt) return true;
  if (cacheRefreshPromise) await cacheRefreshPromise;
  return Boolean(globalCache?.cacheUpdatedAt);
}

if (process.env.SKIP_INITIAL_SHEET_CACHE_REFRESH !== 'true') {
  refreshCache();
  // Pick up external portal and manual Sheets changes within two minutes. Writes made through
  // the portal request an immediate refresh rather than waiting for this poll.
  setInterval(refreshCache, 120000);
}

const getStandardCourse = (c) => {
  if (!c) return 'Others';
  const lower = c.toLowerCase().trim();
  if (lower.includes('bms') || lower.includes('cctv')) return 'BMS AND CCTV';
  if (lower.includes('automation') || lower.includes('plc') || lower.includes('scada')) return 'Industrial Automation';
  if (lower.includes('embed') || lower.includes('iot')) return 'Embedded and IoT';
  if (lower.includes('digital') || lower.includes('dm') || lower.includes('marketing')) return 'Digital Marketing';
  if (lower.includes('information technology') || /(^|[^a-z])it([^a-z]|$)/.test(lower) || lower.includes('python') || lower.includes('software') || lower.includes('data science') || lower.includes('data analytics') || lower.includes('artificial intelligence') || lower.includes('cyber security') || lower.includes('web development') || lower.includes('java') || lower.includes('php')) return 'Information technology (IT)';
  return 'Others';
};

const normalizeAssignmentList = value => {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap(item => String(item || '').split(/[\n,;|]+/))
    .map(item => String(item || '').trim().replace(/^\d+\.\s*/, '').toLowerCase())
    .filter(item => item && !/^(?:[-–—]|n\/a|none)$/i.test(item));
};

function checkBranchMatch(branch, tpoBranchesArray) {
  const branches = normalizeAssignmentList(tpoBranchesArray);
  if (!branch || !branches.length) return false;
  const branchKey = value => String(value || '').toLowerCase().trim().replace(/\bbranches?\b/g, '').replace(/[^a-z0-9]/g, '');
  const isAllBranches = value => ['all', 'global', 'globalscope'].includes(branchKey(value));
  if (branches.some(isAllBranches) || isAllBranches(branch)) return true;
  const requestedBranch = branchKey(branch);
  return Boolean(requestedBranch && branches.some(value => branchKey(value) === requestedBranch));
}

function hasAccess(rowBranch, rowCourse, role, assignedBranchesArray, assignedCourse, department = '') {
  if (!role) role = 'TPO'; 
  const upperRole = role.toUpperCase();
  const upperDepartment = String(department || '').trim().toUpperCase();
  const hasRoleToken = (token) => new RegExp(`(^|[^A-Z0-9])${token}([^A-Z0-9]|$)`).test(upperRole);
  if (upperRole.includes('ADMIN') || upperRole === 'GENERAL MANAGER' || upperRole === 'TECHNICAL HEAD' || upperRole === 'ZONAL PLACEMENT HEAD') return true; 

  const stdRowCourse = getStandardCourse(rowCourse);
  const isRth = hasRoleToken('RTH') || upperRole === 'REGIONAL TECHNICAL HEAD';
  const isTth = hasRoleToken('TTH') || upperRole.includes('TERRITORY TECHNICAL HEAD');
  const isTechnicalLead = /TECH(?:NICAL)?\s+LEAD/.test(upperRole) || hasRoleToken('TL');
  const isTrainerRole = upperRole.includes('TRAINER');
  const isTrainer = isTrainerRole && (!upperDepartment || upperDepartment === 'ACADEMIC');
  const matchBranch = checkBranchMatch(rowBranch, assignedBranchesArray);
  if (isTrainerRole && !isTrainer) return false;
  if (!matchBranch) return false;

  // A Technical Lead owns one branch and can review every course in that branch.
  if (isTechnicalLead && !isRth && !isTth) return true;

  // RTH/TTH and trainers must be assigned both dimensions. An empty course
  // assignment must never widen access; an explicit "All Courses" assignment
  // remains valid within the user's assigned branches.
  if (isRth || isTth || isTrainer) {
    const courses = normalizeAssignmentList(assignedCourse);
    if (!courses.length) return false;
    if (courses.some(course => ['all', 'all courses', 'all programs'].includes(course))) return true;
    return courses.some(course => getStandardCourse(course) === stdRowCourse);
  }

  // All other operational roles are constrained to their assigned branch(es).
  return true;
}

const getFuzzyHeader = (headers, target) => {
  const cleanTarget = target.toLowerCase().replace(/[^a-z0-9]/g, '');
  return headers.find(h => h.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanTarget) || target;
};

const getUserEmailById = (userId) => {
  if (!globalCache || !globalCache.users || !userId) return '';
  const cleanId = String(userId).trim().toLowerCase();
  
  const row = globalCache.users.find(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const uid = (rd[getH('userid')] || '').toLowerCase().trim();
    return uid === cleanId;
  });
  
  if (row) {
    const rd = row.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('email')] || rd[getH('mailid')] || '';
  }
  return '';
};

const getTpoEmail = (tpoName) => {
  if (!globalCache || !globalCache.contacts) return '';
  const searchName = (tpoName || '').toLowerCase().replace(/\s/g, '');
  const row = globalCache.contacts.find(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const name = (rd[getH('tponame')] || rd[getH('name')] || '').toLowerCase().replace(/\s/g, '');
    return name === searchName;
  });
  if (row) {
    const rd = row.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('mailid')] || rd[getH('email')] || '';
  }
  return '';
};

const getBranchManagerEmail = (branch) => {
  if (!globalCache || !globalCache.users) return '';
  const searchBranch = (branch || '').toLowerCase().replace(/branch/g, '').trim();
  
  const row = globalCache.users.find(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    
    const role = (rd[getH('role')] || '').toLowerCase().replace(/\s/g, '');
    const br = (rd[getH('assignedbranches')] || rd[getH('sittingbranch')] || '').toLowerCase();
    const status = (rd[getH('status')] || '').toLowerCase();
    const mailEligible = (rd[getH('maileligible')] || '').toLowerCase();
    
    const isBM = role.includes('branchmanager');
    const isActive = status === 'active' || status === ''; 
    const isEligible = mailEligible === 'yes' || mailEligible === '';
    const matchesBranch = br.includes(searchBranch) || br === 'all';
    
    return isBM && isActive && isEligible && matchesBranch;
  });
  
  if (row) {
    const rd = row.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('email')] || rd[getH('mailid')] || '';
  }
  return '';
};

const getAllTpoEmails = () => {
  if (!globalCache || !globalCache.contacts) return [];
  return globalCache.contacts.map(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('mailid')] || rd[getH('email')] || '';
  }).filter(Boolean);
};

const getAllBranchManagerEmails = () => {
  if (!globalCache || !globalCache.users) return [];
  return globalCache.users.filter(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const role = (rd[getH('role')] || '').toLowerCase().replace(/\s/g, '');
    const status = (rd[getH('status')] || '').toLowerCase();
    const mailEligible = (rd[getH('maileligible')] || '').toLowerCase();
    
    return role.includes('branchmanager') && (status === 'active' || status === '') && (mailEligible === 'yes' || mailEligible === '');
  }).map(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('email')] || rd[getH('mailid')] || '';
  }).filter(Boolean);
};

const getSuperAdminEmails = () => {
  if (!globalCache || !globalCache.users) return [];
  return globalCache.users.filter(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const role = (rd[getH('role')] || '').toLowerCase();
    const access = (rd[getH('accesstype')] || rd[getH('access')] || '').toLowerCase();
    return access.includes('admin') || role.includes('general manager') || role.includes('technical head') || role.includes('zonal');
  }).map(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('email')] || rd[getH('mailid')] || '';
  }).filter(Boolean);
};

const emailService = createEmailService({
  doc,
  drive,
  loadDocInfo,
  refreshCache,
  formatIndiaTimestamp,
  sheetsApi: google.sheets({ version: 'v4', auth: serviceAccountAuth }),
  getSpreadsheetIdForSheetName,
  logPortalAuditEvent: logEmailAuditEvent
});

async function sendIPCSMail(mailOptions, sendDetails) {
  const category = String(sendDetails?.category || 'placement').trim().toLowerCase();
  console.log(`[MAIL DISPATCH] Category: ${category} | Subject: ${mailOptions.subject || '(no subject)'}`);
  return emailService.sendMail(mailOptions, sendDetails || { category });
}
module.exports = { 
  doc, drive, google, serviceAccountAuth, createLiveSheetsClient: auth => googleSheetsFactory({ version: 'v4', auth }), getCache, refreshCache, isCacheRefreshInProgress, waitForCacheReady, loadDocInfo, hasAccess, getFuzzyHeader, syncPlacedStudent,
  createArchiveSpreadsheet,
  getSpreadsheetIdForSheetName, getPreferredSheetForTitle, getActiveSpreadsheetIds, ensureSpreadsheetDateFormats, rebuildPlacedStudentsFromTpoLogs,
  logPortalAuditEvent, flushPortalAuditEvents,
  sendIPCSMail, startEmailWorker: emailService.startWorker, processEmailQueue: emailService.processQueue,
  startMailDashboardRefresh: emailService.startMailDashboardRefresh,
  refreshMailDashboard: emailService.refreshMailDashboard,
  sendScheduledMailReport: emailService.sendScheduledMailReport,
  uploadToDrive,
  getTpoEmail, getBranchManagerEmail, getAllTpoEmails, getAllBranchManagerEmails, getSuperAdminEmails,
  getUserEmailById
};
