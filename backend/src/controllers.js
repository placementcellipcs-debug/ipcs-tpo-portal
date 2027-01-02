const { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } = require('crypto');
const { hashPassword, verifyPassword, isPasswordHash, validatePassword } = require('./passwords');
const { SESSION_TOKEN_TTL_MS, getAccountVersion, createPortalSessionToken, readPortalSessionToken } = require('./sessionTokens');
const { hasRoleToken, isPlacementOfficerRole, isRegionalOrTerritoryTechnicalHead, isPortalAdmin } = require('./rolePolicy');

function parseUserAgent(ua = '') {
  let browser = 'Unknown Browser';
  let os = 'Unknown OS';
  let device = 'Desktop';

  if (/mobile/i.test(ua)) device = 'Mobile';
  else if (/tablet|ipad/i.test(ua)) device = 'Tablet';

  if (/windows/i.test(ua)) os = 'Windows';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/macintosh|mac os x/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  if (/edg/i.test(ua)) browser = 'Edge';
  else if (/chrome|crios/i.test(ua) && !/opr|opera/i.test(ua)) browser = 'Chrome';
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = 'Safari';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/opr|opera/i.test(ua)) browser = 'Opera';

  return { browser, os, device };
}

const { 
  doc, drive, google, serviceAccountAuth, getCache, refreshCache, isCacheRefreshInProgress, waitForCacheReady, loadDocInfo, getSpreadsheetIdForSheetName, getPreferredSheetForTitle, hasAccess, getFuzzyHeader,
  sendIPCSMail, uploadToDrive, syncPlacedStudent, rebuildPlacedStudentsFromTpoLogs,
  logPortalAuditEvent, flushPortalAuditEvents
} = require('./config');

const { autoCreateDesignTask } = require('./designControllers');
const { normalizePlacementText, isTpoActionLog, placementLogRecordKey } = require('./placementRecords');
const { calculateDashboardPlacementCounts } = require('./dashboardStats');
const { isPlacementEligiblePending, placementOutcome } = require('./placementMetrics');
const { createPlacementLocationResolver, normalizeInternationalPlacementFlag } = require('./internationalPlacements');
const { buildPlacementReconciliation } = require('./placementReconciliation');
const { buildTpoTargetAssignmentMail } = require('./tpoTargetAssignmentMail');
const corporateMailboxService = require('./corporateMailboxService');
const { PLACEMENT_AUDIT_SHEET, PLACEMENT_AUDIT_HEADERS, createPlacementAuditEvent } = require('./placementAudit');
const { createTalentinoSessionResolver } = require('./talentinoSessionMatch');
const { formatIndiaTimestamp, formatIndiaDate, formatIndiaTime } = require('./utils/dateTime');
const { TALENTINO_MEETING_LINK_MARKER, extractTalentinoMeetingLink, cleanTalentinoDescription } = require('./talentinoMeetingLink');
const mysqlPlacementTracker = require('./mysqlPlacementTracker');
const mysqlVacancyManagement = require('./mysqlVacancyManagement');
const mysqlTpoAuth = require('./mysqlTpoAuthService');
const mysqlPool = require('./mysqlPool');
const mysqlAdminUsers = require('./mysqlAdminUsersService');
const mysqlBranches = require('./mysqlBranchService');
const mysqlSupportIssues = require('./mysqlSupportIssueService');
const mysqlEvents = require('./mysqlEventsService');
const mysqlStudentDirectory = require('./mysqlStudentDirectoryService');
const mysqlAssessmentAdmin = require('./mysqlAssessmentAdminService');
const mysqlPortalInquiries = require('./mysqlInquiryService');
const { MysqlSheetArchiveService } = require('./mysqlSheetArchiveService');
const { isMysqlFeatureEnabled, usesSheetTables } = require('./mysqlFeatureFlags');

const useMysqlTpoUserManagement = () => isMysqlFeatureEnabled('MYSQL_TPO_USER_MANAGEMENT_ENABLED');
const useMysqlTpoAuth = () => isMysqlFeatureEnabled('MYSQL_TPO_AUTH_ENABLED') || useMysqlTpoUserManagement();
const useMysqlPlacementTracker = () => isMysqlFeatureEnabled('MYSQL_PLACEMENT_TRACKER_ENABLED');
const useMysqlVacancyManagement = () => isMysqlFeatureEnabled('MYSQL_VACANCY_MANAGEMENT_ENABLED');
const useMysqlSupportIssues = () => isMysqlFeatureEnabled('MYSQL_SUPPORT_ISSUES_ENABLED');
const useMysqlTpoEvents = () => isMysqlFeatureEnabled('MYSQL_TPO_EVENTS_ENABLED');
const useMysqlStudentDirectory = () => isMysqlFeatureEnabled('MYSQL_STUDENT_DIRECTORY_ENABLED');
const useMysqlAssessments = () => isMysqlFeatureEnabled('MYSQL_ASSESSMENTS_ENABLED');
const useMysqlPortalInquiries = () => isMysqlFeatureEnabled('MYSQL_PUBLIC_INQUIRIES_ENABLED');

const TPO_DELETE_REQUEST_SHEET = 'TPO_Delete_Requests';
const TPO_DELETE_REQUEST_HEADERS = [
  'Request ID', 'Status', 'Record Type', 'Requested At', 'Requested By Name', 'Requested By Email',
  'Requested By Role', 'Target ID', 'Target Row Number', 'Target Summary', 'Target Snapshot', 'Reason',
  'Reviewed By Name', 'Reviewed By Email', 'Reviewed At', 'Decision Notes', 'Execution Message'
];
const STUDENT_EDIT_REQUEST_SHEET = 'Student_Edit_Requests';
const STUDENT_EDIT_REQUEST_HEADERS = [
  'Request ID', 'Status', 'Requested At', 'Requested By Name', 'Requested By Email', 'Requested By Role',
  'Student Row Number', 'Student Roll Number', 'Student Name', 'Student Branch', 'Change Summary',
  'Original Data JSON', 'Proposed Data JSON', 'Reviewed By Name', 'Reviewed By Email', 'Reviewed At',
  'Decision Notes', 'Execution Message'
];
const TPO_DELETE_APPROVER_EMAIL = 'gifty@ipcsglobal.com';
const tpoDeleteApprovalLocks = new Set();
const studentEditApprovalLocks = new Set();

const FOLDER_OFFER_LETTERS = '1184PpFnRndFM0pwIt1Qob_FHMs8hPjV5';
const FOLDER_CLIENT_LOGOS = '11M8jGi1ISWP2mOpWRZncHhThHLoc7cDi'; 
const FOLDER_MOU_CERTIFICATES = '1Hu1zPs56nFXyJPSl7PVfs-oFW4QrKqiD';

// =========================================================
// 🚨 BULLETPROOF DATA EXTRACTOR (Ignores Google Sheets Bugs)
// =========================================================
const normalizedHeadersByWorksheet = new WeakMap();

const getNormalizedHeaderIndex = (worksheet, target) => {
  if (!worksheet || typeof worksheet !== 'object') return -1;
  const headerValues = worksheet.headerValues;
  if (!Array.isArray(headerValues)) return -1;

  let cached = normalizedHeadersByWorksheet.get(worksheet);
  if (!cached || cached.headerValues !== headerValues || cached.length !== headerValues.length) {
    const normalized = headerValues.map(header => String(header || '').toLowerCase().replace(/[^a-z0-9]/g, ''));
    const exact = new Map();
    normalized.forEach((header, index) => {
      if (header && !exact.has(header)) exact.set(header, index);
    });
    cached = { headerValues, length: headerValues.length, normalized, exact };
    normalizedHeadersByWorksheet.set(worksheet, cached);
  }

  const normalizedTarget = String(target || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const exactIndex = cached.exact.get(normalizedTarget);
  if (exactIndex !== undefined) return exactIndex;
  return cached.normalized.findIndex(header => header.includes(normalizedTarget));
};

const getValByHeader = (row, headerOptions) => {
  if (!row || !row._worksheet || !row._worksheet.headerValues) return '';
  const targets = Array.isArray(headerOptions) ? headerOptions : [headerOptions];
  
  for (let target of targets) {
    const index = getNormalizedHeaderIndex(row._worksheet, target);
    
    if (index !== -1 && index < row._rawData.length && row._rawData[index] !== undefined && row._rawData[index] !== null) {
      return row._rawData[index].toString().trim();
    }
  }
  return '';
};

const createHeaderBackedRow = values => {
  const headers = Object.keys(values || {});
  return { _worksheet: { headerValues: headers }, _rawData: headers.map(header => values[header]) };
};

const getFirstNonEmptyValByHeader = (row, headerOptions) => {
  for (const header of headerOptions) {
    const value = getValByHeader(row, [header]);
    if (String(value ?? '').trim()) return String(value).trim();
  }
  return '';
};

// Resolve a placement owner only from an actual owner column. The usual fuzzy
// header reader can mistake "TPO Action Log" (a yes/no audit field) for the
// TPO name when the preferred owner column is blank or absent.
const getExactValByHeader = (row, headerOptions) => {
  const aliases = (Array.isArray(headerOptions) ? headerOptions : [headerOptions])
    .map(value => normalizePlacementHeader(value));
  const headers = row?._worksheet?.headerValues;
  const rawData = row?._rawData;
  if (Array.isArray(headers) && Array.isArray(rawData)) {
    for (const alias of aliases) {
      const index = headers.findIndex(header => normalizePlacementHeader(header) === alias);
      if (index >= 0 && index < rawData.length && rawData[index] !== undefined && rawData[index] !== null) {
        const value = String(rawData[index]).trim();
        if (value) return value;
      }
    }
  }

  const keys = Object.keys(row || {}).filter(key => !key.startsWith('_'));
  for (const alias of aliases) {
    const key = keys.find(candidate => normalizePlacementHeader(candidate) === alias);
    const value = key ? String(row[key] ?? '').trim() : '';
    if (value) return value;
  }
  return '';
};

const getPlacementTpoOwner = row => getExactValByHeader(row, [
  'placementofficer', 'tponame', 'tpo', 'createdby', 'createdbyname', 'owner', 'postedby', 'addedby'
]);

const accountAuthState = (row, passwordOverride) => ({
  email: getValByHeader(row, ['email', 'mailid', 'mail']).toLowerCase(),
  loginId: getValByHeader(row, ['loginid', 'userid', 'user_id', 'employeeid', 'username']).toLowerCase(),
  password: passwordOverride === undefined ? getValByHeader(row, ['password']) : String(passwordOverride),
  role: getValByHeader(row, ['role', 'portalrole']).toUpperCase(),
  access: getValByHeader(row, ['access', 'accesstype']).toUpperCase(),
  status: getValByHeader(row, ['status']).toUpperCase(),
  sittingBranch: getValByHeader(row, ['sittingbranch', 'branch']).toLowerCase(),
  assignedBranches: getValByHeader(row, ['assignedbranches']).toLowerCase(),
  assignedCourses: getValByHeader(row, ['assignedcourses', 'assignedcourse', 'course']).toLowerCase(),
  department: getValByHeader(row, ['department']).toUpperCase(),
});

const isAccountEnabled = row => !['INACTIVE', 'DISABLED', 'LEFT', 'TERMINATED', 'SUSPENDED', 'REVOKED'].includes(
  getValByHeader(row, ['status']).toUpperCase()
);

const findAccountForLogin = async (cache, identity, password) => {
  for (const row of cache?.contacts || []) {
    const sheetMail = getValByHeader(row, ['mailid', 'email']).toLowerCase();
    const sheetPass = getValByHeader(row, ['password']);
    if (sheetMail !== identity || !identity || !password || !isAccountEnabled(row) || !await verifyPassword(password, sheetPass)) continue;
    const account = {
      email: getValByHeader(row, ['mailid', 'email']) || identity,
      sittingbranch: getValByHeader(row, ['sittingbranch']),
      assignedbranches: getValByHeader(row, ['assignedbranches']),
      assignedcourses: getValByHeader(row, ['assignedcourses', 'assignedcourse', 'course']),
      department: getValByHeader(row, ['department']),
      access: getValByHeader(row, ['access', 'accesstype']),
      profilephoto: getValByHeader(row, ['profilephoto', 'profilephotourl', 'photo']),
      contactnumber: getValByHeader(row, ['contactnumber', 'contact', 'phoneno']),
      empId: getValByHeader(row, ['empid', 'employeeid']),
      target: getValByHeader(row, ['target', 'targetofthemonth']),
    };
    const role = getValByHeader(row, ['role', 'portalrole', 'position', 'designation']) || 'TPO';
    return { accountRow: row, storedPassword: sheetPass, foundUser: account, role,
      course: account.assignedcourses || (isRegionalOrTerritoryTechnicalHead({ role }) ? '' : 'All Courses'),
      department: account.department, userName: getValByHeader(row, ['tponame', 'name']) || 'TPO User' };
  }

  for (const row of cache?.users || []) {
    const sheetUsername = getValByHeader(row, ['username', 'name']).toLowerCase();
    const sheetMail = getValByHeader(row, ['mailid', 'email']).toLowerCase();
    const sheetLoginId = getValByHeader(row, ['loginid']).toLowerCase();
    const sheetPass = getValByHeader(row, ['password']);
    if (![sheetUsername, sheetMail, sheetLoginId].includes(identity) || !identity || !password
      || !isAccountEnabled(row) || !await verifyPassword(password, sheetPass)) continue;
    const account = {
      email: getValByHeader(row, ['mailid', 'email']) || identity,
      sittingbranch: getValByHeader(row, ['sittingbranch']),
      assignedbranches: getValByHeader(row, ['assignedbranches']),
      assignedcourses: getValByHeader(row, ['assignedcourses', 'assignedcourse', 'course']),
      department: getValByHeader(row, ['department']),
      access: getValByHeader(row, ['access', 'accesstype']),
      profilephoto: getValByHeader(row, ['profilephoto', 'profilephotourl', 'photo']),
      contactnumber: getValByHeader(row, ['contactnumber', 'contact', 'phoneno']),
      empId: getValByHeader(row, ['empid', 'employeeid']),
      target: getValByHeader(row, ['target', 'targetofthemonth']),
    };
    const role = getValByHeader(row, ['role']) || 'RTH';
    return { accountRow: row, storedPassword: sheetPass, foundUser: account, role,
      course: account.assignedcourses || (isRegionalOrTerritoryTechnicalHead({ role }) ? '' : 'All'),
      department: account.department, userName: getValByHeader(row, ['username', 'name']) || 'User' };
  }

  return null;
};

const makeArchiveSheetRows = (title, data) => {
  const headers = Array.isArray(data?.headers) ? data.headers : [];
  const worksheet = {
    title,
    headerValues: headers,
    async getRows({ offset = 0, limit } = {}) {
      const live = await MysqlSheetArchiveService.records(title, offset, limit);
      return (live.rows || []).map((cells, index) => makeArchiveSheetRow(this, offset + index + 2, cells));
    },
  };
  return (data?.rows || []).map((cells, index) => makeArchiveSheetRow(worksheet, index + 2, cells));
};

const makeArchiveSheetRow = (worksheet, rowNumber, cells) => {
  const row = {
    _worksheet: worksheet,
    _rawData: cells,
    rowNumber,
    async save() {
      await MysqlSheetArchiveService.writeMatrix(`${worksheet.title}!A${rowNumber}`, [cells]);
      return this;
    },
    toObject() {
      return Object.fromEntries(worksheet.headerValues.map((header, index) => [header, cells[index] ?? '']).filter(([header]) => Boolean(header)));
    },
  };
  worksheet.headerValues.forEach((header, index) => {
    if (!header) return;
    Object.defineProperty(row, header, {
      enumerable: true,
      configurable: true,
      get: () => cells[index] ?? '',
      set: value => { cells[index] = value ?? ''; },
    });
  });
  return row;
};

// Revalidating the full Contact and User tables every three seconds created
// sustained MySQL connection pressure on the shared database. Account edits
// invalidate this cache immediately in-process; external changes are observed
// within one minute.
const STAFF_AUTH_CACHE_TTL_MS = 60_000;
let staffAuthCache = null;
let staffAuthCacheLoadedAt = 0;
let staffAuthCachePromise = null;

const loadStaffAuthCache = async () => {
  const cached = getCache() || {};
  if (!usesSheetTables()) return cached;
  if (staffAuthCache && Date.now() - staffAuthCacheLoadedAt < STAFF_AUTH_CACHE_TTL_MS) {
    return { ...cached, ...staffAuthCache };
  }
  if (!staffAuthCachePromise) {
    staffAuthCachePromise = (async () => {
      const [contactData, userData] = await Promise.all([
        MysqlSheetArchiveService.records('Contact'),
        MysqlSheetArchiveService.records('User'),
      ]);
      const authData = {
        contacts: makeArchiveSheetRows('Contact', contactData),
        users: makeArchiveSheetRows('User', userData),
        authCacheReady: true,
        authSheetsHealthy: { contacts: true, users: true },
      };
      staffAuthCache = authData;
      staffAuthCacheLoadedAt = Date.now();
      return authData;
    })();
  }
  try {
    return { ...cached, ...await staffAuthCachePromise };
  } catch (error) {
    staffAuthCache = null;
    throw error;
  } finally {
    staffAuthCachePromise = null;
  }
};

const getCurrentAccountRow = (email, cache = getCache()) => {
  const identity = String(email || '').trim().toLowerCase();
  if (!identity || !cache?.authCacheReady) return null;
  const rows = [...(cache.contacts || []), ...(cache.users || [])];
  return rows.find(row => {
    const state = accountAuthState(row);
    return (state.email || state.loginId) === identity;
  }) || null;
};

const migrateLegacyPassword = async (cachedRow, legacyPassword, suppliedPassword) => {
  const worksheet = cachedRow?._worksheet;
  const rowNumber = Number(cachedRow?.rowNumber);
  if (!worksheet || !Number.isInteger(rowNumber) || rowNumber < 2 || typeof worksheet.getRows !== 'function') {
    return { password: legacyPassword };
  }

  const headers = worksheet.headerValues || [];
  const passwordHeader = headers.find(header => String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '') === 'password');
  if (!passwordHeader) return { password: legacyPassword };

  let saved = false;
  try {
    const liveRows = await worksheet.getRows({ offset: rowNumber - 2, limit: 1 });
    const liveRow = liveRows[0];
    if (!liveRow) return { changed: true };
    const currentPassword = getValByHeader(liveRow, ['password']);
    if (currentPassword !== legacyPassword) {
      // Another login may have migrated this same legacy password while this
      // request was waiting. Accept that concurrent migration if it matches.
      if (isPasswordHash(currentPassword) && await verifyPassword(suppliedPassword, currentPassword)) {
        cachedRow.assign({ [passwordHeader]: currentPassword });
        return { password: currentPassword, migrated: true };
      }
      return { changed: true };
    }

    const hashedPassword = await hashPassword(suppliedPassword, { allowShortLegacy: true });
    liveRow.assign({ [passwordHeader]: hashedPassword });
    await liveRow.save();
    saved = true;
    cachedRow.assign({ [passwordHeader]: hashedPassword });
    return { password: hashedPassword, migrated: true };
  } catch (error) {
    if (saved) return { cacheStale: true };
    console.warn('[AUTH] Could not migrate a legacy password on login:', error.message);
    return { password: legacyPassword };
  }
};

const normalizeBranch = branch => {
  const value = String(branch || '').trim().toLowerCase();
  if (/^all(?:\s+branches?)?$/.test(value)) return 'all';
  return value.replace(/\bbranch\b/g, '').trim();
};
const branchScopeKeys = value => (Array.isArray(value) ? value : [value])
  .flatMap(item => String(item || '').split(/[\n,;|]+/))
  .map(item => normalizePlacementText(normalizeBranch(item)))
  .filter(Boolean);
const getAssignedBranchKeys = user => {
  const values = [
    ...(Array.isArray(user?.assignedBranchesArray) ? user.assignedBranchesArray : []),
    ...String(user?.assignedBranches || '').split(/[\n,;]+/),
    user?.sittingBranch
  ];
  return [...new Set(branchScopeKeys(values))];
};
const userHasBranch = (user, branch) => {
  const rowBranch = normalizePlacementText(normalizeBranch(branch));
  const assigned = getAssignedBranchKeys(user);
  return Boolean(rowBranch && assigned.some(value => value === 'all' || value === 'allbranches' || rowBranch === value));
};

// 🚨 NEW: SMART DATE PARSER FOR GOOGLE SHEETS
const safeParseDate = (dateStr) => {
  if (!dateStr) return null;
  const input = String(dateStr).trim();
  const slashDate = input.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  let parsedDate;
  if (slashDate) {
    const [, first, second, year] = slashDate;
    const firstNumber = Number(first);
    const secondNumber = Number(second);
    // The portal's sheets use Indian day-first dates. If one part exceeds 12,
    // use it to recognize an unambiguous month-first date from older rows.
    const month = firstNumber > 12 ? secondNumber : secondNumber > 12 ? firstNumber : secondNumber;
    const day = firstNumber > 12 ? firstNumber : secondNumber > 12 ? secondNumber : firstNumber;
    parsedDate = new Date(Number(year), month - 1, day);
  } else {
    parsedDate = new Date(input);
  }
  return isNaN(parsedDate.getTime()) ? null : parsedDate;
};

// 🚨 UPSERT HELPER FOR TPO_STATS
const tpoStatsWriteLocks = new Map();
const syncTpoStats = async (userName, updates, reportMonth) => {
  if (!userName) throw new Error("TPO Name is missing");
  
  const sheet = doc.sheetsByTitle["TPO_Stats"];
  if (!sheet) {
    throw new Error("The sheet named 'TPO_Stats' was not found in the Google Spreadsheet.");
  }

  const normalizedReportMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(reportMonth || ''))
    ? String(reportMonth)
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  const ownerKey = normalizePlacementText(userName);
  const lockKey = `${ownerKey}|${normalizedReportMonth}`;
  const previousWrite = tpoStatsWriteLocks.get(lockKey) || Promise.resolve();
  let releaseWrite;
  const currentWrite = new Promise(resolve => { releaseWrite = resolve; });
  tpoStatsWriteLocks.set(lockKey, currentWrite);
  await previousWrite.catch(() => {});

  try {
    await ensurePlacementHeaders(sheet, ['Report Month', ...Object.keys(updates)]);
    const normalizedUpdates = { 'Report Month': normalizedReportMonth, ...updates };
    const cachedRows = getCache()?.tpoStats;
    const targetRow = Array.isArray(cachedRows)
      ? cachedRows.filter(row => normalizePlacementText(getValByHeader(row, ['user', 'tponame', 'placementofficer'])) === ownerKey
        && getTargetStatsMonth(row) === normalizedReportMonth).sort((left, right) => Number(left.rowNumber || 0) - Number(right.rowNumber || 0)).at(-1)
      : null;

    if (targetRow) {
      // The cache already identifies this month’s row. Write only the changed
      // cells instead of downloading the entire TPO_Stats sheet on every save.
      await updateCachedSheetRow(sheet, targetRow, normalizedUpdates);
      return targetRow;
    }

    const createdRow = await sheet.addRow({
      'TimeStamp': formatIndiaTimestamp(),
      'USER': userName,
      ...normalizedUpdates
    });
    addRowToCache('tpoStats', createdRow);
    return createdRow;
  } finally {
    releaseWrite();
    if (tpoStatsWriteLocks.get(lockKey) === currentWrite) tpoStatsWriteLocks.delete(lockKey);
  }
};

// =========================================================
// 🚨 ENTERPRISE DYNAMIC LOOKUP FUNCTIONS
// =========================================================
const getUserEmailById = (userId) => {
  const cache = getCache();
  if (!cache || !cache.users || !userId) return '';
  const cleanId = String(userId).trim().toLowerCase();
  
  const row = cache.users.find(r => {
    const rd = r.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const uid = (rd[getH('userid')] || rd[getH('empid')] || '').toLowerCase().trim();
    return uid === cleanId;
  });
  
  if (row) {
    const rd = row.toObject();
    const getH = (str) => Object.keys(rd).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === str.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rd[getH('email')] || rd[getH('mailid')] || '';
  }
  return '';
};

const getTpoEmailByName = (tpoName, contactRows = getCache()?.contacts || []) => {
  const searchName = normalizePlacementText(tpoName);
  if (!searchName) return '';

  for (const row of contactRows || []) {
    const name = normalizePlacementText(getValByHeader(row, ['tponame', 'placementofficer', 'fullname', 'name']));
    const email = String(getValByHeader(row, ['mailid', 'email', 'emailaddress', 'workemail']) || '').trim();
    if (name === searchName && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return email;
  }
  return '';
};

const getResumeTpoEmailByName = async (tpoName) => {
  const cachedEmail = getTpoEmailByName(tpoName).trim();
  if (cachedEmail) return cachedEmail;
  if (!usesSheetTables()) return '';

  const normalizeDirectoryValue = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const targetName = normalizeDirectoryValue(tpoName);
  if (!targetName) return '';

  for (const tableName of ['Contact', 'User']) {
    try {
      const directory = await MysqlSheetArchiveService.records(tableName);
      const nameIndex = directory.headers.findIndex(header =>
        ['tponame', 'name', 'placementofficer', 'fullname', 'username'].includes(normalizeDirectoryValue(header))
      );
      const emailIndex = directory.headers.findIndex(header =>
        ['email', 'mailid', 'emailaddress', 'workemail'].includes(normalizeDirectoryValue(header))
      );
      if (nameIndex < 0 || emailIndex < 0) continue;

      const matches = [...new Set(directory.rows
        .filter(row => normalizeDirectoryValue(row[nameIndex]) === targetName)
        .map(row => String(row[emailIndex] || '').trim())
        .filter(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))];
      if (matches.length === 1) return matches[0];
      if (matches.length > 1) {
        console.warn(`[RESUME DELIVERY] More than one ${tableName} email matched placement officer ${String(tpoName).slice(0, 120)}; checking the next directory.`);
      }
    } catch (error) {
      console.warn(`[RESUME DELIVERY] Could not resolve placement officer from MySQL ${tableName}:`, error.message);
    }
  }
  return '';
};

const getAssignedTpoEmail = (branch) => {
  return getAssignedTpoEmails(branch)[0] || '';
};

const getAssignedTpoEmails = (branch, contactRows = getCache()?.contacts || []) => {
  const searchBranch = normalizePlacementText(normalizeBranch(branch));
  if (!searchBranch) return [];

  const matching = (contactRows || []).filter(row => {
    const status = String(getValByHeader(row, ['status', 'accountstatus']) || '').trim().toLowerCase();
    if (/inactive|disabled|terminated|resigned|removed|left/.test(status)) return false;
    const branchKeys = branchScopeKeys([
      getValByHeader(row, ['assignedbranches', 'assignedbranch', 'branchassignment']),
      getValByHeader(row, ['sittingbranch', 'branch'])
    ]);
    return branchKeys.some(key => key === 'all' || key === 'allbranches' || key === searchBranch);
  });
  return [...new Set(matching.map(row => String(getValByHeader(row, ['mailid', 'email', 'emailaddress', 'workemail']) || '').trim().toLowerCase()).filter(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))];
};

const getBranchManagerEmail = (branch) => {
  const cache = getCache();
  if (!cache || !cache.users) return '';
  const searchBranch = normalizeBranch(branch);
  if (!searchBranch) return '';

  for (let row of cache.users) {
    const roleText = [getValByHeader(row, ['role']), getValByHeader(row, ['position', 'designation'])]
      .filter(Boolean).join(' ');
    const rawRole = normalizePlacementText(roleText);
    const branchKeys = branchScopeKeys([
      getValByHeader(row, ['sittingbranch']),
      getValByHeader(row, ['assignedbranches'])
    ]);
    const isBranchManager = rawRole.includes('branchmanager') || /(^|[^a-z0-9])bm([^a-z0-9]|$)/i.test(roleText);
    if (isBranchManager && (branchKeys.includes(normalizePlacementText(searchBranch)) || searchBranch === 'all')) {
      const email = String(getValByHeader(row, ['mailid', 'email']) || '').trim();
      if (email) return email;
    }
  }
  return '';
};

const getInterviewCcOptionsForBranch = async branch => {
  const recipients = new Map();
  const add = (emailValue, name, role) => {
    const email = referralEmailAddress(emailValue);
    if (!email) return;
    const current = recipients.get(email);
    recipients.set(email, current || { email, name: String(name || email).trim(), role: String(role || 'IPCS team').trim() });
  };
  let staff = [];
  try {
    // The archive database exposes the original `User` table through the
    // worksheet adapter. The normalized admin service queries `users`, which
    // does not exist in archive mode and creates a noisy fallback on every
    // interview/placement email.
    if (usesSheetTables()) {
      const directory = await loadStaffAuthCache();
      staff = directory?.users || [];
    } else {
      staff = await mysqlAdminUsers.listUsers({});
    }
  } catch (error) {
    console.warn('[PLACEMENT CC] Staff directory unavailable; using cached user directory:', error.message);
    staff = getCache()?.users || [];
  }
  (staff || []).forEach(row => {
    const role = row.role || getValByHeader(row, ['role', 'accountrole']);
    const status = String(row.status || getValByHeader(row, ['status', 'accountstatus']) || '').toLowerCase();
    if (/inactive|disabled|terminated|resigned|removed|left/.test(status)) return;
    add(row.email || getValByHeader(row, ['email', 'mailid']), row.userName || row.full_name || getValByHeader(row, ['fullname', 'username', 'name']), role);
  });
  // Keep the two requested administrators selectable even when legacy User
  // rows contain a display label or another non-email value in the email cell.
  add('gifty@ipcsglobal.com', 'Gifty', 'Administration');
  add('rakesh@ipcsglobal.com', 'Rakesh', 'Administration');
  return [...recipients.values()].sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
};

const getAllTpoEmails = () => {
  const cache = getCache();
  if (!cache || !cache.contacts) return [];
  return cache.contacts.map(r => getValByHeader(r, ['mailid', 'email'])).filter(Boolean);
};

const getDailyReportTpoRecipients = () => {
  const cache = getCache();
  const seen = new Set();
  return (cache?.contacts || []).map(row => ({
    name: getValByHeader(row, ['tponame', 'name', 'placementofficer']).trim(),
    email: getValByHeader(row, ['mailid', 'email']).trim(),
    status: getValByHeader(row, ['status', 'tpostatus']).trim().toLowerCase()
  })).filter(item => {
    const emailKey = item.email.toLowerCase();
    if (!item.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)
      || /^(inactive|disabled|removed|terminated|left|resigned)$/.test(item.status)
      || emailKey === 'gifty@ipcsglobal.com' || seen.has(emailKey)) return false;
    seen.add(emailKey);
    return true;
  }).map(item => item.email);
};

const getAllBranchManagerEmails = () => {
  const cache = getCache();
  if (!cache || !cache.users) return [];
  return cache.users.filter(r => {
    const role = getValByHeader(r, ['role']).toLowerCase().replace(/\s/g, '');
    return role.includes('branchmanager');
  }).map(r => getValByHeader(r, ['mailid', 'email'])).filter(Boolean);
};

const getAllUsersByRoleEmails = rolePattern => {
  const recipients = new Set();
  (getCache()?.users || []).forEach(row => {
    const role = [getValByHeader(row, ['role', 'accountrole']), getValByHeader(row, ['position', 'designation'])]
      .filter(Boolean).join(' ').toLowerCase().replace(/[_-]+/g, ' ');
    const status = String(getValByHeader(row, ['status', 'accountstatus']) || '').trim().toLowerCase();
    const email = String(getValByHeader(row, ['email', 'mailid', 'workemail']) || '').trim().toLowerCase();
    if (/inactive|disabled|terminated|resigned|removed|left/.test(status) || !rolePattern.test(role)) return;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) recipients.add(email);
  });
  return [...recipients];
};

const getAllTechnicalManagerEmails = () => getAllUsersByRoleEmails(/\btechnical manager\b|\btech manager\b/);
const getAllRegionalTechnicalHeadEmails = () => getAllUsersByRoleEmails(/\brth\b|regional technical head/);
const getAllTerritoryTechnicalHeadEmails = () => getAllUsersByRoleEmails(/\btth\b|territory technical head/);

const logMailToSheet = async (receiverName, receiverMail, mailType, subject, status) => {
  try {
    const sheet = doc.sheetsByTitle["Mail"];
    if (sheet) {
      await sheet.addRow({
        'TimeStamp': formatIndiaTimestamp(),
        'Reciver Name': receiverName || 'Unknown',
        'Reciver Mail': receiverMail || 'Unknown',
        'Mail Type': mailType || 'System Alert',
        'Subject': subject || 'Notification',
        'Status': status || 'Sent'
      });
    }
  } catch (e) {
    console.error("Failed to log mail to sheet:", e);
  }
};

const resumeDeliveryMemory = new Map();
const companyOpeningReportMemory = new Map();
const normalizeResumeMailRecipients = value => {
  const isValidAddress = address => {
    const at = address.indexOf('@');
    if (at < 1 || at !== address.lastIndexOf('@')) return false;
    const local = address.slice(0, at);
    const domain = address.slice(at + 1);
    if (!/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
    const labels = domain.split('.');
    return labels.length > 1 && labels.every(label => /^[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?$/i.test(label));
  };
  return [...new Set(String(value || '').split(/[;,]+/)
    .map(address => address.trim().replace(/[\s.,;]+$/, ''))
    .filter(isValidAddress))].join(',');
};
// MySQL providers can block new connections for close to an hour after a
// per-hour connection quota is reached. Keep retrying the safety reads during
// the delivery day so a short outage does not require an administrator run.
const RESUME_CACHE_RETRY_DELAY_MS = 10 * 60 * 1000;
const MAX_RESUME_CACHE_RETRIES = 96;
const RESUME_CACHE_MAX_AGE_MS = 3 * 60 * 1000;
let resumeMailCacheRetry = { reportDate: '', attempts: 0, timer: null };
const getResumeDeliveryReference = jobId => String(jobId || '').trim().toLowerCase();
const getUnavailableResumeMailSheets = cache => {
  const unavailable = ['vacancies', 'applications', 'mails', 'contacts']
    .filter(field => cache?.cacheSheetHealth?.[field] !== true);
  const cacheUpdatedAt = Date.parse(cache?.cacheUpdatedAt || '');
  if (!Number.isFinite(cacheUpdatedAt) || Date.now() - cacheUpdatedAt > RESUME_CACHE_MAX_AGE_MS) {
    unavailable.push('fresh cache snapshot');
  }
  return unavailable;
};
const clearResumeMailCacheRetry = reportDate => {
  if (resumeMailCacheRetry.reportDate !== reportDate) return;
  if (resumeMailCacheRetry.timer) clearTimeout(resumeMailCacheRetry.timer);
  resumeMailCacheRetry = { reportDate, attempts: 0, timer: null };
};
const scheduleResumeMailCacheRetry = reportDate => {
  if (resumeMailCacheRetry.reportDate !== reportDate) {
    if (resumeMailCacheRetry.timer) clearTimeout(resumeMailCacheRetry.timer);
    resumeMailCacheRetry = { reportDate, attempts: 0, timer: null };
  }
  if (resumeMailCacheRetry.timer) return true;
  if (resumeMailCacheRetry.attempts >= MAX_RESUME_CACHE_RETRIES) return false;

  resumeMailCacheRetry.attempts += 1;
  const attempt = resumeMailCacheRetry.attempts;
  const timer = setTimeout(() => {
    if (resumeMailCacheRetry.timer === timer) resumeMailCacheRetry.timer = null;
    const dateFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    const currentReportDate = dateFormatter.format(new Date(Date.now() - 24 * 60 * 60 * 1000));
    if (currentReportDate !== reportDate) return;

    const unavailableSheets = getUnavailableResumeMailSheets(getCache());
    if (unavailableSheets.length) {
      console.warn(`[RESUME DELIVERY] Mail safety cache still unavailable (${unavailableSheets.join(', ')}); retry ${attempt}/${MAX_RESUME_CACHE_RETRIES} will wait another ${Math.round(RESUME_CACHE_RETRY_DELAY_MS / 1000)} seconds.`);
      if (!scheduleResumeMailCacheRetry(reportDate)) {
        console.error(`[RESUME DELIVERY] Automatic retry limit reached for ${reportDate}; no company mail was sent without Mail history.`);
      }
      return;
    }

    console.log(`[RESUME DELIVERY] Mail history recovered; resuming ${reportDate} company-mail catch-up.`);
    exports.runDailyCron({ resumeOnly: true })
      .then(result => console.log('[RESUME DELIVERY] Cache-recovery retry complete:', JSON.stringify(result?.resumes || {})))
      .catch(error => console.error('[RESUME DELIVERY] Cache-recovery retry failed:', error.message));
  }, RESUME_CACHE_RETRY_DELAY_MS);
  resumeMailCacheRetry.timer = timer;
  if (typeof timer.unref === 'function') timer.unref();
  return true;
};
const isMailDeliveryUncertain = error => Boolean(error?.ambiguousDelivery)
  || /delivery outcome is uncertain/i.test(String(error?.message || error));
const mailErrorStatus = error => isMailDeliveryUncertain(error) ? 'Review' : 'Failed';
const wasResumeDeliveryHandled = (jobId, cache) => {
  const key = getResumeDeliveryReference(jobId);
  if (!key) return false;
  const local = resumeDeliveryMemory.get(key);
  if (local?.status === 'sent' || local?.status === 'review' || local?.status === 'sending') return true;
  if (local?.status === 'queued') {
    if (Date.now() - local.at < 24 * 60 * 60 * 1000) return true;
    resumeDeliveryMemory.delete(key);
  }
  const reference = `[Ref: ${String(jobId).trim()}]`.toLowerCase();
  const logged = (cache?.mails || []).filter(row =>
    String(getValByHeader(row, ['mailtype', 'type']) || '').toLowerCase().includes('resume delivery') &&
    String(getValByHeader(row, ['subject']) || '').toLowerCase().includes(reference)
  ).sort((left, right) => Number(right.rowNumber || 0) - Number(left.rowNumber || 0));
  const latestStatus = String(getValByHeader(logged[0], ['status']) || '').toLowerCase();
  return Boolean(latestStatus && (/uncertain|check its sent folder/.test(latestStatus) || (!latestStatus.startsWith('failed:') && /success|sent|queued/.test(latestStatus))));
};

const wasCompanyOpeningReportHandled = (reportDate, cache) => {
  const local = companyOpeningReportMemory.get(reportDate);
  if (local) return true;
  const reportType = 'company resume delivery daily report';
  const hasLoggedReport = rows => (rows || []).some(row =>
    String(getValByHeader(row, ['mailtype', 'type']) || '').toLowerCase().includes(reportType)
    && String(getValByHeader(row, ['subject']) || '').includes(reportDate)
  );
  if (hasLoggedReport(cache?.mails)) {
    companyOpeningReportMemory.set(reportDate, { status: 'already handled', at: Date.now() });
    return true;
  }
  return false;
};

const claimCompanyOpeningDailyReport = async reportDate => {
  if (companyOpeningReportMemory.has(reportDate)) return { claimed: false, status: 'already handled' };
  // Set this synchronously before the first await so same-process cron and
  // startup catch-up calls cannot both proceed to the provider.
  companyOpeningReportMemory.set(reportDate, { status: 'claiming', at: Date.now() });

  const reportType = 'Company Resume Delivery Daily Report';
  const subject = `[IPCS COMPANY OPENING REPORT] ${reportDate}`;
  const sheet = doc.sheetsByTitle['Mail'];
  if (!sheet) throw new Error('Mail history sheet is unavailable; the daily company report was not sent.');

  const matchesReport = row =>
    String(getValByHeader(row, ['mailtype', 'type']) || '').toLowerCase().includes(reportType.toLowerCase())
    && String(getValByHeader(row, ['subject']) || '').includes(reportDate);
  const rows = await sheet.getRows();
  const existing = rows.filter(matchesReport);
  if (existing.length) {
    companyOpeningReportMemory.set(reportDate, {
      status: String(getValByHeader(existing[existing.length - 1], ['status']) || 'already handled'),
      at: Date.now()
    });
    return { claimed: false, status: 'already handled' };
  }

  const reservation = await sheet.addRow({
    'TimeStamp': formatIndiaTimestamp(),
    'Reciver Name': 'Gifty',
    'Reciver Mail': 'gifty@ipcsglobal.com',
    'Mail Type': reportType,
    'Subject': subject,
    'Status': 'Sending'
  });

  // Verify the persisted reservation and choose the earliest row if two
  // server instances tried to claim the same report at nearly the same time.
  await new Promise(resolve => setTimeout(resolve, 800));
  const verifiedRows = (await sheet.getRows()).filter(matchesReport)
    .sort((left, right) => Number(left.rowNumber || 0) - Number(right.rowNumber || 0));
  if (!verifiedRows.length || Number(verifiedRows[0].rowNumber) !== Number(reservation.rowNumber)) {
    companyOpeningReportMemory.set(reportDate, { status: 'already handled', at: Date.now() });
    return { claimed: false, status: 'already handled' };
  }

  companyOpeningReportMemory.set(reportDate, { status: 'sending', at: Date.now() });
  return { claimed: true, row: reservation };
};

const sendCompanyOpeningDailyReport = async ({ reportDate, openingRows, cache }) => {
  if (wasCompanyOpeningReportHandled(reportDate, cache)) {
    const local = companyOpeningReportMemory.get(reportDate);
    return { status: local?.status || 'already handled', skipped: true };
  }

  let reservation;
  try {
    const claim = await claimCompanyOpeningDailyReport(reportDate);
    if (!claim.claimed) return { status: claim.status, skipped: true };
    reservation = claim.row;
  } catch (error) {
    companyOpeningReportMemory.set(reportDate, { status: 'review', at: Date.now() });
    console.error(`[COMPANY OPENING REPORT] ${reportDate} could not reserve its one-time send:`, error.message);
    return { status: 'review', error: String(error.message || error).slice(0, 500) };
  }

  const giftyEmail = 'gifty@ipcsglobal.com';
  const tpoEmails = getDailyReportTpoRecipients();
  const ccEmails = [...new Map([...tpoEmails, 'rakesh@ipcsglobal.com']
    .map(email => String(email || '').trim())
    .filter(Boolean)
    .map(email => [email.toLowerCase(), email])).values()];
  const deduplicatedCcEmails = ccEmails.filter(email => email.toLowerCase() !== giftyEmail);
  const reportRecipients = [giftyEmail, ...deduplicatedCcEmails];
  const subject = `[IPCS COMPANY OPENING REPORT] ${reportDate}`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const cellStyle = 'border-bottom:1px solid #e5eaf1;padding:11px 12px;text-align:left;vertical-align:top;font-size:13px;color:#344256';
  const headerStyle = 'padding:10px 12px;text-align:left;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:#dbeafe;background:#1e3551';
  const countByStatus = status => openingRows.filter(row => row.deliveryStatus === status).length;
  const sentCount = countByStatus('Sent');
  const queuedCount = countByStatus('Queued');
  const failedCount = openingRows.filter(row => ['Failed', 'Review'].includes(row.deliveryStatus)).length;
  const rowsHtml = openingRows.length ? openingRows.map(row => `
    <tr>
      <td style="${cellStyle}">${escape(row.company || 'Unknown company')}</td>
      <td style="${cellStyle}">${escape(row.position || 'Unknown position')}</td>
      <td style="${cellStyle}">${escape(row.lastDate || '—')}</td>
      <td style="${cellStyle};text-align:center;font-weight:700">${Number(row.applicantCount) || 0}</td>
      <td style="${cellStyle}">${escape(row.tpoName || 'Not assigned')}</td>
      <td style="${cellStyle};font-weight:700;color:${row.deliveryStatus === 'Sent' ? '#087c70' : ['Failed', 'Review'].includes(row.deliveryStatus) ? '#b45309' : '#4965b5'}">${escape(row.deliveryStatus || 'Not sent')}</td>
    </tr>`).join('') : `<tr><td colspan="6" style="${cellStyle};text-align:center">No openings had a deadline yesterday.</td></tr>`;
  const summaryCard = (label, value, color) => `<td width="25%" style="padding:7px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8fc;border:1px solid #e1e8f0;border-radius:12px"><tr><td style="padding:14px"><div style="font-size:24px;font-weight:800;color:${color}">${value}</div><div style="margin-top:4px;font-size:11px;color:#64748b">${label}</div></td></tr></table></td>`;
  const html = `<div style="margin:0;padding:28px 10px;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#172033;line-height:1.5"><table role="presentation" align="center" cellpadding="0" cellspacing="0" style="width:100%;max-width:1000px;margin:0 auto;background:#fff;border:1px solid #dce4ee;border-radius:18px;overflow:hidden"><tr><td style="padding:28px 30px 25px;background:#101d30;border-bottom:4px solid #20b9a7"><div style="font-size:11px;letter-spacing:2px;color:#7de2d4;font-weight:700">IPCS GLOBAL · PLACEMENT OPERATIONS</div><h1 style="margin:8px 0 3px;font-size:25px;line-height:1.25;color:#fff">Company opening report</h1><div style="font-size:14px;color:#ced8e5">Resume delivery activity · Deadline ${escape(reportDate)}</div></td></tr><tr><td style="padding:18px 22px 6px"><p style="margin:0 8px 8px;font-size:13px;color:#536278">Openings with an application deadline on ${escape(reportDate)} and the delivery status of their applicant resumes.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${summaryCard('Openings reviewed', openingRows.length, '#15263d')}${summaryCard('Resume emails sent', sentCount, '#087c70')}${summaryCard('Queued for delivery', queuedCount, '#4965b5')}${summaryCard('Failed or under review', failedCount, '#b45309')}</tr></table></td></tr><tr><td style="padding:24px 28px 0"><h2 style="margin:0 0 5px;font-size:16px;color:#15263d">Opening details</h2><p style="margin:0 0 13px;font-size:12px;color:#64748b">Applicants, opening owner, and company email outcome for each eligible opening.</p><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;border:1px solid #dce4ee;border-radius:10px;overflow:hidden"><thead><tr>${['Company', 'Position', 'Apply by', 'Applicants', 'Opening owner', 'Resume email'].map(label => `<th style="${headerStyle}">${label}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table></td></tr><tr><td style="padding:22px 28px 27px"><div style="padding:14px 16px;border-radius:12px;background:#f5f8fc;color:#64748b;font-size:11px;line-height:1.6">This automated report summarizes the previous India Standard Time day. Queued deliveries are still being processed; failed and uncertain outcomes should be reviewed in the portal mail log.</div><p style="margin:16px 0 0;color:#64748b;font-size:12px">IPCS Global · Placement Team</p></td></tr></table></div>`;

  try {
    const delivery = await sendIPCSMail({
      from: `"IPCS Global Placement Team" <${process.env.EMAIL_USER}>`,
      to: giftyEmail,
      cc: deduplicatedCcEmails.join(','),
      subject,
      text: `Company resume delivery report for openings whose deadline was ${reportDate}. ${openingRows.length} opening(s), ${sentCount} sent, ${queuedCount} queued, ${failedCount} failed or under review.`,
      html
    }, {
      category: 'placement',
      logDetails: {
        name: 'Gifty',
        email: reportRecipients.join(','),
        type: 'Company Resume Delivery Daily Report'
      }
    });
    const status = delivery?.queued ? 'queued' : 'sent';
    reservation.set('Status', delivery?.queued ? `Queued: ${delivery.queueId || 'pending delivery'}` : 'Success');
    try {
      await reservation.save();
    } catch (logError) {
      console.error(`[COMPANY OPENING REPORT] ${reportDate} was accepted by the mail service but its Mail status update failed; the reservation remains in place:`, logError.message);
    }
    companyOpeningReportMemory.set(reportDate, { status, at: Date.now() });
    console.log(`[COMPANY OPENING REPORT] ${reportDate} report ${status}; ${tpoEmails.length} TPO(s) copied.`);
    return { status, queued: Boolean(delivery?.queued) };
  } catch (error) {
    const status = isMailDeliveryUncertain(error) ? 'review' : 'failed';
    reservation.set('Status', `${status === 'review' ? 'Review' : 'Failed'}: ${String(error.message || error).slice(0, 500)}`);
    try {
      await reservation.save();
    } catch (logError) {
      console.error(`[COMPANY OPENING REPORT] ${reportDate} failure status could not be saved; its reservation remains in place:`, logError.message);
    }
    companyOpeningReportMemory.set(reportDate, { status, at: Date.now() });
    console.error(`[COMPANY OPENING REPORT] ${reportDate} report ${status}:`, error.message);
    return { status, error: String(error.message || error).slice(0, 500) };
  }
};

const mergeMailCc = (mailOptions, ...additionalRecipients) => {
  const normalizeEmails = values => values.flatMap(value => Array.isArray(value) ? value : String(value || '').split(/[;,]+/))
    .map(value => String(value || '').trim().toLowerCase())
    .filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
  const to = new Set(normalizeEmails([mailOptions?.to]));
  const cc = [...new Set(normalizeEmails([mailOptions?.cc, ...additionalRecipients]))].filter(email => !to.has(email));
  return { ...mailOptions, cc: cc.join(',') || undefined };
};

const sendMailAndLog = async (mailOptions, logDetails, sendDetails = {}) => {
  const actorEmail = sendDetails?.portalUser?.email || logDetails?.portalUser?.email || '';
  if (actorEmail) mailOptions = mergeMailCc(mailOptions, actorEmail);
  const mysqlEmailPersistence = isMysqlFeatureEnabled('MYSQL_EMAIL_ENABLED');
  try {
    const result = await sendIPCSMail(mailOptions, {
      category: logDetails?.category || 'placement',
      queueContext: logDetails?.queueContext,
      logDetails,
      ...sendDetails
    });
    if (!mysqlEmailPersistence) {
      await logMailToSheet(logDetails?.name, logDetails?.email, logDetails?.type, mailOptions.subject, result?.queued ? `Queued: ${result.queueId}` : 'Success');
    }
    return result || { queued: false };
  } catch (err) {
    if (!mysqlEmailPersistence) {
      await logMailToSheet(logDetails?.name, logDetails?.email, logDetails?.type, mailOptions.subject, `${mailErrorStatus(err)}: ${err.message}`);
    }
    console.error("Mail Dispatch Error:", err);
    throw err;
  }
};

const REFERRAL_MAIL_LOG_HEADERS = ['Period', 'Branch', 'Idempotency Key', 'Status', 'Registered Students', 'Referrals Listed', 'Recipient', 'Delivery Reference', 'Updated At', 'Error'];
let referralLedgerRowsCache = null;
let referralLedgerRowsCachedAt = 0;
let referralLedgerRowsPromise = null;
const REFERRAL_LEDGER_CACHE_MS = 15000;
const referralRecipientCache = new Map();
let referralMysqlStaffCache = { users: [], cachedAt: 0, pending: null };
const referralEmailAddress = value => {
  const email = String(value || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
};
const mysqlReferralBranchManagerEmail = async wantedBranch => {
  if (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() !== 'true') return '';
  if (Date.now() - referralMysqlStaffCache.cachedAt >= 30000 && !referralMysqlStaffCache.pending) {
    referralMysqlStaffCache.pending = mysqlAdminUsers.listUsers({})
      .then(users => {
        referralMysqlStaffCache = { users, cachedAt: Date.now(), pending: null };
        return users;
      })
      .catch(error => {
        referralMysqlStaffCache = { users: [], cachedAt: 0, pending: null };
        throw error;
      });
  }
  const users = referralMysqlStaffCache.pending
    ? await referralMysqlStaffCache.pending
    : referralMysqlStaffCache.users;
  const activeManagers = users.filter(user => {
    const role = `${user.role || ''} ${user.position || ''}`.toLowerCase();
    const status = String(user.status || '').trim().toLowerCase();
    return (status === 'active' || !status) && (/branch\s*manager|\bbm\b/.test(role));
  });
  const matchesBranch = user => {
    const scopes = mysqlAdminUsers.parseList(user.assignedBranches);
    if (user.sittingBranch) scopes.push(user.sittingBranch);
    return scopes.some(scope => normalizePlacementText(normalizeBranch(scope)) === wantedBranch);
  };
  const exactMatch = activeManagers.find(user => matchesBranch(user) && referralEmailAddress(user.email));
  if (exactMatch) return referralEmailAddress(exactMatch.email);

  // Some legacy manager profiles are assigned to every branch instead of
  // listing their territory. Use that only when no branch-specific manager
  // was found.
  const allBranchManager = activeManagers.find(user => {
    const scopes = mysqlAdminUsers.parseList(user.assignedBranches);
    return scopes.some(scope => ['all', 'all branches'].includes(String(scope).trim().toLowerCase()))
      && referralEmailAddress(user.email);
  });
  return referralEmailAddress(allBranchManager?.email);
};
const getReferralBranchRecipient = async branch => {
  const wanted = normalizePlacementText(normalizeBranch(branch));
  const cached = referralRecipientCache.get(wanted);
  if (cached && Date.now() - cached.cachedAt < 60000) return cached.email;
  // The legacy User table remains the source of branch-manager email even
  // when the rest of the portal is still using its archive compatibility mode.
  const legacyRecipient = await mysqlEvents.branchManagerEmail({ branch }).then(referralEmailAddress).catch(error => {
    console.warn(`[REFERRAL MAIL] Could not resolve the User-table branch manager for ${branch}:`, error.message);
    return '';
  });
  const recipient = legacyRecipient || (!usesSheetTables() ? await mysqlReferralBranchManagerEmail(wanted).catch(error => {
    console.warn(`[REFERRAL MAIL] Could not resolve the normalized MySQL branch manager for ${branch}:`, error.message);
    return '';
  }) : '');
  if (recipient) referralRecipientCache.set(wanted, { email: recipient, cachedAt: Date.now() });
  return recipient;
};
const resolvePlacementBranchManagerCc = async (branch, portalUser) => {
  const cleanBranch = String(branch || '').trim();
  if (!cleanBranch) return '';
  if (portalUser) {
    if (!isPlacementTrackerAdmin(portalUser) && !isPlacementOfficer(portalUser)) {
      throw Object.assign(new Error('Only placement staff can select a branch manager for CC.'), { status: 403 });
    }
    const branchRows = useMysqlTpoUserManagement()
      ? await mysqlBranches.listBranches()
      : (getCache()?.branches || []).map(row => ({ branch: getValByHeader(row, ['branch', 'branchname', 'branchlocation']) }));
    const knownBranch = branchRows.some(row => normalizePlacementText(normalizeBranch(row.branch)) === normalizePlacementText(normalizeBranch(cleanBranch)));
    if (!knownBranch) throw Object.assign(new Error('Choose a branch from the configured branch list.'), { status: 400 });
  }
  return await getReferralBranchRecipient(cleanBranch) || getBranchManagerEmail(cleanBranch);
};
const referralPeriodKey = date => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}`;
};
const referralDateKey = date => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};
const currentIndiaReferralPeriod = now => referralPeriodKey(now);
const ensureReferralMailLog = async () => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle.Referral_Mailing_Log;
  if (!sheet) sheet = await doc.addSheet({ title: 'Referral_Mailing_Log', headerValues: REFERRAL_MAIL_LOG_HEADERS });
  if (!Array.isArray(sheet._headerValues) || !sheet._headerValues.length) await sheet.loadHeaderRow();
  const headers = [...(sheet.headerValues || [])];
  const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const missing = REFERRAL_MAIL_LOG_HEADERS.filter(header => !headers.some(existing => normalize(existing) === normalize(header)));
  if (missing.length) {
    const requiredColumns = headers.length + missing.length;
    if ((Number(sheet.columnCount) || 0) < requiredColumns) await sheet.resize({ columnCount: requiredColumns });
    await sheet.setHeaderRow([...headers, ...missing]);
    await sheet.loadHeaderRow();
  }
  return sheet;
};
const loadReferralLedgerRowsForPreview = async () => {
  if (Array.isArray(referralLedgerRowsCache) && Date.now() - referralLedgerRowsCachedAt < REFERRAL_LEDGER_CACHE_MS) {
    return referralLedgerRowsCache;
  }
  if (referralLedgerRowsPromise) return referralLedgerRowsPromise;
  referralLedgerRowsPromise = (async () => {
    await loadDocInfo();
    const ledger = doc.sheetsByTitle.Referral_Mailing_Log;
    if (!ledger) return [];
    if (!Array.isArray(ledger._headerValues) || !ledger._headerValues.length) await ledger.loadHeaderRow();
    return ledger.getRows();
  })().then(rows => {
    referralLedgerRowsCache = rows;
    referralLedgerRowsCachedAt = Date.now();
    return rows;
  }).finally(() => { referralLedgerRowsPromise = null; });
  return referralLedgerRowsPromise;
};
const updateReferralMailLog = async (row, updates) => {
  if (typeof row?.set === 'function') {
    Object.entries(updates).forEach(([key, value]) => row.set(key, value ?? ''));
  } else if (typeof row?.assign === 'function') {
    // MySQL-backed virtual rows expose assign(), not the Google Sheets set().
    row.assign(updates);
  } else {
    throw new Error('The referral mail ledger row cannot be updated by the active storage adapter.');
  }
  await row.save();
};
const referralMailHtml = (branch, monthLabel, students, referralCount) => {
  const rows = students.map((student, index) => {
    const referrals = [
      { name: student.friend1Name, phone: student.friend1Phone },
      { name: student.friend2Name, phone: student.friend2Phone }
    ];
    const referralCells = referrals.map((referral, referralIndex) => `<div style="margin:0 0 7px;padding:9px 11px;background:#f4f7fb;border:1px solid #e5ebf2;border-radius:8px"><span style="display:block;color:#7a8797;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Referral ${referralIndex + 1}</span><strong style="color:#14263b;font-size:12px">${escapeEventHtml(referral.name || 'Not provided')}</strong><span style="display:block;color:#53657a;font-size:11px;margin-top:2px">${escapeEventHtml(referral.phone || 'No contact provided')}</span></div>`).join('');
    return `<tr><td style="padding:13px 12px;border-bottom:1px solid #e8edf3;color:#6b7b8d;font-size:11px;vertical-align:top">${index + 1}</td><td style="padding:13px 12px;border-bottom:1px solid #e8edf3;vertical-align:top"><strong style="display:block;color:#14263b;font-size:13px">${escapeEventHtml(student.name || 'Student')}</strong><span style="display:block;color:#53657a;font-size:11px;margin-top:4px">${escapeEventHtml(student.course || 'Course not recorded')}</span><span style="display:block;color:#53657a;font-size:11px;margin-top:3px">${escapeEventHtml(student.phone || 'Contact not recorded')}</span></td><td style="padding:13px 12px;border-bottom:1px solid #e8edf3;vertical-align:top">${referralCells}</td></tr>`;
  }).join('');
  return `<div style="margin:0;padding:28px 12px;background:#edf2f7;font-family:Arial,Helvetica,sans-serif;color:#26384b"><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:820px;margin:0 auto;background:#fff;border:1px solid #dce5ed;border-radius:16px;overflow:hidden"><tr><td style="padding:27px 30px;background:#102b3e;border-bottom:4px solid #1ab6a5"><div style="font-size:11px;letter-spacing:.18em;font-weight:700;color:#79ded0">IPCS GLOBAL · TALENZO</div><h1 style="margin:10px 0 5px;color:#fff;font-size:24px;line-height:1.2">Monthly student referrals</h1><div style="color:#c8d8e5;font-size:14px">${escapeEventHtml(branch)} · ${escapeEventHtml(monthLabel)}</div></td></tr><tr><td style="padding:27px 30px"><p style="margin:0 0 9px;font-size:15px;color:#14263b;font-weight:700">Dear Branch Team,</p><p style="margin:0 0 20px;color:#526477;font-size:13px;line-height:1.7">Here is the monthly account-registration referral list for <strong>${escapeEventHtml(branch)}</strong>. Please follow up with the students and their referrals through the appropriate branch team.</p><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin-bottom:21px"><tr><td style="width:50%;padding:15px 17px;background:#eef8f6;border:1px solid #d8eee9;border-radius:10px"><span style="display:block;color:#55756f;font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase">Students registered</span><strong style="display:block;margin-top:5px;color:#087c70;font-size:25px">${students.length}</strong></td><td style="width:12px"></td><td style="width:50%;padding:15px 17px;background:#f1f3fc;border:1px solid #e0e5f5;border-radius:10px"><span style="display:block;color:#68749c;font-size:10px;font-weight:700;letter-spacing:.1em;text-transform:uppercase">Referrals provided</span><strong style="display:block;margin-top:5px;color:#495cb0;font-size:25px">${referralCount}</strong></td></tr></table><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border:1px solid #e4eaf0;border-radius:10px;overflow:hidden"><thead><tr style="background:#f4f7fa"><th align="left" style="padding:11px 12px;color:#4a5c70;font-size:10px;letter-spacing:.08em;text-transform:uppercase">No.</th><th align="left" style="padding:11px 12px;color:#4a5c70;font-size:10px;letter-spacing:.08em;text-transform:uppercase">Registered student</th><th align="left" style="padding:11px 12px;color:#4a5c70;font-size:10px;letter-spacing:.08em;text-transform:uppercase">Referrals</th></tr></thead><tbody>${rows}</tbody></table><p style="margin:22px 0 0;color:#526477;font-size:13px;line-height:1.6">Together, We Can Achieve More Heights.</p><p style="margin:14px 0 0;color:#526477;font-size:13px">Regards,<br><strong style="color:#14263b">IPCS Global · Placement Team · Talenzo</strong></p></td></tr><tr><td style="padding:13px 30px;background:#f7f9fb;color:#8290a0;font-size:10px">Automated monthly report · ${escapeEventHtml(monthLabel)} · Please reply to the sender for corrections.</td></tr></table></div>`;
};
const referralPeriod = (requestedPeriod, now) => {
  const supplied = String(requestedPeriod || '').trim();
  if (supplied && !/^\d{4}-(0[1-9]|1[0-2])$/.test(supplied)) {
    throw Object.assign(new Error('Choose a valid report month in YYYY-MM format.'), { status: 400 });
  }
  const period = supplied || currentIndiaReferralPeriod(now);
  if (period > currentIndiaReferralPeriod(now)) {
    throw Object.assign(new Error('Referral reports cannot be prepared for a future month.'), { status: 400 });
  }
  const [year, month] = period.split('-').map(Number);
  const monthDate = new Date(Date.UTC(year, month - 1, 1, 12));
  const startDate = new Date(Date.UTC(year, month - 2, 26, 12));
  const endDate = new Date(Date.UTC(year, month - 1, 25, 12));
  const monthLabel = monthDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric' });
  const rangeLabel = `${startDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })} – ${endDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' })}`;
  return {
    key: period,
    label: `${monthLabel} · ${startDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}–${endDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}`,
    rangeLabel,
    startDateKey: referralDateKey(startDate),
    endDateKey: referralDateKey(endDate),
  };
};
const referralMailText = (branch, monthLabel, students, referralCount) => [
  `Monthly student referrals — ${branch} — ${monthLabel}`, '',
  `Students registered: ${students.length}`, `Referrals provided: ${referralCount}`, '',
  ...students.flatMap((student, index) => [
    `${index + 1}. ${student.name || 'Student'} · ${student.course || 'Course not recorded'} · ${student.phone || 'Contact not recorded'}`,
    `   Referral 1: ${student.friend1Name || 'Not provided'} · ${student.friend1Phone || 'No contact provided'}`,
    `   Referral 2: ${student.friend2Name || 'Not provided'} · ${student.friend2Phone || 'No contact provided'}`,
    ''
  ])
].join('\n');
const collectMonthlyReferralReports = async ({ now = new Date(), period: requestedPeriod } = {}) => {
  const [studentTable, branchTable] = await Promise.all([
    MysqlSheetArchiveService.records('Data'),
    MysqlSheetArchiveService.records('Branches'),
  ]);
  if (!studentTable.headers?.length) {
    throw Object.assign(new Error('The MySQL Data table is unavailable or has no columns. No referral email was sent.'), { status: 503 });
  }
  if (!branchTable.headers?.length) {
    throw Object.assign(new Error('The MySQL Branches table is unavailable or has no columns. No referral email was sent.'), { status: 503 });
  }
  const studentWorksheet = { headerValues: studentTable.headers };
  const branchWorksheet = { headerValues: branchTable.headers };
  const studentRows = studentTable.rows.map((cells, index) => ({
    rowNumber: index + 2,
    _worksheet: studentWorksheet,
    _rawData: cells,
  }));
  const branchRows = branchTable.rows.map((cells, index) => ({
    rowNumber: index + 2,
    _worksheet: branchWorksheet,
    _rawData: cells,
  }));
  const configuredBranchMap = new Map(branchRows.map(row => {
    const name = String(getValByHeader(row, ['branch', 'branchname', 'branchlocation', 'name']) || '').trim();
    return [normalizePlacementText(normalizeBranch(name)), name];
  }).filter(([key, name]) => key && name));
  const configuredBranches = [...configuredBranchMap.entries()].map(([key, name]) => ({ key, name }));
  if (!configuredBranches.length) {
    throw Object.assign(new Error('The MySQL Branches table has no usable branch names. No referral email was sent.'), { status: 503 });
  }

  const { key: period, label: monthLabel, rangeLabel, startDateKey, endDateKey } = referralPeriod(requestedPeriod, now);
  const studentsByBranch = new Map();
  for (const row of studentRows) {
    const registeredAt = getValByHeader(row, ['timestamp', 'accountcreatedat', 'createdat', 'registrationdate']) || row.accountCreatedAt;
    const registeredDate = safeParseDate(registeredAt);
    if (!registeredDate) continue;
    const registeredDateKey = referralDateKey(registeredDate);
    if (registeredDateKey < startDateKey || registeredDateKey > endDateKey) continue;
    const branch = String(getValByHeader(row, ['branch', 'sittingbranch']) || '').trim();
    const branchKey = normalizePlacementText(normalizeBranch(branch));
    if (!branch || !branchKey || !configuredBranches.some(item => item.key === branchKey)) continue;
    if (!studentsByBranch.has(branchKey)) studentsByBranch.set(branchKey, []);
    studentsByBranch.get(branchKey).push({
      name: getValByHeader(row, ['name', 'studentname']),
      course: getValByHeader(row, ['course', 'program']),
      phone: getFirstNonEmptyValByHeader(row, ['phoneno', 'phone', 'studentphone', 'mobilenumber', 'mobile']),
      friend1Name: getFirstNonEmptyValByHeader(row, ['namefriend1', 'friend1name', 'name1', 'referral1name']),
      // The student registration sheet stores these as the generic columns
      // "Contact Number" and "Contact Number 2". Keep the explicit referral
      // aliases too for workbooks that already have named referral columns.
      friend1Phone: getFirstNonEmptyValByHeader(row, ['contactnumberfriend1', 'friend1contact', 'contactnumber1', 'friend1phone', 'contact1', 'referral1contact', 'contactnumber']),
      friend2Name: getFirstNonEmptyValByHeader(row, ['namefriend2', 'friend2name', 'name2', 'referral2name']),
      friend2Phone: getFirstNonEmptyValByHeader(row, ['contactnumberfriend2', 'friend2contact', 'friend2phone', 'contact2', 'referral2contact', 'contactnumber2'])
    });
  }

  const mysqlEmailPersistence = isMysqlFeatureEnabled('MYSQL_EMAIL_ENABLED');
  let ledgerRows = [];
  let mailLedgerError = '';
  if (mysqlEmailPersistence) {
    const mysqlPool = require('./mysqlPool');
    try {
      await require('./mysqlEmailStore').ensureEmailOutboxSchema();
      const [rows] = await mysqlPool.query(
        `SELECT id, idempotency_key, status, attempts, last_error, available_at, updated_at, sent_at
           FROM email_outbox
          WHERE idempotency_key LIKE ?`,
        [`referral-monthly:${period}:%`],
      );
      ledgerRows = rows.map(row => ({
        _idempotencyKey: row.idempotency_key,
        Status: row.status,
        QueueId: row.id,
        Attempts: Number(row.attempts || 0),
        LastError: row.last_error || '',
        AvailableAt: row.available_at || null,
        UpdatedAt: row.updated_at || null,
        SentAt: row.sent_at || null,
      }));
    } catch (error) {
      mailLedgerError = String(error.message || error).slice(0, 300);
    }
  } else {
    ledgerRows = await loadReferralLedgerRowsForPreview();
  }

  const reports = [];
  for (const { key: branchKey, name: branch } of configuredBranches) {
    const students = studentsByBranch.get(branchKey) || [];
    const recipient = await getReferralBranchRecipient(branch);
    const keyHash = createHash('sha256').update(branchKey).digest('hex').slice(0, 18);
    const idempotencyKey = `referral-monthly:${period}:${keyHash}`;
    const logRow = ledgerRows.find(row => (row._idempotencyKey || getValByHeader(row, ['idempotencykey'])) === idempotencyKey);
    const status = String(logRow?.Status || getValByHeader(logRow, ['status']) || '').toUpperCase();
    const referralCount = students.reduce((total, student) => total + Number(Boolean(student.friend1Name || student.friend1Phone)) + Number(Boolean(student.friend2Name || student.friend2Phone)), 0);
    const cc = [...new Set([
      'gifty@ipcsglobal.com',
      'rakesh@ipcsglobal.com',
      'jamal@ipcsglobal.com',
      'arun@ipcsglobal.com',
      'ubaid@ipcsglobal.com',
    ].map(email => email.toLowerCase()))].filter(email => email !== recipient);
    const subject = `IPCS Global · Monthly referrals · ${branch} · ${monthLabel}`;
    const emailHtml = referralMailHtml(branch, monthLabel, students, referralCount);
    const reviewHash = createHash('sha256').update(JSON.stringify({ recipient, cc, subject, emailHtml })).digest('hex');
    reports.push({
      branch, recipient, cc, subject, period, monthLabel,
      registeredStudents: students.length, referralCount, students,
      emailHtml,
      emailText: referralMailText(branch, monthLabel, students, referralCount),
      status: !students.length ? 'NO_REFERRALS' : status || (mailLedgerError ? 'EMAIL_STORE_UNAVAILABLE' : recipient ? 'READY' : 'NO_RECIPIENT'), idempotencyKey,
      deliveryDetails: logRow ? {
        queueId: String(logRow.QueueId || ''),
        attempts: Number(logRow.Attempts || 0),
        lastError: String(logRow.LastError || '').slice(0, 500),
        availableAt: logRow.AvailableAt || null,
        updatedAt: logRow.UpdatedAt || null,
        sentAt: logRow.SentAt || null,
      } : null,
      reviewHash,
      sendBlocked: !students.length || Boolean(mailLedgerError) || ['SENDING', 'SENT', 'QUEUED', 'REVIEW', 'PENDING'].includes(status),
      mailLedgerError,
    });
  }
  return { period, monthLabel, rangeLabel, source: 'MySQL', reports };
};

exports.getMonthlyReferralPreview = async (req, res) => {
  try {
    const preview = await collectMonthlyReferralReports({ period: req.query?.month });
    return res.json({ success: true, ...preview });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, message: error.message || 'Could not prepare the referral email preview.' });
  }
};

// Read-only referral directory for admins and branch/territory managers.
// The source fields and aliases intentionally match the monthly referral mail
// builder so the dashboard and the emails stay in sync.
exports.getStudentReferrals = async (req, res) => {
  try {
    const user = req.portalUser || {};
    const role = String(user.role || '').trim().toUpperCase();
    const isAdmin = isPortalAdmin(user);
    const isManager = isBranchManagerUser(user)
      || role.includes('TERRITORY MANAGER')
      || hasRoleToken(role, 'TM');
    if (!isAdmin && !isManager) {
      return res.status(403).json({ success: false, message: 'Referrals are available to administrators, Branch Managers, and Territory Managers.' });
    }

    const requestedMonth = String(req.query?.month || '').trim();
    if (requestedMonth && !/^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth)) {
      return res.status(400).json({ success: false, message: 'Choose a valid month in YYYY-MM format.' });
    }
    const currentMonth = referralPeriodKey(new Date());
    if (requestedMonth && requestedMonth > currentMonth) {
      return res.status(400).json({ success: false, message: 'Future months do not have referral records yet.' });
    }

    const cache = getCache();
    if (!useMysqlStudentDirectory() && (!cache?.cacheUpdatedAt || !Array.isArray(cache?.students))) {
      void refreshCache();
      return res.status(503).json({ success: false, message: 'Student referral data is still syncing. Please retry shortly.' });
    }
    const rows = useMysqlStudentDirectory()
      ? (await mysqlStudentDirectory.loadDirectoryRows()).students
      : cache.students;
    if (!Array.isArray(rows)) {
      return res.status(503).json({ success: false, message: 'Student referral data is not available right now.' });
    }

    const allowedBranches = isAdmin ? null : getAssignedBranchKeys(user).filter(key => !['all', 'allbranches'].includes(key));
    const branchData = await MysqlSheetArchiveService.records('Branches').catch(() => null);
    const branchColumn = branchData?.headers?.findIndex(header => ['branch','branchname','name','sittingbranch'].includes(String(header || '').toLowerCase().replace(/[^a-z0-9]/g,''))) ?? -1;
    const directoryBranches = (branchData?.rows || []).map(row => String(row[branchColumn] || '').trim()).filter(Boolean);
    const referrals = [];
    const availableMonths = new Set();
    const countsByBranch = new Map();
    const selectedBranch = String(req.query?.branch || '').trim();
    const summaryOnly = String(req.query?.summary || '') === '1' || !selectedBranch;
    const requestedYear = String(req.query?.year || '').trim();
    const fromDate = String(req.query?.from || '').trim();
    const toDate = String(req.query?.to || '').trim();
    const search = String(req.query?.search || '').trim().toLowerCase();
    const pageSize = Math.min(10000, Math.max(1, Number(req.query?.limit) || 60));
    const page = Math.max(1, Number(req.query?.page) || 1);
    const selectedBranchKey = normalizePlacementText(normalizeBranch(selectedBranch));
    if (!summaryOnly && allowedBranches && !allowedBranches.includes(selectedBranchKey)) {
      return res.status(403).json({ success: false, message: 'This branch is outside your assigned branch access.' });
    }
    rows.forEach((row, rowIndex) => {
      const branch = String(getValByHeader(row, ['branch', 'sittingbranch']) || '').trim();
      const branchKey = normalizePlacementText(normalizeBranch(branch));
      if (!branch || !branchKey || (allowedBranches && !allowedBranches.includes(branchKey))) return;

      const submittedAt = getValByHeader(row, ['timestamp', 'accountcreatedat', 'createdat', 'registrationdate']) || row.accountCreatedAt || '';
      const submittedDate = safeParseDate(submittedAt);
      const month = submittedDate ? referralPeriodKey(submittedDate) : '';
      const student = {
        name: getValByHeader(row, ['name', 'studentname']) || 'Student',
        course: getValByHeader(row, ['course', 'program']) || '',
        phone: getFirstNonEmptyValByHeader(row, ['phoneno', 'phone', 'studentphone', 'mobilenumber', 'mobile']),
        email: getFirstNonEmptyValByHeader(row, ['mailid', 'email', 'studentemail']),
      };
      const people = [
        {
          number: 1,
          name: getFirstNonEmptyValByHeader(row, ['namefriend1', 'friend1name', 'name1', 'referral1name']),
          phone: getFirstNonEmptyValByHeader(row, ['contactnumberfriend1', 'friend1contact', 'contactnumber1', 'friend1phone', 'contact1', 'referral1contact', 'contactnumber']),
        },
        {
          number: 2,
          name: getFirstNonEmptyValByHeader(row, ['namefriend2', 'friend2name', 'name2', 'referral2name']),
          phone: getFirstNonEmptyValByHeader(row, ['contactnumberfriend2', 'friend2contact', 'friend2phone', 'contact2', 'referral2contact', 'contactnumber2']),
        },
      ].filter(person => person.name || person.phone);
      if (!people.length) return;
      if (month) availableMonths.add(month);
      if (!summaryOnly && ((requestedMonth && month !== requestedMonth)
        || (requestedYear && month.slice(0, 4) !== requestedYear)
        || branchKey !== selectedBranchKey
        || (fromDate && (!submittedDate || `${submittedDate.getFullYear()}-${String(submittedDate.getMonth() + 1).padStart(2, '0')}-${String(submittedDate.getDate()).padStart(2, '0')}` < fromDate))
        || (toDate && (!submittedDate || `${submittedDate.getFullYear()}-${String(submittedDate.getMonth() + 1).padStart(2, '0')}-${String(submittedDate.getDate()).padStart(2, '0')}` > toDate)))) return;

      if (summaryOnly) {
        const count = countsByBranch.get(branch) || { branch, referralCount: 0, studentCount: 0 };
        count.referralCount += people.length;
        count.studentCount += 1;
        countsByBranch.set(branch, count);
        return;
      }
      people.forEach(person => {
        const referral = { id: `${row.rowNumber || rowIndex + 2}-${person.number}`, branch, submittedAt: submittedAt || '', month, student, referral: person };
        if (!search || [branch, student.name, student.course, student.phone, student.email, person.name, person.phone].some(value => String(value || '').toLowerCase().includes(search))) referrals.push(referral);
      });
    });

    referrals.sort((left, right) => {
      const leftDate = safeParseDate(left.submittedAt)?.getTime() || 0;
      const rightDate = safeParseDate(right.submittedAt)?.getTime() || 0;
      return rightDate - leftDate || left.branch.localeCompare(right.branch) || left.student.name.localeCompare(right.student.name);
    });
    const branchNamesByKey = new Map();
    [...(directoryBranches || []), ...countsByBranch.keys(), ...(allowedBranches || [])].forEach(name => {
      const key = normalizePlacementText(normalizeBranch(name));
      if (key && (!allowedBranches || allowedBranches.includes(key)) && !branchNamesByKey.has(key)) branchNamesByKey.set(key, String(name).trim());
    });
    if (summaryOnly) {
      const countsByBranchKey = new Map([...countsByBranch.values()].map(item => [normalizePlacementText(normalizeBranch(item.branch)), item]));
      const branchSummary = [...branchNamesByKey.entries()].map(([key, branch]) => {
        const counts = countsByBranchKey.get(key);
        return counts ? { ...counts, branch } : { branch, referralCount: 0, studentCount: 0 };
      }).sort((a, b) => a.branch.localeCompare(b.branch));
      return res.json({ success: true, source: useMysqlStudentDirectory() ? 'MySQL Data table' : 'Student Data table', availableMonths: [...availableMonths].sort().reverse(), branches: branchSummary, referralCount: branchSummary.reduce((sum, item) => sum + item.referralCount, 0) });
    }
    const totalCount = referrals.length;
    const totalStudents = new Set(referrals.map(item => item.id.split('-')[0])).size;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    return res.json({
      success: true,
      source: useMysqlStudentDirectory() ? 'MySQL Data table' : 'Student Data table',
      month: requestedMonth || 'all',
      branch: selectedBranch,
      availableMonths: [...availableMonths].sort().reverse(),
      referralCount: totalCount,
      studentCount: totalStudents,
      page,
      pageSize,
      totalPages,
      referrals: referrals.slice((page - 1) * pageSize, page * pageSize),
    });
  } catch (error) {
    console.error('[REFERRALS] Could not load student referrals:', error.message);
    return res.status(500).json({ success: false, message: 'Could not load referral records right now.' });
  }
};

exports.sendMonthlyReferralPreviewedBranch = async (req, res) => {
  try {
    const month = String(req.body?.month || '').trim();
    const branch = String(req.body?.branch || '').trim();
    const expectedPreviewHash = String(req.body?.reviewHash || '').trim();
    if (!branch) return res.status(400).json({ success: false, message: 'Choose one branch from the reviewed preview before sending.' });
    if (!/^[a-f0-9]{64}$/i.test(expectedPreviewHash)) return res.status(400).json({ success: false, message: 'Refresh the email preview before sending.' });
    const result = await exports.sendMonthlyReferralEmails({ period: month, branch, expectedPreviewHash });
    return res.json({ success: true, ...result });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, message: error.message || 'The reviewed referral report could not be sent.' });
  }
};

exports.sendMonthlyReferralEmails = async ({ now = new Date(), period: requestedPeriod, branch: requestedBranch = '', expectedPreviewHash = '' } = {}) => {
  const preview = await collectMonthlyReferralReports({ now, period: requestedPeriod });
  const wantedBranch = normalizePlacementText(normalizeBranch(requestedBranch));
  const reports = wantedBranch
    ? preview.reports.filter(report => normalizePlacementText(normalizeBranch(report.branch)) === wantedBranch)
    : preview.reports;
  if (wantedBranch && !reports.length) {
    return { period: preview.period, branchCount: 0, sent: 0, queued: 0, skipped: 1, deliveries: [{ branch: requestedBranch, status: 'skipped', reason: 'No students were registered for that branch during the selected month.' }] };
  }
  if (expectedPreviewHash) {
    const reviewed = reports[0];
    if (!reviewed || reviewed.reviewHash !== expectedPreviewHash) {
      throw Object.assign(new Error('The report data or recipients changed after the preview. Refresh it and review the updated email before sending.'), { status: 409 });
    }
    if (!reviewed.registeredStudents) {
      throw Object.assign(new Error(`There are no student referral records for ${reviewed.branch} in the selected month.`), { status: 409 });
    }
    if (reviewed.sendBlocked) {
      throw Object.assign(new Error(`This branch report is already ${reviewed.status.toLowerCase()} for the selected month.`), { status: 409 });
    }
  }

  const mysqlEmailPersistence = isMysqlFeatureEnabled('MYSQL_EMAIL_ENABLED');
  const ledger = mysqlEmailPersistence ? null : await ensureReferralMailLog();
  const ledgerRows = ledger ? await ledger.getRows() : [];
  const deliveries = [];
  for (const report of reports) {
    const { branch, recipient, cc, subject, emailHtml, emailText, students, referralCount, idempotencyKey } = report;
    const branchKey = normalizePlacementText(normalizeBranch(branch));
    if (!students.length) {
      deliveries.push({ branch, status: 'skipped', reason: 'There are no student referral records for this branch and month.' });
      continue;
    }
    if (!recipient) {
      deliveries.push({ branch, status: 'skipped', reason: 'No branch mailbox or branch manager email is configured.' });
      continue;
    }
    let logRow = ledgerRows.find(row => getValByHeader(row, ['idempotencykey']) === idempotencyKey);
    const currentStatus = String(getValByHeader(logRow, ['status']) || '').toUpperCase();
    if (['SENDING', 'SENT', 'QUEUED', 'REVIEW'].includes(currentStatus)) {
      deliveries.push({ branch, status: currentStatus.toLowerCase(), reason: 'A delivery record already exists for this branch and month.' });
      continue;
    }
    if (ledger) {
      const reservation = {
        Period: preview.period, Branch: branch, 'Idempotency Key': idempotencyKey, Status: 'SENDING',
        'Registered Students': students.length, 'Referrals Listed': referralCount,
        Recipient: recipient, 'Delivery Reference': '', 'Updated At': formatIndiaTimestamp(), Error: ''
      };
      if (logRow) await updateReferralMailLog(logRow, reservation);
      else {
        logRow = await ledger.addRow(reservation);
        ledgerRows.push(logRow);
      }
    }
    try {
      const delivery = await sendMailAndLog({
        from: { name: 'IPCS Global · Student Relations' }, to: recipient, cc, subject, text: emailText,
        html: emailHtml
      }, { name: `${branch} referral report`, email: recipient, type: 'Monthly student referral report', category: 'placement' }, {
        idempotencyKey, relatedEntityType: 'monthly_referral_report', relatedEntityId: `${preview.period}:${branchKey}`
      });
      const status = delivery?.queued ? 'QUEUED' : 'SENT';
      if (ledger) await updateReferralMailLog(logRow, { Status: status, 'Delivery Reference': delivery?.queueId || delivery?.messageId || '', 'Updated At': formatIndiaTimestamp(), Error: '' });
      deliveries.push({ branch, status: status.toLowerCase(), recipient, students: students.length, referrals: referralCount });
    } catch (error) {
      const uncertain = isMailDeliveryUncertain(error);
      if (ledger) await updateReferralMailLog(logRow, { Status: uncertain ? 'REVIEW' : 'FAILED', 'Updated At': formatIndiaTimestamp(), Error: String(error.message || error).slice(0, 500) });
      deliveries.push({ branch, status: uncertain ? 'review' : 'failed', recipient, reason: String(error.message || error).slice(0, 240) });
    }
  }
  if (ledger) referralLedgerRowsCachedAt = 0;
  return { period: preview.period, branchCount: reports.length, sent: deliveries.filter(item => item.status === 'sent').length, queued: deliveries.filter(item => item.status === 'queued').length, skipped: deliveries.filter(item => item.status === 'skipped').length, deliveries };
};

const sendMysqlInquiryMail = async (mailOptions, { category, name, email, type, inquiryId }) => {
  if (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() !== 'true'
    || String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() !== 'true') {
    throw new Error('MySQL email delivery is not enabled. Set MYSQL_ENABLED=true and MYSQL_EMAIL_ENABLED=true; no Google Sheets mail fallback was attempted.');
  }
  return sendIPCSMail(mailOptions, {
    category,
    logDetails: { name, email, type },
    relatedEntityType: 'portal_inquiry',
    relatedEntityId: inquiryId,
    idempotencyKey: `portal-inquiry:${type}:${inquiryId}:${String(email || '').trim().toLowerCase()}:${String(mailOptions.subject || '').slice(0, 80)}`,
  });
};

const sendEventMail = async (mailOptions, logDetails) => {
  if (logDetails?.portalUser?.email) mailOptions = mergeMailCc(mailOptions, logDetails.portalUser.email);
  // Talentino remains Sheet-backed until its schedule and attendance tables
  // are migrated, even when placement-drive events have moved to MySQL.
  if (!useMysqlTpoEvents() || /talentino/i.test(String(logDetails?.type || ''))) return sendMailAndLog(mailOptions, logDetails);
  if (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() !== 'true'
    || String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() !== 'true') {
    throw new Error('MySQL event notifications require MYSQL_ENABLED=true and MYSQL_EMAIL_ENABLED=true; no Sheets mail fallback was attempted.');
  }
  return sendIPCSMail(mailOptions, {
    category: logDetails?.category || 'placement',
    queueContext: logDetails?.queueContext,
    logDetails,
  });
};

// ---------------------------------------------------------
// 🚨 MASTER STUDENT EMAIL ENGINE (NOW WITH .ICS INVITES)
// ---------------------------------------------------------
const checkAndSendStudentMails = async (studentData, newStatus, interviewDetails = {}, currentUserEmail = '') => {
  if (!studentData.email || !newStatus) return;
  const status = newStatus.toLowerCase().trim();
  
  const cache = getCache();
  const logs = (cache.tpoLogs || []).filter(r => 
    (getValByHeader(r, ['rollnumber', 'roll']) === studentData.roll || getValByHeader(r, ['studentname', 'name']) === studentData.name)
  );

  const noAttendJobs = new Set();
  const rejectedJobs = new Set();

  logs.forEach(r => {
    const s = getValByHeader(r, ['status']).toLowerCase();
    const jId = getValByHeader(r, ['jobid']) || 'NO_ID';
    const cName = getValByHeader(r, ['companyname', 'company']) || 'NO_COMP';
    const uniqueKey = `${jId}_${cName}`;
    
    if (s === 'interview not attended') noAttendJobs.add(uniqueKey);
    if (s.includes('student rejected') || s.includes('offer rejected')) rejectedJobs.add(uniqueKey);
  });

  const currJId = studentData.jobId || 'NO_ID';
  const currCName = studentData.company || 'NO_COMP';
  const currKey = `${currJId}_${currCName}`;

  if (status === 'interview not attended') noAttendJobs.add(currKey);
  if (status.includes('student rejected') || status.includes('offer rejected')) rejectedJobs.add(currKey);

  const noAttendCount = noAttendJobs.size;
  const rejectCount = rejectedJobs.size;

  // In MySQL archive mode use the current Contact table as the source of truth.
  // The general portal cache can be stale or omit Contact rows, which previously
  // left interview invitations with only the branch mailbox in CC.
  let placementContacts = getCache()?.contacts || [];
  if (usesSheetTables()) {
    try {
      placementContacts = (await loadStaffAuthCache()).contacts || placementContacts;
    } catch (error) {
      console.warn('[PLACEMENT CC] Could not load MySQL TPO assignments; using cached contacts:', error.message);
    }
  }
  const assignedTpoEmails = getAssignedTpoEmails(studentData.branch, placementContacts);
  const scheduledTpoEmail = getTpoEmailByName(studentData.tpoName, placementContacts);
  const bmEmail = getBranchManagerEmail(studentData.branch);
  const giftyEmail = getUserEmailById('U003');
  const selectedCcBranch = String(interviewDetails.branchManagerCcBranch || '').trim();
  const branchManagerCc = await resolvePlacementBranchManagerCc(
    selectedCcBranch || studentData.branch,
    selectedCcBranch ? interviewDetails.portalUser : undefined,
  );
  const availableStaffCc = new Set((await getInterviewCcOptionsForBranch(studentData.branch)).map(item => item.email));
  const requestedStaffCc = (Array.isArray(interviewDetails.selectedCcEmails) ? interviewDetails.selectedCcEmails : [])
    .map(value => String(value || '').trim().toLowerCase())
    .filter(email => availableStaffCc.has(email));

  let ccArray = [];

  if (status === 'interview scheduled') {
      ccArray = [currentUserEmail, scheduledTpoEmail, ...assignedTpoEmails, ...requestedStaffCc, branchManagerCc];
  } else if (status === 'interview not attended' || status.includes('student rejected') || status.includes('offer rejected')) {
    if ((status === 'interview not attended' && noAttendCount >= 3) || 
        ((status.includes('student rejected') || status.includes('offer rejected')) && rejectCount >= 3)) {
      ccArray = [scheduledTpoEmail, ...assignedTpoEmails, giftyEmail, bmEmail, ...requestedStaffCc, branchManagerCc];
    } else {
      ccArray = [currentUserEmail, ...assignedTpoEmails, ...requestedStaffCc, branchManagerCc];
    }
  } else {
    ccArray = [currentUserEmail, ...assignedTpoEmails, ...requestedStaffCc, branchManagerCc];
  }

  const ccList = [...new Set(ccArray.map(value => String(value || '').trim().toLowerCase()).filter(Boolean))].join(',');

  let subject = ''; let html = ''; let mailType = ''; let attachments = []; 
  const refId = Math.floor(10000 + Math.random() * 90000); 

  const logo1 = "https://lh3.googleusercontent.com/d/1VqmH9-l2lBHErJPW1tCjtCu-SrTEMPtN";
  const logo2 = "https://lh3.googleusercontent.com/d/1bHpUfH_578DmfityB9cOgFNYhbBGdG9J";
  const watermark = "https://lh3.googleusercontent.com/d/1dr27VR3Xu8EwDf4dCAO1ucq441VjpfwB";

  const buildBrandedEmail = (title, headerColor, bodyContent) => `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); background-color: #ffffff;">
      <div style="background-color: #0f1523; padding: 25px 20px; text-align: center; border-bottom: 5px solid ${headerColor};">
        <div style="margin-bottom: 12px;">
          <img src="${logo1}" alt="IPCS Logo" style="max-height: 38px; margin: 0 8px; display: inline-block; vertical-align: middle;" />
          <img src="${logo2}" alt="Talenzo Logo" style="max-height: 38px; margin: 0 8px; display: inline-block; vertical-align: middle;" />
        </div>
        <h2 style="color: #ffffff; margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 1px;">${title}</h2>
        <p style="color: #94a3b8; margin: 5px 0 0 0; font-size: 13px;">IPCS Global Placement Cell</p>
      </div>
      <div style="background-image: url('${watermark}'); background-repeat: no-repeat; background-position: center center; background-size: cover; background-color: #ffffff;">
        <div style="padding: 35px 30px; background-color: rgba(255, 255, 255, 0.94); color: #334155; font-size: 15px; line-height: 1.65;">
          ${bodyContent}
        </div>
      </div>
    </div>
  `;

  if (status === 'interview scheduled') {
    subject = `Congratulations, ${studentData.name} ! Your Interview Awaits! # ${studentData.company} [Ref: ${refId}]`;
    mailType = 'Interview Schedule';
    
    html = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 650px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);">
        <div style="background-color: #0f1523; padding: 35px 20px; text-align: center; border-bottom: 5px solid #8b5cf6;">
          <h1 style="color: #ffffff; margin: 0; font-size: 24px; letter-spacing: 1px; text-transform: uppercase;">Interview Invitation</h1>
          <p style="color: #94a3b8; margin: 10px 0 0 0; font-size: 14px;">IPCS Global Placement Cell</p>
        </div>
        <div style="padding: 40px 35px;">
          <h2 style="margin: 0 0 20px 0; color: #1e293b; font-size: 22px;">Congratulations, ${studentData.name}!</h2>
          <p style="font-size: 15px; line-height: 1.6; color: #475569; margin: 0 0 30px 0;">
            We are thrilled to inform you that you have been <strong style="color: #0f1523;">selected for an interview</strong> with one of our esteemed partner companies.
          </p>
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 5px solid #8b5cf6; border-radius: 8px; padding: 25px; margin-bottom: 30px;">
            <h3 style="margin: 0 0 15px 0; color: #0f1523; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px;">Event Details</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tbody>
                <tr><td style="padding: 10px 0; color: #64748b; font-size: 14px; font-weight: 600; width: 35%; border-bottom: 1px solid #e2e8f0;">Company:</td><td style="padding: 10px 0; color: #0f1523; font-size: 16px; font-weight: bold; border-bottom: 1px solid #e2e8f0;">${studentData.company}</td></tr>
                <tr><td style="padding: 10px 0; color: #64748b; font-size: 14px; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Position:</td><td style="padding: 10px 0; color: #0f1523; font-size: 15px; border-bottom: 1px solid #e2e8f0;">${studentData.position || 'Professional'}</td></tr>
                <tr><td style="padding: 10px 0; color: #64748b; font-size: 14px; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Date:</td><td style="padding: 10px 0; color: #0f1523; font-size: 15px; font-weight: bold; border-bottom: 1px solid #e2e8f0;">${interviewDetails.date || 'TBD'}</td></tr>
                <tr><td style="padding: 10px 0; color: #64748b; font-size: 14px; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Time:</td><td style="padding: 10px 0; color: #0f1523; font-size: 15px; font-weight: bold; border-bottom: 1px solid #e2e8f0;">${interviewDetails.time || 'TBD'}</td></tr>
                <tr><td style="padding: 10px 0; color: #64748b; font-size: 14px; font-weight: 600; border-bottom: 1px solid #e2e8f0;">Venue / Link:</td><td style="padding: 10px 0; color: #8b5cf6; font-size: 15px; font-weight: bold; border-bottom: 1px solid #e2e8f0;">${interviewDetails.venue || 'TBD'}</td></tr>
              </tbody>
            </table>
          </div>
          <p style="font-size: 15px; line-height: 1.6; color: #475569; margin: 0 0 25px 0; padding: 15px; background-color: #f0fdf4; border-left: 4px solid #10b981; border-radius: 4px;">
            Please find the <b>Calendar Invite</b> attached to this email. You can click it to add this interview directly to your phone's calendar so you do not miss it.
          </p>
          <div style="border-top: 1px solid #e2e8f0; padding-top: 25px;">
            <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 15px 0;">We wish you the very best of luck!</p>
            <p style="font-size: 15px; color: #0f1523; font-weight: bold; margin: 0;">Regards,<br><span style="color: #8b5cf6;">IPCS Placement Cell</span></p>
          </div>
        </div>
      </div>
    `;

    // 🚨 CALENDAR .ICS ATTACHMENT GENERATOR 🚨
    if (interviewDetails.date && interviewDetails.time) {
      try {
        const formattedDate = interviewDetails.date.replace(/-/g, '');
        const formattedTime = interviewDetails.time.replace(/:/g, '') + '00';
        const dtStart = `${formattedDate}T${formattedTime}`;
        const icsContent = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Talenzo//IPCS//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:REQUEST\r\nBEGIN:VEVENT\r\nSUMMARY:Interview at ${studentData.company}\r\nDTSTART;TZID=Asia/Kolkata:${dtStart}\r\nLOCATION:${interviewDetails.venue || 'TBD'}\r\nDESCRIPTION:You have an interview scheduled for the ${studentData.position || 'Professional'} role. Please be on time.\r\nSTATUS:CONFIRMED\r\nEND:VEVENT\r\nEND:VCALENDAR`;

        attachments.push({
          filename: 'interview-invite.ics',
          content: icsContent,
          contentType: 'text/calendar'
        });
      } catch(e) { console.error("Failed to generate ICS file", e); }
    }
  }
  else if (status === 'interview not attended') {
    if (noAttendCount === 2) {
      subject = `❗Warning – Non-Attendance for Scheduled Interview [Ref: ${refId}]`;
      mailType = 'Warning Mail';
      html = buildBrandedEmail('Official Warning', '#f59e0b', `
        <p style="font-size: 16px; margin-top: 0;">Dear <b>${studentData.name}</b>,</p>
        <p>Greetings from the Placement Team.</p>
        <p>This is to formally inform you that you have <b>failed to attend the interview scheduled for you for the second time</b> without prior intimation or a valid reason.</p>
        <p>Please consider this email as an <b>official warning</b>. Attending interviews scheduled through the Placement Team is an important responsibility of every student registered for placement assistance.</p>
        <p>You are hereby instructed to ensure your attendance for all future interviews and recruitment processes scheduled for you.</p>
        <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px 18px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #92400e; font-weight: bold;">Please note that if you fail to attend a scheduled interview for the third time, your placement assistance will be put on hold, and you may not be considered for further placement opportunities until further review by the Placement Team.</p>
        </div>
        <p>We strongly advise you to take this matter seriously and maintain proper communication with the Placement Team in case of any genuine difficulty or unavoidable circumstance.</p>
        <p>We expect your full cooperation and commitment towards the placement process.</p>
      `);
    } else if (noAttendCount >= 3) {
      subject = `❗Final Warning – Placement Assistance Put on Hold [Ref: ${refId}]`;
      mailType = 'Hold Mail';
      html = buildBrandedEmail('Placement Assistance Put on Hold', '#ef4444', `
        <p style="font-size: 16px; margin-top: 0;">Dear <b>${studentData.name}</b>,</p>
        <p>Greetings from the Placement Team.</p>
        <p>This is to formally inform you that you have <b>failed to attend the interview scheduled for you for the third time</b>.</p>
        <p>Despite the previous warning regarding non-attendance, you have again failed to participate in the scheduled interview without prior intimation to the Placement Team.</p>
        <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #991b1b; font-weight: bold; font-size: 15px;">This is considered a serious violation of the placement process. Therefore, your placement assistance is hereby put on hold with immediate effect.</p>
        </div>
        <p>You will not be considered for further interview opportunities or placement drives until your case is reviewed by the Placement Team and further instructions are communicated to you.</p>
        <p>We expect students to take the placement opportunities provided to them seriously and maintain proper communication with the Placement Team regarding any genuine or unavoidable circumstances.</p>
        <p>If you have a valid reason for your repeated non-attendance, you may submit a written explanation to the Placement Team for review.</p>
        <p><b>Please treat this matter as serious and final.</b></p>
      `);
    }
  }
  else if (status.includes('student rejected') || status.includes('offer rejected')) {
    if (rejectCount === 2) {
      subject = `❗Warning – Rejection of Job Offer for the Second Time [Ref: ${refId}]`;
      mailType = 'Warning Mail';
      html = buildBrandedEmail('Official Warning', '#f59e0b', `
        <p style="font-size: 16px; margin-top: 0;">Dear <b>${studentData.name}</b>,</p>
        <p>Greetings from the Placement Team.</p>
        <p>This is to formally inform you that you have <b>rejected a job offer for the second time</b> after being selected through the IPCS Global placement process.</p>
        <p>As per the <b>IPCS Placement Policy</b>, students are expected to seriously consider and accept suitable employment opportunities provided through the Placement Team. Repeated rejection of offers after selection affects the placement process and the opportunities provided to other students.</p>
        <p>Please consider this email as an <b>official warning</b>.</p>
        <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px 18px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #92400e; font-weight: bold;">You are hereby advised that if you reject a job offer for the third time, your placement assistance will be put on hold, as per the IPCS Placement Policy. In such a situation, you may not be considered for further placement opportunities until further review by the Placement Team.</p>
        </div>
        <p>We strongly advise you to carefully evaluate the opportunities shared with you before participating in the recruitment process and to communicate with the Placement Team in advance if you have any genuine concerns regarding an offer.</p>
        <p>Please take this warning seriously and ensure strict adherence to the IPCS Placement Policy going forward.</p>
      `);
    } else if (rejectCount >= 3) {
      subject = `❗Final Warning – Placement Assistance Put on Hold [Ref: ${refId}]`;
      mailType = 'Hold Mail';
      html = buildBrandedEmail('Placement Assistance Put on Hold', '#ef4444', `
        <p style="font-size: 16px; margin-top: 0;">Dear <b>${studentData.name}</b>,</p>
        <p>Greetings from the Placement Team.</p>
        <p>This is to formally inform you that you have <b>rejected a job offer for the third time</b> after being selected through the IPCS Global placement process.</p>
        <p>You were previously informed about the consequences of repeated offer rejections. However, despite the warnings, you have again declined the opportunity provided to you.</p>
        <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 15px; margin: 20px 0; border-radius: 4px;">
          <p style="margin: 0; color: #991b1b; font-weight: bold; font-size: 15px;">As per the IPCS Placement Policy, repeated rejection of job offers after selection may result in the withdrawal of placement assistance. Accordingly, your placement assistance is hereby put on hold with immediate effect.</p>
        </div>
        <p>During this period, you will not be considered for further placement opportunities or interview processes through IPCS Global unless your case is reviewed and the Placement Team communicates otherwise.</p>
        <p>If you have any genuine or unavoidable reason for rejecting the offer, you may submit a written explanation to the Placement Team for review.</p>
        <p>Please treat this communication as an <b>official warning and confirmation of the placement assistance hold</b>.</p>
        <p>We expect you to take future career opportunities and the placement process seriously.</p>
      `);
    }
  }
  else if (status.includes('placed') || status.includes('joined') || status.includes('got offer')) {
    subject = `Congratulations! Placement Confirmed at ${studentData.company} [Ref: ${refId}]`;
    mailType = 'Congratulation Mail';
    html = buildBrandedEmail('Congratulations on Your Placement!', '#10b981', `
      <p style="font-size: 18px; color: #10b981; font-weight: bold; margin-top: 0;">Congratulations on your placement!</p>
      <p>Dear <b>${studentData.name}</b>,</p>
      <p>We are incredibly proud to announce that your placement at <b>${studentData.company}</b> has been confirmed!</p>
      <p>Your hard work and dedication have paid off. We wish you the absolute best in your new career journey. Make IPCS proud!</p>
    `);
  }

  if (subject && html) {
    return sendMailAndLog({
      from: `"IPCS Placement Cell" <${process.env.EMAIL_USER}>`,
      to: studentData.email,
      cc: ccList,
      subject: subject,
      html: html,
      attachments: attachments 
    }, { name: studentData.name, email: studentData.email, type: mailType, category: 'recruitment' });
  }
};

// ---------------------------------------------------------
// AUTHENTICATION
// ---------------------------------------------------------
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const cleanInput = (email || '').toString().trim().toLowerCase().slice(0, 254);
  req.auditAttempt = cleanInput ? { kind: 'login', identifier: cleanInput } : null;
  try {
    if (useMysqlTpoAuth()) {
      const account = await mysqlTpoAuth.authenticate(cleanInput, password);
      if (!account || !mysqlTpoAuth.isAccountEnabled(account.row)) {
        req.auditReason = 'The submitted login ID did not match an enabled MySQL staff account and password.';
        req.auditResult = 'Rejected';
        return res.status(401).json({ success: false, message: 'Invalid Login ID or Password.' });
      }

      const sessionUser = {
        ...account.sessionUser,
        loginId: cleanInput,
        securitySessionId: randomUUID(),
        sessionStartedAt: new Date().toISOString(),
      };
      const accountVersion = getAccountVersion(account.authState);
      const sessionToken = createPortalSessionToken(sessionUser, accountVersion);
      await mysqlTpoAuth.recordSuccessfulLogin(account, {
        requestId: req.portalAuditRequestId,
        ipAddress: String(req.ip || req.socket?.remoteAddress || '').replace('::ffff:', '').trim(),
        userAgent: String(req.headers?.['user-agent'] || '').slice(0, 500),
      });
      void recordSecuritySessionStart(sessionUser, req).catch(error => console.warn('[SECURITY ACTIVITY] Could not record the session start:', error.message));
      req.auditActor = sessionUser;
      req.auditResult = 'Success';
      return res.json({ success: true, tpo: { ...sessionUser, sessionToken } });
    }

    let cache = await loadStaffAuthCache();
    
    if (!cache?.authCacheReady || !Array.isArray(cache.contacts) || !Array.isArray(cache.users)) {
       req.auditReason = 'Login was not checked because the account cache was not ready.';
       req.auditResult = 'Unavailable';
       req.auditDetails = {
         authCacheReady: Boolean(cache?.authCacheReady),
         contactsLoaded: Array.isArray(cache?.contacts),
         usersLoaded: Array.isArray(cache?.users),
         cacheUpdatedAt: cache?.cacheUpdatedAt || '',
         authSheetsHealthy: cache?.authSheetsHealthy || {}
       };
       return res.status(503).json({ success: false, message: "System is booting up. Please try again in 5 seconds." });
    }

    const cleanPass = password === undefined || password === null ? '' : String(password);
    let matchedAccount = await findAccountForLogin(cache, cleanInput, cleanPass);
    let foundUser = matchedAccount?.foundUser || null;
    let accountRow = matchedAccount?.accountRow || null;
    let storedPassword = matchedAccount?.storedPassword || '';
    let role = matchedAccount?.role || 'TPO';
    let course = matchedAccount?.course || 'All';
    let userName = matchedAccount?.userName || '';
    let department = matchedAccount?.department || '';

    if (!foundUser) {
      if (!cache.authSheetsHealthy?.contacts || !cache.authSheetsHealthy?.users) {
        req.auditReason = 'Login could not be checked because one or more account sheets were unavailable.';
        req.auditResult = 'Unavailable';
        req.auditDetails = {
          authCacheReady: Boolean(cache.authCacheReady),
          contactsLoaded: Array.isArray(cache.contacts),
          usersLoaded: Array.isArray(cache.users),
          authSheetsHealthy: cache.authSheetsHealthy || {}
        };
        return res.status(503).json({ success: false, message: 'Login records are temporarily unavailable. Please retry shortly.' });
      }
      req.auditReason = 'The submitted login ID did not match an enabled account and password.';
      req.auditResult = 'Rejected';
      return res.status(401).json({ success: false, message: "Invalid Login ID or Password." });
    }

    if (!isPasswordHash(storedPassword)) {
      const migration = await migrateLegacyPassword(accountRow, storedPassword, cleanPass);
      if (migration.changed) {
        req.auditReason = 'Password migration indicated the submitted credential is stale.';
        req.auditResult = 'Rejected';
        return res.status(401).json({ success: false, message: 'This account password changed. Sign in with the latest password.' });
      }
      if (migration.cacheStale) {
        req.auditReason = 'Password migration could not be completed because account data was stale.';
        req.auditResult = 'Unavailable';
        return res.status(503).json({ success: false, message: 'Your account is being secured. Please retry in a moment.' });
      }
      storedPassword = migration.password || storedPassword;
    }

    let sessionKey = String(foundUser.email || cleanInput).trim().toLowerCase();
    let accountVersion = getAccountVersion(accountAuthState(accountRow, storedPassword));
    if (invalidatedAccountVersions.has(sessionKey)) {
      const invalidatedVersion = invalidatedAccountVersions.get(sessionKey);
      if (!invalidatedVersion || invalidatedVersion !== accountVersion) {
        // An account update and a scheduled cache refresh can overlap. Re-read
        // the source before rejecting this person indefinitely on a stale
        // in-memory version. Authenticate against the refreshed row again.
        let refreshed = false;
        try { refreshed = await refreshCache(); } catch (refreshError) {
          console.warn('[TPO AUTH] Account cache refresh after an account-version mismatch failed:', refreshError.message);
        }
        cache = await loadStaffAuthCache();
        if ((!refreshed && !usesSheetTables()) || !cache?.authCacheReady || !cache.authSheetsHealthy?.contacts || !cache.authSheetsHealthy?.users) {
          req.auditReason = 'Account version differed from the saved invalidation state, but the account sheets could not be refreshed.';
          req.auditResult = 'Unavailable';
          req.auditDetails = { accountVersionRefreshPending: true, authCacheReady: Boolean(cache?.authCacheReady), authSheetsHealthy: cache?.authSheetsHealthy || {} };
          return res.status(503).json({ success: false, message: 'Your account is syncing. Please wait a moment, then try signing in again.' });
        }

        matchedAccount = await findAccountForLogin(cache, cleanInput, cleanPass);
        if (!matchedAccount) {
          req.auditReason = 'The refreshed account record did not match the submitted login ID and password.';
          req.auditResult = 'Rejected';
          return res.status(401).json({ success: false, message: 'Invalid Login ID or Password.' });
        }
        ({ accountRow, storedPassword, foundUser, role, course, department, userName } = matchedAccount);
        if (!isPasswordHash(storedPassword)) {
          const migration = await migrateLegacyPassword(accountRow, storedPassword, cleanPass);
          if (migration.changed || migration.cacheStale) {
            req.auditReason = 'The refreshed legacy password changed while it was being secured.';
            req.auditResult = migration.changed ? 'Rejected' : 'Unavailable';
            return res.status(migration.changed ? 401 : 503).json({
              success: false,
              message: migration.changed ? 'This account password changed. Sign in with the latest password.' : 'Your account is being secured. Please retry in a moment.',
            });
          }
          storedPassword = migration.password || storedPassword;
        }
        sessionKey = String(foundUser.email || cleanInput).trim().toLowerCase();
        accountVersion = getAccountVersion(accountAuthState(accountRow, storedPassword));
        // Refreshing and re-verifying the live credentials makes this the new
        // valid version. Existing sessions remain revoked by their old token.
        invalidatedAccountVersions.set(sessionKey, accountVersion);
      }
    }

    const parseAssignments = value => String(value || '').split(/[\n,;]+/).map(item => item.trim().replace(/^\d+\.\s*/, '').toLowerCase()).filter(item => item && !/^(?:[-–—]|n\/a|none)$/i.test(item));
    let assignedArray = parseAssignments(foundUser.assignedbranches);
    if (!assignedArray.length) assignedArray = parseAssignments(foundUser.sittingbranch);
    const upperRole = role.toUpperCase();
    let accessType = 'edit';
    const sheetAccess = (foundUser['access'] || '').toString().toUpperCase();
    
    if (upperRole.includes('ADMIN') || upperRole === 'GENERAL MANAGER' || upperRole === 'TECHNICAL HEAD' || upperRole === 'ZONAL PLACEMENT HEAD' || sheetAccess.includes('SUPER_ADMIN')) {
      accessType = 'superadmin';
    } else if (sheetAccess.includes('VIEW ONLY') && !sheetAccess.includes('EDIT')) {
      accessType = 'view';
    } else if (sheetAccess.includes('VIEW & EDIT') || sheetAccess.includes('EDIT') || sheetAccess.includes('MANAGER') || sheetAccess.includes('TRAINER') || sheetAccess.includes('STAFF')) {
      accessType = 'edit';
    }

    if (accessType === 'superadmin') {
      assignedArray = ['all'];
    }

    const sessionUser = {
      name: userName,
      email: sessionKey,
      loginId: cleanInput,
      sittingBranch: foundUser['sittingbranch'] || 'N/A',
      assignedBranchesArray: assignedArray,
      photo: foundUser['profilephoto'] || '',
      phone: foundUser['contactnumber'] || 'Not Provided',
      role,
      department,
      assignedCourse: course,
      accessType,
      empId: foundUser.empId || '',
      target: foundUser.target || '0',
      securitySessionId: randomUUID(),
      sessionStartedAt: new Date().toISOString(),
    };
    const sessionToken = createPortalSessionToken(sessionUser, accountVersion);
    req.auditActor = sessionUser;

    void recordSecuritySessionStart(sessionUser, req).catch(error => console.warn('[SECURITY ACTIVITY] Could not record the session start:', error.message));

    req.auditResult = 'Success';
    return res.json({ 
      success: true, 
      tpo: { ...sessionUser, sessionToken }
    });
  } catch (error) { 
    req.auditReason = 'Login processing raised an unhandled server error.';
    req.auditResult = 'Error';
    if (useMysqlTpoAuth()) {
      console.error('[TPO AUTH] MySQL sign-in failed:', error.message);
      return res.status(503).json({ success: false, message: 'Account sign-in is temporarily unavailable. Please retry shortly.' });
    }
    res.status(500).json({ success: false, message: error.message }); 
  }
};

// The central Placement Team works across branch boundaries. Keep this
// exception local to placement workflows; other portal modules remain scoped.
const isCentralPlacementTeam = user => /\bPLACEMENT\s+TEAM\b/i.test(String(user?.role || ''));
const hasPlacementAccess = (branch, course, user) => isCentralPlacementTeam(user) || hasAccess(
  branch, course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department
);
// Branch-scoped placement workflows use assigned branches only; course
// assignments do not hide records in a branch the user can access.
const hasPlacementBranchAccess = (branch, user) => {
  if (isCentralPlacementTeam(user)) return true;
  const role = String(user?.role || '').toUpperCase();
  if (role.includes('ADMIN') || role === 'GENERAL MANAGER' || role === 'TECHNICAL HEAD' || role === 'ZONAL PLACEMENT HEAD') return true;
  return userHasBranch(user, branch);
};
const isPlacementTrackerAdmin = user => {
  const role = String(user?.role || '').toUpperCase();
  return isPortalAdmin(user) || isCentralPlacementTeam(user) || role.includes('ADMIN') ||
    role === 'GENERAL MANAGER' || role === 'TECHNICAL HEAD' || role === 'ZONAL PLACEMENT HEAD';
};
const isPlacementTrackerTpo = user => isPlacementOfficerRole(user?.role);
const placementOwnerMatchesUser = (owner, user) => {
  const normalizedOwner = normalizePlacementText(owner);
  if (!normalizedOwner) return false;
  return [user?.name, user?.email, user?.username, user?.loginId, user?.employeeId, user?.empId]
    .some(identity => normalizePlacementText(identity) === normalizedOwner);
};
const placementDriveIdentityHeaders = ['driveid', 'drivename', 'eventid', 'title', 'companyname', 'company'];
const generatedPlacementDriveId = row => {
  const rowNumber = Number(row?.rowNumber);
  return Number.isSafeInteger(rowNumber) && rowNumber >= 2 ? `DRK-${999 + rowNumber}` : '';
};
const getPlacementDriveIdentifiers = row => [...new Set(placementDriveIdentityHeaders
  .map(header => normalizePlacementText(getExactValByHeader(row, [header])))
  .filter(Boolean).concat(
    getExactValByHeader(row, ['driveid', 'drive id', 'drive_id'])
      ? []
      : [normalizePlacementText(generatedPlacementDriveId(row))].filter(Boolean)
  ))];
const findPlacementDriveEvent = (events, reference) => {
  if (!reference) return null;
  const eventRows = (events || []).filter(event =>
    getExactValByHeader(event, ['event', 'type', 'event_type']).toLowerCase().includes('drive')
  );
  const referenceIsRow = typeof reference === 'object';
  const matchUnique = (referenceAliases, eventAliases) => {
    const values = referenceIsRow
      ? [...new Set(referenceAliases.map(alias => normalizePlacementText(getExactValByHeader(reference, [alias]))).filter(Boolean))]
      : [normalizePlacementText(reference)].filter(Boolean);
    if (!values.length) return null;
    const wanted = new Set(values);
    const matches = eventRows.filter(event => {
      const eventValues = eventAliases
        .map(alias => normalizePlacementText(getExactValByHeader(event, [alias])))
        .filter(Boolean);
      const aliasesIncludeDriveId = eventAliases.some(alias => ['driveid', 'drive id', 'drive_id'].includes(String(alias).toLowerCase()));
      if (aliasesIncludeDriveId && !getExactValByHeader(event, ['driveid', 'drive id', 'drive_id'])) {
        const generatedId = normalizePlacementText(generatedPlacementDriveId(event));
        if (generatedId) eventValues.push(generatedId);
      }
      return eventValues.some(value => wanted.has(value));
    });
    return matches.length === 1 ? matches[0] : matches.length > 1 ? false : null;
  };

  // Match stable IDs first. Names and company names are weaker identifiers and
  // must only be used when they point to exactly one drive event.
  const identityGroups = [
    [['driveid', 'drive id', 'drive_id', 'eventid', 'event id', 'event_id'], ['driveid', 'drive id', 'drive_id', 'eventid', 'event id', 'event_id']],
    [['drivename', 'drive name', 'title', 'driveid', 'drive id', 'drive_id'], ['drivename', 'drive name', 'title']],
    [['companyname', 'company', 'driveid', 'drive id', 'drive_id'], ['companyname', 'company']]
  ];
  for (const [referenceAliases, eventAliases] of identityGroups) {
    const result = matchUnique(referenceAliases, eventAliases);
    if (result === false) return null;
    if (result) return result;
  }
  return null;
};
const getPlacementDriveOwner = row => getPlacementTpoOwner(row);
const placementDriveOwnedByUser = (row, user) => placementOwnerMatchesUser(getPlacementDriveOwner(row), user);
const getPlacementJobOwner = (jobId, vacancyRows = getCache()?.vacancies || []) => {
  const normalizedJobId = normalizePlacementText(jobId);
  if (!normalizedJobId) return '';
  const matches = (vacancyRows || []).filter(row => normalizePlacementText(getExactValByHeader(row, ['jobid', 'job id', 'id'])) === normalizedJobId);
  if (!matches.length) return '';
  const owners = matches.map(row => getPlacementTpoOwner(row));
  if (owners.some(owner => !owner)) return '';
  const uniqueOwners = new Map(owners.map(owner => [normalizePlacementText(owner), owner]));
  return uniqueOwners.size === 1 ? [...uniqueOwners.values()][0] : '';
};
const getPlacementApplicationOwner = (row, vacancyRows = getCache()?.vacancies || []) => {
  const rowOwner = getPlacementTpoOwner(row);
  if (rowOwner) return rowOwner;
  return getPlacementJobOwner(getValByHeader(row, ['jobid', 'job id', 'job_id']), vacancyRows);
};
const isOwnedPlacementApplication = (row, user, vacancyRows = getCache()?.vacancies || []) => {
  if (!row) return false;
  const rowOwner = getPlacementTpoOwner(row);
  // The application row records the opening owner at submission time. It is
  // authoritative, even if a legacy or duplicated Job ID points elsewhere.
  if (rowOwner) return placementOwnerMatchesUser(rowOwner, user);

  const jobId = normalizePlacementText(getValByHeader(row, ['jobid', 'job id', 'job_id']));
  if (!jobId) return false;
  const matchingVacancies = (vacancyRows || []).filter(vacancy =>
    normalizePlacementText(getExactValByHeader(vacancy, ['jobid', 'job id', 'id'])) === jobId
  );
  if (!matchingVacancies.length) return false;
  const owners = matchingVacancies.map(vacancy => getPlacementTpoOwner(vacancy));
  // Legacy application rows without an owner can only inherit a Job ID owner
  // when every matching opening has a known owner and all belong to this TPO.
  return owners.every(owner => owner && placementOwnerMatchesUser(owner, user));
};
const canAccessTrackerApplication = (row, user, linkedStudent = null) => {
  if (isPlacementTrackerAdmin(user)) return true;
  if (isPlacementTrackerTpo(user)) return isOwnedPlacementApplication(row, user);
  const branch = getValByHeader(row, ['branch', 'sittingbranch']) || getValByHeader(linkedStudent, ['branch', 'sittingbranch']);
  return hasPlacementBranchAccess(branch, user);
};

exports.getDashboardStats = async (req, res) => {
  const { assignedBranchesArray, role, assignedCourse, department } = req.body;
  const placementUser = req.portalUser || { role, assignedBranchesArray, assignedCourse, department };
  const checkAccess = (rBranch, rCourse) => isPlacementTrackerAdmin(placementUser) || isPlacementTrackerTpo(placementUser)
    ? hasPlacementBranchAccess(rBranch, placementUser)
    : hasPlacementAccess(rBranch, rCourse, placementUser);

  let cache = getCache();
  if (!cache?.cacheUpdatedAt) {
    void refreshCache();
    return res.status(503).json({ success: false, message: 'Dashboard data is still syncing. Please retry shortly.' });
  }
  const placementRows = Array.isArray(cache.tpoLogs) ? cache.tpoLogs : [];
  let pendingApps = 0, activeVacs = 0;
  const clientRows = cache.clients || [];
  const totalCompanies = clientRows.reduce((count, row) => {
    const companyName = getValByHeader(row, ['companyname', 'company']).trim();
    return count + (companyName ? 1 : 0);
  }, 0);

  const placementCounts = calculateDashboardPlacementCounts(
    cache.students || [],
    placementRows,
    getValByHeader,
    // These headline KPIs are global for every signed-in dashboard. The API
    // returns only totals here; detailed student records remain role-scoped.
    () => true,
    () => true
  );
  const resolvePlacementLocation = createPlacementLocationResolver(getValByHeader, cache);
  const internationalPlacementCount = placementRows.filter(row =>
    normalizePlacementText(getValByHeader(row, ['status'])) === 'placed'
    && !isTpoActionLog(row, getValByHeader)
    && resolvePlacementLocation(row).isInternationalPlacement
  ).length;

  const studentByRoll = new Map();
  const studentsByName = new Map();
  (cache.students || []).forEach(student => {
    const roll = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const name = normalizePlacementText(getValByHeader(student, ['studentname', 'name']));
    if (roll && !studentByRoll.has(roll)) studentByRoll.set(roll, student);
    if (name) studentsByName.set(name, [...(studentsByName.get(name) || []), student]);
  });
  (cache.applications || []).forEach(row => {
    const name = getValByHeader(row, ['studentname', 'name', 'candidate']);
    const roll = getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']);
    const jobId = getValByHeader(row, ['jobid', 'job id']);
    const company = getValByHeader(row, ['companyname', 'company']);
    if (!name && !roll && !jobId && !company) return;

    const rollKey = normalizePlacementText(roll);
    const nameKey = normalizePlacementText(name);
    const nameMatches = nameKey ? studentsByName.get(nameKey) || [] : [];
    const student = (rollKey && studentByRoll.get(rollKey)) || (nameMatches.length === 1 ? nameMatches[0] : null);
    const branch = getValByHeader(row, ['branch', 'sittingbranch']) || getValByHeader(student, ['branch', 'sittingbranch']);
    const course = getValByHeader(row, ['course', 'program']) || getValByHeader(student, ['course', 'program']);
    if (!checkAccess(branch, course)) return;

    const status = normalizePlacementText(getValByHeader(row, ['status'])) || 'applied';
    if (status === 'applied' || status === 'pending') pendingApps++;
  });
  
  const todayStart = safeParseDate(formatIndiaDate(new Date()));

  (cache.vacancies || []).forEach(row => {
    const status = getValByHeader(row, ['status']).toLowerCase() || 'open';
    const lastDateStr = getValByHeader(row, ['lastdate']);
    let isExpired = false;

    if (lastDateStr) {
      const parsedDate = safeParseDate(lastDateStr);
      if (parsedDate && parsedDate < todayStart) isExpired = true;
    }

    if ((status.includes('open') || status.includes('yes')) && !isExpired && (isPlacementTrackerTpo(placementUser) || checkAccess('All', getValByHeader(row, ['course', 'program'])))) {
      activeVacs++;
    }
  });

  let eventsList = cache.events.filter(row => checkAccess(getValByHeader(row, ['branch', 'sittingbranch']), getValByHeader(row, ['course', 'assignedcourse'])))
    .slice(-8)
    .map(row => ({ title: getValByHeader(row, ['title']) || 'Event', date: formatIndiaDate(getValByHeader(row, ['date'])) || '', time: formatIndiaTime(getValByHeader(row, ['time'])) || '', type: getValByHeader(row, ['type', 'event']) || 'Placement Drive', location: getValByHeader(row, ['location', 'eventhappeningin']) || '' }));
  
  res.json({ 
    success: true, 
    stats: { 
      totalStudents: placementCounts.totalStudents,
      pendingApps, 
      // Count every canonical TPO_Log placement event. Repeated placements
      // count separately; edit-history snapshots do not.
      placed: placementCounts.placed,
      internationalPlacements: internationalPlacementCount,
      placementPending: placementCounts.placementPending,
      activeVacancies: activeVacs,
      totalCompanies
    }, 
    events: eventsList.reverse(),
    dataMeta: {
      placementSourceSheet: 'TPO_Log',
      placementSourceHealthy: cache.cacheSheetHealth?.tpoLogs === true,
      lastSuccessfulPlacementSyncAt: cache.cacheSheetUpdatedAt?.tpoLogs || ''
    }
  });
};

exports.getNotifications = async (req, res) => {
  const user = req.portalUser || {};
  const rows = (getCache()?.tpoLogs || []).map((row, index) => {
    const status = getValByHeader(row, ['status']).trim();
    const name = getValByHeader(row, ['studentname', 'name']).trim();
    const company = getValByHeader(row, ['companyname', 'company']).trim();
    const branch = getValByHeader(row, ['branch', 'sittingbranch']);
    const course = getValByHeader(row, ['course', 'program']);
    const owner = getPlacementTpoOwner(row);
    if (!status || (!name && !company) || isTpoActionLog(row, getValByHeader)) return null;

    const allowed = isPlacementTrackerAdmin(user)
      || (isPlacementTrackerTpo(user)
        ? placementOwnerMatchesUser(owner, user) || (!owner && hasPlacementBranchAccess(branch, user))
        : hasPlacementAccess(branch, course, user));
    if (!allowed) return null;

    const timestamp = getFirstNonEmptyValByHeader(row, ['timestamp', 'dateplaced', 'date', 'time']);
    const statusKey = status.toLowerCase();
    const type = statusKey.includes('placed') || statusKey.includes('offer')
      ? 'placement'
      : statusKey.includes('interview') ? 'interview'
        : statusKey.includes('reject') || statusKey.includes('hold') ? 'alert' : 'update';
    return {
      id: row.rowNumber || `placement-${index}`,
      sortOrder: Number(row.rowNumber) || index,
      type,
      title: type === 'placement' ? 'Placement confirmed' : type === 'interview' ? 'Interview update' : type === 'alert' ? 'Placement action needed' : 'Application updated',
      desc: `${name || 'A student'}'s status changed to ${status}${company ? ` at ${company}` : ''}.`,
      time: timestamp || 'Recently'
    };
  }).filter(Boolean);

  const requesterEmail = String(user.email || '').trim().toLowerCase();
  const notificationTimestamp = value => {
    const text = String(value || '').trim();
    const dayFirst = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[, T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (dayFirst) return new Date(Number(dayFirst[3]), Number(dayFirst[2]) - 1, Number(dayFirst[1]), Number(dayFirst[4] || 0), Number(dayFirst[5] || 0), Number(dayFirst[6] || 0)).getTime();
    const parsed = Date.parse(text);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const addDecisionNotifications = (requests, kind) => (requests || []).forEach((request, index) => {
    const requestedByEmail = String(getValByHeader(request, ['requestedbyemail']) || '').trim().toLowerCase();
    const status = String(getValByHeader(request, ['status']) || '').trim();
    if (!requesterEmail || requestedByEmail !== requesterEmail || !['approved', 'rejected'].includes(status.toLowerCase())) return;
    const requestId = String(getValByHeader(request, ['requestid']) || `row-${request.rowNumber || index}`).trim();
    const summary = String(getValByHeader(request, ['changesummary', 'targetsummary']) || 'your request').trim();
    const recordType = String(getValByHeader(request, ['recordtype']) || '').trim();
    const notes = String(getValByHeader(request, ['decisionnotes', 'executionmessage']) || '').trim();
    const time = String(getValByHeader(request, ['reviewedat']) || getValByHeader(request, ['requestedat']) || 'Recently').trim();
    const isApproved = status.toLowerCase() === 'approved';
    const isStudentEdit = kind === 'student-edit';
    rows.push({
      id: `${kind}:${requestId}:${status.toLowerCase()}`,
      sortOrder: notificationTimestamp(time) || Number(request.rowNumber) || index,
      type: 'approval',
      decision: isApproved ? 'Approved' : 'Rejected',
      title: isStudentEdit
        ? `Student detail edit ${isApproved ? 'approved' : 'rejected'}`
        : `${recordType || 'Record'} deletion ${isApproved ? 'approved' : 'rejected'}`,
      desc: `${summary}${notes ? ` · ${notes}` : ''}`,
      time
    });
  });
  const cache = getCache() || {};
  addDecisionNotifications(cache.studentEditRequests, 'student-edit');
  addDecisionNotifications(cache.tpoDeleteRequests, 'tpo-delete');

  if (useMysqlStudentDirectory()) {
    try {
      const mysqlNotifications = await mysqlStudentDirectory.listPortalNotifications(requesterEmail);
      rows.push(...mysqlNotifications.map((notification, index) => ({
        ...notification,
        sortOrder: notificationTimestamp(notification.time) || index,
      })));
    } catch (error) {
      console.warn('Could not add MySQL student detail decisions to TPO notifications:', error.message);
    }
  }

  if (useMysqlVacancyManagement() || useMysqlPlacementTracker()) {
    try {
      const result = await mysqlVacancyManagement.listDeleteRequests(user, {
        includeVacancies: useMysqlVacancyManagement(),
        includePlacements: useMysqlPlacementTracker(),
      });
      (result.requests || []).forEach((request, index) => {
        const requestedByEmail = String(request.requestedByEmail || '').trim().toLowerCase();
        const status = String(request.status || '').trim();
        if (!requesterEmail || requesterEmail !== requestedByEmail || !['approved', 'rejected'].includes(status.toLowerCase())) return;
        const isApproved = status.toLowerCase() === 'approved';
        const requestId = String(request.requestId || `mysql-row-${index}`);
        rows.push({
          id: `mysql-tpo-delete:${requestId}:${status.toLowerCase()}`,
          sortOrder: notificationTimestamp(request.reviewedAt || request.requestedAt || '') || index,
          type: 'approval',
          decision: isApproved ? 'Approved' : 'Rejected',
          title: `${request.recordType || 'Record'} deletion ${isApproved ? 'approved' : 'rejected'}`,
          desc: `${request.summary || 'Your deletion request'}${request.decisionNotes ? ` · ${request.decisionNotes}` : ''}`,
          time: request.reviewedAt || request.requestedAt || 'Recently'
        });
      });
    } catch (error) {
      console.warn('Could not add MySQL deletion decisions to TPO notifications:', error.message);
    }
  }

  rows.sort((a, b) => b.sortOrder - a.sortOrder);
  res.json({ success: true, notifications: rows.slice(0, 20).map(({ sortOrder, ...notification }) => notification) });
};

exports.getStudents = async (req, res) => {
  const { assignedBranchesArray, role, assignedCourse } = req.body;
  const placementUser = req.portalUser || { role, assignedBranchesArray, assignedCourse };
  const directoryRole = String(placementUser?.role || '').toUpperCase();
  const isGiftyPlacementLead = /gifty/i.test(`${placementUser?.name || ''} ${placementUser?.email || ''}`);
  const canViewStudentDirectoryDetails = String(placementUser?.accessType || '').toLowerCase() === 'superadmin'
    || directoryRole.includes('ADMIN')
    || ['GENERAL MANAGER', 'TECHNICAL HEAD', 'ZONAL PLACEMENT HEAD'].includes(directoryRole)
    || isGiftyPlacementLead
    || isPlacementTrackerTpo(placementUser);
  let cache = getCache();
  if (useMysqlStudentDirectory()) {
    const data = await mysqlStudentDirectory.loadDirectoryRows();
    const timestamp = new Date().toISOString();
    cache = {
      ...data,
      cacheUpdatedAt: timestamp,
      cacheSheetHealth: { students: true, tpoLogs: true },
      cacheSheetUpdatedAt: { students: timestamp, tpoLogs: timestamp },
    };
  } else if (!cache?.cacheUpdatedAt) {
    void refreshCache();
    return res.status(503).json({ success: false, message: 'Student data is still syncing. Please retry shortly.' });
  }
  if (!cache?.cacheUpdatedAt) return res.status(503).json({ success: false, message: 'Student data is still syncing. Please retry shortly.' });
  let students = []; let stats = { total: 0, pending: 0, notResponding: 0, noNeed: 0, branchCounts: {}, courseCounts: {} };
  const placementLogRows = Array.isArray(cache.tpoLogs) ? cache.tpoLogs : [];
  const canonicalTpoLogs = placementLogRows.filter(row => !/^(yes|true|1)$/i.test(getValByHeader(row, ['tpoactionlog'])));
  const placedRolls = new Set();
  const placedNameBranches = new Set();
  const studentRollCounts = new Map();
  (cache.students || []).forEach(row => {
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    if (roll) studentRollCounts.set(roll, (studentRollCounts.get(roll) || 0) + 1);
  });
  const ambiguousStudentRolls = new Set([...studentRollCounts].filter(([, count]) => count > 1).map(([roll]) => roll));
  placementLogRows.forEach(log => {
    if (isTpoActionLog(log, getValByHeader)) return;
    if (normalizePlacementText(getValByHeader(log, ['status'])) !== 'placed') return;
    const roll = normalizePlacementText(getValByHeader(log, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(log, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(log, ['branch', 'sittingbranch']));
    if (roll && !ambiguousStudentRolls.has(roll)) placedRolls.add(roll);
    else if (name && branch) placedNameBranches.add(`${name}|${branch}`);
  });
  const studentsByName = new Map();
  const studentsByRoll = new Map();
  (cache.students || []).forEach(row => {
    const key = normalizePlacementText(getValByHeader(row, ['name', 'studentname']));
    if (key) studentsByName.set(key, [...(studentsByName.get(key) || []), row]);
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    if (roll && !ambiguousStudentRolls.has(roll) && !studentsByRoll.has(roll)) studentsByRoll.set(roll, row);
  });
  const getStudentKey = row => {
    if (row?.sourceRecordOnly) return `source-row:${row.rowNumber}`;
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    return roll || `name:${normalizePlacementText(getValByHeader(row, ['name', 'studentname', 'candidate']))}`;
  };
  const placementHistoryByRoll = new Map();
  const placementHistoryByStudent = new Map();
  const addPlacementHistory = (index, key, item) => {
    if (!key) return;
    const entries = index.get(key) || [];
    entries.push(item);
    index.set(key, entries);
  };
  placementLogRows.forEach((record, index) => {
    if (isTpoActionLog(record, getValByHeader) || normalizePlacementText(getValByHeader(record, ['status'])) !== 'placed') return;
    const recordRoll = normalizePlacementText(getValByHeader(record, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const recordName = normalizePlacementText(getValByHeader(record, ['studentname', 'name']));
    const recordBranch = normalizePlacementText(getValByHeader(record, ['branch', 'sittingbranch']));
    let history = [];
    try {
      const rawHistory = getValByHeader(record, ['statushistory']);
      history = Array.isArray(rawHistory) ? rawHistory : rawHistory ? JSON.parse(rawHistory) : [];
    } catch { history = []; }
    const placedEvent = Array.isArray(history)
      ? [...history].reverse().find(entry => normalizePlacementText(entry?.status || entry?.newStatus) === 'placed')
      : null;
    const item = {
      id: `TPO_Log:${record.rowNumber || index + 2}`,
      company: getValByHeader(record, ['companyname', 'company']) || '',
      position: getValByHeader(record, ['position', 'role', 'jobtitle']) || '',
      tpoName: getValByHeader(record, ['placementofficer', 'tpo', 'tponame']) || '',
      isInternationalPlacement: /^(?:yes|true|1|international)$/i.test(String(getValByHeader(record, ['internationalplacement']) || '').trim()),
      placedAt: getValByHeader(record, ['dateplaced', 'placeddate', 'placementdate', 'placedat'])
        || placedEvent?.changedAt || placedEvent?.occurredAt || placedEvent?.date || placedEvent?.timestamp
        || getValByHeader(record, ['timestamp', 'date', 'time']) || '',
    };
    if (recordRoll) {
      addPlacementHistory(placementHistoryByRoll, recordRoll, item);
    }
    if (!recordName) return;
    const sameNameCandidates = (studentsByName.get(recordName) || []).filter(candidate => {
      const candidateBranch = normalizePlacementText(getValByHeader(candidate, ['branch', 'sittingbranch']));
      return !recordBranch || !candidateBranch || candidateBranch === recordBranch;
    });
    if (sameNameCandidates.length === 1) {
      const candidate = sameNameCandidates[0];
      const candidateRoll = normalizePlacementText(getValByHeader(candidate, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      if (!recordRoll || !candidateRoll) addPlacementHistory(placementHistoryByStudent, getStudentKey(candidate), item);
    }
  });
  const sortedPlacementHistory = history => [...(history || [])].sort((a, b) => String(b.placedAt || '').localeCompare(String(a.placedAt || '')));
  const getOpeningKey = row => {
    const company = normalizePlacementText(getValByHeader(row, ['companyname', 'company']));
    const position = normalizePlacementText(getValByHeader(row, ['position', 'role']));
    const jobId = normalizePlacementText(getValByHeader(row, ['jobid', 'job id']));
    if (jobId) return `job:${jobId}`;
    if (company && position) return `${company}|${position}`;
    return company || position ? `${company}|${position}` : '';
  };
  const historyStatuses = row => {
    const rawHistory = getValByHeader(row, ['statushistory']);
    let history = [];
    try { history = rawHistory ? JSON.parse(rawHistory) : []; } catch { history = []; }
    const statuses = (Array.isArray(history) ? history : []).map(entry => String(entry?.status || entry?.new_status || entry?.newStatus || ''));
    const currentStatus = getValByHeader(row, ['status']);
    if (currentStatus && normalizePlacementText(currentStatus) !== normalizePlacementText(statuses[statuses.length - 1])) statuses.push(currentStatus);
    return statuses;
  };
  const openingRecordsByStudent = new Map();
  const addOpeningRecord = (row, preferExisting = false) => {
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['name', 'studentname', 'candidate']));
    const matchedStudent = roll
      ? studentsByRoll.get(roll)
      : ((studentsByName.get(name) || []).length === 1 ? studentsByName.get(name)[0] : null);
    const identity = roll || (matchedStudent ? getStudentKey(matchedStudent) : (name ? `name:${name}` : ''));
    if (!identity) return;
    const openingKey = getOpeningKey(row);
    if (!openingKey) return;
    const records = openingRecordsByStudent.get(identity) || new Map();
    const current = records.get(openingKey);
    const incomingStatuses = historyStatuses(row);
    if (!current) records.set(openingKey, { row, statuses: incomingStatuses });
    else if (preferExisting) {
      const storedHistory = getValByHeader(row, ['statushistory']);
      let hasStoredHistory = false;
      try {
        const parsedHistory = JSON.parse(storedHistory || '[]');
        hasStoredHistory = Array.isArray(parsedHistory) && parsedHistory.length > 0;
      } catch { hasStoredHistory = false; }
      const statuses = hasStoredHistory ? incomingStatuses : [...current.statuses];
      const currentStatus = getValByHeader(row, ['status']);
      if (currentStatus && normalizePlacementText(currentStatus) !== normalizePlacementText(statuses[statuses.length - 1])) statuses.push(currentStatus);
      records.set(openingKey, { row, statuses });
    }
    openingRecordsByStudent.set(identity, records);
  };
  (cache.applications || []).forEach(row => addOpeningRecord(row));
  canonicalTpoLogs.forEach(row => addOpeningRecord(row, true));
  const placementMetricsFor = row => {
    const identity = getStudentKey(row);
    const records = openingRecordsByStudent.get(identity) || openingRecordsByStudent.get(`name:${normalizePlacementText(getValByHeader(row, ['name', 'studentname']))}`) || new Map();
    let interviewsAttended = 0;
    let interviewsNotAttended = 0;
    let offersRejected = 0;
    let openingsAttended = 0;
    let notResponding = false;
    records.forEach(recordEntry => {
      const record = recordEntry.row;
      const normalizedStatuses = recordEntry.statuses.map(status => normalizePlacementText(status));
      const statuses = normalizedStatuses.filter((status, index) => index === 0 || status !== normalizedStatuses[index - 1]);
      let attendedForOpening = false;
      statuses.forEach(status => {
        if (status.includes('interviewnotattended') || status.includes('didnotattend')) interviewsNotAttended++;
        else if (status.includes('interviewattended') || status === 'attended') {
          interviewsAttended++;
          attendedForOpening = true;
        }
        if (status.includes('offerrejected') || status.includes('studentrejectedoffer')) offersRejected++;
      });
      const currentStatus = normalizePlacementText(getValByHeader(record, ['status'])) || statuses[statuses.length - 1] || '';
      if (currentStatus.includes('noresponsefromstudent') || currentStatus.includes('notresponding')) notResponding = true;
      if (attendedForOpening) openingsAttended++;
    });
    return { openingsApplied: records.size, openingsAttended, interviewsAttended, interviewsNotAttended, offersRejected, notResponding };
  };
  const placementHistoryFor = row => {
    if (!canViewStudentDirectoryDetails) return undefined;
    if (row?.sourceRecordOnly) return [];
    const studentRoll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const indexed = studentRoll
      ? placementHistoryByRoll.get(studentRoll) || placementHistoryByStudent.get(getStudentKey(row))
      : placementHistoryByStudent.get(getStudentKey(row));
    return sortedPlacementHistory(indexed);
  };
  (cache.students || []).forEach(row => {
    const branch = getValByHeader(row, ['branch']) || 'Unknown';
    const course = getValByHeader(row, ['course']) || 'Unknown';

    if (hasPlacementBranchAccess(branch, placementUser)) {
      stats.total++;
      
      let pStatus = getFirstNonEmptyValByHeader(row, ['placementstatus', 'placementstatsu', 'placementstat']);
      const rollKey = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      const nameKey = normalizePlacementText(getValByHeader(row, ['name', 'studentname']));
      const logHasPlacedStatus = (rollKey && !ambiguousStudentRolls.has(rollKey) && placedRolls.has(rollKey))
        || (!rollKey && nameKey && placedNameBranches.has(`${nameKey}|${normalizePlacementText(branch)}`));
      if (logHasPlacedStatus) pStatus = 'Placed';
      const pLower = normalizePlacementText(pStatus);
      const coursePercentage = getValByHeader(row, ['coursepercentage']) || '';
      const metrics = placementMetricsFor(row);
      const isPlacementNeeded = isPlacementEligiblePending(pStatus, coursePercentage);
      const rawData = typeof row.toObject === 'function' ? row.toObject() : {};
      Object.keys(rawData).forEach(key => {
        if (/password|secret|token/i.test(String(key))) delete rawData[key];
      });
      if (!canViewStudentDirectoryDetails) {
        Object.keys(rawData).forEach(key => {
          if (/(?:talenzo|portal|user)?account.*creat|accountcreation/i.test(String(key).replace(/[^a-z0-9]/gi, ''))) delete rawData[key];
        });
      }

      if (pLower.includes('notresponding') || metrics.notResponding) stats.notResponding++;
      else if (pLower.includes('noneed')) stats.noNeed++;
      else if (isPlacementNeeded) stats.pending++;

      stats.branchCounts[branch] = (stats.branchCounts[branch] || 0) + 1;
      stats.courseCounts[course] = (stats.courseCounts[course] || 0) + 1;

      students.push({
        rowIdx: row.rowNumber, 
        studentId: isPlacementTrackerTpo(placementUser) && !row.sourceRecordOnly ? String(row.studentId || '') : '',
        canResetPassword: isPlacementTrackerTpo(placementUser) && (!useMysqlStudentDirectory() || Boolean(row.studentId && !row.sourceRecordOnly)),
        name: getValByHeader(row, ['name', 'studentname']) || '', 
        email: getValByHeader(row, ['mailid', 'email']) || '', 
        phone: getValByHeader(row, ['phone', 'contact']) || 'N/A', 
        roll: getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'roll']) || '', 
        branch: branch, 
        course: course, 
        photo: getValByHeader(row, ['profilephoto', 'photo']) || '', 
        qual: getValByHeader(row, ['qualification', 'qual']) || '', 
        stream: getValByHeader(row, ['stream']) || '', 
        status: getValByHeader(row, ['coursestatus', 'status(currently']) || 'N/A', 
        sourceRecordOnly: Boolean(row.sourceRecordOnly),
        resume: getValByHeader(row, ['resume', 'cv']) || '', 
        certificate: getValByHeader(row, ['certificate']) || '',
        vacOpen: getValByHeader(row, ['vacancyopen', 'vaccancyopen', 'vacancyaccess', 'placementportalaccess']) || 'No', 
        studyAccess: getValByHeader(row, ['studymaterialaccess']) || 'No', 
        examAccess: getValByHeader(row, ['technialexam', 'technicalexam']) || 'No', 
        placementStatus: pStatus,
        coursePercentage,
        courseStatus: getValByHeader(row, ['coursestatus', 'status(currently']) || 'N/A',
        placementMetrics: metrics,
        ...(canViewStudentDirectoryDetails ? {
          accountCreatedAt: row.accountCreatedAt
            || getValByHeader(row, ['talenzoaccountcreated', 'accountcreatedat', 'accountcreationdate', 'accountcreateddate', 'portalaccountcreatedat', 'useraccountcreatedat', 'timestamp'])
            || '',
          placementHistory: placementHistoryFor(row),
        } : {}),
        hasResume: Boolean(getValByHeader(row, ['resume', 'cv']) && !/^n\/?a$/i.test(getValByHeader(row, ['resume', 'cv']))),
        rawData
      });
    }
  });
  res.json({
    success: true,
    students: students.reverse(),
    stats,
    dataMeta: {
      source: useMysqlStudentDirectory() ? 'mysql' : 'google_sheets',
      sourceSheet: useMysqlStudentDirectory() ? 'student_profiles' : 'Data',
      placementStatusSourceSheet: useMysqlStudentDirectory() ? 'placement_tracker_records' : 'TPO_Log',
      placementStatusSourceRowCount: placementLogRows.length,
      sourceHealthy: cache.cacheSheetHealth?.students === true,
      placementStatusSourceHealthy: cache.cacheSheetHealth?.tpoLogs === true,
      lastRefreshAttemptAt: cache?.cacheUpdatedAt || '',
      lastSuccessfulSyncAt: cache.cacheSheetUpdatedAt?.students || '',
      lastSuccessfulPlacementStatusSyncAt: cache.cacheSheetUpdatedAt?.tpoLogs || ''
    }
  });
};

exports.resetStudentPassword = async (req, res) => {
  const user = req.portalUser || {};
  if (!isPlacementTrackerTpo(user)) {
    return res.status(403).json({ success: false, message: 'Only TPO accounts can reset student passwords.' });
  }
  const rowNumber = Number(req.body?.rowNumber);
  const studentId = String(req.body?.studentId || '').trim();
  if (!Number.isSafeInteger(rowNumber) || rowNumber < 2) {
    return res.status(400).json({ success: false, message: 'Refresh the student directory and select a valid student.' });
  }

  try {
    const directory = useMysqlStudentDirectory() ? await mysqlStudentDirectory.loadDirectoryRows({ skipCache: true }) : null;
    const cache = directory ? {
      ...directory,
      cacheUpdatedAt: new Date().toISOString(),
      cacheSheetHealth: { students: true },
    } : getCache();
    if (!cache?.cacheUpdatedAt || cache.cacheSheetHealth?.students !== true) {
      return res.status(503).json({ success: false, message: 'The student register is syncing. Retry after it finishes.' });
    }
    const student = (cache.students || []).find(row => Number(row.rowNumber) === rowNumber);
    if (!student || (useMysqlStudentDirectory() && String(student.studentId || '') !== studentId)) {
      return res.status(404).json({ success: false, message: 'This student record changed. Refresh the directory and try again.' });
    }
    const branch = getValByHeader(student, ['branch', 'sittingbranch']);
    const course = getValByHeader(student, ['course', 'program']);
    if (!hasPlacementAccess(branch, course, user)) {
      return res.status(403).json({ success: false, message: 'This student is outside your assigned branch or course.' });
    }
    const email = String(getValByHeader(student, ['mailid', 'email', 'studentemail']) || '').trim().toLowerCase();
    if (!email) return res.status(409).json({ success: false, message: 'This student has no email address linked to a portal account.' });

    const temporaryPassword = 'STUDENT@IPCS';
    if (!mysqlPool.isEnabled()) {
      return res.status(503).json({ success: false, message: 'Student password reset requires the shared MySQL account database.' });
    }
    if (usesSheetTables()) {
      await MysqlSheetArchiveService.resetStudentPassword(email, temporaryPassword);
      return res.json({ success: true, message: 'Password reset to STUDENT@IPCS. Ask the student to sign in and change it in Settings.' });
    }
    // In normalized MySQL mode, resolve the same canonical account used by
    // student sign-in. Archive mode uses Data.Password above.
    const linkedStudents = await mysqlStudentDirectory.lookupStudent({ email });
    if (linkedStudents.length !== 1) {
      return res.status(409).json({
        success: false,
        message: linkedStudents.length
          ? 'More than one MySQL student account uses this email. Correct the duplicate before resetting the password.'
          : 'This student has no linked MySQL portal login account.',
      });
    }
    const linkedStudent = linkedStudents[0];
    if (studentId && studentId !== linkedStudent.studentId) {
      return res.status(409).json({ success: false, message: 'This student account changed. Refresh the directory and try again.' });
    }
    if (!hasPlacementAccess(linkedStudent.branch || branch, linkedStudent.course || course, user)) {
      return res.status(403).json({ success: false, message: 'This student is outside your assigned branch or course.' });
    }
    await mysqlStudentDirectory.resetStudentPassword({
      studentId: linkedStudent.studentId,
      rowNumber,
      actor: user,
      password: temporaryPassword,
      requestId: req.portalAuditRequestId,
    });
    return res.json({ success: true, message: 'Password reset to STUDENT@IPCS. Ask the student to sign in and change it in Settings.' });
  } catch (error) {
    console.error('[TPO STUDENT PASSWORD RESET] Failed:', error.message);
    return res.status(error.status || 503).json({ success: false, message: error.status ? error.message : 'The password could not be reset. Please retry shortly.' });
  }
};

exports.lookupTpoStudent = async (req, res) => {
  const user = req.portalUser || {};
  if (!isPlacementTrackerAdmin(user) && !isPlacementTrackerTpo(user)) {
    return res.status(403).json({ success: false, message: 'Student lookup is available to placement officers only.' });
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  if (Boolean(email) === Boolean(phone)) {
    return res.status(400).json({ success: false, message: 'Enter either a student email or phone number.' });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(422).json({ success: false, message: 'Enter a valid student email address.' });
  }
  if (phone && phoneDigits.length < 10) {
    return res.status(422).json({ success: false, message: 'Enter at least 10 digits to look up a phone number.' });
  }

  try {
    let studentRows = [];
    if (useMysqlStudentDirectory()) {
      const directory = await mysqlStudentDirectory.loadDirectoryRows({ skipCache: true });
      studentRows = directory?.students || [];
    } else {
      let cache = getCache();
      if (!cache) {
        await refreshCache();
        cache = getCache();
      }
      if (cache?.cacheSheetHealth?.students !== true) {
        return res.status(503).json({ success: false, message: 'The student register is syncing. You can enter the details manually or retry the lookup shortly.' });
      }
      studentRows = cache?.students || [];
    }

    const cleanValue = value => {
      const text = String(value || '').trim();
      return /^(?:n\/?a|none|null|unknown|undefined)$/i.test(text) ? '' : text;
    };
    const matchesPhone = value => {
      const candidateDigits = String(value || '').replace(/\D/g, '');
      return candidateDigits && (candidateDigits === phoneDigits || (
        candidateDigits.length >= 10 && phoneDigits.length >= 10 &&
        candidateDigits.slice(-10) === phoneDigits.slice(-10)
      ));
    };
    const matches = studentRows.filter(row => {
      const rowEmail = String(getValByHeader(row, ['mailid', 'email', 'studentemail']) || '').trim().toLowerCase();
      const rowPhone = getValByHeader(row, ['phone', 'contact', 'mobilenumber']);
      const matchesIdentifier = email ? rowEmail === email : matchesPhone(rowPhone);
      if (!matchesIdentifier) return false;
      const branch = getValByHeader(row, ['branch', 'sittingbranch']);
      const course = getValByHeader(row, ['course', 'program']);
      return hasPlacementAccess(branch, course, user);
    }).map(row => ({
      name: cleanValue(getValByHeader(row, ['name', 'studentname'])),
      email: cleanValue(getValByHeader(row, ['mailid', 'email', 'studentemail'])),
      phone: cleanValue(getValByHeader(row, ['phone', 'contact', 'mobilenumber'])),
      roll: cleanValue(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'])),
      course: cleanValue(getValByHeader(row, ['course', 'program'])),
      branch: cleanValue(getValByHeader(row, ['branch', 'sittingbranch'])),
      resume: cleanValue(getValByHeader(row, ['resumelink', 'resumeurl', 'cvlink', 'resume', 'cv']))
    }));

    return res.json({ success: true, matches: matches.slice(0, 10), totalMatches: matches.length });
  } catch (error) {
    console.error('TPO student lookup failed:', error.message);
    return res.status(503).json({ success: false, message: 'The student register could not be checked. You can enter the details manually.' });
  }
};

exports.updateStudent = async (req, res) => {
  const { rowNumber, vacOpen, placementStatus, studyAccess, examAccess, courseStatus, coursePercentage } = req.body || {};
  const internationalPlacement = req.body?.isInternationalPlacement === undefined
    ? '' : normalizeInternationalPlacementFlag(req.body.isInternationalPlacement);
  const rowIndex = Number(rowNumber);
  const user = req.portalUser;
  const role = String(user?.role || '').toUpperCase();
  const isAdmin = user?.accessType === 'superadmin' || ['SYSTEM ADMIN', 'GENERAL MANAGER', 'ZONAL PLACEMENT HEAD', 'TECHNICAL HEAD'].includes(role);
  const isPlacementEditor = isAdmin || isPlacementTrackerTpo(user) || isCentralPlacementTeam(user);
  const isTechnicalLead = /TECH(?:NICAL)?\s+LEAD/.test(role) || /(^|[^A-Z0-9])TL([^A-Z0-9]|$)/.test(role);
  const isRth = /(^|[^A-Z0-9])RTH([^A-Z0-9]|$)/.test(role) || role === 'REGIONAL TECHNICAL HEAD';
  const isTth = /(^|[^A-Z0-9])TTH([^A-Z0-9]|$)/.test(role) || role === 'TERRITORY TECHNICAL HEAD';
  const isTrainer = role.includes('TRAINER') && (!String(user?.department || '').trim() || String(user.department).toUpperCase() === 'ACADEMIC');
  const isAcademicEditor = isAdmin || isRth || isTth || isTrainer || isTechnicalLead;
  if (!Number.isInteger(rowIndex) || rowIndex < 2) return res.status(400).json({ success: false, message: 'A valid student record is required.' });
  if (!isPlacementEditor && !isAcademicEditor) return res.status(403).json({ success: false, message: 'Your role cannot update this student record.' });
  if (studyAccess !== undefined && !['yes', 'no'].includes(String(studyAccess).toLowerCase())) return res.status(400).json({ success: false, message: 'Study access must be Yes or No.' });
  if (examAccess !== undefined && !['yes', 'no'].includes(String(examAccess).toLowerCase())) return res.status(400).json({ success: false, message: 'Technical exam access must be Yes or No.' });
  if (vacOpen !== undefined && !['yes', 'no'].includes(String(vacOpen).toLowerCase())) return res.status(400).json({ success: false, message: 'Vacancy access must be Yes or No.' });
  try {
    const cache = getCache();
    const cacheAgeMs = Date.now() - Date.parse(cache?.cacheUpdatedAt || '');
    if (cache?.cacheSheetHealth?.students !== true || !Number.isFinite(cacheAgeMs) || cacheAgeMs > 5 * 60 * 1000) {
      return res.status(503).json({ success: false, message: 'The student register is refreshing. Please reload the student list and try again in a moment.' });
    }
    const stuSheet = doc.sheetsByTitle["Data"];
    if (!stuSheet) return res.status(503).json({ success: false, message: 'Student register is unavailable.' });
    const cachedStudent = (cache.students || []).find(row => Number(row.rowNumber) === rowIndex);
    const rows = cachedStudent ? [cachedStudent] : [];
    if (rows.length > 0) {
      let confirmedVacancyAccess = '';
      const previousPlacementStatus = getValByHeader(rows[0], ['placementstatus', 'placementstat']);
      let alreadyPlacedInLog = false;
      const isRequestedAsPlaced = normalizePlacementText(placementStatus) === 'placed';
      if (isPlacementEditor && isRequestedAsPlaced
        && normalizePlacementText(previousPlacementStatus) !== 'placed') {
        const studentRoll = normalizePlacementText(getValByHeader(rows[0], ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
        const studentName = normalizePlacementText(getValByHeader(rows[0], ['name', 'studentname']));
        const studentBranchKey = normalizePlacementText(getValByHeader(rows[0], ['branch', 'branchname', 'sittingbranch'])).replace(/branch/g, '');
        const unusableRolls = new Set(['noroll', 'norollnumber', 'na', 'none', 'null', 'unknown', 'notavailable', '0']);
        const usableStudentRoll = studentRoll && !unusableRolls.has(studentRoll) ? studentRoll : '';
        if (cache.cacheSheetHealth?.tpoLogs !== true) {
          return res.status(503).json({ success: false, message: 'Placement history is refreshing. Please try marking this student as placed again in a moment.' });
        }
        const existingLogs = cache.tpoLogs || [];
        alreadyPlacedInLog = existingLogs.some(log => {
          if (isTpoActionLog(log, getValByHeader) || normalizePlacementText(getValByHeader(log, ['status'])) !== 'placed') return false;
          const logRoll = normalizePlacementText(getValByHeader(log, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
          if (usableStudentRoll && logRoll) return usableStudentRoll === logRoll;
          const logName = normalizePlacementText(getValByHeader(log, ['studentname', 'name']));
          const logBranch = normalizePlacementText(getValByHeader(log, ['branch', 'branchname', 'sittingbranch'])).replace(/branch/g, '');
          return Boolean(studentName && studentName === logName && studentBranchKey && studentBranchKey === logBranch);
        });
      }
      const isNewPlacement = isPlacementEditor && isRequestedAsPlaced
        && normalizePlacementText(previousPlacementStatus) !== 'placed' && !alreadyPlacedInLog;
      if (isNewPlacement && !internationalPlacement) {
        return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before marking the student Placed.' });
      }
      const studentBranch = getValByHeader(rows[0], ['branch']) || '';
      const studentCourse = getValByHeader(rows[0], ['course']) || '';
      const canEditBranchStudent = isPlacementTrackerTpo(user) || isPlacementTrackerAdmin(user)
        ? hasPlacementBranchAccess(studentBranch, user)
        : hasPlacementAccess(studentBranch, studentCourse, user);
      if (!canEditBranchStudent) {
        return res.status(403).json({ success: false, message: 'This student is outside your branch or course assignment.' });
      }
      const headers = stuSheet.headerValues.map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const updateObj = {};
      
      const getRealHeader = (searchStrs) => {
        for (let s of searchStrs) {
          const clean = normalizePlacementHeader(s);
          let index = headers.indexOf(clean);
          if (index === -1) index = headers.findIndex(header => clean.length > 5 && header.includes(clean));
          if (index !== -1) return stuSheet.headerValues[index];
        }
        return null;
      };

      const getOldVal = (hName) => {
        const idx = stuSheet.headerValues.indexOf(hName);
        if (idx === -1) return '';
        return rows[0]._rawData[idx] ? rows[0]._rawData[idx].toString().trim() : '';
      };

      const vH = getRealHeader(['vacancyopen', 'vaccancyopen', 'vacancyaccess', 'placementportalaccess']); 
      if (isPlacementEditor && vacOpen !== undefined && !vH) {
        return res.status(503).json({ success: false, message: 'The student register has no Vacancy Open access column. The access change was not saved.' });
      }
      let oldVacOpen = vH ? getOldVal(vH).toLowerCase() : '';
      if(isPlacementEditor && vH && vacOpen !== undefined) updateObj[vH] = vacOpen;
      
      const pH = getRealHeader(['placementstatus', 'placementstat', 'placementstatsu']);
      if (isPlacementEditor && pH && typeof placementStatus === 'string' && placementStatus.trim()) updateObj[pH] = placementStatus.trim();
      const sH = getRealHeader(['studymaterialaccess']); if(isAcademicEditor && sH && studyAccess !== undefined) updateObj[sH] = studyAccess;
      const eH = getRealHeader(['technicalexam', 'technialexam']); if(isAcademicEditor && eH && examAccess !== undefined) updateObj[eH] = examAccess;
      
      const cPercH = getRealHeader(['coursepercentage']);
      if (isAcademicEditor && cPercH && coursePercentage !== undefined) updateObj[cPercH] = coursePercentage;

      const cStatusH = getRealHeader(['coursestatus', 'status(currently']); 
      if (isAcademicEditor && cStatusH) {
        if (coursePercentage === '100% completed' || coursePercentage === '100%') {
          updateObj[cStatusH] = 'Completed Course';
        } else if (courseStatus !== undefined) {
          updateObj[cStatusH] = courseStatus;
        }
      }

      if (Object.keys(updateObj).length === 0) return res.status(400).json({ success: false, message: 'No permitted student fields were provided.' });
      await updateCachedSheetRow(stuSheet, rows[0], updateObj);
      if (isPlacementEditor && vacOpen !== undefined) {
        confirmedVacancyAccess = String(getValByHeader(rows[0], ['vacancyopen', 'vaccancyopen', 'vacancyaccess', 'placementportalaccess']) || '').trim();
        if (confirmedVacancyAccess.toLowerCase() !== String(vacOpen).trim().toLowerCase()) {
          return res.status(502).json({ success: false, message: 'The vacancy access update could not be confirmed in the student register. Please reload before trying again.' });
        }
      }
      let placedSheetWarning = '';
      // TPO_Log and Placed_Students are placement-event records. A directory
      // status such as Pending or Not Responding belongs in Data only; sending
      // it through the placement sync would overwrite a real placement row.
      if (isNewPlacement) {
        placedSheetWarning = await syncPositivePlacement({
          name: getValByHeader(rows[0], ['name', 'studentname']),
          phone: getValByHeader(rows[0], ['phone', 'contact', 'mobilenumber']),
          email: getValByHeader(rows[0], ['mailid', 'email', 'studentemail']),
          roll: getValByHeader(rows[0], ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']),
          course: studentCourse,
          branch: studentBranch,
          qual: getValByHeader(rows[0], ['qualification', 'qual']),
          resume: getValByHeader(rows[0], ['resume', 'cv']),
          jobId: getValByHeader(rows[0], ['jobid']),
          company: getValByHeader(rows[0], ['companyname', 'company']),
          position: getValByHeader(rows[0], ['position', 'role']),
          placementOfficer: isPlacementTrackerTpo(user)
            ? user?.name || user?.email || ''
            : getValByHeader(rows[0], ['placementofficer', 'tpo', 'tponame']) || '',
          status: placementStatus.trim(),
          internationalPlacement,
          joiningStatus: getValByHeader(rows[0], ['joiningstatus']),
          remarks: getValByHeader(rows[0], ['remarks']),
          datePlaced: getValByHeader(rows[0], ['dateplaced']),
          packageLpa: getValByHeader(rows[0], ['package', 'packagelpa']),
          sourceSheet: 'Data',
          sourceRow: rows[0].rowNumber
        });
      }

      if (vacOpen && vacOpen.toString().toLowerCase() === 'yes' && oldVacOpen !== 'yes') {
         let sName = getValByHeader(rows[0], ['name', 'studentname']) || 'Student';
         let sEmail = getValByHeader(rows[0], ['mailid', 'email']);

         if (sEmail) {
            const refId = Math.floor(10000 + Math.random() * 90000); 
            const html = `
              <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
                <div style="background-color: #0f1523; padding: 20px; text-align: center; border-bottom: 4px solid #8b5cf6;">
                  <h2 style="color: #ffffff; margin: 0;">PORTAL ACCESS GRANTED!</h2>
                </div>
                <div style="padding: 30px; background-color: #ffffff;">
                  <p style="font-size: 16px; margin-top: 0;">Dear <b>${sName}</b>,</p>
                  <p style="font-size: 15px; line-height: 1.6; color: #475569;">Congratulations! Your trainer has confirmed your exceptional performance.</p>
                  <p style="font-size: 15px; line-height: 1.6; color: #475569;"><b>Your placement portal access is now fully active.</b> You can now browse active vacancies and apply directly for job openings.</p>
                  <div style="text-align: center; margin: 35px 0;">
                    <a href="https://ipcstalenzo.com" style="background-color: #0284c7; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 6px; font-size: 16px; display: inline-block;">Access Placement Portal</a>
                  </div>
                  <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">
                    <p style="margin: 0 0 5px 0;">Regards,</p>
                    <p style="margin: 0 0 2px 0; font-weight: bold; color: #0f1523; font-size: 14px;">IPCS Placement Cell</p>
                  </div>
                </div>
              </div>
            `;
            sendMailAndLog({ from: `"IPCS Placement Cell" <${process.env.EMAIL_USER}>`, to: sEmail, subject: `Welcome to IPCS Placements! Your Profile is Active [Ref: ${refId}]`, html: html }, { name: sName, email: sEmail, type: 'Course Completion Welcome', category: 'placement', portalUser: user })
              .catch(error => console.error('Student welcome email failed:', error.message));
         }
      }

      // Ordinary access and profile edits already update the live cache row
      // above. Avoid a full multi-sheet Google read after every UI save; only
      // force a refresh when the placement event also wrote dependent records.
      if (isNewPlacement) void refreshCache();
      res.json({ success: true, message: "Student record updated!", warning: placedSheetWarning, ...(vacOpen !== undefined ? { vacancyAccess: confirmedVacancyAccess } : {}) });
    } else { res.status(404).json({ success: false, message: "Row not found." }); }
  } catch (error) {
    const isSheetsQuotaError = String(error?.code || '') === '429'
      || Number(error?.response?.status) === 429
      || /quota exceeded|too many requests/i.test(String(error?.message || ''));
    if (isSheetsQuotaError) {
      console.error('[STUDENT UPDATE] Google Sheets quota was reached while saving a student record:', error.message);
      return res.status(503).json({ success: false, message: 'Google Sheets is temporarily busy. Wait a minute, reload the student list, and try again. The change was not confirmed.' });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

const normalizePlacementHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const ensurePlacementHeaders = async (sheet, titles) => {
  if (!Array.isArray(sheet._headerValues) || !sheet._headerValues.length) await sheet.loadHeaderRow();
  let headers = [...(sheet.headerValues || [])];
  const missing = titles.filter(title => !headers.some(header => normalizePlacementHeader(header) === normalizePlacementHeader(title)));
  if (missing.length && !usesSheetTables()) {
    const requiredColumns = headers.length + missing.length;
    if ((Number(sheet.columnCount) || 0) < requiredColumns) await sheet.resize({ columnCount: requiredColumns });
    headers = [...headers, ...missing];
    await sheet.setHeaderRow(headers);
    sheet._headerValues = headers;
  }
  return [...(sheet.headerValues || [])];
};

const cachedRequestRow = (sheet, rowNumber, values) => {
  const headers = sheet?.headerValues || [];
  const rawData = headers.map(header => String(values?.[header] ?? ''));
  return {
    _worksheet: sheet,
    _rawData: rawData,
    rowNumber: Number(rowNumber),
    get(header) {
      const index = headers.indexOf(header);
      return index < 0 ? undefined : rawData[index] ?? '';
    },
    toObject() { return Object.fromEntries(headers.map((header, index) => [header, rawData[index] ?? '']).filter(([header]) => Boolean(header))); }
  };
};

const upsertRequestCacheRow = (field, sheet, rowNumber, values) => {
  const cache = getCache();
  if (!cache || !sheet || !Number.isInteger(Number(rowNumber))) return;
  const rows = Array.isArray(cache[field]) ? cache[field] : [];
  const existing = rows.find(item => Number(item?.rowNumber) === Number(rowNumber));
  const next = cachedRequestRow(sheet, rowNumber, values);
  if (existing) {
    existing._worksheet = sheet;
    existing._rawData = next._rawData;
  } else {
    cache[field] = [...rows, next];
  }
};

const findPlacementHeader = (headers, aliases) => {
  const normalized = (headers || []).map(header => ({ header, key: normalizePlacementHeader(header) }));
  for (const alias of aliases) {
    const key = normalizePlacementHeader(alias);
    const exact = normalized.find(item => item.key === key);
    if (exact) return exact.header;
  }
  for (const alias of aliases) {
    const key = normalizePlacementHeader(alias);
    const partial = normalized.find(item => key.length >= 6 && item.key.includes(key));
    if (partial) return partial.header;
  }
  return '';
};

const mapPlacementRowData = (sheet, values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [findPlacementHeader(sheet.headerValues || [], [key]) || key, value]));

const appendPlacementAudit = async event => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle[PLACEMENT_AUDIT_SHEET];
  if (!sheet) sheet = await doc.addSheet({ title: PLACEMENT_AUDIT_SHEET, headerValues: PLACEMENT_AUDIT_HEADERS });
  await ensurePlacementHeaders(sheet, PLACEMENT_AUDIT_HEADERS);
  const saved = await sheet.addRow(event);
  const changedFields = String(event.Details || '').split(/\r?\n/).map(line => line.split(':')[0].trim()).filter(Boolean);
  logPortalAuditEvent({
    eventId: event['Event ID'],
    actor: { name: event['Actor Name'], email: event['Actor Email'], role: event['Actor Role'] },
    actorType: 'Human',
    source: 'Placement workflow',
    action: event.Action || 'Placement updated',
    resource: 'Placement',
    result: event['New Status'] === 'Delete pending' ? 'Pending' : 'Success',
    details: {
      placementAuditEventId: event['Event ID'],
      previousStatus: event['Previous Status'],
      newStatus: event['New Status'],
      entrySource: event['Entry Source'],
      changedFields
    }
  });
  return saved;
};

const isTpoDeleteApprover = user => String(user?.email || '').trim().toLowerCase() === TPO_DELETE_APPROVER_EMAIL;
const safeSheetText = (value, limit = 2000) => {
  const text = String(value ?? '').trim().slice(0, limit);
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
};

const ensureTpoDeleteRequestSheet = async () => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle[TPO_DELETE_REQUEST_SHEET];
  if (!sheet) sheet = await doc.addSheet({ title: TPO_DELETE_REQUEST_SHEET, headerValues: TPO_DELETE_REQUEST_HEADERS });
  await ensurePlacementHeaders(sheet, TPO_DELETE_REQUEST_HEADERS);
  return sheet;
};

const ensureStudentEditRequestSheet = async () => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle[STUDENT_EDIT_REQUEST_SHEET];
  if (!sheet) sheet = await doc.addSheet({ title: STUDENT_EDIT_REQUEST_SHEET, headerValues: STUDENT_EDIT_REQUEST_HEADERS });
  await ensurePlacementHeaders(sheet, STUDENT_EDIT_REQUEST_HEADERS);
  return sheet;
};

const serializeStudentEditRequest = row => {
  const get = name => String(row.get(name) ?? '').trim();
  const parseObject = value => {
    try {
      const parsed = JSON.parse(value || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch { return {}; }
  };
  return {
    requestId: get('Request ID'),
    status: get('Status'),
    requestedAt: get('Requested At'),
    requestedByName: get('Requested By Name'),
    requestedByEmail: get('Requested By Email'),
    requestedByRole: get('Requested By Role'),
    studentRowNumber: Number(get('Student Row Number')),
    studentRollNumber: get('Student Roll Number'),
    studentName: get('Student Name'),
    studentBranch: get('Student Branch'),
    changeSummary: get('Change Summary'),
    originalData: parseObject(get('Original Data JSON')),
    proposedData: parseObject(get('Proposed Data JSON')),
    reviewedByName: get('Reviewed By Name'),
    reviewedByEmail: get('Reviewed By Email'),
    reviewedAt: get('Reviewed At'),
    decisionNotes: get('Decision Notes'),
    executionMessage: get('Execution Message'),
    rowNumber: Number(row.rowNumber)
  };
};

const createTpoDeleteRequest = async ({ requester, recordType, targetId, targetRowNumber = '', summary, snapshot, reason }) => {
  const sheet = await ensureTpoDeleteRequestSheet();
  const requestId = `DEL-${randomBytes(12).toString('hex').toUpperCase()}`;
  const requestedAt = formatIndiaTimestamp();
  const cleanReason = safeSheetText(reason, 500);
  const values = {
    'Request ID': requestId,
    Status: 'Pending',
    'Record Type': recordType,
    'Requested At': requestedAt,
    'Requested By Name': safeSheetText(requester?.name, 160),
    'Requested By Email': safeSheetText(requester?.email, 254),
    'Requested By Role': safeSheetText(requester?.role, 100),
    'Target ID': safeSheetText(targetId, 200),
    'Target Row Number': targetRowNumber,
    'Target Summary': safeSheetText(summary, 500),
    'Target Snapshot': JSON.stringify(snapshot || {}),
    Reason: cleanReason,
    'Reviewed By Name': '',
    'Reviewed By Email': '',
    'Reviewed At': '',
    'Decision Notes': '',
    'Execution Message': ''
  };
  const savedRow = await sheet.addRow(values);
  upsertRequestCacheRow('tpoDeleteRequests', sheet, Number(savedRow?.rowNumber), values);
  logPortalAuditEvent({
    requestId,
    actor: { name: requester?.name, email: requester?.email, role: requester?.role },
    actorType: 'Human',
    source: 'Deletion approval workflow',
    action: 'Deletion approval requested',
    resource: recordType,
    result: 'Pending',
    details: { requestId, targetId, targetRowNumber, summary, reason: cleanReason }
  });
  return { requestId, requestedAt };
};

const serializeTpoDeleteRequest = row => {
  const get = name => String(row.get(name) ?? '').trim();
  let target = {};
  try { target = JSON.parse(get('Target Snapshot') || '{}'); } catch { /* Keep a malformed snapshot visible as an empty target. */ }
  return {
    requestId: get('Request ID'),
    status: get('Status'),
    recordType: get('Record Type'),
    requestedAt: get('Requested At'),
    requestedByName: get('Requested By Name'),
    requestedByEmail: get('Requested By Email'),
    requestedByRole: get('Requested By Role'),
    targetId: get('Target ID'),
    targetRowNumber: get('Target Row Number'),
    summary: get('Target Summary'),
    target,
    reason: get('Reason'),
    reviewedByName: get('Reviewed By Name'),
    reviewedByEmail: get('Reviewed By Email'),
    reviewedAt: get('Reviewed At'),
    decisionNotes: get('Decision Notes'),
    executionMessage: get('Execution Message'),
    rowNumber: Number(row.rowNumber)
  };
};

const placementAuditChanges = fields => (fields || [])
  .filter(([, before, after]) => String(before ?? '').trim() !== String(after ?? '').trim())
  .map(([label, before, after]) => `${label}: ${String(before || '—').trim()} → ${String(after || '—').trim()}`);

const placementColumnName = value => {
  let column = Number(value) + 1;
  let name = '';
  while (column > 0) {
    const remainder = (column - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    column = Math.floor((column - 1) / 26);
  }
  return name;
};

const updateCachedSheetRow = async (sheet, row, updates) => {
  const rowNumber = Number(row?.rowNumber);
  const headers = sheet.headerValues || [];
  if (!Number.isInteger(rowNumber) || rowNumber < 2 || !headers.length) throw new Error('The cached sheet row is not ready for an update. Refresh the portal and try again.');
  if (usesSheetTables()) {
    let writableRow = row;
    if (typeof writableRow.save !== 'function') {
      if (typeof sheet.getRows !== 'function') throw new Error(`The MySQL row for ${sheet.title} cannot be reloaded for saving.`);
      const liveRows = await sheet.getRows({ offset: rowNumber - 2, limit: 1 });
      writableRow = liveRows.find(item => Number(item?.rowNumber) === rowNumber) || liveRows[0];
      if (!writableRow || typeof writableRow.save !== 'function') throw new Error(`The MySQL row for ${sheet.title} cannot be reloaded for saving.`);

      if (normalizePlacementHeader(sheet.title) === 'data') {
        const sameField = aliases => {
          const cachedValue = normalizePlacementText(getValByHeader(row, aliases));
          const liveValue = normalizePlacementText(getValByHeader(writableRow, aliases));
          return cachedValue && liveValue ? cachedValue === liveValue : null;
        };
        const identityChecks = [
          ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'],
          ['mailid', 'email', 'studentemail'],
          ['contact', 'phone', 'phoneno', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber', 'studentphone']
        ].map(sameField).filter(result => result !== null);
        const identityMatches = identityChecks.length
          ? identityChecks.includes(true)
          : sameField(['name', 'studentname', 'nameofstudent']) === true
            && (sameField(['branch', 'branchname', 'sittingbranch']) !== false);
        if (!identityMatches) throw new Error('The student row changed while the directory was open. Refresh the directory and try again.');
      }
    }

    let updated = 0;
    Object.entries(updates).forEach(([key, value]) => {
      const index = headers.findIndex(header => normalizePlacementHeader(header) === normalizePlacementHeader(key));
      if (index < 0) return;
      writableRow._rawData[index] = String(value ?? '');
      updated += 1;
    });
    if (!updated) throw new Error(`No matching columns were found to update in MySQL table ${sheet.title}.`);
    await writableRow.save();
    if (writableRow !== row && Array.isArray(writableRow._rawData)) row._rawData = [...writableRow._rawData];
    return row;
  }
  const data = Object.entries(updates).flatMap(([key, value]) => {
    const index = headers.findIndex(header => normalizePlacementHeader(header) === normalizePlacementHeader(key));
    return index < 0 ? [] : [{
      range: `'${String(sheet.title).replace(/'/g, "''")}'!${placementColumnName(index)}${rowNumber}`,
      values: [[value ?? '']]
    }];
  });
  if (!data.length) throw new Error(`No matching columns were found to update in ${sheet.title}.`);
  await google.sheets({ version: 'v4', auth: serviceAccountAuth }).spreadsheets.values.batchUpdate({
    spreadsheetId: getSpreadsheetIdForSheetName(sheet.title),
    requestBody: { valueInputOption: 'USER_ENTERED', data }
  });
  if (Array.isArray(row._rawData)) {
    Object.entries(updates).forEach(([key, value]) => {
      const index = headers.findIndex(header => normalizePlacementHeader(header) === normalizePlacementHeader(key));
      if (index >= 0) row._rawData[index] = String(value ?? '');
    });
  }
  return row;
};

const addRowToCache = (field, row) => {
  const cache = getCache();
  if (cache && row && Number.isInteger(Number(row.rowNumber))) {
    const rows = cache[field] || [];
    if (!rows.some(existing => Number(existing.rowNumber) === Number(row.rowNumber))) cache[field] = [...rows, row];
  }
};

const updateCachedRowData = (field, rowNumber, updates) => {
  const row = (getCache()?.[field] || []).find(item => Number(item?.rowNumber) === Number(rowNumber));
  const headers = row?._worksheet?.headerValues || [];
  if (!row || !Array.isArray(row._rawData) || !headers.length) return;
  Object.entries(updates || {}).forEach(([key, value]) => {
    const index = headers.findIndex(header => normalizePlacementHeader(header) === normalizePlacementHeader(key));
    if (index >= 0) row._rawData[index] = String(value ?? '');
  });
};

const addCachedAccountRow = (sheetName, sheet, row, values) => {
  const cache = getCache();
  const field = sheetName === 'Contact' ? 'contacts' : 'users';
  const rowNumber = Number(row?.rowNumber);
  const headers = sheet?.headerValues || [];
  if (!cache || !Number.isInteger(rowNumber) || rowNumber < 2 || !headers.length) return;
  const cachedRow = {
    _worksheet: sheet,
    _rawData: headers.map(header => String(values?.[header] ?? '')),
    rowNumber
  };
  cache[field] = [...(cache[field] || []).filter(item => Number(item?.rowNumber) !== rowNumber), cachedRow];
};

const parsePlacementHistory = value => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed.filter(entry => entry && typeof entry === 'object') : [];
  } catch {
    return [];
  }
};

const placementHistoryEntry = ({ status, remarks, interviewDate, interviewTime, interviewVenue, changedBy, changedAt, event }) => ({
  status: String(status || ''),
  remarks: String(remarks || ''),
  interviewDate: String(interviewDate || ''),
  interviewTime: String(interviewTime || ''),
  interviewVenue: String(interviewVenue || ''),
  changedBy: String(changedBy || 'Placement team'),
  changedAt: String(changedAt || formatIndiaTimestamp()),
  event: String(event || 'Record updated')
});

const appendPlacementHistory = ({ row, oldStatus, status, oldRemarks, remarks, oldInterviewDate, interviewDate, oldInterviewTime, interviewTime, oldInterviewVenue, interviewVenue, changedBy, changedAt }) => {
  let history = parsePlacementHistory(getValByHeader(row, ['statushistory']));
  if (!history.length && (oldStatus || oldRemarks || oldInterviewDate || oldInterviewTime || oldInterviewVenue)) {
    history.push(placementHistoryEntry({
      status: oldStatus, remarks: oldRemarks, interviewDate: oldInterviewDate,
      interviewTime: oldInterviewTime, interviewVenue: oldInterviewVenue,
      changedBy: getValByHeader(row, ['placementofficer', 'tpo', 'tponame']) || 'Placement team',
      changedAt: getValByHeader(row, ['timestamp', 'date', 'time']) || changedAt,
      event: 'Existing record'
    }));
  }
  const statusChanged = String(oldStatus || '').trim() !== String(status || '').trim();
  const remarksChanged = String(oldRemarks || '').trim() !== String(remarks || '').trim();
  const dateChanged = String(oldInterviewDate || '').trim() !== String(interviewDate || '').trim();
  const timeChanged = String(oldInterviewTime || '').trim() !== String(interviewTime || '').trim();
  const venueChanged = String(oldInterviewVenue || '').trim() !== String(interviewVenue || '').trim();
  if (statusChanged || remarksChanged || dateChanged || timeChanged || venueChanged || !history.length) {
    const event = statusChanged ? `Status changed to ${status || 'Updated'}`
      : (dateChanged || timeChanged || venueChanged) ? 'Interview details updated'
        : remarksChanged ? 'Remarks updated' : 'Record created';
    history.push(placementHistoryEntry({ status, remarks, interviewDate, interviewTime, interviewVenue, changedBy, changedAt, event }));
  }
  return history.slice(-60);
};

const placementTrackingHeaders = ['Interview Date', 'Interview Time', 'Interview Venue', 'Status History', 'International Placement', 'Joining Status'];
const placementActionHeaders = ['TPO Action Log', 'Action Type', 'Action Details'];
const isDrivePlacedOutcome = value => normalizePlacementText(value).startsWith('placed');
const normalizePlacementMarker = value => /^(yes|true|1|marked|dual|multiple)$/i.test(String(value || '').trim());
const effectivePlacementJoiningStatus = row => {
  const stored = String(getValByHeader(row, ['joiningstatus']) || '').trim();
  // The selected value in this row's Joining Status cell is authoritative.
  // Only read the old checkboxes for legacy rows where it is still blank.
  if (stored) {
    // Legacy records may say "Pending" after a placement is recorded. In this
    // context it means the student has not joined yet, so include it in the
    // Pending Joining outcome instead of leaving the placement unclassified.
    if (normalizePlacementText(stored) === 'pending'
      && normalizePlacementText(getValByHeader(row, ['status'])) === 'placed') return 'Pending Joining';
    return stored;
  }
  // Preserve classifications saved by the earlier checkbox UI while moving
  // them into the single Joining Status dropdown on the next edit.
  if (normalizePlacementMarker(getValByHeader(row, ['multipleplacement']))) return 'Multiple Placement';
  if (normalizePlacementMarker(getValByHeader(row, ['dualplacement']))) return 'Dual Placement';
  return stored;
};
const isMarkedPlacementType = (row, type) => {
  return normalizePlacementText(effectivePlacementJoiningStatus(row)) === `${String(type || '').toLowerCase()}placement`
    || normalizePlacementMarker(getValByHeader(row, [`${type}placement`]));
};

const appendTpoActionLog = async ({ changedAt, changedBy, studentName, studentContact, studentEmail, studentRoll, course, branch, qualification, resume, jobId, company, position, status, remarks, interviewDate, interviewTime, interviewVenue, datePlaced, packageLpa, joiningStatus, internationalPlacement, entrySource, actionType, actionDetails, historyEntry }) => {
  await loadDocInfo();
  const logSheet = doc.sheetsByTitle['TPO_Log'];
  if (!logSheet) throw new Error('The TPO_Log sheet is unavailable.');
  await ensurePlacementHeaders(logSheet, [...placementTrackingHeaders, ...placementActionHeaders]);
  const actionRow = {
    TimeStamp: changedAt || formatIndiaTimestamp(),
    'Student Name': studentName || '',
    Contact: studentContact || '',
    'Mail ID': studentEmail || '',
    'Roll Number': studentRoll || '',
    Course: course || '',
    Branch: branch || '',
    Qualification: qualification || '',
    Resume: resume || '',
    'Job ID': jobId || '',
    'Company Name': company || '',
    Position: position || '',
    'Placement Officer': changedBy || '',
    Status: status || '',
    Remarks: remarks || '',
    'DATE PLACED': datePlaced || '',
    'PACKAGE (LPA)': packageLpa || '',
    'Joining Status': joiningStatus || '',
    'Interview Date': interviewDate || '',
    'Interview Time': interviewTime || '',
    'Interview Venue': interviewVenue || '',
    'International Placement': normalizeInternationalPlacementFlag(internationalPlacement),
    'Entry Source': entrySource || 'Job Tracker',
    'Status History': JSON.stringify(historyEntry ? [historyEntry] : []),
    'TPO Action Log': 'YES',
    'Action Type': actionType || 'Record updated',
    'Action Details': actionDetails || ''
  };
  const savedActionRow = await logSheet.addRow(mapPlacementRowData(logSheet, actionRow), { insert: true });
  addRowToCache('tpoLogs', savedActionRow);
  return savedActionRow;
};

const getPlacementLogRowKey = row => placementLogRecordKey({
  roll: getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
  name: getValByHeader(row, ['studentname', 'name', 'candidate']),
  jobId: getValByHeader(row, ['jobid', 'job id']),
  company: getValByHeader(row, ['companyname', 'company']),
  position: getValByHeader(row, ['position', 'role'])
});
const findLatestCanonicalPlacementLog = (rows, targetKey) => (rows || [])
  .filter(row => !/^(yes|true|1)$/i.test(getValByHeader(row, ['tpoactionlog'])) && getPlacementLogRowKey(row) === targetKey)
  .sort((left, right) => Number(right.rowNumber || 0) - Number(left.rowNumber || 0))[0] || null;

const upsertPlacementTpoLog = async record => {
  await loadDocInfo();
  const logSheet = doc.sheetsByTitle['TPO_Log'];
  if (!logSheet) throw new Error('The TPO_Log sheet is unavailable.');
  await ensurePlacementHeaders(logSheet, [
    ...placementTrackingHeaders, ...placementActionHeaders, 'Entry Source', 'Offer Letter Status'
  ]);
  const targetKey = placementLogRecordKey(record);
  if (!targetKey) throw new Error('A student roll number or name is required to record a placement in TPO_Log.');
  const cachedRows = getCache()?.tpoLogs || [];
  let existing = record.tpoLogRow || null;
  if (!existing && record.sourceSheet === 'TPO_Log' && Number(record.sourceRow) >= 2) {
    existing = cachedRows.find(row => Number(row.rowNumber) === Number(record.sourceRow)) || null;
    if (!existing) {
      const [liveSourceRow] = await logSheet.getRows({ offset: Number(record.sourceRow) - 2, limit: 1 });
      if (liveSourceRow && Number(liveSourceRow.rowNumber) === Number(record.sourceRow)) existing = liveSourceRow;
    }
    if (!existing) throw new Error('The selected placement row is no longer available. Refresh the placed list before editing it.');
  }
  if (!existing && record.entrySource === 'Placement Drive') {
    // Drive outcomes can be re-synced long after the UI first recorded them.
    // Consult the live register so an old or replica-local cache cannot append
    // the same drive placement a second time.
    const liveRows = await logSheet.getRows();
    existing = findLatestCanonicalPlacementLog(liveRows, targetKey);
  }
  // A manual add is a distinct placement event. It must always append, even
  // when a student has another placement with the same company/role or an
  // older/manual Job ID value. Updates pass the selected row explicitly.
  if (!existing && record.entrySource !== 'Manual Add') existing = findLatestCanonicalPlacementLog(cachedRows, targetKey);
  const value = (key, aliases, fallback = '') => {
    const supplied = record[key];
    if (supplied !== undefined && supplied !== null && String(supplied).trim() !== '') return supplied;
    return existing ? getValByHeader(existing, aliases) || fallback : fallback;
  };
  const logData = {
    TimeStamp: record.timestamp || formatIndiaTimestamp(),
    'Student Name': value('name', ['studentname', 'name', 'candidate']),
    Contact: value('phone', ['contact', 'phone', 'mobilenumber']),
    'Mail ID': value('email', ['mailid', 'email', 'studentemail', 'mail']),
    'Roll Number': value('roll', ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
    Course: value('course', ['course', 'program']),
    Branch: value('branch', ['branch', 'sittingbranch']),
    Qualification: value('qual', ['qualification', 'qual']),
    Resume: value('resume', ['resume', 'cv']),
    'Job ID': value('jobId', ['jobid', 'job id']),
    'Company Name': value('company', ['companyname', 'company']),
    Position: value('position', ['position', 'role']),
    'Placement Location': value('placementLocation', ['placementlocation', 'worklocation', 'joblocation', 'location']),
    'International Placement': normalizeInternationalPlacementFlag(record.internationalPlacement ?? record.isInternationalPlacement)
      || (existing ? normalizeInternationalPlacementFlag(getValByHeader(existing, ['internationalplacement', 'isinternationalplacement'])) : ''),
    'Placement Officer': value('placementOfficer', ['placementofficer', 'tpo', 'tponame', 'createdby']) || value('tpoName', ['placementofficer', 'tpo', 'tponame', 'createdby']),
    Status: record.status !== undefined ? record.status : (existing ? getValByHeader(existing, ['status']) : ''),
    Remarks: record.remarks !== undefined ? record.remarks : (existing ? getValByHeader(existing, ['remarks']) : ''),
    'DATE PLACED': record.datePlaced !== undefined ? record.datePlaced : (existing ? getValByHeader(existing, ['dateplaced']) : ''),
    'PACKAGE (LPA)': record.packageLpa !== undefined ? record.packageLpa : (existing ? getValByHeader(existing, ['package', 'packagelpa']) : ''),
    'Offer Letter Status': value('offerLetter', ['offerletterstatus', 'offerletter']),
    'Joining Status': record.joiningStatus !== undefined ? record.joiningStatus : (existing ? effectivePlacementJoiningStatus(existing) : ''),
    'Interview Date': record.interviewDate !== undefined ? record.interviewDate : (existing ? getValByHeader(existing, ['interviewdate']) : ''),
    'Interview Time': record.interviewTime !== undefined ? record.interviewTime : (existing ? getValByHeader(existing, ['interviewtime', 'intervewtime']) : ''),
    'Interview Venue': record.interviewVenue !== undefined ? record.interviewVenue : (existing ? getValByHeader(existing, ['interviewvenue']) : ''),
    'Entry Source': record.entrySource || (existing ? getValByHeader(existing, ['entrysource']) : '') || 'Placement status update',
    'Status History': record.statusHistory || (existing ? getValByHeader(existing, ['statushistory']) : ''),
    'TPO Action Log': '', 'Action Type': '', 'Action Details': ''
  };
  await ensurePlacementHeaders(logSheet, Object.keys(logData));
  const rowData = mapPlacementRowData(logSheet, logData);
  if (existing && record.joiningStatus !== undefined) {
    for (const legacyFlag of ['Dual Placement', 'Multiple Placement']) {
      const legacyHeader = findPlacementHeader(logSheet.headerValues || [], [legacyFlag]);
      if (legacyHeader) rowData[legacyHeader] = 'No';
    }
  }
  let savedRow = existing || null;
  if (savedRow) {
    await updateCachedSheetRow(logSheet, savedRow, rowData);
  } else {
    savedRow = await logSheet.addRow(rowData);
    addRowToCache('tpoLogs', savedRow);
  }
  return savedRow;
};

const syncDirectoryPlacementStatusFromLog = async logRow => {
  if (normalizePlacementText(getValByHeader(logRow, ['status'])) !== 'placed') return '';
  await loadDocInfo();
  const studentSheet = doc.sheetsByTitle['Data'];
  if (!studentSheet) return 'The placement is recorded, but the student directory sheet is unavailable.';
  await studentSheet.loadHeaderRow();
  let headers = [...(studentSheet.headerValues || [])];
  const statusAliases = [
    'Placement Status', 'Placement Status (Current)', 'Student Placement Status', 'Placement Status (TPO)', 'Placement Status\u00a0'
  ];
  let statusHeader = findPlacementHeader(headers, statusAliases);
  if (!statusHeader) {
    headers = await ensurePlacementHeaders(studentSheet, ['Placement Status']);
    statusHeader = findPlacementHeader(headers, statusAliases);
  }
  if (!statusHeader) return 'The placement is recorded, but the student directory placement-status field could not be prepared.';

  const rollKey = normalizePlacementText(getValByHeader(logRow, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
  const nameKey = normalizePlacementText(getValByHeader(logRow, ['studentname', 'name']));
  const branchKey = normalizePlacementText(getValByHeader(logRow, ['branch', 'sittingbranch']));
  const phoneKey = normalizePlacementText(getValByHeader(logRow, ['contact', 'phone', 'mobilenumber']));
  const emailKey = normalizePlacementText(getValByHeader(logRow, ['mailid', 'email', 'studentemail']));
  const unusableRolls = new Set(['noroll', 'norollnumber', 'na', 'none', 'null', 'unknown', 'notavailable', '0']);
  const usableRollKey = rollKey && !unusableRolls.has(rollKey) ? rollKey : '';
  // Read the live directory after loading its headers. Cached student rows can
  // belong to an older worksheet object and may not have usable headers.
  const students = await studentSheet.getRows();
  const exactStudentValue = (row, aliases) => {
    const wanted = new Set(aliases.map(normalizePlacementHeader));
    const index = (studentSheet.headerValues || []).findIndex(header => wanted.has(normalizePlacementHeader(header)));
    return index >= 0 ? String(row?._rawData?.[index] ?? '').trim() : '';
  };
  const findUniqueStudent = predicate => {
    const matches = students.filter(row => predicate(row));
    return matches.length === 1 ? matches[0] : null;
  };
  const normalizeBranchKey = value => normalizePlacementText(value).replace(/branch/g, '');
  const sameBranch = row => {
    if (!branchKey) return true;
    const studentBranch = normalizeBranchKey(exactStudentValue(row, ['branch', 'branchname', 'sittingbranch']));
    const logBranch = normalizeBranchKey(branchKey);
    return !studentBranch || studentBranch === logBranch;
  };
  let studentRow = usableRollKey
    ? findUniqueStudent(row => normalizePlacementText(exactStudentValue(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'])) === usableRollKey && sameBranch(row))
    : null;
  if (!studentRow && phoneKey) {
    studentRow = findUniqueStudent(row => normalizePlacementText(exactStudentValue(row, ['contact', 'phone', 'phoneno', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber', 'studentphone'])) === phoneKey && sameBranch(row));
  }
  if (!studentRow && emailKey) {
    studentRow = findUniqueStudent(row => normalizePlacementText(exactStudentValue(row, ['mailid', 'email', 'studentemail'])) === emailKey && sameBranch(row));
  }
  if (!studentRow && nameKey) {
    studentRow = findUniqueStudent(row => normalizePlacementText(exactStudentValue(row, ['name', 'studentname', 'nameofstudent'])) === nameKey && sameBranch(row));
  }
  if (!studentRow) return 'The placement is recorded, but its student could not be matched to one unique row in the Data sheet.';
  if (normalizePlacementText(getValByHeader(studentRow, ['placementstatus', 'placementstat'])) === 'placed') return '';
  await updateCachedSheetRow(studentSheet, studentRow, { [statusHeader]: 'Placed' });
  return '';
};

const syncPositivePlacement = async record => {
  try {
    const { tpoLogRow, ...placementRecord } = record;
    const logRow = tpoLogRow || await upsertPlacementTpoLog(placementRecord);
    const cache = getCache();
    if (cache && logRow) {
      const rowIndex = (cache.tpoLogs || []).findIndex(row => Number(row.rowNumber) === Number(logRow.rowNumber));
      if (rowIndex >= 0) cache.tpoLogs[rowIndex] = logRow;
      else addRowToCache('tpoLogs', logRow);
    }
    let directoryStatusWarning = '';
    try { directoryStatusWarning = await syncDirectoryPlacementStatusFromLog(logRow); }
    catch (error) {
      console.error('The TPO log status could not be copied to the student directory:', error.message);
      directoryStatusWarning = `The placement is recorded, but the student directory status could not be updated: ${error.message}`;
    }
    const internationalPlacement = normalizeInternationalPlacementFlag(record.internationalPlacement ?? record.isInternationalPlacement)
      || normalizeInternationalPlacementFlag(getValByHeader(logRow, ['internationalplacement', 'isinternationalplacement']));
    const joiningStatus = record.joiningStatus !== undefined ? record.joiningStatus : effectivePlacementJoiningStatus(logRow);
    await syncPlacedStudent({
      name: getValByHeader(logRow, ['studentname', 'name']),
      phone: getValByHeader(logRow, ['contact', 'phone']),
      email: getValByHeader(logRow, ['mailid', 'email', 'studentemail']),
      roll: getValByHeader(logRow, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
      course: getValByHeader(logRow, ['course', 'program']),
      branch: getValByHeader(logRow, ['branch', 'sittingbranch']),
      qual: getValByHeader(logRow, ['qualification', 'qual']),
      resume: getValByHeader(logRow, ['resume', 'cv']),
      jobId: getValByHeader(logRow, ['jobid', 'job id']),
      company: getValByHeader(logRow, ['companyname', 'company']),
      position: getValByHeader(logRow, ['position', 'role']),
      placementOfficer: getValByHeader(logRow, ['placementofficer', 'tpo', 'tponame', 'createdby']),
      status: getValByHeader(logRow, ['status']),
      remarks: getValByHeader(logRow, ['remarks']),
      datePlaced: getValByHeader(logRow, ['dateplaced']),
      packageLpa: getValByHeader(logRow, ['package', 'packagelpa']),
      joiningStatus,
      offerLetter: getValByHeader(logRow, ['offerletterstatus', 'offerletter']),
      internationalPlacement,
      sourceSheet: 'TPO_Log', sourceRow: logRow.rowNumber
    });
    let applicationFlagWarning = '';
    if (internationalPlacement || joiningStatus !== undefined
      || record.internationalPlacement !== undefined || record.isInternationalPlacement !== undefined) {
      try {
        applicationFlagWarning = await syncOpeningAppliedPlacementFields(logRow, internationalPlacement, joiningStatus, record.applicationRowNumber);
      } catch (error) {
        console.error('Placement status could not be copied to Opening_Applied:', error.message);
        applicationFlagWarning = `The placement was saved, but Opening_Applied joining status could not be updated: ${error.message}`;
      }
    }
    return [directoryStatusWarning, applicationFlagWarning].filter(Boolean).join(' ');
  } catch (error) {
    console.error('Placement was saved but the Placed_Students sheet could not be updated:', error.message);
    return `The placement was saved, but the Placed_Students sheet could not be updated: ${error.message}`;
  }
};

const syncOpeningAppliedPlacementFields = async (logRow, internationalPlacement, joiningStatus, preferredRowNumber) => {
  const flag = normalizeInternationalPlacementFlag(internationalPlacement);
  const status = joiningStatus === undefined ? effectivePlacementJoiningStatus(logRow) : joiningStatus;
  await loadDocInfo();
  const sheet = doc.sheetsByTitle['Opening_Applied'];
  if (!sheet) return 'Opening_Applied is unavailable.';
  const headers = await ensurePlacementHeaders(sheet, placementTrackingHeaders);
  const flagHeader = findPlacementHeader(headers, ['International Placement']);
  const joiningHeader = findPlacementHeader(headers, ['Joining Status']);
  const dualHeader = findPlacementHeader(headers, ['Dual Placement']);
  const multipleHeader = findPlacementHeader(headers, ['Multiple Placement']);
  const positionHeader = findPlacementHeader(headers, ['Position', 'Role']);
  const fieldsToUpdate = Object.fromEntries([
    [flagHeader, flag], [joiningHeader, status], [dualHeader, 'No'], [multipleHeader, 'No']
  ].filter(([header, value]) => header && value !== ''));
  if (positionHeader) fieldsToUpdate[positionHeader] = getValByHeader(logRow, ['position', 'role']);
  if (!Object.keys(fieldsToUpdate).length) return 'Opening_Applied has no joining-status column.';
  const cachedRows = getCache()?.applications || [];
  let target = Number(preferredRowNumber) >= 2
    ? cachedRows.find(row => Number(row.rowNumber) === Number(preferredRowNumber))
    : null;
  const roll = normalizePlacementText(getValByHeader(logRow, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
  const name = normalizePlacementText(getValByHeader(logRow, ['studentname', 'name']));
  const jobId = normalizePlacementText(getValByHeader(logRow, ['jobid', 'job id']));
  const company = normalizePlacementText(getValByHeader(logRow, ['companyname', 'company']));
  const position = normalizePlacementText(getValByHeader(logRow, ['position', 'role']));
  const findMatches = rows => rows.filter(row => {
      const rowRoll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const rowName = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
      const sameStudent = roll ? rowRoll === roll : Boolean(name && rowName === name);
      if (!sameStudent) return false;
      const rowJobId = normalizePlacementText(getValByHeader(row, ['jobid', 'job id']));
      const rowCompany = normalizePlacementText(getValByHeader(row, ['companyname', 'company']));
      const rowPosition = normalizePlacementText(getValByHeader(row, ['position', 'role']));
      if (jobId && rowJobId === jobId) return true;
      return Boolean(company && rowCompany === company && (!position || !rowPosition || rowPosition === position));
    });
  const findUniqueCompanyMatch = rows => {
    if (jobId || !company) return [];
    return rows.filter(row => {
      const rowRoll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const rowName = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
      const sameStudent = roll ? rowRoll === roll : Boolean(name && rowName === name);
      return sameStudent && normalizePlacementText(getValByHeader(row, ['companyname', 'company'])) === company;
    });
  };
  let matchCount = 0;
  if (!target) {
    let matches = findMatches(cachedRows);
    if (!matches.length) matches = findUniqueCompanyMatch(cachedRows);
    if (!matches.length) {
      // The portal cache may lag a recent sheet edit from another TPO session.
      // Read the live tab before deciding that this placement needs a new row.
      const liveRows = await sheet.getRows();
      matches = findMatches(liveRows);
      if (!matches.length) matches = findUniqueCompanyMatch(liveRows);
    }
    matchCount = matches.length;
    if (matches.length === 1) [target] = matches;
    else if (matches.length > 1) return 'Multiple Opening_Applied rows match this student and employer, so the joining status was left unchanged.';
  }
  if (target) {
    await updateCachedSheetRow(sheet, target, fieldsToUpdate);
    return '';
  }
  // Drive and directory placements may not have an application row yet. Add
  // the placed event once, with its source details, so the classification is
  // present in all three placement workbooks.
  if (matchCount === 0 && (roll || name) && company
    && normalizePlacementText(getValByHeader(logRow, ['status'])) === 'placed') {
    const rowData = mapPlacementRowData(sheet, {
      TimeStamp: getValByHeader(logRow, ['timestamp', 'dateplaced']),
      'Student Name': getValByHeader(logRow, ['studentname', 'name']),
      Contact: getValByHeader(logRow, ['contact', 'phone']),
      'Mail ID': getValByHeader(logRow, ['mailid', 'email', 'studentemail']),
      'Roll Number': getValByHeader(logRow, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
      Course: getValByHeader(logRow, ['course', 'program']),
      Branch: getValByHeader(logRow, ['branch', 'sittingbranch']),
      Qualification: getValByHeader(logRow, ['qualification', 'qual']),
      Resume: getValByHeader(logRow, ['resume', 'cv']),
      'Job ID': getValByHeader(logRow, ['jobid', 'job id']),
      'Company Name': getValByHeader(logRow, ['companyname', 'company']),
      Position: getValByHeader(logRow, ['position', 'role']),
      'Placement Location': getValByHeader(logRow, ['placementlocation', 'worklocation', 'joblocation', 'location']),
      'Placement Officer': getValByHeader(logRow, ['placementofficer', 'tpo', 'tponame']),
      Status: 'Placed',
      Remarks: getValByHeader(logRow, ['remarks']),
      'DATE PLACED': getValByHeader(logRow, ['dateplaced']),
      'PACKAGE (LPA)': getValByHeader(logRow, ['package', 'packagelpa']),
      'Offer Letter': getValByHeader(logRow, ['offerletterstatus', 'offerletter']),
      'International Placement': flag,
      'Joining Status': status,
      'Entry Source': getValByHeader(logRow, ['entrysource']) || 'Placement record'
    });
    const added = await sheet.addRow(rowData);
    addRowToCache('applications', added);
  }
  return '';
};

exports.getApplications = async (req, res) => {
  if (useMysqlPlacementTracker()) {
    try {
      const applications = await mysqlPlacementTracker.listApplications({
        user: req.portalUser,
        isAdmin: isPlacementTrackerAdmin(req.portalUser || {}),
        isTpo: isPlacementTrackerTpo(req.portalUser || {}),
        scope: req.body?.scope,
      });
      return res.json({ success: true, applications, lastSyncedAt: new Date().toISOString(), source: 'mysql' });
    } catch (error) {
      console.error('MySQL job tracker read failed:', error.message);
      return res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Job tracker could not be loaded from the database.' });
    }
  }
  const cache = getCache();
  if (!cache?.cacheUpdatedAt) {
    void refreshCache();
    return res.status(503).json({ success: false, message: 'Placement data is still syncing. Please refresh shortly.' });
  }
  let appsList = [];
  const portalUser = req.portalUser || {};
  const resolveApplicationLocation = createPlacementLocationResolver(getValByHeader, cache);
  
  const sourceData = cache.applications || [];
  const branchScope = String(req.body?.scope || '').trim().toLowerCase() === 'branch';
  const studentByRoll = new Map();
  const studentsByName = new Map();
  (cache.students || []).forEach(student => {
    const rollKey = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const nameKey = normalizePlacementText(getValByHeader(student, ['studentname', 'name']));
    if (rollKey && !studentByRoll.has(rollKey)) studentByRoll.set(rollKey, student);
    if (nameKey) studentsByName.set(nameKey, [...(studentsByName.get(nameKey) || []), student]);
  });
  const studentForApplication = row => {
    const rollKey = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    if (rollKey && studentByRoll.has(rollKey)) return studentByRoll.get(rollKey);
    const nameKey = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const matches = nameKey ? studentsByName.get(nameKey) || [] : [];
    return matches.length === 1 ? matches[0] : null;
  };
  const historyKeyFor = row => [
    getPlacementApplicationOwner(row),
    getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']) || getValByHeader(row, ['studentname', 'name']),
    getValByHeader(row, ['companyname', 'company']),
    getValByHeader(row, ['jobid']) || getValByHeader(row, ['position', 'role'])
  ].map(normalizePlacementText).join('|');
  const historyByIdentity = new Map();
  (cache.tpoLogs || []).forEach(log => {
    const key = historyKeyFor(log);
    if (!key.replace(/\|/g, '')) return;
    let history = parsePlacementHistory(getValByHeader(log, ['statushistory']));
    if (!history.length) {
      const status = getValByHeader(log, ['status']);
      if (status) history = [placementHistoryEntry({
        status, remarks: getValByHeader(log, ['remarks']), interviewDate: getValByHeader(log, ['interviewdate']),
        interviewTime: getValByHeader(log, ['interviewtime', 'intervewtime']), interviewVenue: getValByHeader(log, ['interviewvenue']),
        changedBy: getValByHeader(log, ['placementofficer', 'tponame']) || 'Placement team',
        changedAt: getValByHeader(log, ['timestamp', 'dateplaced', 'date']), event: 'Existing placement log'
      })];
    }
    if (history.length) historyByIdentity.set(key, [...(historyByIdentity.get(key) || []), ...history]);
  });

  sourceData.forEach((row) => {
      const studentData = studentForApplication(row);
      const roll = getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']) || (studentData && getValByHeader(studentData, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'])) || '';
      const sourceBranch = getValByHeader(row, ['branch']) || (studentData && getValByHeader(studentData, ['branch', 'sittingbranch'])) || '';
      const branch = sourceBranch || 'Unknown';
      const course = getValByHeader(row, ['course']) || (studentData && getValByHeader(studentData, ['course', 'program'])) || 'Unknown';
      const jobId = getValByHeader(row, ['jobid', 'job id']) || '';
      const withinAssignedScope = hasPlacementBranchAccess(branch, portalUser);
      const allowedForTracker = isPlacementTrackerAdmin(portalUser)
        || (isPlacementTrackerTpo(portalUser)
          // Student Apps asks for branch scope and can review records managed
          // by another TPO. The tracker omits scope and stays owner-only.
          ? (branchScope ? withinAssignedScope : isOwnedPlacementApplication(row, portalUser))
          : withinAssignedScope);
      if (allowedForTracker) {
      const phone = getValByHeader(row, ['contact', 'phone', 'mobilenumber']) || (studentData && getValByHeader(studentData, ['phone', 'contact', 'mobilenumber'])) || '';
      const email = getValByHeader(row, ['mailid', 'studentemail', 'email', 'mail']) || (studentData && getValByHeader(studentData, ['mailid', 'email', 'mail'])) || '';
      const resume = getValByHeader(row, ['resume', 'cv']) || (studentData && getValByHeader(studentData, ['resume', 'cv'])) || '';
      const qual = getValByHeader(row, ['qualification', 'qual']) || (studentData && getValByHeader(studentData, ['qualification', 'qual'])) || '';

      const status = getValByHeader(row, ['status']) || 'Applied';
      const remarks = getValByHeader(row, ['remarks']) || '';
      const tpoName = getPlacementApplicationOwner(row) || '';
      const interviewDate = getValByHeader(row, ['interviewdate']) || '';
      const interviewTime = getValByHeader(row, ['interviewtime', 'intervewtime']) || '';
      const interviewVenue = getValByHeader(row, ['interviewvenue']) || '';
      let statusHistory = parsePlacementHistory(getValByHeader(row, ['statushistory']));
      const relatedHistory = historyByIdentity.get(historyKeyFor(row)) || [];
      if (relatedHistory.length) {
        const seenHistory = new Set();
        statusHistory = [...statusHistory, ...relatedHistory].filter(entry => {
          const key = [entry.status, entry.changedAt, entry.remarks, entry.interviewDate, entry.interviewTime, entry.interviewVenue].map(value => String(value || '').trim()).join('|');
          if (seenHistory.has(key)) return false;
          seenHistory.add(key);
          return true;
        }).sort((left, right) => (safeParseDate(left.changedAt)?.getTime() || 0) - (safeParseDate(right.changedAt)?.getTime() || 0));
      }
      if (!statusHistory.length && (status || remarks || interviewDate || interviewTime || interviewVenue)) {
        statusHistory = [placementHistoryEntry({ status, remarks, interviewDate, interviewTime, interviewVenue, changedBy: tpoName || 'Placement team', changedAt: getValByHeader(row, ['timestamp', 'date', 'time']), event: 'Current record' })];
      }
      const locationInfo = resolveApplicationLocation(row);
      appsList.push({
        rowNumber: row.rowNumber, recordType: 'application', origin: getValByHeader(row, ['entrysource', 'recordorigin', 'origin', 'source']), name: getValByHeader(row, ['studentname', 'name', 'candidate']) || (studentData && getValByHeader(studentData, ['studentname', 'name'])) || '', roll, branch, course, qual: qual || 'Not Specified', jobId, company: getValByHeader(row, ['companyname', 'company']) || 'Unknown Company', position: getValByHeader(row, ['position', 'role']) || 'Unknown Position', date: getValByHeader(row, ['timestamp', 'date', 'time']) || '', status, remarks, statusHistory, interviewDate, interviewTime, interviewVenue, tpoName, phone, email, resume, datePlaced: getValByHeader(row, ['dateplaced']) || '', packageLpa: getValByHeader(row, ['package']) || '', offerLetter: getValByHeader(row, ['offerletter']) || '', joiningStatus: getValByHeader(row, ['joiningstatus']) || '',
        isInternationalPlacement: locationInfo.isInternationalPlacement, placementLocation: locationInfo.location
      });
    }
  });
  
  res.json({ success: true, applications: appsList, lastSyncedAt: cache.cacheUpdatedAt || '' });
};

exports.updateApplication = async (req, res) => {
  if (useMysqlPlacementTracker()) {
    try {
      const user = req.portalUser;
      const beforeRows = await mysqlPlacementTracker.listApplications({
        user,
        isAdmin: isPlacementTrackerAdmin(user || {}),
        isTpo: isPlacementTrackerTpo(user || {}),
      });
      const before = beforeRows.find(row => String(row.recordId || '') === String(req.body?.recordId || ''));
      if (!before) return res.status(404).json({ success: false, message: 'The application was not found or is outside your placement scope.' });
      let offerLetter = req.body.offerLetter || '';
      if (req.file) offerLetter = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS);
      const result = await mysqlPlacementTracker.updateApplication({
        user,
        isAdmin: isPlacementTrackerAdmin(user || {}),
        isTpo: isPlacementTrackerTpo(user || {}),
        body: { ...req.body, offerLetter },
      });
      let emailWarning = '';
      const statusChanged = String(before.status || '').toLowerCase() !== String(result.status || '').toLowerCase();
      const interviewChanged = String(result.status || '').toLowerCase() === 'interview scheduled'
        && (String(before.interviewDate || '') !== String(req.body.interviewDate || '')
          || String(before.interviewTime || '') !== String(req.body.interviewTime || '')
          || String(before.interviewVenue || '') !== String(req.body.interviewVenue || ''));
      if (statusChanged || interviewChanged) {
        if (!before.email) emailWarning = 'The placement update was saved, but the student has no email address on this application.';
        else {
          try {
            await checkAndSendStudentMails({
              name: before.name, roll: before.roll, email: before.email, company: before.company,
              position: before.position, tpoName: before.tpoName, branch: before.branch, jobId: before.jobId,
            }, result.status, {
              date: req.body.interviewDate ?? before.interviewDate,
              time: req.body.interviewTime ?? before.interviewTime,
              venue: req.body.interviewVenue ?? before.interviewVenue,
              selectedCcEmails: req.body.selectedCcEmails,
              branchManagerCcBranch: req.body.branchManagerCcBranch,
              portalUser: user,
            }, user?.email || '');
          } catch (error) { emailWarning = `The placement update was saved, but the student email could not be sent: ${error.message}`; }
        }
      }
      return res.json({
        success: true,
        message: 'Application update saved to MySQL.',
        warning: [emailWarning, 'External placement projections are not migrated yet.'].filter(Boolean).join(' '),
        ...result,
      });
    } catch (error) {
      console.error('MySQL job tracker update failed:', error.message);
      return res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'The application update could not be saved to the database.' });
    }
  }
  const rowNumber = parseInt(req.body.rowNumber);
  const { status, remarks, datePlaced, packageLpa, joiningStatus, currentUserEmail, interviewDate, interviewTime, interviewVenue, selectedCcEmails, branchManagerCcBranch } = req.body;
  
  let fullApp = {};
  if (typeof req.body.fullApp === 'string') {
    try {
      if (req.body.fullApp !== "[object Object]") {
        fullApp = JSON.parse(req.body.fullApp);
      }
    } catch(e) {}
  } else if (typeof req.body.fullApp === 'object' && req.body.fullApp !== null) {
    fullApp = req.body.fullApp;
  }

  let offerLetterLink = req.body.offerLetter || fullApp.offerLetter || '';

  try {
    const appSheet = doc.sheetsByTitle["Opening_Applied"];
    const requestedRoll = normalizePlacementText(fullApp.roll);
    const requestedName = normalizePlacementText(fullApp.name);
    const requestedJobId = normalizePlacementText(fullApp.jobId);
    const requestedCompany = normalizePlacementText(fullApp.company);
    const requestedPosition = normalizePlacementText(fullApp.position);
    const hasRecordIdentity = Boolean(requestedRoll || requestedName) && Boolean(requestedJobId || requestedCompany || requestedPosition);
    if (!appSheet || (!Number.isInteger(rowNumber) && !hasRecordIdentity)) return res.status(400).json({ success: false, message: "Invalid payload or sheet missing." });
    await ensurePlacementHeaders(appSheet, placementTrackingHeaders);

    let sourceRow = null;
    const cachedApplications = getCache()?.applications || [];
    if (hasRecordIdentity) {
      const matches = cachedApplications.filter(row => {
        const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
        const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
        const jobId = normalizePlacementText(getValByHeader(row, ['jobid', 'job id']));
        const company = normalizePlacementText(getValByHeader(row, ['companyname', 'company']));
        const position = normalizePlacementText(getValByHeader(row, ['position', 'role']));
        const studentMatches = requestedRoll ? roll === requestedRoll : name === requestedName;
        return studentMatches
          && (!requestedJobId || jobId === requestedJobId)
          && (!requestedCompany || company === requestedCompany)
          && (!requestedPosition || position === requestedPosition);
      });
      sourceRow = matches.length === 1
        ? matches[0]
        : matches.find(row => Number(row.rowNumber) === rowNumber) || null;
      if (matches.length > 1 && !sourceRow) return res.status(409).json({ success: false, message: 'This application matches multiple rows. Refresh the tracker and try again.' });
    } else if (Number.isInteger(rowNumber) && rowNumber >= 2) {
      sourceRow = cachedApplications.find(row => Number(row.rowNumber) === rowNumber) || null;
    }

    if (!sourceRow) {
      return res.status(404).json({ success: false, message: "Application record not found in Google Sheets." });
    }

    const user = req.portalUser;
    const sourceBranch = getValByHeader(sourceRow, ['branch']);
    const sourceCourse = getValByHeader(sourceRow, ['course']);
    const rowRoll = normalizePlacementText(getValByHeader(sourceRow, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const rowName = normalizePlacementText(getValByHeader(sourceRow, ['studentname', 'name']));
    const linkedStudent = (getCache()?.students || []).find(student => {
      const studentRoll = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      return rowRoll && studentRoll === rowRoll;
    }) || ((getCache()?.students || []).filter(student => rowName && normalizePlacementText(getValByHeader(student, ['studentname', 'name'])) === rowName).length === 1
      ? (getCache()?.students || []).find(student => normalizePlacementText(getValByHeader(student, ['studentname', 'name'])) === rowName)
      : null);
    if (!canAccessTrackerApplication(sourceRow, user, linkedStudent)) {
      return res.status(403).json({ success: false, message: 'This application does not belong to one of your openings.' });
    }
    if (req.file) offerLetterLink = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS);
    
    const headers = appSheet.headerValues;
    const getSafeH = (searchStrs) => {
      for (let s of searchStrs) {
        const clean = s.toLowerCase().replace(/\s/g, '');
        const exact = headers.find(h => h.toLowerCase().replace(/\s/g, '') === clean);
        if (exact) return exact;
      }
      for (let s of searchStrs) {
        const clean = s.toLowerCase().replace(/\s/g, '');
        const partial = headers.find(h => h.toLowerCase().replace(/\s/g, '').includes(clean));
        if (partial) return partial;
      }
      return null;
    };

    const oldStatusH = getSafeH(['status']);
    const oldStatus = oldStatusH ? getValByHeader(sourceRow, ['status']) : '';
    const oldRemarks = getValByHeader(sourceRow, ['remarks']);
    const oldInterviewDate = getValByHeader(sourceRow, ['interviewdate']);
    const oldInterviewTime = getValByHeader(sourceRow, ['interviewtime', 'intervewtime']);
    const oldInterviewVenue = getValByHeader(sourceRow, ['interviewvenue']);
    const oldDatePlaced = getValByHeader(sourceRow, ['dateplaced']);
    const oldPackage = getValByHeader(sourceRow, ['package', 'packagelpa']);
    const oldJoiningStatus = getValByHeader(sourceRow, ['joiningstatus']);
    const oldOfferLetter = getValByHeader(sourceRow, ['offerletter', 'offerletterstatus']);
    const oldInternationalPlacement = normalizeInternationalPlacementFlag(getValByHeader(sourceRow, ['internationalplacement', 'isinternationalplacement']));
    const suppliedInternationalPlacement = req.body.isInternationalPlacement;
    const nextInternationalPlacement = suppliedInternationalPlacement !== undefined
      ? normalizeInternationalPlacementFlag(suppliedInternationalPlacement)
      : oldInternationalPlacement;
    const requestedNextStatus = status !== undefined ? status : oldStatus;
    if (normalizePlacementText(requestedNextStatus) === 'placed'
      && normalizePlacementText(oldStatus) !== 'placed' && !nextInternationalPlacement) {
      return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before marking the student Placed.' });
    }

    // Treat the selected sheet row as the source of placement identity; the
    // browser's fullApp payload is only presentation data and is not trusted.
    const sName = getValByHeader(sourceRow, ['studentname', 'name']) || fullApp.name || '';
    const sContact = getValByHeader(sourceRow, ['contact', 'phone']) || fullApp.phone || '';
    const sMail = getValByHeader(sourceRow, ['mailid', 'email']) || fullApp.email || '';
    const sRoll = getValByHeader(sourceRow, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']) || fullApp.roll || '';
    const sCourse = sourceCourse || fullApp.course || '';
    const sBranch = sourceBranch || fullApp.branch || '';
    const sQual = getValByHeader(sourceRow, ['qualification', 'qual']) || fullApp.qual || '';
    const sResume = getValByHeader(sourceRow, ['resume', 'cv']) || fullApp.resume || '';
    const sJobId = getValByHeader(sourceRow, ['jobid']) || fullApp.jobId || '';
    const sCompany = getValByHeader(sourceRow, ['companyname', 'company']) || fullApp.company || '';
    const sPosition = getValByHeader(sourceRow, ['position', 'role']) || fullApp.position || '';
    const sTpo = getPlacementApplicationOwner(sourceRow) || user?.name || '';

    const updateObj = {};
    if (oldStatusH && status !== undefined) updateObj[oldStatusH] = status;
    const hInternationalPlacement = getSafeH(['internationalplacement']);
    if (hInternationalPlacement && nextInternationalPlacement) updateObj[hInternationalPlacement] = nextInternationalPlacement;
    
    const hRemarks = getSafeH(['remarks']); if (hRemarks && remarks !== undefined) updateObj[hRemarks] = remarks;
    const hDatePlaced = getSafeH(['dateplaced']); if (hDatePlaced && datePlaced !== undefined) updateObj[hDatePlaced] = formatIndiaDate(datePlaced);
    const hPackage = getSafeH(['package']); if (hPackage && packageLpa !== undefined) updateObj[hPackage] = packageLpa;
    const hOffer = getSafeH(['offerletter']); if (hOffer && offerLetterLink) updateObj[hOffer] = offerLetterLink;
    const hJoining = getSafeH(['joiningstatus']); if (hJoining && joiningStatus !== undefined) updateObj[hJoining] = joiningStatus;
    if (joiningStatus !== undefined) {
      const hDual = getSafeH(['dualplacement']); if (hDual) updateObj[hDual] = 'No';
      const hMultiple = getSafeH(['multipleplacement']); if (hMultiple) updateObj[hMultiple] = 'No';
    }
    
    const hDate = getSafeH(['interviewdate']);
    const hTime = getSafeH(['interviewtime', 'intervewtime']);
    const hVenue = getSafeH(['interviewvenue']);
    
    const cleanInterviewDate = interviewDate !== undefined ? formatIndiaDate(interviewDate) : undefined;
    const cleanInterviewTime = interviewTime !== undefined ? formatIndiaTime(interviewTime) : undefined;
    if (hDate && interviewDate !== undefined) updateObj[hDate] = cleanInterviewDate;
    if (hTime && interviewTime !== undefined) updateObj[hTime] = cleanInterviewTime;
    if (hVenue && interviewVenue !== undefined) updateObj[hVenue] = interviewVenue;

    const nextStatus = status !== undefined ? status : oldStatus;
    const nextRemarks = remarks !== undefined ? remarks : oldRemarks;
    const nextInterviewDate = interviewDate !== undefined ? cleanInterviewDate : oldInterviewDate;
    const nextInterviewTime = interviewTime !== undefined ? cleanInterviewTime : oldInterviewTime;
    const nextInterviewVenue = interviewVenue !== undefined ? interviewVenue : oldInterviewVenue;
    const nextDatePlaced = datePlaced !== undefined ? formatIndiaDate(datePlaced) : oldDatePlaced;
    const nextPackage = packageLpa !== undefined ? packageLpa : oldPackage;
    const nextJoiningStatus = joiningStatus !== undefined ? joiningStatus : oldJoiningStatus;
    const nextOfferLetter = offerLetterLink || oldOfferLetter;
    const actionChanges = [];
    const recordActionChange = (label, before, after, wasProvided = true) => {
      if (!wasProvided || String(before ?? '').trim() === String(after ?? '').trim()) return;
      actionChanges.push(`${label}: ${String(before || '—').trim()} → ${String(after || '—').trim()}`);
    };
    recordActionChange('Status', oldStatus, nextStatus, status !== undefined);
    recordActionChange('Remarks', oldRemarks, nextRemarks, remarks !== undefined);
    recordActionChange('Interview date', oldInterviewDate, nextInterviewDate, interviewDate !== undefined);
    recordActionChange('Interview time', oldInterviewTime, nextInterviewTime, interviewTime !== undefined);
    recordActionChange('Interview venue', oldInterviewVenue, nextInterviewVenue, interviewVenue !== undefined);
    recordActionChange('Date placed', oldDatePlaced, nextDatePlaced, datePlaced !== undefined);
    recordActionChange('Package', oldPackage, nextPackage, packageLpa !== undefined);
    recordActionChange('Joining status', oldJoiningStatus, nextJoiningStatus, joiningStatus !== undefined);
    recordActionChange('Offer letter', oldOfferLetter, nextOfferLetter, Boolean(offerLetterLink));
    const changedAt = formatIndiaTimestamp();
    const nextHistory = appendPlacementHistory({
      row: sourceRow, oldStatus, status: nextStatus, oldRemarks, remarks: nextRemarks,
      oldInterviewDate, interviewDate: nextInterviewDate, oldInterviewTime, interviewTime: nextInterviewTime,
      oldInterviewVenue, interviewVenue: nextInterviewVenue, changedBy: user?.name || 'Placement team', changedAt
    });
    const historyHeader = getSafeH(['statushistory']);
    if (historyHeader) updateObj[historyHeader] = JSON.stringify(nextHistory);

    await updateCachedSheetRow(appSheet, sourceRow, updateObj);
    
    let updatedLogRow = null;
    let tpoLogSyncWarning = '';
    try {
      const logSheet = doc.sheetsByTitle["TPO_Log"];
      if (logSheet) {
        const logHeaders = await ensurePlacementHeaders(logSheet, placementTrackingHeaders);
        const logObj = {};
        
        const setLogH = (key, val) => {
           const cleanKey = key.toLowerCase().replace(/\s/g, '');
           const foundHeader = logHeaders.find(h => h.toLowerCase().replace(/\s/g, '') === cleanKey);
           if (foundHeader) logObj[foundHeader] = val;
        };

        setLogH('timestamp', changedAt);
        setLogH('studentname', sName);
        setLogH('contact', sContact);
        setLogH('mailid', sMail);
        setLogH('rollnumber', sRoll);
        setLogH('course', sCourse);
        setLogH('branch', sBranch);
        setLogH('qualification', sQual);
        setLogH('resume', sResume);
        setLogH('jobid', sJobId);
        setLogH('companyname', sCompany);
        setLogH('position', sPosition);
        setLogH('placementofficer', sTpo);
        setLogH('status', nextStatus || '');
        setLogH('remarks', nextRemarks || '');
        setLogH('dateplaced', nextDatePlaced || '');
        setLogH('package', nextPackage || '');
        setLogH('offerletterstatus', nextOfferLetter || '');
        setLogH('joiningstatus', nextJoiningStatus || '');
        if (joiningStatus !== undefined) {
          setLogH('dualplacement', 'No');
          setLogH('multipleplacement', 'No');
        }
        setLogH('interviewdate', nextInterviewDate || '');
        setLogH('interviewtime', nextInterviewTime || '');
        setLogH('intervewtime', nextInterviewTime || '');
        setLogH('interviewvenue', nextInterviewVenue || '');
        if (nextInternationalPlacement) setLogH('internationalplacement', nextInternationalPlacement);
        setLogH('statushistory', JSON.stringify(nextHistory));

        const logKey = placementLogRecordKey({ roll: sRoll, name: sName, jobId: sJobId, company: sCompany, position: sPosition });
        const existingLog = logKey ? findLatestCanonicalPlacementLog(getCache()?.tpoLogs || [], logKey) : null;
        if (existingLog) {
          updatedLogRow = await updateCachedSheetRow(logSheet, existingLog, logObj);
        } else {
          updatedLogRow = await logSheet.addRow(logObj);
          addRowToCache('tpoLogs', updatedLogRow);
        }
      } else {
        tpoLogSyncWarning = 'The application was saved, but TPO_Log is unavailable. Retry this status update after the placement log is restored.';
      }
    } catch(e) {
      console.error('Placement log sync failed:', e.message);
      tpoLogSyncWarning = `The application was saved, but its TPO_Log update failed: ${e.message}. Retry the same status update to complete it.`;
    }

    let actionLogWarning = '';
    if (actionChanges.length) {
      try {
        const nextHistoryEntry = nextHistory[nextHistory.length - 1];
        const savedActionRow = await appendTpoActionLog({
          changedAt, changedBy: sTpo, studentName: sName, studentContact: sContact, studentEmail: sMail,
          studentRoll: sRoll, course: sCourse, branch: sBranch, qualification: sQual, resume: sResume,
          jobId: sJobId, company: sCompany, position: sPosition, status: nextStatus, remarks: nextRemarks,
          interviewDate: nextInterviewDate, interviewTime: nextInterviewTime, interviewVenue: nextInterviewVenue,
          internationalPlacement: nextInternationalPlacement,
          datePlaced: nextDatePlaced, packageLpa: nextPackage, joiningStatus: nextJoiningStatus,
          entrySource: getValByHeader(sourceRow, ['entrysource', 'recordorigin', 'origin']) || 'Job Application',
          actionType: actionChanges.map(change => change.split(':')[0]).join(', '),
          actionDetails: actionChanges.join('\n'), historyEntry: nextHistoryEntry
        });
        actionLogWarning = savedActionRow?.placementProjectionWarning || '';
      } catch (error) {
        console.error('Placement action audit failed:', error.message);
        actionLogWarning = `The update was saved, but its action could not be appended to TPO_Log: ${error.message}`;
      }
    }
    
    const interviewDetailsChanged = String(oldInterviewDate || '') !== String(nextInterviewDate || '') || String(oldInterviewTime || '') !== String(nextInterviewTime || '') || String(oldInterviewVenue || '') !== String(nextInterviewVenue || '');
    let emailWarning = '';
    if (oldStatus.toLowerCase() !== String(nextStatus || '').toLowerCase() || (String(nextStatus || '').toLowerCase() === 'interview scheduled' && interviewDetailsChanged)) {
      if (String(nextStatus || '').toLowerCase() === 'interview scheduled' && !sMail) {
        emailWarning = 'The placement update was saved, but the student has no email address on this application.';
      } else {
        try {
          await checkAndSendStudentMails({
            name: sName, roll: sRoll, email: sMail, company: sCompany,
            position: sPosition, tpoName: sTpo, branch: sBranch, jobId: sJobId
          }, nextStatus, { date: nextInterviewDate, time: nextInterviewTime, venue: nextInterviewVenue, selectedCcEmails, branchManagerCcBranch, portalUser: user }, currentUserEmail);
        } catch (error) {
          emailWarning = `The placement update was saved, but the student email could not be sent: ${error.message}`;
        }
      }
    }

    // 🚨 DESIGN PORTAL AUTO-TRIGGER: Sends the student to Media Team if Placed/Joined
    let designTaskWarning = '';
    try {
      await autoCreateDesignTask({ ...fullApp, name: sName, roll: sRoll, email: sMail, course: sCourse, branch: sBranch, company: sCompany, position: sPosition, status });
    } catch (error) {
      console.error('Placement saved, but the Design Portal task could not be created:', error.message);
      designTaskWarning = `The placement was saved, but its Design Portal task could not be created: ${error.message}`;
    }

    const placedSheetWarning = await syncPositivePlacement({
      name: sName, phone: sContact, email: sMail, roll: sRoll, course: sCourse, branch: sBranch,
      qual: sQual, resume: sResume, jobId: sJobId, company: sCompany, position: sPosition,
      placementOfficer: sTpo, status: nextStatus, remarks: nextRemarks, datePlaced: nextDatePlaced,
      packageLpa: nextPackage, joiningStatus: nextJoiningStatus, offerLetter: nextOfferLetter,
      internationalPlacement: nextInternationalPlacement,
      applicationRowNumber: sourceRow.rowNumber, sourceSheet: 'TPO_Log', sourceRow: updatedLogRow?.rowNumber,
      tpoLogRow: updatedLogRow || undefined
    });
    if (!placedSheetWarning) tpoLogSyncWarning = '';
    else if (tpoLogSyncWarning) tpoLogSyncWarning = 'The initial TPO_Log write failed and the retry did not complete all placement sync steps. Check Placement Reconciliation before retrying.';

    let placementAuditWarning = '';
    if (actionChanges.length) {
      try {
        await appendPlacementAudit(createPlacementAuditEvent({
          actor: req.portalUser,
          action: actionChanges.map(change => change.split(':')[0]).join(', '),
          previousStatus: oldStatus,
          newStatus: nextStatus,
          record: { name: sName, roll: sRoll, jobId: sJobId, company: sCompany, position: sPosition, entrySource: getValByHeader(sourceRow, ['entrysource', 'recordorigin', 'origin']) || 'Job Application' },
          details: actionChanges.join('\n'),
          changedAt
        }));
      } catch (error) {
        console.error('Placement audit history could not be saved:', error.message);
        placementAuditWarning = `The placement update was saved, but its change history could not be recorded: ${error.message}`;
      }
    }

    refreshCache();
    res.json({ success: true, message: "Updated!", statusHistory: nextHistory, warning: [emailWarning, tpoLogSyncWarning, actionLogWarning, designTaskWarning, placedSheetWarning, placementAuditWarning].filter(Boolean).join(' ') });
  } catch (error) { 
    console.error(error);
    res.status(500).json({ success: false, message: `Update Failed: ${error.message}` }); 
  }
};

exports.updatePlacementLog = async (req, res) => {
  const rowNumber = Number.parseInt(req.body.rowNumber, 10);
  const user = req.portalUser;
  if (useMysqlPlacementTracker()) {
    if (!String(req.body?.recordId || '').startsWith('tracker:')) {
      return res.status(400).json({ success: false, message: 'Refresh the placed-students list and select the database record again.' });
    }
    try {
      const current = await mysqlPlacementTracker.listPlacedStudents({
        user, isAdmin: isPlacementTrackerAdmin(user), isTpo: isPlacementTrackerTpo(user),
      });
      const record = current.find(item => item.recordId === req.body.recordId);
      if (!record) return res.status(404).json({ success: false, message: 'This placement record was not found in your assigned scope.' });
      const previousStatus = record.Status;
      const internationalPlacement = req.body.isInternationalPlacement !== undefined
        ? normalizeInternationalPlacementFlag(req.body.isInternationalPlacement)
        : normalizeInternationalPlacementFlag(record['International Placement']);
      if (normalizePlacementText(req.body.status || previousStatus) === 'placed'
        && normalizePlacementText(previousStatus) !== 'placed' && !internationalPlacement) {
        return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before marking the student Placed.' });
      }
      let offerLetter = record['Offer Letter Status'] || record['Offer Letter'] || '';
      if (req.file) offerLetter = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS);
      const result = await mysqlPlacementTracker.updateApplication({
        user,
        isAdmin: isPlacementTrackerAdmin(user),
        isTpo: isPlacementTrackerTpo(user),
        body: {
          recordId: req.body.recordId,
          status: req.body.status || previousStatus,
          remarks: req.body.remarks,
          position: req.body.position,
          datePlaced: req.body.datePlaced,
          packageLpa: req.body.packageLpa,
          joiningStatus: req.body.joiningStatus,
          isInternationalPlacement: internationalPlacement,
          offerLetter,
        },
      });
      return res.json({ success: true, message: 'Placement updated in MySQL.', status: result.status });
    } catch (error) {
      console.error('MySQL placement log update failed:', error.message);
      return res.status(error.status || 500).json({ success: false, message: `Update failed: ${error.message}` });
    }
  }
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    return res.status(400).json({ success: false, message: 'A valid placement log row is required.' });
  }

  try {
    await loadDocInfo();
    const logSheet = doc.sheetsByTitle['TPO_Log'];
    if (!logSheet) return res.status(503).json({ success: false, message: 'The placement log sheet is unavailable.' });
    await ensurePlacementHeaders(logSheet, placementTrackingHeaders);
    const rows = await logSheet.getRows({ offset: rowNumber - 2, limit: 1 });
    if (!rows.length || Number(rows[0].rowNumber) !== rowNumber) {
      return res.status(404).json({ success: false, message: 'Placement log record was not found.' });
    }

    const row = rows[0];
    const previousStatus = getValByHeader(row, ['status']);
    const previousRemarks = getValByHeader(row, ['remarks']);
    const previousDatePlaced = getValByHeader(row, ['dateplaced']);
    const previousPackage = getValByHeader(row, ['package', 'packagelpa']);
    const previousPosition = getValByHeader(row, ['position', 'role']);
    const previousJoiningStatus = getValByHeader(row, ['joiningstatus']);
    const previousOfferLetter = getValByHeader(row, ['offerletterstatus', 'offerletter']);
    const previousInternationalPlacement = normalizeInternationalPlacementFlag(getValByHeader(row, ['internationalplacement', 'isinternationalplacement']));
    const owner = getValByHeader(row, ['placementofficer', 'tpo', 'tponame', 'createdby']);
    const branch = getValByHeader(row, ['branch']);
    const course = getValByHeader(row, ['course']);
    const canEditPlacementLog = isPlacementTrackerTpo(user)
      ? placementOwnerMatchesUser(owner, user) || (!owner && hasPlacementBranchAccess(branch, user))
      : hasPlacementAccess(branch, course, user);
    if (!isPlacementTrackerAdmin(user) && !canEditPlacementLog) {
      return res.status(403).json({ success: false, message: 'This placement is outside your branch or course assignment.' });
    }

    let offerLetterLink = getValByHeader(row, ['offerletterstatus', 'offerletter']) || '';
    if (req.file) offerLetterLink = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS);

    const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const headers = logSheet.headerValues || [];
    const findHeader = aliases => {
      for (const alias of aliases) {
        const header = headers.find(item => normalize(item) === normalize(alias));
        if (header) return header;
      }
      for (const alias of aliases) {
        const target = normalize(alias);
        const header = headers.find(item => target.length >= 5 && normalize(item).includes(target));
        if (header) return header;
      }
      return null;
    };
    const update = {};
    const setValue = (aliases, value) => {
      const header = findHeader(aliases);
      if (header && value !== undefined) update[header] = value;
    };
    setValue(['status'], req.body.status || 'Placed');
    setValue(['remarks'], req.body.remarks || '');
    setValue(['dateplaced'], formatIndiaDate(req.body.datePlaced || ''));
    setValue(['package', 'package(lpa)'], req.body.packageLpa || '');
    const position = req.body.position !== undefined ? String(req.body.position || '').trim() : previousPosition;
    setValue(['position', 'role'], position);
    const joiningStatus = req.body.joiningStatus !== undefined
      ? String(req.body.joiningStatus || '').trim()
      : effectivePlacementJoiningStatus(row);
    setValue(['joiningstatus'], joiningStatus);
    setValue(['dualplacement'], 'No');
    setValue(['multipleplacement'], 'No');
    const internationalPlacement = req.body.isInternationalPlacement !== undefined
      ? normalizeInternationalPlacementFlag(req.body.isInternationalPlacement)
      : previousInternationalPlacement;
    if (normalizePlacementText(req.body.status || 'Placed') === 'placed'
      && normalizePlacementText(previousStatus) !== 'placed' && !internationalPlacement) {
      return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before marking the student Placed.' });
    }
    if (internationalPlacement) setValue(['internationalplacement'], internationalPlacement);
    if (offerLetterLink) setValue(['offerletterstatus', 'offerletter'], offerLetterLink);
    if (!Object.keys(update).length) return res.status(422).json({ success: false, message: 'No editable placement fields were found in the log sheet.' });

    row.assign(update);
    await row.save();
    const newStatus = req.body.status || 'Placed';
    const newRemarks = req.body.remarks || '';
    const newDatePlaced = formatIndiaDate(req.body.datePlaced || '');
    const newPackage = req.body.packageLpa || '';
    const newPosition = position;
    const newJoiningStatus = joiningStatus;
    const changedFields = placementAuditChanges([
      ['Status', previousStatus, newStatus], ['Remarks', previousRemarks, newRemarks],
      ['Date placed', previousDatePlaced, newDatePlaced], ['Package', previousPackage, newPackage],
      ['Position', previousPosition, newPosition],
      ['Joining status', previousJoiningStatus, newJoiningStatus],
      ['International placement', previousInternationalPlacement, internationalPlacement],
      ['Offer letter', previousOfferLetter, offerLetterLink]
    ]);
    const placedSheetWarning = await syncPositivePlacement({
      name: getValByHeader(row, ['studentname', 'name']), phone: getValByHeader(row, ['contact', 'phone']),
      email: getValByHeader(row, ['mailid', 'email']), roll: getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
      course: getValByHeader(row, ['course']), branch: getValByHeader(row, ['branch']),
      qual: getValByHeader(row, ['qualification', 'qual']), resume: getValByHeader(row, ['resume', 'cv']),
      jobId: getValByHeader(row, ['jobid']), company: getValByHeader(row, ['companyname', 'company']),
      position: getValByHeader(row, ['position', 'role']), placementOfficer: getValByHeader(row, ['placementofficer', 'tpo', 'tponame']) || user?.name || user?.email || '',
      status: req.body.status || 'Placed', remarks: req.body.remarks || '', datePlaced: formatIndiaDate(req.body.datePlaced || ''),
      packageLpa: req.body.packageLpa || '', position: newPosition, joiningStatus,
      internationalPlacement,
      offerLetter: offerLetterLink, sourceSheet: 'TPO_Log', sourceRow: row.rowNumber, tpoLogRow: row
    });
    let auditWarning = '';
    try {
      await appendPlacementAudit(createPlacementAuditEvent({
        actor: user,
        action: 'Placement log updated',
        previousStatus,
        newStatus: req.body.status || 'Placed',
        record: { name: getValByHeader(row, ['studentname', 'name']), roll: getValByHeader(row, ['rollnumber', 'rollno', 'roll']), jobId: getValByHeader(row, ['jobid']), company: getValByHeader(row, ['companyname', 'company']), position: getValByHeader(row, ['position', 'role']), entrySource: getValByHeader(row, ['entrysource']) },
        details: changedFields.join('\n') || 'No tracked placement fields changed.',
        changedAt: formatIndiaTimestamp()
      }));
    } catch (error) {
      console.error('Placement audit history could not be saved:', error.message);
      auditWarning = `The placement was updated, but its change history could not be recorded: ${error.message}`;
    }
    refreshCache();
    return res.json({ success: true, message: 'Placement log updated.', warning: [placedSheetWarning, auditWarning].filter(Boolean).join(' ') });
  } catch (error) {
    console.error('Placement log update failed:', error);
    return res.status(500).json({ success: false, message: `Update failed: ${error.message}` });
  }
};

exports.updatePlacedStudent = async (req, res) => {
  const rowNumber = Number.parseInt(req.body?.rowNumber, 10);
  const user = req.portalUser || {};
  if (!Number.isInteger(rowNumber) || rowNumber < 2) return res.status(400).json({ success: false, message: 'A valid placed-student row is required.' });
  try {
    await loadDocInfo();
    const sheet = doc.sheetsByTitle['Placed_Students'];
    if (!sheet) return res.status(503).json({ success: false, message: 'The Placed_Students sheet is unavailable.' });
    await sheet.loadHeaderRow();
    const row = (await sheet.getRows({ offset: rowNumber - 2, limit: 1 }))[0];
    if (!row || Number(row.rowNumber) !== rowNumber) return res.status(404).json({ success: false, message: 'Placed-student row was not found.' });
    const owner = getValByHeader(row, ['placementofficer', 'tpo', 'tponame']);
    const branch = getValByHeader(row, ['branch']);
    const course = getValByHeader(row, ['course']);
    const isTpo = isPlacementTrackerTpo(user);
    const canEditAsTpo = placementOwnerMatchesUser(owner, user) || (!owner && hasPlacementBranchAccess(branch, user));
    const canEditByRole = isTpo ? canEditAsTpo : hasPlacementAccess(branch, course, user);
    if (!isPlacementTrackerAdmin(user) && !canEditByRole) {
      return res.status(403).json({ success: false, message: 'This placement is outside your assigned branches and is not assigned to you.' });
    }
    const status = req.body.status ?? getValByHeader(row, ['status']);
    const previousStatus = getValByHeader(row, ['status']);
    const previousJoiningStatus = getValByHeader(row, ['joiningstatus']);
    const previousRemarks = getValByHeader(row, ['remarks']);
    const previousDatePlaced = getValByHeader(row, ['dateplaced']);
    const previousPackage = getValByHeader(row, ['package', 'packagelpa']);
    const previousPosition = getValByHeader(row, ['position', 'role']);
    const previousOfferLetter = getValByHeader(row, ['offerletter', 'offerletterstatus']);
    const previousInternationalPlacement = normalizeInternationalPlacementFlag(getValByHeader(row, ['internationalplacement', 'isinternationalplacement']));
    const joiningStatus = req.body.joiningStatus ?? effectivePlacementJoiningStatus(row);
    const remarks = req.body.remarks ?? getValByHeader(row, ['remarks']);
    const position = req.body.position ?? previousPosition;
    const datePlaced = formatIndiaDate(req.body.datePlaced ?? getValByHeader(row, ['dateplaced']));
    const packageLpa = req.body.packageLpa ?? getValByHeader(row, ['package', 'packagelpa']);
    let offerLetter = getValByHeader(row, ['offerletter', 'offerletterstatus']);
    if (req.file) offerLetter = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS);
    const internationalPlacement = req.body.isInternationalPlacement !== undefined
      ? normalizeInternationalPlacementFlag(req.body.isInternationalPlacement)
      : previousInternationalPlacement;
    if (normalizePlacementText(status) === 'placed'
      && normalizePlacementText(previousStatus) !== 'placed' && !internationalPlacement) {
      return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before marking the student Placed.' });
    }
    const warning = await syncPositivePlacement({
      name: getValByHeader(row, ['studentname', 'name']), phone: getValByHeader(row, ['contact', 'phone']),
      email: getValByHeader(row, ['mailid', 'email']), roll: getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
      course, branch, qual: getValByHeader(row, ['qualification', 'qual']), resume: getValByHeader(row, ['resume', 'cv']),
      jobId: getValByHeader(row, ['jobid']), company: getValByHeader(row, ['companyname', 'company']),
      position, placementOfficer: (isTpo ? user?.name || user?.email : owner) || owner,
      status, joiningStatus, remarks, datePlaced, packageLpa, offerLetter,
      internationalPlacement,
      entrySource: 'Placed Students edit',
      sourceSheet: getValByHeader(row, ['sourcesheet']) || 'TPO_Log',
      sourceRow: Number(getValByHeader(row, ['sourcerow'])) || undefined,
      statusHistory: getValByHeader(row, ['statushistory'])
    });
    if (warning) return res.status(503).json({ success: false, message: warning });
    const changedFields = placementAuditChanges([
      ['Status', previousStatus, status], ['Joining status', previousJoiningStatus, joiningStatus],
      ['Remarks', previousRemarks, remarks], ['Date placed', previousDatePlaced, datePlaced],
      ['Package', previousPackage, packageLpa], ['Position', previousPosition, position],
      ['International placement', previousInternationalPlacement, internationalPlacement],
      ['Offer letter', previousOfferLetter, offerLetter]
    ]);
    let auditWarning = '';
    try {
      await appendPlacementAudit(createPlacementAuditEvent({
        actor: user,
        action: 'Placed-student record updated',
        previousStatus,
        newStatus: status,
        record: { name: getValByHeader(row, ['studentname', 'name']), roll: getValByHeader(row, ['rollnumber', 'rollno', 'roll']), jobId: getValByHeader(row, ['jobid']), company: getValByHeader(row, ['companyname', 'company']), position: getValByHeader(row, ['position', 'role']), entrySource: getValByHeader(row, ['entrysource']) },
        details: changedFields.join('\n') || 'No tracked placement fields changed.',
        changedAt: formatIndiaTimestamp()
      }));
    } catch (error) {
      console.error('Placement audit history could not be saved:', error.message);
      auditWarning = `The placement was updated, but its change history could not be recorded: ${error.message}`;
    }
    await refreshCache();
    return res.json({ success: true, message: 'Placed-student record updated.', warning: auditWarning });
  } catch (error) {
    console.error('Placed-student update failed:', error);
    return res.status(500).json({ success: false, message: `Update failed: ${error.message}` });
  }
};

exports.addApplication = async (req, res) => {
  let appData = {};
  if (typeof req.body.appData === 'string') {
    try {
      if (req.body.appData !== "[object Object]") appData = JSON.parse(req.body.appData);
    } catch(e) {}
  } else if (typeof req.body.appData === 'object' && req.body.appData !== null) {
    appData = req.body.appData;
  }
  
  const user = req.portalUser;
  const tpoName = user?.name || '';
  const internationalPlacement = normalizeInternationalPlacementFlag(appData.isInternationalPlacement ?? appData.internationalPlacement);
  if (normalizePlacementText(appData.status || 'Placed') === 'placed' && !internationalPlacement) {
    return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before adding the placed student.' });
  }
  const saveProgress = [];
  let failedAt = 'Preparing placement';
  if (!isPlacementTrackerTpo(user) && !hasPlacementAccess(appData.branch, appData.course, user)) {
    return res.status(403).json({ success: false, message: 'This student is outside your branch or course assignment.' });
  }
  try {
    let offerLetterLink = '';
    if (req.file) offerLetterLink = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS);
    if (useMysqlPlacementTracker()) {
      failedAt = 'MySQL placement tracker';
      const addedAt = formatIndiaTimestamp();
      const manualJobId = `MANUAL-${randomUUID()}`;
      const initialHistory = [placementHistoryEntry({ status: appData.status || 'Placed', remarks: appData.remarks || '', changedBy: tpoName || 'Placement team', changedAt: addedAt, event: 'Record created' })];
      const saved = await mysqlPlacementTracker.addManualPlacement({
        user,
        record: {
          ...appData,
          timestamp: addedAt,
          jobCode: manualJobId,
          internationalPlacement,
          offerLetter: offerLetterLink,
          statusHistory: initialHistory,
        },
      });
      checkAndSendStudentMails({ ...appData, tpoName }, appData.status || 'Placed', { selectedCcEmails: appData.selectedCcEmails, branchManagerCcBranch: appData.branchManagerCcBranch, portalUser: user }, req.body.currentUserEmail || user?.email || '')
        .catch(error => console.error('MySQL manual placement email failed:', error.message));
      let designTaskWarning = '';
      try { await autoCreateDesignTask({ ...appData, status: appData.status || 'Placed' }); }
      catch (error) {
        console.error('Placement was saved in MySQL, but the Design Portal task could not be created:', error.message);
        designTaskWarning = `The placement was saved, but its Design Portal task could not be created: ${error.message}`;
      }
      return res.json({
        success: true, updated: false, recordId: saved.recordId, savedDatabase: true,
        message: 'Placement added to MySQL and is available in the Job Tracker and Placed Students.',
        savedTables: ['placement_tracker_records'], warning: designTaskWarning,
      });
    }
    await loadDocInfo();
    let cache = getCache();
    if (!cache) {
      await refreshCache();
      cache = getCache();
    }
    if (!cache) return res.status(503).json({ success: false, message: 'Placement data is still syncing. Please retry shortly.' });
    const appSheet = doc.sheetsByTitle["Opening_Applied"];
    const logSheet = doc.sheetsByTitle["TPO_Log"];

    if (!appSheet) return res.status(503).json({ success: false, message: 'The applications sheet is unavailable.' });
    if (!logSheet) return res.status(503).json({ success: false, message: 'The TPO_Log sheet is unavailable.' });

    const addedAt = formatIndiaTimestamp();
    const manualJobId = `MANUAL-${randomUUID()}`;
    const initialHistory = [placementHistoryEntry({ status: appData.status || 'Placed', remarks: appData.remarks || '', changedBy: tpoName || 'Placement team', changedAt: addedAt, event: 'Record created' })];

    const newRowObj = {
      'TimeStamp': addedAt,
      'Student Name': appData.name || '', 'Contact': appData.phone || '', 'Mail ID': appData.email || '', 
      'Roll Number': appData.roll || '', 'Course': appData.course || '', 'Branch': appData.branch || '', 
      'Qualification': appData.qual || '', 'Resume': appData.resume || '', 'Job ID': manualJobId,
      'Company Name': appData.company || '', 'Position': appData.position || '', 'Placement Location': appData.placementLocation || '',
      'Placement Officer': tpoName || '', 'Status': appData.status || 'Placed', 
      'International Placement': internationalPlacement,
      'Entry Source': 'Manual Add',
      'Remarks': appData.remarks || '', 'DATE PLACED': formatIndiaDate(appData.datePlaced || ''),
      'PACKAGE (LPA)': appData.packageLpa || '', 'Offer Letter': offerLetterLink, 
      'Joining Status': appData.joiningStatus || '',
      'Interview Date': '', 'Interview Time': '', 'Interview Venue': '', 'Status History': JSON.stringify(initialHistory)
    };

    await ensurePlacementHeaders(appSheet, Object.keys(newRowObj));
    failedAt = 'Opening_Applied';
    const savedApplicationRow = await appSheet.addRow(mapPlacementRowData(appSheet, newRowObj));
    addRowToCache('applications', savedApplicationRow);
    saveProgress.push('Opening_Applied');

    failedAt = 'TPO_Log';
    await ensurePlacementHeaders(logSheet, [...Object.keys(newRowObj).filter(key => key !== 'Offer Letter'), 'Offer Letter Status']);
    const logRow = await upsertPlacementTpoLog({
      ...appData,
      jobId: manualJobId,
      placementOfficer: tpoName,
      status: appData.status || 'Placed',
      datePlaced: formatIndiaDate(appData.datePlaced || ''),
      offerLetter: offerLetterLink,
      internationalPlacement,
      entrySource: 'Manual Add',
      statusHistory: JSON.stringify(initialHistory)
    });
    saveProgress.push('TPO_Log');

    failedAt = 'Placed_Students';
    const placedSheetWarning = await syncPositivePlacement({
      ...appData,
      jobId: manualJobId,
      placementOfficer: tpoName,
      status: appData.status || 'Placed',
      datePlaced: formatIndiaDate(appData.datePlaced || ''),
      offerLetter: offerLetterLink,
      internationalPlacement,
      applicationRowNumber: savedApplicationRow.rowNumber,
      sourceSheet: 'TPO_Log',
      sourceRow: logRow.rowNumber,
      tpoLogRow: logRow
    });
    if (!placedSheetWarning) saveProgress.push('Placed_Students');

    let placementAuditWarning = '';
    try {
      await appendPlacementAudit(createPlacementAuditEvent({
        actor: user,
        action: 'Manual placement added',
        previousStatus: '',
        newStatus: appData.status || 'Placed',
        record: { name: appData.name, roll: appData.roll, jobId: manualJobId, company: appData.company, position: appData.position, entrySource: 'Manual Add' },
        details: 'Manual placement written to Opening_Applied, TPO_Log, and Placed_Students.',
        changedAt: addedAt
      }));
    } catch (error) {
      console.error('Placement audit history could not be saved:', error.message);
      placementAuditWarning = `The placement was saved, but its change history could not be recorded: ${error.message}`;
    }
    
    checkAndSendStudentMails({ ...appData, tpoName: tpoName }, appData.status || 'Placed', { selectedCcEmails: appData.selectedCcEmails, branchManagerCcBranch: appData.branchManagerCcBranch, portalUser: user }, req.body.currentUserEmail || user?.email || '')
      .catch(error => console.error('Manual placement email failed:', error.message));

    // 🚨 DESIGN PORTAL AUTO-TRIGGER: Sends the manual addition to the Media Team
    let designTaskWarning = '';
    try {
      await autoCreateDesignTask({ ...appData, status: appData.status || 'Placed' });
    } catch (error) {
      console.error('Placement saved, but the Design Portal task could not be created:', error.message);
      designTaskWarning = `The placement was saved, but its Design Portal task could not be created: ${error.message}`;
    }

    refreshCache(); res.json({
      success: true,
      updated: false,
      rowNumber: savedApplicationRow?.rowNumber || null,
      message: 'Placement added to Opening_Applied, TPO_Log, and Placed_Students.',
      savedSheets: saveProgress,
      pendingSheets: placedSheetWarning ? ['Placed_Students'] : [],
      recoveryAvailable: Boolean(placedSheetWarning),
      warning: [designTaskWarning, placedSheetWarning, placementAuditWarning].filter(Boolean).join(' ')
    });
  } catch (error) {
    console.error(`Manual placement save failed during ${failedAt}:`, error);
    res.status(500).json({
      success: false,
      message: `${error.message} Progress: ${saveProgress.length ? saveProgress.join(', ') : 'no sheet save was confirmed'}. Failed during ${failedAt}.`,
      savedSheets: saveProgress,
      failedAt,
      recoveryAvailable: saveProgress.includes('Opening_Applied')
    });
  }
};

const isPlacementOfficer = user => isPlacementOfficerRole(user?.role);
const escapePlacementMailHtml = value => String(value || '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

exports.addDirectInterview = async (req, res) => {
  const user = req.portalUser;
  const { candidateName, candidateEmail, candidatePhone, candidateRoll, candidateBranch, candidateCourse, candidateResume, company, position, interviewDate, interviewTime, interviewVenue, remarks, selectedCcEmails, branchManagerCcBranch } = req.body || {};
  if (!isPlacementOfficer(user)) return res.status(403).json({ success: false, message: 'Only a placement officer can create a direct interview referral.' });
  if (!String(candidateName || '').trim() || !String(candidateEmail || '').trim() || !String(company || '').trim() || !String(position || '').trim() || !interviewDate || !interviewTime || !String(interviewVenue || '').trim()) {
    return res.status(400).json({ success: false, message: 'Enter the candidate name and email, then complete the company, position, interview date, time, and venue.' });
  }
  const cleanInterviewDate = formatIndiaDate(interviewDate);
  const cleanInterviewTime = formatIndiaTime(interviewTime);
  const normalizedEmail = String(candidateEmail || '').trim();
  if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return res.status(422).json({ success: false, message: 'Enter a valid candidate email address.' });
  const resumeLink = String(candidateResume || '').trim();
  if (resumeLink) {
    try { if (!['http:', 'https:'].includes(new URL(resumeLink).protocol)) throw new Error('protocol'); }
    catch { return res.status(422).json({ success: false, message: 'The resume link must be a valid http or https URL.' }); }
  }
  const saveProgress = [];
  let failedAt = 'Preparing interview';
  try {
    const userBranches = [...(Array.isArray(user?.assignedBranchesArray) ? user.assignedBranchesArray : []), ...String(user?.assignedBranches || '').split(/[\n,;]+/)].map(value => String(value || '').trim()).filter(Boolean);
    const defaultBranch = user?.sittingBranch && !/^n\/?a$/i.test(String(user.sittingBranch).trim())
      ? String(user.sittingBranch).trim()
      : userBranches.find(value => !/^all(?: branches)?$/i.test(value)) || userBranches[0] || 'Unknown';
    const studentBranch = String(candidateBranch || '').trim() || defaultBranch;
    const studentCourse = String(candidateCourse || '').trim() || String(user?.assignedCourse || '').trim() || 'Unknown';
    const tpoName = user?.name || getValByHeader(user, ['name']) || 'Placement Officer';
    const cleanName = String(candidateName).trim();
    const cleanRoll = String(candidateRoll || '').trim();
    const studentData = {
      name: cleanName,
      roll: cleanRoll,
      email: normalizedEmail,
      phone: String(candidatePhone || '').trim(),
      course: studentCourse, branch: studentBranch,
      qual: '',
      resume: resumeLink
    };
    const resolvedJobId = `MANUAL-${randomUUID()}`;

    const createdAt = formatIndiaTimestamp();
    const history = [placementHistoryEntry({ status: 'Interview Scheduled', remarks, interviewDate: cleanInterviewDate, interviewTime: cleanInterviewTime, interviewVenue, changedBy: tpoName, changedAt: createdAt, event: 'Direct interview referral created' })];
    const rowData = {
      TimeStamp: createdAt, 'Student Name': studentData.name, Contact: studentData.phone,
      'Mail ID': studentData.email, 'Roll Number': studentData.roll, Course: studentData.course,
      Branch: studentData.branch, Qualification: studentData.qual, Resume: studentData.resume,
      'Job ID': resolvedJobId, 'Company Name': String(company).trim(), Position: String(position).trim(),
      'Placement Officer': tpoName, 'Entry Source': 'Manual Add', Status: 'Interview Scheduled', Remarks: String(remarks || '').trim(),
      'Interview Date': cleanInterviewDate, 'Interview Time': cleanInterviewTime, 'Interview Venue': String(interviewVenue).trim(),
      'Status History': JSON.stringify(history)
    };
    if (useMysqlPlacementTracker()) {
      failedAt = 'MySQL placement tracker';
      const saved = await mysqlPlacementTracker.addManualInterview({
        user,
        record: {
          name: studentData.name, roll: studentData.roll, email: studentData.email,
          phone: studentData.phone, course: studentData.course, branch: studentData.branch,
          resume: studentData.resume, company: String(company).trim(), position: String(position).trim(),
          status: 'Interview Scheduled', jobCode: resolvedJobId, fields: rowData,
        },
      });
      let emailSent = false;
      let emailQueued = false;
      let emailWarning = '';
      if (studentData.email) {
        try {
          const mailResult = await checkAndSendStudentMails({ ...studentData, company: String(company).trim(), position: String(position).trim(), jobId: resolvedJobId, tpoName }, 'Interview Scheduled', { date: cleanInterviewDate, time: cleanInterviewTime, venue: interviewVenue, selectedCcEmails, branchManagerCcBranch, portalUser: user }, user?.email || '');
          emailQueued = Boolean(mailResult?.queued);
          emailSent = !emailQueued;
          if (emailQueued) emailWarning = 'Interview recorded in MySQL; the invitation email is queued for delivery.';
        } catch (error) {
          emailWarning = isMailDeliveryUncertain(error)
            ? 'Interview recorded in MySQL, but email delivery is uncertain. Check the interview sender’s Sent folder and recipient before retrying.'
            : `Interview recorded in MySQL, but the email could not be sent: ${error.message}`;
        }
      } else emailWarning = 'Interview recorded in MySQL, but no candidate email was entered.';
      return res.json({
        success: true, recordId: saved.recordId, emailSent, emailQueued,
        savedDatabase: true, warning: emailWarning,
        message: emailWarning || 'Interview added to MySQL; invitation sent.',
      });
    }

    await loadDocInfo();
    const appSheet = doc.sheetsByTitle['Opening_Applied'];
    const logSheet = doc.sheetsByTitle['TPO_Log'];
    if (!appSheet) return res.status(503).json({ success: false, message: 'The applications sheet is unavailable.' });
    if (!logSheet) return res.status(503).json({ success: false, message: 'The TPO_Log sheet is unavailable. No interview was added.' });
    await ensurePlacementHeaders(logSheet, placementTrackingHeaders);
    await ensurePlacementHeaders(appSheet, Object.keys(rowData));
    failedAt = 'Opening_Applied';
    await appSheet.addRow(mapPlacementRowData(appSheet, rowData));
    saveProgress.push('Opening_Applied');

    const logData = { ...rowData, 'Offer Letter Status': '' };
    delete logData['Offer Letter'];
    failedAt = 'TPO_Log';
    await ensurePlacementHeaders(logSheet, Object.keys(logData));
    await logSheet.addRow(mapPlacementRowData(logSheet, logData));
    saveProgress.push('TPO_Log');

    let placementAuditWarning = '';
    try {
      await appendPlacementAudit(createPlacementAuditEvent({
        actor: user,
        action: 'Manual interview referral added',
        previousStatus: '',
        newStatus: 'Interview Scheduled',
        record: { name: studentData.name, roll: studentData.roll, jobId: resolvedJobId, company: String(company).trim(), position: String(position).trim(), entrySource: 'Manual Add' },
        details: `Interview scheduled for ${cleanInterviewDate} at ${cleanInterviewTime}.`,
        changedAt: createdAt
      }));
    } catch (error) {
      console.error('Placement audit history could not be saved:', error.message);
      placementAuditWarning = `The interview was recorded, but its change history could not be saved: ${error.message}`;
    }

    let emailSent = false;
    let emailQueued = false;
    let emailWarning = '';
    if (studentData.email) {
      try {
        const mailResult = await checkAndSendStudentMails({ ...studentData, company: String(company).trim(), position: String(position).trim(), jobId: resolvedJobId, tpoName }, 'Interview Scheduled', { date: cleanInterviewDate, time: cleanInterviewTime, venue: interviewVenue, selectedCcEmails, branchManagerCcBranch, portalUser: user }, user?.email || '');
        emailQueued = Boolean(mailResult?.queued);
        emailSent = !emailQueued;
        if (emailQueued) emailWarning = 'Interview recorded; the invitation email is queued for delivery.';
      } catch (error) {
        emailWarning = isMailDeliveryUncertain(error)
          ? `The interview was recorded, but email delivery is uncertain. Check the interview sender's Sent folder and the recipient before retrying.`
          : `The interview was recorded, but the email could not be sent: ${error.message}`;
      }
    } else {
      emailWarning = 'The interview was recorded, but no candidate email was entered, so the invitation was not sent.';
    }

    await refreshCache();
    const warning = [emailWarning, placementAuditWarning].filter(Boolean).join(' ');
    return res.json({ success: true, emailSent, emailQueued, savedSheets: saveProgress, warning, message: warning || 'Interview added to Opening_Applied and TPO_Log; invitation sent.' });
  } catch (error) {
    console.error(`Direct interview creation failed during ${failedAt}:`, error);
    return res.status(500).json({
      success: false,
      message: `Could not create the interview referral: ${error.message} Progress: ${saveProgress.length ? saveProgress.join(', ') : 'no sheet save was confirmed'}. Failed during ${failedAt}.`,
      savedSheets: saveProgress,
      failedAt,
      recoveryAvailable: saveProgress.includes('Opening_Applied')
    });
  }
};

exports.emailStudent = async (req, res) => {
  const user = req.portalUser;
  const { roll, rowNumber, recordId, sourceType, subject, message, branchManagerCcBranch, selectedCcEmails } = req.body || {};
  if (!isPlacementOfficer(user)) return res.status(403).json({ success: false, message: 'Only a placement officer can send a student email from this workspace.' });
  const requestedRow = Number(rowNumber);
  const hasRecordRow = Number.isInteger(requestedRow) && requestedRow >= 2;
  if ((!String(roll || '').trim() && !hasRecordRow && !recordId) || !String(subject || '').trim() || !String(message || '').trim()) {
    return res.status(400).json({ success: false, message: 'Choose a placement record and enter an email subject and message.' });
  }
  try {
    if (useMysqlPlacementTracker() && recordId) {
      const applications = await mysqlPlacementTracker.listApplications({
        user,
        isAdmin: isPlacementTrackerAdmin(user || {}),
        isTpo: isPlacementTrackerTpo(user || {}),
      });
      const record = applications.find(application => String(application.recordId || '') === String(recordId));
      if (!record) return res.status(404).json({ success: false, message: 'The application was not found or is outside your placement scope.' });
      const email = String(record.email || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(422).json({ success: false, message: 'A valid candidate email address is not available on this record.' });
      }
      const name = String(record.name || 'Student').trim();
      const branchManagerCc = await resolvePlacementBranchManagerCc(branchManagerCcBranch, user);
      const allowedCc = new Set((await getInterviewCcOptionsForBranch(record.branch)).map(item => item.email));
      const requestedCc = (Array.isArray(selectedCcEmails) ? selectedCcEmails : [])
        .map(value => String(value || '').trim().toLowerCase())
        .filter(emailAddress => allowedCc.has(emailAddress));
      const safeMessage = escapePlacementMailHtml(message).replace(/\r?\n/g, '<br>');
      const html = `<div style="margin:0 auto;max-width:640px;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#334155;background:#fff"><div style="padding:22px 28px;background:#0f172a;border-bottom:4px solid #7c3aed"><div style="font-size:12px;letter-spacing:.16em;color:#93c5fd;font-weight:700">IPCS GLOBAL • PLACEMENT CELL</div><h1 style="margin:10px 0 0;color:#fff;font-size:21px">Placement update</h1></div><div style="padding:26px 28px;font-size:15px;line-height:1.7"><p>Dear ${escapePlacementMailHtml(name)},</p><p>${safeMessage}</p><div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;color:#475569">Regards,<br><strong style="color:#0f172a">${escapePlacementMailHtml(user?.name || 'Placement Officer')}</strong><br>IPCS Global Placement Cell</div></div></div>`;
      const delivery = await sendIPCSMail(mergeMailCc({
        from: { name: 'IPCS Placement Cell' },
        to: email,
        cc: [...new Set([...requestedCc, branchManagerCc].filter(Boolean))].join(',') || undefined,
        subject: String(subject).trim(),
        text: String(message).trim(),
        html,
      }, user?.email), {
        category: 'placement',
        relatedEntityType: 'placement_application',
        relatedEntityId: String(recordId),
        logDetails: { name, email, type: 'TPO Student Email' },
      });
      return res.json({
        success: true,
        queued: Boolean(delivery?.queued),
        message: delivery?.queued ? `Email to ${name} was queued for delivery.` : `Email sent to ${name}.`,
      });
    }
    await loadDocInfo();
    let cache = getCache();
    if (!cache?.students) cache = await refreshCache();
    let name = '';
    let email = '';
    let studentRoll = String(roll || '').trim();
    const numericRow = requestedRow;
    if (Number.isInteger(numericRow) && numericRow >= 2 && sourceType === 'drive') {
      const sheet = doc.sheetsByTitle['Drive_Registration'] || doc.sheetsByIndex.find(item => item.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('driveregistration'));
      const row = sheet && (await sheet.getRows({ offset: numericRow - 2, limit: 1 }))[0];
      if (!row) return res.status(404).json({ success: false, message: 'The drive registration was not found.' });
      name = getValByHeader(row, ['name', 'studentname']) || '';
      email = getValByHeader(row, ['mailid', 'email']) || '';
      studentRoll = getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']) || studentRoll;
      const matchingDrive = findPlacementDriveEvent(cache?.events || [], row);
      const driveOwner = getPlacementDriveOwner(row) || getPlacementDriveOwner(matchingDrive);
      if (!placementOwnerMatchesUser(driveOwner, user)) {
        return res.status(403).json({ success: false, message: 'This placement drive was not created by your account.' });
      }
    } else if (Number.isInteger(numericRow) && numericRow >= 2) {
      const sheet = doc.sheetsByTitle['Opening_Applied'];
      const row = sheet && (await sheet.getRows({ offset: numericRow - 2, limit: 1 }))[0];
      if (!row) return res.status(404).json({ success: false, message: 'The application record was not found.' });
      if (!canAccessTrackerApplication(row, user)) return res.status(403).json({ success: false, message: 'This application does not belong to one of your openings.' });
      name = getValByHeader(row, ['studentname', 'name']) || '';
      email = getValByHeader(row, ['mailid', 'email']) || '';
      studentRoll = getValByHeader(row, ['rollnumber', 'rollno', 'roll']) || studentRoll;
    }
    const normalizedRoll = normalizePlacementText(studentRoll);
    const student = (cache?.students || []).find(row => normalizedRoll && normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'])) === normalizedRoll);
    if (student) {
      name ||= getValByHeader(student, ['name', 'studentname']);
      email ||= getValByHeader(student, ['mailid', 'email']);
    }
    if (!name && !studentRoll) return res.status(404).json({ success: false, message: 'Student not found in the placement record or student register.' });
    name ||= 'Student';
    if (!hasRecordRow) {
      const normalizedRollForAccess = normalizePlacementText(studentRoll);
      const hasOwnedApplication = (cache?.applications || []).some(row =>
        normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll'])) === normalizedRollForAccess &&
        isOwnedPlacementApplication(row, user)
      );
      if (!hasOwnedApplication) return res.status(403).json({ success: false, message: 'This student has no application for one of your openings.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(422).json({ success: false, message: 'A valid candidate email address is not available on this record.' });
    const safeMessage = escapePlacementMailHtml(message).replace(/\r?\n/g, '<br>');
    const branchManagerCc = await resolvePlacementBranchManagerCc(branchManagerCcBranch, user);
    const allowedCc = new Set((await getInterviewCcOptionsForBranch('')).map(item => item.email));
    const requestedCc = (Array.isArray(selectedCcEmails) ? selectedCcEmails : [])
      .map(value => String(value || '').trim().toLowerCase())
      .filter(emailAddress => allowedCc.has(emailAddress));
    const html = `<div style="margin:0 auto;max-width:640px;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#334155;background:#fff"><div style="padding:22px 28px;background:#0f172a;border-bottom:4px solid #7c3aed"><div style="font-size:12px;letter-spacing:.16em;color:#93c5fd;font-weight:700">IPCS GLOBAL • PLACEMENT CELL</div><h1 style="margin:10px 0 0;color:#fff;font-size:21px">Placement update</h1></div><div style="padding:26px 28px;font-size:15px;line-height:1.7"><p>Dear ${escapePlacementMailHtml(name)},</p><p>${safeMessage}</p><div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;color:#475569">Regards,<br><strong style="color:#0f172a">${escapePlacementMailHtml(user?.name || 'Placement Officer')}</strong><br>IPCS Global Placement Cell</div></div></div>`;
    const cc = [...new Set([...requestedCc, branchManagerCc].filter(Boolean))].join(',');
    const mailResult = await sendMailAndLog(mergeMailCc({ from: `"IPCS Placement Cell" <${process.env.EMAIL_USER}>`, to: email, cc: cc || undefined, subject: String(subject).trim(), html }, user?.email), { name, email, type: 'TPO Student Email', category: 'placement', portalUser: user });
    return res.json({ success: true, queued: Boolean(mailResult?.queued), message: mailResult?.queued ? `Email to ${name} was queued for delivery.` : `Email sent to ${name}.` });
  } catch (error) {
    console.error('TPO student email failed:', error);
    return res.status(500).json({ success: false, message: `Email could not be sent: ${error.message}` });
  }
};

// ---------------------------------------------------------
// 🚨 EVENTS / VACANCIES / ISSUES / REPORTS
// ---------------------------------------------------------

let vacancySheetReadPromise = null;
let lastVacancyBackgroundRefreshAt = 0;
const readCurrentVacancyRows = async () => {
  if (!vacancySheetReadPromise) {
    vacancySheetReadPromise = (async () => {
      await loadDocInfo();
      const sheet = getNewsletterSheet();
      if (!sheet) throw new Error('The NewsLetter sheet is unavailable.');
      await sheet.loadHeaderRow();
      return sheet.getRows();
    })();
  }
  try {
    return await vacancySheetReadPromise;
  } finally {
    vacancySheetReadPromise = null;
  }
};

exports.getVacancies = async (req, res) => {
  try {
    if (useMysqlVacancyManagement()) {
      const user = req.portalUser;
      const rows = await mysqlVacancyManagement.listVacancies(user);
      const vacancies = rows.filter(vacancy => isPlacementTrackerTpo(user)
        || hasAccess('All', vacancy.course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department));
      return res.json({ success: true, vacancies: vacancies.reverse(), warning: '' });
    }
    const cache = getCache();
    let vacancyRows = Array.isArray(cache?.vacancies) ? cache.vacancies : null;
    let vacancyReadWarning = '';
    if (vacancyRows) {
      // Serve the warm cache immediately. Refresh just this sheet in the
      // background when needed, instead of making the page wait on Google Sheets.
      const refreshedAt = Date.parse(cache?.cacheUpdatedAt || '');
      if ((!refreshedAt || Date.now() - refreshedAt > 120000) && Date.now() - lastVacancyBackgroundRefreshAt > 120000) {
        lastVacancyBackgroundRefreshAt = Date.now();
        void readCurrentVacancyRows().then(rows => {
          const latestCache = getCache();
          if (Array.isArray(latestCache?.vacancies)) latestCache.vacancies = rows;
        }).catch(error => console.warn('Background vacancy refresh failed:', error.message));
      }
    } else {
      // On a cold start, read only the newsletter tab instead of holding this
      // page open for the first full multi-workbook cache pass.
      try {
        vacancyRows = await readCurrentVacancyRows();
      } catch (refreshError) {
        console.warn('Could not load the initial NewsLetter rows:', refreshError.message);
        vacancyRows = [];
        vacancyReadWarning = 'Could not load the NewsLetter sheet. Try refreshing the openings list.';
      }
    }

    const companyLogos = new Map((cache?.clients || []).map(row => {
      const name = getValByHeader(row, ['companyname', 'company']).trim().toLowerCase();
      const logo = getValByHeader(row, ['companylogo', 'logo']).trim();
      return [name, logo];
    }).filter(([name, logo]) => name && logo));
    const user = req.portalUser;
    const canSeeVacancyEditFields = isPlacementOfficerRole(user?.role) && String(user?.accessType || '').toLowerCase() !== 'superadmin';

    let vacs = vacancyRows.map(row => {
      const company = getValByHeader(row, ['companyname', 'company']);
      const actualJobId = getValByHeader(row, ['jobid', 'id']).trim();
      const rowTpoName = getValByHeader(row, ['placementofficer', 'tpo', 'tponame']);
      const canEditThisVacancy = canSeeVacancyEditFields && normalizePlacementText(rowTpoName) === normalizePlacementText(user?.name);
      return {
        id: actualJobId || getLegacyVacancyId(row),
        hasJobId: Boolean(actualJobId),
        rowNumber: row.rowNumber,
        company,
        companyLogo: getValByHeader(row, ['companylogo', 'logo']).trim() || companyLogos.get(company.trim().toLowerCase()) || '',
        position: getValByHeader(row, ['position', 'role']), 
        location: getValByHeader(row, ['openingat(location)', 'location']), 
        state: getValByHeader(row, ['state']), 
        mode: getValByHeader(row, ['workmode', 'mode']), 
        lastDate: getValByHeader(row, ['lastdate']), 
        course: getValByHeader(row, ['course']), 
        qualification: getValByHeader(row, ['qualification']), 
        description: getValByHeader(row, ['jobdescription']), 
        experience: getValByHeader(row, ['experience']), 
        salary: getValByHeader(row, ['salary']), 
        gender: getValByHeader(row, ['genderpreference']), 
        ...(canEditThisVacancy ? {
          companyContact: getValByHeader(row, ['companycontact', 'contactnumber', 'phone', 'contact']),
          companyMailId: getValByHeader(row, ['companymailid', 'companyemail', 'mailid', 'email']),
          companyContactPerson: getValByHeader(row, ['companycontactperson', 'contactperson', 'person']),
          companyWebsite: getValByHeader(row, ['companywebsite', 'website', 'url']),
          openings: getValByHeader(row, ['noofopenings', 'numberofopenings', 'openings']),
          interviewDate: getValByHeader(row, ['interviewdate'])
        } : {}),
        status: getValByHeader(row, ['status']) || 'Open',
        tpoName: rowTpoName || 'Unknown',
        timestamp: getValByHeader(row, ['timestamp']) || '',
        datePosted: getValByHeader(row, ['date', 'posteddate']) || ''
      };
    }).filter(vacancy => {
      // Google Sheets can return formatted but otherwise empty grid rows.
      // They are not vacancies and must not be exposed as blank cards.
      if (!vacancy.company && !vacancy.position && !vacancy.hasJobId) return false;
      if (!user) return false;
      return isPlacementTrackerTpo(user)
        || hasAccess('All', vacancy.course, user.role, user.assignedBranchesArray, user.assignedCourse, user.department);
    });
    res.json({ success: true, vacancies: vacs.reverse(), warning: vacancyReadWarning });
  } catch (err) {
    console.error("Get Vacancies Error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

const vacancyOfficerRolePattern = /\b(?:tpo|placement|career\s+guidance|corporate\s+relation(?:ship)?s?|client\s+relation(?:ship)?s?)\b/i;
const normalizeVacancyOfficerName = value => normalizePlacementText(value).replace(/^(?:mrs|miss|ms|mr|dr|prof)+/, '');

const getVacancyPlacementOfficers = async () => {
  let rows = getCache()?.contacts;
  if (!Array.isArray(rows) || rows.length === 0) {
    await loadDocInfo();
    const contactSheet = doc.sheetsByTitle['Contact'] || doc.sheetsByIndex.find(sheet =>
      sheet.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('contact')
    );
    if (!contactSheet) throw new Error('The Contact sheet is unavailable.');
    rows = await contactSheet.getRows();
  }

  const officers = new Map();
  rows.forEach(row => {
    const name = getValByHeader(row, ['name', 'tponame', 'placementofficer']).trim();
    const role = getValByHeader(row, ['role', 'designation', 'position']).trim();
    if (!name || (role && !vacancyOfficerRolePattern.test(role))) return;
    const key = normalizeVacancyOfficerName(name);
    if (key && !officers.has(key)) officers.set(key, name);
  });
  return [...officers.values()].sort((a, b) => a.localeCompare(b));
};

exports.getVacancyFormOptions = async (_req, res) => {
  try {
    if (useMysqlVacancyManagement()) {
      return res.json({ success: true, placementOfficers: await mysqlVacancyManagement.listPlacementOfficers() });
    }
    return res.json({ success: true, placementOfficers: await getVacancyPlacementOfficers() });
  } catch (error) {
    console.error('Could not load placement officers for vacancy form:', error.message);
    return res.status(503).json({ success: false, message: 'Placement officer names are unavailable. Please try again shortly.' });
  }
};

const vacancyHeaderSpecs = [
  { key: 'timestamp', title: 'Timestamp', aliases: ['timestamp', 'submittedat', 'createdat'] },
  { key: 'date', title: 'Date', aliases: ['date', 'posteddate'] },
  { key: 'companyLogo', title: 'Company Logo', aliases: ['companylogo', 'logo'] },
  { key: 'companyName', title: 'Company Name', aliases: ['companyname', 'company'] },
  { key: 'companyContact', title: 'Company Contact', aliases: ['companycontact', 'contactnumber', 'phone', 'contact'] },
  { key: 'companyMailId', title: 'Company Mail ID', aliases: ['companymailid', 'companyemail', 'mailid', 'email'] },
  { key: 'companyContactPerson', title: 'Company Contact Person', aliases: ['companycontactperson', 'contactperson', 'person'] },
  { key: 'companyWebsite', title: 'Company Website', aliases: ['companywebsite', 'website', 'url'] },
  { key: 'course', title: 'Course', aliases: ['course', 'program'] },
  { key: 'position', title: 'Position', aliases: ['position', 'role', 'jobtitle'] },
  { key: 'state', title: 'State', aliases: ['state', 'region'] },
  { key: 'location', title: 'Opening At (Location)', aliases: ['openingat(location)', 'openingatlocation', 'location', 'city'] },
  { key: 'workMode', title: 'Work Mode', aliases: ['workmode', 'mode'] },
  { key: 'openings', title: 'No. of Openings', aliases: ['noofopenings', 'numberofopenings', 'openings'] },
  { key: 'qualification', title: 'Qualification', aliases: ['qualification', 'educationalqualification', 'eligibility'] },
  { key: 'jobDescription', title: 'Job Description', aliases: ['jobdescription', 'description', 'roleoverview'] },
  { key: 'experience', title: 'Experience', aliases: ['experience', 'yearsofexperience'] },
  { key: 'salary', title: 'Salary', aliases: ['salary', 'package', 'ctc', 'compensation'] },
  { key: 'genderPreference', title: 'Gender Preference', aliases: ['genderpreference', 'gender'] },
  { key: 'interviewDate', title: 'Interview Date', aliases: ['interviewdate'] },
  { key: 'lastDate', title: 'Last Date', aliases: ['lastdate', 'applicationdeadline'] },
  { key: 'placementOfficer', title: 'Placement Officer', aliases: ['placementofficer', 'tpo', 'tponame'] },
  { key: 'jobId', title: 'Job ID', aliases: ['jobid', 'id'] },
  { key: 'status', title: 'Status', aliases: ['status', 'openingstatus'] }
];

const normalizeVacancyHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const findVacancyHeader = (headers, aliases) => {
  for (const alias of aliases) {
    const normalizedAlias = normalizeVacancyHeader(alias);
    const exact = headers.find(header => normalizeVacancyHeader(header) === normalizedAlias);
    if (exact) return exact;
  }
  return null;
};

const vacancyClientSyncLocks = new Map();
const withVacancyClientSyncLock = async (companyKey, operation) => {
  const previous = vacancyClientSyncLocks.get(companyKey) || Promise.resolve();
  let release;
  const current = new Promise(resolve => { release = resolve; });
  vacancyClientSyncLocks.set(companyKey, current);
  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (vacancyClientSyncLocks.get(companyKey) === current) vacancyClientSyncLocks.delete(companyKey);
  }
};

// Keep this company-register sync behind one helper so its persistence can be
// replaced with a database upsert when the portal moves from Sheets to MySQL.
const ensureVacancyClientRecord = async vacancy => {
  const companyKey = normalizePlacementText(vacancy.companyName);
  if (!companyKey) throw new Error('A company name is required to sync the client register.');

  return withVacancyClientSyncLock(companyKey, async () => {
    const clientsSheet = doc.sheetsByTitle['Clients'];
    if (!clientsSheet) throw new Error('The Clients sheet is unavailable.');
    await clientsSheet.loadHeaderRow();
    const headers = [...(clientsSheet.headerValues || [])];
    const companyHeader = findVacancyHeader(headers, ['companyname', 'company']);
    if (!companyHeader) throw new Error('The Clients sheet is missing its Company Name column.');

    const clients = await clientsSheet.getRows();
    const alreadyExists = clients.some(row => normalizePlacementText(getValByHeader(row, ['companyname', 'company'])) === companyKey);
    if (alreadyExists) return { added: false, duplicate: true, rowNumber: null };

    const fieldSpecs = [
      { value: vacancy.placementOfficer, aliases: ['placementofficer', 'tpo', 'tponame'] },
      { value: vacancy.companyName, aliases: ['companyname', 'company'] },
      { value: vacancy.companyWebsite, aliases: ['companywebsite', 'website'] },
      { value: vacancy.state || vacancy.location, aliases: ['companylocation', 'state', 'location'] },
      { value: vacancy.companyContact, aliases: ['companycontact', 'contactnumber', 'phone', 'contact'] },
      { value: vacancy.companyMailId, aliases: ['companymailid', 'companyemail', 'mailid', 'email'] },
      { value: vacancy.companyContactPerson, aliases: ['companycontactperson', 'contactperson', 'person'] },
      { value: vacancy.companyLogo, aliases: ['companylogo', 'logo'] }
    ];
    const clientRow = {};
    fieldSpecs.forEach(field => {
      const header = findVacancyHeader(headers, field.aliases);
      if (header) clientRow[header] = field.value || '';
    });

    const savedClient = await clientsSheet.addRow(clientRow);
    const cache = getCache();
    if (Array.isArray(cache?.clients)) cache.clients.push(savedClient);
    return { added: true, duplicate: false, rowNumber: savedClient?.rowNumber || null };
  });
};

const formatTodayForVacancy = () => new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric'
}).format(new Date());
const formatVacancyTimestamp = () => formatIndiaTimestamp();

let vacancyJobSequence = null;
let vacancyJobSequenceReady = null;
let vacancyAppendQueue = Promise.resolve();

const withVacancyAppendLock = async operation => {
  const previous = vacancyAppendQueue;
  let release;
  vacancyAppendQueue = new Promise(resolve => { release = resolve; });
  await previous;
  try {
    return await operation();
  } finally {
    release();
  }
};

const highestSequentialVacancyNumber = rows => (rows || []).reduce((highest, row) => {
  const match = String(getValByHeader(row, ['jobid', 'id']) || '').trim().match(/^JOB\s*-\s*(\d+)$/i);
  return match ? Math.max(highest, Number(match[1])) : highest;
}, 10296);

const nextSequentialVacancyJobId = async (sheet, rows = null) => {
  if (vacancyJobSequence === null) {
    if (!vacancyJobSequenceReady) {
      vacancyJobSequenceReady = (async () => {
        let sourceRows = rows;
        if (!Array.isArray(sourceRows)) sourceRows = getCache()?.vacancies;
        if (!Array.isArray(sourceRows)) sourceRows = await sheet.getRows();
        vacancyJobSequence = highestSequentialVacancyNumber(sourceRows);
      })();
    }
    await vacancyJobSequenceReady;
  }

  vacancyJobSequence = Math.max(vacancyJobSequence, highestSequentialVacancyNumber(rows || [])) + 1;
  return `JOB - ${vacancyJobSequence}`;
};

exports.addVacancy = async (req, res) => {
  try {
    const input = req.body || {};
    const requiredFields = [
      'companyName', 'companyContact', 'companyMailId', 'companyContactPerson', 'companyWebsite',
      'course', 'position', 'state', 'location', 'workMode', 'openings', 'qualification',
      'jobDescription', 'experience', 'salary', 'genderPreference', 'interviewPlan', 'lastDate'
    ];
    const missingFields = requiredFields.filter(field => !String(input[field] || '').trim());
    if (missingFields.length) return res.status(400).json({ success: false, message: `Please complete all required fields: ${missingFields.join(', ')}.` });
    if (!req.file) return res.status(400).json({ success: false, message: 'Please upload the company logo.' });
    if (!String(req.file.mimetype || '').startsWith('image/')) return res.status(400).json({ success: false, message: 'The company logo must be an image.' });
    if (req.file.size > 10 * 1024 * 1024) return res.status(413).json({ success: false, message: 'The company logo must be 10 MB or smaller.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input.companyMailId).trim())) {
      return res.status(400).json({ success: false, message: 'Enter a valid company email address.' });
    }
    if (!['Will Inform Once Scheduled', 'Interview Scheduled'].includes(String(input.interviewPlan || ''))) {
      return res.status(400).json({ success: false, message: 'Select an interview scheduling option.' });
    }
    if (input.interviewPlan === 'Interview Scheduled' && !/^\d{4}-\d{2}-\d{2}$/.test(String(input.interviewDate || ''))) {
      return res.status(400).json({ success: false, message: 'Select the scheduled interview date.' });
    }
    const experience = input.experience === 'Other' ? String(input.experienceOther || '').trim() : String(input.experience).trim();
    if (!experience) return res.status(400).json({ success: false, message: 'Enter the custom experience requirement.' });

    if (useMysqlVacancyManagement()) {
      const logoUrl = await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS);
      const vacancy = await mysqlVacancyManagement.createVacancy({ actor: req.portalUser, input, logoUrl });
      return res.status(201).json({
        success: true,
        vacancy,
        clientSync: { added: true, duplicate: false, warning: '' },
        message: `Vacancy ${vacancy.id} added to MySQL. Company details were saved to the database.`,
      });
    }

    const placementOfficers = await getVacancyPlacementOfficers();
    const signedInOfficer = String(req.portalUser?.name || '').trim();
    const selectedOfficer = placementOfficers.find(name => normalizeVacancyOfficerName(name) === normalizeVacancyOfficerName(signedInOfficer));
    if (!selectedOfficer) return res.status(403).json({ success: false, message: 'Your signed-in account does not match a placement officer in the Contact sheet. Check the TPO Name and Position columns.' });

    await loadDocInfo();
    const sheet = doc.sheetsByTitle['NewsLetter'] || doc.sheetsByIndex.find(item =>
      item.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('newsletter')
    );
    if (!sheet) return res.status(503).json({ success: false, message: 'The NewsLetter sheet is unavailable.' });
    await sheet.loadHeaderRow();
    let headers = [...(sheet.headerValues || [])];
    const headerMap = new Map();
    const missingHeaders = [];
    vacancyHeaderSpecs.forEach(spec => {
      const existing = findVacancyHeader(headers, spec.aliases);
      if (existing) headerMap.set(spec.key, existing);
      else missingHeaders.push(spec);
    });
    if (missingHeaders.length) {
      const requiredColumnCount = headers.length + missingHeaders.length;
      if ((Number(sheet.columnCount) || 0) < requiredColumnCount) await sheet.resize({ columnCount: requiredColumnCount });
      headers = [...headers, ...missingHeaders.map(spec => spec.title)];
      await sheet.setHeaderRow(headers);
      await sheet.loadHeaderRow();
      missingHeaders.forEach(spec => headerMap.set(spec.key, spec.title));
    }

    const logoUrl = await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS);
    const { jobId, rowData, savedRow } = await withVacancyAppendLock(async () => {
      // Re-read before allocating the sequential ID, then explicitly ask Sheets
      // to insert a row. INSERT_ROWS prevents appending over existing records.
      const latestRows = await sheet.getRows();
      const jobId = await nextSequentialVacancyJobId(sheet, latestRows);
      const rowData = {
        timestamp: formatVacancyTimestamp(),
        date: formatTodayForVacancy(),
        companyLogo: logoUrl,
        companyName: String(input.companyName).trim(),
        companyContact: String(input.companyContact).trim(),
        companyMailId: String(input.companyMailId).trim(),
        companyContactPerson: String(input.companyContactPerson).trim(),
        companyWebsite: String(input.companyWebsite).trim(),
        course: String(input.course).trim(),
        position: String(input.position).trim(),
        state: String(input.state).trim(),
        location: String(input.location).trim(),
        workMode: String(input.workMode).trim(),
        openings: String(input.openings).trim(),
        qualification: String(input.qualification).trim(),
        jobDescription: String(input.jobDescription).trim(),
        experience,
        salary: String(input.salary).trim(),
        genderPreference: String(input.genderPreference).trim(),
        interviewDate: input.interviewPlan === 'Interview Scheduled' ? formatIndiaDate(input.interviewDate) : 'Will inform once scheduled',
        lastDate: formatIndiaDate(input.lastDate),
        placementOfficer: selectedOfficer,
        jobId,
        status: 'Open'
      };
      const rowValues = Object.fromEntries(Object.entries(rowData).map(([key, value]) => [headerMap.get(key), value]));
      const savedRow = await sheet.addRow(rowValues, { insert: true });
      return { jobId, rowData, savedRow };
    });
    let clientSync = null;
    try {
      clientSync = await ensureVacancyClientRecord(rowData);
    } catch (syncError) {
      console.error('Vacancy saved but Clients register sync failed:', syncError.message);
      clientSync = { added: false, duplicate: false, warning: syncError.message };
    }
    const cache = getCache();
    if (Array.isArray(cache?.vacancies)) cache.vacancies.push(savedRow);
    refreshCache();

    const vacancy = {
      id: jobId,
      company: rowData.companyName,
      companyLogo: logoUrl,
      position: rowData.position,
      location: rowData.location,
      state: rowData.state,
      mode: rowData.workMode,
      lastDate: rowData.lastDate,
      course: rowData.course,
      qualification: rowData.qualification,
      description: rowData.jobDescription,
      experience: rowData.experience,
      salary: rowData.salary,
      gender: rowData.genderPreference,
      interviewDate: rowData.interviewDate,
      status: 'Open',
      tpoName: rowData.placementOfficer,
      timestamp: rowData.timestamp,
      datePosted: rowData.date
    };
    const clientSyncMessage = clientSync?.warning
      ? ` The opening was saved, but its company could not be synced to Clients: ${clientSync.warning}`
      : clientSync?.added
        ? ' The new company was also added to Clients.'
        : ' The company was already listed in Clients, so no duplicate was added.';
    return res.status(201).json({
      success: true,
      vacancy,
      clientSync,
      sheet: sheet.title,
      rowNumber: savedRow?.rowNumber || null,
      message: `Vacancy added to ${sheet.title}${savedRow?.rowNumber ? ` at row ${savedRow.rowNumber}` : ''}.${clientSyncMessage}`
    });
  } catch (error) {
    console.error('Vacancy creation failed:', error.message);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'The vacancy could not be saved.' });
  }
};

const getNewsletterSheet = () => doc.sheetsByTitle['NewsLetter'] || doc.sheetsByIndex.find(item =>
  item.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('newsletter')
);

const toA1Column = columnNumber => {
  let value = Number(columnNumber);
  let label = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    value = Math.floor((value - 1) / 26);
  }
  return label;
};

const getVacancyInterviewCellValue = input => input.interviewPlan === 'Interview Scheduled'
  ? formatIndiaDate(input.interviewDate)
  : 'Will inform once scheduled';

const getEditableVacancyValues = (input, logoUrl) => {
  const experience = input.experience === 'Other'
    ? String(input.experienceOther || '').trim()
    : String(input.experience || '').trim();
  return {
    companyLogo: logoUrl,
    companyName: String(input.companyName || '').trim(),
    companyContact: String(input.companyContact || '').trim(),
    companyMailId: String(input.companyMailId || '').trim(),
    companyContactPerson: String(input.companyContactPerson || '').trim(),
    companyWebsite: String(input.companyWebsite || '').trim(),
    course: String(input.course || '').trim(),
    position: String(input.position || '').trim(),
    state: String(input.state || '').trim(),
    location: String(input.location || '').trim(),
    workMode: String(input.workMode || '').trim(),
    openings: String(input.openings || '').trim(),
    qualification: String(input.qualification || '').trim(),
    jobDescription: String(input.jobDescription || '').trim(),
    experience,
    salary: String(input.salary || '').trim(),
    genderPreference: String(input.genderPreference || '').trim(),
    interviewDate: getVacancyInterviewCellValue(input),
    lastDate: formatIndiaDate(input.lastDate)
  };
};

const validateVacancyEditInput = input => {
  const requiredFields = [
    'companyName', 'companyContact', 'companyMailId', 'companyContactPerson', 'companyWebsite',
    'course', 'position', 'state', 'location', 'workMode', 'openings', 'qualification',
    'jobDescription', 'experience', 'salary', 'genderPreference', 'interviewPlan', 'lastDate'
  ];
  const missingFields = requiredFields.filter(field => !String(input[field] || '').trim());
  if (missingFields.length) return `Please complete all required fields: ${missingFields.join(', ')}.`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(input.companyMailId).trim())) return 'Enter a valid company email address.';
  if (!['Will Inform Once Scheduled', 'Interview Scheduled'].includes(String(input.interviewPlan || ''))) return 'Select an interview scheduling option.';
  if (input.interviewPlan === 'Interview Scheduled' && !/^\d{4}-\d{2}-\d{2}$/.test(String(input.interviewDate || ''))) return 'Select the scheduled interview date.';
  if (input.experience === 'Other' && !String(input.experienceOther || '').trim()) return 'Enter the custom experience requirement.';
  return '';
};

const getLegacyVacancyId = row => {
  const headers = row?._worksheet?.headerValues || [];
  const values = headers
    .map((header, index) => ({
      header: String(header || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
      value: String(row?._rawData?.[index] ?? '').trim()
    }))
    .filter(cell => !['jobid', 'id'].includes(cell.header))
    .map(cell => cell.value);
  return `LEGACY-${createHash('sha256').update(JSON.stringify(values)).digest('hex').slice(0, 24)}`;
};

const getVacancyActorName = req => String(req.portalUser?.name || '').trim();

const canManageVacancyRow = (user, row) => Boolean(
  user?.name && normalizeVacancyOfficerName(user.name) === normalizeVacancyOfficerName(
    getValByHeader(row, ['placementofficer', 'tpo', 'tponame'])
  )
);

const writeVacancyCellChanges = async (sheet, row, headers, changes, actorName) => {
  if (!changes.length) return;
  const spreadsheetId = getSpreadsheetIdForSheetName('NewsLetter');
  const rowNumber = Number(row.rowNumber);
  const sheetId = Number(sheet.sheetId);
  if (!spreadsheetId || !Number.isSafeInteger(rowNumber) || rowNumber < 2 || !Number.isSafeInteger(sheetId)) {
    throw new Error('Could not identify the NewsLetter spreadsheet row for the edit history.');
  }

  const endColumn = toA1Column(headers.length);
  const quotedSheetName = `'${String(sheet.title).replace(/'/g, "''")}'`;
  const sheetsApi = google.sheets({ version: 'v4', auth: serviceAccountAuth });
  const currentNotesResponse = await sheetsApi.spreadsheets.get({
    spreadsheetId,
    ranges: [`${quotedSheetName}!A${rowNumber}:${endColumn}${rowNumber}`],
    includeGridData: true,
    fields: 'sheets(data(rowData(values(note))))'
  });
  const currentNotes = currentNotesResponse.data?.sheets?.[0]?.data?.[0]?.rowData?.[0]?.values || [];
  const timestamp = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).format(new Date());

  const requests = changes.map(change => {
    const columnIndex = headers.findIndex(header => header === change.header);
    if (columnIndex < 0) throw new Error(`Could not locate the ${change.header} column in NewsLetter.`);
    const oldValue = String(change.oldValue ?? '').trim();
    const newValue = String(change.newValue ?? '').trim();
    const priorNote = String(currentNotes[columnIndex]?.note || '').trim();
    const historyEntry = `${timestamp} IST — ${actorName} changed ${change.header}: “${oldValue.slice(0, 350)}” → “${newValue.slice(0, 350)}”.`;
    const combinedNote = [priorNote, historyEntry].filter(Boolean).join('\n');
    const boundedNote = combinedNote.length > 45000 ? combinedNote.slice(-45000) : combinedNote;
    const isoDate = ['lastDate', 'interviewDate'].includes(change.key) && newValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const dateAsSheetSerial = isoDate
      ? Date.UTC(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3])) / 86400000 + 25569
      : null;
    return {
      updateCells: {
        range: {
          sheetId,
          startRowIndex: rowNumber - 1,
          endRowIndex: rowNumber,
          startColumnIndex: columnIndex,
          endColumnIndex: columnIndex + 1
        },
        rows: [{ values: [{ userEnteredValue: dateAsSheetSerial === null ? { stringValue: newValue } : { numberValue: dateAsSheetSerial }, note: boundedNote }] }],
        fields: 'userEnteredValue,note'
      }
    };
  });

  await sheetsApi.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });
};

exports.updateVacancy = async (req, res) => {
  try {
    const jobId = String(req.params.jobId || '').trim();
    const input = req.body || {};
    const validationError = validateVacancyEditInput(input);
    if (validationError) return res.status(400).json({ success: false, message: validationError });
    if (req.file && (!String(req.file.mimetype || '').startsWith('image/') || req.file.size > 10 * 1024 * 1024)) {
      return res.status(req.file.size > 10 * 1024 * 1024 ? 413 : 400).json({ success: false, message: 'The company logo must be an image no larger than 10 MB.' });
    }

    if (useMysqlVacancyManagement()) {
      const logoUrl = req.file ? await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS) : '';
      const result = await mysqlVacancyManagement.updateVacancy({ actor: req.portalUser, jobCode: jobId, input, logoUrl });
      return res.json({
        success: true,
        vacancy: result.vacancy,
        changedCells: result.changedCells,
        message: result.changedCells ? 'Vacancy updated and the changes were saved to MySQL.' : 'No vacancy details changed.',
      });
    }

    await loadDocInfo();
    const sheet = getNewsletterSheet();
    if (!sheet) return res.status(503).json({ success: false, message: 'The NewsLetter sheet is unavailable.' });
    await sheet.loadHeaderRow();
    const headers = [...(sheet.headerValues || [])];
    const jobIdHeader = findVacancyHeader(headers, ['jobid', 'id']);
    if (!jobIdHeader) return res.status(503).json({ success: false, message: 'The NewsLetter sheet has no JobID column.' });
    const rows = await sheet.getRows();
    let row = rows.find(item => String(item.get(jobIdHeader) || '').trim() === jobId);
    if (!row && /^LEGACY-[a-f0-9]{24}$/i.test(jobId)) {
      const legacyMatches = rows.filter(item => !String(item.get(jobIdHeader) || '').trim() && getLegacyVacancyId(item) === jobId);
      if (legacyMatches.length > 1) return res.status(409).json({ success: false, message: 'More than one legacy vacancy matches this row. Add a JobID to the correct sheet row before editing.' });
      row = legacyMatches[0] || null;
    }
    if (!row) return res.status(404).json({ success: false, message: 'This vacancy no longer exists.' });
    if (!canManageVacancyRow(req.portalUser, row)) return res.status(403).json({ success: false, message: 'You can edit only vacancies created by your placement account.' });

    const logoHeader = findVacancyHeader(headers, ['companylogo', 'logo']);
    let logoUrl = logoHeader ? String(row.get(logoHeader) || '').trim() : '';
    if (req.file) logoUrl = await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS);
    const values = getEditableVacancyValues(input, logoUrl);
    const changes = [];
    const unavailableFields = [];
    Object.entries(values).forEach(([key, newValue]) => {
      const spec = vacancyHeaderSpecs.find(item => item.key === key);
      const header = spec && findVacancyHeader(headers, spec.aliases);
      if (!header) {
        unavailableFields.push(spec?.title || key);
        return;
      }
      const oldValue = row.get(header);
      if (String(oldValue ?? '').trim() !== String(newValue ?? '').trim()) {
        changes.push({ key, header, oldValue, newValue });
      }
    });
    if (unavailableFields.length) {
      return res.status(503).json({ success: false, message: `The NewsLetter sheet is missing columns: ${unavailableFields.join(', ')}.` });
    }

    const existingJobId = String(row.get(jobIdHeader) || '').trim();
    const persistedJobId = existingJobId || await nextSequentialVacancyJobId(sheet, rows);
    if (!existingJobId) changes.push({ key: 'jobId', header: jobIdHeader, oldValue: '', newValue: persistedJobId });

    await writeVacancyCellChanges(sheet, row, headers, changes, getVacancyActorName(req));
    refreshCache();
    const updated = {
      id: persistedJobId,
      hasJobId: true,
      company: values.companyName,
      companyLogo: logoUrl,
      position: values.position,
      location: values.location,
      state: values.state,
      mode: values.workMode,
      lastDate: values.lastDate,
      course: values.course,
      qualification: values.qualification,
      description: values.jobDescription,
      experience: values.experience,
      salary: values.salary,
      gender: values.genderPreference,
      companyContact: values.companyContact,
      companyMailId: values.companyMailId,
      companyContactPerson: values.companyContactPerson,
      companyWebsite: values.companyWebsite,
      openings: values.openings,
      interviewDate: values.interviewDate,
      status: getValByHeader(row, ['status']) || 'Open',
      tpoName: getValByHeader(row, ['placementofficer', 'tpo', 'tponame']) || getVacancyActorName(req),
      timestamp: getValByHeader(row, ['timestamp']) || '',
      datePosted: getValByHeader(row, ['date', 'posteddate']) || ''
    };
    return res.json({
      success: true,
      vacancy: updated,
      changedCells: changes.length,
      message: changes.length ? 'Vacancy updated. Each changed cell now has a timestamped edit note.' : 'No vacancy details changed.'
    });
  } catch (error) {
    console.error('Vacancy update failed:', error.message);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'The vacancy could not be updated.' });
  }
};

exports.deleteVacancy = async (req, res) => {
  try {
    const jobId = String(req.params.jobId || '').trim();
    if (!jobId) return res.status(400).json({ success: false, message: 'A vacancy Job ID is required.' });
    if (useMysqlVacancyManagement()) {
      const reason = String(req.body?.reason || '').trim();
      if (reason.length < 5) return res.status(400).json({ success: false, message: 'Add a short reason for this deletion request (at least 5 characters).' });
      const request = await mysqlVacancyManagement.requestVacancyDelete({ actor: req.portalUser, jobCode: jobId, reason });
      return res.status(202).json({ success: true, requestSubmitted: true, requestId: request.requestId, message: 'Deletion request sent to Gifty for approval. The vacancy stays available until approved.' });
    }
    await loadDocInfo();
    const sheet = getNewsletterSheet();
    if (!sheet) return res.status(503).json({ success: false, message: 'The NewsLetter sheet is unavailable.' });
    await sheet.loadHeaderRow();
    const jobIdHeader = findVacancyHeader(sheet.headerValues || [], ['jobid', 'id']);
    if (!jobIdHeader) return res.status(503).json({ success: false, message: 'The NewsLetter sheet has no JobID column.' });
    const rows = await sheet.getRows();
    let row = rows.find(item => String(item.get(jobIdHeader) || '').trim() === jobId);
    if (!row && /^LEGACY-[a-f0-9]{24}$/i.test(jobId)) {
      const legacyMatches = rows.filter(item => !String(item.get(jobIdHeader) || '').trim() && getLegacyVacancyId(item) === jobId);
      if (legacyMatches.length > 1) return res.status(409).json({ success: false, message: 'More than one legacy vacancy matches this row. The row was not deleted.' });
      row = legacyMatches[0] || null;
    }
    if (!row) return res.status(404).json({ success: false, message: 'This vacancy no longer exists.' });
    const approvalExecution = Boolean(req.deleteApprovalExecution);
    if (approvalExecution) {
      const expected = req.deleteApprovalExecution.snapshot || {};
      const expectedCompany = normalizePlacementText(expected.company);
      const expectedPosition = normalizePlacementText(expected.position);
      const currentCompany = normalizePlacementText(getValByHeader(row, ['companyname', 'company']));
      const currentPosition = normalizePlacementText(getValByHeader(row, ['position', 'role']));
      if ((expectedCompany && expectedCompany !== currentCompany) || (expectedPosition && expectedPosition !== currentPosition)) {
        return res.status(409).json({ success: false, message: 'This vacancy changed after the request was submitted. Nothing was deleted; ask the TPO to submit a fresh request.' });
      }
    }
    if (!approvalExecution && !canManageVacancyRow(req.portalUser, row)) return res.status(403).json({ success: false, message: 'You can delete only vacancies created by your placement account.' });
    const linkedApplications = (getCache()?.applications || []).filter(application =>
      String(getValByHeader(application, ['jobid', 'job id', 'job_id']) || '').trim() === jobId
    );
    if (isPlacementTrackerTpo(req.portalUser) && !approvalExecution) {
      const reason = String(req.body?.reason || '').trim();
      if (reason.length < 5) return res.status(400).json({ success: false, message: 'Add a short reason for this deletion request (at least 5 characters).' });
      const owner = getValByHeader(row, ['placementofficer', 'tpo', 'tponame', 'createdby']);
      const summary = `${jobId} · ${getValByHeader(row, ['companyname', 'company']) || 'Company not listed'} · ${getValByHeader(row, ['position', 'role']) || 'Position not listed'}`;
      const request = await createTpoDeleteRequest({
        requester: req.portalUser,
        recordType: 'Vacancy',
        targetId: jobId,
        targetRowNumber: row.rowNumber,
        summary,
        snapshot: {
          type: 'vacancy', jobId, rowNumber: Number(row.rowNumber), owner,
          company: getValByHeader(row, ['companyname', 'company']),
          position: getValByHeader(row, ['position', 'role']),
          branch: getValByHeader(row, ['branch', 'sittingbranch', 'location']),
          course: getValByHeader(row, ['course', 'program']),
          linkedApplicationCount: linkedApplications.length
        },
        reason
      });
      return res.status(202).json({ success: true, requestSubmitted: true, requestId: request.requestId, message: 'Deletion request sent to Gifty for approval. The vacancy is still active until she approves it.' });
    }
    if (linkedApplications.length && !approvalExecution) {
      return res.status(409).json({
        success: false,
        message: `This vacancy has ${linkedApplications.length} linked application${linkedApplications.length === 1 ? '' : 's'}. Keep the row so those applications remain traceable.`
      });
    }

    await row.delete();
    refreshCache();
    if (approvalExecution) {
      logPortalAuditEvent({
        requestId: req.deleteApprovalExecution.requestId,
        actor: req.portalUser,
        actorType: 'Human',
        source: 'Deletion approval workflow',
        action: 'Approved vacancy deletion executed',
        resource: jobId,
        result: 'Success',
        details: { requestId: req.deleteApprovalExecution.requestId, company: getValByHeader(row, ['companyname', 'company']), position: getValByHeader(row, ['position', 'role']), linkedApplicationsPreserved: linkedApplications.length }
      });
    }
    return res.json({ success: true, message: approvalExecution ? 'Approved vacancy deletion completed.' : 'Vacancy deleted from the NewsLetter sheet.' });
  } catch (error) {
    console.error('Vacancy deletion failed:', error.message);
    return res.status(error.status || 500).json({ success: false, message: error.message || 'The vacancy could not be deleted.' });
  }
};

exports.getIssues = async (req, res) => {
  if (useMysqlSupportIssues()) {
    try {
      const user = req.portalUser || {};
      if (!user.email) return res.status(401).json({ success: false, message: 'Sign in again to continue.' });
      const rows = await mysqlSupportIssues.listIssues();
      const issuesList = rows.filter(row => {
        const branch = row.branch_name || '';
        const course = row.course_name || 'Unknown';
        return isPlacementTrackerAdmin(user) || isPlacementTrackerTpo(user)
          ? hasPlacementBranchAccess(branch, user)
          : hasAccess(branch, course, user.role, user.assignedBranchesArray, user.assignedCourse, user.department);
      }).map(row => ({
        rowNumber: row.id,
        sourceRowNumber: row.source_row_number,
        name: row.student_name || 'Student',
        branch: row.branch_name || '',
        details: row.details || '',
        status: row.status || 'Pending',
        remarks: row.remarks || '',
      }));
      return res.json({ success: true, issues: issuesList, dataMeta: { source: 'MySQL', sourceSheet: 'MySQL support_issues', sourceHealthy: true, lastSuccessfulSyncAt: new Date().toISOString() } });
    } catch (err) {
      console.error('Get MySQL issues error:', err.message);
      return res.status(503).json({ success: false, message: 'Issue data is temporarily unavailable. Please retry shortly.' });
    }
  }
  try {
    const cache = getCache();
    const user = req.portalUser || {};
    
    if (!cache?.cacheUpdatedAt) {
      void refreshCache();
      return res.status(503).json({ success: false, message: 'Issue data is still syncing. Please refresh shortly.' });
    }
    if (cache.cacheSheetHealth && !cache.cacheSheetHealth.issues) {
      return res.status(503).json({ success: false, message: 'The Issues sheet could not be loaded. Please retry after the data sync completes.' });
    }

    let issuesList = (cache.issues || []).filter(row => {
      const rowBranch = getValByHeader(row, ['branch']);
      const studentName = getValByHeader(row, ['studentname', 'name', 'student']) || '';
      const studentRoll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const studentData = (cache.students || []).find(student => {
        const roll = normalizePlacementText(getValByHeader(student, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
        return (studentRoll && roll === studentRoll) || (studentName && normalizePlacementText(getValByHeader(student, ['studentname', 'name'])) === normalizePlacementText(studentName));
      });
      const course = getValByHeader(row, ['course', 'program']) || (studentData ? getValByHeader(studentData, ['course', 'program']) : 'Unknown');
      return isPlacementTrackerAdmin(user) || isPlacementTrackerTpo(user)
        ? hasPlacementBranchAccess(rowBranch, user)
        : hasAccess(rowBranch, course, user.role, user.assignedBranchesArray, user.assignedCourse, user.department);
    }).map(row => ({ 
      rowNumber: row.rowNumber, 
      name: getValByHeader(row, ['studentname', 'name', 'student']) || 'Student',
      branch: getValByHeader(row, ['branch']), 
      details: getValByHeader(row, ['issuedetails', 'issue', 'details', 'description']) || '',
      status: getValByHeader(row, ['status']) || 'Pending', 
      remarks: getValByHeader(row, ['remarks']) || '' 
    }));
    
    res.json({
      success: true,
      issues: issuesList.reverse(),
      dataMeta: {
        sourceSheet: 'Issues',
        sourceHealthy: cache.cacheSheetHealth?.issues === true,
        lastRefreshAttemptAt: cache.cacheUpdatedAt || '',
        lastSuccessfulSyncAt: cache.cacheSheetUpdatedAt?.issues || ''
      }
    });
  } catch (err) {
    console.error("Get Issues Error:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateIssue = async (req, res) => {
  const { rowNumber, status, remarks } = req.body;
  if (useMysqlSupportIssues()) {
    try {
      const user = req.portalUser || {};
      if (!user.email) return res.status(401).json({ success: false, message: 'Sign in again to continue.' });
      const nextStatus = String(status || '').trim();
      const nextRemarks = String(remarks || '').trim().slice(0, 2000);
      if (!rowNumber || !['Pending', 'Resolved'].includes(nextStatus)) {
        return res.status(400).json({ success: false, message: 'Choose an issue and a valid status.' });
      }
      const issue = await mysqlSupportIssues.findIssue(rowNumber);
      if (!issue) return res.status(404).json({ success: false, message: 'Issue not found.' });
      const hasIssueAccess = isPlacementTrackerAdmin(user) || isPlacementTrackerTpo(user)
        ? hasPlacementBranchAccess(issue.branch_name, user)
        : hasAccess(issue.branch_name, issue.course_name || 'Unknown', user.role,
          user.assignedBranchesArray, user.assignedCourse, user.department);
      if (!hasIssueAccess) return res.status(403).json({ success: false, message: 'This issue is outside your branch or course assignment.' });
      await mysqlSupportIssues.updateIssue({
        id: issue.id, status: nextStatus, remarks: nextRemarks, actorEmail: user.email,
        requestId: req.portalAuditRequestId,
      });
      return res.json({ success: true, message: 'Issue updated!' });
    } catch (error) {
      console.error('Update MySQL issue error:', error.message);
      return res.status(error.status || 503).json({ success: false, message: error.status ? error.message : 'Issue could not be updated. Please retry shortly.' });
    }
  }
  try {
    const issueSheet = doc.sheetsByTitle["Issues"];
    if (!issueSheet) return res.status(503).json({ success: false, message: 'Issues register is unavailable.' });
    const rows = await issueSheet.getRows({ offset: rowNumber - 2, limit: 1 });
    if (rows.length > 0) {
      const user = req.portalUser;
      const issueBranch = getValByHeader(rows[0], ['branch']);
      const studentName = getValByHeader(rows[0], ['name', 'studentname']);
      const student = (getCache()?.students || []).find(row => normalizePlacementText(getValByHeader(row, ['name', 'studentname'])) === normalizePlacementText(studentName));
      const issueCourse = getValByHeader(rows[0], ['course']) || (student && getValByHeader(student, ['course'])) || '';
      const hasIssueAccess = isPlacementTrackerAdmin(user) || isPlacementTrackerTpo(user)
        ? hasPlacementBranchAccess(issueBranch, user)
        : hasAccess(issueBranch, issueCourse, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department);
      if (!hasIssueAccess) {
        return res.status(403).json({ success: false, message: 'This issue is outside your branch or course assignment.' });
      }
      rows[0].assign({ 'Status': status, 'Remarks': remarks }); await rows[0].save(); refreshCache(); res.json({ success: true, message: "Issue updated!" });
    }
    else { res.status(404).json({ success: false, message: "Row not found." }); }
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

const readLiveTpoLogRows = async () => {
  await loadDocInfo();
  const sheet = doc.sheetsByTitle['TPO_Log'];
  if (!sheet) throw new Error('The TPO_Log source sheet is unavailable.');
  return sheet.getRows();
};

exports.getReports = async (req, res) => {
  const { assignedBranchesArray, role, assignedCourse, department } = req.body;
  const reportUser = req.portalUser || {};
  const checkAccess = (rBranch, rCourse) => hasAccess(
    rBranch,
    rCourse,
    reportUser.role || role,
    Array.isArray(reportUser.assignedBranchesArray) ? reportUser.assignedBranchesArray : assignedBranchesArray,
    reportUser.assignedCourse ?? assignedCourse,
    reportUser.department ?? department
  );
  const checkPlacementReportAccess = (rBranch, rCourse) => isPlacementTrackerAdmin(reportUser) || isPlacementTrackerTpo(reportUser)
    ? hasPlacementBranchAccess(rBranch, reportUser)
    : hasPlacementAccess(rBranch, rCourse, reportUser);
  const checkAssignedBranchAccess = (rBranch, rCourse) => isPlacementTrackerAdmin(reportUser) || isPlacementTrackerTpo(reportUser)
    ? hasPlacementBranchAccess(rBranch, reportUser)
    : checkAccess(rBranch, rCourse);
  const reportRole = String(reportUser.role || role || '').toUpperCase();
  const isCentralTeamReportUser = isCentralPlacementTeam(reportUser);
  const isAdminReportUser = isPortalAdmin(reportUser) || reportRole.includes('ADMIN') || ['GENERAL MANAGER', 'ZONAL PLACEMENT HEAD', 'TECHNICAL HEAD'].includes(reportRole);

  if (req.body?.refreshSource === true) void refreshCache();
  let cache = getCache();
  if (!cache?.cacheUpdatedAt) {
    // A full spreadsheet sync can take longer than the web request window.
    // Start/coalesce it in the background and let the UI retry instead of
    // holding every Reports/Dashboard request open until all workbooks finish.
    void refreshCache();
    return res.status(503).json({ success: false, message: 'Report data is still syncing. Please retry shortly.' });
  }
  let students = [], applications = [], issues = [], talentino = [], tpoLogs = [], placementReportLogs = [];
  // Reports use the shared two-minute cache instead of issuing separate full
  // TPO_Log and TPO_Stats reads for each page load. Manual source refreshes are
  // explicit, and cache health/timestamps below show when source data was last
  // confirmed by Google Sheets.
  const sourceTpoLogs = Array.isArray(cache.tpoLogs) ? cache.tpoLogs : [];
  const tpoLogSourceReadAt = cache.cacheSheetUpdatedAt?.tpoLogs || '';
  const tpoLogSourceHealthy = cache.cacheSheetHealth?.tpoLogs === true;
  
  const placedStudentRolls = new Set();
  const placedStudentNameBranches = new Set();
  sourceTpoLogs.forEach(log => {
    if (isTpoActionLog(log, getValByHeader)) return;
    if (normalizePlacementText(getValByHeader(log, ['status'])) !== 'placed') return;
    const roll = normalizePlacementText(getValByHeader(log, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(log, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(log, ['branch', 'sittingbranch']));
    if (roll) placedStudentRolls.add(roll);
    else if (name && branch) placedStudentNameBranches.add(`${name}|${branch}`);
  });

  (cache.students || []).forEach(row => {
    if(!checkPlacementReportAccess(getValByHeader(row, ['branch']), getValByHeader(row, ['course']))) return;
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(row, ['branch']));
    const isPlacedInTpoLog = (roll && placedStudentRolls.has(roll)) || (name && placedStudentNameBranches.has(`${name}|${branch}`));
    students.push({ 
      name: getValByHeader(row, ['name']), 
      roll: getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']),
      branch: getValByHeader(row, ['branch']), 
      course: getValByHeader(row, ['course']), 
      status: getValByHeader(row, ['status']), 
      placementStatus: isPlacedInTpoLog ? 'Placed' : getFirstNonEmptyValByHeader(row, ['placementstatus', 'placementstatsu', 'placementstat']),
      coursePercentage: getValByHeader(row, ['coursepercentage']),
      timestamp: getValByHeader(row, ['timestamp']) // 🚨 Added to plot the Area Chart applications
    });
  });

  // One portal-wide placement-pending total is shared with every report view.
  // TPO_Log placements override a stale student-sheet placement status.
  const portalPlacementPending = (cache.students || []).reduce((count, row) => {
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(row, ['branch']));
    const placedInTpoLog = (roll && placedStudentRolls.has(roll))
      || (name && placedStudentNameBranches.has(`${name}|${branch}`));
    const placementStatus = placedInTpoLog ? 'Placed' : getFirstNonEmptyValByHeader(row, ['placementstatus', 'placementstatsu', 'placementstat']);
    return count + (isPlacementEligiblePending(placementStatus, getValByHeader(row, ['coursepercentage'])) ? 1 : 0);
  }, 0);
  
  const studentsByRoll = new Map();
  const studentsByName = new Map();
  (cache.students || []).forEach(student => {
    const roll = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const name = normalizePlacementText(getValByHeader(student, ['studentname', 'name']));
    if (roll && !studentsByRoll.has(roll)) studentsByRoll.set(roll, student);
    if (name) {
      if (!studentsByName.has(name)) studentsByName.set(name, []);
      studentsByName.get(name).push(student);
    }
  });
  const studentForApplication = row => {
    const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    if (roll && studentsByRoll.has(roll)) return studentsByRoll.get(roll);
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const matches = name ? studentsByName.get(name) || [] : [];
    return matches.length === 1 ? matches[0] : null;
  };
  (cache.applications || []).forEach(row => {
    const name = getValByHeader(row, ['studentname', 'name', 'candidate']);
    const roll = getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']);
    const jobId = getValByHeader(row, ['jobid', 'job id']);
    const company = getValByHeader(row, ['companyname', 'company']);
    const position = getValByHeader(row, ['position', 'role']);
    // Ignore empty padding rows returned by Google Sheets.
    if (!name && !roll && !jobId && !company && !position) return;

    const student = studentForApplication(row);
    const branch = getValByHeader(row, ['branch', 'sittingbranch']) || getValByHeader(student, ['branch', 'sittingbranch']);
    const course = getValByHeader(row, ['course', 'program']) || getValByHeader(student, ['course', 'program']);
    const isTpoOpeningReport = isPlacementTrackerTpo(reportUser);
    if (isTpoOpeningReport && !isOwnedPlacementApplication(row, reportUser)) return;
    if (!isTpoOpeningReport && !checkPlacementReportAccess(branch, course)) return;
    applications.push({
      rowNumber: row.rowNumber,
      name: name || getValByHeader(student, ['studentname', 'name']),
      roll: roll || getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']),
      jobId,
      company,
      position,
      // A sheet may have a Timestamp column that is blank for an older row
      // while Date Applied or another date field is populated. Pick the first
      // non-empty value so the monthly application trend does not drop it.
      date: getFirstNonEmptyValByHeader(row, ['timestamp', 'dateapplied', 'applicationdate', 'appliedat', 'createdat', 'submittedat', 'date', 'time']),
      status: getValByHeader(row, ['status']),
      remarks: getValByHeader(row, ['remarks']),
      tpoName: getPlacementApplicationOwner(row) || '',
      branch,
      course
    });
  });
  
  (cache.issues || []).forEach(row => {
    if (checkAssignedBranchAccess(getValByHeader(row, ['branch']), getValByHeader(row, ['course']))) issues.push({ name: getValByHeader(row, ['name']), branch: getValByHeader(row, ['branch']), details: getValByHeader(row, ['issuedetails']), status: getValByHeader(row, ['status']), remarks: getValByHeader(row, ['remarks']) });
  });
  
  (cache.tAtt || []).forEach(row => {
    if (checkAssignedBranchAccess(getValByHeader(row, ['branch']), getValByHeader(row, ['course']))) talentino.push({ name: getValByHeader(row, ['name']), branch: getValByHeader(row, ['branch']), date: getValByHeader(row, ['check-in', 'date']), rating: getValByHeader(row, ['rating']), notes: getValByHeader(row, ['notes']) });
  });
  
  let vacancies = (cache.vacancies || []).map(row => ({ id: getValByHeader(row, ['jobid', 'id']) || '', company: getValByHeader(row, ['company']) || '', location: getValByHeader(row, ['location']) || '', mode: getValByHeader(row, ['mode']) || '', status: getValByHeader(row, ['status']) || 'Open', course: getValByHeader(row, ['course']) || '', date: getValByHeader(row, ['lastdate', 'date']) || '' }));
  let events = (cache.events || []).map(row => ({
    date: getValByHeader(row, ['dateoftheevent', 'date']) || '',
    tpo: getValByHeader(row, ['createdby', 'tpo', 'placementofficer']) || '',
    type: getValByHeader(row, ['event', 'type']) || '',
    title: getValByHeader(row, ['title']) || '',
    branch: getValByHeader(row, ['branch']) || ''
  }));

  // The reports page uses this array only to seed the TPO selector when the
  // user directory is unavailable. Return distinct names instead of copying
  // every historical TPO_Log row into the report response.
  const reportTpoNames = new Set();
  const resolvePlacementLocation = createPlacementLocationResolver(getValByHeader, cache);
  sourceTpoLogs.forEach(row => {
    if (!checkPlacementReportAccess(getValByHeader(row, ['branch']), getValByHeader(row, ['course']))) return;
    const name = getPlacementTpoOwner(row);
    if (name) reportTpoNames.add(name.trim());
  });
  tpoLogs = [...reportTpoNames].sort((a, b) => a.localeCompare(b)).map(name => ({ placementofficer: name }));

  // Count every canonical placement row, including repeat placements. Do not
  // depend on the derived Placed_Students cache; it can lag during a partial
  // Sheets sync. TPO action-history snapshots are filtered above.
  sourceTpoLogs.forEach(row => {
    if (isTpoActionLog(row, getValByHeader)) return;
    if (normalizePlacementText(getValByHeader(row, ['status'])) !== 'placed') return;
    const owner = getPlacementTpoOwner(row);
    const belongsToUser = isPlacementTrackerTpo(reportUser)
      ? placementOwnerMatchesUser(owner, reportUser)
      : isCentralTeamReportUser || isAdminReportUser || checkPlacementReportAccess(getValByHeader(row, ['branch']), getValByHeader(row, ['course']));
    if (!belongsToUser) return;
    try {
      const locationInfo = resolvePlacementLocation(row);
      // The report and dashboard charts need a small set of placement fields.
      // Returning every historical TPO_Log column made the shared response
      // needlessly large and slowed the same payload for every portal tab.
      placementReportLogs.push({
        'Student Name': getValByHeader(row, ['studentname', 'name']),
        'Roll Number': getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
        'Company Name': getValByHeader(row, ['companyname', 'company']),
        Position: getValByHeader(row, ['position', 'role']),
        Status: getValByHeader(row, ['status']),
        'Date Placed': getValByHeader(row, ['dateplaced']),
        Timestamp: getValByHeader(row, ['timestamp']),
        Date: getValByHeader(row, ['date']),
        'Placement Officer': owner,
        Branch: getValByHeader(row, ['branch', 'sittingbranch']),
        Course: getValByHeader(row, ['course', 'program']),
        'Joining Status': getValByHeader(row, ['joiningstatus']),
        'Multiple Placement': getValByHeader(row, ['multipleplacement']),
        'Dual Placement': getValByHeader(row, ['dualplacement']),
        'PACKAGE (LPA)': getValByHeader(row, ['package', 'salary']),
        'International Placement': locationInfo.internationalPlacement,
        isInternationalPlacement: locationInfo.isInternationalPlacement === true,
        ...locationInfo,
        rowNumber: row.rowNumber,
        sourceSheet: 'TPO_Log'
      });
    }
    catch (error) {}
  });
  // 🚨 EXPORT TPO STATS FOR FRONTEND
  let tpoStatsList = [];
  const reportTpoStatsRows = Array.isArray(cache.tpoStats) ? cache.tpoStats : [];
  const tpoStatsSourceHealthy = cache.cacheSheetHealth?.tpoStats === true;
  const reportUserIdentities = new Set([
    reportUser.name, reportUser.email, reportUser.username, reportUser.loginId, reportUser.employeeId, reportUser.empId
  ].map(normalizePlacementText).filter(Boolean));
  const reportUserAccountKeys = new Set([
    reportUser.email, reportUser.username, reportUser.loginId, reportUser.employeeId, reportUser.empId
  ].map(normalizePlacementText).filter(Boolean));
  const accountRows = [...(cache.contacts || []), ...(cache.users || [])];
  const matchingAccountRows = accountRows.filter(account => {
    const accountKeys = [
      getValByHeader(account, ['email', 'mailid', 'mail']),
      getValByHeader(account, ['username', 'loginid', 'login_id', 'userid', 'employeeid', 'empid'])
    ].map(normalizePlacementText).filter(Boolean);
    if (accountKeys.some(key => reportUserAccountKeys.has(key))) return true;
    const accountName = normalizePlacementText(getValByHeader(account, ['name', 'username']));
    return reportUserAccountKeys.size === 0 && accountName && accountName === normalizePlacementText(reportUser.name);
  });
  matchingAccountRows.forEach(account => {
    [
      getValByHeader(account, ['name', 'tponame', 'placementofficer']),
      getValByHeader(account, ['email', 'mailid', 'mail']),
      getValByHeader(account, ['username', 'loginid', 'login_id', 'userid']),
      getValByHeader(account, ['employeeid', 'empid'])
    ].map(normalizePlacementText).filter(Boolean).forEach(identity => reportUserIdentities.add(identity));
  });
  reportTpoStatsRows.forEach(r => {
    try {
      const row = typeof r?.toObject === 'function' ? r.toObject() : r;
      const owner = getValByHeader(r, ['user', 'tponame', 'placementofficer']) || getValByHeader(row, ['user', 'tponame', 'placementofficer']);
      const ownerMatches = reportUserIdentities.has(normalizePlacementText(owner));
      if (isAdminReportUser || isCentralTeamReportUser || ownerMatches) tpoStatsList.push(row);
    } catch(e) {}
  });

  const activeContactTpos = isAdminReportUser
    ? getHiringTpoOptions(cache.contacts || []).map(tpo => ({
      name: tpo.name,
      userName: tpo.name,
      email: tpo.email,
      assignedBranches: tpo.branches,
      status: tpo.status,
    }))
    : [];
  const activeUserSheetTpos = isAdminReportUser && activeContactTpos.length === 0
    ? (cache.users || []).filter(row => {
      const role = getValByHeader(row, ['role', 'portalrole']);
      const status = getValByHeader(row, ['status', 'userstatus']).trim().toLowerCase();
      return isPlacementTrackerTpo({ role }) && !/^(inactive|disabled|removed|terminated|left)$/.test(status);
    }).map(row => ({
      name: getValByHeader(row, ['name', 'username', 'fullname']).trim(),
      userName: getValByHeader(row, ['name', 'username', 'fullname']).trim(),
      email: getValByHeader(row, ['email', 'mailid', 'mail']).trim(),
      sittingBranch: getValByHeader(row, ['sittingbranch', 'branch']).trim(),
      assignedBranches: getValByHeader(row, ['assignedbranches', 'sittingbranch', 'branch']).trim(),
      empId: getValByHeader(row, ['empid', 'employeeid']).trim(),
      status: getValByHeader(row, ['status', 'userstatus']).trim() || 'active',
    })).filter(tpo => tpo.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tpo.email))
    : [];
  let mysqlDirectoryTpos = [];
  if (isAdminReportUser && !activeContactTpos.length && !activeUserSheetTpos.length) {
    try {
      const [contactTable, userTable] = await Promise.all([
        MysqlSheetArchiveService.records('Contact'),
        MysqlSheetArchiveService.records('User'),
      ]);
      const contactRows = makeArchiveSheetRows('Contact', contactTable);
      const userRows = makeArchiveSheetRows('User', userTable);
      const tposFromContacts = getHiringTpoOptions(contactRows).map(tpo => ({
        name: tpo.name,
        userName: tpo.name,
        email: tpo.email,
        assignedBranches: tpo.branches,
        status: tpo.status || 'active',
      }));
      const tposFromUsers = userRows.filter(row => {
        const role = [
          getValByHeader(row, ['role', 'portalrole']),
          getValByHeader(row, ['position', 'designation']),
        ].filter(Boolean).join(' ');
        const status = getValByHeader(row, ['status', 'userstatus']).trim().toLowerCase();
        return isPlacementTrackerTpo({ role }) && !/^(inactive|disabled|removed|terminated|left)$/.test(status);
      }).map(row => ({
        name: getValByHeader(row, ['name', 'username', 'fullname']).trim(),
        userName: getValByHeader(row, ['name', 'username', 'fullname']).trim(),
        email: getValByHeader(row, ['email', 'mailid', 'mail']).trim(),
        sittingBranch: getValByHeader(row, ['sittingbranch', 'branch']).trim(),
        assignedBranches: getValByHeader(row, ['assignedbranches', 'sittingbranch', 'branch']).trim(),
        empId: getValByHeader(row, ['empid', 'employeeid']).trim(),
        status: getValByHeader(row, ['status', 'userstatus']).trim() || 'active',
      }));
      mysqlDirectoryTpos = [...tposFromContacts, ...tposFromUsers]
        .filter(tpo => tpo.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tpo.email))
        .filter((tpo, index, list) => list.findIndex(item => item.email.toLowerCase() === tpo.email.toLowerCase()) === index);
    } catch (error) {
      console.warn('[REPORTS] MySQL TPO directory fallback failed:', error.message || error);
    }
  }
  const activeReportTpos = activeContactTpos.length ? activeContactTpos
    : activeUserSheetTpos.length ? activeUserSheetTpos
      : mysqlDirectoryTpos;

  res.json({
    success: true,
    students,
    applications,
    issues,
    talentino,
    vacancies,
    events,
    tpoLogs,
    placementReportLogs,
    portalPlacementPending,
    tpoStats: tpoStatsList,
    activeTpos: activeReportTpos,
    dataMeta: {
      lastRefreshAttemptAt: cache.cacheUpdatedAt || '',
      tpoLogSourceReadAt,
      tpoLogSourceHealthy,
      tpoLogSourceRowCount: sourceTpoLogs.length,
      tpoStatsSourceHealthy,
      sheetLastSuccessfulSyncAt: cache.cacheSheetUpdatedAt || {},
      sheetHealth: cache.cacheSheetHealth || {},
      failedSheets: cache.cacheFailedSheets || [],
      cacheRefreshInProgress: isCacheRefreshInProgress()
    }
  });
};

exports.getPlacementClassificationSuggestion = async (req, res) => {
  const user = req.portalUser || {};
  if (!isPlacementTrackerTpo(user) && !isPlacementTrackerAdmin(user)) {
    return res.status(403).json({ success: false, message: 'Only TPOs and placement administrators can check placement classifications.' });
  }

  const input = req.body || {};
  const name = normalizePlacementText(input.name);
  const roll = normalizePlacementText(input.roll);
  const phone = normalizePlacementText(input.phone);
  const email = normalizePlacementText(input.email);
  const branch = normalizePlacementText(input.branch).replace(/branch/g, '');
  const company = normalizePlacementText(input.company);
  const monthYearKey = value => {
    const match = formatIndiaDate(value).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return match ? `${match[3]}-${match[2]}` : '';
  };
  const selectedMonth = monthYearKey(input.datePlaced);
  const excludedRow = Number(input.excludeRowNumber) || 0;
  const excludedRecordId = String(input.excludeRecordId || '');
  const unusableRolls = new Set(['noroll', 'norollnumber', 'na', 'none', 'null', 'unknown', 'notavailable', '0']);
  const usableRoll = roll && !unusableRolls.has(roll) ? roll : '';

  if ((!usableRoll && !email && !phone && !name) || !company || !selectedMonth) {
    return res.status(400).json({ success: false, message: 'Enter a student identifier, company, and placement date to check the suggestion.' });
  }

  try {
    const sourceRows = useMysqlPlacementTracker()
      ? (await mysqlPlacementTracker.listPlacedStudents({
        user, isAdmin: isPlacementTrackerAdmin(user), isTpo: isPlacementTrackerTpo(user),
      })).map(row => ({ ...row, ...createHeaderBackedRow(row), _trackerRecordId: row.recordId }))
      : await readLiveTpoLogRows();
    const matchesStudent = row => {
      if (excludedRecordId && String(row?._trackerRecordId || '') === excludedRecordId) return false;
      if (!excludedRecordId && Number(row?.rowNumber) === excludedRow) return false;
      if (isTpoActionLog(row, getValByHeader) || normalizePlacementText(getValByHeader(row, ['status'])) !== 'placed') return false;
      const rowRoll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const rowEmail = normalizePlacementText(getValByHeader(row, ['mailid', 'email', 'studentemail']));
      const rowPhone = normalizePlacementText(getValByHeader(row, ['contact', 'phone', 'mobilenumber']));
      const rowName = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
      const rowBranch = normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch'])).replace(/branch/g, '');

      if (usableRoll && rowRoll && !unusableRolls.has(rowRoll)) return usableRoll === rowRoll;
      if (email && rowEmail) return email === rowEmail;
      if (phone && rowPhone) return phone === rowPhone;
      return Boolean(name && rowName === name && (!branch || !rowBranch || branch === rowBranch));
    };
    const differentCompanyRecords = sourceRows.filter(row => matchesStudent(row)
      && normalizePlacementText(getValByHeader(row, ['companyname', 'company']))
      && normalizePlacementText(getValByHeader(row, ['companyname', 'company'])) !== company);
    const sameMonthDifferentCompany = differentCompanyRecords.some(row => {
      const rowMonth = monthYearKey(getValByHeader(row, ['dateplaced', 'timestamp', 'date']));
      return rowMonth && rowMonth === selectedMonth;
    });
    const suggestedStatus = sameMonthDifferentCompany
      ? 'Dual Placement'
      : differentCompanyRecords.length ? 'Multiple Placement' : '';
    const suggestionReason = sameMonthDifferentCompany
      ? 'A different-company placement for this student is recorded in the same month.'
      : differentCompanyRecords.length
        ? 'This student has a different-company placement in another month or year.'
        : '';

    return res.json({ success: true, suggestedStatus, suggestionReason });
  } catch (error) {
    console.error('Could not check placement classification suggestion:', error.message);
    return res.status(503).json({ success: false, message: `Placement history could not be checked: ${error.message}` });
  }
};

exports.getPlacedStudents = async (req, res) => {
  const user = req.portalUser || {};
  if (useMysqlPlacementTracker()) {
    try {
      const records = await mysqlPlacementTracker.listPlacedStudents({
        user,
        isAdmin: isPlacementTrackerAdmin(user),
        isTpo: isPlacementTrackerTpo(user),
      });
      return res.json({
        success: true,
        records,
        dataMeta: {
          source: 'MySQL',
          sourceStatus: 'placement_tracker_records.status',
          recordCount: records.length,
          sourceHealthy: true,
        },
      });
    } catch (error) {
      console.error('MySQL placed-student list failed:', error.message);
      return res.status(error.status || 500).json({ success: false, message: error.message || 'Placement records could not be loaded from MySQL.' });
    }
  }
  const cache = getCache();
  if (!cache?.cacheUpdatedAt) {
    void refreshCache();
    return res.status(503).json({ success: false, message: 'Placement records are still syncing. Please retry shortly.' });
  }
  const sourceRows = Array.isArray(cache.tpoLogs) ? cache.tpoLogs : [];
  const sourceReadAt = cache.cacheSheetUpdatedAt?.tpoLogs || cache.cacheUpdatedAt || '';
  const records = [];
  const resolvePlacementLocation = createPlacementLocationResolver(getValByHeader, cache || {});

  for (const row of sourceRows) {
    if (isTpoActionLog(row, getValByHeader)) continue;
    if (normalizePlacementText(getValByHeader(row, ['status'])) !== 'placed') continue;

    const owner = getPlacementTpoOwner(row);
    const branch = getValByHeader(row, ['branch', 'sittingbranch']);
    const course = getValByHeader(row, ['course', 'program']);
    const allowed = isPlacementTrackerAdmin(user)
      || (isPlacementTrackerTpo(user)
        ? placementOwnerMatchesUser(owner, user) || (!owner && hasPlacementBranchAccess(branch, user))
        : hasPlacementAccess(branch, course, user));
    if (!allowed) continue;

    try {
      const locationInfo = resolvePlacementLocation(row);
      records.push({ ...row.toObject(), rowNumber: row.rowNumber, sourceSheet: 'TPO_Log', ...locationInfo });
    }
    catch (error) { console.warn('Could not serialize a placed-student TPO_Log row:', error.message); }
  }

  res.json({
    success: true,
    records,
    dataMeta: {
      sourceSheet: 'TPO_Log',
      sourceStatusColumn: 'Status (column N)',
      sourceHealthy: cache.cacheSheetHealth?.tpoLogs === true,
      sourceRowCount: sourceRows.length,
      sourceReadAt,
      lastRefreshAttemptAt: cache?.cacheUpdatedAt || '',
      lastSuccessfulSyncAt: sourceReadAt
    }
  });
};

exports.deletePlacedStudent = async (req, res) => {
  const user = req.portalUser || {};
  const approvalExecution = Boolean(req.deleteApprovalExecution);
  if (!isPlacementTrackerAdmin(user) && !isPlacementTrackerTpo(user) && !approvalExecution) {
    return res.status(403).json({ success: false, message: 'Only TPOs and placement administrators can delete placed-student records.' });
  }

  const rowNumber = Number.parseInt(req.body?.rowNumber, 10);
  const recordId = String(req.body?.recordId || '');
  if ((!Number.isInteger(rowNumber) || rowNumber < 2) && !/^tracker:[0-9a-f-]{36}$/i.test(recordId)) {
    return res.status(400).json({ success: false, message: 'A valid TPO_Log row is required.' });
  }

  if (useMysqlPlacementTracker()) {
    try {
      const result = await mysqlPlacementTracker.deletePlacedStudent({
        user,
        isAdmin: isPlacementTrackerAdmin(user),
        isTpo: isPlacementTrackerTpo(user),
        rowNumber,
        recordId,
        expected: req.body?.expected || {},
        reason: req.body?.reason || '',
        approvalRequestId: approvalExecution ? String(req.deleteApprovalExecution.requestId || '') : '',
      });
      if (result.request) {
        return res.status(202).json({
          success: true,
          requestSubmitted: true,
          requestId: result.request.requestId,
          message: 'Deletion request sent to Gifty for approval. The placement remains visible until approval.',
        });
      }
      return res.json({
        success: true,
        message: 'Placed-student record archived. Its application history remains available.',
        deleted: result.deleted,
      });
    } catch (error) {
      console.error('MySQL placed-student deletion failed:', error.message);
      return res.status(error.status || 500).json({ success: false, message: error.message || 'The placement could not be archived.' });
    }
  }

  let auditRecord = null;
  let auditIntentSaved = false;
  let deletionCompleted = false;
  try {
    await loadDocInfo();
    const logSheet = doc.sheetsByTitle['TPO_Log'];
    const applicationSheet = doc.sheetsByTitle['Opening_Applied'];
    if (!logSheet || !applicationSheet) {
      return res.status(503).json({ success: false, message: 'TPO_Log or Opening_Applied is unavailable; no records were deleted.' });
    }

    const placementsSpreadsheetId = getSpreadsheetIdForSheetName('TPO_Log');
    if (!placementsSpreadsheetId || placementsSpreadsheetId !== getSpreadsheetIdForSheetName('Opening_Applied')) {
      return res.status(503).json({ success: false, message: 'TPO_Log and Opening_Applied are not in the same configured spreadsheet, so the delete cannot be performed safely.' });
    }

    // Read the live row instead of trusting a row object or identity sent by the browser.
    const [logRow] = await logSheet.getRows({ offset: rowNumber - 2, limit: 1 });
    if (!logRow || Number(logRow.rowNumber) !== rowNumber) {
      return res.status(404).json({ success: false, message: 'This placement row no longer exists. Refresh the page and try again.' });
    }

    const record = {
      name: getValByHeader(logRow, ['studentname', 'name', 'candidate']),
      roll: getValByHeader(logRow, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
      jobId: getValByHeader(logRow, ['jobid', 'job id']),
      company: getValByHeader(logRow, ['companyname', 'company']),
      position: getValByHeader(logRow, ['position', 'role']),
      branch: getValByHeader(logRow, ['branch', 'sittingbranch']),
      course: getValByHeader(logRow, ['course', 'program']),
      owner: getValByHeader(logRow, ['placementofficer', 'tpo', 'tponame', 'createdby']),
      status: getValByHeader(logRow, ['status']),
      entrySource: getValByHeader(logRow, ['entrysource', 'recordorigin', 'origin']) || 'TPO_Log'
    };

    if (normalizePlacementText(record.status) !== 'placed') {
      return res.status(409).json({ success: false, message: 'This TPO_Log row is no longer marked Placed. Refresh the page before deleting.' });
    }
    if (/^(yes|true|1)$/i.test(getValByHeader(logRow, ['tpoactionlog']))) {
      return res.status(409).json({ success: false, message: 'This is a placement action-history row and cannot be deleted from the Placed Students page.' });
    }

    const expected = req.body?.expected || {};
    const expectedFields = [
      ['roll', record.roll], ['name', record.name], ['jobId', record.jobId],
      ['company', record.company], ['position', record.position]
    ];
    const staleIdentity = expectedFields.some(([key, current]) => {
      const supplied = String(expected[key] ?? '').trim();
      return supplied && normalizePlacementText(supplied) !== normalizePlacementText(current);
    });
    if (staleIdentity) {
      return res.status(409).json({ success: false, message: 'The placement details changed after this list loaded. Refresh the page and check the record again.' });
    }

    if (!isPlacementTrackerAdmin(user) && !approvalExecution) {
      const allowed = record.owner
        ? placementOwnerMatchesUser(record.owner, user)
        : hasPlacementBranchAccess(record.branch, user);
      if (!allowed) {
        return res.status(403).json({ success: false, message: 'You can delete only placements assigned to you. Ask a placement administrator if this record needs correction.' });
      }
    }

    if (isPlacementTrackerTpo(user) && !approvalExecution) {
      const reason = String(req.body?.reason || '').trim();
      if (reason.length < 5) return res.status(400).json({ success: false, message: 'Add a short reason for this deletion request (at least 5 characters).' });
      const summary = `${record.name || 'Student'} · ${record.roll || 'No roll number'} · ${record.company || 'Company not listed'} · ${record.position || 'Position not listed'}`;
      const request = await createTpoDeleteRequest({
        requester: user,
        recordType: 'Placed student',
        targetId: `${record.roll || record.name}|${record.jobId || record.company}|${record.position}`,
        targetRowNumber: rowNumber,
        summary,
        snapshot: {
          type: 'placed-student',
          rowNumber,
          expected: { name: record.name, roll: record.roll, jobId: record.jobId, company: record.company, position: record.position },
          branch: record.branch,
          course: record.course,
          owner: record.owner,
          entrySource: record.entrySource
        },
        reason
      });
      try {
        await appendPlacementAudit(createPlacementAuditEvent({
          actor: user,
          action: 'Placed-student deletion requested',
          previousStatus: record.status,
          newStatus: 'Delete pending',
          record,
          details: `Request ${request.requestId} sent to Gifty for approval. Reason: ${reason}`,
          changedAt: request.requestedAt
        }));
      } catch (auditError) {
        console.error('Deletion request was saved, but its placement audit entry failed:', auditError.message);
      }
      return res.status(202).json({ success: true, requestSubmitted: true, requestId: request.requestId, message: 'Deletion request sent to Gifty for approval. The placement remains in the portal until she approves it.' });
    }

    const normalize = value => normalizePlacementText(value);
    const sameStudent = candidate => {
      const candidateRoll = getValByHeader(candidate, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']);
      if (record.roll && candidateRoll) return normalize(candidateRoll) === normalize(record.roll);
      const candidateName = getValByHeader(candidate, ['studentname', 'name', 'candidate']);
      return Boolean(record.name && candidateName && normalize(candidateName) === normalize(record.name));
    };
    const sameOpening = candidate => {
      const candidateJobId = getValByHeader(candidate, ['jobid', 'job id']);
      if (record.jobId && candidateJobId && normalize(candidateJobId) !== normalize(record.jobId)) return false;
      const candidateCompany = getValByHeader(candidate, ['companyname', 'company']);
      if (!record.company || !candidateCompany || normalize(candidateCompany) !== normalize(record.company)) return false;
      const candidatePosition = getValByHeader(candidate, ['position', 'role']);
      return !record.position || !candidatePosition || normalize(candidatePosition) === normalize(record.position);
    };

    const applicationRows = await applicationSheet.getRows();
    const matchingApplications = applicationRows.filter(row => sameStudent(row) && sameOpening(row));
    if (matchingApplications.length > 1) {
      return res.status(409).json({
        success: false,
        message: `Found ${matchingApplications.length} matching Opening_Applied rows. Nothing was deleted; ask an administrator to resolve the duplicate safely.`
      });
    }
    const applicationRow = matchingApplications[0] || null;

    const logSheetId = Number(logSheet.sheetId);
    const applicationSheetId = Number(applicationSheet.sheetId);
    const applicationRowNumber = applicationRow ? Number(applicationRow.rowNumber) : null;
    if (!Number.isInteger(logSheetId) || !Number.isInteger(applicationSheetId)) {
      return res.status(503).json({ success: false, message: 'Google Sheets tab metadata is unavailable; no records were deleted.' });
    }
    if (applicationRow && (!Number.isInteger(applicationRowNumber) || applicationRowNumber < 2)) {
      return res.status(409).json({ success: false, message: 'The matching Opening_Applied row has an invalid row reference; no records were deleted.' });
    }

    const placementAuditDetails = approvalExecution
      ? `Approved request ${req.deleteApprovalExecution.requestId}. TPO_Log row ${rowNumber}; matching Opening_Applied row ${applicationRow?.rowNumber || 'not found'}.`
      : `Delete requested from Placed Students. TPO_Log row ${rowNumber}; matching Opening_Applied row ${applicationRow?.rowNumber || 'not found'}.`;
    auditRecord = createPlacementAuditEvent({
      actor: user,
      action: approvalExecution ? 'Placed-student deletion approved' : 'Placed-student deletion requested',
      previousStatus: record.status,
      newStatus: approvalExecution ? 'Delete approved' : 'Delete pending',
      record,
      details: placementAuditDetails,
      changedAt: formatIndiaTimestamp()
    });
    // Require a durable audit entry before a destructive change is attempted.
    await appendPlacementAudit(auditRecord);
    auditIntentSaved = true;
    if (!(await flushPortalAuditEvents())) {
      return res.status(503).json({ success: false, message: 'The audit sheet could not confirm this delete request, so no placement rows were deleted. Please retry after the audit service recovers.' });
    }

    const requests = [
      { deleteDimension: { range: { sheetId: logSheetId, dimension: 'ROWS', startIndex: rowNumber - 1, endIndex: rowNumber } } }
    ];
    if (applicationRow) {
      requests.push({ deleteDimension: { range: { sheetId: applicationSheetId, dimension: 'ROWS', startIndex: applicationRowNumber - 1, endIndex: applicationRowNumber } } });
    }

    await google.sheets({ version: 'v4', auth: serviceAccountAuth }).spreadsheets.batchUpdate({
      spreadsheetId: placementsSpreadsheetId,
      requestBody: { requests }
    });
    deletionCompleted = true;
    if (approvalExecution) {
      logPortalAuditEvent({
        requestId: req.deleteApprovalExecution.requestId,
        actor: user,
        actorType: 'Human',
        source: 'Deletion approval workflow',
        action: 'Approved placement deletion executed',
        resource: 'TPO_Log',
        result: 'Success',
        details: { requestId: req.deleteApprovalExecution.requestId, name: record.name, roll: record.roll, company: record.company, position: record.position }
      });
    }

    const warnings = [];
    let projectionRebuilt = false;
    try {
      const refreshed = await refreshCache();
      if (!refreshed || getCache()?.cacheSheetHealth?.tpoLogs !== true) {
        warnings.push('The Placed_Students projection could not be refreshed because TPO_Log is not confirmed healthy. The source rows were deleted; ask an administrator to rebuild the projection.');
      } else {
        const rebuildResult = await rebuildPlacedStudentsFromTpoLogs();
        projectionRebuilt = Boolean(rebuildResult?.rebuilt);
        await refreshCache();
      }
    } catch (projectionError) {
      console.error('Placement deleted, but Placed_Students projection rebuild failed:', projectionError.message);
      warnings.push('The source rows were deleted, but Placed_Students could not be rebuilt. Ask an administrator to reconcile the placement projection.');
    }
    if (!applicationRow) warnings.push('No matching Opening_Applied row existed, so only TPO_Log and the Placed_Students projection were updated.');

    try {
      await appendPlacementAudit(createPlacementAuditEvent({
        actor: user,
        action: 'Placed student deleted',
        previousStatus: record.status,
        newStatus: 'Deleted',
        record,
        details: `${approvalExecution ? `Approved request ${req.deleteApprovalExecution.requestId}; ` : ''}Deleted TPO_Log row ${rowNumber}${applicationRow ? ` and Opening_Applied row ${applicationRow.rowNumber}` : ''}; Placed_Students projection ${projectionRebuilt ? 'rebuilt' : 'not confirmed rebuilt'}.`,
        changedAt: formatIndiaTimestamp()
      }));
    } catch (auditError) {
      console.error('Placement deleted, but completion audit entry could not be saved:', auditError.message);
      warnings.push('The placement was deleted, but its completion could not be added to the audit log.');
    }

    return res.json({
      success: true,
      message: 'Placed-student record deleted.',
      deleted: { tpoLog: true, openingApplied: Boolean(applicationRow), placedStudentsProjectionRebuilt: projectionRebuilt },
      warning: warnings.join(' ')
    });
  } catch (error) {
    console.error('Placed-student deletion failed:', error);
    if (auditIntentSaved && auditRecord && !deletionCompleted) {
      try {
        await appendPlacementAudit(createPlacementAuditEvent({
          actor: user,
          action: 'Placed-student deletion failed',
          previousStatus: auditRecord['Previous Status'],
          newStatus: 'Delete failed',
          record: {
            name: auditRecord['Student Name'], roll: auditRecord['Roll Number'], jobId: auditRecord['Job ID'],
            company: auditRecord.Company, position: auditRecord.Position, entrySource: auditRecord['Entry Source']
          },
          details: `Delete attempt failed before completion: ${error.message}`,
          changedAt: formatIndiaTimestamp()
        }));
      } catch (auditError) {
        console.error('Failed placement-delete attempt could not be logged:', auditError.message);
      }
    }
    return res.status(500).json({ success: false, message: `Could not delete this placement: ${error.message}` });
  }
};

exports.submitStudentEditRequest = async (req, res) => {
  const requester = req.portalUser || {};
  if (!isPlacementTrackerTpo(requester)) {
    return res.status(403).json({ success: false, message: 'Only TPOs can request full student detail changes.' });
  }
  const rowNumber = Number(req.body?.rowNumber);
  const submittedChanges = req.body?.changes;
  if (!Number.isInteger(rowNumber) || rowNumber < 2 || !submittedChanges || typeof submittedChanges !== 'object' || Array.isArray(submittedChanges)) {
    return res.status(400).json({ success: false, message: 'Choose a student and provide the proposed detail changes.' });
  }

  if (useMysqlStudentDirectory()) {
    try {
      const directory = await mysqlStudentDirectory.loadDirectoryRows();
      const student = (directory.students || []).find(row => Number(row.rowNumber) === rowNumber);
      if (!student) return res.status(404).json({ success: false, message: 'The selected student could not be found. Reload the directory and try again.' });
      const fields = typeof student.toObject === 'function' ? student.toObject() : {};
      const branch = getValByHeader(student, ['branch', 'branchname', 'sittingbranch']);
      if (!hasPlacementBranchAccess(branch, requester)) {
        return res.status(403).json({ success: false, message: 'This student is outside your assigned branches.' });
      }
      const fieldByKey = new Map(Object.keys(fields).map(header => [normalizePlacementHeader(header), header]));
      const originalData = {};
      const proposedData = {};
      for (const [submittedHeader, submittedValue] of Object.entries(submittedChanges).slice(0, 100)) {
        const header = fieldByKey.get(normalizePlacementHeader(submittedHeader));
        if (!header) return res.status(400).json({ success: false, message: `The student register does not contain the “${submittedHeader}” field.` });
        const oldValue = String(fields[header] ?? '');
        const proposedValue = String(submittedValue ?? '').slice(0, 10000);
        if (oldValue === proposedValue) continue;
        originalData[header] = oldValue;
        proposedData[header] = proposedValue;
      }
      const changedHeaders = Object.keys(proposedData);
      if (!changedHeaders.length) return res.status(400).json({ success: false, message: 'No student detail changes were made.' });
      const serializedSize = Buffer.byteLength(JSON.stringify(proposedData), 'utf8') + Buffer.byteLength(JSON.stringify(originalData), 'utf8');
      if (serializedSize > 180000) return res.status(413).json({ success: false, message: 'The requested changes are too large to review. Please shorten the long text fields.' });
      const studentName = getValByHeader(student, ['name', 'studentname']);
      const rollNumber = getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']);
      const summary = `${changedHeaders.length} field${changedHeaders.length === 1 ? '' : 's'}: ${changedHeaders.slice(0, 5).join(', ')}${changedHeaders.length > 5 ? ` +${changedHeaders.length - 5} more` : ''}`;
      const request = await mysqlStudentDirectory.createStudentEditRequest({
        sourceRowNumber: rowNumber, requester, studentRollNumber: rollNumber,
        studentName, studentBranch: branch, changeSummary: summary, originalData, proposedData,
      });
      return res.json({ success: true, ...request, message: 'Your student detail changes were sent to Gifty for approval. The student record has not changed yet.' });
    } catch (error) {
      console.error('Could not submit MySQL student detail change request:', error.message);
      return res.status(error.status || 500).json({ success: false, message: error.message || 'The student detail request could not be saved.' });
    }
  }

  try {
    await loadDocInfo();
    const mysqlDirectoryEnabled = useMysqlStudentDirectory();
    const studentSheet = doc.sheetsByTitle.Data;
    const cache = getCache() || {};
    let student = null;
    if (mysqlDirectoryEnabled) {
      const directory = await mysqlStudentDirectory.loadDirectoryRows();
      student = (directory.students || []).find(row => Number(row.rowNumber) === rowNumber) || null;
    } else {
      const cacheAgeMs = Date.now() - Date.parse(cache.cacheUpdatedAt || '');
      if (cache.cacheSheetHealth?.students !== true || !Number.isFinite(cacheAgeMs) || cacheAgeMs > 5 * 60 * 1000) {
        return res.status(503).json({ success: false, message: 'The student register is refreshing. Reload the directory and try again shortly.' });
      }
      student = (cache.students || []).find(row => Number(row.rowNumber) === rowNumber) || null;
    }
    if (!student || !studentSheet) return res.status(404).json({ success: false, message: 'The selected student could not be found. Reload the directory and try again.' });
    const branch = getValByHeader(student, ['branch', 'branchname', 'sittingbranch']);
    if (!hasPlacementBranchAccess(branch, requester)) {
      return res.status(403).json({ success: false, message: 'This student is outside your assigned branches.' });
    }

    if (!Array.isArray(studentSheet.headerValues) || !studentSheet.headerValues.length) await studentSheet.loadHeaderRow();
    const headers = studentSheet.headerValues || [];
    if (!headers.length || !Array.isArray(student._rawData)) {
      return res.status(503).json({ success: false, message: 'Student details are not ready for editing. Reload the directory and try again.' });
    }
    const mysqlStudentFields = mysqlDirectoryEnabled && typeof student.toObject === 'function' ? student.toObject() : null;
    const mysqlStudentFieldKeys = new Map(Object.keys(mysqlStudentFields || {}).map(key => [normalizePlacementHeader(key), key]));
    const headerByKey = new Map(headers.map(header => [normalizePlacementHeader(header), header]).filter(([key, header]) => key && header));
    const originalData = {};
    const proposedData = {};
    for (const [submittedHeader, submittedValue] of Object.entries(submittedChanges).slice(0, 100)) {
      const header = headerByKey.get(normalizePlacementHeader(submittedHeader));
      if (!header) return res.status(400).json({ success: false, message: `The student register does not contain the “${submittedHeader}” field.` });
      const columnIndex = headers.indexOf(header);
      const mysqlFieldKey = mysqlStudentFieldKeys.get(normalizePlacementHeader(submittedHeader))
        || mysqlStudentFieldKeys.get(normalizePlacementHeader(header));
      const oldValue = mysqlDirectoryEnabled
        ? String(mysqlFieldKey ? mysqlStudentFields[mysqlFieldKey] ?? '' : '')
        : String(student._rawData[columnIndex] ?? '');
      const proposedValue = String(submittedValue ?? '').slice(0, 10000);
      if (oldValue === proposedValue) continue;
      originalData[header] = oldValue;
      proposedData[header] = proposedValue;
    }
    const changedHeaders = Object.keys(proposedData);
    if (!changedHeaders.length) return res.status(400).json({ success: false, message: 'No student detail changes were made.' });
    const serializedSize = Buffer.byteLength(JSON.stringify(proposedData), 'utf8') + Buffer.byteLength(JSON.stringify(originalData), 'utf8');
    if (serializedSize > 180000) return res.status(413).json({ success: false, message: 'The requested changes are too large to review. Please shorten the long text fields.' });

    const pendingRequest = (cache.studentEditRequests || []).find(row =>
      Number(getValByHeader(row, ['studentrownumber'])) === rowNumber
      && ['pending', 'processing'].includes(String(getValByHeader(row, ['status']) || '').trim().toLowerCase())
    );
    if (pendingRequest) return res.status(409).json({ success: false, message: 'This student already has a pending detail change request. Gifty must review it before another one is submitted.' });

    const sheet = await ensureStudentEditRequestSheet();
    const requestId = `STU-EDIT-${randomBytes(10).toString('hex').toUpperCase()}`;
    const studentName = getValByHeader(student, ['name', 'studentname']);
    const rollNumber = getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']);
    const summary = `${changedHeaders.length} field${changedHeaders.length === 1 ? '' : 's'}: ${changedHeaders.slice(0, 5).join(', ')}${changedHeaders.length > 5 ? ` +${changedHeaders.length - 5} more` : ''}`;
    const values = {
      'Request ID': requestId,
      Status: 'Pending',
      'Requested At': formatIndiaTimestamp(),
      'Requested By Name': safeSheetText(requester.name, 160),
      'Requested By Email': safeSheetText(requester.email, 254),
      'Requested By Role': safeSheetText(requester.role, 100),
      'Student Row Number': rowNumber,
      'Student Roll Number': safeSheetText(rollNumber, 100),
      'Student Name': safeSheetText(studentName, 200),
      'Student Branch': safeSheetText(branch, 200),
      'Change Summary': safeSheetText(summary, 500),
      'Original Data JSON': JSON.stringify(originalData),
      'Proposed Data JSON': JSON.stringify(proposedData),
      'Reviewed By Name': '',
      'Reviewed By Email': '',
      'Reviewed At': '',
      'Decision Notes': '',
      'Execution Message': ''
    };
    const savedRow = await sheet.addRow(values);
    upsertRequestCacheRow('studentEditRequests', sheet, Number(savedRow?.rowNumber), values);
    logPortalAuditEvent({
      requestId,
      actor: requester,
      actorType: 'Human',
      source: 'Student detail approval workflow',
      action: 'Student detail change requested',
      resource: 'Student',
      result: 'Pending',
      details: { requestId, rowNumber, rollNumber, studentName, changedHeaders }
    });
    return res.json({ success: true, requestId, status: 'Pending', message: 'Your student detail changes were sent to Gifty for approval. The student record has not changed yet.' });
  } catch (error) {
    console.error('Could not submit student detail change request:', error.message);
    return res.status(500).json({ success: false, message: `The student detail request could not be saved: ${error.message}` });
  }
};

exports.getStudentEditRequests = async (req, res) => {
  if (!isTpoDeleteApprover(req.portalUser || {})) {
    return res.status(403).json({ success: false, message: 'Only gifty@ipcsglobal.com can review student detail changes.' });
  }
  if (useMysqlStudentDirectory()) {
    try {
      const requests = await mysqlStudentDirectory.listStudentEditRequests(req.query?.status || '');
      return res.json({ success: true, requests });
    } catch (error) {
      console.error('Could not load MySQL student detail change requests:', error.message);
      return res.status(503).json({ success: false, message: 'Student detail requests could not be loaded from MySQL.' });
    }
  }
  try {
    const sheet = await ensureStudentEditRequestSheet();
    const rows = await sheet.getRows();
    const requests = rows.map(serializeStudentEditRequest).sort((left, right) => Number(right.rowNumber) - Number(left.rowNumber));
    return res.json({ success: true, requests });
  } catch (error) {
    console.error('Could not load student detail change requests:', error.message);
    return res.status(503).json({ success: false, message: `Student detail requests could not be loaded: ${error.message}` });
  }
};

exports.reviewStudentEditRequest = async (req, res) => {
  const reviewer = req.portalUser || {};
  if (!isTpoDeleteApprover(reviewer)) {
    return res.status(403).json({ success: false, message: 'Only gifty@ipcsglobal.com can approve or reject student detail changes.' });
  }
  const requestId = String(req.params.requestId || '').trim();
  const decision = String(req.body?.decision || '').trim().toLowerCase();
  const decisionNotes = String(req.body?.notes || '').trim().slice(0, 1000);
  if (!requestId || !['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ success: false, message: 'Choose a student detail request and approve or reject it.' });
  }
  if (decision === 'reject' && !decisionNotes) return res.status(400).json({ success: false, message: 'Add a short reason before rejecting this request.' });
  if (useMysqlStudentDirectory()) {
    try {
      const result = await mysqlStudentDirectory.reviewStudentEditRequest({ requestId, decision, reviewer, decisionNotes });
      return res.json({ success: true, ...result, message: decision === 'approve'
        ? 'Student details were approved and updated in MySQL.'
        : 'Request rejected. No student details were changed.' });
    } catch (error) {
      console.error('MySQL student detail approval failed:', error.message);
      return res.status(error.status || 409).json({ success: false, message: error.message || 'The student details could not be reviewed.' });
    }
  }
  if (studentEditApprovalLocks.has(requestId)) return res.status(409).json({ success: false, message: 'This request is already being reviewed. Refresh the list in a moment.' });

  studentEditApprovalLocks.add(requestId);
  let requestRow = null;
  let requestSheet = null;
  let studentChangesApplied = false;
  let studentDatabaseApplied = false;
  try {
    requestSheet = await ensureStudentEditRequestSheet();
    const requests = await requestSheet.getRows();
    requestRow = requests.find(row => String(row.get('Request ID') || '').trim() === requestId);
    if (!requestRow) return res.status(404).json({ success: false, message: 'The student detail request was not found.' });
    const currentStatus = String(requestRow.get('Status') || '').trim().toLowerCase();
    if (!['pending', 'processing'].includes(currentStatus)) {
      return res.status(409).json({ success: false, message: `This request is already ${currentStatus || 'processed'}.` });
    }
    if (decision === 'reject' && currentStatus !== 'pending') {
      return res.status(409).json({ success: false, message: 'This request is already being applied. Refresh the list before taking another action.' });
    }

    const reviewedAt = formatIndiaTimestamp();
    const reviewerFields = {
      'Reviewed By Name': safeSheetText(reviewer.name, 160),
      'Reviewed By Email': TPO_DELETE_APPROVER_EMAIL,
      'Reviewed At': reviewedAt,
      'Decision Notes': safeSheetText(decisionNotes, 1000)
    };
    if (decision === 'reject') {
      requestRow.assign({ ...reviewerFields, Status: 'Rejected', 'Execution Message': 'No student details were changed.' });
      await requestRow.save();
      upsertRequestCacheRow('studentEditRequests', requestSheet, Number(requestRow.rowNumber), requestRow.toObject());
      logPortalAuditEvent({ requestId, actor: reviewer, actorType: 'Human', source: 'Student detail approval workflow', action: 'Student detail request rejected', resource: 'Student', result: 'Rejected', details: { requestId, notes: decisionNotes } });
      return res.json({ success: true, status: 'Rejected', message: 'Request rejected. No student details were changed.' });
    }

    const request = serializeStudentEditRequest(requestRow);
    const studentRowNumber = Number(request.studentRowNumber);
    if (!Number.isInteger(studentRowNumber) || studentRowNumber < 2) throw new Error('The saved student row number is invalid. No changes were applied.');
    const studentSheet = doc.sheetsByTitle.Data;
    if (!studentSheet) throw new Error('The student register is unavailable. No changes were applied.');
    const studentCache = getCache();
    if (!Array.isArray(studentSheet.headerValues) || !studentSheet.headerValues.length) await studentSheet.loadHeaderRow();
    const headers = studentSheet.headerValues || [];
    const headerMap = new Map(headers.map((header, index) => [normalizePlacementHeader(header), index]));
    const changedFields = Object.keys(request.proposedData || {});
    if (!changedFields.length) throw new Error('This request contains no proposed changes.');
    const fieldIndexes = changedFields.map(header => ({
      header: headers[headerMap.get(normalizePlacementHeader(header))],
      index: headerMap.get(normalizePlacementHeader(header))
    }));
    if (fieldIndexes.some(field => !field.header || !Number.isInteger(field.index))) throw new Error('One or more requested student fields no longer exist in the register. No changes were applied.');

    requestRow.assign({ ...reviewerFields, Status: 'Processing', 'Execution Message': 'Approval recorded; checking that the student row has not changed.' });
    await requestRow.save();
    upsertRequestCacheRow('studentEditRequests', requestSheet, Number(requestRow.rowNumber), requestRow.toObject());

    const liveResponse = await google.sheets({ version: 'v4', auth: serviceAccountAuth }).spreadsheets.values.get({
      spreadsheetId: getSpreadsheetIdForSheetName(studentSheet.title),
      range: `'${String(studentSheet.title).replace(/'/g, "''")}'!A${studentRowNumber}:ZZ${studentRowNumber}`
    });
    const liveValues = liveResponse.data.values?.[0] || [];
    if (!liveValues.length) throw new Error('The student row is missing from the live register. No changes were applied.');

    const alreadyApplied = fieldIndexes.every(({ index, header }) => String(liveValues[index] ?? '') === String(request.proposedData[header] ?? ''));
    if (alreadyApplied) studentChangesApplied = true;
    if (!alreadyApplied) {
      const conflicts = fieldIndexes.filter(({ index, header }) => String(liveValues[index] ?? '') !== String(request.originalData[header] ?? ''));
      if (conflicts.length) {
        const conflictMessage = `The student record changed after this request was submitted (${conflicts.map(field => field.header).join(', ')}). Reload the directory and submit a fresh request.`;
        requestRow.assign({ Status: 'Pending', 'Execution Message': safeSheetText(conflictMessage, 1000) });
        await requestRow.save();
        upsertRequestCacheRow('studentEditRequests', requestSheet, Number(requestRow.rowNumber), requestRow.toObject());
        return res.status(409).json({ success: false, message: conflictMessage });
      }
    }

    if (useMysqlStudentDirectory()) {
      await mysqlStudentDirectory.updateStudentProfileFields({
        rowNumber: studentRowNumber,
        actor: reviewer,
        changes: request.proposedData,
        requestId
      });
      studentDatabaseApplied = true;
    }

    if (!alreadyApplied) {
      const updates = fieldIndexes.map(({ header }) => ({
        range: `'${String(studentSheet.title).replace(/'/g, "''")}'!${placementColumnName(headerMap.get(normalizePlacementHeader(header)))}${studentRowNumber}`,
        values: [[String(request.proposedData[header] ?? '')]]
      }));
      await google.sheets({ version: 'v4', auth: serviceAccountAuth }).spreadsheets.values.batchUpdate({
        spreadsheetId: getSpreadsheetIdForSheetName(studentSheet.title),
        requestBody: { valueInputOption: 'RAW', data: updates }
      });
      studentChangesApplied = true;
    }
    const cachedStudent = (studentCache?.students || []).find(row => Number(row.rowNumber) === studentRowNumber);
    if (cachedStudent?._rawData) fieldIndexes.forEach(({ header, index }) => { cachedStudent._rawData[index] = String(request.proposedData[header] ?? ''); });

    requestRow.assign({ ...reviewerFields, Status: 'Approved', 'Execution Message': 'Student register updated successfully.' });
    await requestRow.save();
    upsertRequestCacheRow('studentEditRequests', requestSheet, Number(requestRow.rowNumber), requestRow.toObject());
    logPortalAuditEvent({ requestId, actor: reviewer, actorType: 'Human', source: 'Student detail approval workflow', action: 'Student detail request approved', resource: 'Student', result: 'Success', details: { requestId, rowNumber: studentRowNumber, changedHeaders: changedFields, requester: request.requestedByEmail } });
    return res.json({ success: true, status: 'Approved', message: 'Student details were approved and updated in the register.' });
  } catch (error) {
    console.error('Student detail approval failed:', error.message);
    if (requestRow && String(requestRow.get('Status') || '').trim().toLowerCase() === 'processing') {
      try {
        requestRow.assign({ Status: studentChangesApplied || studentDatabaseApplied ? 'Processing' : 'Pending', 'Execution Message': safeSheetText(studentChangesApplied || studentDatabaseApplied
          ? 'The student details were applied. Refresh and approve again to finish recording this decision.'
          : error.message || 'The student details could not be updated.', 1000) });
        await requestRow.save();
        upsertRequestCacheRow('studentEditRequests', requestSheet, Number(requestRow.rowNumber), requestRow.toObject());
      } catch (ledgerError) {
        console.error('Could not reset failed student detail review to Pending:', ledgerError.message);
      }
    }
    return res.status(409).json({ success: false, message: error.message || 'The student details could not be updated.' });
  } finally {
    studentEditApprovalLocks.delete(requestId);
  }
};

exports.submitStudentAccountDeletionRequest = async (req, res) => {
  const requester = req.portalUser || {};
  if (!isPlacementTrackerTpo(requester)) return res.status(403).json({ success: false, message: 'Only an assigned TPO can request a student account deletion.' });
  if (!useMysqlStudentDirectory()) return res.status(503).json({ success: false, message: 'Student account deletion requests require the MySQL student directory.' });
  try {
    const studentId = String(req.body?.studentId || '').trim();
    const sourceRowNumber = Number(req.body?.sourceRowNumber || req.body?.rowNumber || 0);
    if (!studentId && !sourceRowNumber) return res.status(400).json({ success: false, message: 'Select a student record before requesting deletion.' });
    const directory = await mysqlStudentDirectory.loadDirectoryRows({ skipCache: true });
    const student = directory.students.find(row => (studentId && String(row.studentId) === studentId) || (sourceRowNumber && Number(row.rowNumber) === sourceRowNumber));
    if (!student) return res.status(404).json({ success: false, message: 'That student could not be found. Reload the directory and try again.' });
    const fields = student.fields || student.toObject?.() || {};
    const getField = aliases => {
      const wanted = aliases.map(value => String(value).toLowerCase().replace(/[^a-z0-9]/g, ''));
      const found = Object.entries(fields).find(([key]) => wanted.includes(String(key).toLowerCase().replace(/[^a-z0-9]/g, '')));
      return String(found?.[1] || '').trim();
    };
    const branch = getField(['Branch', 'Sitting Branch']);
    const course = getField(['Course', 'Main Course', 'Program']);
    if (!hasAccess(branch, course, requester.role, requester.assignedBranchesArray, requester.assignedCourse, requester.department)) {
      return res.status(403).json({ success: false, message: 'This student is outside your assigned branch and course.' });
    }
    const result = await mysqlStudentDirectory.createStudentAccountDeletionRequest({
      studentId: student.sourceRecordOnly ? '' : student.studentId,
      sourceRowNumber: Number(student.rowNumber) || sourceRowNumber,
      requester,
      reason: req.body?.reason || '',
    });
    return res.status(201).json({ success: true, ...result, message: 'Deletion request sent to Gifty for approval. The student account is still active until she approves it.' });
  } catch (error) {
    console.error('Student account deletion request failed:', error.message);
    return res.status(error.status || 503).json({ success: false, message: error.message || 'Could not send this deletion request to Gifty.' });
  }
};

exports.getStudentAccountDeletionRequests = async (req, res) => {
  if (!isTpoDeleteApprover(req.portalUser || {})) return res.status(403).json({ success: false, message: 'Only Gifty can review student account deletion requests.' });
  if (!useMysqlStudentDirectory()) return res.status(503).json({ success: false, message: 'Student account deletion requests require the MySQL student directory.' });
  try {
    const requests = await mysqlStudentDirectory.listStudentAccountDeletionRequests(req.query?.status || '');
    return res.json({ success: true, requests });
  } catch (error) {
    console.error('Student account deletion requests could not be loaded:', error.message);
    return res.status(503).json({ success: false, message: 'Could not load student account deletion requests from MySQL.' });
  }
};

exports.reviewStudentAccountDeletionRequest = async (req, res) => {
  const reviewer = req.portalUser || {};
  if (!isTpoDeleteApprover(reviewer)) return res.status(403).json({ success: false, message: 'Only Gifty can review student account deletion requests.' });
  if (!useMysqlStudentDirectory()) return res.status(503).json({ success: false, message: 'Student account deletion requests require the MySQL student directory.' });
  const decision = String(req.body?.decision || '').trim().toLowerCase();
  if (!['approve', 'reject'].includes(decision)) return res.status(400).json({ success: false, message: 'Choose approve or reject.' });
  try {
    const result = await mysqlStudentDirectory.reviewStudentAccountDeletionRequest({
      requestId: req.params.requestId, decision, reviewer, decisionNotes: req.body?.decisionNotes || '',
    });
    return res.json({ success: true, ...result, message: result.executionMessage });
  } catch (error) {
    console.error('Student account deletion decision failed:', error.message);
    return res.status(error.status || 503).json({ success: false, message: error.message || 'Could not complete the deletion review.' });
  }
};

exports.getTpoDeleteRequests = async (req, res) => {
  const user = req.portalUser || {};
  const isApprover = isTpoDeleteApprover(user);
  if (!isApprover && !isPlacementTrackerTpo(user)) {
    return res.status(403).json({ success: false, message: 'Deletion requests are available only to TPOs and Gifty.' });
  }
  try {
    if (useMysqlVacancyManagement() || useMysqlPlacementTracker()) {
      const result = await mysqlVacancyManagement.listDeleteRequests(user, {
        includeVacancies: useMysqlVacancyManagement(),
        includePlacements: useMysqlPlacementTracker(),
      });
      return res.json({ success: true, canReview: result.canReview, requests: result.requests });
    }
    const sheet = await ensureTpoDeleteRequestSheet();
    const rows = await sheet.getRows();
    const requests = rows
      .map(serializeTpoDeleteRequest)
      .filter(request => isApprover || String(request.requestedByEmail || '').trim().toLowerCase() === String(user.email || '').trim().toLowerCase())
      .sort((left, right) => Number(right.rowNumber) - Number(left.rowNumber));
    return res.json({ success: true, canReview: isApprover, requests });
  } catch (error) {
    console.error('Could not load TPO deletion requests:', error.message);
    return res.status(503).json({ success: false, message: `Deletion requests could not be loaded: ${error.message}` });
  }
};

exports.reviewTpoDeleteRequest = async (req, res) => {
  const reviewer = req.portalUser || {};
  if (!isTpoDeleteApprover(reviewer)) {
    return res.status(403).json({ success: false, message: 'Only gifty@ipcsglobal.com can approve or reject TPO deletion requests.' });
  }
  const requestId = String(req.params.requestId || '').trim();
  const decision = String(req.body?.decision || '').trim().toLowerCase();
  const decisionNotes = String(req.body?.notes || '').trim().slice(0, 1000);
  if (!requestId || !['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ success: false, message: 'Choose a deletion request and approve or reject it.' });
  }
  if (tpoDeleteApprovalLocks.has(requestId)) {
    return res.status(409).json({ success: false, message: 'This request is already being reviewed. Refresh the list in a moment.' });
  }

  if (useMysqlVacancyManagement() || useMysqlPlacementTracker()) {
    try {
      const result = await mysqlVacancyManagement.reviewDeleteRequest({
        actor: reviewer,
        requestCode: requestId,
        decision,
        notes: decisionNotes,
        enabledRecordTypes: [
          ...(useMysqlVacancyManagement() ? ['Vacancy'] : []),
          ...(useMysqlPlacementTracker() ? ['Placed student'] : []),
        ],
      });
      return res.json({ success: true, status: result.status, message: result.message });
    } catch (error) {
      console.error('MySQL opening deletion review failed:', error.message);
      return res.status(error.status || 409).json({ success: false, message: error.message || 'The opening deletion request could not be reviewed.' });
    }
  }

  try {
    const sheet = await ensureTpoDeleteRequestSheet();
    const rows = await sheet.getRows();
    const row = rows.find(item => String(item.get('Request ID') || '').trim() === requestId);
    if (!row) return res.status(404).json({ success: false, message: 'The deletion request was not found.' });
    if (String(row.get('Status') || '').trim().toLowerCase() !== 'pending') {
      return res.status(409).json({ success: false, message: `This request is already ${String(row.get('Status') || 'processed').toLowerCase()}.` });
    }

    const reviewedAt = formatIndiaTimestamp();
    const reviewerFields = {
      'Reviewed By Name': safeSheetText(reviewer.name, 160),
      'Reviewed By Email': TPO_DELETE_APPROVER_EMAIL,
      'Reviewed At': reviewedAt,
      'Decision Notes': safeSheetText(decisionNotes, 1000)
    };
    if (decision === 'reject') {
      row.assign({ ...reviewerFields, Status: 'Rejected', 'Execution Message': 'No data was deleted.' });
      await row.save();
      upsertRequestCacheRow('tpoDeleteRequests', sheet, Number(row.rowNumber), row.toObject());
      logPortalAuditEvent({
        requestId,
        actor: reviewer,
        actorType: 'Human',
        source: 'Deletion approval workflow',
        action: 'Deletion request rejected',
        resource: String(row.get('Record Type') || ''),
        result: 'Rejected',
        details: { requestId, summary: row.get('Target Summary') || '', notes: decisionNotes }
      });
      return res.json({ success: true, status: 'Rejected', message: 'Request rejected. No data was deleted.' });
    }

    tpoDeleteApprovalLocks.add(requestId);
    row.assign({ ...reviewerFields, Status: 'Processing', 'Execution Message': 'Approval recorded; verifying the live record before deletion.' });
    await row.save();
    upsertRequestCacheRow('tpoDeleteRequests', sheet, Number(row.rowNumber), row.toObject());
    const request = serializeTpoDeleteRequest(row);
    const target = request.target || {};
    let executionResult = null;
    let executionStatus = 200;
    const executionRes = {
      status(code) { executionStatus = Number(code) || 200; return this; },
      json(payload) { executionResult = payload; return this; }
    };
    const executionReq = { portalUser: reviewer, deleteApprovalExecution: { requestId, snapshot: target } };
    if (target.type === 'placed-student') {
      executionReq.body = { rowNumber: Number(target.rowNumber), expected: target.expected || {} };
      await exports.deletePlacedStudent(executionReq, executionRes);
    } else if (target.type === 'vacancy') {
      executionReq.params = { jobId: String(target.jobId || request.targetId || '') };
      await exports.deleteVacancy(executionReq, executionRes);
    } else {
      throw new Error('The saved request type is unsupported. No data was deleted.');
    }
    if (executionStatus < 200 || executionStatus >= 300 || !executionResult?.success || executionResult?.requestSubmitted) {
      throw new Error(executionResult?.message || 'The live record could not be verified, so nothing was deleted.');
    }

    row.assign({ Status: 'Approved', ...reviewerFields, 'Execution Message': executionResult.message || 'Approved deletion completed.' });
    await row.save();
    upsertRequestCacheRow('tpoDeleteRequests', sheet, Number(row.rowNumber), row.toObject());
    logPortalAuditEvent({
      requestId,
      actor: reviewer,
      actorType: 'Human',
      source: 'Deletion approval workflow',
      action: 'Deletion request approved and executed',
      resource: request.recordType,
      result: 'Success',
      details: { requestId, summary: request.summary, requester: request.requestedByEmail }
    });
    return res.json({ success: true, status: 'Approved', message: executionResult.message || 'Approved deletion completed.' });
  } catch (error) {
    console.error('TPO deletion approval failed:', error.message);
    try {
      const sheet = await ensureTpoDeleteRequestSheet();
      const rows = await sheet.getRows();
      const row = rows.find(item => String(item.get('Request ID') || '').trim() === requestId);
      if (row && String(row.get('Status') || '').trim().toLowerCase() === 'processing') {
        row.assign({ Status: 'Failed', 'Execution Message': safeSheetText(error.message || 'Deletion failed; the live row was not confirmed deleted.', 1000) });
        await row.save();
        upsertRequestCacheRow('tpoDeleteRequests', sheet, Number(row.rowNumber), row.toObject());
      }
    } catch (ledgerError) {
      console.error('Could not record failed TPO deletion review:', ledgerError.message);
    }
    return res.status(409).json({ success: false, message: error.message || 'The record could not be deleted.' });
  } finally {
    tpoDeleteApprovalLocks.delete(requestId);
  }
};

exports.getPlacementReconciliation = async (req, res) => {
  try {
    let cache = getCache();
    if (!cache) {
      await refreshCache();
      cache = getCache();
    }
    if (!cache) return res.status(503).json({ success: false, message: 'Placement data is still syncing. Please retry shortly.' });
    const reconciliation = buildPlacementReconciliation({
      tpoLogs: cache.tpoLogs,
      placedStudents: cache.placedStudents,
      applications: cache.applications,
      getValue: getValByHeader
    });
    return res.json({
      success: true,
      reconciliation,
      dataMeta: {
        sourceSheet: 'TPO_Log',
        projectionSheet: 'Placed_Students',
        sourceHealthy: cache.cacheSheetHealth?.tpoLogs === true,
        projectionHealthy: cache.cacheSheetHealth?.placedStudents === true,
        sourceLastSuccessfulSyncAt: cache.cacheSheetUpdatedAt?.tpoLogs || '',
        projectionLastSuccessfulSyncAt: cache.cacheSheetUpdatedAt?.placedStudents || '',
        lastRefreshAttemptAt: cache.cacheUpdatedAt || '',
        refreshStatus: cache.cacheRefreshStatus || 'unknown',
        failedSheets: cache.cacheFailedSheets || []
      }
    });
  } catch (error) {
    console.error('Placement reconciliation failed:', error);
    return res.status(500).json({ success: false, message: `Could not reconcile placement records: ${error.message}` });
  }
};

exports.refreshPlacementReconciliation = async (_req, res) => {
  try {
    await refreshCache();
    const cache = getCache();
    const sourceHealthy = cache?.cacheSheetHealth?.tpoLogs === true;
    if (!cache || !sourceHealthy) {
      return res.status(503).json({
        success: false,
        message: 'A fresh read of the authoritative TPO_Log could not be confirmed. No reconciliation repair was run.',
        failedSheets: cache?.cacheFailedSheets || []
      });
    }
    return res.json({
      success: true,
      message: cache.cacheFailedSheets?.length
        ? `TPO_Log refreshed. Some supporting sheets could not refresh: ${cache.cacheFailedSheets.join(', ')}.`
        : 'TPO_Log and supporting placement sheets refreshed successfully.',
      refreshedAt: cache.cacheUpdatedAt || '',
      failedSheets: cache.cacheFailedSheets || []
    });
  } catch (error) {
    console.error('Placement reconciliation refresh failed:', error);
    return res.status(503).json({ success: false, message: `Could not refresh placement sheets: ${error.message}` });
  }
};

exports.repairManualPlacementSaves = async (req, res) => {
  try {
    await refreshCache();
    const cache = getCache();
    if (!cache || cache.cacheSheetHealth?.applications !== true || cache.cacheSheetHealth?.tpoLogs !== true) {
      return res.status(503).json({ success: false, message: 'Opening_Applied and TPO_Log must both sync successfully before retrying partial manual saves.' });
    }
    const missing = buildPlacementReconciliation({
      tpoLogs: cache.tpoLogs,
      placedStudents: cache.placedStudents,
      applications: cache.applications,
      getValue: getValByHeader
    }).missingManualLogRows;
    if (!missing.length) return res.json({ success: true, repaired: 0, message: 'No incomplete manual placement saves were found.' });

    let repaired = 0;
    for (const missingRow of missing) {
      const row = (cache.applications || []).find(item => Number(item.rowNumber) === Number(missingRow.rowNumber));
      if (!row) continue;
      const logRow = await upsertPlacementTpoLog({
        name: getValByHeader(row, ['studentname', 'name']),
        phone: getValByHeader(row, ['contact', 'phone']),
        email: getValByHeader(row, ['mailid', 'email']),
        roll: getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']),
        course: getValByHeader(row, ['course', 'program']),
        branch: getValByHeader(row, ['branch', 'sittingbranch']),
        qual: getValByHeader(row, ['qualification', 'qual']),
        resume: getValByHeader(row, ['resume', 'cv']),
        jobId: getValByHeader(row, ['jobid', 'job id']) || 'MANUAL-ADD',
        company: getValByHeader(row, ['companyname', 'company']),
        position: getValByHeader(row, ['position', 'role']),
        placementOfficer: getValByHeader(row, ['placementofficer', 'tpo', 'tponame']),
        status: getValByHeader(row, ['status']),
        remarks: getValByHeader(row, ['remarks']),
        datePlaced: getValByHeader(row, ['dateplaced']),
        packageLpa: getValByHeader(row, ['package', 'packagelpa']),
        joiningStatus: getValByHeader(row, ['joiningstatus']),
        offerLetter: getValByHeader(row, ['offerletterstatus', 'offerletter']),
        entrySource: 'Manual Add',
        statusHistory: getValByHeader(row, ['statushistory'])
      });
      await syncPositivePlacement({ sourceSheet: 'TPO_Log', sourceRow: logRow.rowNumber, tpoLogRow: logRow });
      repaired += 1;
    }
    await refreshCache();
    return res.json({ success: true, repaired, message: `Retried ${repaired} incomplete manual placement save(s).` });
  } catch (error) {
    console.error('Partial manual placement recovery failed:', error);
    return res.status(500).json({ success: false, message: `Manual placement recovery stopped: ${error.message}` });
  }
};

exports.rebuildPlacedStudentProjection = async (req, res) => {
  try {
    await refreshCache();
    const result = await rebuildPlacedStudentsFromTpoLogs();
    await refreshCache();
    return res.json({
      success: true,
      result,
      message: `Verified Placed_Students against ${result.sourceCount} current TPO_Log rows. The normal source refresh backs up and rebuilds the projection if it detects a mismatch.`
    });
  } catch (error) {
    console.error('Placed_Students rebuild request failed:', error);
    return res.status(503).json({ success: false, message: error.message || 'Could not rebuild Placed_Students.' });
  }
};

exports.getPlacementAudit = async (req, res) => {
  try {
    await loadDocInfo();
    const sheet = doc.sheetsByTitle[PLACEMENT_AUDIT_SHEET];
    if (!sheet) return res.json({ success: true, available: false, logs: [] });
    const rows = await sheet.getRows();
    const logs = rows.slice(-200).reverse().map(row => ({
      eventId: getValByHeader(row, ['eventid']),
      timestamp: getValByHeader(row, ['timestamp']),
      actorName: getValByHeader(row, ['actorname']),
      actorEmail: getValByHeader(row, ['actoremail']),
      actorRole: getValByHeader(row, ['actorrole']),
      action: getValByHeader(row, ['action']),
      previousStatus: getValByHeader(row, ['previousstatus']),
      newStatus: getValByHeader(row, ['newstatus']),
      studentName: getValByHeader(row, ['studentname']),
      roll: getValByHeader(row, ['rollnumber']),
      jobId: getValByHeader(row, ['jobid']),
      company: getValByHeader(row, ['company']),
      position: getValByHeader(row, ['position']),
      entrySource: getValByHeader(row, ['entrysource']),
      details: getValByHeader(row, ['details'])
    }));
    return res.json({ success: true, available: true, logs });
  } catch (error) {
    console.error('Placement audit history could not be read:', error);
    return res.status(500).json({ success: false, message: `Could not load placement change history: ${error.message}` });
  }
};

// Talentino_Attendance contains older form-response rows in some workbooks.
// Their cells are still in the legacy order even when the sheet header row has
// been replaced by the newer Attendance ID / Session ID schema. Read those
// rows by their recognizable values so the header mismatch cannot hide them.
const createTalentinoAttendanceValueReader = rows => {
  const legacyRows = new WeakMap();
  const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  (Array.isArray(rows) ? rows : []).forEach(row => {
    const values = row?._rawData;
    if (!Array.isArray(values)) return;
    const timestamp = String(values[0] ?? '').trim();
    const email = String(values[1] ?? '').trim();
    const name = String(values[2] ?? '').trim();
    const branch = String(values[3] ?? '').trim();
    const course = String(values[4] ?? '').trim();
    const rating = String(values[6] ?? '').trim();
    const hasLegacyRating = /\b\d+(?:\.\d+)?\s*\/\s*5\b/i.test(rating);
    if (!safeParseDate(timestamp) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name || !branch || !course || !hasLegacyRating) return;
    legacyRows.set(row, {
      timestamp,
      email,
      name,
      branch,
      course,
      rating,
      notes: String(values[7] ?? '').trim()
    });
  });

  return (row, aliases) => {
    const legacy = row && legacyRows.get(row);
    if (!legacy) return getValByHeader(row, aliases);
    const requested = new Set((Array.isArray(aliases) ? aliases : [aliases]).map(normalize));
    const asks = (...names) => names.some(name => requested.has(normalize(name)));
    if (asks('sessionid', 'eventid', 'eventreference', 'sessionkey')) return '';
    if (asks('timestamp', 'datetime', 'date', 'time', 'presentcheckinsdate', 'checkindate')) return legacy.timestamp;
    if (asks('branch', 'sittingbranch')) return legacy.branch;
    if (asks('course', 'program', 'assignedcourse', 'maincourse', 'subcourse')) return legacy.course;
    if (asks('name', 'student', 'studentname')) return legacy.name;
    if (asks('email', 'emailid', 'mailid', 'studentemail')) return legacy.email;
    if (asks('rating', 'feedbackrating', 'stars')) return legacy.rating;
    if (asks('notes', 'remark', 'comments', 'feedback')) return legacy.notes;
    if (asks('roll', 'rollno', 'rollnumber', 'ipcsrollnumber')) return '';
    return '';
  };
};

exports.getTalentino = async (req, res) => {
  const actor = req.portalUser || {};
  const { assignedBranchesArray: requestedBranches, role: requestedRole, assignedCourse: requestedCourse } = req.body;
  const assignedBranchesArray = Array.isArray(actor.assignedBranchesArray) ? actor.assignedBranchesArray : requestedBranches;
  const role = actor.role || requestedRole;
  const assignedCourse = actor.assignedCourse || requestedCourse;
  let cache = getCache();
  if (!cache?.cacheUpdatedAt) {
    void refreshCache();
    return res.status(503).json({ success: false, message: 'Talentino data is still syncing. Please retry shortly.' });
  }
  // Historical event backfill is maintenance work, not part of rendering the
  // Talentino tab. Run it in the background so a slow/429-limited Sheets write
  // cannot hold the page open or block attendance data from the shared cache.
  const scheduleBackfill = talentinoBackfillResult;
  const scheduleBackfillError = talentinoBackfillLastError;
  if (!talentinoBackfillPromise && Date.now() >= talentinoBackfillRetryAt) {
    void ensureTalentinoScheduleBackfill().catch(error => {
      console.error('[TALENTINO] Event-to-schedule sync failed; retry is cooling down:', error.message);
    });
  }
  cache = getCache() || cache;
  const attendanceRows = Array.isArray(cache.tAtt) ? cache.tAtt : [];
  const studentRows = Array.isArray(cache.students) ? cache.students : [];
  const scheduleRows = Array.isArray(cache.tSched) ? cache.tSched : [];
  let onlineRequestRows = [];
  try {
    onlineRequestRows = await loadOnlineTalentinoAttendanceRows();
  } catch (error) {
    console.error('[TALENTINO] Online attendance review list is temporarily unavailable:', error.message);
  }
  let onlineRequests = onlineRequestRows.map(readOnlineTalentinoRequest).filter(request => {
    if (!request.requestId) return false;
    if (isPlacementTrackerAdmin(actor)) return true;
    const schedule = scheduleRows.find(row => normalizePlacementText(getValByHeader(row, ['sessionid', 'eventid', 'event reference', 'sessionkey']))
      === normalizePlacementText(request.sessionId));
    const schedulerEmail = String(getValByHeader(schedule, ['scheduledbyemail', 'createdbyemail', 'tpoemail']) || '').trim().toLowerCase();
    const schedulerName = getValByHeader(schedule, ['conductedby', 'tpo', 'placementofficer', 'createdby']);
    const scheduledByActor = isPlacementTrackerTpo(actor) && (schedulerEmail
      ? schedulerEmail === String(actor.email || '').trim().toLowerCase()
      : placementOwnerMatchesUser(schedulerName, actor));
    return scheduledByActor && hasPlacementBranchAccess(request.branch, actor);
  });
  const getTalentinoValue = createTalentinoAttendanceValueReader(attendanceRows);
  const studentsByRoll = new Map();
  const studentsByName = new Map();
  const studentsByEmail = new Map();
  const normalizeKey = value => normalizePlacementText(value);

  studentRows.forEach(student => {
    const roll = normalizeKey(getValByHeader(student, ['roll', 'rollno', 'rollnumber', 'ipcsrollnumber']));
    const name = normalizeKey(getValByHeader(student, ['name', 'studentname']));
    const email = normalizeKey(getValByHeader(student, ['email', 'emailid', 'mailid', 'mail']));
    if (roll && !studentsByRoll.has(roll)) studentsByRoll.set(roll, student);
    if (name && !studentsByName.has(name)) studentsByName.set(name, student);
    if (email && !studentsByEmail.has(email)) studentsByEmail.set(email, student);
  });
  onlineRequests = onlineRequests.map(request => {
    const student = (request.roll && studentsByRoll.get(normalizeKey(request.roll)))
      || (request.email && studentsByEmail.get(normalizeKey(request.email)))
      || studentsByName.get(normalizeKey(request.name));
    return {
      ...request,
      course: request.course || getValByHeader(student, ['course', 'program', 'assignedcourse', 'maincourse']),
      phone: getValByHeader(student, ['contact', 'contactnumber', 'phone', 'phonenumber', 'mobilenumber', 'mobile']) || ''
    };
  });

  const resolveSession = createTalentinoSessionResolver(scheduleRows, getTalentinoValue, safeParseDate);
  const assignedBranchCandidates = [
    ...(Array.isArray(assignedBranchesArray) ? assignedBranchesArray : []),
    ...String(actor.assignedBranches || '').split(/[\n,;]+/)
  ].map(value => String(value || '').trim()).filter(value => value && !/^(?:all|all branches)$/i.test(value));

  const records = attendanceRows.map(row => {
    const match = resolveSession(row);
    const schedule = match.session;
    const studentName = getTalentinoValue(row, ['name', 'student']) || '';
    const studentRoll = normalizeKey(getTalentinoValue(row, ['roll', 'rollno', 'rollnumber', 'ipcsrollnumber']));
    const studentData = (studentRoll && studentsByRoll.get(studentRoll)) || studentsByName.get(normalizeKey(studentName));
    // Older attendance rows may omit Branch. Recover it from the linked
    // session first, then the matched student directory record, before
    // applying branch access rules.
    const rowBranch = getTalentinoValue(row, ['branch', 'sittingbranch'])
      || getTalentinoValue(schedule, ['conductedin', 'branch', 'sittingbranch'])
      || getValByHeader(studentData, ['branch', 'sittingbranch']);
    const sCourse = getTalentinoValue(row, ['course', 'program']) || getTalentinoValue(schedule, ['course', 'program', 'assignedcourse']) || (studentData ? getValByHeader(studentData, ['course']) : 'Unknown');
    const allowed = isPlacementTrackerAdmin(actor) || isPlacementTrackerTpo(actor)
      ? hasPlacementBranchAccess(rowBranch, actor)
      : hasAccess(rowBranch, sCourse, role, assignedBranchesArray, assignedCourse, actor.department);
    return allowed ? { row, match, schedule, branch: rowBranch, studentData, studentName, course: sCourse } : null;
  }).filter(Boolean).map(({ row, match, schedule, branch, studentData, studentName, course }) => {
    const date = getTalentinoValue(row, ['timestamp', 'date', 'time', 'present check-ins date']);
    const remarks = getTalentinoValue(row, ['remarks', 'notes', 'remark', 'comments']);
    const ratingInRemarks = remarks.match(/\brating\s*:\s*(\d+(?:\.\d+)?)\s*(?:\/\s*5)?/i);
    const notes = remarks
      .replace(/\brating\s*:\s*\d+(?:\.\d+)?\s*(?:\/\s*5)?\s*[·,;]?/i, '')
      .replace(/student portal gps check-in\s*[·,;]?/i, '')
      .trim();
    return {
      name: studentName || getTalentinoValue(row, ['name', 'student']),
      phone: getTalentinoValue(row, ['contact', 'contactnumber', 'phone', 'phonenumber', 'mobilenumber', 'mobile']) || getValByHeader(studentData, ['contact', 'contactnumber', 'phone', 'phonenumber', 'mobilenumber', 'mobile']) || '',
      email: getTalentinoValue(row, ['email', 'emailid', 'mailid', 'studentemail', 'mail']) || getValByHeader(studentData, ['email', 'emailid', 'mailid', 'studentemail', 'mail']) || '',
      course, branch, date,
      rating: getTalentinoValue(row, ['rating']) || (ratingInRemarks ? `${ratingInRemarks[1]} / 5 Stars` : ''),
      notes, attendanceStatus: 'Present', attendanceMode: 'Offline',
      tpo: getTalentinoValue(row, ['tpo', 'placementofficer', 'conductedby', 'createdby']) || getTalentinoValue(schedule, ['tpo', 'placementofficer', 'conductedby', 'createdby']),
      sessionId: getTalentinoValue(row, ['sessionid', 'eventid', 'event id']) || getTalentinoValue(schedule, ['sessionid', 'eventid', 'event id']),
      sessionMatchType: match.matchType
    };
  });
  onlineRequests.filter(request => ['present', 'absent'].includes(request.status.toLowerCase())).forEach(request => {
    records.push({
      name: request.name, email: request.email, phone: request.phone, roll: request.roll, branch: request.branch,
      course: request.course, date: request.markedAt || request.sessionDate, rating: '',
      notes: request.reviewerNotes || (request.status.toLowerCase() === 'present' ? 'Online attendance reviewed by TPO.' : 'Marked absent by TPO.'),
      attendanceStatus: request.status, attendanceMode: 'Online', tpo: request.reviewedBy,
      sessionId: request.sessionId, sessionTitle: request.sessionTitle, sessionMatchType: 'session id'
    });
  });
  const sessions = scheduleRows.map(row => {
    const branch = getValByHeader(row, ['conductedin', 'branch', 'sittingbranch']);
    const course = getValByHeader(row, ['course', 'program', 'assignedcourse']);
    const date = getValByHeader(row, ['dateoftalentino', 'date', 'dateoftheevent', 'sessiondate', 'timestamp']);
    const tpo = getValByHeader(row, ['tpo', 'placementofficer', 'conductedby', 'createdby']);
    const sessionId = getValByHeader(row, ['sessionid', 'eventid', 'event id', 'eventreference', 'sessionkey']);
    const title = getValByHeader(row, ['sessiontitle', 'title', 'topic', 'session']);
    const time = getValByHeader(row, ['time', 'sessiontime', 'timeoftheevent', 'starttime']);
    const location = getValByHeader(row, ['location', 'venue', 'eventhappeningin']);
    const status = getValByHeader(row, ['status', 'sessionstatus']) || 'Scheduled';
    const description = getValByHeader(row, ['description', 'descripation', 'notes', 'remark']);
    const attendanceMode = getValByHeader(row, ['attendancemode', 'sessionmode', 'deliverymode']) || 'Offline';
    const schedulerEmail = getValByHeader(row, ['scheduledbyemail', 'createdbyemail', 'tpoemail']);
    return { branch, course, date, tpo, schedulerEmail, sessionId, title, time, location, status, description, attendanceMode };
  }).filter(session => {
    if (!session.branch || !session.date) return false;
    if (/cancel|deleted|rejected/.test(normalizePlacementText(session.status || ''))) return false;
    const normalizedBranch = normalizePlacementText(session.branch);
    const isAllBranchesSession = ['all', 'allbranches'].includes(normalizedBranch);
    if (isAllBranchesSession) {
      if (isPlacementTrackerAdmin(actor) || isCentralPlacementTeam(actor)) return true;
      return assignedBranchCandidates.some(branch => session.course
        ? hasAccess(branch, session.course, role, assignedBranchesArray, assignedCourse, actor.department)
        : hasPlacementBranchAccess(branch, actor) || userHasBranch(actor, branch));
    }
    if (!session.course) return hasPlacementBranchAccess(session.branch, actor) || userHasBranch(actor, session.branch);
    return hasAccess(session.branch, session.course || 'Unknown', role, assignedBranchesArray, assignedCourse, actor.department);
  });
  const dates = new Set();
  [...records, ...sessions].forEach(record => { const cleanDate = (record.date || '').split(' ')[0].trim(); if (cleanDate && cleanDate !== 'N/A') dates.add(cleanDate); });
  res.json({
    success: true,
    dates: Array.from(dates).sort().reverse(),
    records: records.reverse(),
    sessions: sessions.reverse(),
    onlineAttendanceRequests: onlineRequests.filter(request => request.status.toLowerCase() === 'pending').reverse(),
    dataMeta: {
      attendanceHealthy: cache.cacheSheetHealth?.tAtt === true,
      scheduleHealthy: cache.cacheSheetHealth?.tSched === true,
      studentDirectoryHealthy: cache.cacheSheetHealth?.students === true,
      lastRefreshAttemptAt: cache.cacheUpdatedAt || '',
      attendanceLastSuccessfulSyncAt: cache.cacheSheetUpdatedAt?.tAtt || '',
      scheduleLastSuccessfulSyncAt: cache.cacheSheetUpdatedAt?.tSched || '',
      visibleAttendanceRows: records.length,
      visibleScheduledSessions: sessions.length,
      pendingOnlineAttendanceRows: onlineRequests.filter(request => request.status.toLowerCase() === 'pending').length,
      scheduleBackfillAdded: scheduleBackfill?.added || 0,
      scheduleBackfillUpdated: scheduleBackfill?.updated || 0,
      scheduleSyncError: scheduleBackfillError
    }
  });
};

exports.reviewOnlineTalentinoAttendance = async (req, res) => {
  const actor = req.portalUser || {};
  if (!isPlacementTrackerAdmin(actor) && !isPlacementTrackerTpo(actor)) {
    return res.status(403).json({ success: false, message: 'Only admins and TPOs can review online Talentino attendance.' });
  }
  const requestId = String(req.params?.requestId || '').trim();
  const decision = String(req.body?.status || '').trim().toLowerCase();
  if (!requestId || !['present', 'absent'].includes(decision)) {
    return res.status(400).json({ success: false, message: 'Choose Present or Absent for a valid attendance request.' });
  }
  try {
    const sheet = await ensureTalentinoOnlineAttendanceSheet();
    const rows = await sheet.getRows();
    const row = rows.find(item => readOnlineTalentinoRequest(item).requestId === requestId);
    if (!row) return res.status(404).json({ success: false, message: 'Online attendance request was not found.' });
    const request = readOnlineTalentinoRequest(row);
    if (!isPlacementTrackerAdmin(actor)) {
      const scheduleRows = Array.isArray(getCache()?.tSched) ? getCache().tSched : [];
      const scheduledSession = scheduleRows.find(item => normalizePlacementText(getValByHeader(item, ['sessionid', 'eventid', 'event reference', 'sessionkey']))
        === normalizePlacementText(request.sessionId));
      const schedulerEmail = String(getValByHeader(scheduledSession, ['scheduledbyemail', 'createdbyemail', 'tpoemail']) || '').trim().toLowerCase();
      const schedulerName = getValByHeader(scheduledSession, ['conductedby', 'tpo', 'placementofficer', 'createdby']);
      const isSessionScheduler = isPlacementTrackerTpo(actor) && (schedulerEmail
        ? schedulerEmail === String(actor.email || '').trim().toLowerCase()
        : placementOwnerMatchesUser(schedulerName, actor));
      if (!scheduledSession || !isSessionScheduler || !hasPlacementBranchAccess(request.branch, actor)) {
        return res.status(403).json({ success: false, message: 'Only the TPO who scheduled this online Talentino session can review its attendance.' });
      }
    }
    if (request.status.toLowerCase() !== 'pending') {
      return res.status(409).json({ success: false, message: `This request was already reviewed as ${request.status}.` });
    }
    row.assign({
      Status: decision === 'present' ? 'Present' : 'Absent',
      'Reviewed By': String(actor.name || actor.email || 'TPO').trim(),
      'Reviewed At': formatIndiaTimestamp(),
      'Reviewer Notes': String(req.body?.notes || '').trim().slice(0, 500)
    });
    await row.save();
    onlineTalentinoAttendanceRowsCachedAt = 0;
    onlineTalentinoAttendanceRowsCache = null;
    return res.json({ success: true, message: `Online Talentino attendance marked ${decision}.`, request: { ...request, status: decision === 'present' ? 'Present' : 'Absent' } });
  } catch (error) {
    console.error('[TALENTINO] Online attendance review failed:', error.message);
    return res.status(503).json({ success: false, message: `Could not save the attendance review: ${String(error.message || error).slice(0, 240)}` });
  }
};

const TALENTINO_DAILY_REPORT_LOG = 'Talentino_Daily_Report_Log';
const TALENTINO_DAILY_REPORT_HEADERS = [
  'Delivery Key', 'Report Date', 'Branch', 'Recipient', 'Status', 'Session Count',
  'Check-in Count', 'Generated At', 'Delivery Reference', 'Last Error'
];

const talentinoDateKey = value => {
  const date = value instanceof Date ? value : safeParseDate(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

const talentinoBranchKey = value => normalizePlacementText(value).replace(/branch/g, '').trim();
const talentinoHtmlEscape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

/**
 * Send one branch digest for completed recent sessions. A scheduled session
 * counts as completed when its status says it was conducted or when attendance
 * was recorded. The three-day window catches attendance entered after the first
 * morning run; the ledger prevents queued/sent messages from being delivered twice.
 */
exports.sendPreviousDayTalentinoReports = async ({ reportDate } = {}) => {
  await refreshCache();
  let cache = getCache();
  if (!cache) throw new Error('Talentino data is not available after the cache refresh.');
  if (cache.cacheSheetHealth?.tSched !== true || cache.cacheSheetHealth?.tAtt !== true) {
    throw new Error('Talentino schedule or attendance sheet is unavailable; no branch report was sent.');
  }

  const previousIstDate = talentinoDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const requestedDate = String(reportDate || '').trim();
  if (requestedDate && !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) throw new Error('A valid Talentino report date is required.');
  const targetDate = requestedDate || previousIstDate;
  const parsedTargetDate = new Date(`${targetDate}T12:00:00Z`);
  if (Number.isNaN(parsedTargetDate.getTime()) || parsedTargetDate.toISOString().slice(0, 10) !== targetDate) throw new Error('A valid Talentino report date is required.');
  const reportDateWindow = new Set([targetDate]);
  if (!requestedDate) {
    for (let offset = 1; offset <= 2; offset++) {
      const shifted = new Date(Date.UTC(parsedTargetDate.getUTCFullYear(), parsedTargetDate.getUTCMonth(), parsedTargetDate.getUTCDate() - offset, 12));
      reportDateWindow.add(talentinoDateKey(shifted));
    }
  }
  const scheduleRows = Array.isArray(cache.tSched) ? cache.tSched : [];
  const attendanceRows = Array.isArray(cache.tAtt) ? cache.tAtt : [];
  const getTalentinoValue = createTalentinoAttendanceValueReader(attendanceRows);
  const resolveSession = createTalentinoSessionResolver(scheduleRows, getTalentinoValue, safeParseDate);
  const schedulesByBranchDate = new Map();
  const sessions = scheduleRows.filter(row => {
    const branch = getValByHeader(row, ['conductedin', 'branch', 'sittingbranch']);
    const date = talentinoDateKey(getFirstNonEmptyValByHeader(row, ['dateoftalentino', 'date', 'dateoftheevent', 'sessiondate', 'timestamp']));
    const status = normalizePlacementText(getValByHeader(row, ['status', 'sessionstatus']));
    if (!branch || !reportDateWindow.has(date) || /cancel|deleted|rejected/.test(status)) return false;
    const key = `${talentinoBranchKey(branch)}|${date}`;
    schedulesByBranchDate.set(key, [...(schedulesByBranchDate.get(key) || []), row]);
    return true;
  });

  const matchedAttendances = new Map(sessions.map(row => [row, []]));
  const scheduleSessionIdentity = row => normalizePlacementText(getValByHeader(row, ['sessionid', 'eventid', 'event id', 'eventreference', 'sessionkey']));
  const attendanceSessionIdentity = row => normalizePlacementText(getTalentinoValue(row, ['sessionid', 'eventid', 'event id']));
  const getExactTalentinoValue = (row, aliases) => {
    const headers = row?._worksheet?.headerValues || [];
    const normalizeHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const alias of aliases) {
      const index = headers.findIndex(header => normalizeHeader(header) === normalizeHeader(alias));
      if (index >= 0 && row._rawData?.[index] !== undefined && row._rawData[index] !== null) return String(row._rawData[index]).trim();
    }
    return '';
  };
  const talentinoTimeToken = row => {
    const raw = getExactTalentinoValue(row, ['starttime', 'sessionstarttime', 'sessiontime', 'time', 'checkintime'])
      || getExactTalentinoValue(row, ['timestamp', 'datetime', 'checkindate'])
      || getTalentinoValue(row, ['time', 'timestamp', 'date']);
    const match = String(raw || '').match(/(?:^|[\sT])(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
    if (!match) return normalizePlacementText(raw);
    let hour = Number(match[1]);
    const period = String(match[3] || '').toUpperCase();
    if (period === 'AM' && hour === 12) hour = 0;
    if (period === 'PM' && hour < 12) hour += 12;
    return `${String(hour).padStart(2, '0')}:${match[2]}`;
  };
  const attendanceBelongsTo = (attendance, schedule) => {
    const attendanceId = attendanceSessionIdentity(attendance);
    const scheduleId = scheduleSessionIdentity(schedule);
    if (attendanceId && scheduleId && attendanceId !== scheduleId) return false;
    const resolved = resolveSession(attendance);
    if (resolved.session) return resolved.session === schedule;
    if (attendanceId || scheduleId) return Boolean(attendanceId && scheduleId && attendanceId === scheduleId);

    const branch = getValByHeader(schedule, ['conductedin', 'branch', 'sittingbranch']);
    const date = talentinoDateKey(getFirstNonEmptyValByHeader(schedule, ['dateoftalentino', 'date', 'dateoftheevent', 'sessiondate', 'timestamp']));
    const candidates = schedulesByBranchDate.get(`${talentinoBranchKey(branch)}|${date}`) || [];
    if (candidates.length === 1) return candidates[0] === schedule;
    const attendanceCourse = normalizePlacementText(getTalentinoValue(attendance, ['course', 'program']));
    const attendanceTitle = normalizePlacementText(getTalentinoValue(attendance, ['sessiontitle', 'title', 'topic', 'session']));
    const attendanceTime = talentinoTimeToken(attendance);
    const candidatesMatching = candidates.filter(candidate => {
      const comparisons = [];
      const scheduleCourse = normalizePlacementText(getValByHeader(candidate, ['course', 'program', 'assignedcourse']));
      const scheduleTitle = normalizePlacementText(getValByHeader(candidate, ['sessiontitle', 'title', 'topic', 'session']));
      const scheduleTime = talentinoTimeToken(candidate);
      if (attendanceCourse && scheduleCourse) comparisons.push(attendanceCourse === scheduleCourse);
      if (attendanceTitle && scheduleTitle) comparisons.push(attendanceTitle === scheduleTitle);
      if (attendanceTime && scheduleTime) comparisons.push(attendanceTime === scheduleTime);
      return comparisons.length > 0 && comparisons.every(Boolean);
    });
    return candidatesMatching.length === 1 && candidatesMatching[0] === schedule;
  };

  attendanceRows.forEach(row => {
    const date = talentinoDateKey(getTalentinoValue(row, ['timestamp', 'date', 'time', 'present check-ins date']));
    if (!reportDateWindow.has(date)) return;
    sessions.forEach(session => {
      if (talentinoBranchKey(getValByHeader(session, ['conductedin', 'branch', 'sittingbranch'])) !== talentinoBranchKey(getTalentinoValue(row, ['branch', 'sittingbranch']))) return;
      if (attendanceBelongsTo(row, session)) matchedAttendances.get(session).push(row);
    });
  });

  const branchDigests = new Map();
  sessions.forEach(session => {
    const attendees = matchedAttendances.get(session) || [];
    const status = normalizePlacementText(getValByHeader(session, ['status', 'sessionstatus']));
    const explicitlyCompleted = !/(^|\b)(not|pending|cancelled|canceled|scheduled|rejected)\b/.test(status)
      && /\b(completed|complete|finished|conducted|done|held)\b/.test(status);
    if (!attendees.length && !explicitlyCompleted) return;
    const branch = getValByHeader(session, ['conductedin', 'branch', 'sittingbranch']).trim();
    const branchKey = talentinoBranchKey(branch);
    const reportDate = talentinoDateKey(getFirstNonEmptyValByHeader(session, ['dateoftalentino', 'date', 'dateoftheevent', 'sessiondate', 'timestamp']));
    const digestKey = `${branchKey}|${reportDate}`;
    if (!branchDigests.has(digestKey)) branchDigests.set(digestKey, { branch, reportDate, branchKey, sessions: [] });
    branchDigests.get(digestKey).sessions.push({ schedule: session, attendees });
  });

  if (!branchDigests.size) {
    const result = { reportDate: targetDate, checkedDates: [...reportDateWindow], sent: 0, queued: 0, skipped: 0, message: 'No completed Talentino sessions with attendance were found.' };
    console.log('[TALENTINO DAILY REPORT] No eligible completed sessions with attendance were found:', JSON.stringify(result));
    return result;
  }

  await loadDocInfo();
  let ledger = doc.sheetsByTitle[TALENTINO_DAILY_REPORT_LOG];
  if (!ledger) ledger = await doc.addSheet({ title: TALENTINO_DAILY_REPORT_LOG, headerValues: TALENTINO_DAILY_REPORT_HEADERS });
  await ensurePlacementHeaders(ledger, TALENTINO_DAILY_REPORT_HEADERS);
  const ledgerRows = await ledger.getRows();
  console.log(`[TALENTINO DAILY REPORT] Checking ${targetDate} (recent backfill dates: ${[...reportDateWindow].join(', ')}); ${sessions.length} scheduled session(s) and ${attendanceRows.length} attendance row(s) are available.`);
  let sent = 0;
  let queued = 0;
  let skipped = 0;
  const cc = ['gifty@ipcsglobal.com', 'rakesh@ipcsglobal.com'];
  const statusesThatMustNotRepeat = new Set(['sending', 'sent', 'queued', 'review']);
  const formatDateLabel = key => {
    const [year, month, day] = key.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  };

  for (const [branchKey, digest] of branchDigests) {
    const deliveryKey = `talentino|${digest.reportDate}|${branchKey}`;
    const previous = [...ledgerRows].reverse().find(row => getValByHeader(row, ['deliverykey']) === deliveryKey);
    const previousStatus = normalizePlacementText(getValByHeader(previous, ['status']));
    if (previous && statusesThatMustNotRepeat.has(previousStatus)) { skipped++; continue; }
    const recipient = String(getBranchManagerEmail(digest.branch) || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      skipped++;
      console.warn(`[TALENTINO DAILY REPORT] No valid branch-manager email was found for ${digest.branch} (${digest.reportDate}).`);
      continue;
    }

    const allAttendanceRows = digest.sessions.flatMap(item => item.attendees);
    const renderedSessions = digest.sessions.map(({ schedule, attendees }, sessionIndex) => {
      const title = getValByHeader(schedule, ['sessiontitle', 'title', 'topic', 'session']) || 'Talentino training session';
      const course = getValByHeader(schedule, ['course', 'program', 'assignedcourse']) || 'Course not specified';
      const time = getValByHeader(schedule, ['starttime', 'time', 'sessiontime']);
      const location = getValByHeader(schedule, ['location', 'venue', 'classroom']);
      const rowsHtml = attendees.map((row, index) => {
        const name = getTalentinoValue(row, ['name', 'student', 'studentname']) || 'Learner';
        const roll = getTalentinoValue(row, ['roll', 'rollno', 'rollnumber', 'ipcsrollnumber']);
        const rating = getTalentinoValue(row, ['rating', 'feedbackrating']);
        const notes = getTalentinoValue(row, ['notes', 'remark', 'feedback']);
        return `<tr><td style="padding:9px;border:1px solid #dbe5ec">${index + 1}</td><td style="padding:9px;border:1px solid #dbe5ec"><b>${talentinoHtmlEscape(name)}</b>${roll ? `<br><span style="color:#68798a;font-size:11px">${talentinoHtmlEscape(roll)}</span>` : ''}</td><td style="padding:9px;border:1px solid #dbe5ec">${talentinoHtmlEscape(rating || '—')}</td><td style="padding:9px;border:1px solid #dbe5ec">${talentinoHtmlEscape(notes || '—')}</td></tr>`;
      }).join('') || '<tr><td colspan="4" style="padding:12px;border:1px solid #dbe5ec;color:#68798a">No attendance check-ins were recorded for this session.</td></tr>';
      return `<section style="margin:0 0 22px"><div style="padding:14px 16px;background:#edf6f7;border-left:4px solid #12a99c"><b style="font-size:16px;color:#15364b">${sessionIndex + 1}. ${talentinoHtmlEscape(title)}</b><div style="margin-top:5px;font-size:12px;color:#526a7a">${talentinoHtmlEscape(course)}${time ? ` · ${talentinoHtmlEscape(time)}` : ''}${location ? ` · ${talentinoHtmlEscape(location)}` : ''} · ${attendees.length} check-in${attendees.length === 1 ? '' : 's'}</div></div><table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>${['S.No.', 'Learner', 'Rating', 'Notes'].map(label => `<th style="padding:9px;border:1px solid #dbe5ec;background:#173247;color:#fff;text-align:left">${label}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table></section>`;
    }).join('');
    const reportReference = `TAL-${digest.reportDate.replace(/-/g, '')}-${randomBytes(4).toString('hex').toUpperCase()}`;
    const subject = `Talentino daily training report · ${digest.branch} · ${formatDateLabel(digest.reportDate)} [${reportReference}]`;
    const html = `<div style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#263a4a;line-height:1.6"><table cellpadding="0" cellspacing="0" style="width:100%;max-width:800px;margin:0 auto;background:#fff;border:1px solid #dce6ed;border-radius:14px;overflow:hidden"><tr><td style="padding:25px 30px;background:#102c3d;border-bottom:4px solid #29b8aa;color:#fff"><div style="font-size:11px;letter-spacing:2px;color:#83e2d4;font-weight:bold">IPCS GLOBAL · TALENTINO</div><h1 style="margin:8px 0 2px;font-size:25px">Daily training report</h1><div style="color:#ccdae3">${talentinoHtmlEscape(digest.branch)} · ${talentinoHtmlEscape(formatDateLabel(digest.reportDate))}</div></td></tr><tr><td style="padding:26px 30px"><p style="margin:0 0 16px">Dear Branch Manager,</p><p style="margin:0 0 20px">Here is the Talentino activity completed in your branch on <b>${talentinoHtmlEscape(formatDateLabel(digest.reportDate))}</b>. Sessions marked complete or with learner attendance are included.</p><div style="display:flex;gap:10px;margin:0 0 22px"><div style="padding:13px 16px;background:#e9f7f3;border-radius:8px"><b style="font-size:22px;color:#087c70">${digest.sessions.length}</b><div style="font-size:11px">sessions</div></div><div style="padding:13px 16px;background:#edf3ff;border-radius:8px"><b style="font-size:22px;color:#4e67bb">${allAttendanceRows.length}</b><div style="font-size:11px">attendance check-ins</div></div></div>${renderedSessions}<p style="margin:20px 0 0;color:#506476">Regards,<br><b>IPCS Global · Talentino</b></p></td></tr></table></div>`;

    const rowData = {
      'Delivery Key': deliveryKey,
      'Report Date': digest.reportDate,
      Branch: digest.branch,
      Recipient: recipient,
      Status: 'Sending',
      'Session Count': String(digest.sessions.length),
      'Check-in Count': String(allAttendanceRows.length),
      'Generated At': formatIndiaTimestamp(),
      'Delivery Reference': reportReference,
      'Last Error': ''
    };
    let ledgerRow = previous;
    if (ledgerRow) { ledgerRow.assign(rowData); await ledgerRow.save(); }
    else { ledgerRow = await ledger.addRow(rowData); ledgerRows.push(ledgerRow); }

    // Avoid duplicate branch reports when multiple workers reach the same
    // branch/date at once. Let concurrent appends become visible before
    // selecting one claimant; Sheets does not provide compare-and-swap.
    if (!previous) {
      await new Promise(resolve => setTimeout(resolve, 800));
      const sameDeliveryRows = (await ledger.getRows())
        .filter(row => getValByHeader(row, ['deliverykey']) === deliveryKey)
        .sort((left, right) => Number(left.rowNumber || 0) - Number(right.rowNumber || 0));
      if (!sameDeliveryRows.length || Number(sameDeliveryRows[0].rowNumber) !== Number(ledgerRow.rowNumber)) {
        ledgerRow.assign({ Status: 'Duplicate skipped', 'Generated At': formatIndiaTimestamp(), 'Last Error': 'Another backend instance claimed this branch/date report.' });
        await ledgerRow.save().catch(error => console.warn(`[TALENTINO DAILY REPORT] Could not mark a duplicate claim for ${digest.branch}:`, error.message));
        skipped++;
        continue;
      }
    }

    try {
      const delivery = await sendMailAndLog({
        from: process.env.EMAIL_USER ? `"IPCS Global Talentino" <${process.env.EMAIL_USER}>` : undefined,
        to: recipient,
        cc: cc.filter(address => address !== recipient),
        subject,
        text: `Talentino training report for ${digest.branch} on ${formatDateLabel(digest.reportDate)}: ${digest.sessions.length} session(s), ${allAttendanceRows.length} attendance check-in(s).`,
        html
      }, { name: `${digest.branch} Branch Manager`, email: recipient, type: 'Talentino next-day branch report', category: 'placement' });
      const finalStatus = delivery?.queued ? 'Queued' : 'Sent';
      ledgerRow.assign({ Status: finalStatus, 'Generated At': formatIndiaTimestamp(), 'Last Error': '' });
      try { await ledgerRow.save(); } catch (saveError) { console.error(`[TALENTINO DAILY REPORT] Email accepted for ${digest.branch}, but its ledger status could not be saved:`, saveError.message); }
      if (delivery?.queued) queued++; else sent++;
    } catch (error) {
      const status = isMailDeliveryUncertain(error) ? 'Review' : 'Failed';
      ledgerRow.assign({ Status: status, 'Generated At': formatIndiaTimestamp(), 'Last Error': String(error.message || error).slice(0, 500) });
      await ledgerRow.save().catch(saveError => console.error(`[TALENTINO DAILY REPORT] Could not record the ${status.toLowerCase()} status for ${digest.branch}:`, saveError.message));
      console.error(`[TALENTINO DAILY REPORT] Could not send the ${digest.branch} report:`, error.message);
      if (status === 'Review') skipped++;
    }
  }

  const result = { reportDate: targetDate, checkedDates: [...reportDateWindow], sent, queued, skipped, branches: branchDigests.size };
  console.log('[TALENTINO DAILY REPORT] Run summary:', JSON.stringify(result));
  return result;
};

const MAIN_PLACEMENT_COURSES = [
  'Information technology (IT)',
  'BMS AND CCTV',
  'Embedded and IoT',
  'Industrial Automation',
  'Digital Marketing'
];

const TALENTINO_CONTENT_SECTIONS = [
  { title: 'Orientation, Goal Setting & Career Awareness', items: ['Understanding the Placement Process', 'Placement Readiness: Qualification vs. Employability', 'Industry Overview', 'Personal Goal Setting: The SMART Way'] },
  { title: 'Basics of Communication & Confidence Building', items: ['The Power of Communication in the Workplace', 'The 7 C’s of Professional Communication', 'Verbal vs. Non-Verbal Communication', 'Overcoming Stage Fear & Barriers'] },
  { title: 'Grammar, Vocabulary & Professional English', items: ['The Importance of Professional English', 'Tenses in a Professional Context', 'Power Words for Resumes & Interviews', 'Email Writing Structure'] },
  { title: 'Public Speaking & Presentation Skills', items: ['The Importance of Public Speaking', 'The Speech Structure Pyramid', 'Handling Nervousness & Audience Engagement', 'Mastering the Q&A Session'] },
  { title: 'Resume Writing & Profile Building', items: ['The Purpose of a Resume', 'Resume Layout Comparison: Modern vs. Traditional', 'Anatomy of a Winning Resume: The Sections', 'Beating the ATS (Applicant Tracking System)', 'LinkedIn Profile Basics'] },
  { title: 'Self-Introduction & Personal Branding', items: ['The Art of the Self-Introduction', 'Self-Introduction Formats: Tailor Your Pitch', 'Framing Strengths & Weaknesses', 'Personal Branding: Who Are You Professionally?'] },
  { title: 'Interview Fundamentals & HR Questions', items: ['Understanding the Interview Process', 'The STAR Method Breakdown', 'Common HR Questions & Framing Answers', 'Researching the Company: Pro Tips'] },
  { title: 'Technical Interview Readiness', items: ['Technical Interview Expectations', 'The Project Explanation Structure', 'Basics Revision Strategy', 'Handling “I Don’t Know” Questions'] },
  { title: 'Aptitude – Quantitative & Logical Reasoning', items: ['The Importance of Aptitude', 'Fast-Track Formula & Shortcut Trick Sheet', 'Common Pattern Chart for Logical Reasoning', 'Time Management for Online Tests'] },
  { title: 'Mock Interviews & Group Discussions', items: ['Real Interview Simulation', 'Group Discussion (GD) Dynamics', 'Common GD Topics', '25 General Mock Interview Questions & Sample Answers', 'Group Discussion Topics'] },
  { title: 'Workplace Etiquette, Grooming & Ethics', items: ['Professional Behavior & Office Etiquette', 'Email & Meeting Etiquette', 'Grooming Standards: The Visual Resume', 'Work Ethics & Integrity'] },
  { title: 'Final Assessments & Placement Readiness', items: ['The Final Placement Checklist', 'Interview Follow-Up Etiquette', 'Handling Rejection & The Career Mindset', 'Final Self-Evaluation Worksheet'] }
];

const buildTalentinoContentHtml = selectedContent => {
  const selected = selectedContent instanceof Set ? selectedContent : new Set();
  const sections = TALENTINO_CONTENT_SECTIONS.map((section, index) => ({ ...section, index }))
    .map(section => ({ ...section, selectedItems: section.items.flatMap((item, itemIndex) => selected.has(`${section.index}-${itemIndex}`) ? [{ item, itemIndex }] : []) }))
    .filter(section => section.selectedItems.length > 0);
  const extraContent = [
    ['job-search-tracker', 'The Job Search Tracker'],
    ['aptitude-test', 'Aptitude Test']
  ].filter(([id]) => selected.has(id));
  if (!sections.length && !extraContent.length) return '';
  return `<div style="margin:24px 0;padding:20px;background:#faf5ff;border:1px solid #e9d5ff;border-left:5px solid #a855f7;border-radius:8px;color:#334155"><h3 style="margin:0 0 14px;color:#581c87;font-size:16px">Talentino Program Content</h3>${sections.map(section => `<div style="margin:0 0 12px"><strong>${section.index + 1}. ${escapeEventHtml(section.title)}</strong><ul style="margin:5px 0 0;padding-left:22px;list-style:disc">${section.selectedItems.map(({ item, itemIndex }) => `<li style="margin:2px 0">${section.index + 1}.${itemIndex + 1} ${escapeEventHtml(item)}</li>`).join('')}</ul></div>`).join('')}${extraContent.length ? `<div style="margin:12px 0 0"><strong>Additional Resources</strong><ul style="margin:5px 0 0;padding-left:22px;list-style:disc">${extraContent.map(([, title]) => `<li style="margin:2px 0">${escapeEventHtml(title)}</li>`).join('')}</ul></div>` : ''}</div>`;
};

const normalizeEventHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

const findEventHeader = (headers, aliases) => {
  const normalized = (headers || []).map(header => ({ header, key: normalizeEventHeader(header) }));
  for (const alias of aliases) {
    const key = normalizeEventHeader(alias);
    const found = normalized.find(item => item.key === key);
    if (found) return found.header;
  }
  return '';
};

const getExactEventValue = (row, aliases) => {
  const headers = row?._worksheet?.headerValues || [];
  const header = findEventHeader(headers, aliases);
  const index = headers.indexOf(header);
  return index >= 0 ? String(row?._rawData?.[index] ?? '').trim() : '';
};

const ensureEventHeaders = async (sheet, titles) => {
  await sheet.loadHeaderRow();
  let headers = [...(sheet.headerValues || [])];
  const missing = titles.filter(title => !findEventHeader(headers, [title]));
  if (!missing.length) return headers;
  // Imported MySQL worksheet tables mirror fixed source-sheet columns. Event
  // workflows can still write their core fields and any optional columns that
  // exist, but must never try to alter the imported table header at runtime.
  if (usesSheetTables()) return headers;
  const requiredColumns = headers.length + missing.length;
  if ((Number(sheet.columnCount) || 0) < requiredColumns) await sheet.resize({ columnCount: requiredColumns });
  headers = [...headers, ...missing];
  await sheet.setHeaderRow(headers);
  await sheet.loadHeaderRow();
  return [...(sheet.headerValues || [])];
};

const TALENTINO_SCHEDULE_FIELDS = [
  { key: 'date', header: 'Date of Talentino', aliases: ['dateoftalentino', 'date', 'sessiondate', 'dateoftheevent', 'timestamp'] },
  { key: 'tpo', header: 'Conducted By', aliases: ['conductedby', 'tpo', 'placementofficer', 'createdby'] },
  { key: 'schedulerEmail', header: 'Scheduled By Email', aliases: ['scheduledbyemail', 'createdbyemail', 'tpoemail'] },
  { key: 'branch', header: 'Conducted in', aliases: ['conductedin', 'branch', 'sittingbranch'] },
  { key: 'eventId', header: 'Session ID', aliases: ['sessionid', 'eventid', 'eventreference', 'sessionkey'] },
  { key: 'title', header: 'Session Title', aliases: ['sessiontitle', 'title', 'topic'] },
  { key: 'time', header: 'Session Time', aliases: ['sessiontime', 'time', 'timeoftheevent', 'starttime'] },
  { key: 'location', header: 'Session Location', aliases: ['sessionlocation', 'location', 'venue', 'eventhappeningin'] },
  { key: 'meetingLink', header: 'Meeting Link', aliases: ['meetinglink', 'sessionlink', 'joinlink'] },
  { key: 'description', header: 'Session Description', aliases: ['sessiondescription', 'description', 'descripation', 'notes'] },
  { key: 'attendanceMode', header: 'Attendance Mode', aliases: ['attendancemode', 'sessionmode', 'deliverymode', 'mode'] },
  { key: 'status', header: 'Session Status', aliases: ['sessionstatus', 'status'] }
];
const TALENTINO_ONLINE_ATTENDANCE_SHEET = 'Talentino_Online_Attendance';
const TALENTINO_ONLINE_ATTENDANCE_HEADERS = [
  'Attendance Request ID', 'Session ID', 'Session Title', 'Session Date', 'Student Email',
  'Student Name', 'Roll Number', 'Branch', 'Course', 'Marked At', 'Status',
  'Reviewed By', 'Reviewed At', 'Reviewer Notes'
];
const ensureTalentinoOnlineAttendanceSheet = async () => {
  await loadDocInfo();
  let sheet = getPreferredSheetForTitle(TALENTINO_ONLINE_ATTENDANCE_SHEET);
  if (!sheet) sheet = await doc.addSheet({ title: TALENTINO_ONLINE_ATTENDANCE_SHEET, headerValues: TALENTINO_ONLINE_ATTENDANCE_HEADERS });
  if (!Array.isArray(sheet._headerValues) || !sheet._headerValues.length) await sheet.loadHeaderRow();
  const current = [...(sheet.headerValues || [])];
  const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const missing = TALENTINO_ONLINE_ATTENDANCE_HEADERS.filter(header => !current.some(value => normalize(value) === normalize(header)));
  if (missing.length) {
    const requiredColumns = current.length + missing.length;
    if ((Number(sheet.columnCount) || 0) < requiredColumns) await sheet.resize({ columnCount: requiredColumns });
    await sheet.setHeaderRow([...current, ...missing]);
    await sheet.loadHeaderRow();
  }
  return sheet;
};
const readOnlineTalentinoRequest = row => ({
  requestId: String(getValByHeader(row, ['attendance request id', 'request id', 'id']) || '').trim(),
  sessionId: String(getValByHeader(row, ['session id', 'event id']) || '').trim(),
  sessionTitle: String(getValByHeader(row, ['session title', 'title']) || '').trim(),
  sessionDate: String(getValByHeader(row, ['session date', 'date']) || '').trim(),
  email: String(getValByHeader(row, ['student email', 'email']) || '').trim().toLowerCase(),
  name: String(getValByHeader(row, ['student name', 'name']) || '').trim(),
  roll: String(getValByHeader(row, ['roll number', 'roll']) || '').trim(),
  branch: String(getValByHeader(row, ['branch']) || '').trim(),
  course: String(getValByHeader(row, ['course']) || '').trim(),
  markedAt: String(getValByHeader(row, ['marked at', 'submitted at']) || '').trim(),
  status: String(getValByHeader(row, ['status', 'attendance status']) || 'Pending').trim(),
  reviewedBy: String(getValByHeader(row, ['reviewed by']) || '').trim(),
  reviewedAt: String(getValByHeader(row, ['reviewed at']) || '').trim(),
  reviewerNotes: String(getValByHeader(row, ['reviewer notes', 'notes']) || '').trim()
});
let talentinoBackfillPromise = null;
let talentinoBackfillResult = null;
let talentinoBackfillCompletedAt = 0;
let talentinoBackfillRetryAt = 0;
let talentinoBackfillLastError = '';
let onlineTalentinoAttendanceRowsCache = null;
let onlineTalentinoAttendanceRowsCachedAt = 0;
let onlineTalentinoAttendanceRowsPromise = null;
const TALENTINO_BACKFILL_TTL_MS = 24 * 60 * 60 * 1000;
const TALENTINO_BACKFILL_FAILURE_COOLDOWN_MS = 10 * 60 * 1000;
const ONLINE_TALENTINO_ATTENDANCE_CACHE_MS = 10000;

const loadOnlineTalentinoAttendanceRows = async () => {
  if (Array.isArray(onlineTalentinoAttendanceRowsCache)
    && Date.now() - onlineTalentinoAttendanceRowsCachedAt < ONLINE_TALENTINO_ATTENDANCE_CACHE_MS) {
    return onlineTalentinoAttendanceRowsCache;
  }
  if (onlineTalentinoAttendanceRowsPromise) return onlineTalentinoAttendanceRowsPromise;
  onlineTalentinoAttendanceRowsPromise = (async () => {
    await loadDocInfo();
    const sheet = getPreferredSheetForTitle(TALENTINO_ONLINE_ATTENDANCE_SHEET);
    if (!sheet) return [];
    if (!Array.isArray(sheet._headerValues) || !sheet._headerValues.length) await sheet.loadHeaderRow();
    return sheet.getRows();
  })().then(rows => {
    onlineTalentinoAttendanceRowsCache = rows;
    onlineTalentinoAttendanceRowsCachedAt = Date.now();
    return rows;
  }).finally(() => { onlineTalentinoAttendanceRowsPromise = null; });
  return onlineTalentinoAttendanceRowsPromise;
};

const ensureTalentinoScheduleSheet = async () => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle.Talentino_Schedule;
  if (!sheet) {
    sheet = await doc.addSheet({
      title: 'Talentino_Schedule',
      headerValues: TALENTINO_SCHEDULE_FIELDS.map(field => field.header)
    });
    return sheet;
  }

  try {
    await sheet.loadHeaderRow();
  } catch (error) {
    if (Array.isArray(sheet._headerValues) && sheet._headerValues.length) throw error;
    if (usesSheetTables()) throw error;
    await sheet.setHeaderRow(TALENTINO_SCHEDULE_FIELDS.map(field => field.header));
    await sheet.loadHeaderRow();
  }

  let headers = [...(sheet.headerValues || [])];
  // Keep legacy metadata columns intact, but use the requested labels for
  // the three fields this schedule sync writes. Rename in place to preserve history.
  let renamedScheduleHeaders = false;
  TALENTINO_SCHEDULE_FIELDS.forEach(field => {
    const matchedHeader = findEventHeader(headers, field.aliases);
    if (matchedHeader && matchedHeader !== field.header) {
      headers[headers.indexOf(matchedHeader)] = field.header;
      renamedScheduleHeaders = true;
    }
  });
  if (renamedScheduleHeaders && !usesSheetTables()) {
    await sheet.setHeaderRow(headers);
    await sheet.loadHeaderRow();
    headers = [...(sheet.headerValues || headers)];
  }
  const missing = TALENTINO_SCHEDULE_FIELDS
    .filter(field => !findEventHeader(headers, field.aliases))
    .map(field => field.header);
  if (missing.length && !usesSheetTables()) {
    const requiredColumns = headers.length + missing.length;
    if ((Number(sheet.columnCount) || 0) < requiredColumns) await sheet.resize({ columnCount: requiredColumns });
    headers = [...headers, ...missing];
    await sheet.setHeaderRow(headers);
    await sheet.loadHeaderRow();
  }
  return sheet;
};

const talentinoScheduleRowData = (event, sheet) => {
  const headers = sheet.headerValues || [];
  const values = {
    date: event.date || '',
    tpo: event.tpo || '',
    schedulerEmail: event.schedulerEmail || '',
    branch: event.branch || '',
    eventId: event.eventId || event.eventKey || '',
    title: event.title || '',
    time: event.time || '',
    location: event.attendanceMode === 'Online' ? (event.meetingLink || event.location || '') : (event.location || ''),
    meetingLink: event.meetingLink || '',
    description: [cleanTalentinoDescription(event.description), event.meetingLink ? `${TALENTINO_MEETING_LINK_MARKER} ${event.meetingLink}` : ''].filter(Boolean).join('\n'),
    attendanceMode: event.attendanceMode || 'Offline',
    status: event.status || 'Scheduled'
  };
  const rowData = {};
  TALENTINO_SCHEDULE_FIELDS.forEach(field => {
    const existingHeader = findEventHeader(headers, field.aliases);
    if (field.key === 'meetingLink' && !existingHeader && usesSheetTables()) return;
    const header = existingHeader || field.header;
    rowData[header] = values[field.key];
  });
  return rowData;
};

const talentinoScheduleIdentity = event => [
  normalizePlacementText(event.branch),
  talentinoDateKey(event.date),
  normalizePlacementText(event.tpo)
].join('|');

const findTalentinoScheduleMatch = (rows, event) => {
  const eventId = String(event.eventId || event.eventKey || '').trim().toLowerCase();
  if (eventId) {
    const byId = rows.find(row => String(getValByHeader(row, ['sessionid', 'eventid', 'eventreference', 'sessionkey']) || '').trim().toLowerCase() === eventId);
    if (byId) return byId;
  }
  const identity = talentinoScheduleIdentity(event);
  return rows.find(row => {
    const rowId = String(getValByHeader(row, ['sessionid', 'eventid', 'eventreference', 'sessionkey']) || '').trim().toLowerCase();
    if (rowId && eventId && rowId !== eventId) return false;
    return talentinoScheduleIdentity({
      branch: getValByHeader(row, ['conductedin', 'branch', 'sittingbranch']),
      date: getValByHeader(row, ['dateoftalentino', 'date', 'sessiondate', 'dateoftheevent', 'timestamp']),
      tpo: getValByHeader(row, ['conductedby', 'tpo', 'placementofficer', 'createdby'])
    }) === identity;
  }) || null;
};

const syncTalentinoEventsToSchedule = async (events, { refreshCacheRows = true } = {}) => {
  const eventRows = (events || []).filter(row => String(getExactEventValue(row, ['event', 'eventtype', 'type']) || getValByHeader(row, ['eventtype', 'event', 'type'])).toLowerCase().includes('talentino'));
  if (!eventRows.length) return { success: true, added: 0, updated: 0, matchedEvents: 0 };
  const sheet = await ensureTalentinoScheduleSheet();
  const scheduleRows = await sheet.getRows();
  const additions = [];
  const scheduledIds = new Set(scheduleRows
    .map(row => String(getValByHeader(row, ['sessionid', 'eventid', 'eventreference', 'sessionkey']) || '').trim().toLowerCase())
    .filter(Boolean));
  let updated = 0;

  for (const sourceRow of eventRows) {
    const event = serializeEvent(sourceRow);
    const existing = findTalentinoScheduleMatch(scheduleRows, event);
    const rowData = talentinoScheduleRowData(event, sheet);
    if (!existing) {
      const eventId = String(event.eventId || event.eventKey || '').trim().toLowerCase();
      if (eventId && scheduledIds.has(eventId)) continue;
      additions.push(rowData);
      if (eventId) scheduledIds.add(eventId);
      continue;
    }
    const updateData = {};
    Object.entries(rowData).forEach(([header, value]) => {
      const current = getExactEventValue(existing, [header]);
      if (String(current ?? '').trim() !== String(value ?? '').trim()) updateData[header] = value;
    });
    if (Object.keys(updateData).length) {
      existing.assign(updateData);
      await existing.save();
      updated += 1;
    }
  }

  if (additions.length) {
    if (typeof sheet.addRows === 'function') await sheet.addRows(additions);
    else for (const rowData of additions) await sheet.addRow(rowData);
  }
  const latestRows = refreshCacheRows ? await sheet.getRows() : null;
  const cache = getCache();
  if (cache && latestRows) {
    cache.tSched = latestRows;
    cache.cacheSheetHealth = { ...(cache.cacheSheetHealth || {}), tSched: true };
    cache.cacheSheetUpdatedAt = { ...(cache.cacheSheetUpdatedAt || {}), tSched: new Date().toISOString() };
  }
  return { success: true, added: additions.length, updated, matchedEvents: eventRows.length };
};

const syncTalentinoEventToSchedule = async event => {
  const sheet = await ensureTalentinoScheduleSheet();
  const rows = await sheet.getRows();
  const existing = findTalentinoScheduleMatch(rows, event);
  const rowData = talentinoScheduleRowData(event, sheet);
  let savedRow = existing;
  let changed = false;
  if (!existing) {
    savedRow = await sheet.addRow(rowData);
    changed = true;
  } else {
    const updateData = {};
    Object.entries(rowData).forEach(([header, value]) => {
      const current = getExactEventValue(existing, [header]);
      if (String(current ?? '').trim() !== String(value ?? '').trim()) updateData[header] = value;
    });
    if (Object.keys(updateData).length) {
      existing.assign(updateData);
      await existing.save();
      changed = true;
    }
  }
  const cache = getCache();
  if (cache) {
    cache.tSched = await sheet.getRows();
    cache.cacheSheetHealth = { ...(cache.cacheSheetHealth || {}), tSched: true };
    cache.cacheSheetUpdatedAt = { ...(cache.cacheSheetUpdatedAt || {}), tSched: new Date().toISOString() };
  }
  return { success: true, changed, rowNumber: savedRow?.rowNumber || null };
};

const ensureTalentinoScheduleBackfill = async () => {
  if (talentinoBackfillResult && Date.now() - talentinoBackfillCompletedAt < TALENTINO_BACKFILL_TTL_MS) return talentinoBackfillResult;
  if (talentinoBackfillPromise) return talentinoBackfillPromise;
  if (Date.now() < talentinoBackfillRetryAt) {
    return { success: false, deferred: true, error: talentinoBackfillLastError };
  }
  talentinoBackfillPromise = (async () => {
    await loadDocInfo();
    const eventSheet = doc.sheetsByTitle.Event;
    if (!eventSheet) throw new Error('The Event sheet is unavailable for Talentino sync.');
    const events = await eventSheet.getRows();
    const result = await syncTalentinoEventsToSchedule(events);
    talentinoBackfillResult = result;
    talentinoBackfillCompletedAt = Date.now();
    talentinoBackfillRetryAt = talentinoBackfillCompletedAt + TALENTINO_BACKFILL_TTL_MS;
    talentinoBackfillLastError = '';
    return result;
  })().catch(error => {
    talentinoBackfillLastError = String(error?.message || 'Talentino event schedule could not be synchronized.');
    talentinoBackfillRetryAt = Date.now() + TALENTINO_BACKFILL_FAILURE_COOLDOWN_MS;
    throw error;
  });
  try {
    return await talentinoBackfillPromise;
  } finally {
    talentinoBackfillPromise = null;
  }
};

const serializeEvent = row => {
  if (row?.fields && row?.eventId) {
    const description = row.description || '';
    const meetingLink = row.meetingLink || extractTalentinoMeetingLink(description);
    return {
    eventKey: row.eventKey || row.eventId,
    eventId: row.eventId,
    rowNumber: row.rowNumber || null,
    date: row.date,
    tpo: row.tpo,
    schedulerEmail: row.schedulerEmail || '',
    branch: row.branch,
    course: row.course,
    type: row.type,
    title: row.title,
    description: cleanTalentinoDescription(row.description || description),
    time: row.time,
    location: row.location,
    meetingLink,
    attendanceMode: row.attendanceMode || row.attendanceModeLabel || 'Offline',
    poster: row.poster || row.posterLink || '',
    status: row.status || 'Scheduled',
    mailStatus: row.mailStatus || 'PENDING',
    mailError: row.mailError || '',
    statusUpdatedAt: row.statusUpdatedAt || '',
    statusUpdatedBy: row.statusUpdatedBy || '',
    statusReason: row.statusReason || '',
  };
  }
  const description = getValByHeader(row, ['descripation', 'description']);
  const meetingLink = getValByHeader(row, ['meeting link', 'meetinglink', 'session link', 'join link']) || extractTalentinoMeetingLink(description);
  return ({
  eventKey: getValByHeader(row, ['eventid']) || `row-${row?.rowNumber || ''}`,
  eventId: getValByHeader(row, ['eventid']),
  rowNumber: row?.rowNumber || null,
  date: formatIndiaDate(getValByHeader(row, ['dateoftheevent', 'date'])),
  tpo: getValByHeader(row, ['tpo', 'placementofficer']),
  schedulerEmail: getValByHeader(row, ['createdbyemail', 'scheduledbyemail', 'tpoemail']),
  branch: getValByHeader(row, ['branch']),
  course: getValByHeader(row, ['course', 'eligiblecourse']),
  type: getExactEventValue(row, ['event', 'eventtype', 'type']) || getValByHeader(row, ['eventtype', 'event', 'type']),
  title: getValByHeader(row, ['title']),
  description: cleanTalentinoDescription(description),
  time: formatIndiaTime(getValByHeader(row, ['timeoftheevent', 'time'])),
  location: getValByHeader(row, ['eventhappeningin', 'location']),
  meetingLink,
  attendanceMode: getValByHeader(row, ['attendancemode', 'sessionmode', 'deliverymode']) || 'Offline',
  poster: getValByHeader(row, ['posterlink', 'poster']),
  status: getExactEventValue(row, ['status']) || 'Scheduled',
  mailStatus: getExactEventValue(row, ['mailstatus']) || 'PENDING',
  mailError: getExactEventValue(row, ['mailerror']),
  statusUpdatedAt: getExactEventValue(row, ['statusupdatedat']),
  statusUpdatedBy: getExactEventValue(row, ['statusupdatedby']),
  statusReason: getExactEventValue(row, ['statusreason'])
  });
};

const isCachedSheetTalentinoEvent = eventKey => {
  const wanted = String(eventKey || '').trim().toLowerCase();
  if (!wanted) return false;
  return (getCache()?.events || []).some(row => {
    const event = serializeEvent(row);
    if (!String(event.type || '').toLowerCase().includes('talentino')) return false;
    return [event.eventId, event.eventKey, event.rowNumber ? `row-${event.rowNumber}` : '']
      .some(value => String(value || '').trim().toLowerCase() === wanted);
  });
};

const eventNotificationRecipients = event => {
  const senderEmail = process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com';
  const giftyEmail = getUserEmailById('U003') || 'gifty@ipcsglobal.com';
  const arunEmail = 'arun@ipcsglobal.com';
  const rakeshEmail = getUserEmailById('U002') || 'rakesh@ipcsglobal.com';
  const eventType = String(event.type || '').toLowerCase();
  let to = [];
  let cc = [];
  let bcc = [];

  // Match the original event-creation audience: placement drives go to the
  // placement leads, TPOs, and branch managers; Talentino goes to its branch BM.
  if (eventType.includes('talentino')) {
    const isAllBranches = /^(?:all|all branches|global)$/i.test(String(event.branch || '').trim());
    const branchContact = isAllBranches ? '' : getBranchManagerEmail(event.branch) || getAssignedTpoEmail(event.branch);
    to = isAllBranches ? getAllBranchManagerEmails() : [branchContact];
    const assignedTpos = isAllBranches ? getAllTpoEmails() : getAssignedTpoEmails(event.branch);
    cc = [giftyEmail, rakeshEmail, getTpoEmailByName(event.tpo), event.schedulerEmail, ...assignedTpos];
  } else if (eventType.includes('placement drive')) {
    to = [giftyEmail || senderEmail];
    cc = [
      arunEmail,
      rakeshEmail,
      ...getAllBranchManagerEmails(),
      ...getAllTpoEmails(),
      ...getAllTechnicalManagerEmails(),
      ...getAllRegionalTechnicalHeadEmails(),
      ...getAllTerritoryTechnicalHeadEmails(),
    ];
  } else {
    to = [giftyEmail || senderEmail];
    cc = [arunEmail, rakeshEmail];
    bcc = [...getAllBranchManagerEmails(), ...getAllTpoEmails()];
  }

  const valid = values => [...new Set(values.map(value => String(value || '').trim()).filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))];
  const toList = valid(to);
  const toKeys = new Set(toList.map(value => value.toLowerCase()));
  const ccList = valid(cc).filter(value => !toKeys.has(value.toLowerCase()));
  const ccKeys = new Set([...toKeys, ...ccList.map(value => value.toLowerCase())]);
  const bccList = valid(bcc).filter(value => !ccKeys.has(value.toLowerCase()));
  return { to: toList.join(','), cc: ccList.join(','), bcc: bccList.join(',') };
};

const eventNotificationRecipientsMysql = async event => {
  const isAllBranches = /^(?:all|all branches|global)$/i.test(String(event.branch || '').trim());
  const eventType = String(event.type || '').toLowerCase();
  const isPlacementDrive = eventType.includes('placement drive');
  const contacts = await mysqlEvents.eventRecipients({
    branch: isPlacementDrive ? '' : event.branch,
    tpoName: event.tpo,
    includeAll: isAllBranches || isPlacementDrive,
  });
  const giftyEmail = 'gifty@ipcsglobal.com';
  const rakeshEmail = 'rakesh@ipcsglobal.com';
  const valid = values => [...new Set(values.map(value => String(value || '').trim()).filter(value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)))];
  let to; let cc; let bcc;
  if (eventType.includes('talentino')) {
    to = isAllBranches ? contacts.branchManagers : [contacts.branchManager || contacts.assignedTpo[0]];
    cc = [giftyEmail, rakeshEmail, contacts.namedTpoEmail, event.schedulerEmail, ...contacts.assignedTpo];
    bcc = [];
  } else if (eventType.includes('placement drive')) {
    to = [giftyEmail];
    cc = [
      'arun@ipcsglobal.com',
      rakeshEmail,
      ...contacts.branchManagers,
      ...contacts.tpos,
      ...contacts.technicalManagers,
      ...contacts.regionalTechnicalHeads,
      ...contacts.territoryTechnicalHeads,
    ];
    bcc = [];
  } else {
    to = [giftyEmail];
    cc = ['arun@ipcsglobal.com', 'rakesh@ipcsglobal.com'];
    bcc = [...contacts.branchManagers, ...contacts.tpos];
  }
  const toList = valid(to);
  const toKeys = new Set(toList.map(value => value.toLowerCase()));
  const ccList = valid(cc).filter(value => !toKeys.has(value.toLowerCase()));
  const ccKeys = new Set([...toKeys, ...ccList.map(value => value.toLowerCase())]);
  return { to: toList.join(','), cc: ccList.join(','), bcc: valid(bcc).filter(value => !ccKeys.has(value.toLowerCase())).join(',') };
};

const resolveEventNotificationRecipients = async event => {
  if (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() === 'true') {
    try {
      return await eventNotificationRecipientsMysql(event);
    } catch (error) {
      console.warn('[EVENT] MySQL notification recipient lookup failed; trying the cached directory:', error.message);
    }
  }
  return eventNotificationRecipients(event);
};

const escapeEventHtml = value => String(value || '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const buildEventStatusEmail = (event, status, details) => {
  const cancelled = status === 'Cancelled';
  const accent = cancelled ? '#dc2626' : '#7c3aed';
  const heading = cancelled ? 'Event Cancelled' : 'Event Rescheduled';
  const intro = cancelled
    ? 'Please note that the event below has been cancelled. Kindly share this update with the concerned students and staff.'
    : 'Please note the updated schedule below. Kindly share the revised details with the concerned students and staff.';
  const oldSchedule = `${escapeEventHtml(details.previousDate || event.date || 'TBD')} • ${escapeEventHtml(details.previousTime || event.time || 'Time to be confirmed')}`;
  const scheduleRows = cancelled
    ? `<tr><td style="padding:8px 0;color:#64748b;width:34%">Scheduled for</td><td style="padding:8px 0;color:#0f172a;font-weight:700">${oldSchedule}</td></tr>`
    : `<tr><td style="padding:8px 0;color:#64748b;width:34%">Previous schedule</td><td style="padding:8px 0;color:#64748b;text-decoration:line-through">${oldSchedule}</td></tr><tr><td style="padding:8px 0;color:#64748b">New schedule</td><td style="padding:8px 0;color:#0f172a;font-weight:700">${escapeEventHtml(event.date || 'TBD')} • ${escapeEventHtml(event.time || 'Time to be confirmed')}</td></tr>`;
  const courseRow = event.course ? `<tr><td style="padding:8px 0;color:#64748b">Eligible course</td><td style="padding:8px 0;color:#0f172a">${escapeEventHtml(event.course)}</td></tr>` : '';
  const reason = String(details.reason || '').trim();
  const reasonBlock = reason ? `<div style="margin:18px 0;padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px"><div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#64748b;font-weight:700;margin-bottom:5px">${cancelled ? 'Reason for cancellation' : 'Update note'}</div><div style="color:#334155;white-space:pre-line">${escapeEventHtml(reason)}</div></div>` : '';
  const html = `<div style="margin:0 auto;max-width:640px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;color:#334155"><div style="padding:24px 28px;background:#0f172a;border-bottom:5px solid ${accent};text-align:center"><div style="font-size:12px;letter-spacing:.18em;color:#93c5fd;font-weight:700">IPCS GLOBAL • PLACEMENT CELL</div><h1 style="margin:12px 0 4px;color:#fff;font-size:24px">${heading}</h1><div style="color:#cbd5e1;font-size:13px">Event reference: ${escapeEventHtml(event.eventId || event.eventKey || 'IPCS Event')}</div></div><div style="padding:28px;line-height:1.65;font-size:15px"><p style="margin:0 0 14px;color:#0f172a;font-weight:700">Dear Team,</p><p style="margin:0 0 20px">${intro}</p><div style="padding:18px 20px;background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid ${accent};border-radius:10px"><div style="font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#64748b;font-weight:700;margin-bottom:8px">${escapeEventHtml(event.type || 'Event')}</div><div style="font-size:20px;line-height:1.3;font-weight:700;color:#0f172a;margin-bottom:10px">${escapeEventHtml(event.title || 'IPCS event')}</div><table style="width:100%;border-collapse:collapse;font-size:14px">${scheduleRows}${courseRow}<tr><td style="padding:8px 0;color:#64748b">Branch</td><td style="padding:8px 0;color:#0f172a">${escapeEventHtml(event.branch || 'All Branches')}</td></tr><tr><td style="padding:8px 0;color:#64748b">Location</td><td style="padding:8px 0;color:#0f172a">${escapeEventHtml(event.location || 'To be confirmed')}</td></tr><tr><td style="padding:8px 0;color:#64748b">Coordinator</td><td style="padding:8px 0;color:#0f172a">${escapeEventHtml(event.tpo || 'Placement Team')}</td></tr></table></div>${reasonBlock}<p style="margin:22px 0 0">Please contact the Placement Cell if any coordination is required.</p><div style="margin-top:24px;padding-top:16px;border-top:1px solid #e2e8f0;color:#475569;font-size:14px">Regards,<br><strong style="color:#0f172a">Placement Team</strong><br><strong style="color:#7c3aed">IPCS Global</strong></div></div></div>`;
  const subjectPrefix = cancelled ? 'EVENT CANCELLED' : 'EVENT RESCHEDULED';
  return {
    subject: `[${subjectPrefix}] ${event.title || 'IPCS Event'} | ${event.eventId || event.eventKey || 'Event update'}`,
    html
  };
};

exports.getEvents = async (req, res) => {
  const user = req.portalUser;
  const role = String(user?.role || '').toUpperCase();
  const isAdmin = canManageEveryDrive(user);
  const isTpo = isPlacementOfficerRole(role);
  const normalizedIdentity = value => String(value || '').trim().toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
  const userEmail = normalizedIdentity(user?.email);
  const userName = normalizedIdentity(user?.name);
  const isOwnedByTpo = event => {
    if (!isTpo) return true;
    const eventEmail = normalizedIdentity(event.schedulerEmail);
    const eventTpo = normalizedIdentity(event.tpo);
    if ((userEmail && eventEmail && userEmail === eventEmail) || (userName && eventTpo && userName === eventTpo)) return true;
    if (String(event.type || '').toLowerCase().includes('talentino')) {
      const eventBranch = String(event.branch || '').trim().toLowerCase();
      if (!eventBranch || /^(all|all branches|global)$/.test(eventBranch)) return true;
      return hasAccess(event.branch, event.course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department);
    }
    return false;
  };
  const isTechnicalLead = /TECH(?:NICAL)?\s+LEAD/.test(role) || hasRoleToken(role, 'TL');
  const isTerritoryManager = role.includes('TERRITORY MANAGER') || hasRoleToken(role, 'TM');
  const scopedDriveViewer = isRegionalOrTerritoryTechnicalHead(user) || isTechnicalLead || isTerritoryManager;
  const canSeePlacementDrives = canManageEveryDrive(user)
    || role.includes('ADMIN')
    || role === 'BM'
    || role.includes('BRANCH MANAGER')
    || isPlacementOfficerRole(role)
    || isRegionalOrTerritoryTechnicalHead(user)
    || /TECH(?:NICAL)?\s+LEAD/.test(role)
    || hasRoleToken(role, 'TL')
    || hasRoleToken(role, 'TM')
    || role.includes('TERRITORY MANAGER');
  let allEvents;
  try {
    let sheetEvents = (getCache()?.events || []).map(serializeEvent);
    if (useMysqlTpoEvents()) {
      if (!sheetEvents.length) {
        try {
          await loadDocInfo();
          const sheet = doc.sheetsByTitle.Event;
          if (sheet) sheetEvents = (await sheet.getRows()).map(serializeEvent);
        } catch (sheetError) {
          console.warn('[EVENT] Sheet-backed Talentino events were unavailable:', sheetError.message);
        }
      }
      const databaseEvents = (await mysqlEvents.listEvents()).map(serializeEvent);
      const databaseKeys = new Set(databaseEvents
        .map(event => String(event.eventId || event.eventKey || '').trim().toLowerCase())
        .filter(Boolean));
      // Keep legacy/sheet-managed events visible until they are migrated. The
      // MySQL copy wins when an event exists in both sources so status changes
      // and reschedules are reflected immediately.
      const legacyEvents = sheetEvents.filter(event => {
        const key = String(event.eventId || event.eventKey || '').trim().toLowerCase();
        return !key || !databaseKeys.has(key);
      });
      allEvents = [...databaseEvents, ...legacyEvents];
    } else {
      allEvents = sheetEvents;
    }
  } catch (error) {
    console.error('[EVENT] Could not load events from MySQL:', error);
    return res.status(503).json({ success: false, message: 'Events are temporarily unavailable from the database.' });
  }
  const events = allEvents.filter(event => {
    if (!event.date || !event.title) return false;
    const isPlacementDrive = String(event.type || '').toLowerCase().includes('placement drive');
    if (isAdmin) return true;
    if (!isPlacementDrive && isTpo && !isOwnedByTpo(event)) return false;
    if (!isPlacementDrive) return true;
    if (!canSeePlacementDrives) return false;
    if (!scopedDriveViewer) return true;
    return hasAccess(event.branch || 'All', event.course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department);
  });
  res.json({ success: true, events });
};

// =========================================================
// 🚨 RULES 1 & 2: TALENTINO & PLACEMENT DRIVE EVENTS (NEW ARCHITECTURE)
// =========================================================
exports.addEvent = async (req, res) => {
  const { date: rawDate, tpo, branch: rawBranch, type, title, description, time: rawTime, location, meetingLink: rawMeetingLink, userName } = req.body;
  const authenticatedUser = req.portalUser || {};
  const eventTpo = isPlacementTrackerTpo(authenticatedUser) ? authenticatedUser.name || tpo : tpo;
  const eventCreator = authenticatedUser.name || authenticatedUser.email || userName || tpo;
  const rawCourse = String(req.body?.course || '').trim();
  const course = MAIN_PLACEMENT_COURSES.find(item => item.toLowerCase() === rawCourse.toLowerCase()) || '';
  if (String(type || '').toLowerCase().includes('placement drive') && !course) {
    return res.status(400).json({ success: false, message: 'Choose one of the five main courses for this placement drive.' });
  }
  const branchText = String(rawBranch || '').trim();
  const branch = /^all(?:\s+branches)?$/i.test(branchText)
    ? 'All Branches'
    : branchText || (String(type || '').toLowerCase().includes('placement drive') ? 'All Branches' : '');
  const date = formatIndiaDate(rawDate);
  const time = formatIndiaTime(rawTime);
  const attendanceMode = String(req.body?.attendanceMode || 'Offline').trim().toLowerCase() === 'online' ? 'Online' : 'Offline';
  const evType = (type || '').toLowerCase();
  let requestedTalentinoContent = req.body?.selectedTalentinoContent || [];
  if (typeof requestedTalentinoContent === 'string') {
    try { requestedTalentinoContent = JSON.parse(requestedTalentinoContent); } catch { requestedTalentinoContent = []; }
  }
  const allTalentinoContentIds = [
    ...TALENTINO_CONTENT_SECTIONS.flatMap((section, sectionIndex) => section.items.map((_, itemIndex) => `${sectionIndex}-${itemIndex}`)),
    'job-search-tracker', 'aptitude-test'
  ];
  const validTalentinoContentIds = new Set(allTalentinoContentIds);
  const legacySectionIds = new Set(TALENTINO_CONTENT_SECTIONS.map((_, index) => String(index)));
  const selectedTalentinoContent = new Set((Array.isArray(requestedTalentinoContent) ? requestedTalentinoContent : [])
    .map(value => String(value))
    .flatMap(value => legacySectionIds.has(value)
      ? TALENTINO_CONTENT_SECTIONS[Number(value)].items.map((_, itemIndex) => `${value}-${itemIndex}`)
      : validTalentinoContentIds.has(value) ? [value] : []));
  const legacyIncludeAllTalentinoContent = /^(?:true|1|yes|on)$/i.test(String(req.body?.includeTalentinoContent || '').trim());
  if (legacyIncludeAllTalentinoContent && selectedTalentinoContent.size === 0) {
    allTalentinoContentIds.forEach(id => selectedTalentinoContent.add(id));
  }
  const includeTalentinoContent = evType.includes('talentino') && selectedTalentinoContent.size > 0;
  const meetingLink = String(rawMeetingLink || '').trim();
  if (evType.includes('talentino') && attendanceMode === 'Online') {
    let parsedMeetingLink;
    try { parsedMeetingLink = new URL(meetingLink); } catch {}
    if (!parsedMeetingLink || !['http:', 'https:'].includes(parsedMeetingLink.protocol)) {
      return res.status(400).json({ success: false, message: 'Enter a valid online meeting link beginning with https:// or http://.' });
    }
  }
  const mysqlEventMode = useMysqlTpoEvents() && !evType.includes('talentino');
  let talentinoBranchManagerEmail = '';
  let talentinoScheduledTpoEmail = '';
  let talentinoAssignedTpoEmails = [];
  if (evType.includes('talentino') && attendanceMode === 'Online' && (!branch || /^all(?:\s+branches)?$/i.test(branch))) {
    return res.status(400).json({ success: false, message: 'Choose one specific branch for an online Talentino session.' });
  }
  if (mysqlEventMode && (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() !== 'true'
    || String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() !== 'true')) {
    return res.status(503).json({ success: false, message: 'MySQL events require the shared database and MySQL email queue to be enabled. No Sheets fallback was used.' });
  }
  try {
    const eventSheet = mysqlEventMode ? null : doc.sheetsByTitle["Event"];
    if (!mysqlEventMode && !eventSheet) return res.status(503).json({ success: false, message: 'The Event sheet is unavailable.' });
    let posterLink = '';
    if (req.file) posterLink = await uploadToDrive(req.file, FOLDER_OFFER_LETTERS); 
    const senderEmail = process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com';
    const formattedDesc = escapeEventHtml(description || 'N/A').replace(/(?:\r\n|\r|\n)/g, '<br/>');

    // 🚨 Check Branch Manager for Talentino BEFORE saving the event
    if (evType.includes('talentino')) {
      if (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() === 'true') {
        try {
          const isAllBranches = /^(?:all|all branches|global)$/i.test(branch);
          const recipients = await mysqlEvents.eventRecipients({ branch, tpoName: eventTpo, includeAll: isAllBranches });
          talentinoBranchManagerEmail = isAllBranches
            ? (recipients.branchManagers || []).join(',')
            : recipients.branchManager || '';
          talentinoScheduledTpoEmail = recipients.namedTpoEmail || '';
          talentinoAssignedTpoEmails = recipients.assignedTpo || [];
        } catch (lookupError) {
          console.warn(`[TALENTINO] MySQL branch-manager lookup failed for ${branch}:`, lookupError.message);
        }
      }
      talentinoBranchManagerEmail ||= /^(?:all|all branches|global)$/i.test(branch)
        ? getAllBranchManagerEmails().join(',')
        : getBranchManagerEmail(branch);
      if (!talentinoAssignedTpoEmails.length) {
        const isAllBranches = /^(?:all|all branches|global)$/i.test(branch);
        talentinoAssignedTpoEmails = isAllBranches ? getAllTpoEmails() : getAssignedTpoEmails(branch);
      }
      if (!talentinoBranchManagerEmail) {
        return res.status(400).json({ 
          success: false, 
          message: `Mail cannot be sent: No Branch Manager is available for the ${branch} branch.` 
        });
      }
      if (attendanceMode === 'Online') await ensureTalentinoOnlineAttendanceSheet();
    }

    // 🚨 Generate Enterprise Event ID
    const dateObj = new Date();
    const dateStr = dateObj.toISOString().split('T')[0].replace(/-/g, '');
    const randomStr = Math.random().toString(36).substring(2, 6).toUpperCase();
    const eventId = `EVT-${dateStr}-${randomStr}`;
    const timestamp = formatIndiaTimestamp(dateObj);

    // Prepare row data including new system columns
    const rowData = { 
      'Date of the Event': date, 
      'TPO': eventTpo,
      'Branch': branch, 
      'Course': course,
      'Event': type, 
      'Title': title, 
      'Descripation': [description || '', meetingLink ? `${TALENTINO_MEETING_LINK_MARKER} ${meetingLink}` : ''].filter(Boolean).join('\n'),
      'Time of the Event': time,
      'Event Happening in': location || '', 
      'Meeting Link': meetingLink,
      'Attendance Mode': evType.includes('talentino') ? attendanceMode : '',
      'Poster Link': posterLink,
      'Event_ID': eventId,
      'Created_At': timestamp,
      'Created_By': eventCreator,
      'Created_By_Email': String(authenticatedUser.email || '').trim().toLowerCase(),
      'Mail_Status': 'PENDING',
      'Mail_Sent_At': '',
      'Mail_Error': '',
      'Status': 'Scheduled'
    };

    // Persist to the selected backend; the MySQL path does not read or write Sheets.
    const newRow = mysqlEventMode
      ? await mysqlEvents.createEvent({ fields: rowData, actorEmail: authenticatedUser.email, requestId: req.requestId })
      : await (async () => {
        await ensureEventHeaders(eventSheet, Object.keys(rowData));
        return eventSheet.addRow(rowData);
      })();
    let scheduleSyncError = '';
    if (evType.includes('talentino')) {
      try {
        await syncTalentinoEventToSchedule(serializeEvent(newRow));
      } catch (syncError) {
        scheduleSyncError = String(syncError?.message || 'The Talentino schedule sheet could not be updated.');
        console.error(`[TALENTINO] Event ${eventId} was saved, but schedule sync failed:`, syncError);
      }
    }

    // 🚨 GUARANTEED EXECUTIVE EMAILS (Fallback to hardcoded if ID lookup fails)
    const giftyEmail = mysqlEventMode ? 'gifty@ipcsglobal.com' : getUserEmailById('U003') || 'gifty@ipcsglobal.com';
    const arunEmail = 'arun@ipcsglobal.com';
    const rakeshEmail = mysqlEventMode ? 'rakesh@ipcsglobal.com' : getUserEmailById('U002') || 'rakesh@ipcsglobal.com';

    const logo1 = "https://lh3.googleusercontent.com/d/1VqmH9-l2lBHErJPW1tCjtCu-SrTEMPtN";
    const logo2 = "https://lh3.googleusercontent.com/d/1bHpUfH_578DmfityB9cOgFNYhbBGdG9J";
    const watermark = "https://lh3.googleusercontent.com/d/1dr27VR3Xu8EwDf4dCAO1ucq441VjpfwB";

    let mailOptions = null;

    if (evType.includes('placement drive')) {
      const mysqlRecipients = mysqlEventMode ? await mysqlEvents.eventRecipients({ includeAll: true }) : null;
      const allTpos = mysqlEventMode ? mysqlRecipients.tpos : getAllTpoEmails();
      const allBMs = mysqlEventMode ? mysqlRecipients.branchManagers : getAllBranchManagerEmails();
      const allTechnicalManagers = mysqlEventMode ? mysqlRecipients.technicalManagers : getAllTechnicalManagerEmails();
      const allRegionalTechnicalHeads = mysqlEventMode ? mysqlRecipients.regionalTechnicalHeads : getAllRegionalTechnicalHeadEmails();
      const allTerritoryTechnicalHeads = mysqlEventMode ? mysqlRecipients.territoryTechnicalHeads : getAllTerritoryTechnicalHeadEmails();
      
      const toEmail = giftyEmail || senderEmail;
      const ccList = [...new Set([
        arunEmail,
        rakeshEmail,
        ...allBMs,
        ...allTpos,
        ...allTechnicalManagers,
        ...allRegionalTechnicalHeads,
        ...allTerritoryTechnicalHeads,
      ])]
        .filter(email => email && email.toLowerCase() !== String(toEmail || '').toLowerCase())
        .join(',');

      const html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); background-color: #ffffff;">
          <div style="background-color: #0f1523; padding: 25px 20px; text-align: center; border-bottom: 5px solid #3b82f6;">
            <div style="margin-bottom: 12px;">
              <img src="${logo1}" alt="IPCS Logo" style="max-height: 38px; margin: 0 8px; display: inline-block; vertical-align: middle;" />
              <img src="${logo2}" alt="Talenzo Logo" style="max-height: 38px; margin: 0 8px; display: inline-block; vertical-align: middle;" />
            </div>
            <h2 style="color: #ffffff; margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 1px;">Placement Drive Notification</h2>
            <p style="color: #94a3b8; margin: 5px 0 0 0; font-size: 13px;">IPCS Global Placement Cell</p>
          </div>
          <div style="background-image: url('${watermark}'); background-repeat: no-repeat; background-position: center center; background-size: cover; background-color: #ffffff;">
            <div style="padding: 35px 30px; background-color: rgba(255, 255, 255, 0.94); color: #334155; font-size: 15px; line-height: 1.65;">
              <p style="font-size: 16px; font-weight: bold; color: #0f1523; margin-top: 0;">Dear Team,</p>
              <p>Greetings from the Placement Department, IPCS Global.</p>
              <p>This is to inform you that a Placement Drive has been scheduled. Kindly find the details below:</p>
              
              <div style="background-color: rgba(248, 250, 252, 0.95); border: 1px solid #cbd5e1; border-left: 5px solid #3b82f6; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 12px 0; color: #0f1523; font-size: 15px; text-transform: uppercase;">&#128204; Placement Drive Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                  <tr><td style="padding: 6px 0; color: #64748b; width: 35%;">Drive Title:</td><td style="padding: 6px 0; color: #0f1523; font-weight: bold;">${title}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Date:</td><td style="padding: 6px 0; color: #0f1523; font-weight: bold;">${date}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Time:</td><td style="padding: 6px 0; color: #0f1523; font-weight: bold;">${time || 'TBD'}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Location / Mode:</td><td style="padding: 6px 0; color: #0284c7; font-weight: bold;">${location || 'Venue / Online'}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Eligible Branch:</td><td style="padding: 6px 0; color: #0f1523;">${branch || 'All Branches'}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Eligible Course:</td><td style="padding: 6px 0; color: #0f1523;">${escapeEventHtml(course)}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b; vertical-align: top;">Description:</td><td style="padding: 6px 0; color: #334155; white-space: pre-line;">${formattedDesc}</td></tr>
                </table>
              </div>
              <h3 style="color: #ef4444; margin: 20px 0 10px 0; font-size: 16px;">&#9888;&#65039; Action Required</h3>
              <p>All concerned branches are requested to immediately inform all eligible students about this placement opportunity and encourage maximum participation.</p>
              <p>Please ensure that the interested and eligible students strictly register for the drive through the IPCS Global Student Portal:</p>
              
              <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; padding: 15px; border-radius: 8px; text-align: center; margin: 20px 0;">
                <p style="margin: 0; font-size: 15px; color: #1e3a8a;">
                  &#127760; <b>Student Portal:</b> <a href="https://ipcstalenzo.com" target="_blank" style="color: #0284c7; font-weight: bold; text-decoration: underline;">ipcstalenzo.com</a>
                </p>
              </div>

              <p style="color: #b91c1c; font-weight: bold;">Portal registration is mandatory for participation in the placement drive.</p>
              <p>Students must complete their registration through the portal within the given registration period. Branch-level confirmation, WhatsApp confirmation, or verbal confirmation will not be considered as a substitute for portal registration.</p>
              <p style="font-weight: bold; margin-bottom: 5px;">We request all branches to ensure that:</p>
              <ul style="padding-left: 20px; margin-top: 5px;">
                <li style="margin-bottom: 6px;">All eligible students are informed about the drive.</li>
                <li style="margin-bottom: 6px;">Interested students complete their registration through the Student Portal.</li>
                <li style="margin-bottom: 6px;">Students are reminded to register strictly through the portal before the registration deadline.</li>
                <li style="margin-bottom: 6px;">Registered students are properly informed about the drive and instructed to attend on time.</li>
              </ul>
              <p>Your support and coordination are essential to ensure smooth execution of the placement drive and maximum student participation.</p>
              <p>For any clarification, please coordinate with the Placement Team.</p>
              <p>Thank you for your cooperation.</p>

              <div style="margin-top: 35px; padding-top: 20px; border-top: 1px solid #cbd5e1; font-size: 14px; color: #0f1523;">
                <p style="margin: 0 0 3px 0;">Regards,</p>
                <p style="margin: 0 0 2px 0; font-weight: bold;">Placement Team</p>
                <p style="margin: 0; font-weight: bold; color: #8b5cf6;">IPCS Global</p>
              </div>
            </div>
          </div>
        </div>
      `;

      mailOptions = {
        from: `"IPCS Placements" <${senderEmail}>`,
        to: toEmail, 
        cc: ccList,
        subject: `Placement Drive Notification – ${date} | ${time || 'TBD'} [Ref: ${eventId}]`,
        html: html
      };

    } else if (evType.includes('talentino')) {
      const loggedInTpoEmail = isPlacementTrackerTpo(authenticatedUser) ? authenticatedUser.email || '' : '';
      const scheduledTpoEmail = talentinoScheduledTpoEmail || getTpoEmailByName(eventTpo) || loggedInTpoEmail;
      const bmMail = talentinoBranchManagerEmail || getBranchManagerEmail(branch);
      const isOnlineTalentino = attendanceMode === 'Online';
      const talentinoContentHtml = includeTalentinoContent ? buildTalentinoContentHtml(selectedTalentinoContent) : '';
      
      let toEmail = bmMail;

      const ccArray = [giftyEmail, rakeshEmail, scheduledTpoEmail, loggedInTpoEmail, ...talentinoAssignedTpoEmails];
      const toAddresses = new Set(String(toEmail || '').split(/[;,]+/).map(email => email.trim().toLowerCase()).filter(Boolean));
      const ccList = [...new Set(ccArray)]
        .filter(email => email && !toAddresses.has(email.toLowerCase()))
        .join(',');

      const html = `
        <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 650px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); background-color: #ffffff;">
          
          <!-- HEADER SECTION -->
          <div style="background-color: #0f1523; padding: 25px 20px; text-align: center; border-bottom: 5px solid #a855f7;">
            <div style="margin-bottom: 12px;">
              <img src="${logo1}" alt="IPCS Logo" style="max-height: 38px; margin: 0 8px; display: inline-block; vertical-align: middle;" />
              <img src="${logo2}" alt="Talenzo Logo" style="max-height: 38px; margin: 0 8px; display: inline-block; vertical-align: middle;" />
            </div>
            <h2 style="color: #ffffff; margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 1px;">${isOnlineTalentino ? 'Online Talentino Session' : 'Talentino Session Notification'}</h2>
            <p style="color: #94a3b8; margin: 5px 0 0 0; font-size: 13px;">IPCS Global Placement Cell</p>
          </div>

          <!-- BODY SECTION -->
          <div style="background-image: url('${watermark}'); background-repeat: no-repeat; background-position: center center; background-size: cover; background-color: #ffffff;">
            <div style="padding: 35px 30px; background-color: rgba(255, 255, 255, 0.94); color: #334155; font-size: 15px; line-height: 1.65;">
              
              <p style="font-size: 16px; font-weight: bold; color: #0f1523; margin-top: 0;">Dear Team,</p>
              <p>Greetings from the Placement Department, IPCS Global.</p>
              <p>${isOnlineTalentino ? 'An online Talentino session has been scheduled for your branch. Please share the meeting details with eligible students and ask them to submit attendance through their student portal. Submissions remain pending until the TPO reviews them.' : 'This is to inform you that a Talentino Session has been scheduled at your branch. Kindly find the details below:'}</p>
              
              <!-- DETAILS BOX -->
              <div style="background-color: rgba(248, 250, 252, 0.95); border: 1px solid #cbd5e1; border-left: 5px solid #a855f7; border-radius: 8px; padding: 20px; margin: 25px 0;">
                <h3 style="margin: 0 0 12px 0; color: #0f1523; font-size: 15px; text-transform: uppercase;">&#128204; Talentino Session Details</h3>
                <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                  <tr><td style="padding: 6px 0; color: #64748b; width: 35%;">Date:</td><td style="padding: 6px 0; color: #0f1523; font-weight: bold;">${date}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">Time:</td><td style="padding: 6px 0; color: #0f1523; font-weight: bold;">${time || 'TBD'}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b;">${isOnlineTalentino ? 'Platform:' : 'Location / Mode:'}</td><td style="padding: 6px 0; color: #0284c7; font-weight: bold;">${escapeEventHtml(location || (isOnlineTalentino ? 'Online session' : branch || 'Branch Venue'))}</td></tr>
                  ${isOnlineTalentino ? `<tr><td style="padding: 6px 0; color: #64748b;">Meeting link:</td><td style="padding: 6px 0;"><a href="${escapeEventHtml(meetingLink)}" style="color: #0284c7; font-weight: bold;">Join online session</a></td></tr>` : ''}
                  <tr><td style="padding: 6px 0; color: #64748b;">Conducted By:</td><td style="padding: 6px 0; color: #0f1523;">${tpo}</td></tr>
                  <tr><td style="padding: 6px 0; color: #64748b; vertical-align: top;">Description:</td><td style="padding: 6px 0; color: #334155; white-space: pre-line;">${formattedDesc}</td></tr>
                </table>
              </div>

              ${talentinoContentHtml}

              <!-- ACTION REQUIRED SECTION -->
              <h3 style="color: #ef4444; margin: 20px 0 10px 0; font-size: 16px;">&#9888;&#65039; Action Required</h3>
              <p>The concerned branch is requested to inform the students about the scheduled Talentino session and ensure maximum participation.</p>
              <p style="font-weight: bold; margin-bottom: 5px;">Please ensure that:</p>
              <ul style="padding-left: 20px; margin-top: 5px;">
                <li style="margin-bottom: 6px;">All concerned students are informed about the session in advance.</li>
                ${isOnlineTalentino ? '<li style="margin-bottom: 6px;">Share the meeting link and joining instructions with students in this branch.</li><li style="margin-bottom: 6px;">Ask students to mark attendance from the Talentino Attendance page while the session is active.</li><li style="margin-bottom: 6px;">The TPO must review each online check-in and mark Present or Absent before it becomes an attendance record.</li>' : '<li style="margin-bottom: 6px;">Students are instructed to be present at the branch on time.</li><li style="margin-bottom: 6px;">The required arrangements are made at the branch for conducting the session smoothly.</li>'}
                <li style="margin-bottom: 6px;">Students are encouraged to actively participate in all the activities conducted during Talentino.</li>
                <li style="margin-bottom: 6px;">The concerned TPO coordinates with the branch team and students throughout the session.</li>
              </ul>

              <!-- BLUE NOTE BOX -->
              <div style="background-color: #eff6ff; border: 1px solid #bfdbfe; padding: 15px; border-radius: 8px; margin: 20px 0;">
                <p style="margin: 0; font-size: 14px; color: #1e3a8a;">
                  <b>Note:</b> ${isOnlineTalentino ? 'Attendance submitted online is not final until reviewed by the assigned TPO.' : 'No separate registration is required for the Talentino session. Students can participate directly as instructed by the concerned TPO.'}
                </p>
              </div>

              <!-- FOOTER TEXT -->
              <p>The Talentino session is designed to engage students through interactive activities, challenges, and placement-oriented exercises, helping them improve their confidence, communication, aptitude, problem-solving, and overall placement readiness.</p>
              <p>Your support and coordination are essential to ensure the smooth execution of the Talentino session and active student participation.</p>
              <p>For any clarification or coordination, please connect with the Placement Team.<br/>Thank you for your cooperation.</p>

              <!-- SIGN-OFF -->
              <div style="margin-top: 35px; padding-top: 20px; border-top: 1px solid #cbd5e1; font-size: 14px; color: #0f1523;">
                <p style="margin: 0 0 3px 0;">Regards,</p>
                <p style="margin: 0 0 2px 0; font-weight: bold;">Placement Team</p>
                <p style="margin: 0; font-weight: bold; color: #8b5cf6;">IPCS Global</p>
              </div>
            </div>
          </div>
        </div>
      `;

      mailOptions = {
        from: `"IPCS Talentino" <${senderEmail}>`,
        to: toEmail,
        cc: ccList,
        bcc: '', // 🚨 Empty BCC for Talentino
        subject: `${isOnlineTalentino ? 'Online Talentino Session' : 'Talentino Session Notification'} – ${date} | ${time || 'TBD'} [Ref: ${eventId}]`,
        html: html
      };
    }

    if (!mysqlEventMode) {
      const eventCache = getCache();
      if (eventCache) eventCache.events = [...(eventCache.events || []).filter(row => String(getValByHeader(row, ['eventid'])) !== String(eventId)), newRow];
      void refreshCache().catch(error => console.error('Event cache refresh failed:', error));
    }

    if (mailOptions) {
      // Keep email provider timeouts out of the event-save request. The event is
      // already persisted, so delivery status is updated on the saved row later.
      void (async () => {
        let deliveryError = null;
        let mailResult = null;
        try {
          mailResult = await sendEventMail(mailOptions, {
            name: branch,
            email: mailOptions.to,
            type: evType.includes('talentino') ? 'Talentino Event Notification' : 'Event Notification',
            category: 'placement',
            portalUser: authenticatedUser,
            queueContext: { eventId, statusPrefix: '' }
          });
          if (mailResult?.queued) deliveryError = null;
        } catch (mailErr) {
          deliveryError = mailErr;
        }

        if (mysqlEventMode) {
          try {
            const deliveredStatus = deliveryError ? 'FAILED' : mailResult?.queued ? 'QUEUED' : 'SENT';
            await mysqlEvents.setMailStatus({ eventKey: eventId, status: deliveredStatus,
              error: deliveryError?.message || '', sentAt: deliveredStatus === 'SENT' ? formatIndiaTimestamp() : '' });
          } catch (statusErr) {
            console.error('Could not update MySQL event mail status:', statusErr);
          }
        } else {
          const normalizeHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const headerFor = name => newRow._worksheet.headerValues.find(header => normalizeHeader(header) === normalizeHeader(name));
          const updateData = {};
          const mailStatusH = headerFor('mailstatus');
          const mailSentAtH = headerFor('mailsentat');
          const mailErrorH = headerFor('mailerror');
          if (mailStatusH) updateData[mailStatusH] = deliveryError ? 'FAILED' : mailResult?.queued ? 'QUEUED' : 'SENT';
          if (mailSentAtH && !deliveryError && !mailResult?.queued) updateData[mailSentAtH] = formatIndiaTimestamp();
          if (mailErrorH) updateData[mailErrorH] = deliveryError ? deliveryError.message : '';
          if (Object.keys(updateData).length) {
            try {
              newRow.assign(updateData);
              await newRow.save();
            } catch (statusErr) {
              console.error('Could not update event mail status:', statusErr);
            }
          }
          const latestCache = getCache();
          if (latestCache) latestCache.events = [...(latestCache.events || []).filter(row => String(getValByHeader(row, ['eventid'])) !== String(eventId)), newRow];
        }

        if (deliveryError) console.error(`Event ${eventId} was saved, but notification delivery failed:`, deliveryError);
      })().catch(error => console.error(`Unexpected event notification error for ${eventId}:`, error));
    }

    return res.json({
      success: true,
      message: mailOptions
        ? `Event saved. The email provider response is pending; a provider acceptance does not confirm inbox delivery.${scheduleSyncError ? ` Talentino schedule sync needs attention: ${scheduleSyncError}` : ''}`
        : `Event saved.${scheduleSyncError ? ` Talentino schedule sync needs attention: ${scheduleSyncError}` : ''}`,
      mailStatus: mailOptions ? 'PENDING' : 'NOT_REQUIRED',
      eventId,
      scheduleSynced: evType.includes('talentino') && !scheduleSyncError,
      scheduleSyncError
    });
  } catch (error) { 
    console.error("Event add error:", error);
    res.status(500).json({ success: false, message: error.message }); 
  }
};

const updateEventStatus = async (req, res, nextStatus) => {
  const eventKey = String(req.params?.eventKey || '').trim();
  const reason = String(req.body?.reason || '').trim().slice(0, 1000);
  const requestedDate = String(req.body?.date || '').trim();
  const requestedTime = String(req.body?.time || '').trim();
  if (!eventKey) return res.status(400).json({ success: false, message: 'A valid event reference is required.' });
  if (nextStatus === 'Rescheduled') {
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? new Date(`${requestedDate}T00:00:00Z`) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== requestedDate) {
      return res.status(400).json({ success: false, message: 'Choose a valid new event date.' });
    }
    if (requestedTime && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(requestedTime)) {
      return res.status(400).json({ success: false, message: 'Choose a valid event time.' });
    }
  }
  const nextEventDate = nextStatus === 'Rescheduled' ? formatIndiaDate(requestedDate) : '';
  const nextEventTime = nextStatus === 'Rescheduled' ? formatIndiaTime(requestedTime) : '';

  try {
    if (useMysqlTpoEvents() && !isCachedSheetTalentinoEvent(eventKey)) {
      if (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() !== 'true'
        || String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() !== 'true') {
        return res.status(503).json({ success: false, message: 'MySQL event updates require the shared database and MySQL email queue. No Sheets fallback was used.' });
      }
      const matchingEvents = (await mysqlEvents.listEvents()).filter(event =>
        String(event.eventId || '').toLowerCase() === eventKey.toLowerCase()
        || String(event.eventKey || '').toLowerCase() === eventKey.toLowerCase()
        || (eventKey.match(/^row-(\d+)$/i) && Number(event.rowNumber) === Number(eventKey.match(/^row-(\d+)$/i)[1])));
      if (matchingEvents.length > 1) return res.status(409).json({ success: false, message: 'This event reference matches multiple records and needs staff review.' });
      if (matchingEvents.length === 1) {
      const existingEvent = matchingEvents[0];
      if (String(existingEvent.type || '').toLowerCase().includes('talentino')) {
        return res.status(409).json({ success: false, message: 'Talentino schedule and attendance have not yet been migrated to MySQL. This event was not changed.' });
      }
      const user = req.portalUser || {};
      const eventOwner = existingEvent.createdBy || existingEvent.tpo;
      if (isPlacementTrackerTpo(user) && !placementOwnerMatchesUser(eventOwner, user)) {
        return res.status(403).json({ success: false, message: 'You can cancel or reschedule only events created by your account.' });
      }
      const recipients = await eventNotificationRecipientsMysql(existingEvent);
      if (!recipients.to) return res.status(400).json({ success: false, message: `No valid email recipient is configured for this ${existingEvent.type || 'event'}. The event was not changed.` });
      const updated = await mysqlEvents.updateEventStatus({ eventKey, status: nextStatus, reason,
        date: requestedDate, time: requestedTime, actor: user, requestId: req.requestId });
      let emailSent = false;
      let emailQueued = false;
      let emailError = '';
      let emailReview = false;
      try {
        const mailContent = buildEventStatusEmail(updated.event, nextStatus, { reason, previousDate: updated.previousDate, previousTime: updated.previousTime });
        const mailResult = await sendEventMail({
          from: `"IPCS Global Placement Cell" <${process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com'}>`,
          to: recipients.to,
          cc: recipients.cc,
          bcc: recipients.bcc,
          subject: mailContent.subject,
          html: mailContent.html,
        }, {
          name: existingEvent.branch || existingEvent.title,
          email: [recipients.to, recipients.cc, recipients.bcc].filter(Boolean).join(','),
          type: `${nextStatus} Event Notification`, category: 'placement',
          portalUser: user,
          queueContext: { eventId: existingEvent.eventId || existingEvent.eventKey, statusPrefix: `${nextStatus.toUpperCase()} NOTICE` },
        });
        emailQueued = Boolean(mailResult?.queued);
        emailSent = !emailQueued;
      } catch (mailError) {
        emailError = String(mailError?.message || 'The email service did not accept the notification.');
        emailReview = isMailDeliveryUncertain(mailError);
        console.error(`[EVENT] ${nextStatus} notification failed for ${existingEvent.eventId}:`, mailError);
      }
      const mailStatus = `${nextStatus.toUpperCase()} NOTICE ${emailQueued ? 'QUEUED' : emailSent ? 'SENT' : emailReview ? 'REVIEW' : 'FAILED'}`;
      await mysqlEvents.setMailStatus({ eventKey, status: mailStatus, error: emailError });
      return res.json({
        success: true, emailSent, emailQueued, event: { ...updated.event, mailStatus, mailError: emailError },
        scheduleSynced: false, scheduleSyncError: '',
        message: emailSent
          ? `Event ${nextStatus.toLowerCase()}; the email provider accepted the notification, but inbox delivery is not confirmed.`
          : emailQueued
            ? `Event ${nextStatus.toLowerCase()}; notification email queued for retry.`
            : emailReview
              ? `Event ${nextStatus.toLowerCase()}, but email delivery is uncertain. Check the sender's Sent folder and recipient before retrying.`
              : `Event ${nextStatus.toLowerCase()}, but the notification email could not be sent: ${emailError}`,
      });
      }
    }
    await loadDocInfo();
    const eventSheet = doc.sheetsByTitle.Event;
    if (!eventSheet) return res.status(503).json({ success: false, message: 'The Event sheet is unavailable.' });
    await ensureEventHeaders(eventSheet, ['Status', 'Status_Updated_At', 'Status_Updated_By', 'Status_Reason', 'Mail_Status', 'Mail_Error']);
    const rows = await eventSheet.getRows();
    const eventRow = rows.find(row => {
      const id = String(getValByHeader(row, ['eventid']) || '').trim();
      if (id && id.toLowerCase() === eventKey.toLowerCase()) return true;
      const rowKey = eventKey.match(/^row-(\d+)$/i);
      return Boolean(rowKey && Number(row.rowNumber) === Number(rowKey[1]));
    });
    if (!eventRow) return res.status(404).json({ success: false, message: 'This event could not be found in the Event sheet. Refresh the calendar and try again.' });

    const user = req.portalUser || {};
    const eventOwner = getValByHeader(eventRow, ['createdby']) || getValByHeader(eventRow, ['tpo', 'tponame', 'placementofficer']);
    if (isPlacementTrackerTpo(user) && !placementOwnerMatchesUser(eventOwner, user)) {
      return res.status(403).json({ success: false, message: 'You can cancel or reschedule only events created by your account.' });
    }

    const event = serializeEvent(eventRow);
    const currentStatus = String(event.status || 'Scheduled').trim().toLowerCase();
    if (currentStatus === 'cancelled') {
      return res.status(409).json({ success: false, message: 'This event is already cancelled and cannot be changed.' });
    }
    const recipients = await resolveEventNotificationRecipients(event);
    if (!recipients.to) {
      return res.status(400).json({ success: false, message: `No valid email recipient is configured for this ${event.type || 'event'} and branch. The event was not changed.` });
    }

    const headers = eventSheet.headerValues || [];
    const updatedAt = formatIndiaTimestamp();
    const actor = String(req.portalUser?.name || req.portalUser?.email || 'Placement Team').trim();
    const updateData = {};
    const assignByAliases = (aliases, value) => {
      const header = findEventHeader(headers, aliases);
      if (header) updateData[header] = value;
    };
    assignByAliases(['status'], nextStatus);
    assignByAliases(['statusupdatedat'], updatedAt);
    assignByAliases(['statusupdatedby'], actor);
    assignByAliases(['statusreason'], reason);
    assignByAliases(['mailstatus'], `${nextStatus.toUpperCase()} NOTICE PENDING`);
    assignByAliases(['mailerror'], '');

    const previousDate = event.date;
    const previousTime = event.time;
    if (nextStatus === 'Rescheduled') {
      assignByAliases(['dateoftheevent', 'date'], nextEventDate);
      assignByAliases(['timeoftheevent', 'time'], nextEventTime);
    }
    eventRow.assign(updateData);
    await eventRow.save();

    let scheduleSyncError = '';
    if (String(event.type || '').toLowerCase().includes('talentino')) {
      try {
        await syncTalentinoEventToSchedule(serializeEvent(eventRow));
      } catch (syncError) {
        scheduleSyncError = String(syncError?.message || 'The Talentino schedule sheet could not be updated.');
        console.error(`[TALENTINO] Event ${event.eventId || event.eventKey} status was saved, but schedule sync failed:`, syncError);
      }
    }

    let emailSent = false;
    let emailQueued = false;
    let emailError = '';
    let emailReview = false;
    try {
      const mailContent = buildEventStatusEmail(serializeEvent(eventRow), nextStatus, { reason, previousDate, previousTime });
      const mailResult = await sendMailAndLog({
        from: `"IPCS Global Placement Cell" <${process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com'}>`,
        to: recipients.to,
        cc: recipients.cc,
        bcc: recipients.bcc,
        subject: mailContent.subject,
        html: mailContent.html
      }, {
        name: event.branch || event.title,
        email: [recipients.to, recipients.cc, recipients.bcc].filter(Boolean).join(','),
        type: `${nextStatus} Event Notification`,
        category: String(event.type || '').toLowerCase().includes('talentino') ? 'portal' : 'placement',
        portalUser: user,
        queueContext: { eventId: event.eventId || event.eventKey, statusPrefix: `${nextStatus.toUpperCase()} NOTICE` }
      });
      emailQueued = Boolean(mailResult?.queued);
      emailSent = !emailQueued;
    } catch (mailError) {
      emailError = String(mailError?.message || 'The email service did not accept the notification.');
      emailReview = isMailDeliveryUncertain(mailError);
      console.error(`[EVENT] ${nextStatus} notification failed for ${event.eventId || event.eventKey}:`, mailError);
    }

    const mailStatusHeader = findEventHeader(headers, ['mailstatus']);
    const mailErrorHeader = findEventHeader(headers, ['mailerror']);
    const mailUpdates = {};
    if (mailStatusHeader) mailUpdates[mailStatusHeader] = `${nextStatus.toUpperCase()} NOTICE ${emailQueued ? 'QUEUED' : emailSent ? 'SENT' : emailReview ? 'REVIEW' : 'FAILED'}`;
    if (mailErrorHeader) mailUpdates[mailErrorHeader] = emailError;
    if (Object.keys(mailUpdates).length) {
      eventRow.assign(mailUpdates);
      await eventRow.save();
    }

    const eventCache = getCache();
    if (eventCache) eventCache.events = rows;
    refreshCache();
    const updatedEvent = serializeEvent(eventRow);
    return res.json({
      success: true,
      emailSent,
      emailQueued,
      event: updatedEvent,
      scheduleSynced: String(event.type || '').toLowerCase().includes('talentino') && !scheduleSyncError,
      scheduleSyncError,
      message: `${emailSent
        ? `Event ${nextStatus.toLowerCase()}; the email provider accepted the notification, but inbox delivery is not confirmed.`
        : emailQueued
          ? `Event ${nextStatus.toLowerCase()}; notification email queued for retry.`
          : emailReview
            ? `Event ${nextStatus.toLowerCase()}, but email delivery is uncertain. Check the sender's Sent folder and recipient before retrying.`
            : `Event ${nextStatus.toLowerCase()}, but the notification email could not be sent: ${emailError}`}${scheduleSyncError ? ` Talentino schedule sync needs attention: ${scheduleSyncError}` : ''}`
    });
  } catch (error) {
    console.error(`Event ${nextStatus.toLowerCase()} error:`, error);
    return res.status(500).json({ success: false, message: error?.message || `Could not ${nextStatus.toLowerCase()} the event.` });
  }
};

exports.cancelEvent = (req, res) => updateEventStatus(req, res, 'Cancelled');
exports.rescheduleEvent = (req, res) => updateEventStatus(req, res, 'Rescheduled');

// =========================================================
// 🚨 RULE 3: CRON HELPER (RESUME DELIVERY & DRIVE SUMMARY)
// =========================================================
let dailyCronPromise = null;
const runDailyCronTasks = async ({ resumeOnly = false, companyReportOnly = false, resumeFrom = '', resumeThrough = '', forceResend = false } = {}) => {
  console.log("🚨 [CRON] Starting Daily Automated Tasks...");
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = new Date();
  const todayStr = formatter.format(today);
  const yStr = formatter.format(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const defaultCatchUpFrom = formatter.format(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const resumeCatchUpFrom = /^\d{4}-\d{2}-\d{2}$/.test(String(resumeFrom)) ? String(resumeFrom) : defaultCatchUpFrom;
  const resumeCatchUpThrough = /^\d{4}-\d{2}-\d{2}$/.test(String(resumeThrough)) ? String(resumeThrough) : todayStr;
  const validDateKey = value => {
    const parsed = safeParseDate(value);
    return Boolean(parsed && formatter.format(parsed) === value);
  };
  if (!validDateKey(resumeCatchUpFrom) || !validDateKey(resumeCatchUpThrough) || resumeCatchUpFrom > resumeCatchUpThrough || resumeCatchUpThrough > todayStr) {
    throw new Error(`Resume backfill dates must be valid YYYY-MM-DD dates from ${defaultCatchUpFrom} through today (${todayStr}).`);
  }
  const resumeSummary = { dueJobs: 0, sent: 0, queued: 0, alreadyHandled: 0, skipped: [], failed: [], openings: [] };
  const blockedResumeMailRun = cacheSnapshot => {
    const unavailableSheets = getUnavailableResumeMailSheets(cacheSnapshot);
    if (!unavailableSheets.length) unavailableSheets.push('placement cache');
    const retryScheduled = scheduleResumeMailCacheRetry(yStr);
    resumeSummary.blocked = true;
    resumeSummary.unavailableSheets = unavailableSheets;
    resumeSummary.retryScheduled = retryScheduled;
    resumeSummary.message = `Company resume emails were paused because ${unavailableSheets.join(', ')} could not be confirmed. No resume mail was sent without current delivery history. ${retryScheduled ? 'A cache-recovery retry is scheduled.' : 'The automatic retry limit has been reached; the next scheduled run will try again.'}`;
    console.error(`[RESUME DELIVERY] ${resumeSummary.message}`);
    return { resumes: resumeSummary };
  };

  let cache = getCache();
  if (!cache?.cacheUpdatedAt || !Array.isArray(cache?.vacancies)) {
      await refreshCache();
      cache = getCache();
      if (!cache?.cacheUpdatedAt || !Array.isArray(cache?.vacancies)) return blockedResumeMailRun(cache);
  }
  const cacheAgeMs = Date.now() - Date.parse(cache.cacheUpdatedAt);
  if (!Number.isFinite(cacheAgeMs) || cacheAgeMs > RESUME_CACHE_MAX_AGE_MS) {
    await refreshCache();
    cache = getCache();
  }
  if (!cache?.cacheUpdatedAt || !Array.isArray(cache?.vacancies)) return blockedResumeMailRun(cache);
  const unavailableResumeMailSheets = getUnavailableResumeMailSheets(cache);
  const resumeMailCacheReady = unavailableResumeMailSheets.length === 0;
  if (resumeMailCacheReady) {
    clearResumeMailCacheRetry(yStr);
  } else {
    blockedResumeMailRun(cache);
    if (resumeOnly || companyReportOnly) return { resumes: resumeSummary };
  }

  // ==================================================================
  // 📌 TASK 1: SEND RESUMES FOR RECENT, EXPIRED OPENINGS THAT ARE NOT ALREADY HANDLED
  // ==================================================================
  if (resumeMailCacheReady) {
  console.log(`🚨 [CRON-TASK 1] Catching up unhandled openings with deadlines from ${resumeCatchUpFrom} through ${resumeCatchUpThrough} (today ${todayStr}).`);

  const pendingExpiredJobs = cache.vacancies.filter(v => {
    const lastDateKey = getValByHeader(v, ['lastdate', 'last date', 'column17', 'interviewdate', 'interview date']);
    if (!lastDateKey) return false;

    try {
      const parsedDate = safeParseDate(lastDateKey);
      if (parsedDate && !isNaN(parsedDate.getTime())) {
        const deadline = formatter.format(parsedDate);
        return deadline >= resumeCatchUpFrom && deadline <= resumeCatchUpThrough;
      }
      return false;
    } catch(e) { return false; }
  }).sort((left, right) => {
    const leftDate = safeParseDate(getValByHeader(left, ['lastdate', 'last date', 'column17', 'interviewdate', 'interview date']));
    const rightDate = safeParseDate(getValByHeader(right, ['lastdate', 'last date', 'column17', 'interviewdate', 'interview date']));
    return (leftDate?.getTime() || 0) - (rightDate?.getTime() || 0);
  });

  resumeSummary.dueJobs = pendingExpiredJobs.length;
  resumeSummary.catchUpFrom = resumeCatchUpFrom;
  resumeSummary.catchUpThrough = resumeCatchUpThrough;
  console.log(`🚨 [CRON-TASK 1] Found ${pendingExpiredJobs.length} opening(s) with recent expired deadlines.`);

  const resumeStudentByRoll = new Map();
  const resumeStudentsByName = new Map();
  (cache.students || []).forEach(student => {
    const roll = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
    const name = normalizePlacementText(getValByHeader(student, ['studentname', 'name']));
    if (roll && !resumeStudentByRoll.has(roll)) resumeStudentByRoll.set(roll, student);
    if (name) resumeStudentsByName.set(name, [...(resumeStudentsByName.get(name) || []), student]);
  });
  const escapeMailHtml = value => String(value || '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const companyOpeningReportRows = [];

  // Company resume reports must count the same canonical application records
  // shown in the Job Tracker. During the MySQL rollout, the Google Sheet cache
  // may no longer contain newly submitted applications.
  let resumeReportApplications = cache.applications || [];
  if (useMysqlPlacementTracker()) {
    try {
      const databaseApplications = await mysqlPlacementTracker.listApplications({ user: null, isAdmin: true, isTpo: false });
      resumeReportApplications = databaseApplications.map(application => ({
        'Job ID': application.jobId || '',
        'Student Name': application.name || '',
        Contact: application.phone || '',
        'Mail ID': application.email || '',
        'Roll Number': application.roll || '',
        Qualification: application.qual || '',
        Resume: application.resume || '',
        Branch: application.branch || '',
        'Application Record ID': application.recordId || '',
      }));
    } catch (error) {
      resumeSummary.blocked = true;
      resumeSummary.message = `Company resume emails were paused because current MySQL applications could not be loaded. No email was sent with an incomplete applicant list. ${String(error.message || error).slice(0, 180)}`;
      console.error(`[RESUME DELIVERY] ${resumeSummary.message}`);
      return { resumes: resumeSummary };
    }
  }

  for (let job of pendingExpiredJobs) {
    const jobId = getValByHeader(job, ['jobid', 'id']) || '';
    const companyEmail = normalizeResumeMailRecipients(getValByHeader(job, ['companymailid', 'companyemail']));
    const companyName = getValByHeader(job, ['companyname', 'company']) || '';
    const position = getValByHeader(job, ['position', 'role']) || '';
    const lastDate = getValByHeader(job, ['lastdate', 'applicationdeadline']) || '';
    const tpoName = getValByHeader(job, ['placementofficer', 'tpo', 'tponame']) || 'Not assigned';
    const cleanTargetJobId = jobId.toString().toLowerCase().replace(/[^a-z0-9]/g, '');
    const applicants = resumeReportApplications.filter(app => {
      const appJobId = (getValByHeader(app, ['jobid', 'job code']) || '').toString().toLowerCase().replace(/[^a-z0-9]/g, '');
      return appJobId === cleanTargetJobId && cleanTargetJobId !== '';
    });
    const reportRow = {
      company: companyName,
      position,
      lastDate,
      applicantCount: applicants.length,
      tpoName,
      deliveryStatus: 'Not sent'
    };
    resumeSummary.openings.push(reportRow);
    const parsedDeadline = safeParseDate(lastDate);
    if (parsedDeadline && formatter.format(parsedDeadline) === yStr) companyOpeningReportRows.push(reportRow);

    if (!jobId) {
      reportRow.deliveryStatus = 'Skipped — missing Job ID';
      resumeSummary.skipped.push({ company: companyName || 'Unknown company', reason: 'Opening has no Job ID.' });
      continue;
    }
    const previouslyHandled = wasResumeDeliveryHandled(jobId, cache);
    reportRow.previouslyHandled = previouslyHandled;
    if (previouslyHandled && !forceResend) {
      reportRow.deliveryStatus = 'Already handled';
      resumeSummary.alreadyHandled += 1;
      continue;
    }
    if (!companyEmail) {
      reportRow.deliveryStatus = 'Skipped — missing or invalid company email';
      resumeSummary.skipped.push({ jobId, company: companyName || 'Unknown company', reason: 'Company email is missing or invalid.' });
      continue;
    }

    if (applicants.length === 0) {
      reportRow.deliveryStatus = 'Skipped — no applicants';
      resumeSummary.skipped.push({ jobId, company: companyName || 'Unknown company', reason: 'No applications match this Job ID.' });
      continue;
    }

    if (companyReportOnly) {
      reportRow.deliveryStatus = wasResumeDeliveryHandled(jobId, cache) ? 'Already handled' : 'Not sent — report-only run';
      continue;
    }

    resumeDeliveryMemory.set(getResumeDeliveryReference(jobId), { status: 'sending', at: Date.now() });

    const tpoEmail = await getResumeTpoEmailByName(tpoName);
    if (tpoName && !tpoEmail) {
      console.warn(`[RESUME DELIVERY] No TPO CC address could be resolved for ${tpoName} (${jobId}).`);
    }

    let tableRows = ''; let attachments = [];
    applicants.forEach((appRow, index) => {
      const appRoll = normalizePlacementText(getValByHeader(appRow, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      const appName = normalizePlacementText(getValByHeader(appRow, ['studentname', 'name']));
      const sameNameStudents = resumeStudentsByName.get(appName) || [];
      const student = (appRoll && resumeStudentByRoll.get(appRoll)) || (sameNameStudents.length === 1 ? sameNameStudents[0] : null);
      const info = {
        name: getValByHeader(appRow, ['studentname', 'name']) || (student && getValByHeader(student, ['studentname', 'name'])) || 'Student',
        phone: getValByHeader(appRow, ['contact', 'phone', 'mobilenumber']) || (student && getValByHeader(student, ['phone', 'contact', 'mobilenumber'])) || '',
        email: getValByHeader(appRow, ['mailid', 'studentemail', 'email', 'mail']) || (student && getValByHeader(student, ['mailid', 'email', 'mail'])) || '',
        qual: getValByHeader(appRow, ['qualification', 'qual']) || (student && getValByHeader(student, ['qualification', 'qual'])) || '',
        resume: getValByHeader(appRow, ['resume', 'cv']) || (student && getValByHeader(student, ['resume', 'cv'])) || ''
      };
      
      let resumeBtn = 'N/A';
      if (info.resume) {
        const driveMatch = info.resume.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
        if (driveMatch) {
            const driveId = driveMatch[1];
            resumeBtn = `<a href="https://drive.google.com/file/d/${driveId}/view" style="background: #0f172a; color: white; padding: 6px 12px; text-decoration: none; border-radius: 4px; font-size: 12px; display: inline-block; white-space: nowrap;">View CV</a>`;
            attachments.push({ filename: `${info.name.replace(/\s+/g, '_')}_Resume.pdf`, href: `https://drive.google.com/uc?export=download&id=${driveId}` });
        } else { resumeBtn = `<a href="${info.resume}">Link</a>`; }
      }
      tableRows += `<tr><td style="padding:10px;border:1px solid #cbd5e1;text-align:center;">${index+1}</td><td style="padding:10px;border:1px solid #cbd5e1;"><b>${escapeMailHtml(info.name)}</b></td><td style="padding:10px;border:1px solid #cbd5e1;">${escapeMailHtml(info.phone)}</td><td style="padding:10px;border:1px solid #cbd5e1;">${escapeMailHtml(info.email)}</td><td style="padding:10px;border:1px solid #cbd5e1;">${escapeMailHtml(info.qual)}</td><td style="padding:10px;border:1px solid #cbd5e1;text-align:center;">${resumeBtn}</td></tr>`;
    });

    const html = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #0f1523; padding: 20px; text-align: center; border-bottom: 4px solid #10b981;">
          <h2 style="color: #ffffff; margin: 0; letter-spacing: 1px;">APPLICANT RESUMES</h2>
        </div>
        <div style="padding: 30px; background-color: #ffffff;">
          <p style="font-size: 16px; margin-top: 0;">Dear <b>${escapeMailHtml(companyName)}</b> Hiring Team,</p>
          <p style="font-size: 15px; line-height: 1.6; color: #475569;">Greetings from IPCS Global Placement Cell.</p>
          <p style="font-size: 15px; line-height: 1.6; color: #475569;">Please find the consolidated list of <b>${applicants.length} applicant${applicants.length === 1 ? '' : 's'}</b> and their resumes for the <b>${escapeMailHtml(position)}</b> opening (Ref: ${escapeMailHtml(jobId)}).</p>
          
          <table style="width: 100%; border-collapse: collapse; margin-top: 25px;">
            <thead>
              <tr style="background-color: #f1f5f9; text-align: left; font-size: 13px;">
                <th style="padding: 10px; border: 1px solid #cbd5e1; text-align:center;">#</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Applicant Name</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Phone</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Email</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Qualification</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Resume Link</th>
              </tr>
            </thead>
            <tbody style="font-size: 13px;">
              ${tableRows}
            </tbody>
          </table>
        </div>
      </div>
    `;

    try {
      const delivery = await sendMailAndLog({
        from: `"IPCS Corporate Relations" <${process.env.EMAIL_USER}>`,
        to: companyEmail,
        cc: tpoEmail || '',
        subject: `Applicant Resumes: ${position} Opening [Ref: ${jobId}]`,
        html,
        attachments
      }, { name: companyName, email: companyEmail, type: 'Resume Delivery', category: 'company' });
      if (delivery?.queued) {
        reportRow.deliveryStatus = previouslyHandled ? 'Resent — queued (previously handled)' : 'Queued';
        resumeSummary.queued += 1;
        resumeDeliveryMemory.set(getResumeDeliveryReference(jobId), { status: 'queued', at: Date.now() });
        console.log(`📥 Resume email for ${jobId} was queued for retry.`);
      } else {
        reportRow.deliveryStatus = previouslyHandled ? 'Resent — sent (previously handled)' : 'Sent';
        resumeSummary.sent += 1;
        resumeDeliveryMemory.set(getResumeDeliveryReference(jobId), { status: 'sent', at: Date.now() });
        console.log(`✅ Resume email sent to ${companyName} (${jobId}).`);
      }
    } catch (error) {
      const reason = String(error.message || error);
      if (isMailDeliveryUncertain(error)) {
        reportRow.deliveryStatus = 'Review';
        resumeDeliveryMemory.set(getResumeDeliveryReference(jobId), { status: 'review', at: Date.now() });
      } else {
        reportRow.deliveryStatus = 'Failed';
        resumeDeliveryMemory.delete(getResumeDeliveryReference(jobId));
      }
      resumeSummary.failed.push({ jobId, company: companyName || 'Unknown company', reason });
      console.error(`❌ Resume email failed for ${jobId} (${companyName}):`, error.message);
    }
    await new Promise(resolve => setTimeout(resolve, 1500));
  }

  if (!resumeOnly) {
    resumeSummary.dailyReport = await sendCompanyOpeningDailyReport({
      reportDate: yStr,
      openingRows: companyOpeningReportRows,
      cache
    });
  }

  if (resumeOnly || companyReportOnly) {
    console.log('[RESUME DELIVERY] Run summary:', JSON.stringify(resumeSummary));
    return { resumes: resumeSummary };
  }
  }


  // ==================================================================
  // 📌 TASK 2: TODAY'S PLACEMENT DRIVE REGISTRATIONS TO TPO
  // ==================================================================
  console.log(`🚨 [CRON-TASK 2] Target Date for Placement Drives: ${todayStr}`);

  // 1. Find Drives happening Today
  const drivesToday = (cache.events || []).filter(e => {
    const evType = getValByHeader(e, ['event', 'type', 'event_type']).toLowerCase();
    if (!evType.includes('drive')) return false;
    
    const evDateStr = getValByHeader(e, ['dateoftheevent', 'date']);
    if (!evDateStr) return false;
    
    try {
      const parsedDate = safeParseDate(evDateStr);
      if (!isNaN(parsedDate.getTime())) { return formatter.format(parsedDate) === todayStr; }
      return false;
    } catch(err) { return false; }
  });

  console.log(`🚨 [CRON-TASK 2] Found ${drivesToday.length} Placement Drives scheduled for today.`);

  for (let drive of drivesToday) {
    const dId = (getValByHeader(drive, ['driveid', 'drive id', 'drive_id']) || getValByHeader(drive, ['event_id', 'eventid', 'id'])).toUpperCase().trim();
    const tpoName = getValByHeader(drive, ['tpo', 'placementofficer']) || 'Placement Team';
    const title = getValByHeader(drive, ['title']) || 'Placement Drive';

    // 2. Get ALL students registered for this specific drive
    const allDriveStudents = (cache.drives || []).filter(row => {
      const rowDId = (getValByHeader(row, ['driveid', 'drive id']) || '').toUpperCase().trim();
      return rowDId === dId && dId !== '';
    });

    if (allDriveStudents.length === 0) {
      console.log(`⚠️ Skipped Drive ${dId} - Zero students registered.`);
      continue;
    }

    // 3. Split into Interested and Not Interested
    const interestedStudents = allDriveStudents.filter(row => {
        const regStatus = (getValByHeader(row, ['status']) || '').toLowerCase();
        const tpoStatus = (getValByHeader(row, ['studentstatus']) || '').toLowerCase();
        return !regStatus.includes('not interested') && !tpoStatus.includes('not interested');
    });

    const notInterestedStudents = allDriveStudents.filter(row => {
        const regStatus = (getValByHeader(row, ['status']) || '').toLowerCase();
        const tpoStatus = (getValByHeader(row, ['studentstatus']) || '').toLowerCase();
        return regStatus.includes('not interested') || tpoStatus.includes('not interested');
    });

    // 4. Build Mailing List
    const tpoEmail = getTpoEmailByName(tpoName);
    const giftyEmail = 'giftyipcsglobal@gmail.com'; 
    const allTpos = getAllTpoEmails();

    const ccSet = new Set([giftyEmail, ...allTpos]);
    if (tpoEmail) ccSet.delete(tpoEmail);
    const ccList = Array.from(ccSet).filter(Boolean).join(',');

    const toEmail = tpoEmail || giftyEmail; 

    // 5. Build HTML Row Helper Function
    const buildRows = (studentsArray) => {
      let rows = '';
      studentsArray.forEach((appRow, index) => {
        const name = getValByHeader(appRow, ['name', 'studentname']) || 'Unknown';
        const branch = getValByHeader(appRow, ['branch']) || 'N/A';
        const course = getValByHeader(appRow, ['course']) || 'N/A';
        const phone = getValByHeader(appRow, ['contact', 'phone']) || 'N/A';
        const resume = getValByHeader(appRow, ['resume']) || '';

        let resumeBtn = 'N/A';
        if (resume && resume !== 'N/A') {
          const driveMatch = resume.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
          if (driveMatch) {
              const driveId = driveMatch[1];
              resumeBtn = `<a href="https://drive.google.com/file/d/${driveId}/view" style="background: #0f172a; color: white; padding: 6px 12px; text-decoration: none; border-radius: 4px; font-size: 12px; display: inline-block; white-space: nowrap;">View CV</a>`;
          } else { resumeBtn = `<a href="${resume}">Link</a>`; }
        }

        rows += `<tr><td style="padding:10px;border:1px solid #cbd5e1;text-align:center;">${index+1}</td><td style="padding:10px;border:1px solid #cbd5e1;"><b>${name}</b></td><td style="padding:10px;border:1px solid #cbd5e1;">${branch}</td><td style="padding:10px;border:1px solid #cbd5e1;">${course}</td><td style="padding:10px;border:1px solid #cbd5e1;">${phone}</td><td style="padding:10px;border:1px solid #cbd5e1;text-align:center;">${resumeBtn}</td></tr>`;
      });
      return rows;
    };

    const tableRowsInterested = buildRows(interestedStudents);
    const tableRowsNotInterested = buildRows(notInterestedStudents);

    // 6. Build the Final HTML Template with Two Tables
    const html = `
      <div style="font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #0f1523; padding: 20px; text-align: center; border-bottom: 4px solid #8b5cf6;">
          <h2 style="color: #ffffff; margin: 0; letter-spacing: 1px;">PLACEMENT DRIVE REGISTRATIONS</h2>
        </div>
        <div style="padding: 30px; background-color: #ffffff;">
          <p style="font-size: 16px; margin-top: 0;">Dear <b>${tpoName}</b>,</p>
          <p style="font-size: 15px; line-height: 1.6; color: #475569;">Greetings from IPCS Global Placement Cell.</p>
          <p style="font-size: 15px; line-height: 1.6; color: #475569;">This is the consolidated list of <b>${allDriveStudents.length} students</b> registered for the Placement Drive scheduled for today: <b>${title}</b> (Ref: ${dId}).</p>
          
          <!-- ✅ INTERESTED STUDENTS TABLE -->
          <h3 style="color: #0f1523; margin-top: 30px; margin-bottom: 10px; font-size: 16px; text-transform: uppercase;">✅ Interested Candidates (${interestedStudents.length})</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #f0fdf4; color: #166534; text-align: left; font-size: 13px;">
                <th style="padding: 10px; border: 1px solid #cbd5e1; text-align:center;">#</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Applicant Name</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Branch</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Course</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Phone</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Resume Link</th>
              </tr>
            </thead>
            <tbody style="font-size: 13px;">
              ${tableRowsInterested || '<tr><td colspan="6" style="padding:10px;text-align:center;border:1px solid #cbd5e1; color: #64748b;">No interested candidates</td></tr>'}
            </tbody>
          </table>

          <!-- ❌ NOT INTERESTED STUDENTS TABLE (Only shows if there are any) -->
          ${notInterestedStudents.length > 0 ? `
          <h3 style="color: #ef4444; margin-top: 40px; margin-bottom: 10px; font-size: 16px; text-transform: uppercase;">❌ Not Interested / Opt-Outs (${notInterestedStudents.length})</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <thead>
              <tr style="background-color: #fef2f2; color: #991b1b; text-align: left; font-size: 13px;">
                <th style="padding: 10px; border: 1px solid #cbd5e1; text-align:center;">#</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Applicant Name</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Branch</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Course</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Phone</th>
                <th style="padding: 10px; border: 1px solid #cbd5e1;">Resume Link</th>
              </tr>
            </thead>
            <tbody style="font-size: 13px;">
              ${tableRowsNotInterested}
            </tbody>
          </table>
          ` : ''}
          
          <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">
            <p style="margin: 0 0 5px 0;">Please ensure that all registered students are assisted appropriately during the drive today.</p>
            <p style="margin: 15px 0 2px 0;">Regards,</p>
            <p style="margin: 0 0 2px 0; font-weight: bold; color: #0f1523; font-size: 14px;">IPCS Placement Portal</p>
          </div>
        </div>
      </div>
    `;

    await sendMailAndLog({
      from: `"IPCS Placement Desk" <${process.env.EMAIL_USER}>`, 
      to: toEmail,
      cc: ccList,
      subject: `Today's Drive Registrations: ${title} [Ref: ${dId}]`,
      html: html
    }, { name: tpoName, email: toEmail, type: 'Drive Registrations Summary', category: 'recruitment' });
    
    console.log(`✅ Sent Drive Summary to ${tpoName}. Pausing 5 seconds...`);
    await new Promise(resolve => setTimeout(resolve, 5000));
  }

  console.log('[RESUME DELIVERY] Run summary:', JSON.stringify(resumeSummary));
  console.log("🎉 All Cron automated tasks completed successfully!");
  return { resumes: resumeSummary };
};

exports.runDailyCron = options => {
  if (dailyCronPromise) return dailyCronPromise;
  dailyCronPromise = runDailyCronTasks(options).finally(() => { dailyCronPromise = null; });
  return dailyCronPromise;
};

exports.triggerDailyCron = async (req, res) => {
  try {
    const role = String(req.portalUser?.role || '').toUpperCase();
    const isAdmin = isPortalAdmin(req.portalUser);
    if (!req.portalUser || !isAdmin) {
      return res.status(req.portalUser ? 403 : 401).json({ success: false, message: 'Only a portal administrator can trigger resume delivery.' });
    }
    const result = await exports.runDailyCron({
      resumeOnly: true,
      resumeFrom: String(req.body?.fromDate || '').trim(),
      resumeThrough: String(req.body?.throughDate || '').trim(),
      forceResend: req.body?.forceResend === true,
    });
    const report = result?.resumes || { dueJobs: 0, sent: 0, queued: 0, alreadyHandled: 0, skipped: [], failed: [] };
    if (report.blocked) return res.status(503).json({ success: false, message: report.message, report });
    res.json({
      success: true,
      message: report.sent || report.queued
        ? `Resume delivery checked: ${report.sent} sent, ${report.queued} queued, ${report.alreadyHandled} already handled.`
        : report.blocked
          ? report.message
          : `Resume delivery checked: no new email sent. ${report.dueJobs} opening(s) with yesterday's deadline were examined.`,
      report
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const isCorporateMailboxOwner = user => String(user?.email || '').trim().toLowerCase() === 'gifty@ipcsglobal.com';

exports.getCorporateMailboxMessages = async (req, res) => {
  if (!isCorporateMailboxOwner(req.portalUser)) {
    return res.status(403).json({ success: false, message: 'Only Gifty can monitor the corporate mailbox.' });
  }
  try {
    const result = await corporateMailboxService.listMessages({
      folder: req.query.folder,
      query: req.query.q,
      pageToken: req.query.pageToken,
    });
    return res.json({ success: true, ...result });
  } catch (error) {
    const status = Number(error.statusCode) || 502;
    if (status >= 500) console.error('[CORPORATE MAILBOX] Could not list messages:', error.message);
    return res.status(status).json({ success: false, message: error.message || 'Corporate mailbox could not be loaded.' });
  }
};

exports.getCorporateMailboxMessage = async (req, res) => {
  if (!isCorporateMailboxOwner(req.portalUser)) {
    return res.status(403).json({ success: false, message: 'Only Gifty can monitor the corporate mailbox.' });
  }
  try {
    const message = await corporateMailboxService.getMessage(req.params.messageId);
    return res.json({ success: true, message });
  } catch (error) {
    const status = Number(error.statusCode) || 502;
    if (status >= 500) console.error('[CORPORATE MAILBOX] Could not read a message:', error.message);
    return res.status(status).json({ success: false, message: error.message || 'The message could not be opened.' });
  }
};

exports.getCorporateMailboxAttachment = async (req, res) => {
  if (!isCorporateMailboxOwner(req.portalUser)) {
    return res.status(403).json({ success: false, message: 'Corporate mailbox access is restricted to Gifty.' });
  }
  try {
    const content = await corporateMailboxService.getAttachment(req.params.messageId, req.params.attachmentId);
    res.set('Content-Type', 'application/octet-stream');
    res.set('Content-Disposition', 'attachment');
    res.set('Cache-Control', 'private, no-store');
    return res.send(content);
  } catch (error) {
    return res.status(error.statusCode || 502).json({ success: false, message: error.message || 'The attachment could not be loaded.' });
  }
};

exports.triggerCompanyOpeningReport = async (req, res) => {
  try {
    const role = String(req.portalUser?.role || '').toUpperCase();
    const isAdmin = isPortalAdmin(req.portalUser);
    if (!req.portalUser || !isAdmin) return res.status(req.portalUser ? 403 : 401).json({ success: false, message: 'Only a portal administrator can send the company opening report.' });
    const result = await exports.runDailyCron({ companyReportOnly: true });
    const report = result?.resumes || {};
    const status = report.dailyReport?.status || (report.blocked ? 'blocked' : 'not sent');
    return res.json({
      success: !report.blocked,
      status,
      message: report.blocked ? report.message : `Company report status: ${status}. Resume delivery was not triggered.`
    });
  } catch (error) {
    console.error('Administrator company report trigger failed:', error);
    return res.status(500).json({ success: false, message: error.message || 'Could not send the company report.' });
  }
};

// =========================================================
// 🚨 SAFER STRICT MATCHING FOR CLIENTS SHEET
// =========================================================
const canManageEveryClient = (user) => {
  const role = String(user?.role || '').toUpperCase();
  return isPortalAdmin(user) || role === 'BM' || role.includes('BRANCH MANAGER') || role.includes('MANAGER');
};
const canManageEveryDrive = user => {
  const role = String(user?.role || '').toUpperCase();
  return isPortalAdmin(user) || role.includes('ADMIN');
};
const isBranchManagerUser = user => {
  const role = String(user?.role || '').toUpperCase();
  return role === 'BM' || role.includes('BRANCH MANAGER');
};

const canManageClientRow = (user, row) => {
  if (canManageEveryClient(user)) return true;
  const assignedTo = getValByHeader(row, ['placementofficer', 'tponame', 'assignedtpo']);
  return placementOwnerMatchesUser(assignedTo, user);
};

exports.getClients = async (req, res) => {
  try {
    const rows = getCache()?.clients;
    if (!Array.isArray(rows)) return res.status(503).json({ success: false, message: 'Client records are still loading. Please retry shortly.' });
    const clients = rows.reduce((result, row) => {
      const officer = getValByHeader(row, ['placementofficer', 'tponame']);
      if (canManageClientRow(req.portalUser, row)) {
        result.push({
          rowNumber: row.rowNumber,
          companyName: getExactValByHeader(row, ['companyname', 'company']) || 'Unknown',
          website: getExactValByHeader(row, ['companywebsite', 'website']) || '',
          location: getExactValByHeader(row, ['companylocation', 'location']) || '',
          contact: getExactValByHeader(row, ['companycontact', 'contactnumber', 'phone']) || '',
          email: getExactValByHeader(row, ['companymailid', 'companyemail', 'companymail', 'companyemailid']) || '',
          contactPerson: getExactValByHeader(row, ['companycontactperson', 'contactperson']) || '',
          logo: getExactValByHeader(row, ['companylogo', 'logo']) || '',
          mailStatus: getValByHeader(row, ['mailstatus']) || 'Pending',
          documentStatus: getValByHeader(row, ['documentstatus', 'docstatus']) || 'Pending',
          mouLink: getValByHeader(row, ['mou', 'moulink']) || '',
          tpoName: officer || 'Unknown',
          course: getValByHeader(row, ['course', 'courses', 'eligiblecourse', 'program']) || '',
          department: getValByHeader(row, ['department', 'businessunit', 'division']) || ''
        });
      }
      return result;
    }, []);

    res.json({ success: true, clients: clients.reverse() });
  } catch (err) {
    console.error("Error fetching clients:", err.message);
    res.status(500).json({ success: false, message: "Server encountered an error fetching clients." });
  }
};

let publicPartnerRowsCache = { expiresAt: 0, rows: [] };
let publicPartnerRowsLoading = null;

async function getPublicPartnerRows() {
  const cachedRows = getCache()?.clients;
  if (Array.isArray(cachedRows)) return cachedRows;
  if (publicPartnerRowsCache.expiresAt > Date.now()) return publicPartnerRowsCache.rows;
  if (!publicPartnerRowsLoading) {
    publicPartnerRowsLoading = (async () => {
      await loadDocInfo();
      const clientSheet = doc.sheetsByTitle['Clients'] || doc.sheetsByIndex.find(sheet => sheet.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('clients'));
      if (!clientSheet) throw new Error('Clients sheet was not found.');
      const rows = await clientSheet.getRows();
      publicPartnerRowsCache = { expiresAt: Date.now() + 60 * 1000, rows };
      return rows;
    })();
  }
  try {
    return await publicPartnerRowsLoading;
  } finally {
    publicPartnerRowsLoading = null;
  }
}

exports.getPublicPartners = async (req, res) => {
  try {
    const rows = await getPublicPartnerRows();
    const partners = [];

    rows.forEach(row => {
      const companyName = getValByHeader(row, ['companyname', 'company']).trim();
      const rawLogo = getValByHeader(row, ['companylogo', 'logo']).trim();
      if (!companyName) return;
      partners.push({
        companyName,
        logo: /^(?:n\/?a|none|no logo|not available)$/i.test(rawLogo) ? '' : rawLogo,
        location: getValByHeader(row, ['companylocation', 'location']).trim()
      });
    });

    const total = partners.length;
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    if (String(req.query.random || '').toLowerCase() === 'true') {
      for (let index = partners.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [partners[index], partners[swap]] = [partners[swap], partners[index]];
      }
    }
    const all = String(req.query.all || '').toLowerCase() === 'true';
    const limit = all ? total : Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || total || 1));
    const items = partners.slice(offset, offset + limit);
    res.json({
      success: true,
      partners: items,
      total,
      nextOffset: !all && offset + items.length < total ? offset + items.length : null
    });
  } catch (err) {
    console.error('Error fetching public partners:', err.message);
    res.status(500).json({ success: false, message: 'Partner directory is temporarily unavailable.' });
  }
};

exports.getPublicPlacementTeam = async (_req, res) => {
  try {
    if (useMysqlTpoUserManagement()) {
      const team = await mysqlAdminUsers.listPublicPlacementTeam();
      return res.json({ success: true, team });
    }
    const staffCache = await loadStaffAuthCache();
    let rows = staffCache?.contacts;
    let userRows = staffCache?.users || [];
    if (!Array.isArray(rows) || rows.length === 0) {
      await loadDocInfo();
      const contactSheet = doc.sheetsByTitle['Contact'] || doc.sheetsByIndex.find(sheet => sheet.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('contact'));
      if (!contactSheet) return res.status(503).json({ success: false, team: [], message: 'Placement team details are unavailable.' });
      rows = await contactSheet.getRows();
    }

    // Placement leadership accounts can live in User (for example, a Zonal
    // Placement Head) while TPOs and Placement Officers remain in Contact.
    // Include only active placement heads/managers from User in this public
    // roster; never expose the rest of the staff directory.
    const publicPlacementLeaders = userRows.filter(row => {
      const role = getValByHeader(row, ['role', 'position', 'designation']).toLowerCase();
      return /placement/.test(role) && /(head|manager)/.test(role)
        && getValByHeader(row, ['status', 'accountstatus']).trim().toLowerCase() === 'active';
    });
    rows = [...rows, ...publicPlacementLeaders];

    const seen = new Set();
    const team = rows.map(row => {
      const name = getValByHeader(row, ['name', 'tponame', 'placementofficer']).trim();
      const role = getValByHeader(row, ['position', 'role', 'designation']).trim();
      return {
        name,
        role,
        status: getValByHeader(row, ['status', 'tpostatus']).trim().toLowerCase(),
        branches: getValByHeader(row, ['assignedbranches', 'assignedbranch', 'sittingbranch', 'branch']).trim(),
        region: getValByHeader(row, ['region']).trim(),
        photo: getValByHeader(row, ['profilephotourl', 'profilephoto', 'profileimage', 'photo', 'imageurl']).trim(),
        phone: getValByHeader(row, ['contactnumber', 'phonenumber', 'phone', 'contact']).trim(),
        email: getValByHeader(row, ['mailid', 'email', 'workemail']).trim(),
        linkedin: getValByHeader(row, ['linkedin', 'linkedinurl', 'linkedinprofile']).trim(),
        bio: getValByHeader(row, ['description', 'descripation', 'bio', 'profiledescription', 'profilebio']).trim()
      };
    }).filter(member => {
      const key = normalizePlacementText(member.name).replace(/^(mrs|miss|mr|ms|dr)/, '');
      if (member.status !== 'active' || !key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(({ status, ...member }) => member);

    res.json({ success: true, team });
  } catch (err) {
    console.error('Error reading placement team from Contact sheet:', err.message);
    res.status(503).json({ success: false, team: [], message: 'Placement team details are temporarily unavailable.' });
  }
};

const escapeCorporateInquiryHtml = value => String(value || '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

exports.submitCorporateTrainingInquiry = async (req, res) => {
  const input = req.body || {};
  // A hidden honeypot field catches basic automated form submissions.
  if (String(input.website || '').trim()) return res.status(201).json({ success: true });

  const name = String(input.name || '').trim().slice(0, 120);
  const company = String(input.company || '').trim().slice(0, 160);
  const email = String(input.email || '').trim().slice(0, 254);
  const phone = String(input.phone || '').trim().slice(0, 40);
  const location = String(input.location || '').trim().slice(0, 120);
  const trainingArea = String(input.trainingArea || '').trim().slice(0, 120);
  const teamSize = String(input.teamSize || '').trim().slice(0, 40);
  const message = String(input.message || '').trim().slice(0, 2000);

  if (!name || !company || !trainingArea || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: 'Enter your name, organization, a valid work email, and a training area.' });
  }

  const safe = escapeCorporateInquiryHtml;
  const senderEmail = process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com';
  const recipient = process.env.CORPORATE_TRAINING_EMAIL || senderEmail;
  const safeCompanySubject = company.replace(/[\r\n]+/g, ' ').slice(0, 100);
  const messageHtml = safe(message).replace(/\r?\n/g, '<br>') || '<span style="color:#64748b">No additional message was provided.</span>';
  const html = `
    <div style="max-width:680px;margin:24px auto;border:1px solid #dce6ef;border-radius:18px;overflow:hidden;font-family:Arial,sans-serif;color:#18314d;background:#fff">
      <div style="padding:24px 28px;background:#102b4a;color:#fff;border-bottom:4px solid #39c8bd">
        <div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#9fdedb">IPCS GLOBAL · CORPORATE TRAINING</div>
        <h1 style="margin:10px 0 0;font-size:22px">New training inquiry</h1>
      </div>
      <div style="padding:26px 28px">
        <p style="margin:0 0 18px;color:#53677d;line-height:1.65">A visitor has asked the IPCS Global team to discuss a corporate training program.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          ${[['Name', name], ['Organization', company], ['Work email', email], ['Phone / WhatsApp', phone], ['Location', location], ['Training area', trainingArea], ['Approximate team size', teamSize]].filter(([, value]) => value).map(([label, value]) => `<tr><th style="width:190px;padding:11px 12px;border:1px solid #e1e8ef;background:#f5f8fb;text-align:left;color:#52667c">${safe(label)}</th><td style="padding:11px 12px;border:1px solid #e1e8ef;color:#18314d">${safe(value)}</td></tr>`).join('')}
        </table>
        <h2 style="margin:23px 0 8px;font-size:15px;color:#173955">Training goals or notes</h2>
        <div style="padding:14px;border:1px solid #e1e8ef;border-radius:10px;background:#fafcfe;font-size:14px;line-height:1.7">${messageHtml}</div>
        <p style="margin:22px 0 0;color:#718197;font-size:12px">Reply to this email to contact ${safe(name)} directly.</p>
      </div>
    </div>`;

  try {
    if (useMysqlPortalInquiries()) {
      const inquiryId = `CT-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
      const submittedAt = formatIndiaTimestamp();
      const fields = {
        'Inquiry ID': inquiryId, 'Submitted At': submittedAt, Name: name, Company: company, Email: email,
        Phone: phone, Location: location, 'Training Area': trainingArea, 'Team Size': teamSize, Message: message,
        Status: 'New', 'Assigned Branch': '', 'Assigned Branch Email': '', 'Assigned At': '', 'Assigned By': '',
        'Notification Status': 'Not sent', 'Notification Sent At': '', 'Internal Email Status': 'Pending',
      };
      const saved = await mysqlPortalInquiries.createInquiry({ type: 'corporate_training', inquiryId, submittedAt, fields });
      let internalEmailStatus = 'Sent';
      try {
        const mailResult = await sendMysqlInquiryMail({
          from: `"IPCS Global Corporate Training" <${senderEmail}>`, to: recipient, replyTo: email,
          subject: `Corporate Training Inquiry · ${safeCompanySubject}`, html,
        }, {
          category: 'company', name: `${name} · ${company}`, email, type: 'Corporate Training Inquiry', inquiryId: saved.id,
        });
        if (mailResult?.queued) internalEmailStatus = 'Queued';
      } catch (mailError) {
        internalEmailStatus = `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500);
        console.error('Corporate training inquiry was stored in MySQL, but its internal alert failed:', mailError.message);
      }
      try {
        await mysqlPortalInquiries.updateInquiry('corporate_training', inquiryId, { 'Internal Email Status': internalEmailStatus });
      } catch (statusError) {
        console.error('Corporate training inquiry was saved in MySQL, but its email status could not be updated:', statusError.message);
        return res.status(201).json({ success: true, message: 'Your inquiry has been received by the IPCS Global team.', warning: 'Your request was saved; refresh later to confirm the notification status.' });
      }
      return res.status(201).json({
        success: true,
        message: 'Your inquiry has been received by the IPCS Global team.',
        ...(!['Sent', 'Queued'].includes(internalEmailStatus) ? { warning: 'Your inquiry was saved, but the notification email could not be sent.' } : {}),
      });
    }

    const sheet = await getCorporateTrainingInquirySheet();
    const inquiryId = `CT-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
    const submittedAt = formatIndiaTimestamp();
    const savedRow = await sheet.addRow({
      'Inquiry ID': inquiryId,
      'Submitted At': submittedAt,
      Name: name,
      Company: company,
      Email: email,
      Phone: phone,
      Location: location,
      'Training Area': trainingArea,
      'Team Size': teamSize,
      Message: message,
      Status: 'New',
      'Assigned Branch': '',
      'Assigned Branch Email': '',
      'Assigned At': '',
      'Assigned By': '',
      'Notification Status': 'Not sent',
      'Notification Sent At': '',
      'Internal Email Status': 'Pending'
    });

    let internalEmailStatus = 'Sent';
    try {
      const mailResult = await sendMailAndLog({
        from: `"IPCS Global Corporate Training" <${senderEmail}>`,
        to: recipient,
        replyTo: email,
        subject: `Corporate Training Inquiry · ${safeCompanySubject}`,
        html
      }, {
        name: `${name} · ${company}`,
        email,
        type: 'Corporate Training Inquiry',
        category: 'company',
        queueContext: {
          sheetName: 'Corporate Training Inquiries', idHeader: 'Inquiry ID', idValue: inquiryId,
          statusHeader: 'Internal Email Status', failedValuePrefix: 'Failed: ',
          statusValues: { SENT: 'Sent' }
        }
      });
      if (mailResult?.queued) internalEmailStatus = 'Queued';
    } catch (mailError) {
      internalEmailStatus = `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500);
      console.error('Corporate training inquiry was stored, but its internal alert failed:', mailError.message);
    }
    try {
      savedRow.set('Internal Email Status', internalEmailStatus);
      await savedRow.save();
    } catch (statusError) {
      console.error('Could not update internal email status for corporate training inquiry:', statusError.message);
    }
    upsertCorporateTrainingInquiryCache(sheet, savedRow);
    return res.status(201).json({ success: true, message: 'Your inquiry has been received by the IPCS Global team.' });
  } catch (err) {
    console.error('Corporate training inquiry could not be stored:', err.message);
    return res.status(503).json({ success: false, message: 'We could not save your inquiry right now. Please try again later.' });
  }
};

const CORPORATE_TRAINING_INQUIRY_HEADERS = [
  'Inquiry ID', 'Submitted At', 'Name', 'Company', 'Email', 'Phone', 'Location', 'Training Area',
  'Team Size', 'Message', 'Status', 'Assigned Branch', 'Assigned Branch Email', 'Assigned At',
  'Assigned By', 'Notification Status', 'Notification Sent At', 'Internal Email Status'
];

const getCorporateTrainingInquirySheet = async () => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle['Corporate Training Inquiries'];
  if (!sheet) {
    try {
      sheet = await doc.addSheet({ title: 'Corporate Training Inquiries', headerValues: CORPORATE_TRAINING_INQUIRY_HEADERS });
    } catch (error) {
      // Two first submissions can arrive together; re-read sheet metadata if another request created it.
      await loadDocInfo();
      sheet = doc.sheetsByTitle['Corporate Training Inquiries'];
      if (!sheet) throw error;
    }
  }

  if (!Array.isArray(sheet.headerValues) || !sheet.headerValues.length) await sheet.loadHeaderRow();
  const normalizedHeaders = new Set((sheet.headerValues || []).map(value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
  const missingHeaders = CORPORATE_TRAINING_INQUIRY_HEADERS.filter(value => !normalizedHeaders.has(value.toLowerCase().replace(/[^a-z0-9]/g, '')));
  if (missingHeaders.length) await sheet.setHeaderRow([...(sheet.headerValues || []), ...missingHeaders]);
  return sheet;
};

const toCorporateTrainingInquiry = row => ({
  inquiryId: getValByHeader(row, ['inquiryid']),
  submittedAt: getValByHeader(row, ['submittedat']),
  name: getValByHeader(row, ['name']),
  company: getValByHeader(row, ['company', 'organization']),
  email: getValByHeader(row, ['email']),
  phone: getValByHeader(row, ['phone']),
  location: getValByHeader(row, ['location']),
  trainingArea: getValByHeader(row, ['trainingarea']),
  teamSize: getValByHeader(row, ['teamsize']),
  message: getValByHeader(row, ['message']),
  status: getValByHeader(row, ['status']) || 'New',
  assignedBranch: getValByHeader(row, ['assignedbranch']),
  assignedBranchEmail: getValByHeader(row, ['assignedbranchemail']),
  assignedAt: getValByHeader(row, ['assignedat']),
  assignedBy: getValByHeader(row, ['assignedby']),
  notificationStatus: getValByHeader(row, ['notificationstatus']) || 'Not sent',
  notificationSentAt: getValByHeader(row, ['notificationsentat']),
  internalEmailStatus: getValByHeader(row, ['internalemailstatus']) || 'Unknown'
});

const upsertCorporateTrainingInquiryCache = (sheet, row) => {
  const cache = getCache();
  const rowNumber = Number(row?.rowNumber);
  const headers = sheet?.headerValues || [];
  if (!cache || !Number.isInteger(rowNumber) || rowNumber < 2 || !headers.length) return;
  const values = typeof row?.toObject === 'function' ? row.toObject() : row || {};
  const cachedRow = {
    _worksheet: sheet,
    _rawData: headers.map(header => String(values?.[header] ?? '')),
    rowNumber
  };
  cache.corporateTrainingInquiries = [
    ...(cache.corporateTrainingInquiries || []).filter(item => Number(item?.rowNumber) !== rowNumber),
    cachedRow
  ];
};

exports.getCorporateTrainingInquiries = async (_req, res) => {
  try {
    if (useMysqlPortalInquiries()) {
      const rows = await mysqlPortalInquiries.listInquiries('corporate_training');
      return res.json({ success: true, inquiries: rows.map(toCorporateTrainingInquiry).filter(inquiry => inquiry.inquiryId) });
    }
    if (!getCache()?.cacheUpdatedAt) await waitForCacheReady();
    const cache = getCache();
    if (!Array.isArray(cache?.corporateTrainingInquiries)) {
      return res.status(503).json({ success: false, inquiries: [], message: 'Corporate training inquiries are still syncing. Please retry shortly.' });
    }
    const rows = cache.corporateTrainingInquiries;
    const inquiries = rows.map(toCorporateTrainingInquiry).filter(inquiry => inquiry.inquiryId).reverse();
    return res.json({ success: true, inquiries });
  } catch (error) {
    console.error('Could not load corporate training inquiries:', error.message);
    res.status(503).json({ success: false, inquiries: [], message: 'Corporate training inquiries are temporarily unavailable.' });
  }
};

const buildCorporateTrainingAssignmentEmail = (inquiry, branch) => {
  const safe = escapeCorporateInquiryHtml;
  const details = [
    ['Organization', inquiry.company], ['Contact person', inquiry.name], ['Work email', inquiry.email],
    ['Phone / WhatsApp', inquiry.phone], ['Location', inquiry.location], ['Training area', inquiry.trainingArea],
    ['Approximate team size', inquiry.teamSize]
  ].filter(([, value]) => value);
  const notes = safe(inquiry.message).replace(/\r?\n/g, '<br>') || '<span style="color:#64748b">No additional notes were provided.</span>';
  return `
    <div style="max-width:680px;margin:24px auto;border:1px solid #dce6ef;border-radius:18px;overflow:hidden;font-family:Arial,sans-serif;color:#18314d;background:#fff">
      <div style="padding:25px 30px;background:#102b4a;color:#fff;border-bottom:4px solid #39c8bd">
        <div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#9fdedb">IPCS GLOBAL · CORPORATE TRAINING</div>
        <h1 style="margin:10px 0 0;font-size:23px">A new training opportunity for ${safe(branch)}</h1>
      </div>
      <div style="padding:28px 30px">
        <p style="margin:0 0 16px;line-height:1.7">Hello ${safe(branch)} Team,</p>
        <p style="margin:0 0 20px;color:#53677d;line-height:1.7">A corporate training inquiry has been assigned to your branch. Please connect with the organization and coordinate the next steps.</p>
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          ${details.map(([label, value]) => `<tr><th style="width:190px;padding:11px 12px;border:1px solid #e1e8ef;background:#f5f8fb;text-align:left;color:#52667c">${safe(label)}</th><td style="padding:11px 12px;border:1px solid #e1e8ef;color:#18314d">${safe(value)}</td></tr>`).join('')}
        </table>
        <h2 style="margin:24px 0 8px;font-size:15px;color:#173955">Training goals or notes</h2>
        <div style="padding:14px;border:1px solid #e1e8ef;border-radius:10px;background:#fafcfe;font-size:14px;line-height:1.7">${notes}</div>
        <p style="margin:22px 0 0;color:#718197;font-size:12px">Please reply to the contact above and keep the IPCS Global team informed of progress.</p>
      </div>
      <div style="padding:14px 30px;background:#f5f8fb;color:#718197;font-size:12px">IPCS Global · Learn · Connect · Grow</div>
    </div>`;
};

exports.assignCorporateTrainingInquiry = async (req, res) => {
  const inquiryId = String(req.body?.inquiryId || '').trim();
  const branchName = String(req.body?.branch || '').trim();
  if (!inquiryId || !branchName) return res.status(400).json({ success: false, message: 'Choose a branch for this inquiry.' });

  try {
    if (useMysqlPortalInquiries()) {
      const branch = await mysqlPortalInquiries.resolveBranch(branchName);
      if (!branch) return res.status(400).json({ success: false, message: 'Choose a branch from the active MySQL branch list.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(branch.email || '')) {
        return res.status(400).json({ success: false, message: `No email is configured for ${branch.name}. Add a branch email or assign an active branch manager/TPO first.` });
      }
      const record = await mysqlPortalInquiries.getInquiry('corporate_training', inquiryId);
      if (!record) return res.status(404).json({ success: false, message: 'This corporate training inquiry could not be found.' });
      const inquiry = toCorporateTrainingInquiry(record.row);
      const sameBranch = normalizePlacementText(inquiry.assignedBranch) === normalizePlacementText(branch.name);
      if (sameBranch && inquiry.notificationStatus === 'Sent' && inquiry.assignedBranchEmail.toLowerCase() === branch.email.toLowerCase()) {
        return res.json({ success: true, alreadyAssigned: true, inquiry, message: 'This inquiry is already assigned and the branch has been notified.' });
      }
      if (sameBranch && String(inquiry.notificationStatus || '').toLowerCase() === 'sending') {
        const timestamp = String(inquiry.assignedAt || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
        const assignedAtMs = timestamp
          ? Date.UTC(Number(timestamp[3]), Number(timestamp[2]) - 1, Number(timestamp[1]), Number(timestamp[4]), Number(timestamp[5]), Number(timestamp[6])) - 5.5 * 60 * 60 * 1000
          : 0;
        if (assignedAtMs && Date.now() - assignedAtMs < 5 * 60 * 1000) {
          return res.status(409).json({ success: false, message: 'The branch notification is already being processed. Refresh before retrying.' });
        }
      }

      const assignedAt = formatIndiaTimestamp();
      const assignedBy = String(req.portalUser?.name || req.portalUser?.email || 'IPCS Admin').slice(0, 120);
      const sending = await mysqlPortalInquiries.updateInquiry('corporate_training', inquiryId, {
        Status: 'Assigned', 'Assigned Branch': branch.name, 'Assigned Branch Email': branch.email,
        'Assigned At': assignedAt, 'Assigned By': assignedBy, 'Notification Status': 'Sending',
      }, { actor: { email: req.portalUser?.email, requestId: req.requestId } });
      let mailResult;
      try {
        mailResult = await sendMysqlInquiryMail({
          from: `"IPCS Global Corporate Training" <${process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com'}>`,
          to: branch.email, cc: ['arun@ipcsglobal.com', 'rakesh@ipcsglobal.com', 'gifty@ipcsglobal.com'],
          replyTo: inquiry.email, subject: `Corporate Training Inquiry Assigned · ${branch.name.replace(/[\r\n]+/g, ' ').slice(0, 100)}`,
          html: buildCorporateTrainingAssignmentEmail(inquiry, branch.name),
        }, {
          category: 'company', name: `${branch.name} · ${inquiry.company}`, email: branch.email,
          type: 'Corporate Training Assignment', inquiryId: sending.id,
        });
      } catch (mailError) {
        const status = `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500);
        try {
          const updated = await mysqlPortalInquiries.updateInquiry('corporate_training', inquiryId, { 'Notification Status': status });
          return res.json({ success: true, inquiry: toCorporateTrainingInquiry(updated.row), warning: `The inquiry was assigned, but the branch email could not be sent: ${mailError.message}` });
        } catch (statusError) {
          console.error('Could not save the corporate training email failure status:', statusError.message);
          return res.json({ success: true, inquiry: { ...inquiry, status: 'Assigned', assignedBranch: branch.name, assignedBranchEmail: branch.email, assignedAt, assignedBy, notificationStatus: status }, warning: 'The inquiry was assigned, but the email could not be sent and its final status could not be saved.' });
        }
      }
      const status = mailResult?.queued ? 'Queued' : 'Sent';
      try {
        const updated = await mysqlPortalInquiries.updateInquiry('corporate_training', inquiryId, {
          'Notification Status': status,
          ...(status === 'Sent' ? { 'Notification Sent At': formatIndiaTimestamp() } : {}),
        });
        return res.json({ success: true, inquiry: toCorporateTrainingInquiry(updated.row), queued: status === 'Queued', message: `Assigned to ${branch.name}; the branch notification ${status === 'Queued' ? 'is queued for delivery' : 'was sent'}.` });
      } catch (statusError) {
        console.error('The corporate training notification was accepted, but MySQL status could not be updated:', statusError.message);
        return res.json({ success: true, inquiry: { ...inquiry, status: 'Assigned', assignedBranch: branch.name, assignedBranchEmail: branch.email, assignedAt, assignedBy, notificationStatus: status }, queued: status === 'Queued', warning: 'The email was sent or queued, but its status could not be saved. Refresh before retrying.' });
      }
    }

    const cache = getCache();
    await loadDocInfo();
    const branchSheet = doc.sheetsByTitle['Branches'];
    const branchRows = branchSheet ? await branchSheet.getRows() : (cache?.branches || []);
    const branchRow = branchRows.find(row => normalizePlacementText(getValByHeader(row, ['branch', 'branchname', 'branchlocation'])) === normalizePlacementText(branchName));
    if (!branchRow) return res.status(400).json({ success: false, message: 'Choose a branch from the active branch list.' });

    const branchEmail = getValByHeader(branchRow, ['email', 'branchemail', 'mailid']) || getBranchManagerEmail(branchName) || getAssignedTpoEmail(branchName);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(branchEmail)) {
      return res.status(400).json({ success: false, message: `No email is configured for ${branchName}. Add a branch email in Manage Branches or assign an active branch manager/TPO first.` });
    }

    const sheet = await getCorporateTrainingInquirySheet();
    const rows = await sheet.getRows();
    const row = rows.find(item => getValByHeader(item, ['inquiryid']) === inquiryId);
    if (!row) return res.status(404).json({ success: false, message: 'This corporate training inquiry could not be found.' });
    const inquiry = toCorporateTrainingInquiry(row);
    const sameBranch = normalizePlacementText(inquiry.assignedBranch) === normalizePlacementText(branchName);
    if (sameBranch && inquiry.notificationStatus === 'Sent' && String(inquiry.assignedBranchEmail).toLowerCase() === branchEmail.toLowerCase()) {
      return res.json({ success: true, alreadyAssigned: true, inquiry, message: 'This inquiry is already assigned and the branch has been notified.' });
    }
    if (sameBranch && String(inquiry.notificationStatus || '').toLowerCase() === 'sending') {
      const timestamp = String(inquiry.assignedAt || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
      const assignedAtMs = timestamp ? Date.UTC(Number(timestamp[3]), Number(timestamp[2]) - 1, Number(timestamp[1]), Number(timestamp[4]), Number(timestamp[5]), Number(timestamp[6])) - 5.5 * 60 * 60 * 1000 : 0;
      if (assignedAtMs && Date.now() - assignedAtMs < 5 * 60 * 1000) {
        return res.status(409).json({ success: false, message: 'The branch notification is already being processed. Refresh this inquiry before retrying.' });
      }
    }

    const assignedAt = formatIndiaTimestamp();
    row.set('Status', 'Assigned');
    row.set('Assigned Branch', branchName);
    row.set('Assigned Branch Email', branchEmail);
    row.set('Assigned At', assignedAt);
    row.set('Assigned By', String(req.portalUser?.name || req.portalUser?.email || 'IPCS Admin').slice(0, 120));
    row.set('Notification Status', 'Sending');
    await row.save();
    upsertCorporateTrainingInquiryCache(sheet, row);

    const subjectBranch = branchName.replace(/[\r\n]+/g, ' ').slice(0, 100);
    try {
      const mailResult = await sendMailAndLog({
        from: `"IPCS Global Corporate Training" <${process.env.EMAIL_USER || 'placementcell.ipcs@gmail.com'}>`,
        to: branchEmail,
        cc: ['arun@ipcsglobal.com', 'rakesh@ipcsglobal.com', 'gifty@ipcsglobal.com'],
        replyTo: inquiry.email,
        subject: `Corporate Training Inquiry Assigned · ${subjectBranch}`,
        html: buildCorporateTrainingAssignmentEmail(inquiry, branchName)
      }, {
        name: `${branchName} · ${inquiry.company}`,
        email: branchEmail,
        type: 'Corporate Training Assignment',
        category: 'company',
        queueContext: {
          sheetName: 'Corporate Training Inquiries', idHeader: 'Inquiry ID', idValue: inquiryId,
          statusHeader: 'Notification Status', sentAtHeader: 'Notification Sent At', failedValuePrefix: 'Failed: ',
          statusValues: { SENT: 'Sent' }
        }
      });
      if (mailResult?.queued) {
        row.set('Notification Status', 'Queued');
        await row.save();
        upsertCorporateTrainingInquiryCache(sheet, row);
        return res.json({ success: true, inquiry: toCorporateTrainingInquiry(row), queued: true, message: `Assigned to ${branchName}; the branch notification is queued for delivery.` });
      }
    } catch (mailError) {
      row.set('Notification Status', `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500));
      try {
        await row.save();
        upsertCorporateTrainingInquiryCache(sheet, row);
      }
      catch (statusError) { console.error('Could not record failed branch notification status:', statusError.message); }
      return res.json({ success: true, inquiry: toCorporateTrainingInquiry(row), warning: `The inquiry was assigned, but the branch email could not be sent: ${mailError.message}` });
    }
    row.set('Notification Status', 'Sent');
    row.set('Notification Sent At', formatIndiaTimestamp());
    try {
      await row.save();
      upsertCorporateTrainingInquiryCache(sheet, row);
      return res.json({ success: true, inquiry: toCorporateTrainingInquiry(row), message: `Assigned to ${branchName}; the branch notification was sent.` });
    } catch (statusError) {
      console.error('The branch email was sent, but notification status could not be saved:', statusError.message);
      return res.json({ success: true, inquiry: toCorporateTrainingInquiry(row), warning: 'The branch email was sent, but its status could not be saved. Refresh before retrying.' });
    }
  } catch (error) {
    console.error('Could not assign corporate training inquiry:', error.message);
    res.status(500).json({ success: false, message: 'The corporate training inquiry could not be assigned.' });
  }
};

const HIRING_INQUIRY_HEADERS = [
  'Inquiry ID', 'Submitted At', 'Company', 'Website', 'Contact Person', 'Email', 'Phone', 'Location',
  'Position', 'Course / Skills', 'Opening Count', 'Work Mode', 'Last Date', 'Qualification', 'Experience',
  'Salary', 'Gender Preference', 'Job Description', 'Notes', 'Status', 'Assigned TPO', 'Assigned TPO Email',
  'Assigned At', 'Assigned By', 'Notification Status', 'Notification Sent At', 'Internal Email Status'
];

const getHiringInquirySheet = async () => {
  await loadDocInfo();
  let sheet = doc.sheetsByTitle['Hiring Inquiries'];
  if (!sheet) {
    try {
      sheet = await doc.addSheet({ title: 'Hiring Inquiries', headerValues: HIRING_INQUIRY_HEADERS });
    } catch (error) {
      await loadDocInfo();
      sheet = doc.sheetsByTitle['Hiring Inquiries'];
      if (!sheet) throw error;
    }
  }
  await sheet.loadHeaderRow();
  const normalized = new Set((sheet.headerValues || []).map(value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '')));
  const missing = HIRING_INQUIRY_HEADERS.filter(value => !normalized.has(value.toLowerCase().replace(/[^a-z0-9]/g, '')));
  if (missing.length) await sheet.setHeaderRow([...(sheet.headerValues || []), ...missing]);
  return sheet;
};

const toHiringInquiry = row => Object.fromEntries([
  ['inquiryId', ['inquiryid']], ['submittedAt', ['submittedat']], ['company', ['company']], ['website', ['website']],
  ['contactPerson', ['contactperson', 'name']], ['email', ['email']], ['phone', ['phone']], ['location', ['location']],
  ['position', ['position', 'role']], ['courseSkills', ['courseskills']], ['openingCount', ['openingcount']],
  ['workMode', ['workmode']], ['lastDate', ['lastdate', 'deadline']], ['qualification', ['qualification']],
  ['experience', ['experience']], ['salary', ['salary']], ['genderPreference', ['genderpreference']],
  ['jobDescription', ['jobdescription', 'requirements']], ['notes', ['notes']], ['status', ['status']],
  ['assignedTpo', ['assignedtpo']], ['assignedTpoEmail', ['assignedtpoemail']], ['assignedAt', ['assignedat']],
  ['assignedBy', ['assignedby']], ['notificationStatus', ['notificationstatus']],
  ['notificationSentAt', ['notificationsentat']], ['internalEmailStatus', ['internalemailstatus']]
].map(([key, aliases]) => [key, getValByHeader(row, aliases)]));

const cleanHiringSubjectPart = value => String(value || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
const sanitizeHiringWebsite = value => {
  const raw = String(value || '').trim().slice(0, 240);
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.toString() : '';
  } catch {
    return '';
  }
};

const getHiringTpoOptions = (contactRows = getCache()?.contacts || []) => {
  const contacts = contactRows;
  const seen = new Set();
  return contacts.map(row => ({
    name: getValByHeader(row, ['tponame', 'name', 'placementofficer']).trim(),
    email: getValByHeader(row, ['mailid', 'email']).trim(),
    branches: getValByHeader(row, ['assignedbranches', 'sittingbranch']).trim(),
    status: getValByHeader(row, ['status', 'tpostatus']).trim().toLowerCase()
  })).filter(item => {
    const key = item.email.toLowerCase();
    if (!item.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email) || seen.has(key) || /^(inactive|disabled|removed|terminated|left)$/.test(item.status)) return false;
    seen.add(key);
    return true;
  });
};

exports.submitHiringInquiry = async (req, res) => {
  const input = req.body || {};
  if (String(input.websiteTrap || '').trim()) return res.status(201).json({ success: true });

  const fields = {
    company: String(input.company || '').trim().slice(0, 160),
    website: sanitizeHiringWebsite(input.companyWebsite),
    contactPerson: String(input.contactPerson || '').trim().slice(0, 120),
    email: String(input.email || '').trim().slice(0, 254),
    phone: String(input.phone || '').trim().slice(0, 40),
    location: String(input.location || '').trim().slice(0, 160),
    position: String(input.position || '').trim().slice(0, 160),
    courseSkills: String(input.courseSkills || '').trim().slice(0, 240),
    openingCount: String(input.openingCount || '').trim().slice(0, 40),
    workMode: String(input.workMode || '').trim().slice(0, 80),
    lastDate: String(input.lastDate || '').trim().slice(0, 40),
    qualification: String(input.qualification || '').trim().slice(0, 240),
    experience: String(input.experience || '').trim().slice(0, 160),
    salary: String(input.salary || '').trim().slice(0, 120),
    genderPreference: String(input.genderPreference || '').trim().slice(0, 100),
    jobDescription: String(input.jobDescription || '').trim().slice(0, 4000),
    notes: String(input.notes || '').trim().slice(0, 2000)
  };
  if (!fields.company || !fields.contactPerson || !fields.position || !fields.courseSkills || !fields.openingCount ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email) || !fields.phone) {
    return res.status(400).json({ success: false, message: 'Enter the company, contact details, role, course or skills, and number of openings.' });
  }

  const escape = escapeCorporateInquiryHtml;
  const inquiryId = `HI-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
  const submittedAt = formatIndiaTimestamp();
  const safeCompany = cleanHiringSubjectPart(fields.company).slice(0, 100);
  const detailRows = [
    ['Company', fields.company], ['Website', fields.website], ['Contact person', fields.contactPerson],
    ['Email', fields.email], ['Phone / WhatsApp', fields.phone], ['Location', fields.location],
    ['Role', fields.position], ['Course / skills', fields.courseSkills], ['Openings', fields.openingCount],
    ['Work mode', fields.workMode], ['Last date', fields.lastDate], ['Qualification', fields.qualification],
    ['Experience', fields.experience], ['Salary', fields.salary], ['Gender preference', fields.genderPreference]
  ].filter(([, value]) => value);
  const description = escape(fields.jobDescription).replace(/\r?\n/g, '<br>') || 'No job description provided.';
  const notes = escape(fields.notes).replace(/\r?\n/g, '<br>') || 'No additional notes provided.';
  const emailHtml = `
    <div style="max-width:700px;margin:24px auto;border:1px solid #dce6ef;border-radius:18px;overflow:hidden;font-family:Arial,sans-serif;color:#18314d;background:#fff">
      <div style="padding:24px 28px;background:#102b4a;color:#fff;border-bottom:4px solid #39c8bd"><div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#9fdedb">IPCS GLOBAL · PLACEMENTS</div><h1 style="margin:10px 0 0;font-size:22px">New hiring inquiry</h1></div>
      <div style="padding:26px 28px"><p style="margin:0 0 18px;color:#53677d;line-height:1.65">A company submitted a hiring request. Reference: ${escape(inquiryId)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${detailRows.map(([label, value]) => `<tr><th style="width:190px;padding:11px 12px;border:1px solid #e1e8ef;background:#f5f8fb;text-align:left;color:#52667c">${escape(label)}</th><td style="padding:11px 12px;border:1px solid #e1e8ef;color:#18314d">${escape(value)}</td></tr>`).join('')}</table>
      <h2 style="margin:23px 0 8px;font-size:15px;color:#173955">Role details</h2><div style="padding:14px;border:1px solid #e1e8ef;border-radius:10px;background:#fafcfe;font-size:14px;line-height:1.7">${description}</div>
      <h2 style="margin:20px 0 8px;font-size:15px;color:#173955">Additional notes</h2><div style="padding:14px;border:1px solid #e1e8ef;border-radius:10px;background:#fafcfe;font-size:14px;line-height:1.7">${notes}</div>
      <p style="margin:22px 0 0;color:#718197;font-size:12px">Reply to this email to contact ${escape(fields.contactPerson)} directly.</p></div></div>`;

  try {
    if (useMysqlPortalInquiries()) {
      const recordFields = {
        'Inquiry ID': inquiryId, 'Submitted At': submittedAt, Company: fields.company, Website: fields.website,
        'Contact Person': fields.contactPerson, Email: fields.email, Phone: fields.phone, Location: fields.location,
        Position: fields.position, 'Course / Skills': fields.courseSkills, 'Opening Count': fields.openingCount,
        'Work Mode': fields.workMode, 'Last Date': fields.lastDate, Qualification: fields.qualification,
        Experience: fields.experience, Salary: fields.salary, 'Gender Preference': fields.genderPreference,
        'Job Description': fields.jobDescription, Notes: fields.notes, Status: 'New', 'Assigned TPO': '',
        'Assigned TPO Email': '', 'Assigned At': '', 'Assigned By': '', 'Notification Status': 'Not assigned',
        'Notification Sent At': '', 'Internal Email Status': 'Pending',
      };
      const saved = await mysqlPortalInquiries.createInquiry({ type: 'hiring', inquiryId, submittedAt, fields: recordFields });
      let internalEmailStatus = 'Sent';
      try {
        const mailResult = await sendMysqlInquiryMail({
          to: 'gifty@ipcsglobal.com', replyTo: fields.email,
          subject: `New hiring inquiry · ${safeCompany} · ${cleanHiringSubjectPart(fields.position)}`,
          html: emailHtml,
        }, {
          category: 'placement', name: `${fields.company} · ${fields.contactPerson}`,
          email: 'gifty@ipcsglobal.com', type: 'Hiring Inquiry', inquiryId: saved.id,
        });
        if (mailResult?.queued) internalEmailStatus = 'Queued';
      } catch (mailError) {
        internalEmailStatus = `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500);
        console.error('Hiring inquiry was stored in MySQL, but its Gifty notification failed:', mailError.message);
      }
      try {
        await mysqlPortalInquiries.updateInquiry('hiring', inquiryId, { 'Internal Email Status': internalEmailStatus });
      } catch (statusError) {
        console.error('Hiring inquiry was saved in MySQL, but its email status could not be updated:', statusError.message);
        return res.status(201).json({ success: true, message: 'Your hiring request has been received by the IPCS Global placement team.', warning: 'Your request was saved; refresh later to confirm the notification status.' });
      }
      return res.status(201).json({
        success: true,
        message: 'Your hiring request has been received by the IPCS Global placement team.',
        ...(!['Sent', 'Queued'].includes(internalEmailStatus) ? { warning: 'Your request was saved, but the notification email could not be sent.' } : {}),
      });
    }

    const sheet = await getHiringInquirySheet();
    await sheet.addRow({
      'Inquiry ID': inquiryId, 'Submitted At': submittedAt, Company: fields.company, Website: fields.website,
      'Contact Person': fields.contactPerson, Email: fields.email, Phone: fields.phone, Location: fields.location,
      Position: fields.position, 'Course / Skills': fields.courseSkills, 'Opening Count': fields.openingCount,
      'Work Mode': fields.workMode, 'Last Date': fields.lastDate, Qualification: fields.qualification,
      Experience: fields.experience, Salary: fields.salary, 'Gender Preference': fields.genderPreference,
      'Job Description': fields.jobDescription, Notes: fields.notes, Status: 'New', 'Assigned TPO': '',
      'Assigned TPO Email': '', 'Assigned At': '', 'Assigned By': '', 'Notification Status': 'Not assigned',
      'Notification Sent At': '', 'Internal Email Status': 'Pending'
    });

    let internalEmailStatus = 'Sent';
    try {
      const mailResult = await sendMailAndLog({
        to: 'gifty@ipcsglobal.com', replyTo: fields.email,
        subject: `New hiring inquiry · ${safeCompany} · ${cleanHiringSubjectPart(fields.position)}`,
        html: emailHtml
      }, {
        name: `${fields.company} · ${fields.contactPerson}`, email: 'gifty@ipcsglobal.com',
        type: 'Hiring Inquiry', category: 'placement',
        queueContext: { sheetName: 'Hiring Inquiries', idHeader: 'Inquiry ID', idValue: inquiryId,
          statusHeader: 'Internal Email Status', failedValuePrefix: 'Failed: ', statusValues: { SENT: 'Sent' } }
      });
      if (mailResult?.queued) internalEmailStatus = 'Queued';
    } catch (mailError) {
      internalEmailStatus = `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500);
      console.error('Hiring inquiry was stored, but its Gifty notification failed:', mailError.message);
    }
    try {
      const storedRow = (await sheet.getRows()).find(row => getValByHeader(row, ['inquiryid']) === inquiryId);
      if (storedRow) { storedRow.set('Internal Email Status', internalEmailStatus); await storedRow.save(); }
    } catch (statusError) {
      console.error('Could not update hiring inquiry email status:', statusError.message);
    }
    return res.status(201).json({ success: true, message: 'Your hiring request has been received by the IPCS Global placement team.' });
  } catch (error) {
    console.error('Hiring inquiry could not be stored:', error.message);
    return res.status(503).json({ success: false, message: 'We could not save your hiring request right now. Please try again later.' });
  }
};

exports.getHiringInquiryTpos = async (_req, res) => {
  try {
    if (useMysqlPortalInquiries()) {
      const team = await mysqlAdminUsers.listPublicPlacementTeam();
      const tpos = team.map(member => ({
        name: String(member.name || '').trim(), email: String(member.email || '').trim(),
        branches: String(member.branches || '').trim(), status: 'active',
      })).filter(member => member.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(member.email));
      return res.json({ success: true, tpos });
    }
    const cache = getCache();
    let contacts = cache?.contacts || [];
    if (!cache?.cacheUpdatedAt || cache.cacheSheetHealth?.contacts !== true) {
      await loadDocInfo();
      const contactSheet = doc.sheetsByTitle.Contact;
      if (contactSheet) contacts = await contactSheet.getRows();
    }
    return res.json({ success: true, tpos: getHiringTpoOptions(contacts) });
  } catch (error) {
    console.error('Could not load hiring inquiry TPO options:', error.message);
    return res.status(503).json({ success: false, tpos: [], message: 'The active placement officer list is temporarily unavailable.' });
  }
};

exports.getHiringInquiries = async (_req, res) => {
  try {
    if (useMysqlPortalInquiries()) {
      const rows = await mysqlPortalInquiries.listInquiries('hiring');
      return res.json({ success: true, inquiries: rows.map(toHiringInquiry).filter(item => item.inquiryId) });
    }
    const sheet = await getHiringInquirySheet();
    const rows = await sheet.getRows();
    const inquiries = rows.map(toHiringInquiry).filter(item => item.inquiryId).reverse();
    return res.json({ success: true, inquiries });
  } catch (error) {
    console.error('Could not load hiring inquiries:', error.message);
    return res.status(503).json({ success: false, inquiries: [], message: 'Hiring inquiries are temporarily unavailable.' });
  }
};

const buildHiringAssignmentEmail = inquiry => {
  const escape = escapeCorporateInquiryHtml;
  const details = [
    ['Company', inquiry.company], ['Website', inquiry.website], ['Contact person', inquiry.contactPerson],
    ['Email', inquiry.email], ['Phone / WhatsApp', inquiry.phone], ['Location', inquiry.location],
    ['Role', inquiry.position], ['Course / skills', inquiry.courseSkills], ['Openings', inquiry.openingCount],
    ['Work mode', inquiry.workMode], ['Last date', inquiry.lastDate], ['Qualification', inquiry.qualification],
    ['Experience', inquiry.experience], ['Salary', inquiry.salary], ['Gender preference', inquiry.genderPreference]
  ].filter(([, value]) => value);
  const description = escape(inquiry.jobDescription).replace(/\r?\n/g, '<br>') || 'No job description provided.';
  const notes = escape(inquiry.notes).replace(/\r?\n/g, '<br>') || 'No additional notes provided.';
  return `<div style="max-width:700px;margin:24px auto;border:1px solid #dce6ef;border-radius:18px;overflow:hidden;font-family:Arial,sans-serif;color:#18314d;background:#fff"><div style="padding:24px 28px;background:#102b4a;color:#fff;border-bottom:4px solid #39c8bd"><div style="font-size:11px;font-weight:bold;letter-spacing:2px;color:#9fdedb">IPCS GLOBAL · PLACEMENTS</div><h1 style="margin:10px 0 0;font-size:22px">Hiring request assigned to you</h1></div><div style="padding:26px 28px"><p style="margin:0 0 18px;color:#53677d;line-height:1.65">Please contact the company and coordinate candidates for this opening. Reference: ${escape(inquiry.inquiryId)}</p><table style="width:100%;border-collapse:collapse;font-size:14px">${details.map(([label, value]) => `<tr><th style="width:190px;padding:11px 12px;border:1px solid #e1e8ef;background:#f5f8fb;text-align:left;color:#52667c">${escape(label)}</th><td style="padding:11px 12px;border:1px solid #e1e8ef;color:#18314d">${escape(value)}</td></tr>`).join('')}</table><h2 style="margin:23px 0 8px;font-size:15px;color:#173955">Role details</h2><div style="padding:14px;border:1px solid #e1e8ef;border-radius:10px;background:#fafcfe;font-size:14px;line-height:1.7">${description}</div><h2 style="margin:20px 0 8px;font-size:15px;color:#173955">Additional notes</h2><div style="padding:14px;border:1px solid #e1e8ef;border-radius:10px;background:#fafcfe;font-size:14px;line-height:1.7">${notes}</div></div></div>`;
};

exports.assignHiringInquiry = async (req, res) => {
  const inquiryId = String(req.body?.inquiryId || '').trim();
  const tpoName = String(req.body?.tpoName || '').trim();
  if (!inquiryId || !tpoName) return res.status(400).json({ success: false, message: 'Choose a placement officer.' });
  try {
    if (useMysqlPortalInquiries()) {
      const team = await mysqlAdminUsers.listPublicPlacementTeam();
      const tpo = team.find(member => String(member.name || '').trim().toLocaleLowerCase('en-US') === tpoName.toLocaleLowerCase('en-US'));
      if (!tpo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(tpo.email || ''))) {
        return res.status(400).json({ success: false, message: 'Choose a TPO from the active MySQL placement team.' });
      }
      const record = await mysqlPortalInquiries.getInquiry('hiring', inquiryId);
      if (!record) return res.status(404).json({ success: false, message: 'This hiring inquiry could not be found.' });
      const inquiry = toHiringInquiry(record.row);
      if (inquiry.assignedTpo === tpo.name && inquiry.notificationStatus === 'Sent'
        && inquiry.assignedTpoEmail.toLowerCase() === String(tpo.email).toLowerCase()) {
        return res.json({ success: true, alreadyAssigned: true, inquiry, message: `This inquiry is already assigned to ${tpo.name}.` });
      }
      if (inquiry.assignedTpo === tpo.name && String(inquiry.notificationStatus || '').toLowerCase() === 'sending') {
        const timestamp = String(inquiry.assignedAt || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
        const assignedAtMs = timestamp
          ? Date.UTC(Number(timestamp[3]), Number(timestamp[2]) - 1, Number(timestamp[1]), Number(timestamp[4]), Number(timestamp[5]), Number(timestamp[6])) - 5.5 * 60 * 60 * 1000
          : 0;
        if (assignedAtMs && Date.now() - assignedAtMs < 5 * 60 * 1000) {
          return res.status(409).json({ success: false, message: 'The assignment email is already being processed. Refresh before retrying.' });
        }
      }
      const assignedAt = formatIndiaTimestamp();
      const assignedBy = String(req.portalUser?.name || req.portalUser?.email || 'Gifty').slice(0, 120);
      const sending = await mysqlPortalInquiries.updateInquiry('hiring', inquiryId, {
        Status: 'Assigned', 'Assigned TPO': tpo.name, 'Assigned TPO Email': tpo.email,
        'Assigned At': assignedAt, 'Assigned By': assignedBy, 'Notification Status': 'Sending',
      }, { actor: { email: req.portalUser?.email, requestId: req.requestId } });
      let mailResult;
      try {
        mailResult = await sendMysqlInquiryMail({
          to: tpo.email, cc: 'gifty@ipcsglobal.com', replyTo: inquiry.email,
          subject: `Hiring request assigned · ${cleanHiringSubjectPart(inquiry.company)} · ${cleanHiringSubjectPart(inquiry.position)}`,
          html: buildHiringAssignmentEmail(inquiry),
        }, {
          category: 'company', name: `${tpo.name} · ${inquiry.company}`, email: tpo.email,
          type: 'Hiring Inquiry Assignment', inquiryId: sending.id,
        });
      } catch (mailError) {
        const status = `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500);
        try {
          const updated = await mysqlPortalInquiries.updateInquiry('hiring', inquiryId, { 'Notification Status': status });
          return res.json({ success: true, inquiry: toHiringInquiry(updated.row), warning: `The inquiry was assigned, but the email could not be sent: ${mailError.message}` });
        } catch (statusError) {
          console.error('Could not save the hiring assignment email failure status:', statusError.message);
          return res.json({ success: true, inquiry: { ...inquiry, status: 'Assigned', assignedTpo: tpo.name, assignedTpoEmail: tpo.email, assignedAt, assignedBy, notificationStatus: status }, warning: 'The inquiry was assigned, but the email could not be sent and its final status could not be saved.' });
        }
      }
      const status = mailResult?.queued ? 'Queued' : 'Sent';
      try {
        const updated = await mysqlPortalInquiries.updateInquiry('hiring', inquiryId, {
          'Notification Status': status,
          ...(status === 'Sent' ? { 'Notification Sent At': formatIndiaTimestamp() } : {}),
        });
        return res.json({ success: true, inquiry: toHiringInquiry(updated.row), queued: status === 'Queued', message: `Assigned to ${tpo.name}; ${status === 'Queued' ? 'the email is queued for delivery' : 'the company and opening details were emailed'}.` });
      } catch (statusError) {
        console.error('The hiring assignment email was accepted, but MySQL status could not be updated:', statusError.message);
        return res.json({ success: true, inquiry: { ...inquiry, status: 'Assigned', assignedTpo: tpo.name, assignedTpoEmail: tpo.email, assignedAt, assignedBy, notificationStatus: status }, queued: status === 'Queued', warning: 'The email was sent or queued, but its status could not be saved. Refresh before retrying.' });
      }
    }

    const tpo = getHiringTpoOptions().find(item => item.name.toLowerCase() === tpoName.toLowerCase());
    if (!tpo) return res.status(400).json({ success: false, message: 'Choose a TPO from the active placement contact list.' });
    const sheet = await getHiringInquirySheet();
    const row = (await sheet.getRows()).find(item => getValByHeader(item, ['inquiryid']) === inquiryId);
    if (!row) return res.status(404).json({ success: false, message: 'This hiring inquiry could not be found.' });
    const inquiry = toHiringInquiry(row);
    if (inquiry.assignedTpo === tpo.name && inquiry.notificationStatus === 'Sent' && inquiry.assignedTpoEmail.toLowerCase() === tpo.email.toLowerCase()) {
      return res.json({ success: true, alreadyAssigned: true, inquiry, message: `This inquiry is already assigned to ${tpo.name}.` });
    }
    if (inquiry.assignedTpo === tpo.name && String(inquiry.notificationStatus).toLowerCase() === 'sending') {
      return res.status(409).json({ success: false, message: 'The assignment email is already being processed. Refresh before retrying.' });
    }

    row.set('Status', 'Assigned');
    row.set('Assigned TPO', tpo.name);
    row.set('Assigned TPO Email', tpo.email);
    row.set('Assigned At', formatIndiaTimestamp());
    row.set('Assigned By', String(req.portalUser?.name || req.portalUser?.email || 'Gifty').slice(0, 120));
    row.set('Notification Status', 'Sending');
    await row.save();

    try {
      const mailResult = await sendMailAndLog({
        to: tpo.email, cc: 'gifty@ipcsglobal.com', replyTo: inquiry.email,
        subject: `Hiring request assigned · ${cleanHiringSubjectPart(inquiry.company)} · ${cleanHiringSubjectPart(inquiry.position)}`,
        html: buildHiringAssignmentEmail(inquiry)
      }, {
        name: `${tpo.name} · ${inquiry.company}`, email: tpo.email,
        type: 'Hiring Inquiry Assignment', category: 'company',
        queueContext: { sheetName: 'Hiring Inquiries', idHeader: 'Inquiry ID', idValue: inquiryId,
          statusHeader: 'Notification Status', sentAtHeader: 'Notification Sent At', failedValuePrefix: 'Failed: ',
          statusValues: { SENT: 'Sent' } }
      });
      if (mailResult?.queued) {
        row.set('Notification Status', 'Queued');
        await row.save();
        return res.json({ success: true, inquiry: toHiringInquiry(row), queued: true, message: `Assigned to ${tpo.name}; the email is queued for delivery.` });
      }
      row.set('Notification Status', 'Sent');
      row.set('Notification Sent At', formatIndiaTimestamp());
      await row.save();
      return res.json({ success: true, inquiry: toHiringInquiry(row), message: `Assigned to ${tpo.name}; the company and opening details were emailed.` });
    } catch (mailError) {
      row.set('Notification Status', `${mailErrorStatus(mailError)}: ${mailError.message}`.slice(0, 500));
      try { await row.save(); } catch (statusError) { console.error('Could not record hiring assignment email failure:', statusError.message); }
      return res.json({ success: true, inquiry: toHiringInquiry(row), warning: `The inquiry was assigned, but the email could not be sent: ${mailError.message}` });
    }
  } catch (error) {
    console.error('Could not assign hiring inquiry:', error.message);
    res.status(500).json({ success: false, message: 'The hiring inquiry could not be assigned.' });
  }
};

exports.getPublicOpenings = async (req, res) => {
  try {
    let rows = getCache()?.vacancies;
    if (useMysqlVacancyManagement()) {
      rows = (await mysqlVacancyManagement.listPublicVacancies()).map(vacancy => createHeaderBackedRow({
        'Job ID': vacancy.id,
        'Company Name': vacancy.company,
        'Company Logo': vacancy.companyLogo,
        Position: vacancy.position,
        'Opening At (Location)': vacancy.location,
        'Work Mode': vacancy.mode,
        'Last Date': vacancy.lastDate,
        Course: vacancy.course,
        Description: vacancy.description,
        Qualification: vacancy.qualification,
        Experience: vacancy.experience,
        Salary: vacancy.salary,
      }));
    }
    if (!Array.isArray(rows) || rows.length === 0) {
      if (useMysqlVacancyManagement()) rows = [];
      else {
        await loadDocInfo();
        const vacancySheet = doc.sheetsByTitle['NewsLetter'] || doc.sheetsByIndex.find(sheet => sheet.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('newsletter'));
        if (!vacancySheet) return res.status(503).json({ success: false, openings: [], message: 'Vacancies are temporarily unavailable.' });
        rows = await vacancySheet.getRows();
      }
    }

    const companyLogos = new Map((getCache()?.clients || []).map(row => [
      normalizePlacementText(getValByHeader(row, ['companyname', 'company'])),
      getValByHeader(row, ['companylogo', 'logo']).trim()
    ]).filter(([name, logo]) => name && logo));
    const openings = [];

    rows.forEach((row, index) => {
      const company = getValByHeader(row, ['companyname', 'company']).trim();
      const position = getValByHeader(row, ['position', 'role', 'jobtitle']).trim();
      const location = getValByHeader(row, ['openingat(location)', 'location', 'city']).trim();
      const lastDate = getValByHeader(row, ['lastdate', 'applicationdeadline']).trim();
      if (!company || !position) return;
      openings.push({
        id: getValByHeader(row, ['jobid', 'id']).trim() || `newsletter-${index + 1}`,
        company,
        companyLogo: getValByHeader(row, ['companylogo', 'logo']).trim() || companyLogos.get(normalizePlacementText(company)) || '',
        position,
        location,
        mode: getValByHeader(row, ['workmode', 'mode']).trim(),
        lastDate,
        course: getValByHeader(row, ['course', 'program']).trim(),
        description: getValByHeader(row, ['description', 'jobdescription', 'roleoverview']).trim(),
        qualification: getValByHeader(row, ['qualification', 'eligibility', 'educationalqualification']).trim(),
        experience: getValByHeader(row, ['experience', 'yearsofexperience']).trim(),
        salary: getValByHeader(row, ['salary', 'package', 'ctc', 'compensation']).trim()
      });
    });

    const total = openings.length;
    if (String(req.query.random || '').toLowerCase() === 'true') {
      for (let index = openings.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [openings[index], openings[swap]] = [openings[swap], openings[index]];
      }
    }
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const items = Number.isFinite(requestedLimit) && requestedLimit > 0
      ? openings.slice(offset, offset + Math.min(100, requestedLimit))
      : openings;
    res.json({ success: true, openings: items, total, nextOffset: items.length < total && requestedLimit > 0 ? offset + items.length : null });
  } catch (err) {
    console.error('Error reading public openings:', err.message);
    res.status(503).json({ success: false, openings: [], message: 'Vacancies are temporarily unavailable.' });
  }
};

const PUBLIC_MEDIA_FOLDERS = [
  { id: '1YwMEIp5Nyn3Hi9kLlBxHfxE2okK6Tqm4', category: 'posters', label: 'Placement creatives' },
  { id: '1gO0z2GEL9N08WMZnOQkmW3tQ3H7dDtgX', category: 'placement-drive', label: 'Placement drives & activities' },
  { id: '1WeTrsn7oAGOtsq_3LWp_BLNlC-sy5DDk', category: 'testimonials', label: 'Student testimonials' }
];
let placementPosterCache = { expiresAt: 0, posters: [], byId: new Map() };
let placementPosterLoading = null;

async function getPlacementPosterFiles(forceRefresh = false) {
  if (!forceRefresh && placementPosterCache.expiresAt > Date.now()) return placementPosterCache;
  if (placementPosterLoading) return placementPosterLoading;

  placementPosterLoading = (async () => {
  const posters = [];
  const visited = new Set();
  const listFolder = async (folderId, folderPath = '', depth = 0, sourceCategory = 'posters') => {
    if (visited.has(folderId) || depth > 5) return;
    visited.add(folderId);
    let pageToken;
    const children = [];
    do {
      const response = await drive.files.list({
        q: `'${folderId}' in parents and trashed = false`,
        pageSize: 250,
        pageToken,
        orderBy: 'name',
        fields: 'nextPageToken,files(id,name,mimeType,modifiedTime,thumbnailLink)',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true
      });
      children.push(...(response.data.files || []));
      pageToken = response.data.nextPageToken;
    } while (pageToken);

    const folders = [];
    for (const file of children) {
      if (file.mimeType === 'application/vnd.google-apps.folder') {
        folders.push({ id: file.id, path: folderPath ? `${folderPath} / ${file.name}` : file.name, sourceCategory });
      } else if (String(file.mimeType || '').startsWith('image/') || String(file.mimeType || '').startsWith('video/')) {
        posters.push({
          id: file.id,
          name: file.name,
          folder: folderPath || 'Placement creatives',
          mimeType: file.mimeType,
          mediaType: String(file.mimeType || '').startsWith('video/') ? 'video' : 'image',
          sourceCategory,
          thumbnailLink: file.thumbnailLink || '',
          modifiedTime: file.modifiedTime || ''
        });
      }
    }
    for (let index = 0; index < folders.length; index += 4) {
      await Promise.all(folders.slice(index, index + 4).map(folder => listFolder(folder.id, folder.path, depth + 1, folder.sourceCategory)));
    }
  };

  for (const source of PUBLIC_MEDIA_FOLDERS) await listFolder(source.id, source.label, 0, source.category);
  posters.sort((a, b) => (b.modifiedTime || '').localeCompare(a.modifiedTime || '') || a.name.localeCompare(b.name));
  placementPosterCache = {
    expiresAt: Date.now() + 5 * 60 * 1000,
    posters,
    byId: new Map(posters.map(poster => [poster.id, poster]))
  };
  return placementPosterCache;
  })();
  try {
    return await placementPosterLoading;
  } finally {
    placementPosterLoading = null;
  }
}

exports.getPublicPlacementPosters = async (req, res) => {
  try {
    const { posters } = await getPlacementPosterFiles();
    const category = String(req.query.category || 'posters').toLowerCase();
    const keywords = {
      'placement-drive': /placement[\s_-]*drive|drive[\s_-]*placement|activit/i,
      testimonials: /testimonial|student[\s_-]*story|success[\s_-]*story/i,
      talentino: /talentino/i,
      videos: /video|testimonial|talentino|drive|client|partner/i,
      clients: /client|corporate[\s_-]*partner|partner[\s_-]*(story|testimonial|media)/i,
      'client-videos': /client|corporate[\s_-]*partner|partner[\s_-]*(story|testimonial|media)/i
    };
    const matchesCategory = poster => {
      const content = `${poster.folder || ''} ${poster.name || ''}`;
      if (category === 'posters') return poster.sourceCategory === 'posters' && poster.mediaType === 'image';
      if (category === 'videos') return poster.mediaType === 'video';
      if (category === 'placement-drive') return poster.sourceCategory === 'placement-drive';
      if (category === 'testimonials') return poster.sourceCategory === 'testimonials';
      if (category === 'client-videos') return poster.mediaType === 'video' && keywords['client-videos'].test(content);
      const keyword = keywords[category];
      if (!keyword || !keyword.test(content)) return false;
      return true;
    };
    const filtered = posters.filter(matchesCategory);
    if (String(req.query.random || '').toLowerCase() === 'true') {
      for (let index = filtered.length - 1; index > 0; index -= 1) {
        const swap = Math.floor(Math.random() * (index + 1));
        [filtered[index], filtered[swap]] = [filtered[swap], filtered[index]];
      }
    }
    const total = filtered.length;
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const all = String(req.query.all || '').toLowerCase() === 'true';
    const limit = all ? total : Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 8));
    const page = filtered.slice(offset, offset + limit);
    res.json({
      success: true,
      posters: page.map(poster => ({
        ...poster,
        imageUrl: `/api/public/placement-posters/${encodeURIComponent(poster.id)}`
      })),
      total,
      nextOffset: !all && offset + page.length < total ? offset + page.length : null
    });
  } catch (err) {
    console.error('Error reading placement posters from Drive:', err.message);
    res.status(503).json({ success: false, message: 'Placement posters are temporarily unavailable.' });
  }
};

exports.streamPublicPlacementPoster = async (req, res) => {
  try {
    const { byId } = await getPlacementPosterFiles();
    const poster = byId.get(String(req.params.fileId || ''));
    if (!poster) return res.status(404).end();

    const requestedRange = req.get('range');
    const response = await drive.files.get(
      { fileId: poster.id, alt: 'media', supportsAllDrives: true },
      { responseType: 'stream', ...(requestedRange ? { headers: { Range: requestedRange } } : {}) }
    );
    res.status(response.status || 200);
    res.set('Content-Type', poster.mimeType);
    res.set('Cache-Control', 'public, max-age=3600');
    res.set('Accept-Ranges', 'bytes');
    if (response.headers?.['content-range']) res.set('Content-Range', response.headers['content-range']);
    if (response.headers?.['content-length']) res.set('Content-Length', response.headers['content-length']);
    response.data.on('error', error => {
      console.error('Error streaming placement poster:', error.message);
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    response.data.pipe(res);
  } catch (err) {
    console.error('Error opening placement poster:', err.message);
    res.status(502).end();
  }
};

const PUBLIC_TEAM_PHOTO_FOLDER_ID = '1tGC8eC38Pe0YJCWnjZbTKEAxJzwosc1C';
const PUBLIC_TEAM_PHOTO_FILE_IDS = new Set([
  '1ndgICIIBSUuND1lG2GWGntFWGXxvd1U_',
  '1Cm1hmst2tQiYYWSOx-OQxiJAAuwXV8e_',
  '1LOdgTK_4zzpXjePAU7F5kNgUiDXDo5wD',
  '1ISdyiVhlMIum-DvsizL5sKQaYpOdDuEz',
  '1JNiMYPK8JQycFaelaGZFMsuZKgLj8Gu0',
  '1EMsipJDZzoWkCDkrXKrDc5Fqw4qjDT8P'
]);
let publicTeamPhotoCache = { expiresAt: 0, photos: [], byId: new Map() };
let publicTeamPhotoLoading = null;

async function getPublicTeamPhotoFiles() {
  if (publicTeamPhotoCache.expiresAt > Date.now()) return publicTeamPhotoCache;
  if (publicTeamPhotoLoading) return publicTeamPhotoLoading;
  publicTeamPhotoLoading = (async () => {
    const photos = [];
    const visited = new Set();
    const listFolder = async (folderId, depth = 0) => {
      if (visited.has(folderId) || depth > 4) return;
      visited.add(folderId);
      let pageToken;
      do {
        const response = await drive.files.list({
          q: `'${folderId}' in parents and trashed = false`,
          pageSize: 250,
          pageToken,
          orderBy: 'name',
          fields: 'nextPageToken,files(id,name,mimeType,modifiedTime)',
          supportsAllDrives: true,
          includeItemsFromAllDrives: true
        });
        for (const file of response.data.files || []) {
          if (file.mimeType === 'application/vnd.google-apps.folder') await listFolder(file.id, depth + 1);
          else if (String(file.mimeType || '').startsWith('image/')) photos.push({ id: file.id, name: file.name, mimeType: file.mimeType, modifiedTime: file.modifiedTime || '' });
        }
        pageToken = response.data.nextPageToken;
      } while (pageToken);
    };
    await listFolder(PUBLIC_TEAM_PHOTO_FOLDER_ID);
    publicTeamPhotoCache = { expiresAt: Date.now() + 5 * 60 * 1000, photos, byId: new Map(photos.map(photo => [photo.id, photo])) };
    return publicTeamPhotoCache;
  })();
  try { return await publicTeamPhotoLoading; }
  finally { publicTeamPhotoLoading = null; }
}

exports.getPublicTeamPhotos = async (_req, res) => {
  try {
    const { photos } = await getPublicTeamPhotoFiles();
    res.json({ success: true, photos: photos.map(photo => ({ ...photo, imageUrl: `/api/public/team-photos/${encodeURIComponent(photo.id)}` })) });
  } catch (err) {
    console.error('Error reading team profile photos from Drive:', err.message);
    res.status(503).json({ success: false, photos: [], message: 'Team profile photos are temporarily unavailable.' });
  }
};

exports.streamPublicTeamPhoto = async (req, res) => {
  try {
    const fileId = String(req.params.fileId || '');
    let photo;
    if (PUBLIC_TEAM_PHOTO_FILE_IDS.has(fileId)) {
      const metadata = await drive.files.get({ fileId, fields: 'id,mimeType', supportsAllDrives: true });
      if (!String(metadata.data.mimeType || '').startsWith('image/')) return res.status(404).end();
      photo = { id: fileId, mimeType: metadata.data.mimeType };
    } else {
      const { byId } = await getPublicTeamPhotoFiles();
      photo = byId.get(fileId);
    }
    if (!photo) return res.status(404).end();
    const response = await drive.files.get({ fileId: photo.id, alt: 'media', supportsAllDrives: true }, { responseType: 'stream' });
    res.set('Content-Type', photo.mimeType);
    res.set('Cache-Control', 'public, max-age=3600');
    response.data.on('error', error => {
      console.error('Error streaming team profile photo:', error.message);
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    response.data.pipe(res);
  } catch (err) {
    console.error('Error opening team profile photo:', err.message);
    res.status(502).end();
  }
};

const PUBLIC_MAGAZINE_FOLDER_ID = '151HVXrNa_lBwY9sLzA_j3pca4Otdw-5R';
let publicMagazineCache = { expiresAt: 0, magazines: [] };
let publicMagazineLoading = null;

async function getPublicMagazineFiles() {
  if (publicMagazineCache.expiresAt > Date.now()) return publicMagazineCache.magazines;
  if (publicMagazineLoading) return publicMagazineLoading;

  publicMagazineLoading = (async () => {
    const magazines = [];
    let pageToken;
    do {
      const response = await drive.files.list({
        q: `'${PUBLIC_MAGAZINE_FOLDER_ID}' in parents and trashed = false`,
        pageSize: 250,
        pageToken,
        orderBy: 'modifiedTime desc',
        fields: 'nextPageToken,files(id,name,mimeType,modifiedTime,webViewLink)',
        supportsAllDrives: true,
        includeItemsFromAllDrives: true
      });
      for (const file of response.data.files || []) {
        if (file.mimeType === 'application/pdf' || /\.pdf$/i.test(file.name || '')) magazines.push(file);
      }
      pageToken = response.data.nextPageToken;
    } while (pageToken);

    publicMagazineCache = { expiresAt: Date.now() + 5 * 60 * 1000, magazines };
    return magazines;
  })();

  try {
    return await publicMagazineLoading;
  } finally {
    publicMagazineLoading = null;
  }
}

exports.getPublicMagazines = async (_req, res) => {
  try {
    const magazines = await getPublicMagazineFiles();
    res.json({
      success: true,
      magazines: magazines.map(file => ({
        id: file.id,
        name: file.name,
        modifiedTime: file.modifiedTime || '',
        thumbnailUrl: `https://drive.google.com/thumbnail?id=${encodeURIComponent(file.id)}&sz=w640`,
        webViewUrl: file.webViewLink || `https://drive.google.com/file/d/${encodeURIComponent(file.id)}/view?usp=sharing`
      }))
    });
  } catch (err) {
    console.error('Error reading IZIAR magazine PDFs from Drive:', err.message);
    res.status(503).json({ success: false, magazines: [], message: 'IZIAR magazine editions are temporarily unavailable.' });
  }
};

exports.getClientById = (req, res) => {
  const targetRow = Number(req.params.id);
  if (!Number.isSafeInteger(targetRow) || targetRow < 2) return res.status(404).json({ success: false, message: 'Client not found' });
  const clients = getCache()?.clients;
  if (!Array.isArray(clients)) return res.status(503).json({ success: false, message: 'Client records are still loading. Please retry shortly.' });
  const row = clients.find(r => Number(r.rowNumber) === targetRow);
  if (!row) return res.status(404).json({ success: false, message: "Client not found" });
  if (!canManageClientRow(req.portalUser, row)) return res.status(404).json({ success: false, message: 'Client not found' });

  res.json({ success: true, client: { 
    rowNumber: row.rowNumber, 
    companyName: getExactValByHeader(row, ['companyname', 'company']) || 'Unknown',
    email: getExactValByHeader(row, ['companymailid', 'companyemail', 'companymail', 'companyemailid']) || '',
    contactPerson: getExactValByHeader(row, ['companycontactperson', 'contactperson']) || '',
    contact: getExactValByHeader(row, ['companycontact', 'contactnumber', 'phone']) || '',
    logo: getExactValByHeader(row, ['companylogo', 'logo']) || '',
    documentStatus: getValByHeader(row, ['documentstatus', 'docstatus']) || 'Pending' 
  }});
};

const LEGACY_MOU_TOKEN_HASH_HEADER = 'MOU Signing Token Hash';
const MOU_TOKEN_EXPIRY_HEADER = 'MOU Signing Expires At';
const MOU_SIGNING_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const hashLegacyMouSigningToken = token => createHash('sha256').update(String(token || '')).digest('hex');
const deriveMouSigningKey = secret => createHash('sha256').update('IPCS:MOU:LINK:V2\0').update(String(secret)).digest();
const getMouSigningKeys = () => {
  const privateKey = String(process.env.GOOGLE_PRIVATE_KEY || '');
  const secretVariants = [
    process.env.MOU_SIGNING_SECRET,
    process.env.MOU_SIGNING_SECRET_PREVIOUS,
    privateKey.replace(/\\n/g, '\n'),
    privateKey
  ].map(value => String(value || '')).filter(Boolean);
  if (!secretVariants.length) throw new Error('Configure MOU_SIGNING_SECRET to sign MOU links.');
  const uniqueSecrets = [...new Set(secretVariants)];
  return uniqueSecrets.map(deriveMouSigningKey);
};
const getMouSigningKey = () => getMouSigningKeys()[0];
const createMouSigningId = rowNumber => {
  const nonce = randomBytes(16).toString('base64url');
  const payload = `${Number(rowNumber)}.${nonce}`;
  const signature = createHmac('sha256', getMouSigningKey()).update(payload).digest('base64url');
  // New company-facing links use a neutral token prefix; the validator below
  // continues accepting previously issued MOU-prefixed links.
  return `IPCS-${Number(rowNumber)}-${nonce}-${signature}`;
};

const getMouSigningApiOrigin = req => {
  const configuredHosts = new Set([
    'api-talenzo.ipcsglobal.info',
    'api-placement.ipcsglobal.info',
    'api-placement.ipcstalenzo.com',
    'ipcs-tpo-portal-u0l6.onrender.com',
    ...String(process.env.MOU_SIGNING_API_HOSTS || '').split(',')
  ].map(host => String(host || '').trim().toLowerCase()).filter(Boolean));
  const candidateBases = [
    req.body?.mouApiBase,
    process.env.MOU_SIGNING_API_BASE,
    `https://${String(req.hostname || '').trim()}`
  ];
  for (const candidateBase of candidateBases) {
    try {
      const parsed = new URL(String(candidateBase || '').trim());
      if (parsed.protocol === 'https:' && configuredHosts.has(parsed.hostname.toLowerCase())) return parsed.origin;
    } catch { /* Ignore invalid candidates and try the next trusted source. */ }
  }
  return '';
};

const getMouSigningFrontendOrigin = () => {
  const allowedHosts = new Set(['ipcs-tpo-portal.vercel.app', 'talenzo.ipcsglobal.info']);
  const candidate = String(process.env.MOU_SIGNING_FRONTEND_BASE || 'https://ipcs-tpo-portal.vercel.app').trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' && allowedHosts.has(parsed.hostname.toLowerCase())) return parsed.origin;
  } catch { /* Use the known Vercel portal when the optional origin is invalid. */ }
  return 'https://ipcs-tpo-portal.vercel.app';
};

const findClientByMouToken = async (sheet, token) => {
  const cleanToken = String(token || '').trim();
  const isLegacyToken = /^[a-f0-9]{64}$/i.test(cleanToken);
  const signedMatch = cleanToken.match(/^(?:IPCS|MOU)-(\d+)-([A-Za-z0-9_-]{22})-([A-Za-z0-9_-]{43})$/);

  if (signedMatch) {
    const rowNumber = Number(signedMatch[1]);
    if (!Number.isSafeInteger(rowNumber) || rowNumber < 2) return null;
    const payload = `${rowNumber}.${signedMatch[2]}`;
    const suppliedSignature = Buffer.from(signedMatch[3]);
    const signatureIsValid = getMouSigningKeys().some(signingKey => {
      const expectedSignature = Buffer.from(createHmac('sha256', signingKey).update(payload).digest('base64url'));
      return suppliedSignature.length === expectedSignature.length && timingSafeEqual(suppliedSignature, expectedSignature);
    });
    await sheet.loadHeaderRow();
    const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const tokenHashHeader = (sheet.headerValues || []).find(header => normalized(header) === normalized(LEGACY_MOU_TOKEN_HASH_HEADER));
    const expiryHeader = (sheet.headerValues || []).find(header => normalized(header) === normalized(MOU_TOKEN_EXPIRY_HEADER));
    const tokenHash = hashLegacyMouSigningToken(cleanToken);
    let row = null;
    if (signatureIsValid) {
      const rows = await sheet.getRows({ offset: rowNumber - 2, limit: 1 });
      const candidate = rows.find(item => Number(item.rowNumber) === rowNumber) || null;
      // The durable token hash lets older links keep working if rows were
      // inserted/reordered after the link was issued.
      if (candidate && (!tokenHashHeader || String(candidate.get(tokenHashHeader) || '').trim().toLowerCase() === tokenHash)) row = candidate;
    } else {
      console.warn(`[MOU] Signing token signature did not match configured keys for Clients row ${rowNumber}; checking its stored one-time hash for compatibility with key rotation.`);
    }
    if (!row && tokenHashHeader) {
      const rows = await sheet.getRows();
      row = rows.find(item => String(item.get(tokenHashHeader) || '').trim().toLowerCase() === tokenHash) || null;
    }
    if (!row) return null;
    if (row) {
      const storedHash = String(tokenHashHeader ? row.get(tokenHashHeader) || '' : '').trim().toLowerCase();
      if (storedHash) {
        if (!/^[a-f0-9]{64}$/.test(storedHash)) return null;
        const actualHash = Buffer.from(storedHash, 'hex');
        const suppliedHash = Buffer.from(hashLegacyMouSigningToken(cleanToken), 'hex');
        if (actualHash.length !== suppliedHash.length || !timingSafeEqual(actualHash, suppliedHash)) return null;
      }
      const expiresAt = String(expiryHeader ? row.get(expiryHeader) || '' : '').trim();
      if (expiresAt && (!Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) return null;
    }
    return row;
  }

  // Keep already emailed links working while new requests use signed row IDs.
  // This read-only legacy path can be removed after all old pending links expire.
  const isLegacyMouId = /^MOU-[A-Za-z0-9_-]{24}$/.test(cleanToken);
  if (!isLegacyToken && !isLegacyMouId) return null;
  const canonicalToken = isLegacyToken ? cleanToken.toLowerCase() : cleanToken;

  await sheet.loadHeaderRow();
  const tokenHash = Buffer.from(hashLegacyMouSigningToken(canonicalToken), 'hex');
  const tokenHeader = (sheet.headerValues || []).find(header =>
    String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '') === LEGACY_MOU_TOKEN_HASH_HEADER.toLowerCase().replace(/[^a-z0-9]/g, '')
  );
  if (!tokenHeader) return null;

  const rows = await sheet.getRows();
  return rows.find(row => {
    const storedHash = String(row.get(tokenHeader) || '').trim().toLowerCase();
    if (!/^[a-f0-9]{64}$/.test(storedHash)) return false;
    const storedBuffer = Buffer.from(storedHash, 'hex');
    return storedBuffer.length === tokenHash.length && timingSafeEqual(storedBuffer, tokenHash);
  }) || null;
};

exports.getMouByToken = async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await loadDocInfo();
    const sheet = doc.sheetsByTitle['Clients'];
    if (!sheet) return res.status(503).json({ success: false, message: 'The agreement register is unavailable.' });
    const row = await findClientByMouToken(sheet, req.params.token);
    if (!row) return res.status(404).json({ success: false, message: 'This signing link is invalid or has been replaced. Please ask IPCS to send a new MOU request.' });

    return res.json({ success: true, client: {
      companyName: getValByHeader(row, ['companyname', 'company']) || 'Unknown',
      email: getExactValByHeader(row, ['companymailid', 'companyemail', 'companymail', 'companyemailid']) || '',
      contactPerson: getValByHeader(row, ['companycontactperson', 'contactperson', 'person']) || '',
      logo: getValByHeader(row, ['companylogo', 'logo']) || '',
      documentStatus: getValByHeader(row, ['documentstatus', 'docstatus']) || 'Pending'
    }});
  } catch (error) {
    console.error('MOU link lookup failed:', error.message);
    return res.status(503).json({ success: false, message: 'Agreement details are temporarily unavailable. Please try again later.' });
  }
};

exports.updateClient = async (req, res) => {
  const { rowNumber, companyName, website, email, phone, location, contactPerson } = req.body;
  const existingLogo = req.body.logo || '';
  try {
    if (companyName !== undefined && !String(companyName).trim()) return res.status(400).json({ success: false, message: 'Company name cannot be empty.' });
    let logoLink = existingLogo;
    if (req.file) { logoLink = await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS); }
    
    await loadDocInfo();
    const sheet = doc.sheetsByTitle["Clients"];
    if (!sheet) return res.status(503).json({ success: false, message: 'Client register is unavailable.' });
    const numericRow = Number(rowNumber);
    if (!Number.isInteger(numericRow) || numericRow < 2) return res.status(400).json({ success: false, message: 'A valid client record is required.' });
    const rows = await sheet.getRows({ offset: numericRow - 2, limit: 1 });
    
    if (rows.length > 0) {
      if (!canManageClientRow(req.portalUser, rows[0])) return res.status(403).json({ success: false, message: 'You cannot edit this client record.' });
      const headers = sheet.headerValues;
      const updateObj = {};
      
      const getSafeH = searchStrs => {
        const aliases = searchStrs.map(normalizePlacementHeader);
        return headers.find(header => aliases.includes(normalizePlacementHeader(header))) || null;
      };
      
      const hCompanyName = getSafeH(['companyname', 'company']); if(hCompanyName && companyName !== undefined) updateObj[hCompanyName] = String(companyName).trim();
      const hWebsite = getSafeH(['companywebsite', 'website']); if(hWebsite && website !== undefined) updateObj[hWebsite] = String(website).trim();
      const hEmail = getSafeH(['companymailid', 'companyemail', 'companymail', 'companyemailid']);
      if (email !== undefined && !hEmail) return res.status(500).json({ success: false, message: 'The Clients table is missing its Company Mail ID column. No changes were saved.' });
      if (hEmail && email !== undefined) updateObj[hEmail] = email;
      const hPhone = getSafeH(['companycontact', 'contactnumber', 'contact', 'phone']); if(hPhone && phone !== undefined) updateObj[hPhone] = phone;
      const hLoc = getSafeH(['companylocation', 'location']); if(hLoc && location !== undefined) updateObj[hLoc] = location;
      const hPerson = getSafeH(['companycontactperson', 'contactperson', 'person']); if(hPerson && contactPerson !== undefined) updateObj[hPerson] = contactPerson;
      const hLogo = getSafeH(['companylogo', 'logo']); if(hLogo && logoLink) updateObj[hLogo] = logoLink;

      if (Object.keys(updateObj).length === 0) return res.status(400).json({ success: false, message: 'No editable client columns were found in the Clients sheet.' });
      const originalValues = typeof rows[0].toObject === 'function' ? rows[0].toObject() : { ...rows[0] };
      rows[0].assign(updateObj);
      await rows[0].save();

      // MySQL sheet-table writes can match zero rows without throwing (for
      // example, if a row moved between the cached listing and this save).
      // Read the exact source row back before reporting success.
      const [persistedRow] = await sheet.getRows({ offset: numericRow - 2, limit: 1 });
      if (!persistedRow) return res.status(409).json({ success: false, message: 'The client changed before it could be confirmed. Refresh the client list and try again.' });
      const persistedValues = typeof persistedRow.toObject === 'function' ? persistedRow.toObject() : persistedRow;
      const mismatchedFields = [
        ...Object.entries(updateObj).filter(([header, value]) => (
          String(persistedValues?.[header] ?? '') !== String(value ?? '')
        )),
        ...Object.entries(originalValues).filter(([header, value]) => (
          !Object.hasOwn(updateObj, header)
          && String(persistedValues?.[header] ?? '') !== String(value ?? '')
        )),
      ];
      if (mismatchedFields.length) {
        return res.status(409).json({ success: false, message: 'MySQL did not confirm the client changes. Refresh the client list and try again.' });
      }

      // Keep the shared cache coherent immediately. If a background refresh
      // cannot read Clients, the next cache pass will preserve these verified
      // values instead of restoring the older row.
      const cachedClient = getCache()?.clients?.find(row => Number(row.rowNumber) === numericRow);
      const cachedHeaders = cachedClient?._worksheet?.headerValues || headers;
      for (const [header, value] of Object.entries(updateObj)) {
        const columnIndex = cachedHeaders.indexOf(header);
        if (columnIndex >= 0 && Array.isArray(cachedClient?._rawData)) {
          cachedClient._rawData[columnIndex] = persistedValues?.[header] ?? value;
        }
      }
      void refreshCache();
      return res.json({ success: true, logoLink });
    } else { 
      res.status(404).json({ success: false, message: "Row not found." }); 
    }
  } catch (error) { 
    res.status(500).json({ success: false, message: error.message }); 
  }
};

exports.uploadSignedClientMou = async (req, res) => {
  const rowNumber = Number(req.body?.rowNumber);
  const signedMou = req.file;
  try {
    if (!Number.isSafeInteger(rowNumber) || rowNumber < 2) {
      return res.status(400).json({ success: false, message: 'A valid company record is required.' });
    }
    if (!signedMou) return res.status(400).json({ success: false, message: 'Choose the signed MOU PDF to upload.' });
    if (!signedMou.buffer?.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
      return res.status(415).json({ success: false, message: 'The signed MOU must be a valid PDF file.' });
    }

    await loadDocInfo();
    const sheet = doc.sheetsByTitle['Clients'];
    if (!sheet) return res.status(503).json({ success: false, message: 'Client register is unavailable.' });
    await sheet.loadHeaderRow();
    const headers = sheet.headerValues || [];
    const findHeader = aliases => {
      const normalizedAliases = aliases.map(normalizePlacementHeader);
      return headers.find(header => normalizedAliases.includes(normalizePlacementHeader(header))) || null;
    };
    const mouHeader = findHeader(['mou', 'moulink']);
    const statusHeader = findHeader(['documentstatus', 'docstatus']);
    if (!mouHeader || !statusHeader) {
      return res.status(500).json({ success: false, message: 'The Clients table is missing its MOU link or document status column. No file was uploaded.' });
    }

    const [clientRow] = await sheet.getRows({ offset: rowNumber - 2, limit: 1 });
    if (!clientRow || Number(clientRow.rowNumber) !== rowNumber) {
      return res.status(404).json({ success: false, message: 'Company record not found. Refresh the partner list and try again.' });
    }
    if (!canManageClientRow(req.portalUser, clientRow)) {
      return res.status(403).json({ success: false, message: 'You cannot upload an MOU for this company.' });
    }

    const companyName = getValByHeader(clientRow, ['companyname', 'company']) || 'Hiring_Partner';
    const safeCompanyName = companyName.replace(/[\\/:*?"<>|\r\n]+/g, '_').trim().slice(0, 100) || 'Hiring_Partner';
    const driveFile = {
      ...signedMou,
      originalname: `${safeCompanyName}_Signed_MOU.pdf`,
      mimetype: 'application/pdf'
    };
    const mouLink = await uploadToDrive(driveFile, FOLDER_MOU_CERTIFICATES);
    let parsedUrl;
    try { parsedUrl = new URL(mouLink); } catch {
      return res.status(502).json({ success: false, message: 'The MOU upload returned an invalid file link.' });
    }
    if (parsedUrl.protocol !== 'https:' || !['drive.google.com', 'docs.google.com'].includes(parsedUrl.hostname.toLowerCase())) {
      return res.status(502).json({ success: false, message: 'The MOU upload returned an untrusted file link.' });
    }

    const updateObj = { [mouHeader]: mouLink, [statusHeader]: 'Completed' };
    clientRow.assign(updateObj);
    await clientRow.save();
    const [persistedRow] = await sheet.getRows({ offset: rowNumber - 2, limit: 1 });
    const persistedValues = persistedRow && (typeof persistedRow.toObject === 'function' ? persistedRow.toObject() : persistedRow);
    if (!persistedRow || String(persistedValues?.[mouHeader] || '') !== mouLink || String(persistedValues?.[statusHeader] || '').toLowerCase() !== 'completed') {
      return res.status(409).json({ success: false, message: 'The signed file was uploaded, but MySQL did not confirm the company record update. Refresh the record before trying again.' });
    }

    const cachedClient = getCache()?.clients?.find(row => Number(row.rowNumber) === rowNumber);
    const cachedHeaders = cachedClient?._worksheet?.headerValues || headers;
    for (const [header, value] of Object.entries(updateObj)) {
      const columnIndex = cachedHeaders.indexOf(header);
      if (columnIndex >= 0 && Array.isArray(cachedClient?._rawData)) cachedClient._rawData[columnIndex] = persistedValues?.[header] ?? value;
    }
    void refreshCache();
    return res.json({ success: true, rowNumber, companyName, mouLink, documentStatus: 'Completed' });
  } catch (error) {
    console.error('Manual signed MOU upload failed:', error.message);
    return res.status(500).json({ success: false, message: error.message || 'The signed MOU could not be saved.' });
  }
};

exports.requestMou = async (req, res) => {
  const rowNumber = Number(req.body?.rowNumber);
  try {
    if (!Number.isInteger(rowNumber) || rowNumber < 2) return res.status(400).json({ success: false, message: 'A valid client record is required.' });
    await loadDocInfo();
    const sheet = doc.sheetsByTitle['Clients'];
    if (!sheet) return res.status(503).json({ success: false, message: 'Client register is unavailable.' });
    await sheet.loadHeaderRow();
    let headers = [...(sheet.headerValues || [])];
    const normalizeHeader = header => String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    let mailStatusHeader = headers.find(header => normalizeHeader(header) === 'mailstatus');
    const normalizedNames = headers.map(normalizeHeader);
    const missingHeaders = [
      ...(!mailStatusHeader ? ['Mail Status'] : []),
      ...(!normalizedNames.includes(normalizeHeader(LEGACY_MOU_TOKEN_HASH_HEADER)) ? [LEGACY_MOU_TOKEN_HASH_HEADER] : []),
      ...(!normalizedNames.includes(normalizeHeader(MOU_TOKEN_EXPIRY_HEADER)) ? [MOU_TOKEN_EXPIRY_HEADER] : [])
    ];
    if (missingHeaders.length) {
      const requiredColumnCount = headers.length + missingHeaders.length;
      const currentColumnCount = Number(sheet.columnCount) || 0;
      if (currentColumnCount < requiredColumnCount) {
        await sheet.resize({ columnCount: requiredColumnCount });
      }
      await sheet.setHeaderRow([...headers, ...missingHeaders]);
      await sheet.loadHeaderRow();
      headers = [...(sheet.headerValues || [])];
      mailStatusHeader = headers.find(header => normalizeHeader(header) === 'mailstatus');
    }
    if (!mailStatusHeader) return res.status(500).json({ success: false, message: 'The Clients sheet is missing the Mail Status column.' });
    const tokenHashHeader = headers.find(header => normalizeHeader(header) === normalizeHeader(LEGACY_MOU_TOKEN_HASH_HEADER));
    const tokenExpiryHeader = headers.find(header => normalizeHeader(header) === normalizeHeader(MOU_TOKEN_EXPIRY_HEADER));
    if (!tokenHashHeader || !tokenExpiryHeader) return res.status(500).json({ success: false, message: 'The Clients sheet is missing MOU signing security columns.' });
    const rows = await sheet.getRows({ offset: rowNumber - 2, limit: 1 });
    if (!rows.length || Number(rows[0].rowNumber) !== rowNumber) return res.status(404).json({ success: false, message: 'Client record was not found.' });
    const clientRow = rows[0];
    if (!canManageClientRow(req.portalUser, clientRow)) return res.status(403).json({ success: false, message: 'You cannot send an MOU for this client.' });
    const companyEmail = getExactValByHeader(clientRow, ['companymailid', 'companyemail', 'companymail', 'companyemailid']);
    const companyName = getValByHeader(clientRow, ['companyname', 'company']);
    if (!companyEmail || !companyName) return res.status(400).json({ success: false, message: 'This client needs a company name and email before an MOU can be sent.' });
    const signingToken = createMouSigningId(rowNumber);
    const signingExpiresAt = new Date(Date.now() + MOU_SIGNING_TTL_MS).toISOString();
    const signingReference = `IPCS-${rowNumber}`;
    clientRow.assign({
      [mailStatusHeader]: 'Sending',
      [tokenHashHeader]: hashLegacyMouSigningToken(signingToken),
      [tokenExpiryHeader]: signingExpiresAt
    });
    await clientRow.save();
    const signingApiOrigin = getMouSigningApiOrigin(req);
    const signingApiQuery = signingApiOrigin ? `?api=${encodeURIComponent(signingApiOrigin)}` : '';
    const signingLink = `${getMouSigningFrontendOrigin()}/sign-certificate/${encodeURIComponent(signingToken)}${signingApiQuery}`;
    console.info(`[MOU] Issued signing link for Clients row ${rowNumber}; lookup API: ${signingApiOrigin || 'portal default API'}.`);
    const safeCompanyName = escapeCorporateInquiryHtml(companyName);
    const mailOptions = {
      from: `"IPCS Placement Portal" <${process.env.EMAIL_USER}>`, to: companyEmail,
      subject: `Action Required: IPCS Global Hiring Partnership Confirmation With ${companyName.replace(/[\r\n]+/g, ' ').slice(0, 100)} [Ref: ${signingReference}]`,
      html: `<div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;"><div style="background-color: #0f1523; padding: 20px; text-align: center; border-bottom: 4px solid #8b5cf6;"><h2 style="color: #ffffff; margin: 0;">IPCS HIRING PARTNERSHIP</h2></div><div style="padding: 30px;"><p>Dear ${safeCompanyName} Team,</p><p>We are thrilled to welcome you as a Preferred Hiring Partner with IPCS Global!</p><p>To finalize our association, please review and digitally sign your Confirmation of Hiring Partnership by clicking the secure button below. You will be able to upload your company logo and authorized signature directly on the document.</p><p style="font-size: 13px; color: #64748b;">Reference: <strong>${signingReference}</strong></p><div style="text-align: center; margin: 40px 0;"><a href="${signingLink}" style="background-color: #10b981; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 6px; font-size: 16px;">Review &amp; Sign</a></div><p style="font-size: 13px; color: #64748b;">If the button does not work, <a href="${signingLink}" style="color: #0369a1; font-weight: bold;">open your secure signing page</a>.</p></div></div>`
    };
    try {
      const mailResult = await sendMailAndLog(mailOptions, {
        name: companyName,
        email: companyEmail,
        type: 'MOU Request',
        category: 'company',
        portalUser: req.portalUser,
        queueContext: {
          sheetName: 'Clients', rowNumber: clientRow.rowNumber,
          statusHeader: mailStatusHeader,
          statusValues: { SENT: 'Request Sent', FAILED: 'Failed' }
        }
      });
      if (mailResult?.queued) {
        clientRow.assign({ [mailStatusHeader]: 'Request Queued' });
        await clientRow.save();
        refreshCache();
        return res.json({ success: true, mailSent: false, mailQueued: true, statusUpdated: true, queueId: mailResult.queueId });
      }
    } catch (mailError) {
      try {
        clientRow.assign({ [mailStatusHeader]: 'Failed' });
        await clientRow.save();
      } catch (statusError) {
        console.error('Could not save failed MOU mail status:', statusError.message);
      }
      throw mailError;
    }

    try {
      clientRow.assign({ [mailStatusHeader]: 'Request Sent' });
      await clientRow.save();
      refreshCache();
      return res.json({ success: true, mailSent: true, statusUpdated: true });
    } catch (statusError) {
      console.error('MOU email was sent, but its sheet status could not be updated:', statusError.message);
      refreshCache();
      return res.json({ success: true, mailSent: true, statusUpdated: false, message: 'The email was sent, but the sheet status could not be updated. Check the client email before resending.' });
    }
  } catch (error) {
    console.error('MOU request failed:', error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.submitMou = async (req, res) => {
  try {
    const signingToken = String(req.body?.signingToken || '').trim();
    await loadDocInfo();
    const sheet = doc.sheetsByTitle['Clients'];
    if (!sheet) return res.status(503).json({ success: false, message: 'Client register is unavailable.' });
    const clientRow = await findClientByMouToken(sheet, signingToken);
    if (!clientRow) return res.status(404).json({ success: false, message: 'This signing link is invalid or has been replaced. Please ask IPCS to send a new MOU request.' });
    if ((getValByHeader(clientRow, ['documentstatus', 'docstatus']) || '').trim().toLowerCase() === 'completed') {
      // Signing is idempotent: browsers may retry after a successful save when
      // the completion response was lost. Report the saved state as success and
      // do not upload the PDF or send a second completion email.
      return res.json({ success: true, alreadyCompleted: true, emailSent: false, message: 'This agreement has already been signed and saved.' });
    }

    const uploadedFiles = Object.values(req.files || {}).flat();
    const certFile = uploadedFiles.find(f => f.fieldname === 'certificatePdf');
    const logoFile = uploadedFiles.find(f => f.fieldname === 'logoFile');
    if (!certFile) return res.status(400).json({ success: false, message: "PDF missing" });
    if (!certFile.buffer?.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
      return res.status(415).json({ success: false, message: 'The agreement file must be a valid PDF.' });
    }
    if (logoFile && !(
      logoFile.buffer?.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      || logoFile.buffer?.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
      || logoFile.buffer?.subarray(0, 4).toString('ascii') === 'RIFF' && logoFile.buffer?.subarray(8, 12).toString('ascii') === 'WEBP'
    )) return res.status(415).json({ success: false, message: 'The company logo must be a valid PNG, JPEG, or WebP image.' });

    const companyName = getValByHeader(clientRow, ['companyname', 'company']) || 'Hiring Partner';
    const companyEmail = getExactValByHeader(clientRow, ['companymailid', 'companyemail', 'companymail', 'companyemailid']) || '';
    const tpoName = getValByHeader(clientRow, ['placementofficer', 'tponame']);
    const tpoEmail = getTpoEmailByName(tpoName);

    const pdfLink = await uploadToDrive(certFile, FOLDER_MOU_CERTIFICATES);
    let parsedPdfUrl;
    try { parsedPdfUrl = new URL(pdfLink); } catch { return res.status(502).json({ success: false, message: 'The agreement upload returned an invalid file link.' }); }
    if (parsedPdfUrl.protocol !== 'https:' || !['drive.google.com', 'docs.google.com'].includes(parsedPdfUrl.hostname.toLowerCase())) {
      return res.status(502).json({ success: false, message: 'The agreement upload returned an untrusted file link.' });
    }
    let logoLink = null;
    if (logoFile) { logoLink = await uploadToDrive(logoFile, FOLDER_CLIENT_LOGOS); }

    const headers = sheet.headerValues;
    const updateObj = {};
      
    const getSafeH = searchStrs => {
      for (const search of searchStrs) {
        const clean = search.toLowerCase().replace(/\s/g, '');
        const exact = headers.find(header => header.toLowerCase().replace(/\s/g, '') === clean);
        if (exact) return exact;
      }
      for (const search of searchStrs) {
        const clean = search.toLowerCase().replace(/\s/g, '');
        const partial = headers.find(header => header.toLowerCase().replace(/\s/g, '').includes(clean));
        if (partial) return partial;
      }
      return null;
    };

    const hDocStat = getSafeH(['documentstatus', 'docstatus']); if(hDocStat) updateObj[hDocStat] = 'Completed';
    const hMou = getSafeH(['mou', 'moulink']); if(hMou) updateObj[hMou] = pdfLink;
    const hLogo = getSafeH(['companylogo', 'logo']); if(hLogo && logoLink) updateObj[hLogo] = logoLink;
    const hMailStatus = getSafeH(['mailstatus']); if(hMailStatus) updateObj[hMailStatus] = 'Completion Email Pending';
    const hTokenHash = getSafeH([LEGACY_MOU_TOKEN_HASH_HEADER]); if(hTokenHash) updateObj[hTokenHash] = '';
    const hTokenExpiry = getSafeH([MOU_TOKEN_EXPIRY_HEADER]); if(hTokenExpiry) updateObj[hTokenExpiry] = '';
    clientRow.assign(updateObj);
    await clientRow.save();

    const zonalManagerEmail = 'giftyipcsglobal@gmail.com';
    const refId = Math.floor(10000 + Math.random() * 90000); 
    const safeCompanyName = escapeCorporateInquiryHtml(companyName);
    const safePdfLink = escapeCorporateInquiryHtml(pdfLink);
    const safeAttachmentName = `${companyName.replace(/[\\/:*?"<>|\r\n]+/g, '_').slice(0, 120) || 'Hiring_Partner'}_Agreement.pdf`;
    const mailOptions = {
      from: `"IPCS Placement Portal" <${process.env.EMAIL_USER}>`,
      to: [companyEmail, zonalManagerEmail, tpoEmail].filter(Boolean).join(','),
      subject: `Hiring Partnership Confirmation Completed – ${companyName.replace(/[\r\n]+/g, ' ').slice(0, 100)} [Ref: ${refId}]`,
      html: `
        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #0f1523; padding: 20px; text-align: center; border-bottom: 4px solid #10b981;">
            <h2 style="color: #ffffff; margin: 0; font-size: 22px; letter-spacing: 1px;">PARTNERSHIP CONFIRMED</h2>
          </div>
          <div style="padding: 30px; background-color: #ffffff;">
            <p style="font-size: 16px; margin-top: 0;">Dear <b>${safeCompanyName}</b> Team,</p>
            <p style="font-size: 15px; line-height: 1.6; color: #475569;">The Hiring Partnership Confirmation has been digitally signed and successfully processed. We are incredibly excited to officially partner with you!</p>
            <p style="font-size: 15px; line-height: 1.6; color: #475569;">You can securely view and download your official, countersigned partnership agreement below:</p>
            <div style="text-align: center; margin: 35px 0;">
              <a href="${safePdfLink}" style="background-color: #0284c7; color: white; padding: 14px 28px; text-decoration: none; font-weight: bold; border-radius: 6px; font-size: 16px; display: inline-block;">View Official Agreement</a>
            </div>
            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">
              <p style="margin: 0 0 5px 0;">Regards,</p>
              <p style="margin: 0 0 2px 0; font-weight: bold; color: #0f1523; font-size: 14px;">IPCS Placement Portal</p>
            </div>
          </div>
        </div>
      `,
      attachments: [{ filename: safeAttachmentName, content: certFile.buffer }]
    };
    let emailSent = true;
    let emailQueued = false;
    try {
      const mailResult = await sendMailAndLog(mailOptions, {
        name: companyName,
        email: companyEmail,
        type: 'MOU Completion',
        category: 'company',
        queueContext: {
          sheetName: 'Clients', rowNumber: clientRow.rowNumber,
          statusHeader: hMailStatus || 'Mail Status',
          statusValues: { SENT: 'Completion Email Sent', FAILED: 'Completion Email Failed', REVIEW: 'Completion Email Review' }
        }
      });
      emailQueued = Boolean(mailResult?.queued);
      emailSent = !emailQueued;
      if (hMailStatus) {
        clientRow.set(hMailStatus, emailQueued ? 'Completion Email Queued' : 'Completion Email Sent');
        await clientRow.save();
      }
    } catch (mailError) {
      emailSent = false;
      if (hMailStatus) {
        clientRow.set(hMailStatus, `Completion Email ${mailErrorStatus(mailError)}`);
        await clientRow.save().catch(statusError => console.error('Could not save MOU completion email status:', statusError.message));
      }
      console.error('MOU was saved, but completion email failed:', mailError.message);
    }
    refreshCache();
    res.json({ success: true, pdfLink, emailSent, emailQueued });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// =========================================================
// 🚨 ADMIN USERS & LMS MANAGEMENT
// =========================================================
exports.getAdminUsers = async (req, res) => {
  try {
    if (useMysqlTpoUserManagement()) {
      const [users, availableCourses] = await Promise.all([
        mysqlAdminUsers.listUsers({ month: req.query?.month }),
        mysqlAdminUsers.listAssignableCourses(),
      ]);
      return res.json({ success: true, users, availableCourses });
    }
    // In archive mode, do not use the all-portal snapshot for this directory.
    // A failed large cache refresh can leave Contact/User empty even though
    // their MySQL tables are readable. The focused loader reads these two
    // staff sources directly and keeps its own short-lived cache.
    let cache;
    try {
      cache = usesSheetTables() ? await loadStaffAuthCache() : getCache();
    } catch (error) {
      const detail = String(error?.message || error);
      const message = /max_connections_per_hour/i.test(detail)
        ? 'The staff directory is temporarily unavailable because MySQL has reached its hourly connection limit. No Contact or User records were changed; retry after the database connection allowance resets.'
        : 'The Contact and User directories could not be read from the configured data source. No staff records were changed; check the backend sync and retry.';
      return res.status(503).json({ success: false, message });
    }
    if (!usesSheetTables() && (!cache?.authCacheReady || !cache.authSheetsHealthy?.contacts || !cache.authSheetsHealthy?.users)) {
      return res.status(503).json({ success: false, message: 'The Contact and User directories have not synced successfully yet. No staff records were changed; retry after the directory sync recovers.' });
    }
    // Target rows are refreshed with the shared workbook cache and updated in
    // place by syncTpoStats. Reading the whole sheet for every user-list load
    // was exhausting the Sheets per-user read quota.
    const targetStatsRows = Array.isArray(cache?.tpoStats) ? cache.tpoStats : [];
    let allUsers = [];
    const requestedTargetMonth = String(req.query?.month || '').trim();
    const targetMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedTargetMonth)
      ? requestedTargetMonth
      : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
    const monthForStatsRow = row => {
      const explicitMonth = String(getValByHeader(row, ['reportmonth']) || '').trim();
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(explicitMonth)) return explicitMonth;
      const explicitDate = safeParseDate(explicitMonth);
      if (explicitDate) return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(explicitDate).slice(0, 7);
      const date = safeParseDate(getFirstNonEmptyValByHeader(row, ['timestamp', 'date']));
      return date ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(date).slice(0, 7) : '';
    };
    const monthlyTargetFor = (identities, legacyTarget, role) => {
      if (!isPlacementTrackerTpo({ role })) return { target: '', targetMonth };
      const normalizedIdentities = new Set(identities.map(normalizePlacementText).filter(Boolean));
      const matchingRows = targetStatsRows.filter(stat => normalizedIdentities.has(normalizePlacementText(getValByHeader(stat, ['user', 'tponame', 'placementofficer'])))
        && monthForStatsRow(stat) === targetMonth);
      const rowsWithTarget = matchingRows.filter(stat => String(getValByHeader(stat, ['monthlytarget']) ?? '').trim() !== '');
      const row = rowsWithTarget[rowsWithTarget.length - 1] || matchingRows[matchingRows.length - 1];
      const savedTarget = row ? getValByHeader(row, ['monthlytarget']) : '';
      const currentMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
      return { target: savedTarget || (targetMonth === currentMonth ? legacyTarget || '' : ''), targetMonth };
    };

    // 1. Process Contact Sheet (TPOs)
    if (cache.contacts) {
      cache.contacts.forEach(row => {
        const email = getValByHeader(row, ['email', 'mailid']) || '';
        const name = getValByHeader(row, ['name', 'tponame', 'placementofficer']) || '';
        
        if (email || name) {
          allUsers.push({
            sheet: 'Contact', 
            rowNumber: row.rowNumber, 
            userName: name,
            contact: getValByHeader(row, ['contactnumber', 'phone', 'contact']) || '',
            email: email, 
            loginId: getValByHeader(row, ['loginid', 'username']) || '',
            sittingBranch: getValByHeader(row, ['sittingbranch', 'branch']) || '',
            assignedBranches: getValByHeader(row, ['assignedbranches']) || '',
            role: getValByHeader(row, ['role']) || 'TPO',
            course: 'All Courses', 
            access: 'View & Edit',
            profilePhoto: getValByHeader(row, ['profilephoto', 'profilephotourl', 'profileimageurl', 'photo']) || '',
            empId: getValByHeader(row, ['empid', 'employeeid']) || '',
            linkedIn: getValByHeader(row, ['linkedin', 'linkedinurl', 'linkedinprofile']) || '',
            birthday: getValByHeader(row, ['birthday', 'dob', 'dateofbirth']) || '',
            position: getValByHeader(row, ['position', 'designation']) || '',
            description: getValByHeader(row, ['description', 'descripation', 'bio', 'profiledescription', 'profilebio']) || '',
            status: getValByHeader(row, ['status', 'tpostatus']) || 'Active',
            ...monthlyTargetFor([name, email, getValByHeader(row, ['loginid', 'username']), getValByHeader(row, ['empid', 'employeeid'])], getValByHeader(row, ['targetofthemonth', 'target']), getValByHeader(row, ['role']) || 'TPO')
          });
        }
      });
    }

    // 2. Process User Sheet (GMs, Tech Heads, Branch Managers)
    if (cache.users) {
      cache.users.forEach(row => {
        const email = getValByHeader(row, ['email', 'mailid', 'mail']) || '';
        const name = getValByHeader(row, ['name', 'username']) || '';
        
        if (email || name) {
          allUsers.push({
            sheet: 'User', 
            rowNumber: row.rowNumber, 
            userName: name,
            contact: getValByHeader(row, ['contact_number', 'contactnumber', 'phone']) || '',
            email: email, 
            loginId: getValByHeader(row, ['login_id', 'loginid', 'username']) || '',
            sittingBranch: getValByHeader(row, ['sitting_branch', 'sittingbranch', 'branch']) || '',
            assignedBranches: getValByHeader(row, ['assigned_branches', 'assignedbranches']) || '',
            role: getValByHeader(row, ['role']) || 'Unassigned',
            course: getValByHeader(row, ['assigned_courses', 'assignedcourses', 'course']) || 'All Courses',
            access: getValByHeader(row, ['access_type', 'accesstype', 'access']) || 'View Only',
            profilePhoto: getValByHeader(row, ['profile_photo_url', 'profilephoto']) || '',
            directoryId: getValByHeader(row, ['user_id', 'userid', 'user id']) || '',
            empId: getValByHeader(row, ['empid', 'employeeid']) || '',
            department: getValByHeader(row, ['department']) || '',
            level: getValByHeader(row, ['level']) || '',
            reportsToUserId: getValByHeader(row, ['reports_to_user_id', 'reportstouserid', 'reports to user id']) || '',
            zone: getValByHeader(row, ['zone']) || '',
            region: getValByHeader(row, ['region']) || '',
            territory: getValByHeader(row, ['territory']) || '',
            mailEligible: getValByHeader(row, ['mail_eligible', 'maileligible']) || 'NO',
            linkedIn: getValByHeader(row, ['linkedin', 'linkedinurl', 'linkedinprofile']) || '',
            birthday: getValByHeader(row, ['birthday', 'dob', 'dateofbirth']) || '',
            position: getValByHeader(row, ['position', 'designation']) || '',
            description: getValByHeader(row, ['description', 'descripation', 'bio', 'profiledescription', 'profilebio']) || '',
            status: getValByHeader(row, ['status']) || 'Active',
            createdAt: getValByHeader(row, ['created_at', 'createdat']) || '',
            updatedAt: getValByHeader(row, ['updated_at', 'updatedat']) || '',
            ...monthlyTargetFor([name, email, getValByHeader(row, ['login_id', 'loginid', 'username']), getValByHeader(row, ['emp_id', 'empid', 'employeeid'])], getValByHeader(row, ['targetofthemonth', 'target']), getValByHeader(row, ['role']))
          });
        }
      });
    }

    const availableCourses = [...new Set(allUsers.flatMap(user => String(user.course || '').split(/[,;|\n]+/).map(course => course.trim()))) ]
      .filter(course => course && !/^all courses?$/i.test(course));
    res.json({ success: true, users: allUsers.reverse(), availableCourses });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const invalidatedAccountVersions = new Map();
const invalidateStaffAccountSessions = (email, row = null) => {
  const identity = String(email || '').trim().toLowerCase();
  if (!identity) return;
  invalidatedAccountVersions.set(identity, row ? getAccountVersion(accountAuthState(row)) : null);
};

const targetAssignmentMailRunsInFlight = new Set();
const isValidMonthlyTarget = value => /^\d+$/.test(String(value ?? '').trim())
  && Number.isSafeInteger(Number(value))
  && Number(value) >= 0
  && Number(value) <= 4294967295;
const validateAdminTpoProfile = body => {
  const limits = [
    ['LinkedIn', body?.linkedIn, 500],
    ['Birthday', body?.birthday, 32],
    ['Position', body?.position, 160],
    ['Description', body?.description, 5000]
  ];
  const oversized = limits.find(([, value, max]) => value !== undefined && String(value ?? '').length > max);
  if (oversized) return `${oversized[0]} must be ${oversized[2]} characters or fewer.`;
  if (body?.status !== undefined && !['active', 'inactive'].includes(String(body.status).trim().toLowerCase())) {
    return 'Choose Active or Inactive for the TPO account status.';
  }
  return '';
};

const validateAdminCourseScope = body => {
  if (!isRegionalOrTerritoryTechnicalHead({ role: body?.role })) return '';
  const selected = (Array.isArray(body?.course) ? body.course : String(body?.course || '').split(/[,;|\n]+/))
    .map(value => String(value || '').trim())
    .filter(value => value && !/^(n\/?a|none|all courses?|[—–-])$/i.test(value));
  return selected.length ? '' : 'Select at least one assigned course for a Regional or Territory Technical Head.';
};

const getTargetStatsMonth = row => {
  const explicitMonth = String(getValByHeader(row, ['reportmonth']) || '').trim();
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(explicitMonth)) return explicitMonth;
  const explicitDate = safeParseDate(explicitMonth);
  const timestampDate = explicitDate || safeParseDate(getFirstNonEmptyValByHeader(row, ['timestamp', 'date']));
  return timestampDate
    ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(timestampDate).slice(0, 7)
    : '';
};

const getCachedTpoMonthlyTarget = (identities, month) => {
  const identityKeys = new Set((identities || []).map(normalizePlacementText).filter(Boolean));
  if (!identityKeys.size) return '';
  const matches = (getCache()?.tpoStats || []).filter(row =>
    identityKeys.has(normalizePlacementText(getValByHeader(row, ['user', 'tponame', 'placementofficer'])))
    && getTargetStatsMonth(row) === month
  ).sort((left, right) => Number(left.rowNumber || 0) - Number(right.rowNumber || 0));
  const rowsWithTarget = matches.filter(row => String(getValByHeader(row, ['monthlytarget', 'targetofthemonth', 'target']) ?? '').trim() !== '');
  return String(getValByHeader((rowsWithTarget[rowsWithTarget.length - 1] || matches[matches.length - 1]), ['monthlytarget', 'targetofthemonth', 'target']) ?? '').trim();
};

const sendTpoTargetAssignmentMailIfComplete = async (reportMonth, actorEmail) => {
  if (String(actorEmail || '').trim().toLowerCase() !== 'gifty@ipcsglobal.com') return null;
  const month = String(reportMonth || '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return { status: 'failed', message: 'Choose a valid target month before sending the team summary.' };
  const runKey = `tpo-targets:${month}`;
  if (targetAssignmentMailRunsInFlight.has(runKey)) {
    return { status: 'in_progress', message: 'The target summary for this month is already being prepared.' };
  }
  targetAssignmentMailRunsInFlight.add(runKey);

  try {
    await loadDocInfo();
    const contactSheet = doc.sheetsByTitle.Contact;
    if (!contactSheet) return { status: 'failed', message: 'The Contact sheet is unavailable; the target summary was not sent.' };
    let cache = getCache();
    if (!Array.isArray(cache?.contacts) || !Array.isArray(cache?.tpoStats)) {
      await refreshCache();
      cache = getCache();
    }
    const contacts = Array.isArray(cache?.contacts) ? cache.contacts : [];
    const statsRows = Array.isArray(cache?.tpoStats) ? cache.tpoStats : [];
    if (!contacts.length || !Array.isArray(cache?.tpoStats)) {
      return { status: 'failed', message: 'The TPO and monthly target cache is not ready; the target email was not sent.' };
    }
    const activeRows = contacts.filter(row => String(getValByHeader(row, ['status', 'tpostatus']) || '').trim().toLowerCase() === 'active');
    if (!activeRows.length) return { status: 'waiting', message: 'No active TPOs were found in the Contact sheet, so the target email was not sent.' };

    const tpos = activeRows.map(row => ({
      name: String(getValByHeader(row, ['tponame', 'name', 'placementofficer']) || '').trim(),
      email: String(getValByHeader(row, ['mailid', 'email', 'workemail']) || '').trim(),
      region: String(getValByHeader(row, ['region']) || '').trim(),
      identity: normalizePlacementText(getValByHeader(row, ['tponame', 'name', 'placementofficer']))
    }));
    const incompleteContacts = tpos.filter(tpo => !tpo.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(tpo.email));
    if (incompleteContacts.length) {
      const names = incompleteContacts.map(tpo => tpo.name || 'Unnamed active TPO').join(', ');
      return { status: 'waiting', message: `Fix the name or email for these active Contact sheet rows before sending: ${names}.` };
    }
    const nameCounts = new Map();
    tpos.forEach(tpo => nameCounts.set(tpo.identity, (nameCounts.get(tpo.identity) || 0) + 1));
    const duplicateNames = tpos.filter(tpo => nameCounts.get(tpo.identity) > 1).map(tpo => tpo.name);
    if (duplicateNames.length) {
      return { status: 'waiting', message: `Duplicate active TPO names in the Contact sheet make target matching ambiguous. Resolve these names first: ${[...new Set(duplicateNames)].join(', ')}.` };
    }
    const emailCounts = new Map();
    tpos.forEach(tpo => emailCounts.set(tpo.email.toLowerCase(), (emailCounts.get(tpo.email.toLowerCase()) || 0) + 1));
    const duplicateEmails = [...emailCounts.entries()].filter(([, count]) => count > 1).map(([email]) => email);
    if (duplicateEmails.length) {
      return { status: 'waiting', message: `Duplicate active TPO email address(es) in the Contact sheet must be resolved first: ${duplicateEmails.join(', ')}.` };
    }

    const targetsByName = new Map();
    statsRows.filter(row => getTargetStatsMonth(row) === month).forEach(row => {
      const identity = normalizePlacementText(getValByHeader(row, ['user', 'tponame', 'placementofficer']));
      const target = String(getValByHeader(row, ['monthlytarget', 'targetofthemonth', 'target']) ?? '').trim();
      if (identity && target !== '') targetsByName.set(identity, target);
    });

    const unassigned = tpos.filter(tpo => {
      const target = targetsByName.get(tpo.identity);
      return target === undefined || !isValidMonthlyTarget(target);
    });
    if (unassigned.length) {
      const names = unassigned.map(tpo => tpo.name).join(', ');
      return {
        status: 'waiting',
        message: `Saved. The team email will go out after every active TPO has a whole-number target for ${month}: ${names}.`,
        remaining: unassigned.length
      };
    }

    const monthDate = new Date(`${month}-01T12:00:00+05:30`);
    const monthLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric' }).format(monthDate);
    const mail = buildTpoTargetAssignmentMail({
      monthLabel,
      tpos: tpos.map(tpo => ({ ...tpo, target: Number(targetsByName.get(tpo.identity)) }))
    });
    if (!mail.to.length) {
      return { status: 'waiting', message: 'No active TPO recipient addresses are available for the target email.' };
    }

    const subject = mail.subject;
    const mailType = 'TPO Monthly Target Assignment';
    const mailSheet = doc.sheetsByTitle.Mail;
    if (!mailSheet) return { status: 'failed', message: 'The Mail history sheet is unavailable; the target summary was not sent.' };
    await ensurePlacementHeaders(mailSheet, ['TimeStamp', 'Reciver Name', 'Reciver Mail', 'Mail Type', 'Subject', 'Status']);
    const isHandledStatus = status => /^(success|sent|queued|review|sending)/i.test(String(status || '').trim());
    const previousRows = (await mailSheet.getRows()).filter(row =>
      String(getValByHeader(row, ['mailtype', 'type']) || '').trim().toLowerCase() === mailType.toLowerCase()
      && String(getValByHeader(row, ['subject']) || '').trim() === subject
      && isHandledStatus(getValByHeader(row, ['status']))
    );
    if (previousRows.length) {
      const previousStatus = String(getValByHeader(previousRows[previousRows.length - 1], ['status']) || '').trim();
      const alreadySent = /^(success|sent|queued)/i.test(previousStatus);
      return {
        status: alreadySent ? 'already_sent' : 'in_progress',
        message: alreadySent ? `The ${monthLabel} target email was already sent or queued.` : `The ${monthLabel} target email is already being sent or needs delivery review.`
      };
    }

    const reservation = await mailSheet.addRow({
      TimeStamp: formatIndiaTimestamp(),
      'Reciver Name': 'Active TPO Team',
      'Reciver Mail': [...mail.to, ...mail.cc].join(','),
      'Mail Type': mailType,
      Subject: subject,
      Status: 'Sending'
    });
    await new Promise(resolve => setTimeout(resolve, 800));
    const reservations = (await mailSheet.getRows()).filter(row =>
      String(getValByHeader(row, ['mailtype', 'type']) || '').trim().toLowerCase() === mailType.toLowerCase()
      && String(getValByHeader(row, ['subject']) || '').trim() === subject
      && isHandledStatus(getValByHeader(row, ['status']))
    ).sort((left, right) => Number(left.rowNumber || 0) - Number(right.rowNumber || 0));
    if (!reservations.length || Number(reservations[0].rowNumber) !== Number(reservation.rowNumber)) {
      reservation.assign({ Status: 'Duplicate skipped' });
      await reservation.save().catch(error => console.warn('[TPO TARGET EMAIL] Could not save duplicate reservation status:', error.message));
      return { status: 'already_sent', message: `The ${monthLabel} target email is already reserved by another request.` };
    }

    try {
      const delivery = await sendIPCSMail({
        from: { name: 'IPCS Global Placement Team' },
        to: mail.to.join(','),
        cc: mail.cc.join(','),
        subject: mail.subject,
        text: mail.text,
        html: mail.html
      }, {
        category: 'placement',
        logDetails: { name: 'Active TPO Team', email: [...mail.to, ...mail.cc].join(','), type: mailType }
      });
      const status = delivery?.queued ? `Queued: ${delivery.queueId || 'pending delivery'}` : 'Success';
      reservation.assign({ TimeStamp: formatIndiaTimestamp(), Status: status });
      await reservation.save().catch(error => console.error('[TPO TARGET EMAIL] Delivery accepted but the Mail sheet status could not be updated:', error.message));
      return {
        status: delivery?.queued ? 'queued' : 'sent',
        message: delivery?.queued ? `The ${monthLabel} target email was queued for delivery.` : `The ${monthLabel} target email was sent to all active TPOs.`,
        totalTarget: mail.totalTarget,
        tpoCount: mail.tpoCount
      };
    } catch (error) {
      const needsReview = isMailDeliveryUncertain(error);
      const status = `${needsReview ? 'Review' : 'Failed'}: ${String(error.message || error).slice(0, 500)}`;
      await reservation.assign({ TimeStamp: formatIndiaTimestamp(), Status: status });
      await reservation.save().catch(saveError => console.error('[TPO TARGET EMAIL] Could not save the failed delivery status:', saveError.message));
      console.error(`[TPO TARGET EMAIL] ${monthLabel} target mail ${needsReview ? 'needs review' : 'failed'}:`, error.message);
      return { status: needsReview ? 'review' : 'failed', message: needsReview ? `Delivery outcome is uncertain. Check the Mail log before retrying. ${error.message}` : `Targets were saved, but the email could not be sent. Save a TPO target again to retry. ${error.message}` };
    }
  } catch (error) {
    console.error('[TPO TARGET EMAIL] Could not prepare the monthly target summary:', error.message);
    return { status: 'failed', message: `Targets were saved, but the team email could not be prepared: ${error.message}` };
  } finally {
    targetAssignmentMailRunsInFlight.delete(runKey);
  }
};

const sendMysqlTargetAssignmentMail = async targetMail => {
  if (targetMail?.status !== 'pending_mysql_mail') return targetMail;
  const { tpos = [], ...summary } = targetMail;
  if (String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() !== 'true') {
    return {
      ...summary,
      message: `${targetMail.message} Email delivery is implemented but remains disabled until the local MySQL mail checks are complete.`,
    };
  }
  const month = String(targetMail.month || '').trim();
  // Target rows are already saved before this call. The month is supplied by
  // the request context in the public handlers below.
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return { status: 'failed', message: 'Targets were saved, but the selected month could not be prepared for the team email.' };
  }
  const monthDate = new Date(`${month}-01T12:00:00+05:30`);
  const monthLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', month: 'long', year: 'numeric',
  }).format(monthDate);
  const mail = buildTpoTargetAssignmentMail({ monthLabel, tpos });
  if (!mail.to.length) return { status: 'waiting', message: 'No active TPO email addresses are available for the target summary.' };
  const snapshot = tpos.map(tpo => ({
    id: String(tpo.userId || ''),
    email: String(tpo.email || '').trim().toLowerCase(),
    target: Number(tpo.target),
  })).sort((left, right) => left.id.localeCompare(right.id));
  const idempotencyKey = `tpo-targets:${month}:${createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')}`;
  try {
    const delivery = await sendIPCSMail({
      from: { name: 'IPCS Global Placement Team' },
      to: mail.to.join(','),
      cc: mail.cc.join(','),
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    }, {
      category: 'placement',
      idempotencyKey,
      relatedEntityType: 'placement_target_summary',
      relatedEntityId: month,
      logDetails: { name: 'Active TPO Team', email: [...mail.to, ...mail.cc].join(','), type: 'TPO Monthly Target Assignment' },
    });
    const status = delivery?.queued ? 'queued' : delivery?.deduplicated ? 'already_sent' : 'sent';
    return {
      ...summary,
      status,
      message: status === 'queued'
        ? `The ${monthLabel} target email was queued for delivery.`
        : status === 'already_sent'
          ? `The ${monthLabel} target email was already delivered or queued.`
          : `The ${monthLabel} target email was sent to all active TPOs.`,
      totalTarget: mail.totalTarget,
      tpoCount: mail.tpoCount,
    };
  } catch (error) {
    const needsReview = isMailDeliveryUncertain(error);
    return {
      ...summary,
      status: needsReview ? 'review' : 'failed',
      message: needsReview
        ? `Targets were saved, but email delivery is uncertain. Check the MySQL mail log before retrying. ${error.message}`
        : `Targets were saved, but the team email could not be sent. ${error.message}`,
    };
  }
};

exports.addAdminUser = async (req, res) => {
  try {
    const courseScopeError = validateAdminCourseScope(req.body);
    if (courseScopeError) return res.status(400).json({ success: false, message: courseScopeError });
    if (useMysqlTpoUserManagement()) {
      const { userName, email, target, role } = req.body;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const password = typeof req.body.newPassword === 'string' ? req.body.newPassword : req.body.password;
      if (!String(userName || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Enter the employee name and a valid login email.' });
      }
      if (isPlacementTrackerTpo({ role })) {
        const profileError = validateAdminTpoProfile(req.body);
        if (profileError) return res.status(400).json({ success: false, message: profileError });
      }
      if (String(target ?? '').trim() && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(req.body.targetMonth || '').trim())
        || !isPlacementTrackerTpo({ role }))) {
        return res.status(400).json({ success: false, message: 'Monthly targets require a TPO account and a selected target month.' });
      }
      if (String(target ?? '').trim() && !isValidMonthlyTarget(target)) {
        return res.status(400).json({ success: false, message: 'A monthly placement target must be a whole number of zero or more.' });
      }
      const passwordError = validatePassword(password);
      if (passwordError) return res.status(400).json({ success: false, message: passwordError });
      if (req.portalUser?.accessType !== 'superadmin') {
        return res.status(403).json({ success: false, message: 'Only a Super Admin can manage staff accounts.' });
      }
      const passwordHash = await hashPassword(password);
      const result = await mysqlAdminUsers.saveUser(req.body, { actor: { ...req.portalUser, requestId: req.portalAuditRequestId }, passwordHash });
      const targetMail = await sendMysqlTargetAssignmentMail({ ...result.targetMail, month: req.body.targetMonth });
      return res.json({ success: true, message: 'User added', user: result.user, targetMail });
    }
    const { userName, contact, email, sittingBranch, assignedBranches, role, course, access, empId, target, targetMonth, linkedIn, birthday, position, description, profilePhoto } = req.body;
    const password = typeof req.body.newPassword === 'string' ? req.body.newPassword : req.body.password;
    const cleanEmail = String(email || '').trim().toLowerCase();
    const isTpoAccount = isPlacementTrackerTpo({ role });
    if (isTpoAccount) {
      const profileError = validateAdminTpoProfile(req.body);
      if (profileError) return res.status(400).json({ success: false, message: profileError });
    }
    if (!String(userName || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Enter the employee name and a valid login email.' });
    }
    if (String(target ?? '').trim() && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(targetMonth || '').trim())
      || !isPlacementTrackerTpo({ role }))) {
      return res.status(400).json({ success: false, message: 'Monthly targets require a TPO account and a selected target month.' });
    }
    if (String(target ?? '').trim() && !isValidMonthlyTarget(target)) {
      return res.status(400).json({ success: false, message: 'A monthly placement target must be a whole number of zero or more.' });
    }
    const passwordError = validatePassword(password);
    if (passwordError) return res.status(400).json({ success: false, message: passwordError });
    const cache = getCache();
    if ([...(cache?.contacts || []), ...(cache?.users || [])].some(row => getValByHeader(row, ['email', 'mailid', 'mail']).toLowerCase() === cleanEmail)) {
      return res.status(409).json({ success: false, message: 'An account already uses this email address.' });
    }

    const sheetName = isTpoAccount ? "Contact" : "User";
    const cachedRows = sheetName === 'Contact' ? (cache?.contacts || []) : (cache?.users || []);
    let s = cachedRows[0]?._worksheet || doc.sheetsByTitle[sheetName];
    if (!s) {
      await loadDocInfo();
      s = doc.sheetsByTitle[sheetName];
    }
    if (!s) return res.status(503).json({ success: false, message: `The ${sheetName} account sheet is unavailable.` });
    const h = s.headerValues || [];
    const hashedPassword = await hashPassword(password);

    // Bulletproof Header Finder
    const getSafeH = (searchStrs) => {
      for (let str of searchStrs) {
        const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');
        const exact = h.find(hd => hd.toLowerCase().replace(/[^a-z0-9]/g, '') === clean);
        if (exact) return exact;
      }
      for (let str of searchStrs) {
        const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');
        const partial = h.find(hd => hd.toLowerCase().replace(/[^a-z0-9]/g, '').includes(clean));
        if (partial) return partial;
      }
      return null;
    };

    const newRow = {};

    if (isTpoAccount) {
      const hName = getSafeH(['tponame', 'name']); if(hName) newRow[hName] = userName;
      const hPhone = getSafeH(['contactnumber', 'phone']); if(hPhone) newRow[hPhone] = contact;
      const hEmail = getSafeH(['mailid', 'email']); if(hEmail) newRow[hEmail] = email;
      const hSit = getSafeH(['sittingbranch']); if(hSit) newRow[hSit] = sittingBranch;
      const hAss = getSafeH(['assignedbranches']); if(hAss) newRow[hAss] = assignedBranches;
      const hPass = getSafeH(['password']); if(hPass) newRow[hPass] = hashedPassword;
      const hStatus = getSafeH(['status', 'tpostatus']); if(hStatus) newRow[hStatus] = /^inactive$/i.test(String(req.body.status || '')) ? 'InActive' : 'Active';
      const hLinkedIn = getSafeH(['linkedin', 'linkedinurl', 'linkedinprofile']); if(hLinkedIn && linkedIn !== undefined) newRow[hLinkedIn] = String(linkedIn || '').trim();
      const hBirthday = getSafeH(['birthday', 'dob', 'dateofbirth']); if(hBirthday && birthday !== undefined) newRow[hBirthday] = String(birthday || '').trim();
      const hPosition = getSafeH(['position', 'designation']); if(hPosition && position !== undefined) newRow[hPosition] = String(position || '').trim();
      const hDescription = getSafeH(['description', 'descripation', 'bio', 'profiledescription', 'profilebio']); if(hDescription && description !== undefined) newRow[hDescription] = String(description || '').trim();
    } else {
      const hName = getSafeH(['name', 'username']); if(hName) newRow[hName] = userName;
      const hPhone = getSafeH(['contactnumber', 'phone']); if(hPhone) newRow[hPhone] = contact;
      const hEmail = getSafeH(['email', 'mailid']); if(hEmail) newRow[hEmail] = email;
      const hSit = getSafeH(['sittingbranch']); if(hSit) newRow[hSit] = sittingBranch;
      const hAss = getSafeH(['assignedbranches']); if(hAss) newRow[hAss] = assignedBranches;
      const hPass = getSafeH(['password']); if(hPass) newRow[hPass] = hashedPassword;
      const hRole = getSafeH(['role']); if(hRole) newRow[hRole] = role;
      const hCourse = getSafeH(['assignedcourses', 'course']); if(hCourse) newRow[hCourse] = course;
      const hAccess = getSafeH(['accesstype', 'access']); if(hAccess) newRow[hAccess] = access;
      const hStatus = getSafeH(['status']); if(hStatus) newRow[hStatus] = /^inactive$/i.test(String(req.body.status || '')) ? 'Inactive' : 'Active';
      const hCreated = getSafeH(['created_at', 'createdat']); if(hCreated) newRow[hCreated] = formatIndiaTimestamp();
      const hUserId = getSafeH(['user_id', 'userid']);
      if (hUserId) {
        const requestedId = String(req.body.directoryId || '').trim();
        const ids = cachedRows.map(row => String(getValByHeader(row, ['user_id', 'userid']) || '').trim());
        const duplicateId = requestedId && ids.some(id => id.toLowerCase() === requestedId.toLowerCase());
        if (duplicateId) return res.status(409).json({ success: false, message: 'That User ID is already in use.' });
        const numericSuffixes = ids.map(id => id.match(/^U(\d+)$/i)).filter(Boolean).map(match => Number(match[1]));
        newRow[hUserId] = requestedId || `U${String(Math.max(0, ...numericSuffixes) + 1).padStart(3, '0')}`;
      }
      const writeUserField = (aliases, value) => { const header = getSafeH(aliases); if (header && value !== undefined) newRow[header] = String(value ?? '').trim(); };
      writeUserField(['department'], req.body.department);
      writeUserField(['level'], req.body.level);
      writeUserField(['reports_to_user_id', 'reportstouserid'], req.body.reportsToUserId);
      writeUserField(['zone'], req.body.zone);
      writeUserField(['region'], req.body.region);
      writeUserField(['territory'], req.body.territory);
      writeUserField(['mail_eligible', 'maileligible'], req.body.mailEligible || 'NO');
      writeUserField(['profile_photo_url', 'profilephoto', 'profileimageurl', 'photo'], profilePhoto);
      writeUserField(['linkedin', 'linkedinurl', 'linkedinprofile'], linkedIn);
      writeUserField(['birthday', 'dob', 'dateofbirth'], birthday);
      writeUserField(['position', 'designation'], position);
      writeUserField(['description', 'descripation', 'bio', 'profiledescription', 'profilebio'], description);
      writeUserField(['updated_at', 'updatedat'], formatIndiaTimestamp());
    }

    // 🚨 SAVE THE NEW FIELDS SAFELY
    const hEmp = getSafeH(['empid', 'employeeid']); 
    if(hEmp && empId !== undefined) newRow[hEmp] = empId;
    
    if (!getSafeH(['password'])) return res.status(500).json({ success: false, message: `The ${sheetName} sheet needs a Password column.` });
    const createdRow = await s.addRow(newRow);

    if (String(target ?? '').trim() && userName) {
      await syncTpoStats(userName, { 'Monthly Target': String(target).trim() }, targetMonth);
    }

    addCachedAccountRow(sheetName, s, createdRow, newRow);
    const targetMail = sheetName === 'Contact' && String(target ?? '').trim()
      ? await sendTpoTargetAssignmentMailIfComplete(targetMonth, req.portalUser?.email)
      : null;
    res.json({ success: true, message: "User added", user: { sheet: sheetName, rowNumber: createdRow?.rowNumber || null }, targetMail });
  } catch (err) { 
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

exports.updateAdminUser = async (req, res) => {
  try {
    const courseScopeError = validateAdminCourseScope(req.body);
    if (courseScopeError) return res.status(400).json({ success: false, message: courseScopeError });
    if (useMysqlTpoUserManagement()) {
      const { userName, email, target, role, userId } = req.body;
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanUserId = String(userId || '').trim();
      const passwordToSet = typeof req.body.newPassword === 'string' ? req.body.newPassword : (typeof req.body.password === 'string' ? req.body.password : '');
      if (!cleanUserId) return res.status(400).json({ success: false, message: 'Select a MySQL staff account to update.' });
      if (!String(userName || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ success: false, message: 'Enter the employee name and a valid login email.' });
      }
      if (isPlacementTrackerTpo({ role })) {
        const profileError = validateAdminTpoProfile(req.body);
        if (profileError) return res.status(400).json({ success: false, message: profileError });
      }
      if (String(target ?? '').trim() && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(req.body.targetMonth || '').trim())
        || !isPlacementTrackerTpo({ role }))) {
        return res.status(400).json({ success: false, message: 'Monthly targets require a TPO account and a selected target month.' });
      }
      if (String(target ?? '').trim() && !isValidMonthlyTarget(target)) {
        return res.status(400).json({ success: false, message: 'A monthly placement target must be a whole number of zero or more.' });
      }
      if (passwordToSet) {
        const passwordError = validatePassword(passwordToSet);
        if (passwordError) return res.status(400).json({ success: false, message: passwordError });
      }
      if (req.portalUser?.accessType !== 'superadmin') {
        return res.status(403).json({ success: false, message: 'Only a Super Admin can manage staff accounts.' });
      }
      const targetMonth = String(req.body.targetMonth || '').trim() || mysqlAdminUsers.indiaMonth();
      const existing = await mysqlAdminUsers.getUser(cleanUserId, { month: targetMonth });
      if (!existing) return res.status(404).json({ success: false, message: 'The selected staff account could not be found.' });
      const targetText = String(target ?? '').trim();
      const targetTouched = req.body.targetChanged === true
        || (req.body.targetChanged === undefined && targetText !== String(existing.target ?? '').trim());
      const targetChanged = isPlacementTrackerTpo({ role }) && targetText !== '' && targetTouched
        && targetText !== String(existing.target ?? '').trim();
      const passwordHash = passwordToSet ? await hashPassword(passwordToSet) : null;
      const result = await mysqlAdminUsers.saveUser(req.body, {
        userId: cleanUserId,
        actor: { ...req.portalUser, requestId: req.portalAuditRequestId },
        passwordHash,
        targetChanged,
      });
      const targetMail = await sendMysqlTargetAssignmentMail({ ...result.targetMail, month: targetMonth });
      return res.json({ success: true, message: 'User updated', user: result.user, targetMail });
    }
    const { sheet, rowNumber, userName, contact, email, sittingBranch, assignedBranches, role, course, access, empId, target, targetMonth, linkedIn, birthday, position, description } = req.body;
    const passwordToSet = typeof req.body.newPassword === 'string' ? req.body.newPassword : (typeof req.body.password === 'string' ? req.body.password : '');
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanSheet = String(sheet || '');
    const numericRowNumber = Number(rowNumber);
    if (!['Contact', 'User'].includes(cleanSheet) || !Number.isInteger(numericRowNumber) || numericRowNumber < 2) {
      return res.status(400).json({ success: false, message: 'Choose a valid employee account to update.' });
    }
    if ((cleanSheet === 'Contact') !== isPlacementTrackerTpo({ role })) {
      return res.status(400).json({ success: false, message: 'This account cannot be moved between the TPO directory and the system-user directory. Keep the current account type.' });
    }
    if (cleanSheet === 'Contact') {
      const profileError = validateAdminTpoProfile(req.body);
      if (profileError) return res.status(400).json({ success: false, message: profileError });
    }
    if (!String(userName || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Enter the employee name and a valid login email.' });
    }
    if (String(target ?? '').trim() && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(targetMonth || '').trim())
      || !isPlacementTrackerTpo({ role }))) {
      return res.status(400).json({ success: false, message: 'Monthly targets require a TPO account and a selected target month.' });
    }
    if (String(target ?? '').trim() && !isValidMonthlyTarget(target)) {
      return res.status(400).json({ success: false, message: 'A monthly placement target must be a whole number of zero or more.' });
    }
    if (passwordToSet) {
      const passwordError = validatePassword(passwordToSet);
      if (passwordError) return res.status(400).json({ success: false, message: passwordError });
      if (req.portalUser?.accessType !== 'superadmin') {
        return res.status(403).json({ success: false, message: 'Only a Super Admin can reset another staff member’s password.' });
      }
    }
    const cache = usesSheetTables() ? await loadStaffAuthCache() : getCache();
    const accountRows = cleanSheet === 'Contact' ? (cache?.contacts || []) : (cache?.users || []);
    const accountRow = accountRows.find(row => Number(row?.rowNumber) === numericRowNumber)
      || accountRows.find(row => getValByHeader(row, ['email', 'mailid', 'mail']).toLowerCase() === cleanEmail);
    if (!accountRow) return res.status(404).json({ success: false, message: "User row not found" });
    const selectedRowNumber = Number(accountRow.rowNumber);
    const duplicateEmail = [...(cache?.contacts || []), ...(cache?.users || [])].some(row => {
      const rowSheet = row._worksheet?.title;
      return !(rowSheet === cleanSheet && Number(row.rowNumber) === selectedRowNumber)
        && getValByHeader(row, ['email', 'mailid', 'mail']).toLowerCase() === cleanEmail;
    });
    if (duplicateEmail) return res.status(409).json({ success: false, message: 'Another account already uses this email address.' });
    let s = accountRow._worksheet;
    if (!s) {
      await loadDocInfo();
      s = doc.sheetsByTitle[cleanSheet];
    }
    if (!s) return res.status(503).json({ success: false, message: `The ${cleanSheet} account sheet is unavailable.` });
    
    if (accountRow) {
      const requestedTarget = String(target ?? '').trim();
      const selectedTargetMonth = String(targetMonth || '').trim();
      const currentTarget = getCachedTpoMonthlyTarget([
        getValByHeader(accountRow, ['tponame', 'name']),
        getValByHeader(accountRow, ['email', 'mailid']),
        getValByHeader(accountRow, ['loginid', 'username']),
        getValByHeader(accountRow, ['empid', 'employeeid']),
        userName, cleanEmail, empId
      ], selectedTargetMonth) || (selectedTargetMonth === new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7)
        ? String(getValByHeader(accountRow, ['targetofthemonth', 'target']) || '').trim()
        : '');
      const targetWasExplicitlyTouched = req.body.targetChanged === true
        || (req.body.targetChanged === undefined && requestedTarget !== currentTarget);
      const targetValueActuallyChanged = requestedTarget !== currentTarget;
      const shouldSaveTarget = cleanSheet === 'Contact'
        && isPlacementTrackerTpo({ role })
        && requestedTarget !== ''
        && targetWasExplicitlyTouched
        && targetValueActuallyChanged;
      const h = s.headerValues || [];

      // Bulletproof Header Finder
      const getSafeH = (searchStrs) => {
        for (let str of searchStrs) {
        const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');
        const exact = h.find(hd => hd.toLowerCase().replace(/[^a-z0-9]/g, '') === clean);
          if (exact) return exact;
        }
        for (let str of searchStrs) {
        const clean = str.toLowerCase().replace(/[^a-z0-9]/g, '');
        const partial = h.find(hd => hd.toLowerCase().replace(/[^a-z0-9]/g, '').includes(clean));
          if (partial) return partial;
        }
        return null;
      };

      const updateObj = {};
      
      if (sheet === 'Contact') { 
        const hName = getSafeH(['tponame', 'name']); if(hName) updateObj[hName] = userName;
        const hPhone = getSafeH(['contactnumber', 'phone']); if(hPhone) updateObj[hPhone] = contact;
        const hEmail = getSafeH(['mailid', 'email']); if(hEmail) updateObj[hEmail] = email;
        const hSit = getSafeH(['sittingbranch']); if(hSit) updateObj[hSit] = sittingBranch;
        const hAss = getSafeH(['assignedbranches']); if(hAss) updateObj[hAss] = assignedBranches;
        const hLinkedIn = getSafeH(['linkedin', 'linkedinurl', 'linkedinprofile']); if(hLinkedIn && linkedIn !== undefined) updateObj[hLinkedIn] = String(linkedIn || '').trim();
        const hBirthday = getSafeH(['birthday', 'dob', 'dateofbirth']); if(hBirthday && birthday !== undefined) updateObj[hBirthday] = String(birthday || '').trim();
        const hPosition = getSafeH(['position', 'designation']); if(hPosition && position !== undefined) updateObj[hPosition] = String(position || '').trim();
        const hDescription = getSafeH(['description', 'descripation', 'bio', 'profiledescription', 'profilebio']); if(hDescription && description !== undefined) updateObj[hDescription] = String(description || '').trim();
        const hStatus = getSafeH(['status', 'tpostatus']);
        if (hStatus && req.body.status !== undefined) updateObj[hStatus] = /^inactive$/i.test(String(req.body.status || '')) ? 'InActive' : 'Active';
      } else { 
        const hName = getSafeH(['name', 'username']); if(hName) updateObj[hName] = userName;
        const hPhone = getSafeH(['contactnumber', 'phone']); if(hPhone) updateObj[hPhone] = contact;
        const hEmail = getSafeH(['email', 'mailid']); if(hEmail) updateObj[hEmail] = email;
        const hSit = getSafeH(['sittingbranch']); if(hSit) updateObj[hSit] = sittingBranch;
        const hAss = getSafeH(['assignedbranches']); if(hAss) updateObj[hAss] = assignedBranches;
        const hRole = getSafeH(['role']); if(hRole) updateObj[hRole] = role;
        const hCourse = getSafeH(['assignedcourses', 'course']); if(hCourse) updateObj[hCourse] = course;
        const hAccess = getSafeH(['accesstype', 'access']); if(hAccess) updateObj[hAccess] = access;
        const hUpdated = getSafeH(['updated_at', 'updatedat']); if(hUpdated) updateObj[hUpdated] = formatIndiaTimestamp();
        const hUserId = getSafeH(['user_id', 'userid']);
        const requestedId = String(req.body.directoryId || '').trim();
        if (hUserId && requestedId) {
          const duplicateId = (cache?.users || []).some(row => Number(row.rowNumber) !== selectedRowNumber
            && String(getValByHeader(row, ['user_id', 'userid']) || '').trim().toLowerCase() === requestedId.toLowerCase());
          if (duplicateId) return res.status(409).json({ success: false, message: 'That User ID is already in use.' });
          updateObj[hUserId] = requestedId;
        }
        const writeUserField = (aliases, value) => { const header = getSafeH(aliases); if (header && value !== undefined) updateObj[header] = String(value ?? '').trim(); };
        writeUserField(['department'], req.body.department);
        writeUserField(['level'], req.body.level);
        writeUserField(['reports_to_user_id', 'reportstouserid'], req.body.reportsToUserId);
        writeUserField(['zone'], req.body.zone);
        writeUserField(['region'], req.body.region);
        writeUserField(['territory'], req.body.territory);
        writeUserField(['mail_eligible', 'maileligible'], req.body.mailEligible);
        writeUserField(['status'], req.body.status);
        writeUserField(['linkedin', 'linkedinurl', 'linkedinprofile'], linkedIn);
        writeUserField(['birthday', 'dob', 'dateofbirth'], birthday);
        writeUserField(['position', 'designation'], position);
        writeUserField(['description', 'descripation', 'bio', 'profiledescription', 'profilebio'], description);
      }

      // 🚨 UPDATE THE NEW FIELDS SAFELY
      const hEmp = getSafeH(['empid', 'employeeid']); 
      if(hEmp && empId !== undefined) updateObj[hEmp] = empId;
      
      if (passwordToSet) {
        const passwordHeader = getSafeH(['password']);
        if (!passwordHeader) return res.status(500).json({ success: false, message: `The ${cleanSheet} sheet needs a Password column.` });
        updateObj[passwordHeader] = await hashPassword(passwordToSet);
      }

      const previousEmail = getValByHeader(accountRow, ['email', 'mailid', 'mail']).toLowerCase();
      await updateCachedSheetRow(s, accountRow, updateObj);
      invalidateStaffAccountSessions(previousEmail);
      invalidateStaffAccountSessions(cleanEmail, accountRow);

      if (shouldSaveTarget && userName) {
        await syncTpoStats(userName, { 'Monthly Target': String(target).trim() }, targetMonth);
      }

      const targetMail = shouldSaveTarget
        ? await sendTpoTargetAssignmentMailIfComplete(targetMonth, req.portalUser?.email)
        : null;
      res.json({ success: true, message: "User updated", targetMail });
    } else {
      res.status(404).json({ success: false, message: "User row not found" }); 
    }
  } catch (err) { 
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

exports.updateAdminUserPhoto = async (req, res) => {
  try {
    if (req.portalUser?.accessType !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Only a Super Admin can manage another user’s profile photo.' });
    }
    if (useMysqlTpoUserManagement()) {
      const userId = String(req.body?.userId || '').trim();
      const remove = String(req.body?.remove || '').toLowerCase() === 'true';
      if (!userId) return res.status(400).json({ success: false, message: 'Choose a staff account before changing its profile photo.' });
      if (!remove && !req.file) return res.status(400).json({ success: false, message: 'Choose an image file to upload.' });
      if (req.file && !['image/jpeg', 'image/png', 'image/webp'].includes(String(req.file.mimetype || '').toLowerCase())) {
        return res.status(415).json({ success: false, message: 'Upload a JPG, PNG, or WebP image.' });
      }
      const photoUrl = remove ? '' : String(await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS) || '').trim();
      if (!remove && !photoUrl) throw new Error('Google Drive did not return a photo link, so the profile was not updated.');
      const user = await mysqlAdminUsers.updateProfilePhoto(userId, photoUrl, { actor: { ...req.portalUser, requestId: req.portalAuditRequestId } });
      return res.json({ success: true, photoUrl, photoUpdatedAt: Date.now(), user, message: remove ? 'Profile photo removed.' : 'Profile photo updated.' });
    }
    const sheetName = String(req.body?.sheet || '').trim();
    const rowNumber = Number(req.body?.rowNumber);
    const remove = String(req.body?.remove || '').toLowerCase() === 'true';
    if (!['Contact', 'User'].includes(sheetName) || !Number.isInteger(rowNumber) || rowNumber < 2) {
      return res.status(400).json({ success: false, message: 'Choose a valid user account before changing its profile photo.' });
    }
    if (!remove && !req.file) return res.status(400).json({ success: false, message: 'Choose an image file to upload.' });
    if (req.file && !['image/jpeg', 'image/png', 'image/webp'].includes(String(req.file.mimetype || '').toLowerCase())) {
      return res.status(415).json({ success: false, message: 'Upload a JPG, PNG, or WebP image.' });
    }

    const accountRows = sheetName === 'Contact' ? (getCache()?.contacts || []) : (getCache()?.users || []);
    const targetRow = accountRows.find(row => Number(row?.rowNumber) === rowNumber);
    if (!targetRow) {
      return res.status(404).json({ success: false, message: 'The selected user account could not be found.' });
    }
    let worksheet = targetRow._worksheet;
    if (!worksheet) {
      await loadDocInfo();
      worksheet = doc.sheetsByTitle[sheetName];
    }
    if (!worksheet) return res.status(503).json({ success: false, message: `The ${sheetName} account sheet is unavailable.` });

    let headers = worksheet.headerValues || [];
    const photoHeader = findPlacementHeader(headers, ['profilephotourl', 'profilephoto', 'profileimageurl', 'photo']);
    let targetPhotoHeader = photoHeader;
    if (!targetPhotoHeader && !remove) {
      await ensurePlacementHeaders(worksheet, ['Profile Photo']);
      headers = worksheet.headerValues || [];
      targetPhotoHeader = findPlacementHeader(headers, ['profilephotourl', 'profilephoto', 'profileimageurl', 'photo']) || 'Profile Photo';
    }
    if (!targetPhotoHeader) return res.json({ success: true, photoUrl: '', message: 'This account has no saved profile photo.' });

    const photoUrl = remove ? '' : String(await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS) || '').trim();
    if (!remove && !photoUrl) throw new Error('Google Drive did not return a photo link, so the profile was not updated.');
    await updateCachedSheetRow(worksheet, targetRow, { [targetPhotoHeader]: photoUrl });
    const photoUpdatedAt = Date.now();
    return res.json({ success: true, photoUrl, photoUpdatedAt, message: remove ? 'Profile photo removed.' : 'Profile photo updated.' });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, message: error.message || 'The profile photo could not be updated.' });
  }
};

exports.deleteAdminUser = async (req, res) => {
  try {
    if (useMysqlTpoUserManagement()) {
      const userId = String(req.body?.userId || '').trim();
      if (!userId) return res.status(400).json({ success: false, message: 'Choose a staff account to deactivate.' });
      if (req.portalUser?.accessType !== 'superadmin') {
        return res.status(403).json({ success: false, message: 'Only a Super Admin can manage staff accounts.' });
      }
      const user = await mysqlAdminUsers.deactivateUser(userId, { actor: { ...req.portalUser, requestId: req.portalAuditRequestId } });
      return res.json({ success: true, message: 'User deactivated', user });
    }
    const { sheet, rowNumber } = req.body;
    const cleanSheet = String(sheet || '');
    const numericRowNumber = Number(rowNumber);
    if (!['Contact', 'User'].includes(cleanSheet) || !Number.isInteger(numericRowNumber) || numericRowNumber < 2) {
      return res.status(400).json({ success: false, message: 'Choose a valid employee account to remove.' });
    }
    await loadDocInfo();
    const targetSheet = doc.sheetsByTitle[cleanSheet];
    
    if (!targetSheet) {
      return res.status(404).json({ success: false, message: "Sheet not found" });
    }
    
    const rows = await targetSheet.getRows({ offset: numericRowNumber - 2, limit: 1 });
    
    if (rows.length > 0) { 
      invalidateStaffAccountSessions(getValByHeader(rows[0], ['email', 'mailid', 'mail']));
      await rows[0].delete(); 
      await refreshCache();
      res.json({ success: true, message: "User deleted" }); 
    } else { 
      res.status(404).json({ success: false, message: "User not found" }); 
    }
  } catch (err) { 
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

exports.updatePhoto = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: "No file provided." });
    const identity = String(req.portalUser?.email || '').trim().toLowerCase();
    if (!identity) return res.status(401).json({ success: false, message: 'Sign in again before updating your profile photo.' });
    const cache = getCache(); 
    const targetRow = getCurrentAccountRow(identity, cache);
    if (!targetRow) return res.status(404).json({ success: false, message: 'Your account could not be found.' });
    const photoLink = await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS);

    const worksheet = targetRow._worksheet;
    let h = worksheet.headerValues || [];
    const normalizedHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const photoHeader = h.find(header => ['profilephotourl', 'profilephoto', 'profileimageurl', 'photo'].includes(normalizedHeader(header)))
      || h.find(header => normalizedHeader(header).includes('profile') && normalizedHeader(header).includes('photo'));
    let targetPhotoHeader = photoHeader;
    if (!targetPhotoHeader) {
      await worksheet.loadHeaderRow();
      h = worksheet.headerValues || [];
      targetPhotoHeader = h.find(header => ['profilephotourl', 'profilephoto', 'profileimageurl', 'photo'].includes(normalizedHeader(header)))
        || 'Profile_Photo_URL';
      if (!h.some(header => normalizedHeader(header) === normalizedHeader(targetPhotoHeader))) {
        await worksheet.setHeaderRow([...h, targetPhotoHeader]);
      }
    }

    targetRow.assign({ [targetPhotoHeader]: photoLink });
    await targetRow.save();

    // The photo write is complete. A full refresh spans all portal workbooks,
    // so schedule it in the background instead of keeping the upload dialog
    // open until every unrelated sheet has been reread.
    void refreshCache();
    res.json({ success: true, photoUrl: photoLink, photoUpdatedAt: Date.now() });
  } catch (error) { 
    res.status(500).json({ success: false, message: error.message }); 
  }
};

// ---------------------------------------------------------
// 🚨 L M S  -  S T U D Y   M A T E R I A L S
// ---------------------------------------------------------
const isLearningAdmin = user => isPortalAdmin(user);
const canManageStudyMaterials = user => isLearningAdmin(user) || isRegionalOrTerritoryTechnicalHead(user);
const canReadMaterial = (user, course) => isLearningAdmin(user) || hasAccess('All', course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department);
const getStudyMaterialFields = row => ({
  course: getValByHeader(row, ['course']) || '',
  module: getValByHeader(row, ['moduletopic', 'module', 'topic']) || 'General',
  title: getValByHeader(row, ['title']) || 'Study Material',
  fileType: getValByHeader(row, ['filetype']) || 'PPTX',
  link: getValByHeader(row, ['onedrivelink', 'link']) || ''
});
// The sheet's Material ID is a group label (for example, ACCDM_Modules), not
// a unique row key. Use the same stable fingerprint as the student portal so
// selecting one module always opens that module's own file link.
const getStudyMaterialId = row => {
  const fields = getStudyMaterialFields(row);
  const identity = [fields.course, fields.module, fields.title, fields.fileType, fields.link]
    .map((value, index) => index === 4 ? String(value || '').trim() : String(value || '').trim().toLowerCase())
    .join('\u001f');
  return `MAT-${createHash('sha256').update(identity).digest('hex').slice(0, 24)}`;
};
const findStudyMaterialRow = (rows, materialId) => {
  const id = String(materialId || '').trim();
  if (!id) return null;
  const matchingRows = (rows || []).filter(row => getStudyMaterialId(row) === id);
  if (matchingRows.length === 1) return matchingRows[0];
  if (matchingRows.length > 1) return null;
  // Keep older admin forms working when a legacy Material ID is actually
  // unique. Group labels shared by several rows are intentionally rejected.
  const legacyRows = (rows || []).filter(row => getValByHeader(row, ['materialid']).trim() === id);
  return legacyRows.length === 1 ? legacyRows[0] : null;
};
const makeMaterialPreviewUrl = (rawLink, fileType = '') => {
  try {
    const source = new URL(String(rawLink || '').trim());
    if (source.protocol !== 'https:') return '';
    const host = source.hostname.toLowerCase();
    const isPowerPoint = /pptx?/i.test(String(fileType || '')) || /\.pptx?(?:$|[?&#])/i.test(`${source.pathname}${source.search}`);
    const driveFile = source.pathname.match(/\/file\/d\/([\w-]+)/) || source.pathname.match(/^\/open$/) && source.searchParams.get('id')?.match(/^([\w-]+)/);
    if (host === 'drive.google.com' && driveFile) return `https://drive.google.com/file/d/${driveFile[1]}/preview`;
    if (host === 'docs.google.com' && /\/(document|presentation|spreadsheets)\/d\//.test(source.pathname)) {
      source.pathname = source.pathname.replace(/\/(edit|view|preview)\/?$/, '/preview');
      source.search = '?rm=minimal';
      return source.toString();
    }
    const isOfficeEmbedLink = (host === 'onedrive.live.com' && /^\/embed\/?$/i.test(source.pathname))
      || host.endsWith('.sharepoint.com') && (
        source.searchParams.get('action')?.toLowerCase() === 'embedview'
        || /\/embed(?:\.aspx)?\/?$/i.test(source.pathname)
      )
      || host === 'view.officeapps.live.com' && /^\/op\/embed\.aspx$/i.test(source.pathname);
    if (isOfficeEmbedLink) return source.toString();
    if (host === '1drv.ms' || host.endsWith('onedrive.live.com') || host.endsWith('.sharepoint.com')) {
      // Use the file host's native embed view so the viewer can honor the
      // original SharePoint/OneDrive link and its Microsoft sign-in context.
      if (isPowerPoint) {
        source.searchParams.set('action', 'embedview');
        return source.toString();
      }
      source.searchParams.set('web', '1');
      return source.toString();
    }
    return '';
  } catch {
    return '';
  }
};

exports.getMaterials = (req, res) => {
  try {
    const user = req.portalUser;
    if (!user) return res.status(401).json({ success: false, message: 'Sign in again to view study materials.' });
    const showInactive = isLearningAdmin(user);
    let materials = (getCache().materials || []).map(row => {
      const { course, module, title, fileType } = getStudyMaterialFields(row);
      const status = getValByHeader(row, ['status']) || 'Active';
      if ((!showInactive && status.trim().toLowerCase() !== 'active') || !canReadMaterial(user, course)) return null;
      return { 
        id: getStudyMaterialId(row),
        course,
        module,
        title,
        fileType,
        ...(showInactive ? { link: getValByHeader(row, ['onedrivelink', 'link']) || '' } : {}),
        status
      };
    }).filter(Boolean);
    res.json({ success: true, materials: materials.reverse(), access: 'allowed' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getMaterialViewLink = (req, res) => {
  const user = req.portalUser;
  if (!user) return res.status(401).json({ success: false, message: 'Sign in again to view study materials.' });
  const materialId = String(req.params.materialId || '').trim();
  const row = findStudyMaterialRow(getCache()?.materials || [], materialId);
  if (!row || String(getValByHeader(row, ['status']) || 'Active').trim().toLowerCase() !== 'active') {
    return res.status(404).json({ success: false, message: 'This study material is unavailable.' });
  }
  const course = getValByHeader(row, ['course']);
  if (!canReadMaterial(user, course)) return res.status(403).json({ success: false, message: 'Access denied for this course.' });
  const sourceLink = String(getValByHeader(row, ['onedrivelink', 'link']) || '').trim();
  const fileType = getValByHeader(row, ['filetype']) || '';
  const previewUrl = makeMaterialPreviewUrl(sourceLink, fileType);
  if (!previewUrl) return res.status(422).json({ success: false, message: 'This file provider does not offer an in-app preview link.' });
  res.json({ success: true, previewUrl, openUrl: sourceLink });
};

exports.addMaterial = async (req, res) => {
  try {
    const { id, course, module, title, fileType, link, status } = req.body;
    const user = req.portalUser;
    if (!canManageStudyMaterials(user)) return res.status(403).json({ success: false, message: 'Only administrators and assigned RTH/TTH accounts can manage study materials.' });
    if (!canReadMaterial(user, course)) return res.status(403).json({ success: false, message: 'This course is outside your assignment.' });
    
    const sheet = doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('studymaterials'));
    if (!sheet) return res.status(404).json({ success: false, message: "Study Materials sheet not found" });

    const h = sheet.headerValues;
    await sheet.addRow({
      [getFuzzyHeader(h, 'materialid')]: id,
      [getFuzzyHeader(h, 'course')]: course,
      [getFuzzyHeader(h, 'moduletopic')]: module,
      [getFuzzyHeader(h, 'title')]: title,
      [getFuzzyHeader(h, 'filetype')]: fileType,
      [getFuzzyHeader(h, 'onedrivelink')]: link,
      [getFuzzyHeader(h, 'status')]: status || 'Active'
    });

    refreshCache();
    res.json({ success: true, message: "Material added successfully" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateMaterial = async (req, res) => {
  try {
    const { id, course, module, title, fileType, link, status } = req.body;
    const user = req.portalUser;
    if (!canManageStudyMaterials(user)) return res.status(403).json({ success: false, message: 'Only administrators and assigned RTH/TTH accounts can manage study materials.' });
    
    const sheet = doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('studymaterials'));
    if (!sheet) return res.status(404).json({ success: false, message: "Study Materials sheet not found" });

    await sheet.loadHeaderRow();
    const h = sheet.headerValues || [];
    const rows = await sheet.getRows();
    const row = findStudyMaterialRow(rows, id);

    if (row) {
      const storedCourse = getValByHeader(row, ['course']);
      if (!canReadMaterial(user, storedCourse) || !canReadMaterial(user, course)) {
        return res.status(403).json({ success: false, message: 'This course is outside your assignment.' });
      }
      row.assign({
        [getFuzzyHeader(h, 'course')]: course,
        [getFuzzyHeader(h, 'moduletopic')]: module,
        [getFuzzyHeader(h, 'title')]: title,
        [getFuzzyHeader(h, 'filetype')]: fileType,
        [getFuzzyHeader(h, 'onedrivelink')]: link,
        [getFuzzyHeader(h, 'status')]: status
      });
      await row.save();
      refreshCache();
      res.json({ success: true, message: "Updated successfully" });
    } else {
      res.status(404).json({ success: false, message: "Record not found in database." });
    }
  } catch (err) { 
    res.status(500).json({ success: false, message: err.message }); 
  }
};

exports.deleteMaterial = async (req, res) => {
  try {
    const { id } = req.body;
    const user = req.portalUser;
    if (!canManageStudyMaterials(user)) return res.status(403).json({ success: false, message: 'Only administrators and assigned RTH/TTH accounts can manage study materials.' });
    
    const sheet = doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('studymaterials'));
    if (!sheet) return res.status(404).json({ success: false, message: "Study Materials sheet not found" });

    const rows = await sheet.getRows();
    const row = findStudyMaterialRow(rows, id);

    if (row) {
      if (!canReadMaterial(user, getValByHeader(row, ['course']))) {
        return res.status(403).json({ success: false, message: 'This course is outside your assignment.' });
      }
      await row.delete();
      refreshCache();
      res.json({ success: true, message: "Deleted successfully" });
    } else {
      res.status(404).json({ success: false, message: "Record not found in database." });
    }
  } catch (err) { 
    res.status(500).json({ success: false, message: err.message }); 
  }
};

// ---------------------------------------------------------
// 🚨 E X A M   H U B
// ---------------------------------------------------------
exports.getQuestions = (req, res) => {
  try {
    const user = req.portalUser;
    let questions = (getCache().techQuestions || []).filter(row => canReadMaterial(user, getValByHeader(row, ['course']))).map(row => {
      return { id: getValByHeader(row, ['questionid']) || '', course: getValByHeader(row, ['course']) || '', question: getValByHeader(row, ['question']) || '', optA: getValByHeader(row, ['optiona']) || '', optB: getValByHeader(row, ['optionb']) || '', optC: getValByHeader(row, ['optionc']) || '', optD: getValByHeader(row, ['optiond']) || '', correct: getValByHeader(row, ['correctoption']) || '', explanation: getValByHeader(row, ['explanation']) || '', status: getValByHeader(row, ['status']) || 'Active' };
    });
    res.json({ success: true, questions: questions.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.addQuestion = async (req, res) => {
  try {
    const { id, course, question, optA, optB, optC, optD, correct, explanation, status } = req.body;
    const user = req.portalUser;
    if (!hasAccess('All', course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department)) {
      return res.status(403).json({ success: false, message: 'This course is outside your assignment.' });
    }
    const sheet = doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('techquestions'));
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const h = sheet.headerValues;
    
    await sheet.addRow({ 
      [getFuzzyHeader(h, 'questionid')]: id, 
      [getFuzzyHeader(h, 'course')]: course, 
      [getFuzzyHeader(h, 'question')]: question, 
      [getFuzzyHeader(h, 'optiona')]: optA, 
      [getFuzzyHeader(h, 'optionb')]: optB, 
      [getFuzzyHeader(h, 'optionc')]: optC, 
      [getFuzzyHeader(h, 'optiond')]: optD, 
      [getFuzzyHeader(h, 'correctoption')]: correct, 
      [getFuzzyHeader(h, 'explanation')]: explanation, 
      [getFuzzyHeader(h, 'status')]: status || 'Active' 
    });
    
    refreshCache(); res.json({ success: true, message: "Question added successfully!" });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.updateQuestion = async (req, res) => {
  try {
    const { id, course, question, optA, optB, optC, optD, correct, explanation, status } = req.body;
    const sheet = doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('techquestions'));
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const h = sheet.headerValues;
    const idHeader = getFuzzyHeader(h, 'questionid');
    
    const rowToUpdate = rows.find(r => (r.get(idHeader) || '').toString().trim() === id.toString().trim());
    if (rowToUpdate) {
      const user = req.portalUser;
      const storedCourse = getValByHeader(rowToUpdate, ['course']);
      if (!hasAccess('All', storedCourse, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department) || !hasAccess('All', course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department)) {
        return res.status(403).json({ success: false, message: 'This course is outside your assignment.' });
      }
      rowToUpdate.assign({ 
        [getFuzzyHeader(h, 'questionid')]: id, 
        [getFuzzyHeader(h, 'course')]: course, 
        [getFuzzyHeader(h, 'question')]: question, 
        [getFuzzyHeader(h, 'optiona')]: optA, 
        [getFuzzyHeader(h, 'optionb')]: optB, 
        [getFuzzyHeader(h, 'optionc')]: optC, 
        [getFuzzyHeader(h, 'optiond')]: optD, 
        [getFuzzyHeader(h, 'correctoption')]: correct, 
        [getFuzzyHeader(h, 'explanation')]: explanation, 
        [getFuzzyHeader(h, 'status')]: status || 'Active' 
      });
      await rowToUpdate.save(); refreshCache(); res.json({ success: true, message: "Technical question updated successfully!" });
    } else { res.status(404).json({ success: false, message: "Question ID not found." }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.deleteQuestion = async (req, res) => {
  try {
    const { id } = req.body;
    const sheet = doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('techquestions'));
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const h = sheet.headerValues;
    const idHeader = getFuzzyHeader(h, 'questionid');
    
    const rowToDelete = rows.find(r => (r.get(idHeader) || '').toString().trim() === id.toString().trim());
    if (rowToDelete) { 
      const user = req.portalUser;
      const storedCourse = getValByHeader(rowToDelete, ['course']);
      if (!hasAccess('All', storedCourse, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department)) {
        return res.status(403).json({ success: false, message: 'This course is outside your assignment.' });
      }
      await rowToDelete.delete(); refreshCache(); res.json({ success: true, message: "Question deleted" }); 
    } else { res.status(404).json({ success: false, message: "Question not found" }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getResults = (req, res) => {
  try {
    const user = req.portalUser;
    let results = (getCache().techResults || []).map(row => {
      return { timestamp: getValByHeader(row, ['timestamp']) || '', rollNo: getValByHeader(row, ['rollno']) || '', name: getValByHeader(row, ['name']) || '', email: getValByHeader(row, ['mailid']) || '', branch: getValByHeader(row, ['branch']) || '', course: getValByHeader(row, ['course']) || '', score: getValByHeader(row, ['score']) || '', total: getValByHeader(row, ['totalquestions']) || '', percentage: getValByHeader(row, ['percentage']) || '', timeTaken: getValByHeader(row, ['timetaken']) || '' };
    }).filter(result => isLearningAdmin(user) || hasAccess(result.branch, result.course, user?.role, user?.assignedBranchesArray, user?.assignedCourse, user?.department));
    res.json({ success: true, results: results.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getCourses = (req, res) => {
  try { res.json({ success: true, courses: getCache().coursesDict }); } 
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.addCourse = async (req, res) => {
  try {
    const { mainCourse, subCourse } = req.body;
    const sheet = doc.sheetsByTitle["Courses"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    await sheet.addRow([mainCourse, subCourse]);
    refreshCache(); res.json({ success: true, message: "Course saved" });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.deleteCourse = async (req, res) => {
  try {
    const { subCourse } = req.body;
    const sheet = doc.sheetsByTitle["Courses"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const rowToDelete = rows.find(r => r._rawData[1] && r._rawData[1].trim() === subCourse.trim());
    if (rowToDelete) {
      await rowToDelete.delete(); refreshCache(); res.json({ success: true, message: "Course deleted" });
    } else { res.status(404).json({ success: false, message: "Course not found" }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getAptQuestions = async (req, res) => {
  try {
    if (useMysqlAssessments()) {
      const questions = await mysqlAssessmentAdmin.listQuestions('aptitude');
      return res.json({ success: true, questions });
    }
    let questions = getCache().aptQuestions.map(row => {
      return { id: getValByHeader(row, ['qid']) || '', category: getValByHeader(row, ['category']) || '', question: getValByHeader(row, ['question']) || '', optA: getValByHeader(row, ['optiona']) || '', optB: getValByHeader(row, ['optionb']) || '', optC: getValByHeader(row, ['optionc']) || '', optD: getValByHeader(row, ['optiond']) || '', correct: getValByHeader(row, ['correctoption']) || '', explanation: getValByHeader(row, ['explanation']) || '', status: getValByHeader(row, ['status']) || 'Active', level: getValByHeader(row, ['level']) || 'Easy' };
    });
    res.json({ success: true, questions: questions.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getAptResults = async (req, res) => {
  try {
    const user = req.portalUser;
    if (useMysqlAssessments()) {
      const results = await mysqlAssessmentAdmin.listResults('aptitude', user, isLearningAdmin, userHasBranch);
      return res.json({ success: true, results });
    }
    let results = (getCache().aptResults || []).map(row => {
      return { timestamp: getValByHeader(row, ['timestamp']) || '', rollNo: getValByHeader(row, ['rollno']) || '', name: getValByHeader(row, ['name']) || '', email: getValByHeader(row, ['email', 'mailid']) || '', branch: getValByHeader(row, ['branch']) || '', score: getValByHeader(row, ['score']) || '', total: getValByHeader(row, ['total', 'totalquestions']) || '', percentage: getValByHeader(row, ['percentage']) || '', timeTaken: getValByHeader(row, ['timetaken']) || '', categoryBreakdown: getValByHeader(row, ['categorybreakdown']) || '' };
    }).filter(result => isLearningAdmin(user) || userHasBranch(user, result.branch));
    res.json({ success: true, results: results.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.addAptQuestion = async (req, res) => {
  try {
    const { id, category, question, optA, optB, optC, optD, correct, explanation, status, level } = req.body;
    if (useMysqlAssessments()) {
      await mysqlAssessmentAdmin.saveQuestion('aptitude', { id, category, question, optA, optB, optC, optD, correct, explanation, status, level }, req.portalUser, 'add');
      return res.json({ success: true, message: 'Question added' });
    }
    const sheet = doc.sheetsByTitle["Aptitude_Questions"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const h = sheet.headerValues;
    await sheet.addRow({ [getFuzzyHeader(h, 'qid')]: id, [getFuzzyHeader(h, 'category')]: category, [getFuzzyHeader(h, 'question')]: question, [getFuzzyHeader(h, 'optiona')]: optA, [getFuzzyHeader(h, 'optionb')]: optB, [getFuzzyHeader(h, 'optionc')]: optC, [getFuzzyHeader(h, 'optiond')]: optD, [getFuzzyHeader(h, 'correctoption')]: correct, [getFuzzyHeader(h, 'explanation')]: explanation, [getFuzzyHeader(h, 'status')]: status || 'Active', [getFuzzyHeader(h, 'level')]: level || 'Medium' });
    refreshCache(); res.json({ success: true, message: "Question added" });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.updateAptQuestion = async (req, res) => {
  try {
    const { id, category, question, optA, optB, optC, optD, correct, explanation, status, level } = req.body;
    if (useMysqlAssessments()) {
      await mysqlAssessmentAdmin.saveQuestion('aptitude', { id, category, question, optA, optB, optC, optD, correct, explanation, status, level }, req.portalUser, 'update');
      return res.json({ success: true, message: 'Aptitude question updated successfully!' });
    }
    const sheet = doc.sheetsByTitle["Aptitude_Questions"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const h = sheet.headerValues;
    const idHeader = getFuzzyHeader(h, 'qid');
    const rowToUpdate = rows.find(r => (r.get(idHeader) || '').toString().trim() === id.toString().trim());
    
    if (rowToUpdate) {
      rowToUpdate.assign({ [getFuzzyHeader(h, 'qid')]: id, [getFuzzyHeader(h, 'category')]: category, [getFuzzyHeader(h, 'question')]: question, [getFuzzyHeader(h, 'optiona')]: optA, [getFuzzyHeader(h, 'optionb')]: optB, [getFuzzyHeader(h, 'optionc')]: optC, [getFuzzyHeader(h, 'optiond')]: optD, [getFuzzyHeader(h, 'correctoption')]: correct, [getFuzzyHeader(h, 'explanation')]: explanation, [getFuzzyHeader(h, 'status')]: status || 'Active', [getFuzzyHeader(h, 'level')]: level || 'Medium' });
      await rowToUpdate.save(); refreshCache(); res.json({ success: true, message: "Aptitude question updated successfully!" });
    } else { res.status(404).json({ success: false, message: "Question ID not found." }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.deleteAptQuestion = async (req, res) => {
  try {
    const { id } = req.body;
    if (useMysqlAssessments()) {
      await mysqlAssessmentAdmin.saveQuestion('aptitude', { id }, req.portalUser, 'delete');
      return res.json({ success: true, message: 'Question deleted' });
    }
    const sheet = doc.sheetsByTitle["Aptitude_Questions"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const h = sheet.headerValues;
    const idHeader = getFuzzyHeader(h, 'qid');
    const rowToDelete = rows.find(r => (r.get(idHeader) || '').toString().trim() === id.toString().trim());
    
    if (rowToDelete) { await rowToDelete.delete(); refreshCache(); res.json({ success: true, message: "Question deleted" }); } 
    else { res.status(404).json({ success: false, message: "Question not found" }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getTalExamQuestions = async (req, res) => {
  try {
    if (useMysqlAssessments()) {
      const questions = await mysqlAssessmentAdmin.listQuestions('talentino');
      return res.json({ success: true, questions });
    }
    let questions = getCache().talQuestions.map(row => {
      return { id: getValByHeader(row, ['questionid']) || '', testNumber: getValByHeader(row, ['textnumber', 'testnumber']) || '', question: getValByHeader(row, ['question']) || '', optA: getValByHeader(row, ['optiona']) || '', optB: getValByHeader(row, ['optionb']) || '', optC: getValByHeader(row, ['optionc']) || '', optD: getValByHeader(row, ['optiond']) || '', correct: getValByHeader(row, ['correctoption']) || '', explanation: getValByHeader(row, ['explanation']) || '', status: getValByHeader(row, ['status']) || 'Active' };
    });
    res.json({ success: true, questions: questions.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getTalExamResults = async (req, res) => {
  try {
    const user = req.portalUser;
    if (useMysqlAssessments()) {
      const results = await mysqlAssessmentAdmin.listResults('talentino', user, isLearningAdmin, userHasBranch);
      return res.json({ success: true, results });
    }
    let results = (getCache().talResults || []).map(row => {
      return { timestamp: getValByHeader(row, ['timestamp']) || '', rollNo: getValByHeader(row, ['rollno']) || '', name: getValByHeader(row, ['name']) || '', email: getValByHeader(row, ['mailid', 'email']) || '', branch: getValByHeader(row, ['branch']) || '', testNumber: getValByHeader(row, ['testnumbercompleted']) || '', score: getValByHeader(row, ['score']) || '', total: getValByHeader(row, ['totalquestions']) || '', percentage: getValByHeader(row, ['percentage']) || '', timeTaken: getValByHeader(row, ['timetaken']) || '' };
    }).filter(result => isLearningAdmin(user) || userHasBranch(user, result.branch));
    res.json({ success: true, results: results.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.addTalExamQuestion = async (req, res) => {
  try {
    const { id, testNumber, question, optA, optB, optC, optD, correct, explanation, status } = req.body;
    if (useMysqlAssessments()) {
      await mysqlAssessmentAdmin.saveQuestion('talentino', { id, testNumber, question, optA, optB, optC, optD, correct, explanation, status }, req.portalUser, 'add');
      return res.json({ success: true, message: 'Question added' });
    }
    const sheet = doc.sheetsByTitle["Talentino_Questions"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const h = sheet.headerValues;
    await sheet.addRow({ [getFuzzyHeader(h, 'questionid')]: id, [getFuzzyHeader(h, 'testnumber')]: testNumber, [getFuzzyHeader(h, 'question')]: question, [getFuzzyHeader(h, 'optiona')]: optA, [getFuzzyHeader(h, 'optionb')]: optB, [getFuzzyHeader(h, 'optionc')]: optC, [getFuzzyHeader(h, 'optiond')]: optD, [getFuzzyHeader(h, 'correctoption')]: correct, [getFuzzyHeader(h, 'explanation')]: explanation, [getFuzzyHeader(h, 'status')]: status || 'Active' });
    refreshCache(); res.json({ success: true, message: "Question added" });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.updateTalExamQuestion = async (req, res) => {
  try {
    const { id, testNumber, question, optA, optB, optC, optD, correct, explanation, status } = req.body;
    if (useMysqlAssessments()) {
      await mysqlAssessmentAdmin.saveQuestion('talentino', { id, testNumber, question, optA, optB, optC, optD, correct, explanation, status }, req.portalUser, 'update');
      return res.json({ success: true, message: 'Talentino question updated successfully!' });
    }
    const sheet = doc.sheetsByTitle["Talentino_Questions"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const h = sheet.headerValues;
    const idHeader = getFuzzyHeader(h, 'questionid');
    const rowToUpdate = rows.find(r => (r.get(idHeader) || '').toString().trim() === id.toString().trim());
    
    if (rowToUpdate) {
      rowToUpdate.assign({ [getFuzzyHeader(h, 'questionid')]: id, [getFuzzyHeader(h, 'testnumber')]: testNumber, [getFuzzyHeader(h, 'question')]: question, [getFuzzyHeader(h, 'optiona')]: optA, [getFuzzyHeader(h, 'optionb')]: optB, [getFuzzyHeader(h, 'optionc')]: optC, [getFuzzyHeader(h, 'optiond')]: optD, [getFuzzyHeader(h, 'correctoption')]: correct, [getFuzzyHeader(h, 'explanation')]: explanation, [getFuzzyHeader(h, 'status')]: status || 'Active' });
      await rowToUpdate.save(); refreshCache(); res.json({ success: true, message: "Talentino question updated successfully!" });
    } else { res.status(404).json({ success: false, message: "Question ID not found." }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.deleteTalExamQuestion = async (req, res) => {
  try {
    const { id } = req.body;
    if (useMysqlAssessments()) {
      await mysqlAssessmentAdmin.saveQuestion('talentino', { id }, req.portalUser, 'delete');
      return res.json({ success: true, message: 'Question deleted' });
    }
    const sheet = doc.sheetsByTitle["Talentino_Questions"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const h = sheet.headerValues;
    const idHeader = getFuzzyHeader(h, 'questionid');
    const rowToDelete = rows.find(r => (r.get(idHeader) || '').toString().trim() === id.toString().trim());
    
    if (rowToDelete) { await rowToDelete.delete(); refreshCache(); res.json({ success: true, message: "Question deleted" }); } 
    else { res.status(404).json({ success: false, message: "Question not found" }); }
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getDrives = async (req, res) => {
  try {
    const user = req.portalUser;
    const canSeeAll = canManageEveryDrive(user);
    const isTpo = isPlacementTrackerTpo(user);
    const isBranchManager = isBranchManagerUser(user);
    const scope = String(req.query?.scope || '').toLowerCase();
    const branchScope = scope === 'branch';
    if (!canSeeAll && !isTpo && !isBranchManager) return res.status(403).json({ success: false, message: 'Placement drive tracking is not available for this role.' });

    const cache = getCache();
    if (!cache?.cacheUpdatedAt || !Array.isArray(cache.drives)) {
      void refreshCache();
      return res.status(503).json({ success: false, message: 'Placement drive records are still syncing. Please retry shortly.' });
    }
    const registrationRows = cache.drives;
    const eventRows = Array.isArray(cache.events) ? cache.events : [];
    const studentByRoll = new Map();
    const studentsByName = new Map();
    (cache.students || []).forEach(student => {
      const roll = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      const name = normalizePlacementText(getValByHeader(student, ['studentname', 'name']));
      if (roll && !studentByRoll.has(roll)) studentByRoll.set(roll, student);
      if (name) studentsByName.set(name, [...(studentsByName.get(name) || []), student]);
    });
    const eventInfoByRow = new Map();
    const eventInfos = [];
    
    // 1. SMART EVENT MAPPING: Grab ALL Placement Drives so even empty ones exist
    eventRows.forEach(row => {
       const type = getValByHeader(row, ['event', 'type', 'event_type']) || '';
       const identifiers = getPlacementDriveIdentifiers(row);
       if (identifiers.length && type.toLowerCase().includes('drive')) {
         const eventInfo = {
           driveId: getValByHeader(row, ['driveid', 'drivename']) || generatedPlacementDriveId(row) || getValByHeader(row, ['title']) || getValByHeader(row, ['eventid']) || identifiers[0],
           tpo: getValByHeader(row, ['tpo', 'tponame', 'placementofficer']) || '',
           owner: getPlacementDriveOwner(row),
           ownedByUser: placementDriveOwnedByUser(row, user),
           date: getValByHeader(row, ['dateoftheevent', 'date']) || '', 
           location: getValByHeader(row, ['eventhappeningin', 'location']) || '',
           branch: getValByHeader(row, ['branch', 'sittingbranch']) || '',
           course: getValByHeader(row, ['course', 'assignedcourse']) || '',
           hasApplicants: false
         };
         eventInfos.push(eventInfo);
         eventInfoByRow.set(row, eventInfo);
       }
    });

    // 2. Map actual registrations
    const drivesData = [];
    (registrationRows || []).forEach(row => {
      const dId = getValByHeader(row, ['driveid', 'drivename', 'eventid']) || getValByHeader(row, ['companyname']) || '';
      const matchingEvent = findPlacementDriveEvent(eventRows, row);
      const eventInfo = (matchingEvent && eventInfoByRow.get(matchingEvent)) || {};
      const studentName = getValByHeader(row, ['name', 'studentname']);
      const studentRoll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      const registrationStudent = (studentRoll && studentByRoll.get(studentRoll)) || (() => {
        const matches = studentsByName.get(normalizePlacementText(studentName)) || [];
        return matches.length === 1 ? matches[0] : null;
      })();
      const registrationOwner = getPlacementTpoOwner(row);
      const driveOwner = registrationOwner || eventInfo.owner || eventInfo.tpo || '';
      const rowBranch = getValByHeader(row, ['branch', 'sittingbranch']) || (registrationStudent && getValByHeader(registrationStudent, ['branch', 'sittingbranch'])) || eventInfo.branch;
      const rowCourse = getValByHeader(row, ['course']) || (registrationStudent && getValByHeader(registrationStudent, ['course', 'program'])) || eventInfo.course;
      const withinAssignedScope = hasPlacementBranchAccess(rowBranch, user);
      const belongsToOfficer = placementOwnerMatchesUser(driveOwner, user);
      if (!canSeeAll && (isTpo
        ? (branchScope ? !withinAssignedScope : !belongsToOfficer)
        : !withinAssignedScope)) return;
      // Mark that this drive has at least one student
      if (eventInfo.hasApplicants !== undefined) eventInfo.hasApplicants = true;

      drivesData.push({
        rowNumber: row.rowNumber,
        driveId: dId,
        name: studentName || (registrationStudent && getValByHeader(registrationStudent, ['studentname', 'name'])) || '',
        roll: getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']) || (registrationStudent && getValByHeader(registrationStudent, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'])) || '',
        phone: getValByHeader(row, ['contact', 'phone', 'mobilenumber']) || (registrationStudent && getValByHeader(registrationStudent, ['contact', 'phone', 'mobilenumber'])) || '',
        email: getValByHeader(row, ['mailid', 'studentemail', 'email', 'mail']) || (registrationStudent && getValByHeader(registrationStudent, ['mailid', 'email', 'mail'])) || '',
        course: rowCourse || '',
        branch: rowBranch || '',
        resume: getValByHeader(row, ['resume', 'cv']) || (registrationStudent && getValByHeader(registrationStudent, ['resume', 'cv'])) || '',
        qual: getValByHeader(row, ['qualification', 'qual']) || (registrationStudent && getValByHeader(registrationStudent, ['qualification', 'qual'])) || '',
        regStatus: getValByHeader(row, ['status']) || '',
        regDate: getValByHeader(row, ['registeddate', 'timestamp', 'date']) || '',
        studentStatus: getValByHeader(row, ['studentstatus']) || '',
        isInternationalPlacement: normalizeInternationalPlacementFlag(getValByHeader(row, ['internationalplacement', 'isinternationalplacement'])),
        remarks: getValByHeader(row, ['studentremarks', 'remarks', 'remark', 'tpo remarks']) || '',
        interviewDate: getValByHeader(row, ['interviewdate']) || '',
        interviewTime: getValByHeader(row, ['interviewtime', 'intervewtime']) || '',
        interviewVenue: getValByHeader(row, ['interviewvenue']) || '',
        statusHistory: (() => {
          const history = parsePlacementHistory(getValByHeader(row, ['statushistory']));
          if (history.length) return history;
          const status = getValByHeader(row, ['studentstatus']) || '';
          const remarks = getValByHeader(row, ['studentremarks', 'remarks', 'remark', 'tpo remarks']) || '';
          const interviewDate = getValByHeader(row, ['interviewdate']) || '';
          const interviewTime = getValByHeader(row, ['interviewtime', 'intervewtime']) || '';
          const interviewVenue = getValByHeader(row, ['interviewvenue']) || '';
          return status || remarks || interviewDate || interviewTime || interviewVenue
            ? [placementHistoryEntry({ status, remarks, interviewDate, interviewTime, interviewVenue, changedBy: driveOwner || 'Placement team', changedAt: getValByHeader(row, ['timestamp', 'registeddate', 'date']), event: 'Current record' })]
            : [];
        })(),
        driveTpo: driveOwner,
        driveDate: eventInfo.date || getValByHeader(row, ['dateofthedrive', 'drivedate', 'eventdate']) || '',
        driveLocation: eventInfo.location || getValByHeader(row, ['drivelocation', 'eventhappeningin', 'location']) || eventInfo.branch || ''
      });
    });

    // 3. 🚨 INJECT EMPTY DRIVES: If a drive has 0 students, send a "Dummy" row so it still shows up!
    eventInfos.forEach(eventInfo => {
      const withinAssignedScope = hasPlacementBranchAccess(eventInfo.branch, user);
      const ownedDrive = eventInfo.ownedByUser;
      if (branchScope) return;
      if (!canSeeAll && (isTpo ? !ownedDrive : !withinAssignedScope)) return;
      if (!eventInfo.hasApplicants) {
        drivesData.push({
          rowNumber: `empty-${normalizePlacementText(eventInfo.driveId)}`,
          driveId: eventInfo.driveId || '',
          name: 'NO_APPLICANTS',
          driveTpo: eventInfo.owner || eventInfo.tpo,
          driveDate: eventInfo.date,
          driveLocation: eventInfo.location || eventInfo.branch
        });
      }
    });
    
    res.json({ success: true, drives: drivesData.reverse(), lastSyncedAt: cache.cacheUpdatedAt || '' });
  } catch (err) { 
    res.status(500).json({ success: false, message: err.message }); 
  }
};

exports.updateDriveStatus = async (req, res) => {
  const { rowNumber, studentStatus, remarks, interviewDate, interviewTime, interviewVenue, selectedCcEmails, branchManagerCcBranch } = req.body;
  try {
    const numericRow = Number(rowNumber);
    const requestedDriveId = normalizePlacementText(req.body.driveId);
    const requestedRoll = normalizePlacementText(req.body.roll);
    const requestedName = normalizePlacementText(req.body.name);
    const requestedRegDate = normalizePlacementText(req.body.regDate);
    const hasRecordIdentity = Boolean(requestedDriveId && (requestedRoll || requestedName));
    if ((!Number.isInteger(numericRow) || numericRow < 2) && !hasRecordIdentity) return res.status(400).json({ success: false, message: 'A valid registration record is required.' });
    await loadDocInfo();
    const sheet = doc.sheetsByTitle['Drive_Registration'] || doc.sheetsByIndex.find(item => item.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes('driveregistration'));
    if (!sheet) return res.status(503).json({ success: false, message: 'The Drive Registration sheet is unavailable.' });
    const registrationHeaders = await ensurePlacementHeaders(sheet, ['Student Status', 'Student Remarks', ...placementTrackingHeaders]);
    let rows;
    if (hasRecordIdentity) {
      const sheetRows = await sheet.getRows();
      const matchingDriveRows = sheetRows.filter(row => {
        const driveId = normalizePlacementText(getValByHeader(row, ['driveid', 'drive id', 'drive_id', 'drivename', 'drive name']) || getValByHeader(row, ['eventid', 'event_id', 'companyname']));
        return driveId === requestedDriveId;
      });
      const matchingRows = matchingDriveRows.filter(row => {
        const roll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
        const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
        // Drive registrations often have no roll-number column. The UI may
        // enrich that row from the Data sheet, so use its saved student name
        // when the source registration itself has no roll number.
        if (requestedRoll && roll) return roll === requestedRoll;
        return Boolean(requestedName && name === requestedName);
      });
      const dateMatchedRows = requestedRegDate ? matchingRows.filter(row => normalizePlacementText(getValByHeader(row, ['registeddate', 'timestamp', 'date'])) === requestedRegDate) : [];
      const identityMatches = dateMatchedRows.length ? dateMatchedRows : matchingRows;
      let matchedRow = identityMatches.length === 1
        ? identityMatches[0]
        : identityMatches.find(row => Number(row.rowNumber) === numericRow) || null;
      if (!matchedRow && Number.isInteger(numericRow) && numericRow >= 2) {
        const rowAtRequestedNumber = sheetRows.find(row => Number(row.rowNumber) === numericRow);
        if (rowAtRequestedNumber) {
          const rowDriveId = normalizePlacementText(getValByHeader(rowAtRequestedNumber, ['driveid', 'drive id', 'drive_id', 'drivename', 'drive name']) || getValByHeader(rowAtRequestedNumber, ['eventid', 'event_id', 'companyname']));
          const rowRoll = normalizePlacementText(getValByHeader(rowAtRequestedNumber, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
          const rowName = normalizePlacementText(getValByHeader(rowAtRequestedNumber, ['studentname', 'name']));
          const sameDrive = !rowDriveId || rowDriveId === requestedDriveId;
          const sameStudent = requestedRoll && rowRoll
            ? rowRoll === requestedRoll
            : Boolean(requestedName && rowName === requestedName);
          if (sameDrive && sameStudent) matchedRow = rowAtRequestedNumber;
        }
      }
      if (identityMatches.length > 1 && !matchedRow) return res.status(409).json({ success: false, message: 'This drive registration matches multiple rows. Refresh the tracker and try again.' });
      rows = matchedRow ? [matchedRow] : [];
    } else {
      rows = await sheet.getRows({ offset: numericRow - 2, limit: 1 });
    }
    if (!rows.length) return res.status(404).json({ success: false, message: 'Registration row was not found.' });

    const user = req.portalUser;
    const canSeeAll = canManageEveryDrive(user);
    const isBranchManager = isBranchManagerUser(user);
    const isTpo = isPlacementTrackerTpo(user);
    if (!canSeeAll && !isTpo && !isBranchManager) return res.status(403).json({ success: false, message: 'Placement drive tracking is not available for this role.' });
    if (isTpo && !canSeeAll) {
      const matchingDrive = findPlacementDriveEvent(getCache()?.events || [], rows[0]);
      const registrationOwner = getPlacementTpoOwner(rows[0]);
      const driveOwner = registrationOwner || getPlacementDriveOwner(matchingDrive);
      if (!placementOwnerMatchesUser(driveOwner, user)) {
        return res.status(403).json({ success: false, message: 'You can update only registrations for your placement drives.' });
      }
    } else if (isBranchManager) {
      const matchingDrive = findPlacementDriveEvent(getCache()?.events || [], rows[0]);
      const studentName = getValByHeader(rows[0], ['name', 'studentname']);
      const studentRoll = normalizePlacementText(getValByHeader(rows[0], ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      const registrationStudent = (getCache()?.students || []).find(student => {
        const sourceRoll = normalizePlacementText(getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
        const sourceName = normalizePlacementText(getValByHeader(student, ['name', 'studentname']));
        return (studentRoll && sourceRoll === studentRoll) || (studentName && sourceName === normalizePlacementText(studentName));
      });
      const registrationBranch = getValByHeader(rows[0], ['branch', 'sittingbranch']) || (registrationStudent && getValByHeader(registrationStudent, ['branch', 'sittingbranch'])) || getValByHeader(matchingDrive, ['branch', 'sittingbranch', 'eventhappeningin', 'location']);
      if (!hasPlacementBranchAccess(registrationBranch, user)) {
        return res.status(403).json({ success: false, message: 'This registration is outside your assigned branches.' });
      }
    } else if (!canSeeAll && !isTpo) {
      const registrationOwner = getPlacementTpoOwner(rows[0]);
      if (registrationOwner && normalizePlacementText(registrationOwner) !== normalizePlacementText(user?.name)) {
        return res.status(403).json({ success: false, message: 'You can only update registrations for your own placement drives.' });
      }
      const matchingDrive = findPlacementDriveEvent(getCache()?.events || [], rows[0]);
      const driveOwner = getPlacementDriveOwner(matchingDrive);
      if (!registrationOwner && driveOwner && !placementOwnerMatchesUser(driveOwner, user)) {
        return res.status(403).json({ success: false, message: 'You can only update registrations for your own placement drives.' });
      }
      if (!isTpo && !registrationOwner && !driveOwner) {
        const registrationBranch = getValByHeader(rows[0], ['branch', 'sittingbranch']);
        const eventBranch = getValByHeader(matchingDrive, ['branch', 'sittingbranch', 'eventhappeningin', 'location']);
        if (!userHasBranch(user, registrationBranch || eventBranch)) {
          return res.status(403).json({ success: false, message: 'You can only update registrations for placement drives assigned to your branch.' });
        }
      }
    }

    const current = rows[0];
    const oldStatus = getValByHeader(current, ['studentstatus']);
    const oldRemarks = getValByHeader(current, ['studentremarks', 'remarks', 'remark', 'tpo remarks']);
    const oldInterviewDate = getValByHeader(current, ['interviewdate']);
    const oldInterviewTime = getValByHeader(current, ['interviewtime', 'intervewtime']);
    const oldInterviewVenue = getValByHeader(current, ['interviewvenue']);
    const oldInternationalPlacement = normalizeInternationalPlacementFlag(getValByHeader(current, ['internationalplacement', 'isinternationalplacement']));
    const cleanInterviewDate = interviewDate !== undefined ? formatIndiaDate(interviewDate) : undefined;
    const cleanInterviewTime = interviewTime !== undefined ? formatIndiaTime(interviewTime) : undefined;
    const nextStatus = studentStatus !== undefined ? studentStatus : oldStatus;
    const nextRemarks = remarks !== undefined ? remarks : oldRemarks;
    const nextInterviewDate = interviewDate !== undefined ? cleanInterviewDate : oldInterviewDate;
    const nextInterviewTime = interviewTime !== undefined ? cleanInterviewTime : oldInterviewTime;
    const nextInterviewVenue = interviewVenue !== undefined ? interviewVenue : oldInterviewVenue;
    const suppliedInternationalPlacement = req.body.isInternationalPlacement;
    const internationalPlacement = suppliedInternationalPlacement !== undefined
      ? normalizeInternationalPlacementFlag(suppliedInternationalPlacement)
      : oldInternationalPlacement;
    const isNextStatusPlaced = isDrivePlacedOutcome(nextStatus);
    if (isNextStatusPlaced && !internationalPlacement) {
      return res.status(422).json({ success: false, message: 'Choose whether this placement is International or within India before marking the student Placed.' });
    }
    const headers = registrationHeaders;
    const findHeader = aliases => findPlacementHeader(headers, aliases);
    const update = {};
    const setField = (aliases, value) => {
      const header = findHeader(aliases);
      if (header) update[header] = value;
      return header;
    };
    const studentStatusHeader = findHeader(['studentstatus']);
    const statusHistoryHeader = findHeader(['statushistory']);
    if (studentStatus !== undefined && !studentStatusHeader) return res.status(503).json({ success: false, message: 'The Student Status column could not be prepared in Drive_Registration. Reload and retry.' });
    if (!statusHistoryHeader) return res.status(503).json({ success: false, message: 'The status history column could not be prepared in Drive_Registration. Reload and retry.' });
    if (studentStatus !== undefined) setField(['studentstatus'], studentStatus);
    if (remarks !== undefined) setField(['studentremarks', 'tpo remarks', 'remarks', 'remark'], remarks);
    if (interviewDate !== undefined) setField(['interviewdate'], cleanInterviewDate);
    if (interviewTime !== undefined) setField(['interviewtime'], cleanInterviewTime);
    if (interviewVenue !== undefined) setField(['interviewvenue'], interviewVenue);
    if (internationalPlacement) setField(['internationalplacement'], internationalPlacement);
    if (!Object.keys(update).length) return res.status(400).json({ success: false, message: 'There are no placement drive changes to save.' });

    const changedAt = formatIndiaTimestamp();
    const nextHistory = appendPlacementHistory({ row: current, oldStatus, status: nextStatus, oldRemarks, remarks: nextRemarks, oldInterviewDate, interviewDate: nextInterviewDate, oldInterviewTime, interviewTime: nextInterviewTime, oldInterviewVenue, interviewVenue: nextInterviewVenue, changedBy: user?.name || 'Placement team', changedAt });
    update[statusHistoryHeader] = JSON.stringify(nextHistory);

    current.assign(update);
    await current.save();
    updateCachedRowData('drives', current.rowNumber, update);

    const studentRoll = getValByHeader(current, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']);
    const studentName = getValByHeader(current, ['name', 'studentname']);
    const student = (getCache()?.students || []).find(row => {
      const rowRoll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
      return studentRoll ? rowRoll === normalizePlacementText(studentRoll) : normalizePlacementText(getValByHeader(row, ['name', 'studentname'])) === normalizePlacementText(studentName);
    });
    // Only a Placed drive outcome is a placement record. Interview, offer,
    // pending, and rejection changes are preserved as TPO action-audit rows;
    // they must not create or overwrite a canonical placed record.
    let placedSheetWarning = '';
    if (isNextStatusPlaced) {
      const matchingDriveEvent = findPlacementDriveEvent(getCache()?.events || [], current);
      const driveName = getValByHeader(current, ['driveid', 'drivename', 'eventid', 'companyname']) || 'Placement Drive';
      const driveCompany = getValByHeader(current, ['companyname', 'company', 'employer', 'organization'])
        || getValByHeader(matchingDriveEvent, ['companyname', 'company', 'employer', 'organization', 'title', 'drivename'])
        || `Drive ${driveName}`;
      placedSheetWarning = await syncPositivePlacement({
      name: studentName || getValByHeader(student, ['studentname', 'name']),
      phone: getValByHeader(current, ['contact', 'phone']) || getValByHeader(student, ['contact', 'phone']),
      email: getValByHeader(current, ['mailid', 'email']) || getValByHeader(student, ['mailid', 'email']),
      roll: studentRoll || getValByHeader(student, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']),
      course: getValByHeader(current, ['course']) || getValByHeader(student, ['course']),
      branch: getValByHeader(current, ['branch', 'sittingbranch']) || getValByHeader(student, ['branch', 'sittingbranch']),
      qual: getValByHeader(current, ['qualification', 'qual']) || getValByHeader(student, ['qualification', 'qual']),
      resume: getValByHeader(current, ['resume', 'cv']) || getValByHeader(student, ['resume', 'cv']),
      jobId: `DRIVE - ${driveName}`,
      company: driveCompany,
      position: getValByHeader(current, ['position', 'role']) || 'Placement drive participant',
      placementOfficer: getValByHeader(current, ['placementofficer', 'tpo', 'tponame']) || getPlacementDriveOwner(findPlacementDriveEvent(getCache()?.events || [], current)) || user?.name || user?.email || '',
      status: 'Placed', joiningStatus: getValByHeader(current, ['joiningstatus']), remarks: nextRemarks,
      internationalPlacement,
      datePlaced: getValByHeader(current, ['dateplaced']) || changedAt, packageLpa: getValByHeader(current, ['package']),
      interviewDate: nextInterviewDate, interviewTime: nextInterviewTime, interviewVenue: nextInterviewVenue,
      statusHistory: JSON.stringify(nextHistory), entrySource: 'Placement Drive'
      });
    }

    const actionChanges = [];
    const recordActionChange = (label, before, after, wasProvided = true) => {
      if (!wasProvided || String(before ?? '').trim() === String(after ?? '').trim()) return;
      actionChanges.push(`${label}: ${String(before || '—').trim()} → ${String(after || '—').trim()}`);
    };
    recordActionChange('Status', oldStatus, nextStatus, studentStatus !== undefined);
    recordActionChange('Remarks', oldRemarks, nextRemarks, remarks !== undefined);
    recordActionChange('Interview date', oldInterviewDate, nextInterviewDate, interviewDate !== undefined);
    recordActionChange('Interview time', oldInterviewTime, nextInterviewTime, interviewTime !== undefined);
    recordActionChange('Interview venue', oldInterviewVenue, nextInterviewVenue, interviewVenue !== undefined);
    let actionLogWarning = '';
    if (actionChanges.length) {
      try {
        const studentRoll = getValByHeader(current, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']);
        const studentName = getValByHeader(current, ['name', 'studentname']);
        const student = (getCache()?.students || []).find(row => {
          const rowRoll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
          const rowName = normalizePlacementText(getValByHeader(row, ['name', 'studentname']));
          return (studentRoll && rowRoll === normalizePlacementText(studentRoll)) || (studentName && rowName === normalizePlacementText(studentName));
        });
        const driveName = getValByHeader(current, ['driveid', 'drive id', 'eventid', 'event_id', 'companyname']) || 'Placement Drive';
        const actionHistory = nextHistory[nextHistory.length - 1];
        const savedActionRow = await appendTpoActionLog({
          changedAt, changedBy: user?.name || getValByHeader(current, ['placementofficer', 'tpo', 'tponame']),
          studentName, studentContact: getValByHeader(current, ['contact', 'phone']) || getValByHeader(student, ['contact', 'phone']),
          studentEmail: getValByHeader(current, ['mailid', 'email']) || getValByHeader(student, ['mailid', 'email']),
          studentRoll, course: getValByHeader(current, ['course']) || getValByHeader(student, ['course']),
          branch: getValByHeader(current, ['branch', 'sittingbranch']) || getValByHeader(student, ['branch', 'sittingbranch']),
          qualification: getValByHeader(current, ['qualification', 'qual']) || getValByHeader(student, ['qualification', 'qual']),
          resume: getValByHeader(current, ['resume', 'cv']) || getValByHeader(student, ['resume', 'cv']),
          jobId: `DRIVE - ${driveName}`, company: driveName,
          position: getValByHeader(current, ['position', 'role']) || 'Placement drive participant',
          status: nextStatus, remarks: nextRemarks, interviewDate: nextInterviewDate,
          interviewTime: nextInterviewTime, interviewVenue: nextInterviewVenue,
          internationalPlacement,
          entrySource: 'Placement Drive', actionType: actionChanges.map(change => change.split(':')[0]).join(', '),
          actionDetails: actionChanges.join('\n'), historyEntry: actionHistory
        });
        actionLogWarning = savedActionRow?.placementProjectionWarning || '';
      } catch (error) {
        console.error('Placement drive action audit failed:', error.message);
        actionLogWarning = `The update was saved, but its action could not be appended to TPO_Log: ${error.message}`;
      }
    }

    const interviewDetailsChanged = String(oldInterviewDate || '') !== String(nextInterviewDate || '') || String(oldInterviewTime || '') !== String(nextInterviewTime || '') || String(oldInterviewVenue || '') !== String(nextInterviewVenue || '');
    let emailWarning = '';
    if (String(nextStatus || '').toLowerCase() !== String(oldStatus || '').toLowerCase() || (String(nextStatus || '').toLowerCase() === 'interview scheduled' && interviewDetailsChanged)) {
      const studentRoll = getValByHeader(current, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']) || '';
      const studentName = getValByHeader(current, ['name', 'studentname']) || '';
      const student = (getCache()?.students || []).find(row => {
        const rowRoll = normalizePlacementText(getValByHeader(row, ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll']));
        const rowName = normalizePlacementText(getValByHeader(row, ['name', 'studentname']));
        return (studentRoll && rowRoll === normalizePlacementText(studentRoll)) || (studentName && rowName === normalizePlacementText(studentName));
      });
      const studentEmail = getValByHeader(current, ['mailid', 'email']) || getValByHeader(student, ['mailid', 'email']) || '';
      if (studentEmail) {
        try {
          await checkAndSendStudentMails({ name: studentName || getValByHeader(student, ['name', 'studentname']), roll: studentRoll, email: studentEmail, company: getValByHeader(current, ['companyname', 'company', 'driveid']) || 'Placement Drive', position: getValByHeader(current, ['position', 'role']) || 'Placement Drive', jobId: getValByHeader(current, ['jobid', 'driveid']), branch: getValByHeader(current, ['branch', 'sittingbranch']), tpoName: getValByHeader(current, ['placementofficer', 'tpo']) || user?.name }, nextStatus, { date: nextInterviewDate, time: nextInterviewTime, venue: nextInterviewVenue, selectedCcEmails, branchManagerCcBranch, portalUser: user }, user?.email || '');
        } catch (error) { emailWarning = `Saved, but the student email could not be sent: ${error.message}`; }
      } else if (String(nextStatus || '').toLowerCase() === 'interview scheduled') emailWarning = 'Interview details were saved, but this student has no email address on file.';
    }
    refreshCache();
    res.json({ success: true, studentStatus: nextStatus, remarks: nextRemarks, interviewDate: nextInterviewDate, interviewTime: nextInterviewTime, interviewVenue: nextInterviewVenue, statusHistory: nextHistory, warning: [emailWarning, actionLogWarning, placedSheetWarning].filter(Boolean).join(' ') });
  } catch(err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getBranches = async (req, res) => {
  try {
    if (useMysqlTpoUserManagement()) {
      const branches = await mysqlBranches.listBranches();
      return res.json({ success: true, branches });
    }
    const cache = getCache();
    if (!cache || !cache.branches) return res.json({ success: true, branches: [] });

    const branches = cache.branches.map((row, index) => {
      let branchName = '';
      let regionName = '';
      
      if (typeof row.get === 'function') {
        branchName = row.get('Branch');
        regionName = row.get('Region / State') || row.get('Region');
      } else if (row._rawData && row._rawData.length > 2) {
        branchName = row._rawData[2];
        regionName = row._rawData[1];
      }
      
      return { 
        no: index + 1, 
        region: regionName || '', 
        branch: branchName || '',
        email: getValByHeader(row, ['email', 'branchemail', 'mailid']) || '',
        latitude: typeof row.get === 'function' ? (row.get('Latitude') || row.get('Lat') || '') : '',
        longitude: typeof row.get === 'function' ? (row.get('Longitude') || row.get('Lng') || row.get('Lon') || '') : ''
      };
    }).filter(b => b.branch !== '');

    if (branches.length === 0) {
      const fallbackList = [
        "Trivandrum", "Attingal", "Kollam", "Calicut", "Kannur", "Perinthalmanna", 
        "Palakkad", "Kochi", "Kottayam", "Thrissur", "Coimbatore", "Trichy", 
        "Salem", "Madurai", "Tirunelveli", "Tambaram", "Anna Nagar", "Chennai", 
        "Bangalore", "Mysore", "Mangalore", "Pune", "Mumbai", "Ramwadi", 
        "Nagpur", "Kolkata", "Bhopal", "Ranchi", "Global", "Bhubaneswar"
      ];
      fallbackList.forEach((b, i) => branches.push({ no: i + 1, region: 'System', branch: b }));
    }

    res.json({ success: true, branches });
  } catch (err) { 
    res.status(500).json({ success: false, message: err.message }); 
  }
};

exports.getInterviewCcOptions = async (req, res) => {
  const user = req.portalUser || {};
  const branch = String(req.query?.branch || '').trim();
  if (!isPlacementTrackerAdmin(user) && !isPlacementOfficer(user)) {
    return res.status(403).json({ success: false, message: 'Interview CC choices are available to placement staff only.' });
  }
  try {
    if (!branch) {
      const branchRows = useMysqlTpoUserManagement()
        ? await mysqlBranches.listBranches()
        : (getCache()?.branches || []).map((row, index) => ({
          no: index + 1,
          branch: getValByHeader(row, ['branch', 'branchname', 'branchlocation']),
          region: getValByHeader(row, ['region', 'state']),
        })).filter(item => item.branch);
      const visibleBranches = branchRows.map(item => ({ branch: item.branch, region: item.region || '' }));
      return res.json({ success: true, branches: visibleBranches });
    }
    let cache = getCache();
    if (!cache?.users && !useMysqlTpoUserManagement()) {
      await refreshCache();
      cache = getCache();
    }
    const recipients = await getInterviewCcOptionsForBranch(branch);
    const managerEmail = await resolvePlacementBranchManagerCc(branch, user);
    if (managerEmail && !recipients.some(item => item.email === managerEmail)) {
      recipients.unshift({ email: managerEmail, name: 'Branch Manager', role: 'Branch Manager' });
    }
    return res.json({ success: true, branch, managerEmail, recipients });
  } catch (error) {
    return res.status(503).json({ success: false, message: `Interview CC choices could not be loaded: ${String(error.message || error).slice(0, 220)}` });
  }
};

exports.addBranch = async (req, res) => {
  try {
    const { no, region, branch, email, latitude, longitude } = req.body;
    if (useMysqlTpoUserManagement()) {
      const created = await mysqlBranches.addBranch({ no, region, branch, email, latitude, longitude }, {
        name: req.portalUser?.name, email: req.portalUser?.email, requestId: req.requestId,
      });
      return res.json({ success: true, branch: created, message: 'Branch saved in MySQL.' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) return res.status(400).json({ success: false, message: 'Enter a valid branch email address.' });
    if (latitude !== '' && latitude !== undefined && (!Number.isFinite(Number(latitude)) || Number(latitude) < -90 || Number(latitude) > 90)) return res.status(400).json({ success: false, message: 'Latitude must be between -90 and 90.' });
    if (longitude !== '' && longitude !== undefined && (!Number.isFinite(Number(longitude)) || Number(longitude) < -180 || Number(longitude) > 180)) return res.status(400).json({ success: false, message: 'Longitude must be between -180 and 180.' });
    const sheet = doc.sheetsByTitle["Branches"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    await sheet.loadHeaderRow();
    let headers = sheet.headerValues || [];
    const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const find = names => headers.find(header => names.includes(normalized(header)));
    if (!find(['latitude', 'lat']) || !find(['longitude', 'long', 'lng', 'lon']) || !find(['email', 'branchemail', 'mailid'])) {
      headers = [...headers];
      if (!find(['latitude', 'lat'])) headers.push('Latitude');
      if (!find(['longitude', 'long', 'lng', 'lon'])) headers.push('Longitude');
      if (!find(['email', 'branchemail', 'mailid'])) headers.push('Email');
      await sheet.setHeaderRow(headers);
      await sheet.loadHeaderRow();
      headers = [...(sheet.headerValues || [])];
    }
    const header = names => headers.find(value => names.includes(normalized(value)));
    const newRow = {
      [header(['no', 'number', 'index']) || headers[0]]: no,
      [header(['regionstate', 'region', 'state']) || headers[1]]: region,
      [header(['branch', 'branchname', 'branchlocation']) || headers[2]]: branch,
      [header(['latitude', 'lat'])]: latitude || '',
      [header(['longitude', 'long', 'lng', 'lon'])]: longitude || '',
      [header(['email', 'branchemail', 'mailid'])]: email || ''
    };
    await sheet.addRow(newRow);
    refreshCache(); res.json({ success: true, message: "Branch saved" });
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.message }); }
};

exports.updateBranch = async (req, res) => {
  try {
    const { oldBranch, no, region, branch, email, latitude, longitude } = req.body;
    if (useMysqlTpoUserManagement()) {
      const updated = await mysqlBranches.updateBranch(oldBranch, { no, region, branch, email, latitude, longitude }, {
        name: req.portalUser?.name, email: req.portalUser?.email, requestId: req.requestId,
      });
      return res.json({ success: true, branch: updated, message: 'Branch updated in MySQL.' });
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) return res.status(400).json({ success: false, message: 'Enter a valid branch email address.' });
    if (latitude !== '' && latitude !== undefined && (!Number.isFinite(Number(latitude)) || Number(latitude) < -90 || Number(latitude) > 90)) return res.status(400).json({ success: false, message: 'Latitude must be between -90 and 90.' });
    if (longitude !== '' && longitude !== undefined && (!Number.isFinite(Number(longitude)) || Number(longitude) < -180 || Number(longitude) > 180)) return res.status(400).json({ success: false, message: 'Longitude must be between -180 and 180.' });
    const sheet = doc.sheetsByTitle["Branches"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    await sheet.loadHeaderRow();
    let headers = sheet.headerValues || [];
    const normalized = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const find = names => headers.find(header => names.includes(normalized(header)));
    if (!find(['latitude', 'lat']) || !find(['longitude', 'long', 'lng', 'lon']) || !find(['email', 'branchemail', 'mailid'])) {
      headers = [...headers];
      if (!find(['latitude', 'lat'])) headers.push('Latitude');
      if (!find(['longitude', 'long', 'lng', 'lon'])) headers.push('Longitude');
      if (!find(['email', 'branchemail', 'mailid'])) headers.push('Email');
      await sheet.setHeaderRow(headers);
      await sheet.loadHeaderRow();
      headers = [...(sheet.headerValues || [])];
    }
    const header = names => headers.find(value => names.includes(normalized(value)));
    const rows = await sheet.getRows();
    const branchHeader = header(['branch', 'branchname', 'branchlocation']) || headers[2];
    const rowToUpdate = rows.find(r => String(r.get(branchHeader) || '').trim() === String(oldBranch || '').trim());
    if (rowToUpdate) {
      rowToUpdate.set(header(['no', 'number', 'index']) || headers[0], no);
      rowToUpdate.set(header(['regionstate', 'region', 'state']) || headers[1], region);
      rowToUpdate.set(branchHeader, branch);
      rowToUpdate.set(header(['latitude', 'lat']), latitude || '');
      rowToUpdate.set(header(['longitude', 'long', 'lng', 'lon']), longitude || '');
      rowToUpdate.set(header(['email', 'branchemail', 'mailid']), email || '');
      await rowToUpdate.save(); refreshCache(); res.json({ success: true, message: "Branch updated" });
    } else { res.status(404).json({ success: false, message: "Branch not found" }); }
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.message }); }
};

exports.deleteBranch = async (req, res) => {
  try {
    const { branch } = req.body;
    if (useMysqlTpoUserManagement()) {
      await mysqlBranches.deleteBranch(branch, {
        name: req.portalUser?.name, email: req.portalUser?.email, requestId: req.requestId,
      });
      return res.json({ success: true, message: 'Branch deleted from MySQL.' });
    }
    const sheet = doc.sheetsByTitle["Branches"];
    if (!sheet) return res.status(404).json({ success: false, message: "Sheet not found" });
    const rows = await sheet.getRows();
    const rowToDelete = rows.find(r => r._rawData[2] === branch);
    if (rowToDelete) { await rowToDelete.delete(); refreshCache(); res.json({ success: true, message: "Branch deleted" }); } 
    else { res.status(404).json({ success: false, message: "Branch not found" }); }
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.message }); }
};

// =========================================================
// 🚨 TRAINER / TL DAILY LOGS
// =========================================================
exports.getTrainerLogs = (req, res) => {
  try {
    const cache = getCache();
    if (!cache || !cache.trainerLogs) return res.json({ success: true, logs: [] });
    
    let logs = cache.trainerLogs.map(row => {
      return {
        rowNumber: row.rowNumber,
        timestamp: getValByHeader(row, ['timestamp']) || '',
        branch: getValByHeader(row, ['branch']) || '',
        trainerName: getValByHeader(row, ['trainername', 'name']) || '',
        course: getValByHeader(row, ['course']) || '',
        studentCount: getValByHeader(row, ['studentcount']) || '',
        present: getValByHeader(row, ['present', 'currentlypresentinlab']) || '',
        absentees: getValByHeader(row, ['absentees', 'absent']) || '',
        feedbacks: getValByHeader(row, ['feedbacks', 'anyfeedbacks']) || '',
        resignations: getValByHeader(row, ['staffresignations']) || '',
        vacancy: getValByHeader(row, ['trainervacancy']) || '',
        tuv: getValByHeader(row, ['tuvregistration']) || '',
        mockTest: getValByHeader(row, ['mocktestconducted']) || ''
      };
    });
    res.json({ success: true, logs: logs.reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.addTrainerLog = async (req, res) => {
  try {
    const { branch, trainerName, course, studentCount, present, absentees, feedbacks } = req.body;
    const sheet = doc.sheetsByTitle['Trainer/TL_Log'] || doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '') === 'trainertllog');
    if (!sheet) return res.status(404).json({ success: false, message: "Trainer Log sheet missing." });
    const h = sheet.headerValues;
    
    await sheet.addRow({
      [getFuzzyHeader(h, 'timestamp')]: formatIndiaTimestamp(),
      [getFuzzyHeader(h, 'branch')]: branch,
      [getFuzzyHeader(h, 'trainername')]: trainerName,
      [getFuzzyHeader(h, 'course')]: course,
      [getFuzzyHeader(h, 'studentcount')]: studentCount,
      [getFuzzyHeader(h, 'currentlypresentinlab')]: present,
      [getFuzzyHeader(h, 'absentees')]: absentees,
      [getFuzzyHeader(h, 'anyfeedbacks')]: feedbacks
    });
    
    refreshCache(); 
    res.json({ success: true, message: "Daily log submitted!" });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.updateTrainerLog = async (req, res) => {
  const { rowNumber, resignations, vacancy, tuv, mockTest } = req.body;
  try {
    const sheet = doc.sheetsByTitle['Trainer/TL_Log'] || doc.sheetsByIndex.find(s => s.title.toLowerCase().replace(/[^a-z0-9]/g, '') === 'trainertllog');
    if (!sheet) return res.status(404).json({ success: false, message: 'Trainer Log sheet missing.' });
    const rows = await sheet.getRows({ offset: parseInt(rowNumber) - 2, limit: 1 });
    if (rows.length > 0) {
      const h = sheet.headerValues;
      rows[0].assign({
        [getFuzzyHeader(h, 'staffresignations')]: resignations,
        [getFuzzyHeader(h, 'trainervacancy')]: vacancy,
        [getFuzzyHeader(h, 'tuvregistration')]: tuv,
        [getFuzzyHeader(h, 'mocktestconducted')]: mockTest
      });
      await rows[0].save();
      refreshCache();
      res.json({ success: true, message: "TL details updated!" });
    } else {
      res.status(404).json({ success: false, message: "Record not found." });
    }
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// =========================================================
// 🚨 SECURITY ACTIVITY LOGS (SUPER ADMIN ONLY)
// =========================================================
const securitySessionHeaders = ['Security Session ID', 'Session Started At', 'Last Activity At', 'Last Seen At', 'Active Seconds'];
const findSecurityLogSheet = () => doc.sheetsByIndex.find(sheet => normalizePlacementText(sheet.title).includes('securitylogs')) || null;

async function ensureSecuritySessionColumns(sheet) {
  await sheet.loadHeaderRow();
  const headers = [...(sheet.headerValues || [])];
  const existing = new Set(headers.map(normalizePlacementText));
  const missing = securitySessionHeaders.filter(header => !existing.has(normalizePlacementText(header)));
  // MySQL archive columns are fixed to the imported source sheet schema.
  if (missing.length && !usesSheetTables()) await sheet.setHeaderRow([...headers, ...missing]);
}

async function recordSecuritySessionStart(user, req) {
  if (!user?.securitySessionId) return;
  await loadDocInfo();
  const sheet = findSecurityLogSheet();
  if (!sheet) return;
  await ensureSecuritySessionColumns(sheet);
  const headers = sheet.headerValues || [];
  const rowData = {};
  const set = (aliases, value) => {
    const wanted = new Set(aliases.map(normalizePlacementText));
    const header = headers.find(item => wanted.has(normalizePlacementText(item)));
    if (header) rowData[header] = value ?? '';
  };
  const rawIp = req?.ip || req?.socket?.remoteAddress || 'Unknown IP';
  const uaInfo = parseUserAgent(req?.headers?.['user-agent'] || '');
  const startedAt = user.sessionStartedAt || new Date().toISOString();
  set(['Timestamp', 'TimeStamp'], formatIndiaTimestamp());
  set(['User Name', 'UserName', 'Name'], user.name || '');
  set(['Email', 'Mail ID'], user.email || '');
  set(['Role'], user.role || '');
  set(['Branch'], user.sittingBranch || 'All Branches');
  set(['IP Address', 'IPAddress', 'IP'], String(rawIp).replace('::ffff:', '').trim());
  set(['Device'], uaInfo.device);
  set(['OS'], uaInfo.os);
  set(['Browser'], uaInfo.browser);
  set(['Status'], 'Active');
  set(['Security Session ID'], user.securitySessionId);
  set(['Session Started At'], startedAt);
  set(['Last Activity At'], startedAt);
  set(['Last Seen At'], startedAt);
  set(['Active Seconds'], 0);
  const saved = await sheet.addRow(rowData);
  const cache = getCache();
  if (cache) cache.securityLogs = [...(cache.securityLogs || []), saved];
}

async function persistSecuritySessionActivity(user, activity = {}) {
  if (useMysqlTpoAuth()) {
    const userId = Number(user?.id || user?.userId);
    if (!Number.isSafeInteger(userId) || userId < 1) return;
    const now = Date.now();
    const start = Date.parse(user.sessionStartedAt || '');
    const maxSeconds = Number.isFinite(start) ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
    const requestedSeconds = Number(activity.activeSeconds);
    const activeSeconds = Math.min(maxSeconds, Math.max(0, Number.isFinite(requestedSeconds) ? requestedSeconds : 0));
    const activityTime = Date.parse(activity.lastActivityAt || '');
    const lastActivityAt = Number.isFinite(activityTime) && activityTime <= now + 60_000
      ? new Date(Math.min(activityTime, now)).toISOString()
      : new Date(now).toISOString();
    await mysqlPool.query(
      `UPDATE audit_events
          SET details = JSON_SET(CASE WHEN JSON_VALID(details) THEN details ELSE JSON_OBJECT() END,
            '$.activeSeconds', ?, '$.lastActivityAt', ?)
        WHERE actor_user_id = ? AND action = 'staff.login'
        ORDER BY occurred_at DESC LIMIT 1`,
      [activeSeconds, lastActivityAt, userId],
    );
    return;
  }
  const sessionId = String(user?.securitySessionId || '').trim();
  if (!sessionId) return;
  const cache = getCache();
  const row = (cache?.securityLogs || []).find(item => getValByHeader(item, ['securitysessionid']) === sessionId);
  if (!row) return;
  const lastSeen = Date.parse(getValByHeader(row, ['lastseenat']) || '');
  if (Number.isFinite(lastSeen) && Date.now() - lastSeen < 120_000) return;
  const sheet = row._worksheet || findSecurityLogSheet();
  if (!sheet) return;
  const now = Date.now();
  const start = Date.parse(user.sessionStartedAt || getValByHeader(row, ['sessionstartedat']) || '');
  const maxSeconds = Number.isFinite(start) ? Math.max(0, Math.floor((now - start) / 1000)) : 0;
  const previousSeconds = Math.max(0, Number(getValByHeader(row, ['activeseconds'])) || 0);
  const requestedSeconds = Math.max(0, Number(activity.activeSeconds) || 0);
  const activeSeconds = Math.min(maxSeconds, Math.max(previousSeconds, requestedSeconds));
  const activityTime = Date.parse(activity.lastActivityAt || '');
  const validActivityTime = Number.isFinite(activityTime) && activityTime <= now + 60_000 && (!Number.isFinite(start) || activityTime >= start - 60_000)
    ? new Date(Math.min(activityTime, now)).toISOString()
    : getValByHeader(row, ['lastactivityat']) || new Date(now).toISOString();
  await updateCachedSheetRow(sheet, row, {
    'Last Activity At': validActivityTime,
    'Last Seen At': new Date(now).toISOString(),
    'Active Seconds': activeSeconds,
    Status: 'Active',
  });
}

exports.getSecurityLogs = async (req, res) => {
  try {
    if (useMysqlTpoAuth()) {
      const [rows] = await mysqlPool.query(
        `SELECT ae.id AS event_id, ae.occurred_at, u.email, u.full_name, u.role, u.sitting_branch_id, ae.details
           FROM users u
           LEFT JOIN audit_events ae ON ae.actor_user_id = u.id AND ae.action = 'staff.login'
          WHERE JSON_UNQUOTE(JSON_EXTRACT(u.metadata, '$.source')) IN ('shared_operations:Contact', 'shared_operations:User')
          ORDER BY ae.occurred_at DESC
          LIMIT 3000`,
      );
      const logs = rows.map(row => {
        const details = row.details && typeof row.details === 'object'
          ? row.details
          : (() => { try { return JSON.parse(row.details || '{}'); } catch { return {}; } })();
        const ua = parseUserAgent(String(details.userAgent || ''));
        const timestamp = row.occurred_at ? new Date(row.occurred_at).toISOString() : '';
        return {
          userId: row.event_id ? String(row.email || '').toLowerCase() : String(row.email || '').toLowerCase(),
          timestamp,
          sessionStartedAt: timestamp,
          lastSeenAt: timestamp,
          lastActivityAt: details.lastActivityAt || timestamp,
          userName: row.full_name || '',
          email: row.email || '',
          role: String(row.role || '').replace(/_/g, ' '),
          branch: row.sitting_branch_id || '',
          ipAddress: details.ipAddress || '',
          device: ua.device,
          os: ua.os,
          browser: ua.browser,
          status: 'Signed in',
          activeSeconds: details.activeSeconds ?? '',
        };
      });
      return res.json({ success: true, logs });
    }
    const cache = getCache();
    if (!cache || !cache.securityLogs) return res.json({ success: true, logs: [] });

    let logs = cache.securityLogs.map(row => {
      return {
        rowNumber: row.rowNumber,
        timestamp: getValByHeader(row, ['timestamp']) || '',
        userName: getValByHeader(row, ['username', 'name']) || '',
        email: getValByHeader(row, ['email', 'mailid']) || '',
        role: getValByHeader(row, ['role']) || '',
        branch: getValByHeader(row, ['branch']) || '',
        ipAddress: getValByHeader(row, ['ipaddress', 'ip']) || '',
        device: getValByHeader(row, ['device']) || 'Desktop',
        os: getValByHeader(row, ['os']) || '',
        browser: getValByHeader(row, ['browser']) || '',
        status: getValByHeader(row, ['status']) || 'Active',
        securitySessionId: getValByHeader(row, ['securitysessionid']) || '',
        sessionStartedAt: getValByHeader(row, ['sessionstartedat']) || '',
        lastActivityAt: getValByHeader(row, ['lastactivityat']) || '',
        lastSeenAt: getValByHeader(row, ['lastseenat']) || '',
        activeSeconds: getValByHeader(row, ['activeseconds']) || '',
      };
    });

    res.json({ success: true, logs: logs.filter(l => l.email !== '').reverse() });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.verifySession = async (req, res) => {
  const { email, sessionToken } = req.body;
  const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 254);
  req.auditAttempt = cleanEmail ? { kind: 'session-verification', identifier: cleanEmail } : null;
  if (!email || !sessionToken) {
    req.auditReason = 'Session verification request was missing its account ID or token.';
    req.auditResult = 'Rejected';
    return res.json({ valid: false, reason: 'MISSING_PAYLOAD' });
  }

  if (useMysqlTpoAuth()) {
    let checkedSession;
    try {
      checkedSession = await getMysqlSessionAccount(cleanEmail, sessionToken);
    } catch (error) {
      req.auditReason = 'Session verification could not reach the MySQL account store.';
      req.auditDetails = { mysqlAuthEnabled: true };
      req.auditResult = 'Unavailable';
      console.error('[TPO AUTH] MySQL session verification failed:', error.message);
      return res.status(503).json({ valid: null, reason: 'AUTH_SOURCE_UNAVAILABLE', message: 'Session check is temporarily unavailable. Please retry shortly.' });
    }
    if (!checkedSession) {
      req.auditReason = 'Session could not be matched to an active MySQL staff account; it may be expired, revoked, or disabled.';
      req.auditDetails = { mysqlAuthEnabled: true, accountRecordAvailable: false };
      req.auditResult = 'Rejected';
      return res.json({ valid: false, reason: 'SESSION_EXPIRED', message: 'Your session expired. Please sign in again.' });
    }
    req.auditActor = checkedSession.user;
    req.auditResult = 'Success';
    void persistSecuritySessionActivity(checkedSession.user, req.body).catch(error => console.warn('[SECURITY ACTIVITY] Could not update session duration:', error.message));
    const row = checkedSession.account.row;
    return res.json({
      valid: true,
      expiresIn: SESSION_TOKEN_TTL_MS,
      profile: {
        photo: row.profile_photo_url || '',
        position: row.position_title || '',
        description: row.description || '',
      },
    });
  }

  const sessionCache = usesSheetTables() ? await loadStaffAuthCache() : getCache();
  const user = getSessionUserFromCache(cleanEmail, sessionToken, sessionCache);
  if (!user) {
    const cache = sessionCache;
    const authSourcesHealthy = Boolean(cache?.authCacheReady && cache.authSheetsHealthy?.contacts && cache.authSheetsHealthy?.users);
    if (!authSourcesHealthy) {
      req.auditReason = 'Session verification was postponed because one or more account sheets are temporarily unavailable.';
      req.auditDetails = {
        authCacheReady: Boolean(cache?.authCacheReady),
        accountRecordAvailable: Boolean(getCurrentAccountRow(cleanEmail, cache)),
        authSheetsHealthy: cache?.authSheetsHealthy || {}
      };
      req.auditResult = 'Unavailable';
      return res.status(503).json({ valid: null, reason: 'AUTH_SOURCE_UNAVAILABLE', message: 'Session check is temporarily unavailable. Your sign-in is being kept active while account data syncs.' });
    }
    req.auditReason = cache?.authCacheReady
      ? 'Session could not be matched to an active account; it may be expired, revoked, or disabled.'
      : 'Session could not be revalidated because the account cache was not ready.';
    req.auditDetails = {
      authCacheReady: Boolean(cache?.authCacheReady),
      accountRecordAvailable: Boolean(getCurrentAccountRow(cleanEmail, cache)),
      authSheetsHealthy: cache?.authSheetsHealthy || {}
    };
    req.auditResult = 'Rejected';
    return res.json({ valid: false, reason: 'SESSION_EXPIRED', message: 'Your session expired. Please sign in again.' });
  }
  req.auditActor = user;
  req.auditResult = 'Success';
  void persistSecuritySessionActivity(user, req.body).catch(error => console.warn('[SECURITY ACTIVITY] Could not update session duration:', error.message));
  const accountRow = getCurrentAccountRow(cleanEmail, sessionCache);
  return res.json({
    valid: true,
    expiresIn: SESSION_TOKEN_TTL_MS,
    profile: accountRow ? {
      photo: getValByHeader(accountRow, ['profilephoto', 'profilephotourl', 'profileimageurl', 'photo']),
      position: getValByHeader(accountRow, ['position', 'designation']),
      description: getValByHeader(accountRow, ['description', 'descripation', 'bio', 'profiledescription', 'profilebio'])
    } : undefined
  });
};

const getSessionUserFromCache = (email, sessionToken, cache) => {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !sessionToken) return null;

  const row = getCurrentAccountRow(cleanEmail, cache);
  if (!row || !isAccountEnabled(row)) return null;
  const currentVersion = getAccountVersion(accountAuthState(row));
  const expectedVersion = invalidatedAccountVersions.has(cleanEmail)
    ? invalidatedAccountVersions.get(cleanEmail)
    : currentVersion;
  if (!expectedVersion || expectedVersion !== currentVersion) return null;
  return readPortalSessionToken(cleanEmail, sessionToken, expectedVersion);
};

exports.getSessionUser = (email, sessionToken) => getSessionUserFromCache(email, sessionToken, getCache());

async function getMysqlSessionAccount(email, sessionToken) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !sessionToken) return null;
  const account = await mysqlTpoAuth.findAccountByEmail(cleanEmail);
  if (!account || !mysqlTpoAuth.isAccountEnabled(account.row)) return null;
  const currentVersion = getAccountVersion(account.authState);
  const signedUser = readPortalSessionToken(cleanEmail, sessionToken, currentVersion);
  if (!signedUser) return null;
  const user = { ...account.sessionUser, loginId: signedUser.loginId || account.sessionUser.loginId };
  return { account, user };
}

exports.getSessionUserAsync = async (email, sessionToken) => {
  if (!useMysqlTpoAuth()) {
    if (!usesSheetTables()) return exports.getSessionUser(email, sessionToken);
    const cache = await loadStaffAuthCache();
    return getSessionUserFromCache(email, sessionToken, cache);
  }
  const checkedSession = await getMysqlSessionAccount(email, sessionToken);
  return checkedSession?.user || null;
};

// =========================================================
// 🚨 SUBMIT TPO ACTIVITY STATS
// =========================================================
const MAX_TPO_MONTHLY_ACTIVITY_ITEMS = 100;
exports.updateTpoActivity = async (req, res) => {
  const { companiesVisited, branchVideos, branchPosters, reportMonth, activityItems } = req.body || {};
  const user = req.portalUser || {};
  const isAdmin = isPlacementTrackerAdmin(user);
  const tpoName = String(isAdmin ? (req.body?.tpoName || user.name || '') : (user.name || '')).trim();
  if (!isAdmin && !isPlacementTrackerTpo(user)) {
    return res.status(403).json({ success: false, message: 'Monthly placement activity is available to TPOs and placement administrators.' });
  }
  if (!tpoName) return res.status(401).json({ success: false, message: 'Sign in again before submitting activity.' });
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(reportMonth || ''))) {
    return res.status(400).json({ success: false, message: 'Choose a valid report month.' });
  }
  const typedActivityWasProvided = Object.prototype.hasOwnProperty.call(req.body || {}, 'activityItems');
  const activityTypeSet = new Set(['company_visit', 'instagram_poster', 'instagram_video', 'linkedin_post', 'linkedin_video']);
  let normalizedActivityItems = [];
  let activityText = {
    companyNamesVisited: req.body?.companyNamesVisited || '',
    posterLinks: req.body?.posterLinks || '',
    videoLinks: req.body?.videoLinks || '',
    linkedinLinks: req.body?.linkedinLinks || '',
    instagramLinks: req.body?.instagramLinks || ''
  };
  let normalizedCounts = { companiesVisited, branchVideos, branchPosters };
  if (typedActivityWasProvided) {
    if (!Array.isArray(activityItems)) return res.status(400).json({ success: false, message: 'Activity entries must be a list.' });
    if (activityItems.length > MAX_TPO_MONTHLY_ACTIVITY_ITEMS) return res.status(400).json({ success: false, message: `Add up to ${MAX_TPO_MONTHLY_ACTIVITY_ITEMS} activity entries per month.` });
    for (const item of activityItems) {
      const type = String(item?.type || '').trim().toLowerCase();
      if (!activityTypeSet.has(type)) return res.status(400).json({ success: false, message: 'Choose a supported activity type for every entry.' });
      if (type === 'company_visit') {
        if (!Array.isArray(item.companies) || item.companies.length > 10) return res.status(400).json({ success: false, message: 'Each company visit entry can list up to 10 companies.' });
        const companies = item.companies.map(company => String(company || '').trim()).filter(Boolean);
        if (companies.some(company => company.length > 180)) return res.status(400).json({ success: false, message: 'Company names must be 180 characters or fewer.' });
        if (companies.length) normalizedActivityItems.push({ type, companies });
        continue;
      }
      const title = String(item?.title || '').trim();
      if (title.length > 180) return res.status(400).json({ success: false, message: 'Poster and video titles must be 180 characters or fewer.' });
      const value = String(item?.value || '').trim();
      const requestedStatus = String(item?.postingStatus || '').trim().toLowerCase();
      const postingStatus = requestedStatus === 'completed' || requestedStatus === 'pending'
        ? requestedStatus
        : (value ? 'completed' : 'pending');
      if (!value && postingStatus === 'completed') return res.status(400).json({ success: false, message: 'Add the published link or set the posting status to Pending to post.' });
      if (!value) {
        normalizedActivityItems.push({ type, title, value: '', postingStatus });
        continue;
      }
      if (value.length > 1800) return res.status(400).json({ success: false, message: 'Activity links must be 1,800 characters or fewer.' });
      try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('invalid protocol');
      } catch {
        return res.status(400).json({ success: false, message: `Enter a valid http or https URL for ${type.replace(/_/g, ' ')}.` });
      }
      normalizedActivityItems.push({ type, title, value, postingStatus });
    }
    const seenMediaItems = new Set();
    normalizedActivityItems = normalizedActivityItems.filter(item => {
      if (item.type === 'company_visit') return true;
      const key = `${item.type}|${item.value.toLowerCase() || normalizePlacementText(item.title)}`;
      if (seenMediaItems.has(key)) return false;
      seenMediaItems.add(key);
      return true;
    });
    const companies = [...new Map(normalizedActivityItems.filter(item => item.type === 'company_visit').flatMap(item => item.companies).map(company => [normalizePlacementText(company), company])).values()];
    const linksOfType = type => normalizedActivityItems.filter(item => item.type === type && item.postingStatus === 'completed' && item.value).map(item => item.value);
    const uniqueLinks = values => [...new Map(values.map(value => [value.toLowerCase(), value])).values()];
    const instagramPosterLinks = uniqueLinks(linksOfType('instagram_poster'));
    const instagramVideoLinks = uniqueLinks(linksOfType('instagram_video'));
    const linkedinPostLinks = uniqueLinks(linksOfType('linkedin_post'));
    const linkedinVideoLinks = uniqueLinks(linksOfType('linkedin_video'));
    activityText = {
      companyNamesVisited: companies.join('\n'),
      posterLinks: [...instagramPosterLinks, ...linkedinPostLinks].join('\n'),
      videoLinks: [...instagramVideoLinks, ...linkedinVideoLinks].join('\n'),
      linkedinLinks: [...linkedinPostLinks, ...linkedinVideoLinks].join('\n'),
      instagramLinks: [...instagramPosterLinks, ...instagramVideoLinks].join('\n')
    };
    normalizedCounts = {
      companiesVisited: companies.length,
      branchVideos: instagramVideoLinks.length + linkedinVideoLinks.length,
      branchPosters: instagramPosterLinks.length + linkedinPostLinks.length
    };
    if (JSON.stringify(normalizedActivityItems).length > 45000) return res.status(400).json({ success: false, message: 'The activity list is too large. Shorten the company names or links and try again.' });
  }
  const values = [normalizedCounts.companiesVisited, normalizedCounts.branchVideos, normalizedCounts.branchPosters];
  if (values.some(value => value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) || Number(value) < 0)) {
    return res.status(400).json({ success: false, message: 'Enter a zero or positive number for each activity count.' });
  }

  const reportTextFields = ['companyNamesVisited', 'posterLinks', 'videoLinks', 'linkedinLinks', 'instagramLinks'];
  const normalizedText = {};
  for (const field of reportTextFields) {
    const raw = String(activityText[field] || '').trim();
    const maxLength = typedActivityWasProvided && field === 'companyNamesVisited' ? 36000 : 12000;
    if (raw.length > maxLength) return res.status(400).json({ success: false, message: `${field} is too long (maximum ${maxLength.toLocaleString('en-IN')} characters).` });
    const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const maxLines = typedActivityWasProvided && field === 'companyNamesVisited' ? 200 : 100;
    if (lines.length > maxLines) return res.status(400).json({ success: false, message: `${field} can contain up to ${maxLines} lines.` });
    if (field !== 'companyNamesVisited') {
      const invalidLink = lines.find(line => {
        try { return !['http:', 'https:'].includes(new URL(line).protocol); }
        catch { return true; }
      });
      if (invalidLink) return res.status(400).json({ success: false, message: `Enter valid http or https URLs in ${field}.` });
    }
    normalizedText[field] = lines.join('\n');
  }
  try {
    const uniqueCompanies = [...new Set(normalizedText.companyNamesVisited.split('\n').map(value => normalizePlacementText(value)).filter(Boolean))].length;
    const posterLinksCount = normalizedText.posterLinks ? normalizedText.posterLinks.split('\n').length : 0;
    const videoLinksCount = normalizedText.videoLinks ? normalizedText.videoLinks.split('\n').length : 0;
    const savedStatsRow = await syncTpoStats(tpoName, {
      'Companies Visited': typedActivityWasProvided ? Number(normalizedCounts.companiesVisited) : Math.max(Number(normalizedCounts.companiesVisited), uniqueCompanies),
      'Branch Videos': typedActivityWasProvided ? Number(normalizedCounts.branchVideos) : Math.max(Number(normalizedCounts.branchVideos), videoLinksCount),
      'Branch Posters': typedActivityWasProvided ? Number(normalizedCounts.branchPosters) : Math.max(Number(normalizedCounts.branchPosters), posterLinksCount),
      'Company Names Visited': normalizedText.companyNamesVisited,
      'Poster Links': normalizedText.posterLinks,
      'Video Links': normalizedText.videoLinks,
      'LinkedIn Links': normalizedText.linkedinLinks,
      'Instagram Links': normalizedText.instagramLinks,
      'Activity Items': typedActivityWasProvided ? JSON.stringify(normalizedActivityItems) : ''
    }, reportMonth);
    const liveCache = getCache();
    const statsSheet = doc.sheetsByTitle['TPO_Stats'];
    if (liveCache && Array.isArray(liveCache.tpoStats) && savedStatsRow && statsSheet) {
      const headers = statsSheet.headerValues || [];
      const cachedRow = {
        _worksheet: statsSheet,
        _rawData: headers.map(header => String(savedStatsRow.get(header) ?? '')),
        rowNumber: savedStatsRow.rowNumber
      };
      const savedMonth = getValByHeader(cachedRow, ['reportmonth']);
      const savedOwner = normalizePlacementText(getValByHeader(cachedRow, ['user', 'tponame', 'placementofficer']));
      let cacheIndex = liveCache.tpoStats.findIndex(row => Number(row?.rowNumber) === Number(cachedRow.rowNumber));
      if (cacheIndex < 0) cacheIndex = liveCache.tpoStats.findIndex(row =>
        normalizePlacementText(getValByHeader(row, ['user', 'tponame', 'placementofficer'])) === savedOwner
        && getValByHeader(row, ['reportmonth']) === savedMonth
      );
      if (cacheIndex >= 0) liveCache.tpoStats[cacheIndex] = cachedRow;
      else liveCache.tpoStats.push(cachedRow);
    }
    res.json({ success: true, message: "Activity stats updated successfully!" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const MONTHLY_TPO_REPORT_RECIPIENT = 'gifty@ipcsglobal.com';
const MONTHLY_REPORT_MAIN_COURSES = MAIN_PLACEMENT_COURSES;
const monthlyReportEscape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const monthlyReportLines = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const monthlyReportMainCourse = value => {
  const course = String(value || '').trim().toLowerCase().replace(/[_&\/+-]+/g, ' ').replace(/\s+/g, ' ');
  if (!course) return '';
  if (course.includes('bms') || course.includes('cctv') || course.includes('building management')) return 'BMS AND CCTV';
  if (course.includes('embedded') || course.includes('iot') || course.includes('internet of things') || course.includes('microcontroller') || course.includes('vlsi')) return 'Embedded and IoT';
  if (course.includes('automation') || course.includes('industrial') || course.includes('plc') || course.includes('scada') || course.includes('robotics') || course.includes('mechatronics')) return 'Industrial Automation';
  if (course.includes('digital') || course.includes('marketing') || /(^|[^a-z])dm([^a-z]|$)/.test(course) || /^(accdm|aidm|pdmdm)$/.test(course.replace(/[^a-z]/g, '')) || ['seo', 'social media marketing', 'content marketing'].some(token => course.includes(token))) return 'Digital Marketing';
  if (course.includes('information technology') || /(^|[^a-z])it([^a-z]|$)/.test(course)
    || ['python', 'software', 'data science', 'data analytics', 'artificial intelligence', 'machine learning', 'cyber security', 'web development', 'java', 'php', 'full stack', 'mern', 'mean stack', 'cloud computing', 'networking', 'programming', 'dotnet', '.net', 'bde'].some(token => course.includes(token))) {
    return 'Information technology (IT)';
  }
  return '';
};
const monthlyReportPackage = value => {
  const raw = String(value || '').trim();
  const match = raw.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
  if (!match) return { raw, lpa: null };
  let amount = Number(match[0]);
  if (!Number.isFinite(amount)) return { raw, lpa: null };
  const normalized = raw.toLowerCase();
  if (/\b(month|monthly|per month)\b/.test(normalized)) amount = amount * 12 / 100000;
  else if (/\b(annual|yearly|per annum|pa)\b/.test(normalized) && !/lpa|lakhs?|lacs?/.test(normalized)) amount /= 100000;
  else if (!/lpa|lakhs?|lacs?/.test(normalized) && amount >= 1000) amount /= 100000;
  return { raw, lpa: amount };
};
const MONTHLY_REPORT_RAKESH_CC = 'rakesh@ipcsglobal.com';
const isValidReportEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
const getMonthlyReportRecipientDirectory = cache => {
  const byEmail = new Map();
  const recipientValue = (row, aliases) => {
    const sheetValue = getFirstNonEmptyValByHeader(row, aliases);
    if (sheetValue) return sheetValue;
    const normalizedAliases = new Set(aliases.map(normalizePlacementText));
    for (const key of Object.keys(row || {}).filter(key => !key.startsWith('_'))) {
      if (!normalizedAliases.has(normalizePlacementText(key))) continue;
      const value = String(row[key] ?? '').trim();
      if (value) return value;
    }
    return '';
  };
  const addRecipient = (row, fallbackRole) => {
    const email = String(recipientValue(row, ['email', 'mailid', 'mail']) || '').trim().toLowerCase();
    if (!isValidReportEmail(email) || [MONTHLY_TPO_REPORT_RECIPIENT, MONTHLY_REPORT_RAKESH_CC].includes(email)) return;
    const status = normalizePlacementText(recipientValue(row, ['status', 'accountstatus', 'userstatus']));
    if (/(inactive|disabled|suspended|terminated|deleted|blocked|left|revoked)/.test(status)) return;
    const name = String(recipientValue(row, ['name', 'tponame', 'placementofficer', 'username', 'fullname']) || '').trim();
    const position = String(recipientValue(row, ['role', 'portalrole', 'position', 'designation', 'title']) || fallbackRole || 'Portal user').trim();
    const branch = String(recipientValue(row, ['assignedbranches', 'assignedbranch', 'branch', 'sittingbranch', 'location']) || '').trim();
    const previous = byEmail.get(email);
    byEmail.set(email, previous ? {
      ...previous,
      name: previous.name === email ? (name || previous.name) : (previous.name || name),
      position: previous.position === 'Portal user' ? position : previous.position,
      branch: previous.branch || branch
    } : { email, name: name || email, position, branch });
  };
  (cache?.contacts || []).forEach(row => addRecipient(row, 'TPO'));
  (cache?.users || []).forEach(row => addRecipient(row, 'Portal user'));
  return [...byEmail.values()].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
};
const loadMonthlyReportRecipientDirectory = async cache => {
  if (usesSheetTables()) {
    const [contactData, userData] = await Promise.all([
      MysqlSheetArchiveService.records('Contact'),
      MysqlSheetArchiveService.records('User'),
    ]);
    return getMonthlyReportRecipientDirectory({
      contacts: makeArchiveSheetRows('Contact', contactData),
      users: makeArchiveSheetRows('User', userData),
    });
  }
  if (useMysqlTpoUserManagement() || useMysqlTpoAuth()) {
    const staff = await mysqlAdminUsers.listUsers({});
    return getMonthlyReportRecipientDirectory({
      contacts: staff.filter(account => account.sheet === 'Contact'),
      users: staff.filter(account => account.sheet !== 'Contact'),
    });
  }
  return getMonthlyReportRecipientDirectory(cache);
};
exports.getMonthlyReportRecipients = async (req, res) => {
  if (!isPlacementTrackerTpo(req.portalUser || {})) {
    return res.status(403).json({ success: false, message: 'Only TPOs can view monthly report recipients.' });
  }
  try {
    let cache = getCache();
    const mysqlStaffDirectory = useMysqlTpoUserManagement() || useMysqlTpoAuth();
    if (!cache && !mysqlStaffDirectory) { await refreshCache(); cache = getCache(); }
    if (!cache && !mysqlStaffDirectory) return res.status(503).json({ success: false, message: 'Portal users are still loading. Please retry.' });
    const senderEmail = String(req.portalUser?.email || '').trim().toLowerCase();
    return res.json({
      success: true,
      recipients: (await loadMonthlyReportRecipientDirectory(cache)).filter(recipient => recipient.email !== senderEmail)
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Could not load report recipients.' });
  }
};
exports.sendMonthlyTpoReport = async (req, res) => {
  const user = req.portalUser || {};
  if (!isPlacementTrackerTpo(user)) {
    return res.status(403).json({ success: false, message: 'Only TPOs can send the monthly report.' });
  }
  const month = String(req.body?.month || '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ success: false, message: 'Choose a valid report month.' });
  }
  const deliveryMode = String(req.body?.deliveryMode || 'gifty').trim().toLowerCase();
  if (!['gifty', 'gifty_rakesh_cc', 'gifty_custom_cc'].includes(deliveryMode)) {
    return res.status(400).json({ success: false, message: 'Choose a supported report delivery option.' });
  }
  const senderEmail = String(user.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
    return res.status(422).json({ success: false, message: 'Your portal account needs a valid email address so it can be copied on the report.' });
  }

  let cache = getCache();
  if (!cache) { await refreshCache(); cache = getCache(); }
  if (!cache) return res.status(503).json({ success: false, message: 'Placement data is still syncing. Please retry shortly.' });

  const availableReportRecipients = await loadMonthlyReportRecipientDirectory(cache);
  const requestedCcEmails = Array.isArray(req.body?.ccRecipients)
    ? [...new Set(req.body.ccRecipients.map(value => String(value || '').trim().toLowerCase()).filter(Boolean))]
    : [];
  if (deliveryMode === 'gifty_custom_cc') {
    const allowedCcEmails = new Set(availableReportRecipients.map(recipient => recipient.email));
    const invalidCcEmails = requestedCcEmails.filter(email =>
      !isValidReportEmail(email)
      || email === MONTHLY_TPO_REPORT_RECIPIENT
      || email === MONTHLY_REPORT_RAKESH_CC
      || email === senderEmail
      || !allowedCcEmails.has(email)
    );
    if (invalidCcEmails.length) {
      return res.status(400).json({ success: false, message: 'One or more selected CC recipients are no longer available. Reload the recipient list and try again.' });
    }
  }

  let sourceTpoLogs = [];
  try {
    sourceTpoLogs = await readLiveTpoLogRows();
  } catch (error) {
    console.error('Could not read the live TPO_Log for the monthly report:', error.message);
    return res.status(503).json({ success: false, message: `The monthly report could not verify placement records from TPO_Log: ${error.message}` });
  }

  const isAdmin = isPlacementTrackerAdmin(user);
  const userIdentities = [user.name, user.email, user.username, user.loginId, user.employeeId].map(normalizePlacementText).filter(Boolean);
  const isMonthDate = value => {
    if (!value) return false;
    const date = safeParseDate(value);
    return Boolean(date && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month);
  };
  const statMonth = row => {
    const explicitMonth = getValByHeader(row, ['reportmonth']);
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(explicitMonth)) return explicitMonth;
    const date = safeParseDate(getFirstNonEmptyValByHeader(row, ['timestamp', 'date']));
    return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : '';
  };
  const placementRows = sourceTpoLogs.filter(row => {
    if (isTpoActionLog(row, getValByHeader)) return false;
    if (normalizePlacementText(getValByHeader(row, ['status'])) !== 'placed') return false;
    if (!isMonthDate(getFirstNonEmptyValByHeader(row, ['dateplaced', 'timestamp', 'date']))) return false;
    if (isAdmin) return true;
    const owner = getPlacementTpoOwner(row);
    return placementOwnerMatchesUser(owner, user);
  });
  const resolvePlacementLocation = createPlacementLocationResolver(getValByHeader, cache);
  const internationalPlacementRows = placementRows.map(row => ({
    row,
    locationInfo: resolvePlacementLocation(row)
  })).filter(item => item.locationInfo.isInternationalPlacement);

  const activityRows = (cache.tpoStats || []).filter(row => {
    if (statMonth(row) !== month) return false;
    const owner = normalizePlacementText(getValByHeader(row, ['user', 'tponame', 'placementofficer']));
    return isAdmin || userIdentities.includes(owner);
  });
  const getMonthlyActivityItems = row => {
    const savedItems = getValByHeader(row, ['activityitems']);
    try {
      const parsed = JSON.parse(savedItems);
      const allowedTypes = new Set(['company_visit', 'instagram_poster', 'instagram_video', 'linkedin_post', 'linkedin_video']);
      if (Array.isArray(parsed)) return parsed.filter(item => item && typeof item === 'object' && allowedTypes.has(item.type)).map(item => ({
        ...item,
        title: String(item.title || ''),
        value: String(item.value || ''),
        postingStatus: item.postingStatus === 'completed' || item.postingStatus === 'pending'
          ? item.postingStatus
          : (item.value ? 'completed' : 'pending'),
        companies: Array.isArray(item.companies) ? item.companies.map(company => String(company || '').trim()).filter(Boolean) : []
      }));
    } catch {}
    const items = [];
    const companies = monthlyReportLines(getValByHeader(row, ['companynamesvisited']));
    for (let index = 0; index < companies.length; index += 10) items.push({ type: 'company_visit', companies: companies.slice(index, index + 10) });
    const legacyLinks = [
      ['posterlinks', 'instagram_poster'], ['videolinks', 'instagram_video'],
      ['linkedinlinks', 'linkedin_post'], ['instagramlinks', 'instagram_poster']
    ];
    const linkMap = new Map();
    legacyLinks.forEach(([field, fallbackType]) => monthlyReportLines(getValByHeader(row, [field])).forEach(value => {
      const lower = value.toLowerCase();
      const type = /instagram\.com/.test(lower)
        ? (/\/(reel|reels|tv|video)\//.test(lower) ? 'instagram_video' : 'instagram_poster')
        : /linkedin\.com/.test(lower)
          ? (/video|clip/.test(lower) ? 'linkedin_video' : 'linkedin_post')
          : fallbackType;
      if (!linkMap.has(lower)) linkMap.set(lower, { type, title: '', value, postingStatus: 'completed' });
    }));
    items.push(...linkMap.values());
    return items;
  };
  const monthlyActivityTypeLabel = type => ({
    company_visit: 'Company visit', instagram_poster: 'Instagram poster', instagram_video: 'Instagram video',
    linkedin_post: 'LinkedIn post', linkedin_video: 'LinkedIn video'
  }[type] || 'Activity');
  const numberedActivityList = items => items.length
    ? `<ol style="margin:0;padding-left:20px">${items.map(item => {
      const label = monthlyReportEscape(item.title || monthlyActivityTypeLabel(item.type));
      const postingStatus = item.postingStatus === 'completed' || (!item.postingStatus && item.value) ? 'completed' : 'pending';
      let href = '';
      try { const url = new URL(String(item.value || '')); if (postingStatus === 'completed' && ['http:', 'https:'].includes(url.protocol)) href = url.href; } catch {}
      const isMediaItem = item.type !== 'company_visit';
      const statusBadge = isMediaItem ? `<span style="display:inline-block;margin-left:6px;padding:2px 6px;border-radius:10px;background:${postingStatus === 'completed' ? '#dcfce7' : '#fef3c7'};color:${postingStatus === 'completed' ? '#166534' : '#92400e'};font-size:10px;font-weight:700">${postingStatus === 'completed' ? 'Post completed' : 'Pending to post'}</span>` : '';
      return `<li style="padding:2px 0">${href ? `<a href="${monthlyReportEscape(href)}" style="color:#087f8c">${label}</a>` : label}<small style="color:#718394"> · ${monthlyReportEscape(monthlyActivityTypeLabel(item.type))}</small>${statusBadge}</li>`;
    }).join('')}</ol>`
    : '<span style="color:#667085">—</span>';
  const openingRows = (cache.vacancies || []).filter(row => {
    if (!isMonthDate(getFirstNonEmptyValByHeader(row, ['timestamp', 'dateposted', 'posteddate', 'dateofposting', 'createdat', 'date']))) return false;
    if (isAdmin) return true;
    const owner = getPlacementTpoOwner(row);
    return placementOwnerMatchesUser(owner, user)
      || (!owner && hasPlacementBranchAccess(getValByHeader(row, ['branch', 'sittingbranch']), user));
  });
  const openingCountsByCourse = new Map(MONTHLY_REPORT_MAIN_COURSES.map(course => [course, { posts: 0 }]));
  let unmappedOpeningPosts = 0;
  const openingCompanies = new Map();
  openingRows.forEach(row => {
    const course = monthlyReportMainCourse(getValByHeader(row, ['course', 'program'])) || 'Information technology (IT)';
    const company = getValByHeader(row, ['companyname', 'company']).trim();
    if (company) openingCompanies.set(normalizePlacementText(company), company);
    const summary = openingCountsByCourse.get(course);
    if (!summary) { unmappedOpeningPosts++; return; }
    summary.posts++;
  });
  const getMediaPostingCounts = (row, types, legacyField) => {
    const items = getMonthlyActivityItems(row).filter(item => types.includes(item.type));
    return {
      completed: items.length
        ? items.filter(item => (item.postingStatus === 'completed' || (!item.postingStatus && item.value)) && item.value).length
        : Number(getValByHeader(row, [legacyField])) || 0,
      pending: items.filter(item => item.postingStatus === 'pending' || (!item.postingStatus && !item.value)).length
    };
  };
  const posterCountsByRow = activityRows.map(row => getMediaPostingCounts(row, ['instagram_poster', 'linkedin_post'], 'branchposters'));
  const videoCountsByRow = activityRows.map(row => getMediaPostingCounts(row, ['instagram_video', 'linkedin_video'], 'branchvideos'));
  const posterCount = posterCountsByRow.reduce((total, counts) => total + counts.completed, 0);
  const pendingPosterCount = posterCountsByRow.reduce((total, counts) => total + counts.pending, 0);
  const videoCount = videoCountsByRow.reduce((total, counts) => total + counts.completed, 0);
  const pendingVideoCount = videoCountsByRow.reduce((total, counts) => total + counts.pending, 0);
  const pendingStudents = [];
  const placedRolls = new Set();
  const placedNamesByBranch = new Set();
  sourceTpoLogs.forEach(row => {
    if (isTpoActionLog(row, getValByHeader)) return;
    if (normalizePlacementText(getValByHeader(row, ['status'])) !== 'placed') return;
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch']));
    if (roll) placedRolls.add(roll);
    else if (name && branch) placedNamesByBranch.add(`${name}|${branch}`);
  });
  (cache.students || []).forEach(row => {
    const branch = getValByHeader(row, ['branch', 'sittingbranch']);
    if (!isAdmin && !hasPlacementBranchAccess(branch, user)) return;
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const normalizedBranch = normalizePlacementText(branch);
    const status = (roll && placedRolls.has(roll)) || (name && placedNamesByBranch.has(`${name}|${normalizedBranch}`))
      ? 'Placed'
      : getFirstNonEmptyValByHeader(row, ['placementstatus', 'placementstatsu', 'placementstat']);
    if (isPlacementEligiblePending(status, getValByHeader(row, ['coursepercentage']))) pendingStudents.push(row);
  });
  const studentsByRoll = new Map();
  (cache.students || []).forEach(row => {
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    if (roll && !studentsByRoll.has(roll)) studentsByRoll.set(roll, row);
  });
  const activityByOwner = new Map(activityRows.map(row => [normalizePlacementText(getValByHeader(row, ['user', 'tponame', 'placementofficer'])), row]));
  const groupKey = row => normalizePlacementText(getPlacementTpoOwner(row)) || 'unassigned';
  const studentKey = (row, index = 0) => {
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch']));
    return roll ? `roll:${roll}` : name ? `name:${name}|${branch}` : `row:${row?.rowNumber || index}`;
  };
  const placementMainCourse = row => {
    const course = monthlyReportMainCourse(getValByHeader(row, ['course', 'program']));
    if (course) return course;
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch']));
    const student = studentsByRoll.get(roll) || (name ? (cache.students || []).find(candidate =>
      normalizePlacementText(getValByHeader(candidate, ['studentname', 'name'])) === name
      && (!branch || normalizePlacementText(getValByHeader(candidate, ['branch', 'sittingbranch'])) === branch)
    ) : null);
    return monthlyReportMainCourse(getValByHeader(student, ['course', 'program'])) || 'Information technology (IT)';
  };
  const coursePlacementCounts = new Map(MONTHLY_REPORT_MAIN_COURSES.map(course => [course, 0]));
  const reportBranchKey = value => normalizePlacementText(value).replace(/branch$/, '').trim();
  const branchDirectoryLabels = new Map();
  (cache.branches || []).forEach(row => {
    const branch = String(getValByHeader(row, ['branch', 'branchname', 'name', 'sittingbranch']) || '').trim();
    const key = reportBranchKey(branch);
    if (key && !branchDirectoryLabels.has(key)) branchDirectoryLabels.set(key, branch);
  });
  const reportBranchLabel = value => {
    const branch = String(value || '').trim();
    if (!branch) return '';
    return branchDirectoryLabels.get(reportBranchKey(branch)) || branch;
  };
  const reportAssignedBranches = isAdmin ? [] : [...new Set([
    ...(Array.isArray(user.assignedBranchesArray) ? user.assignedBranchesArray : []),
    ...String(user.assignedBranches || '').split(/[\n,;]+/),
  ].map(reportBranchLabel).filter(branch => branch && !/^(?:all|all branches|global)$/i.test(branch)))];
  const branchCoursePlacementCounts = new Map();
  const branchPlacementCounts = new Map();
  const tpoPlacementRows = new Map();
  const ensurePlacementBranch = branchValue => {
    const branch = reportBranchLabel(branchValue);
    if (!branch) return '';
    if (!branchCoursePlacementCounts.has(branch)) {
      branchCoursePlacementCounts.set(branch, new Map(MONTHLY_REPORT_MAIN_COURSES.map(mainCourse => [mainCourse, 0])));
      branchPlacementCounts.set(branch, 0);
    }
    return branch;
  };
  reportAssignedBranches.forEach(ensurePlacementBranch);
  placementRows.forEach(row => {
    const course = placementMainCourse(row);
    const branch = ensurePlacementBranch(getValByHeader(row, ['branch', 'sittingbranch'])) || 'Unspecified';
    const ownerKey = groupKey(row);
    const normalizedCourse = MONTHLY_REPORT_MAIN_COURSES.includes(course) ? course : 'Information technology (IT)';
    coursePlacementCounts.set(normalizedCourse, coursePlacementCounts.get(normalizedCourse) + 1);
    if (!branchCoursePlacementCounts.has(branch)) {
      branchCoursePlacementCounts.set(branch, new Map(MONTHLY_REPORT_MAIN_COURSES.map(mainCourse => [mainCourse, 0])));
      branchPlacementCounts.set(branch, 0);
    }
    const branchCourses = branchCoursePlacementCounts.get(branch);
    branchCourses.set(normalizedCourse, branchCourses.get(normalizedCourse) + 1);
    branchPlacementCounts.set(branch, branchPlacementCounts.get(branch) + 1);
    tpoPlacementRows.set(ownerKey, [...(tpoPlacementRows.get(ownerKey) || []), row]);
  });
  const joinedPlacementCount = placementRows.filter(row => placementOutcome(getValByHeader(row, ['status']), effectivePlacementJoiningStatus(row)).joined).length;
  const notJoinedPlacementCount = placementRows.filter(row => placementOutcome(getValByHeader(row, ['status']), effectivePlacementJoiningStatus(row)).notJoined).length;
  // Dual and multiple checkboxes can be set alongside the joining outcome.
  const dualPlacementCount = placementRows.filter(row => isMarkedPlacementType(row, 'dual')).length;
  const multiplePlacementCount = placementRows.filter(row => isMarkedPlacementType(row, 'multiple')).length;
  const pendingJoiningCount = placementRows.filter(row => normalizePlacementText(effectivePlacementJoiningStatus(row)) === 'pendingjoining').length;
  const packageRows = placementRows.map((row, index) => ({ row, identity: studentKey(row, index), ...monthlyReportPackage(getFirstNonEmptyValByHeader(row, ['package', 'salary', 'ctc', 'salarypackage', 'packageoffered'])) }))
    .filter(item => Number.isFinite(item.lpa));
  const highestLpa = packageRows.length ? Math.max(...packageRows.map(item => item.lpa)) : null;
  const highestPackageRows = highestLpa === null ? [] : packageRows.filter(item => Math.abs(item.lpa - highestLpa) < 0.0001);
  const highestPackageStudents = new Set(highestPackageRows.map(item => item.identity)).size;

  const eventRows = (cache.events || []).filter(row => {
    if (!isMonthDate(getFirstNonEmptyValByHeader(row, ['date', 'eventdate', 'timestamp']))) return false;
    if (isAdmin) return true;
    const owner = getValByHeader(row, ['tpo', 'placementofficer', 'coordinator', 'organizer']);
    if (owner) return placementOwnerMatchesUser(owner, user);
    return hasPlacementBranchAccess(getValByHeader(row, ['branch', 'sittingbranch']), user);
  });
  const driveEvents = eventRows.filter(row => /drive|job\s?fair|recruitment/i.test(`${getValByHeader(row, ['type', 'event', 'title'])} ${getValByHeader(row, ['title'])}`));
  const eventOwnerKey = row => normalizePlacementText(getValByHeader(row, ['tpo', 'placementofficer', 'coordinator', 'organizer'])) || 'unassigned';
  const tpoNames = [...new Set([...activityByOwner.keys(), ...tpoPlacementRows.keys(), ...driveEvents.map(eventOwnerKey)])];
  const tpoSummaryRows = tpoNames.map(ownerKey => {
    const ownedPlacements = tpoPlacementRows.get(ownerKey) || [];
    const activity = activityByOwner.get(ownerKey);
    const ownerEventRows = driveEvents.filter(row => eventOwnerKey(row) === ownerKey);
    const displayName = activity ? getValByHeader(activity, ['user', 'tponame', 'placementofficer'])
      : (ownedPlacements.length ? getPlacementTpoOwner(ownedPlacements[0])
        : ownerEventRows.length ? getValByHeader(ownerEventRows[0], ['tpo', 'placementofficer', 'coordinator']) : ownerKey);
    const companies = monthlyReportLines(activity && getValByHeader(activity, ['companynamesvisited']));
    const distinctCompanies = [...new Set(companies.map(name => normalizePlacementText(name)))].length;
    return {
      ownerKey,
      displayName: displayName || ownerKey,
      placementRecords: ownedPlacements.length,
      joinedStudents: ownedPlacements.filter(row => placementOutcome(getValByHeader(row, ['status']), effectivePlacementJoiningStatus(row)).joined).length,
      drives: ownerEventRows.length,
      companiesVisited: Math.max(Number(getValByHeader(activity, ['companiesvisited'])) || 0, distinctCompanies),
      activity
    };
  });
  const courseCounts = coursePlacementCounts;
  const branchCourseCounts = [...branchCoursePlacementCounts.entries()].map(([branch, courses]) => ({
    branch,
    total: branchPlacementCounts.get(branch) || 0
  })).sort((a, b) => a.branch.localeCompare(b.branch));
  const pendingByBranch = new Map();
  reportAssignedBranches.forEach(branch => pendingByBranch.set(branch, new Map(MONTHLY_REPORT_MAIN_COURSES.map(mainCourse => [mainCourse, new Set()]))));
  pendingStudents.forEach((row, index) => {
    const branch = reportBranchLabel(getValByHeader(row, ['branch', 'sittingbranch'])) || 'Unspecified';
    const course = monthlyReportMainCourse(getValByHeader(row, ['course', 'program'])) || 'Information technology (IT)';
    if (!pendingByBranch.has(branch)) pendingByBranch.set(branch, new Map(MONTHLY_REPORT_MAIN_COURSES.map(mainCourse => [mainCourse, new Set()])));
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const identity = roll ? `roll:${roll}` : name ? `name:${name}|${normalizePlacementText(branch)}` : `row:${row?.rowNumber || index}`;
    if (MONTHLY_REPORT_MAIN_COURSES.includes(course)) pendingByBranch.get(branch).get(course).add(identity);
  });
  const placementRecordCount = placementRows.length;
  const mainCourseTotals = MONTHLY_REPORT_MAIN_COURSES.map(course => [course, courseCounts.get(course) || 0]);
  const mainCourseOpeningTotals = MONTHLY_REPORT_MAIN_COURSES.map(course => [course, openingCountsByCourse.get(course) || { posts: 0 }]);
  const highestPackageLabel = highestLpa === null ? 'No package recorded' : `${highestLpa.toFixed(2).replace(/\.00$/, '')} LPA`;
  const countWord = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;
  const table = (headers, rows, options = {}) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;${options.rowCardStyle ? 'border-collapse:separate;border-spacing:0 7px;' : 'border-collapse:collapse;'}margin:0 0 26px;font-size:12px;color:#263a4a"><thead><tr>${headers.map(header => `<th style="padding:13px 12px;background:#152e43;border:1px solid #29465d;text-align:left;color:#ffffff;font-size:10px;letter-spacing:.55px;text-transform:uppercase">${monthlyReportEscape(header)}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((row, rowIndex) => {
    const background = options.rowColors?.[rowIndex] || (rowIndex % 2 ? '#f4f8fb' : '#ffffff');
    const accent = options.rowAccents?.[rowIndex];
    const extraAccent = options.rowExtraAccents?.[rowIndex];
    return `<tr>${row.map((value, cellIndex) => {
      const rowEdge = extraAccent || accent;
      const edgeStyles = rowEdge ? `border-top:2px solid ${rowEdge};border-bottom:2px solid ${rowEdge};` : '';
      const sideStyles = `${cellIndex === 0 && accent ? `border-left:5px solid ${accent};` : ''}${cellIndex === row.length - 1 && rowEdge ? `border-right:2px solid ${rowEdge};` : ''}${options.rowCardStyle && cellIndex === 0 ? 'border-top-left-radius:9px;border-bottom-left-radius:9px;' : ''}${options.rowCardStyle && cellIndex === row.length - 1 ? 'border-top-right-radius:9px;border-bottom-right-radius:9px;' : ''}`;
      return `<td style="padding:12px;border:1px solid #d8e3eb;${edgeStyles}${sideStyles}vertical-align:top;background:${background}">${value}</td>`;
    }).join('')}</tr>`;
  }).join('') : `<tr><td colspan="${headers.length}" style="padding:16px;border:1px solid #d8e3eb;color:#667789;background:#fbfdff">No records for this month.</td></tr>`}</tbody>${options.total ? `<tfoot><tr>${options.total.map(value => `<td style="padding:12px;border:1px solid #c6d8e2;background:#eaf4f5;color:#12384a;font-weight:bold">${value}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
  const sectionTitle = (kicker, title, color = '#087f8c') => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:34px 0 16px;border-collapse:collapse"><tr><td style="border-left:4px solid ${color};padding:5px 0 5px 14px"><div style="font-size:10px;line-height:1.5;letter-spacing:1.5px;text-transform:uppercase;color:${color};font-weight:bold">${monthlyReportEscape(kicker)}</div><div style="font-size:20px;line-height:1.4;color:#152e43;font-weight:bold">${monthlyReportEscape(title)}</div></td></tr></table>`;
  const numberedCompanyNames = names => names.length
    ? `<ol style="margin:0;padding-left:20px">${names.map(name => `<li style="padding:2px 0">${monthlyReportEscape(name)}</li>`).join('')}</ol>`
    : '<span style="color:#667085">—</span>';
  const placementRowColors = [];
  const placementRowAccents = [];
  const placementRowExtraAccents = [];
  const internationalPlacementSet = new Set(internationalPlacementRows.map(item => item.row));
  const joiningColorStyle = {
    joined: '#f5fbf6',
    notjoined: '#fff7f7',
    dualplacement: '#fffaf4',
    multipleplacement: '#f5f9ff'
  };
  const joiningAccentStyle = {
    joined: '#16a34a',
    notjoined: '#dc2626',
    dualplacement: '#f97316',
    multipleplacement: '#2563eb'
  };
  const placedRowsHtml = placementRows.map((row, index) => {
    const roll = getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']);
    const student = studentsByRoll.get(normalizePlacementText(roll)) || (() => {
      const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
      const branch = normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch']));
      return name ? (cache.students || []).find(candidate =>
        normalizePlacementText(getValByHeader(candidate, ['studentname', 'name'])) === name
        && (!branch || normalizePlacementText(getValByHeader(candidate, ['branch', 'sittingbranch'])) === branch)
      ) : null;
    })();
    const packageValue = getFirstNonEmptyValByHeader(row, ['package', 'salary', 'ctc', 'salarypackage', 'packageoffered']);
    const packageInfo = monthlyReportPackage(packageValue);
    const packageLabel = Number.isFinite(packageInfo.lpa) ? `${packageInfo.lpa.toFixed(2).replace(/\.00$/, '')} LPA` : packageValue || '—';
    const joiningStatus = effectivePlacementJoiningStatus(row) || 'Not recorded';
    const normalizedJoiningStatus = normalizePlacementText(joiningStatus);
    const isInternational = internationalPlacementSet.has(row);
    placementRowColors.push(joiningColorStyle[normalizedJoiningStatus] || '#f8fafc');
    placementRowAccents.push(joiningAccentStyle[normalizedJoiningStatus] || '#64748b');
    placementRowExtraAccents.push(isInternational ? '#8b5cf6' : '');
    const studentName = monthlyReportEscape(getValByHeader(row, ['studentname', 'name']) || getValByHeader(student, ['name', 'studentname']) || '—');
    const internationalBadge = isInternational
      ? '<br><span style="display:inline-block;margin-top:5px;padding:3px 7px;border-radius:10px;background:#ede9fe;color:#6d28d9;font-size:10px;font-weight:bold">INTERNATIONAL PLACEMENT</span>'
      : '';
    return [
      String(index + 1),
      `${studentName}${internationalBadge}`,
      monthlyReportEscape(placementMainCourse(row)),
      monthlyReportEscape(getValByHeader(row, ['branch', 'sittingbranch']) || getValByHeader(student, ['branch', 'sittingbranch']) || '—'),
      monthlyReportEscape(getValByHeader(row, ['contactnumber', 'contactno', 'phone', 'phonenumber', 'mobilenumber', 'mobile', 'contact']) || getValByHeader(student, ['contactnumber', 'contactno', 'phone', 'phonenumber', 'mobilenumber', 'mobile', 'contact']) || '—'),
      monthlyReportEscape(getValByHeader(row, ['companyname', 'company']) || '—'),
      monthlyReportEscape(getValByHeader(row, ['position', 'role']) || '—'),
      monthlyReportEscape(packageLabel)
    ];
  });
  const internationalPlacementRowsHtml = internationalPlacementRows.map(({ row, locationInfo }, index) => [
    String(index + 1),
    monthlyReportEscape(getValByHeader(row, ['studentname', 'name']) || '—'),
    monthlyReportEscape(getValByHeader(row, ['companyname', 'company']) || '—'),
    monthlyReportEscape(locationInfo.location || 'International')
  ]);
  const pendingRowsHtml = [...pendingByBranch.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([branch, courseSets]) => {
    const total = new Set([...courseSets.values()].flatMap(students => [...students])).size;
    const monthLabel = new Date(`${month}-01T12:00:00`).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
    return [monthlyReportEscape(monthLabel), monthlyReportEscape(branch), ...MONTHLY_REPORT_MAIN_COURSES.map(course => String(courseSets.get(course).size)), String(total)];
  });
  const activityHtml = activityRows.map(row => {
    const owner = getValByHeader(row, ['user', 'tponame', 'placementofficer']) || 'TPO';
    const tpoSummary = tpoSummaryRows.find(item => normalizePlacementText(item.displayName) === normalizePlacementText(owner));
    const items = getMonthlyActivityItems(row);
    const companyNames = [...new Map(items.filter(item => item.type === 'company_visit').flatMap(item => item.companies || [])
      .map(company => [normalizePlacementText(company), company]).filter(([key]) => key)).values()];
    const companyItems = companyNames.length
      ? companyNames.map(title => ({ type: 'company_visit', title }))
      : monthlyReportLines(getValByHeader(row, ['companynamesvisited'])).map(title => ({ type: 'company_visit', title }));
    const posterItems = items.filter(item => ['instagram_poster', 'linkedin_post'].includes(item.type));
    const videoItems = items.filter(item => ['instagram_video', 'linkedin_video'].includes(item.type));
    const posterCounts = getMediaPostingCounts(row, ['instagram_poster', 'linkedin_post'], 'branchposters');
    const videoCounts = getMediaPostingCounts(row, ['instagram_video', 'linkedin_video'], 'branchvideos');
    const companyCount = companyNames.length || Number(getValByHeader(row, ['companiesvisited'])) || 0;
    const placementActivitySummary = `${tpoSummary?.placementRecords || 0} placements${tpoSummary?.drives ? ` · ${tpoSummary.drives} drives` : ''}`;
    return `<tr>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#ffffff"><b style="color:#183747">${monthlyReportEscape(owner)}</b></td>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#f4f8fb">${monthlyReportEscape(getValByHeader(row, ['reportmonth']) || month)}</td>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#ffffff">${companyCount}</td>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#f4f8fb">${numberedActivityList(companyItems)}</td>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#ffffff">${placementActivitySummary}</td>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#f4f8fb"><b>${posterCounts.completed} completed</b>${posterCounts.pending ? `<br><small style="color:#92400e">${posterCounts.pending} pending to post</small>` : ''}<br>${numberedActivityList(posterItems)}</td>
      <td style="padding:13px;border:1px solid #d8e3eb;vertical-align:top;background:#ffffff"><b>${videoCounts.completed} completed</b>${videoCounts.pending ? `<br><small style="color:#92400e">${videoCounts.pending} pending to post</small>` : ''}<br>${numberedActivityList(videoItems)}</td>
    </tr>`;
  }).join('');
  const monthName = new Date(`${month}-01T12:00:00`).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const reportTitle = isAdmin ? `IPCS Global Placement Report · ${monthName}` : `${user.name || 'TPO'} · Placement Report · ${monthName}`;
  const totalPlacementRecords = placementRecordCount;
  const driveCount = driveEvents.length;
  const totalOpeningPosts = [...openingCountsByCourse.values()].reduce((total, course) => total + course.posts, 0);
  const driveGroups = new Map();
  driveEvents.forEach(row => {
    const rawTitle = getValByHeader(row, ['title']) || getValByHeader(row, ['event', 'type']) || 'placement drive';
    const title = rawTitle.replace(/^(conducted|organized|hosted)\s+/i, '').trim();
    const branch = getValByHeader(row, ['branch', 'sittingbranch']).trim();
    const key = `${normalizePlacementText(title)}|${normalizePlacementText(branch)}`;
    const item = driveGroups.get(key) || { title, branch, count: 0 };
    item.count++;
    driveGroups.set(key, item);
  });
  const eventAchievementLines = [...driveGroups.values()].map(({ title, branch, count }) => {
    const branchLabel = branch ? (/branch$/i.test(branch) ? branch : `${branch} Branch`) : '';
    return `Conducted ${count} ${title}${branchLabel ? ` in ${branchLabel}` : ''}.`;
  });
  const branchContributionMap = new Map();
  const ensureBranchContribution = branchValue => {
    const branch = String(branchValue || '').trim();
    if (!branch) return null;
    const key = normalizePlacementText(branch);
    if (!branchContributionMap.has(key)) branchContributionMap.set(key, { branch, placementRecords: 0, drives: 0 });
    return branchContributionMap.get(key);
  };
  branchPlacementCounts.forEach((placementRecords, branch) => {
    const contribution = ensureBranchContribution(branch);
    if (contribution) contribution.placementRecords += placementRecords;
  });
  driveEvents.forEach(row => {
    const contribution = ensureBranchContribution(getValByHeader(row, ['branch', 'sittingbranch']));
    if (contribution) contribution.drives++;
  });
  const branchContributionRows = [...branchContributionMap.values()].sort((a, b) => a.branch.localeCompare(b.branch)).map(item => {
    const joinedPlacements = placementRows
      .filter(row => normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch'])) === normalizePlacementText(item.branch))
      .filter(row => placementOutcome(getValByHeader(row, ['status']), effectivePlacementJoiningStatus(row)).joined)
      .length;
    return [monthlyReportEscape(item.branch), String(item.placementRecords), String(joinedPlacements), ...(driveCount ? [String(item.drives)] : [])];
  });
  const branchContributionHeaders = ['Branch', 'Placement records', 'Joined placement records', ...(driveCount ? ['Drives conducted'] : [])];
  const branchMatrixRows = branchCourseCounts.map(item => [monthlyReportEscape(item.branch),
    ...MONTHLY_REPORT_MAIN_COURSES.map(course => String(branchCoursePlacementCounts.get(item.branch)?.get(course) || 0)), String(item.total)]);
  const placedStudentRowsByCourse = mainCourseTotals.map(([course, count]) => [monthlyReportEscape(course), String(count)]);
  const openingRowsByCourse = mainCourseOpeningTotals.map(([course, counts]) => [monthlyReportEscape(course), String(counts.posts)]);
  const totalOpeningPostCount = mainCourseOpeningTotals.reduce((total, [, counts]) => total + counts.posts, 0);
  const pendingTotalUnique = new Set(pendingStudents.map((row, index) => {
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    const branch = normalizePlacementText(getValByHeader(row, ['branch', 'sittingbranch']));
    return roll ? `roll:${roll}` : name ? `name:${name}|${branch}` : `row:${row?.rowNumber || index}`;
  })).size;
  const pendingScopeLabel = isAdmin ? 'Eligible pending students · report scope' : 'Eligible pending students · assigned branches';
  const pendingScopeText = isAdmin ? 'eligible pending students across branches' : 'eligible pending students in assigned branches';
  const pendingTotalByCourse = MONTHLY_REPORT_MAIN_COURSES.map(course => new Set([...pendingByBranch.values()].flatMap(courseSets => [...courseSets.get(course)])).size);
  const applicationRows = (cache.applications || []).filter(row => {
    if (!isMonthDate(getFirstNonEmptyValByHeader(row, ['date', 'timestamp', 'dateapplied']))) return false;
    if (isAdmin) return true;
    return placementOwnerMatchesUser(getValByHeader(row, ['tponame', 'placementofficer', 'createdby']), user);
  });
  const achievementItems = [
    `${countWord(placementRecordCount, 'placement')} recorded this month.`,
    ...(internationalPlacementRows.length ? [`${countWord(internationalPlacementRows.length, 'international placement')} recorded.`] : []),
    ...eventAchievementLines,
    ...(highestLpa === null ? [] : [`Highest package: ${highestPackageLabel}, achieved by ${countWord(highestPackageStudents, 'student')}.`]),
    ...(totalOpeningPosts ? [`Published ${countWord(totalOpeningPosts, 'job opening post')} across the five main courses.`] : []),
    ...(openingCompanies.size ? [`Connected ${countWord(openingCompanies.size, 'company')} through newsletter openings.`] : [])
  ];
  const summaryMetrics = [
    { value: String(placementRecordCount), label: 'Placements recorded', background: '#e9f7f3', border: '#c7e9df', color: '#087c70' },
    ...(driveCount ? [{ value: String(driveCount), label: 'Placement drives', background: '#fff5e8', border: '#f3dfbd', color: '#b56b16' }] : []),
    { value: highestPackageLabel, label: `Highest package · ${highestPackageStudents} ${highestPackageStudents === 1 ? 'student' : 'students'}`, background: '#edf3ff', border: '#d6e1fa', color: '#4e67bb' },
    { value: String(pendingTotalUnique), label: pendingScopeLabel, background: '#f8eff9', border: '#e8d8ee', color: '#8852a0' }
  ];
  const summaryCardsHtml = `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:separate;border-spacing:8px;margin:0 -8px 8px"><tr>${summaryMetrics.map(metric => `<td style="width:${100 / summaryMetrics.length}%;padding:16px;background:${metric.background};border:1px solid ${metric.border};border-radius:9px;vertical-align:top"><div style="font-size:24px;line-height:1.25;font-weight:bold;color:${metric.color}">${monthlyReportEscape(metric.value)}</div><div style="margin-top:6px;font-size:11px;line-height:1.5;color:#536879">${monthlyReportEscape(metric.label)}</div></td>`).join('')}</tr></table>`;
  const achievementListHtml = achievementItems.map(item => `<li style="margin:0 0 8px;padding-left:3px">${monthlyReportEscape(item)}</li>`).join('');
  const html = `
    <div style="margin:0;padding:30px 16px;background:#f2f6f9;font-family:Arial,Helvetica,sans-serif;color:#263a4a;line-height:1.65">
      <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:920px;margin:0 auto;border-collapse:separate;border-spacing:0;background:#ffffff;border:1px solid #dce6ed;border-radius:16px;overflow:hidden">
       <tr><td style="padding:34px 38px;background:#102c3d;color:#ffffff;border-bottom:4px solid #29b8aa">
        <div style="font-size:11px;letter-spacing:2px;color:#83e2d4;font-weight:bold">IPCS GLOBAL &nbsp;·&nbsp; MONTHLY PLACEMENT REPORT</div>
        <h1 style="margin:12px 0 4px;font-size:28px;line-height:1.3;color:#ffffff">${monthlyReportEscape(reportTitle)}</h1>
        <p style="margin:7px 0 0;color:#ccdae3;font-size:13px">Prepared by ${monthlyReportEscape(user.name || 'Placement team')} &nbsp;·&nbsp; ${isAdmin ? 'All portal records' : 'Assigned placement scope'}</p>
       </td></tr>
       <tr><td style="padding:30px 38px 38px">
        <p style="margin:0 0 7px;color:#183747;font-size:15px"><b>Dear Gifty,</b></p>
        <p style="margin:0 0 12px;color:#506476">Here is the placement and career activity report for <b>${monthlyReportEscape(monthName)}</b>.</p>
        ${sectionTitle('Monthly at a glance', 'Achievements this month', '#078a83')}
        <div style="margin:0 0 16px;padding:17px 20px;background:#edf8f6;border:1px solid #cceae3;border-radius:9px;color:#234b50;font-size:13px"><b>Highlights of the Month</b><ul style="margin:9px 0 0;padding-left:21px">${achievementListHtml}</ul></div>
        ${summaryCardsHtml}
        <p style="margin:2px 0 8px;font-size:11px;color:#718394">Opening posts: <b>${totalOpeningPosts}</b> &nbsp;·&nbsp; Hiring companies connected: <b>${openingCompanies.size}</b> &nbsp;·&nbsp; Applications received: <b>${applicationRows.length}</b> &nbsp;·&nbsp; ${monthlyReportEscape(isAdmin ? 'Eligible pending in this report scope' : 'Eligible pending in assigned branches')}: <b>${pendingTotalUnique}</b></p>

        ${sectionTitle('Placement Status', 'Placement records by main course', '#3478c4')}
        ${table(['Main course', 'Placement records'], placedStudentRowsByCourse, { total: ['<b>Total placement records</b>', `<b>${placementRecordCount}</b>`] })}

        ${sectionTitle('International placements', `${internationalPlacementRows.length} international placement${internationalPlacementRows.length === 1 ? '' : 's'}`, '#176fa6')}
        ${table(['Sl. No.', 'Student', 'Company', 'Country / location'], internationalPlacementRowsHtml)}

        ${sectionTitle('Newsletter Status', 'Openings published', '#8a5caf')}
        ${table(['Main course', 'Opening posts'], openingRowsByCourse, { total: ['<b>Total</b>', `<b>${totalOpeningPostCount}</b>`] })}
        ${unmappedOpeningPosts ? `<p style="margin:-8px 0 14px;color:#8a5c2d;font-size:11px">${countWord(unmappedOpeningPosts, 'opening post')} could not be mapped to one of the five main courses in the source sheet.</p>` : ''}
        ${table(['Companies connected through openings', 'Count'], [[numberedCompanyNames([...openingCompanies.values()].sort()), String(openingCompanies.size)]])}

        ${sectionTitle('Placed Students Details', 'Placement register', '#087f8c')}
        ${table(['Sl. No.', 'Student', 'Main course', 'Student branch', 'Contact number', 'Placed at', 'Role', 'Package (LPA)'], placedRowsHtml, { rowColors: placementRowColors, rowAccents: placementRowAccents, rowExtraAccents: placementRowExtraAccents, rowCardStyle: true })}
        <div style="margin:-10px 0 24px;padding:13px 15px;background:#f8fafc;border:1px solid #d8e3eb;border-radius:8px;color:#34495e;font-size:11px;line-height:1.9">
          <b>Note:</b> <span style="color:#15803d;font-weight:bold">Green — Joined</span> &nbsp;·&nbsp; <span style="color:#b91c1c;font-weight:bold">Red — Not Joined</span> &nbsp;·&nbsp; <span style="color:#c2410c;font-weight:bold">Orange — Dual Placement</span> &nbsp;·&nbsp; <span style="color:#1d4ed8;font-weight:bold">Blue — Multitime Placement</span>.<br>
          <span style="display:inline-block;margin-top:3px;padding:2px 6px;border-radius:8px;background:#ede9fe;color:#6d28d9;font-weight:bold">Violet accent — International placement</span> (shown in addition to the joining-status color).
        </div>

        ${sectionTitle('Placement Status', 'Joining and offer outcomes', '#c07a23')}
        ${table(['Placement summary', 'Count'], [
          ['Placement records', String(totalPlacementRecords)],
          ['Joined placement records', String(joinedPlacementCount)],
          ['Not joined placement records', String(notJoinedPlacementCount)],
          ['Pending joining', String(pendingJoiningCount)],
          ['Dual placement', String(dualPlacementCount)],
          ['Multiple placement', String(multiplePlacementCount)]
        ])}

        ${sectionTitle('Poster / Video Status', 'Social media activity collected', '#9b5a9b')}
        ${table(['Activity', 'Count'], [['Posters completed', String(posterCount)], ['Posters pending to post', String(pendingPosterCount)], ['Videos completed', String(videoCount)], ['Videos pending to post', String(pendingVideoCount)]])}

        ${sectionTitle('Center wise Placement', 'Branch totals across the placement team', '#3478c4')}
        ${table(['Branch', ...MONTHLY_REPORT_MAIN_COURSES, 'Branch total'], branchMatrixRows)}
        ${sectionTitle('TPO Wise Placement', 'Branch contributions', '#8a5caf')}
        ${table(branchContributionHeaders, branchContributionRows)}

        ${sectionTitle('Company Visits and Media', 'Company names and activity links', '#c07a23')}
        ${activityHtml ? `<table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:0 0 18px;font-size:12px"><thead><tr>${['TPO', 'Month', 'Company count', 'Company names · S.No.', 'Placement activity', 'Poster count · S.No. / title', 'Video count · S.No. / title'].map(header => `<th style="padding:10px;background:#152e43;border:1px solid #29465d;text-align:left;color:#fff;font-size:10px;text-transform:uppercase">${header}</th>`).join('')}</tr></thead><tbody>${activityHtml}</tbody></table>` : '<p style="color:#667789">No company visit or media details were entered for this report month.</p>'}

        ${sectionTitle('Placement Pending List', 'Eligible students awaiting placement', '#bf5a55')}
        <p style="margin:0 0 12px;padding:12px 14px;background:#fff6f3;border:1px solid #f1d6ce;border-radius:8px;color:#6d514d;font-size:12px">Counts include only students marked <b>Pending</b> or <b>Placement Needed</b> with at least <b>90% course completion</b>. Students already marked Placed in the placement log are excluded.</p>
        ${table(['Month', 'Branch', ...MONTHLY_REPORT_MAIN_COURSES, 'Total pending'], pendingRowsHtml, { total: [monthlyReportEscape(monthName), '<b>Total</b>', ...pendingTotalByCourse.map(count => `<b>${count}</b>`), `<b>${pendingTotalUnique}</b>`] })}
        <p style="margin:20px 0 0;color:#506476">Regards,<br><b>${monthlyReportEscape(user.name || 'IPCS Global Placement Team')}</b><br><span style="font-size:11px;color:#8494a2">IPCS Global · Placement & Career Services</span></p>
       </td></tr>
      </table>
    </div>`;
  const subjectBase = isAdmin ? `IPCS Global Monthly Placement Report - ${monthName}` : `${user.name || 'TPO'} - Monthly Placement Report - ${monthName}`;
  // Give every send a distinct subject and omit reply/reference headers so mail clients
  // create a fresh message instead of grouping repeat reports into an old conversation.
  const deliveryReference = `RPT-${month.replace('-', '')}-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
  const subject = `${subjectBase} [${deliveryReference}]`;
  const ccRecipients = [senderEmail];
  if (deliveryMode === 'gifty_rakesh_cc' || deliveryMode === 'gifty_custom_cc') ccRecipients.push(MONTHLY_REPORT_RAKESH_CC);
  if (deliveryMode === 'gifty_custom_cc') ccRecipients.push(...requestedCcEmails);
  const cc = [...new Set(ccRecipients.filter(email => email !== MONTHLY_TPO_REPORT_RECIPIENT))];

  try {
    const delivery = await sendMailAndLog({
      from: process.env.EMAIL_USER ? `"IPCS Global Placement Team" <${process.env.EMAIL_USER}>` : undefined,
      to: MONTHLY_TPO_REPORT_RECIPIENT,
      cc,
      subject,
      text: `IPCS Global monthly placement report for ${monthName}. ${placementRecordCount} placement records were recorded in the report month.${driveCount ? ` ${driveCount} placement drives were conducted.` : ''} Highest package: ${highestPackageLabel}, achieved by ${highestPackageStudents} student(s). ${pendingTotalUnique} ${pendingScopeText}.`,
      html
    }, { name: user.name || 'IPCS Global Placement Team', email: MONTHLY_TPO_REPORT_RECIPIENT, type: deliveryMode === 'gifty_custom_cc' ? 'Monthly TPO Placement Report · Selected CC' : deliveryMode === 'gifty_rakesh_cc' ? 'Monthly TPO Placement Report · Gifty + Rakesh CC' : 'Monthly TPO Placement Report · Gifty', category: 'placement' });
    return res.json({ success: true, queued: Boolean(delivery?.queued), to: MONTHLY_TPO_REPORT_RECIPIENT, cc, month, deliveryReference });
  } catch (error) {
    return res.status(502).json({ success: false, message: `The report could not be sent: ${String(error.message || error).slice(0, 300)}` });
  }
};

exports.sendMonthlyBranchReport = async (req, res) => {
  const user = req.portalUser || {};
  if (!isPlacementTrackerTpo(user)) {
    return res.status(403).json({ success: false, message: 'Only TPOs can send monthly branch reports.' });
  }

  const month = String(req.body?.month || '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return res.status(400).json({ success: false, message: 'Choose a valid report month.' });
  }

  const senderEmail = String(user.email || '').trim().toLowerCase();
  if (!isValidReportEmail(senderEmail)) {
    return res.status(422).json({ success: false, message: 'Your portal account needs a valid email address to be copied on the branch report.' });
  }

  const branchKey = value => normalizePlacementText(value).replace(/branch$/, '');
  const isGlobalBranch = value => ['all', 'allbranches', 'global', 'globalscope'].includes(normalizePlacementText(value));
  const rawAssignedBranches = [
    ...(Array.isArray(user.assignedBranchesArray) ? user.assignedBranchesArray : []),
    ...String(user.assignedBranches || '').split(/[\n,;]+/),
    user.sittingBranch
  ].map(value => String(value || '').trim()).filter(Boolean);
  const assignedBranchNames = [...new Map(rawAssignedBranches
    .filter(value => !isGlobalBranch(value))
    .map(value => [branchKey(value), value.replace(/\s+branch$/i, '').trim()])
    .filter(([key, name]) => key && name)).values()];
  if (!assignedBranchNames.length) {
    return res.status(422).json({ success: false, message: 'Assign this TPO one or more specific branches before sending branch reports. An all-branches account cannot send a branch-only report.' });
  }

  let cache = getCache();
  if (!cache) { await refreshCache(); cache = getCache(); }
  if (!cache) return res.status(503).json({ success: false, message: 'Branch report data is still syncing. Please retry shortly.' });
  if (!Array.isArray(cache.tpoLogs) || cache.cacheSheetHealth?.tpoLogs !== true) {
    return res.status(503).json({ success: false, message: 'Placement records have not synced successfully yet. Refresh the portal cache before sending this report.' });
  }

  const branchDirectory = (cache.branches || []).map(row => ({
    name: getValByHeader(row, ['branch', 'branchname']) || row?._rawData?.[2] || '',
    email: String(getValByHeader(row, ['email', 'branchemail', 'mailid']) || '').trim().toLowerCase()
  })).filter(branch => String(branch.name).trim());
  const assignedBranches = assignedBranchNames.map(assignedName => {
    const key = branchKey(assignedName);
    const record = branchDirectory.find(branch => branchKey(branch.name) === key);
    if (!record) return { name: assignedName, key, email: '', error: 'not listed in the Branch directory' };
    const email = record.email || getBranchManagerEmail(record.name).trim().toLowerCase();
    return { name: String(record.name).trim(), key, email, error: isValidReportEmail(email) ? '' : 'has no valid branch email or branch-manager email' };
  });
  const unavailableBranches = assignedBranches.filter(branch => branch.error);
  if (unavailableBranches.length) {
    return res.status(422).json({
      success: false,
      message: `Set a valid branch email for ${unavailableBranches.map(branch => `${branch.name} (${branch.error})`).join(', ')} before sending. Branch emails can be updated in Branch Management.`
    });
  }

  const isMonthDate = value => {
    const date = safeParseDate(value);
    return Boolean(date && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === month);
  };
  const isSameBranch = (value, branch) => branchKey(value) === branch.key;
  const placementRows = (cache.tpoLogs || []).filter(row =>
    !isTpoActionLog(row, getValByHeader)
    && normalizePlacementText(getValByHeader(row, ['status'])) === 'placed'
    && isMonthDate(getFirstNonEmptyValByHeader(row, ['dateplaced', 'timestamp', 'date']))
  );
  const students = Array.isArray(cache.students) ? cache.students : [];
  const allPlacedRollsByBranch = new Set();
  const allPlacedNamesByBranch = new Set();
  (cache.tpoLogs || []).forEach(row => {
    if (isTpoActionLog(row, getValByHeader) || normalizePlacementText(getValByHeader(row, ['status'])) !== 'placed') return;
    const key = branchKey(getValByHeader(row, ['branch', 'sittingbranch']));
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
    if (roll && key) allPlacedRollsByBranch.add(`${key}|${roll}`);
    else if (name && key) allPlacedNamesByBranch.add(`${key}|${name}`);
  });
  const studentRowsByRoll = new Map();
  students.forEach(row => {
    const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
    const key = branchKey(getValByHeader(row, ['branch', 'sittingbranch']));
    if (roll && key && !studentRowsByRoll.has(`${key}|${roll}`)) studentRowsByRoll.set(`${key}|${roll}`, row);
  });

  const courseBucket = row => {
    const course = monthlyReportMainCourse(getValByHeader(row, ['course', 'program']));
    if (course === 'Industrial Automation') return 'Automation';
    if (course === 'Digital Marketing') return 'DM';
    if (course === 'Information technology (IT)') return 'IT';
    if (course === 'BMS AND CCTV') return 'BMS';
    if (course === 'Embedded and IoT') return 'Embedded';
    return 'Others';
  };
  const courseBuckets = ['Automation', 'DM', 'IT', 'BMS', 'Embedded', 'Others'];
  const escape = monthlyReportEscape;
  const emailTable = (headers, rows, emptyText = 'No records for this month.') => `
    <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 22px;border-collapse:collapse;font-size:12px;color:#263a4a">
      <thead><tr>${headers.map(header => `<th style="padding:11px 10px;background:#14364b;border:1px solid #294d63;text-align:left;color:#ffffff;font-size:10px;letter-spacing:.45px;text-transform:uppercase">${escape(header)}</th>`).join('')}</tr></thead>
      <tbody>${rows.length ? rows.map((row, rowIndex) => `<tr>${row.map(value => `<td style="padding:10px;border:1px solid #d9e5ea;vertical-align:top;background:${rowIndex % 2 ? '#f4f8fa' : '#ffffff'}">${value}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}" style="padding:14px;border:1px solid #d9e5ea;color:#697b89;background:#fbfdff">${escape(emptyText)}</td></tr>`}</tbody>
    </table>`;
  const sectionHeader = (eyebrow, title, color) => `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:27px 0 12px;border-collapse:collapse"><tr><td style="border-left:4px solid ${color};padding:4px 0 4px 12px"><div style="font-size:9px;letter-spacing:1.4px;text-transform:uppercase;color:${color};font-weight:bold">${escape(eyebrow)}</div><div style="font-size:18px;line-height:1.35;color:#15364a;font-weight:bold">${escape(title)}</div></td></tr></table>`;
  const monthName = new Date(`${month}-01T12:00:00`).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
  const applicationRows = Array.isArray(cache.applications) ? cache.applications : [];
  const vacancyRows = Array.isArray(cache.vacancies) ? cache.vacancies : [];
  const preparedReports = assignedBranches.map(branch => {
    const branchPlacements = placementRows.filter(row => isSameBranch(getValByHeader(row, ['branch', 'sittingbranch']), branch));
    const joinedCount = branchPlacements.filter(row => placementOutcome(getValByHeader(row, ['status']), effectivePlacementJoiningStatus(row)).joined).length;
    const notJoinedCount = branchPlacements.filter(row => placementOutcome(getValByHeader(row, ['status']), effectivePlacementJoiningStatus(row)).notJoined).length;
    const placedRows = branchPlacements.map((row, index) => {
      const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const student = (roll && studentRowsByRoll.get(`${branch.key}|${roll}`)) || (() => {
        const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
        return name ? students.find(candidate =>
          isSameBranch(getValByHeader(candidate, ['branch', 'sittingbranch']), branch)
          && normalizePlacementText(getValByHeader(candidate, ['studentname', 'name'])) === name
        ) : null;
      })();
      const packageValue = getFirstNonEmptyValByHeader(row, ['package', 'salary', 'ctc', 'salarypackage', 'packageoffered']);
      const packageInfo = monthlyReportPackage(packageValue);
      const packageLabel = Number.isFinite(packageInfo.lpa) ? `${packageInfo.lpa.toFixed(2).replace(/\.00$/, '')} LPA` : packageValue || '—';
      const course = getValByHeader(row, ['course', 'program']) || getValByHeader(student, ['course', 'program']);
      const joining = effectivePlacementJoiningStatus(row) || 'Not recorded';
      const remark = getValByHeader(row, ['remarks', 'remark', 'notes']) || joining;
      return [
        String(index + 1),
        escape(getValByHeader(row, ['studentname', 'name']) || getValByHeader(student, ['studentname', 'name']) || '—'),
        escape(course || '—'),
        escape(getValByHeader(row, ['companyname', 'company']) || '—'),
        escape(getValByHeader(row, ['position', 'role']) || '—'),
        escape(packageLabel),
        escape(remark)
      ];
    });

    const branchPending = students.filter(row => {
      if (!isSameBranch(getValByHeader(row, ['branch', 'sittingbranch']), branch)) return false;
      const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const name = normalizePlacementText(getValByHeader(row, ['studentname', 'name']));
      const placed = (roll && allPlacedRollsByBranch.has(`${branch.key}|${roll}`))
        || (name && allPlacedNamesByBranch.has(`${branch.key}|${name}`));
      const status = placed ? 'Placed' : getFirstNonEmptyValByHeader(row, ['placementstatus', 'placementstatsu', 'placementstat']);
      return isPlacementEligiblePending(status, getValByHeader(row, ['coursepercentage']));
    });
    const pendingCounts = Object.fromEntries(courseBuckets.map(bucket => [bucket, new Set()]));
    const pendingRows = branchPending.map((row, index) => {
      const roll = normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
      const name = getValByHeader(row, ['studentname', 'name']) || '—';
      const identity = roll || normalizePlacementText(name) || `row-${index}`;
      pendingCounts[courseBucket(row)].add(identity);
      return [escape(name), escape(getValByHeader(row, ['course', 'program']) || '—'), escape(getValByHeader(row, ['coursepercentage']) || '—')];
    });
    const pendingSummaryRows = [[
      ...courseBuckets.map(bucket => String(pendingCounts[bucket].size)),
      String(new Set(branchPending.map(row => normalizePlacementText(getValByHeader(row, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']) || getValByHeader(row, ['studentname', 'name']))).filter(Boolean)).size)
    ]];

    const branchVacancies = vacancyRows.filter(row => {
      if (!isMonthDate(getFirstNonEmptyValByHeader(row, ['timestamp', 'dateposted', 'posteddate', 'dateofposting', 'createdat', 'dateadded', 'date']))) return false;
      const listedBranch = getValByHeader(row, ['branch', 'sittingbranch', 'branchname']);
      if (listedBranch) return isSameBranch(listedBranch, branch);
      return assignedBranches.length === 1 && placementOwnerMatchesUser(getPlacementTpoOwner(row), user);
    });
    const newsletters = branchVacancies.map((row, index) => {
      const jobId = getFirstNonEmptyValByHeader(row, ['newsletterid', 'jobid', 'id']);
      const jobKey = normalizePlacementText(jobId);
      const matchingApplicants = [];
      if (jobKey) applicationRows.forEach(application => {
        const applicationJobId = normalizePlacementText(getFirstNonEmptyValByHeader(application, ['newsletterid', 'jobid', 'job id', 'id']));
        if (!applicationJobId || applicationJobId !== jobKey) return;
        const applicantBranch = getValByHeader(application, ['branch', 'sittingbranch']);
        const roll = normalizePlacementText(getValByHeader(application, ['rollnumber', 'rollno', 'ipcsrollnumber', 'roll']));
        const applicantName = getValByHeader(application, ['studentname', 'name', 'candidate']);
        const applicantNameKey = normalizePlacementText(applicantName);
        const student = (roll && studentRowsByRoll.get(`${branch.key}|${roll}`)) || (!roll && applicantNameKey
          ? students.find(candidate => isSameBranch(getValByHeader(candidate, ['branch', 'sittingbranch']), branch)
            && normalizePlacementText(getValByHeader(candidate, ['studentname', 'name'])) === applicantNameKey)
          : null);
        const resolvedBranch = applicantBranch || getValByHeader(student, ['branch', 'sittingbranch']);
        if (!isSameBranch(resolvedBranch, branch)) return;
        const name = applicantName || getValByHeader(student, ['studentname', 'name']);
        if (name) matchingApplicants.push(name);
      });
      const applicants = matchingApplicants;
      const applicantList = applicants.length
        ? `<ol style="margin:0;padding-left:18px">${applicants.map(name => `<li style="padding:1px 0">${escape(name)}</li>`).join('')}</ol>`
        : '<span style="color:#697b89">No applicants</span>';
      return [
        escape(jobId || `— ${index + 1}`),
        escape(getValByHeader(row, ['companyname', 'company']) || '—'),
        escape(getValByHeader(row, ['designation', 'position', 'role']) || '—'),
        applicantList
      ];
    });

    const metric = (value, label, color, background) => `<td style="width:33.33%;padding:14px 12px;background:${background};border:1px solid #d9e7e9;border-radius:10px;vertical-align:top"><div style="font-size:25px;font-weight:bold;line-height:1.15;color:${color}">${escape(value)}</div><div style="margin-top:5px;font-size:10px;line-height:1.4;color:#5b7180">${escape(label)}</div></td>`;
    const pendingHeader = [...courseBuckets, 'Total pending'];
    const html = `
      <div style="margin:0;padding:26px 12px;background:#edf3f6;font-family:Arial,Helvetica,sans-serif;color:#263a4a;line-height:1.6">
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;max-width:850px;margin:0 auto;border-collapse:separate;border-spacing:0;background:#ffffff;border:1px solid #dbe5ea;border-radius:16px;overflow:hidden;box-shadow:0 12px 35px rgba(23,53,71,.12)">
          <tr><td style="padding:30px 32px;background:#103449;border-bottom:5px solid #26b7a7;color:#ffffff">
            <div style="font-size:10px;letter-spacing:2px;color:#8de4d8;font-weight:bold">IPCS GLOBAL &nbsp;·&nbsp; BRANCH PLACEMENT REPORT</div>
            <h1 style="margin:10px 0 3px;font-size:27px;line-height:1.25;color:#ffffff">${escape(branch.name)} Branch</h1>
            <p style="margin:0;color:#d2e1e9;font-size:14px">Monthly report · ${escape(monthName)}</p>
          </td></tr>
          <tr><td style="padding:27px 32px 32px">
            <p style="margin:0 0 7px;color:#173b4c;font-size:14px"><b>Dear ${escape(branch.name)} Team,</b></p>
            <p style="margin:0 0 17px;color:#536b79;font-size:13px">Please find your branch-only placement update for <b>${escape(monthName)}</b>. This email contains records attributed to ${escape(branch.name)} only.</p>
            <table role="presentation" cellpadding="0" cellspacing="8" style="width:100%;margin:0 0 9px;border-collapse:separate"><tr>
              ${metric(branchPlacements.length, 'Total placements', '#087c70', '#eaf8f4')}
              ${metric(joinedCount, 'Joining confirmed', '#218143', '#eff9f0')}
              ${metric(notJoinedCount, 'Not joined', '#b44444', '#fff2f0')}
            </tr></table>
            ${sectionHeader('Placement register', 'Placed student details', '#087f8c')}
            ${emailTable(['Sl. No.', 'Name', 'Department', 'Placed at', 'Role', 'Package (LPA)', 'Remarks'], placedRows)}
            ${sectionHeader('Placement pipeline', 'Students awaiting placement', '#b56b36')}
            <p style="margin:0 0 10px;color:#617482;font-size:11px">Pending totals include students marked Pending / Placement Needed with at least 90% course completion. Previously placed students are excluded.</p>
            ${emailTable([...pendingHeader], pendingSummaryRows, 'No eligible pending students in this branch.')}
            ${emailTable(['Student name', 'Course', 'Course completion'], pendingRows, 'No eligible pending students in this branch.')}
            ${sectionHeader('Newsletter activity', 'Openings and resume shares', '#7656a8')}
            ${emailTable(['Newsletter ID', 'Company name', 'Designation', 'Resume shared students'], newsletters, 'No branch-attributed openings were posted this month.')}
            <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e0e8ed;color:#536b79;font-size:12px">With appreciation for your continued work supporting student outcomes.<br><b style="color:#173b4c">${escape(user.name || 'IPCS Global Placement Team')}</b><br><span style="color:#81919b">IPCS Global · Placement & Career Services</span></p>
          </td></tr>
        </table>
      </div>`;
    const joined = branchPlacements.length ? joinedCount : 0;
    const notJoined = branchPlacements.length ? notJoinedCount : 0;
    return {
      branch,
      html,
      text: `${branch.name} Branch monthly placement report for ${monthName}. ${branchPlacements.length} placements recorded, ${joined} joining confirmed, ${notJoined} not joined, and ${branchPending.length} eligible pending students.`,
      placementCount: branchPlacements.length,
      pendingCount: branchPending.length,
      newsletterCount: newsletters.length
    };
  });

  const deliveries = [];
  const failures = [];
  for (const report of preparedReports) {
    const cc = [...new Set([MONTHLY_TPO_REPORT_RECIPIENT, MONTHLY_REPORT_RAKESH_CC, senderEmail].filter(email => email && email !== report.branch.email))];
    const deliveryReference = `BR-${month.replace('-', '')}-${branchKey(report.branch.name).slice(0, 18).toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const subject = `${report.branch.name} Branch Report - ${monthName} [${deliveryReference}]`;
    try {
      const delivery = await sendMailAndLog({
        from: process.env.EMAIL_USER ? `"IPCS Global Placement Team" <${process.env.EMAIL_USER}>` : undefined,
        to: report.branch.email,
        cc,
        subject,
        text: report.text,
        html: report.html
      }, { name: report.branch.name, email: report.branch.email, type: 'Monthly Branch Placement Report', category: 'placement' });
      deliveries.push({ branch: report.branch.name, to: report.branch.email, cc, queued: Boolean(delivery?.queued), placementCount: report.placementCount, pendingCount: report.pendingCount, newsletterCount: report.newsletterCount });
    } catch (error) {
      failures.push({ branch: report.branch.name, to: report.branch.email, message: String(error.message || error).slice(0, 240) });
    }
  }

  if (failures.length) {
    const sentBranches = deliveries.map(delivery => delivery.branch);
    const failedBranches = failures.map(failure => failure.branch);
    return res.status(502).json({
      success: false,
      partial: deliveries.length > 0,
      deliveries,
      failures,
      message: `${deliveries.length ? `Sent for ${sentBranches.join(', ')}. ` : ''}Could not send for ${failedBranches.join(', ')}. ${failures.map(failure => `${failure.branch}: ${failure.message}`).join(' · ')}`
    });
  }

  return res.json({
    success: true,
    month,
    branchReports: deliveries,
    cc: [...new Set(deliveries.flatMap(delivery => delivery.cc))]
  });
};

// =========================================================
// 🚨 ADD NEW CLIENT / HIRING PARTNER
// =========================================================
exports.addClient = async (req, res) => {
  try {
    const { companyName, website, location, phone, email, contactPerson } = req.body;
    const tpoName = req.portalUser?.name || '';
    if (!String(companyName || '').trim()) return res.status(400).json({ success: false, message: 'Company name is required.' });
    if (!tpoName) return res.status(401).json({ success: false, message: 'Your session could not be verified. Sign in again and retry.' });
    await loadDocInfo();
    const clientSheet = doc.sheetsByTitle["Clients"];
    if (!clientSheet) return res.status(503).json({ success: false, message: 'Client register is unavailable.' });
    
    let logoUrl = '';
    if (req.file) {
      logoUrl = await uploadToDrive(req.file, FOLDER_CLIENT_LOGOS);
    }

    const headers = clientSheet.headerValues || [];
    const normalizeHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const resolveHeader = aliases => {
      const normalizedAliases = aliases.map(normalizeHeader);
      return headers.find(header => normalizedAliases.includes(normalizeHeader(header))) || null;
    };
    const ownerHeader = resolveHeader(['placementofficer', 'tponame', 'assignedtpo']);
    const companyHeader = resolveHeader(['companyname', 'company']);
    if (!ownerHeader || !companyHeader) {
      return res.status(500).json({ success: false, message: 'The Clients sheet needs Placement Officer/TPO and Company Name columns before a client can be added.' });
    }

    const values = [
      [['placementofficer', 'tponame', 'assignedtpo'], tpoName],
      [['companyname', 'company'], String(companyName).trim()],
      [['companywebsite', 'website'], website || ''],
      [['companylocation', 'location'], location || ''],
      [['companycontact', 'contactnumber', 'phone'], phone || ''],
      [['companymailid', 'companyemail', 'companymail', 'companyemailid'], email || ''],
      [['companycontactperson', 'contactperson', 'person'], contactPerson || ''],
      [['companylogo', 'logo'], logoUrl],
      [['mailstatus'], 'Pending'],
      [['documentstatus', 'docstatus'], 'Pending'],
      [['mou', 'moulink'], '']
    ];
    const rowData = {};
    for (const [aliases, value] of values) {
      const header = resolveHeader(aliases);
      if (header) rowData[header] = value;
    }

    const addedRow = await clientSheet.addRow(rowData);

    refreshCache();
    res.json({ success: true, message: "Client added successfully", client: {
      rowNumber: addedRow.rowNumber,
      companyName: String(companyName).trim(), website: website || '', location: location || '', contact: phone || '',
      email: email || '', contactPerson: contactPerson || '', logo: logoUrl, mailStatus: 'Pending', documentStatus: 'Pending',
      mouLink: '', tpoName
    } });
  } catch (error) {
    console.error("Add Client Error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};
