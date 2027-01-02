require('dotenv').config();
const dns = require('dns');
dns.setDefaultResultOrder('ipv4first');
const { randomUUID, timingSafeEqual } = require('crypto');

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const cron = require('node-cron');
const { getRole, hasRoleToken, isPortalAdmin, isSecurityLogViewer, getPolicyDenial } = require('./src/rolePolicy');
const { readPortalSessionIdentity } = require('./src/sessionTokens');

// 🚨 IMPORT CONTROLLERS EXACTLY ONCE
const controllers = require('./src/controllers');
const assetControllers = require('./src/assetControllers');
const mysqlAssetManagement = require('./src/mysqlAssetManagement');
const careerHubControllers = require('./src/careerHubControllers');
const teamGamePal = require('./src/teamGamePal');
const collegeReferralControllers = require('./src/collegeReferralControllers');

// 🚨 IMPORT CACHES EXACTLY ONCE
const {
  getCache,
  waitForCacheReady,
  startEmailWorker,
  startMailDashboardRefresh,
  sendScheduledMailReport,
  logPortalAuditEvent,
  flushPortalAuditEvents
} = require('./src/config');
const { isAssetCacheReady } = require('./src/assetConfig');
const { startMysqlToSheetsBackup } = require('./src/mysqlSheetsBackupService');

const isMysqlAssetManagementEnabled = () => mysqlAssetManagement.isMySqlMode();
const assetController = (mysqlHandler, sheetHandler) => (req, res, next) => {
  const handler = isMysqlAssetManagementEnabled()
    ? (mysqlHandler || mysqlAssetManagement.controllers.unmigrated)
    : (sheetHandler || mysqlAssetManagement.controllers.unmigrated);
  return handler(req, res, next);
};

const app = express();
const usesSheetTables = () => String(process.env.MYSQL_SHEET_ARCHIVE_ENABLED || '').trim().toLowerCase() === 'true';
const mysqlFeatureEnabled = flag => !usesSheetTables() && String(process.env[flag] || '').trim().toLowerCase() === 'true';
const useMysqlTpoUserManagement = () => mysqlFeatureEnabled('MYSQL_TPO_USER_MANAGEMENT_ENABLED');
const useMysqlTpoAuth = () => mysqlFeatureEnabled('MYSQL_TPO_AUTH_ENABLED') || useMysqlTpoUserManagement();
const backendInstanceId = String(process.env.RENDER_INSTANCE_ID || process.env.HOSTNAME || `pid-${process.pid}`).slice(0, 120);
const getAuditIdentity = req => {
  const headerEmail = String(req.get('x-ipcs-email') || '').trim().toLowerCase();
  const headerToken = String(req.get('x-ipcs-session-token') || '');
  const verifySessionBody = String(req.originalUrl || '').split('?')[0] === '/api/auth/verify-session';
  let user = req.portalUser || req.auditActor || null;
  if (!user && headerEmail && headerToken && !useMysqlTpoAuth()) {
    try { user = controllers.getSessionUser(headerEmail, headerToken); } catch { user = null; }
  }
  if (user?.email) return { actor: user, actorType: 'Human', identityBasis: 'Active portal session' };

  const identityEmail = headerEmail || (verifySessionBody ? String(req.body?.email || '').trim().toLowerCase() : '');
  const identityToken = headerToken || (verifySessionBody ? String(req.body?.sessionToken || '') : '');
  if (identityEmail && identityToken) {
    const signedIdentity = readPortalSessionIdentity(identityEmail, identityToken);
    if (signedIdentity?.email) return { actor: signedIdentity, actorType: 'Signed session (not revalidated)', identityBasis: 'Valid signed token; live account status was not confirmed' };
  }

  if (req.auditAttempt?.identifier) {
    return {
      actor: { name: `${req.auditAttempt.kind === 'login' ? 'Login ID attempt' : 'Session identity claim'}: ${req.auditAttempt.identifier}` },
      actorType: req.auditAttempt.kind === 'login' ? 'Login attempt (not authenticated)' : 'Session claim (not validated)',
      identityBasis: req.auditAttempt.kind === 'login' ? 'Identifier submitted before authentication' : 'Account identifier submitted; session validation failed'
    };
  }
  if (headerEmail) {
    return { actor: { name: `Unverified session claim: ${headerEmail}` }, actorType: 'Session claim (not validated)', identityBasis: 'Email header did not match an active session' };
  }

  const visitorId = String(req.get('x-portal-visitor-id') || '').trim();
  if (/^[a-z0-9-]{8,80}$/i.test(visitorId)) {
    return { actor: { name: `Visitor ${visitorId.slice(0, 12)}` }, actorType: 'Public visitor', identityBasis: 'Persistent browser visitor ID; person not signed in' };
  }
  return { actor: { name: 'Visitor (browser ID unavailable)' }, actorType: 'Public visitor', identityBasis: 'No portal account identity was available' };
};
const portalServiceRole = String(process.env.PORTAL_SERVICE_ROLE || 'all').trim().toLowerCase();
if (!['all', 'api', 'worker'].includes(portalServiceRole)) {
  throw new Error(`Invalid PORTAL_SERVICE_ROLE "${portalServiceRole}". Use all, api, or worker.`);
}
const runsBackgroundJobs = portalServiceRole === 'all' || portalServiceRole === 'worker';
if (runsBackgroundJobs && process.env.NODE_ENV === 'production') {
  console.warn(`[BACKGROUND JOBS] PORTAL_SERVICE_ROLE=${portalServiceRole} starts a mail worker in this process. No distributed worker lease is configured; keep worker-enabled backend replicas at one.`);
}
if (portalServiceRole === 'worker') {
  app.get('/health', (_req, res) => res.json({ success: true, service: 'worker' }));
  app.use((_req, res) => res.status(404).json({ success: false, message: 'This instance runs background jobs only.' }));
}
app.disable('x-powered-by');
app.set('trust proxy', 1);

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 10;
const loginRateLimit = (req, res, next) => {
  const now = Date.now();
  const identity = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  const address = String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 100);
  const key = `${address}:${identity}`;
  const previous = loginAttempts.get(key);
  if (!previous || previous.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) loginAttempts.delete(key); });
    return next();
  }
  if (previous.count >= LOGIN_MAX_ATTEMPTS) {
    req.auditReason = 'Repeated sign-in attempts hit the per-address and login-ID rate limit before credential verification.';
    res.set('Retry-After', String(Math.max(1, Math.ceil((previous.resetAt - now) / 1000))));
    return res.status(429).json({ success: false, message: 'Too many sign-in attempts. Wait a little and try again.' });
  }
  previous.count += 1;
  res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) loginAttempts.delete(key); });
  next();
};
const loginRateLimitCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of loginAttempts) if (entry.resetAt <= now) loginAttempts.delete(key);
}, 5 * 60 * 1000);
loginRateLimitCleanup.unref?.();

app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  next();
});

// 🚨 DYNAMIC CORS CONFIGURATION
const allowedOrigins = [
  'https://placement.ipcstalenzo.com',
  'https://talenzo.ipcsglobal.info',
  'https://api-talenzo.ipcsglobal.info',
  'https://ipcs-tpo-portal.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'capacitor://localhost'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    const configuredOrigins = String(process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map(value => value.trim())
      .filter(Boolean);
    const isTrustedPortalPreview = /^https:\/\/ipcs-tpo-portal-[a-z0-9-]+\.vercel\.app$/i.test(origin);
    if ([...allowedOrigins, ...configuredOrigins].includes(origin) || isTrustedPortalPreview) {
      return callback(null, true);
    } else {
      const rejectedOrigin = String(origin || '(missing)')
        .replace(/[\r\n\t]/g, ' ')
        .slice(0, 300);
      console.warn(`[CORS] Rejected origin: ${rejectedOrigin}`);
      return callback(new Error('Blocked by CORS'));
    }
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'Range', 'x-ipcs-email', 'x-ipcs-session-token', 'x-portal-visitor-id', 'x-college-access-token'],
  exposedHeaders: ['Accept-Ranges', 'Content-Range', 'Content-Length']
}));

app.use(express.json({ limit: '1mb' }));

const auditRouteForRequest = req => {
  if (req.route?.path) {
    const mount = String(req.baseUrl || '').replace(/\/$/, '');
    const route = String(req.route.path || '');
    return (mount && route.startsWith(`${mount}/`) ? route : `${mount}${route}`).slice(0, 500);
  }
  return String(req.originalUrl || req.path || '').split('?')[0]
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, ':email')
    .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, ':id')
    .replace(/\/(?:\d{4,}|[A-Za-z0-9_-]{28,})(?=\/|$)/g, '/:id')
    .slice(0, 500);
};

// Record every API request and its outcome without storing request bodies,
// query strings, passwords, session tokens, student fields, or uploaded files.
app.use('/api', (req, res, next) => {
  if (req.method === 'OPTIONS' || (req.method === 'POST' && req.path === '/audit/interactions')) return next();
  const startedAt = Date.now();
  const requestId = randomUUID();
  req.portalAuditRequestId = requestId;
  res.set('X-Request-ID', requestId);
  res.on('finish', () => {
    const identity = getAuditIdentity(req);
    const actor = identity.actor || {};
    const status = Number(res.statusCode) || 0;
    const requestFields = req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? Object.keys(req.body).filter(field => !/(password|token|secret|base64|signature|file)/i.test(field)).slice(0, 40)
      : [];
    const details = {
      backendInstanceId,
      identityBasis: identity.identityBasis,
      ...(/^[a-z0-9-]{8,80}$/i.test(String(req.get('x-portal-visitor-id') || '')) ? { browserVisitorId: String(req.get('x-portal-visitor-id')).slice(0, 80) } : {}),
      requestFields,
      ...(req.auditDetails && typeof req.auditDetails === 'object' ? req.auditDetails : {}),
      ...(req.auditAttempt?.identifier ? { submittedLoginId: req.auditAttempt.identifier } : {}),
      ...(req.auditReason ? { reason: req.auditReason } : {}),
      ...(status === 503 && !getCache()?.cacheUpdatedAt ? { reason: req.auditReason || 'Portal data cache was not ready; request could not be served.' } : {}),
      ...(status >= 500 && !req.auditReason && status !== 503 ? { reason: 'Request completed with a server error.' } : {})
    };
    logPortalAuditEvent({
      requestId,
      actor,
      actorType: actor.email ? identity.actorType : ['Automation', 'Apps Script'].includes(req.auditSource) ? 'Bot' : identity.actorType,
      source: req.auditSource || 'API',
      action: `${String(req.method || '').toUpperCase()} ${auditRouteForRequest(req)}`,
      resource: auditRouteForRequest(req),
      method: req.method,
      route: auditRouteForRequest(req),
      result: req.auditResult || (status === 503 ? 'Unavailable' : status >= 500 ? 'Error' : status >= 400 ? 'Rejected' : 'Success'),
      httpStatus: status,
      durationMs: Date.now() - startedAt,
      details
    });
  });
  next();
});

const memoryStorage = multer.memoryStorage();
const upload = multer({ storage: memoryStorage, limits: {
  fileSize: 50 * 1024 * 1024,
  files: 5,
  fields: 40,
  parts: 45,
  fieldNameSize: 100,
  fieldSize: 256 * 1024,
  fieldNestingDepth: 5
} });
const vacancyLogoUpload = multer({ storage: memoryStorage, limits: {
  fileSize: 10 * 1024 * 1024,
  files: 1,
  fields: 30,
  parts: 31,
  fieldNameSize: 100,
  fieldSize: 256 * 1024,
  fieldNestingDepth: 5
} }).single('companyLogo');
const mouUpload = multer({ storage: memoryStorage, limits: {
  fileSize: 10 * 1024 * 1024,
  files: 2,
  fields: 12,
  parts: 14,
  fieldNameSize: 80,
  fieldSize: 16 * 1024,
  fieldNestingDepth: 3
} }).fields([{ name: 'certificatePdf', maxCount: 1 }, { name: 'logoFile', maxCount: 1 }]);
const signedClientMouUpload = multer({ storage: memoryStorage, limits: {
  fileSize: 10 * 1024 * 1024,
  files: 1,
  fields: 2,
  parts: 3,
  fieldNameSize: 80,
  fieldSize: 256,
  fieldNestingDepth: 2
} }).single('signedMou');
const parseVacancyLogo = (req, res, next) => vacancyLogoUpload(req, res, error => {
  if (error) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ success: false, message: status === 413 ? 'The company logo must be 10 MB or smaller.' : error.message });
  }
  next();
});
const parseMouUploads = (req, res, next) => mouUpload(req, res, error => {
  if (error) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ success: false, message: status === 413 ? 'Each MOU file must be 10 MB or smaller.' : 'The MOU upload has an invalid file or field count.' });
  }
  next();
});
const parseSignedClientMou = (req, res, next) => signedClientMouUpload(req, res, error => {
  if (error) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return res.status(status).json({ success: false, message: status === 413 ? 'The signed MOU must be 10 MB or smaller.' : 'Choose one signed MOU PDF file.' });
  }
  next();
});

const createIpRateLimiter = ({ windowMs, max, message }) => {
  const entries = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of entries) if (entry.resetAt <= now) entries.delete(key);
  }, Math.min(windowMs, 5 * 60 * 1000));
  cleanup.unref?.();
  return (req, res, next) => {
    const now = Date.now();
    const key = String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 100);
    let entry = entries.get(key);
    if (!entry || entry.resetAt <= now) {
      if (entries.size >= 10000) {
        for (const [candidate, value] of entries) if (value.resetAt <= now) entries.delete(candidate);
        if (entries.size >= 10000) entries.delete(entries.keys().next().value);
      }
      entry = { count: 0, resetAt: now + windowMs };
      entries.set(key, entry);
    }
    if (entry.count >= max) {
      req.auditReason = message;
      res.set('Retry-After', String(Math.max(1, Math.ceil((entry.resetAt - now) / 1000))));
      return res.status(429).json({ success: false, message });
    }
    entry.count += 1;
    next();
  };
};
const publicInquiryRateLimit = createIpRateLimiter({ windowMs: 15 * 60 * 1000, max: 5, message: 'Too many inquiry submissions. Please wait and try again.' });
const mouSubmitRateLimit = createIpRateLimiter({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many signing attempts. Please wait and try again.' });
// Many staff share the same office public IP. Keep brute-force protection per
// login ID below, and set a higher aggregate ceiling for the whole network.
// A branch may put hundreds of staff behind one office IP. Keep an IP-wide
// ceiling for abuse, but leave the tighter 10-attempt limit on each login ID.
const loginAddressRateLimit = createIpRateLimiter({
  windowMs: LOGIN_WINDOW_MS,
  max: Math.max(300, Number(process.env.LOGIN_NETWORK_MAX_ATTEMPTS) || 1500),
  message: 'Too many sign-in attempts from this network. Wait and try again.'
});
const interactionRateLimit = createIpRateLimiter({ windowMs: 60 * 1000, max: 120, message: 'Too many activity log batches. Please wait a moment.' });
const publicInteractionRateLimit = createIpRateLimiter({ windowMs: 60 * 1000, max: 30, message: 'Too many activity log batches. Please wait a moment.' });
const automationAuditRateLimit = createIpRateLimiter({ windowMs: 60 * 1000, max: 120, message: 'Too many automation audit batches. Please wait a moment.' });

// ---------------------------------------------------------
// AUTHENTICATION ROUTES
// ---------------------------------------------------------
const captureLoginAttempt = (req, _res, next) => {
  const identifier = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  req.auditAttempt = identifier ? { kind: 'login', identifier } : null;
  next();
};
app.post('/api/auth/login', captureLoginAttempt, loginAddressRateLimit, loginRateLimit, controllers.login);
app.post('/api/auth/verify-session', controllers.verifySession);

// 🚨 GLOBAL CACHE MIDDLEWARE
app.use('/api', async (req, res, next) => {
  // Public site data has its own Drive/Sheets readiness checks. Keep it available
  // while the larger staff data cache is warming up after a server restart.
  const requestPath = req.originalUrl.split('?')[0];
  if (requestPath.startsWith('/api/public/') || requestPath === '/api/audit/interactions' || requestPath === '/api/audit/automation-events') return next();

  const mysqlTrackerPath = requestPath === '/api/tpo/applications'
    || requestPath === '/api/tpo/applications/add'
    || requestPath === '/api/tpo/applications/update'
    || requestPath === '/api/tpo/applications/email-student'
    || requestPath === '/api/tpo/placed-students'
    || requestPath === '/api/tpo/placed-students/delete';
  if (mysqlTrackerPath
    && mysqlFeatureEnabled('MYSQL_PLACEMENT_TRACKER_ENABLED')) return next();

  const mysqlStudentDirectoryPath = /^\/api\/(?:tpo\/students(?:\/|$)|admin\/student-edit-requests(?:\/|$))/.test(requestPath);
  if (mysqlStudentDirectoryPath
    && mysqlFeatureEnabled('MYSQL_STUDENT_DIRECTORY_ENABLED')) return next();

  if (requestPath.startsWith('/api/tpo/events')
    && mysqlFeatureEnabled('MYSQL_TPO_EVENTS_ENABLED')) return next();

  if (requestPath.startsWith('/api/auth/')
    && (useMysqlTpoAuth() || useMysqlTpoUserManagement())) return next();

  const mysqlDeleteApprovalPath = requestPath === '/api/tpo/delete-requests'
    || /^\/api\/tpo\/delete-requests\/[^/]+\/review$/.test(requestPath);
  if (mysqlDeleteApprovalPath
    && (mysqlFeatureEnabled('MYSQL_VACANCY_MANAGEMENT_ENABLED')
      || mysqlFeatureEnabled('MYSQL_PLACEMENT_TRACKER_ENABLED'))) return next();

  const mysqlVacancyPath = requestPath.startsWith('/api/tpo/vacancies');
  // Vacancy handlers have their own data path: MySQL when enabled, otherwise
  // a focused NewsLetter read/write. Do not make them wait for the unrelated
  // full portal cache, which can be slow or unavailable during sheet syncs.
  if (mysqlVacancyPath) return next();

  const mysqlSupportIssuePath = requestPath === '/api/tpo/issues' || requestPath === '/api/tpo/issues/update';
  const mysqlTpoSessionEnabled = ['MYSQL_TPO_AUTH_ENABLED', 'MYSQL_TPO_USER_MANAGEMENT_ENABLED']
    .some(name => mysqlFeatureEnabled(name));
  if (mysqlSupportIssuePath
    && mysqlFeatureEnabled('MYSQL_SUPPORT_ISSUES_ENABLED')
    && mysqlTpoSessionEnabled) return next();

  if (/^\/api\/admin\/users(?:\/|$)/.test(requestPath) && useMysqlTpoUserManagement()) return next();

  // Asset Management has a separate spreadsheet and cache. Do not make its
  // forms, inventory, or profile-related actions wait for the much larger
  // placement/learning cache to finish loading.
  if (req.path.startsWith('/v1/assets')) {
    if (isMysqlAssetManagementEnabled()) return next();
    if (!isAssetCacheReady()) {
      req.auditReason = 'The asset cache is still warming up; the request was returned immediately.';
      req.auditDetails = { assetCacheReady: false };
      res.set('Retry-After', '3');
      return res.status(503).json({ success: false, message: 'Asset data is syncing. Please retry in a few seconds.' });
    }
    return next();
  }

  let cache = getCache();
  if (!cache?.cacheUpdatedAt) {
    let timeoutId;
    const ready = await Promise.race([
      waitForCacheReady(),
      new Promise(resolve => { timeoutId = setTimeout(() => resolve(false), 10000); })
    ]).finally(() => clearTimeout(timeoutId));
    if (!ready) {
      req.auditReason = 'The primary Google Sheets cache did not become ready within the 10 second request budget.';
      req.auditDetails = { cacheUpdatedAt: '', cacheRefreshStatus: 'warming-up' };
      res.set('Retry-After', '5');
      return res.status(503).json({ success: false, message: 'Portal data is still syncing. Please retry in a few seconds.' });
    }
    cache = getCache();
  }
  if (!cache?.cacheUpdatedAt) {
    req.auditReason = 'The primary Google Sheets cache was not ready; the request stopped before its route handler.';
    req.auditDetails = { cacheUpdatedAt: cache?.cacheUpdatedAt || '', cacheRefreshStatus: cache?.cacheRefreshStatus || 'not-ready', cacheFailedSheets: cache?.cacheFailedSheets || [] };
    res.set('Retry-After', '5');
    return res.status(503).json({ success: false, message: 'Portal data is still syncing from Google Sheets. Please try again shortly.' });
  }
  next();
});

const requireSession = (policy = 'portal') => async (req, res, next) => {
  let user;
  try {
    user = await controllers.getSessionUserAsync(req.get('x-ipcs-email'), req.get('x-ipcs-session-token'));
  } catch (error) {
    req.auditReason = useMysqlTpoAuth()
      ? 'The MySQL account store could not be reached to validate this session.'
      : 'The account source could not be reached to validate this session.';
    req.auditResult = 'Unavailable';
    if (useMysqlTpoAuth()) {
      console.error('[TPO AUTH] MySQL request session check failed:', error.message);
      return res.status(503).json({ success: false, message: 'Session validation is temporarily unavailable. Please retry shortly.' });
    }
    return next(error);
  }
  if (!user) return res.status(401).json({ success: false, message: 'Sign in again to continue.' });
  const denial = getPolicyDenial(user, { policy, method: req.method, path: req.path, baseUrl: req.baseUrl });
  if (denial) return res.status(denial.status).json({ success: false, message: denial.message });
  const role = getRole(user);
  const isAdmin = isPortalAdmin(user);
  req.portalUser = user;
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    req.body = { ...req.body, actorName: user.name, userEmail: user.email, currentUserEmail: user.email };
    if (String(req.originalUrl || '').split('?')[0].startsWith('/api/v1/assets/')) {
      req.body = { ...req.body, userName: user.name, actorName: user.name, userEmail: user.email };
    }
    if (req.baseUrl.startsWith('/api/tpo/')) {
      req.body = { ...req.body, userName: user.name, assignedBranchesArray: user.assignedBranchesArray, role: user.role, assignedCourse: user.assignedCourse, department: user.department };
    }
    if (req.baseUrl === '/api/tpo/clients') {
      const canSeeAll = isAdmin || role.includes('MANAGER') || role === 'BM' || role.includes('BRANCH MANAGER');
      req.body = { ...req.body, tpoName: canSeeAll ? '' : user.name };
    }
  }
  next();
};

const requirePlacementReconciliationOwner = (req, res, next) => {
  const email = String(req.portalUser?.email || '').trim().toLowerCase();
  if (email !== 'gifty@ipcsglobal.com') {
    return res.status(403).json({ success: false, message: 'Placement reconciliation is available only to the designated account.' });
  }
  next();
};

const requireSecurityLogViewer = (req, res, next) => {
  if (!isSecurityLogViewer(req.portalUser)) {
    return res.status(403).json({ success: false, message: 'Security log access is restricted to authorized administrators.' });
  }
  next();
};

const cleanAuditRoute = value => String(value || '').split('?')[0]
  .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, ':email')
  .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, ':id')
  .replace(/\/(?:\d{4,}|[A-Za-z0-9_-]{28,})(?=\/|$)/g, '/:id')
  .slice(0, 300);

app.post('/api/audit/interactions', async (req, res, next) => {
  let user = null;
  try {
    user = await controllers.getSessionUserAsync(req.get('x-ipcs-email'), req.get('x-ipcs-session-token'));
  } catch (error) {
    if (!useMysqlTpoAuth()) return next(error);
    req.auditDetails = { ...(req.auditDetails || {}), sessionRevalidationUnavailable: true };
  }
  req.auditInteractionActor = user || {};
  if (user) req.auditActor = user;
  return (user ? interactionRateLimit : publicInteractionRateLimit)(req, res, next);
}, (req, res) => {
  const identity = req.auditInteractionActor?.email
    ? { actor: req.auditInteractionActor, actorType: 'Human' }
    : getAuditIdentity(req);
  const actor = identity.actor || {};
  const interactionRequestId = randomUUID();
  res.set('X-Request-ID', interactionRequestId);
  const events = Array.isArray(req.body?.events) ? req.body.events.slice(0, 100) : [];
  for (const item of events) {
    const interactionType = ['click', 'touch', 'change', 'input', 'submit', 'navigate', 'keyboard', 'scroll'].includes(String(item?.type || '').toLowerCase())
      ? String(item.type).toLowerCase()
      : 'interaction';
    const page = cleanAuditRoute(item?.page || '');
    const control = ['button', 'link', 'input', 'select', 'textarea', 'form', 'navigation', 'document', 'contenteditable'].includes(String(item?.control || '').toLowerCase())
      ? String(item.control).toLowerCase()
      : 'control';
    const field = /^[a-z0-9_.:-]{1,80}$/i.test(String(item?.field || '')) ? String(item.field) : '';
    const controlId = /^[a-z][a-z0-9_.:-]{0,79}$/i.test(String(item?.controlId || '')) ? String(item.controlId) : '';
    logPortalAuditEvent({
      actor,
      actorType: actor.email ? identity.actorType : identity.actorType,
      source: 'UI',
      action: `UI ${interactionType}`,
      resource: page,
      route: page,
      result: 'Observed',
      requestId: interactionRequestId,
      timestamp: Number.isFinite(Date.parse(item?.timestamp)) ? new Date(item.timestamp).toISOString() : undefined,
      details: { control, field, controlId, identityBasis: identity.identityBasis, browserVisitorId: req.get('x-portal-visitor-id') || '' }
    });
  }
  return res.json({ success: true, recorded: events.length });
});

app.post('/api/audit/automation-events', automationAuditRateLimit, (req, res) => {
  const expectedToken = Buffer.from(String(process.env.PORTAL_AUDIT_INGEST_TOKEN || ''));
  const suppliedToken = Buffer.from(String(req.get('x-portal-audit-token') || ''));
  if (!expectedToken.length) return res.status(503).json({ success: false, message: 'Automation audit ingestion is not configured.' });
  if (expectedToken.length !== suppliedToken.length || !timingSafeEqual(expectedToken, suppliedToken)) {
    return res.status(401).json({ success: false, message: 'Invalid audit integration credentials.' });
  }
  req.auditSource = 'Apps Script';
  req.auditActor = { name: 'Google Apps Script', role: 'Automation' };

  const allowedDetailKeys = new Set(['spreadsheetId', 'sheet', 'range', 'changeType', 'operation', 'recordId', 'triggerUid', 'rowCount', 'columnCount', 'job', 'summary']);
  const events = Array.isArray(req.body?.events) ? req.body.events.slice(0, 100) : [];
  for (const item of events) {
    const rawDetails = item?.details && typeof item.details === 'object' && !Array.isArray(item.details) ? item.details : {};
    const details = Object.fromEntries(Object.entries(rawDetails)
      .filter(([key, value]) => allowedDetailKeys.has(key) && ['string', 'number', 'boolean'].includes(typeof value))
      .map(([key, value]) => [key, String(value).slice(0, 500)]));
    logPortalAuditEvent({
      eventId: /^[a-z0-9-]{12,80}$/i.test(String(item?.eventId || '')) ? String(item.eventId) : undefined,
      requestId: req.portalAuditRequestId,
      actorType: String(item?.actorType || '').toLowerCase() === 'human' ? 'Human' : 'Bot',
      actorName: String(item?.actorName || 'Apps Script').slice(0, 180),
      actorEmail: String(item?.actorEmail || '').slice(0, 254),
      actorRole: String(item?.actorRole || 'Apps Script').slice(0, 100),
      source: 'Apps Script',
      action: String(item?.action || 'Apps Script action').replace(/[\r\n\u0000-\u001f]/g, ' ').slice(0, 180),
      resource: String(item?.resource || 'Google Sheets').replace(/[\r\n\u0000-\u001f]/g, ' ').slice(0, 180),
      result: ['Success', 'Error', 'Started', 'Completed', 'Observed'].includes(String(item?.result || '')) ? String(item.result) : 'Observed',
      details
    });
  }
  return res.status(202).json({ success: true, accepted: events.length });
});

// Designer accounts have a restricted workspace. Enforce it at the API layer as
// well as in navigation so hidden modules cannot be reached through direct requests.
app.use('/api', async (req, res, next) => {
  if (!req.get('x-ipcs-email') || !req.get('x-ipcs-session-token')) return next();
  let user;
  try {
    user = await controllers.getSessionUserAsync(req.get('x-ipcs-email'), req.get('x-ipcs-session-token'));
  } catch (error) {
    return next(error);
  }
  if (!user) return next(); // Preserve public endpoints and their existing auth behavior.
  req.portalUser ||= user;
  const readOnlyAccount = String(user.accessType || '').trim().toLowerCase() === 'view';
  if (readOnlyAccount) {
    const path = String(req.originalUrl || '').split('?')[0].toLowerCase();
    const readOnlyPostRoutes = new Set([
      '/api/auth/verify-session',
      '/api/audit/interactions',
      '/api/tpo/dashboard-stats',
      '/api/tpo/students',
      '/api/tpo/students/lookup',
      '/api/tpo/applications',
      '/api/tpo/reports',
      '/api/tpo/placed-students',
      '/api/tpo/placed-students/classification-suggestion',
      '/api/tpo/issues',
      '/api/tpo/talentino',
      '/api/tpo/clients',
    ]);
    const method = String(req.method || '').toUpperCase();
    const safeRead = ['GET', 'HEAD', 'OPTIONS'].includes(method)
      || (method === 'POST' && readOnlyPostRoutes.has(path));
    const sideEffectingGet = method === 'GET' && [
      '/api/tpo/trigger-resumes',
      '/api/tpo/test-daily-mail',
    ].includes(path);
    if (!safeRead || sideEffectingGet) {
      req.auditReason = 'This account has view-only access; changes and send actions are disabled.';
      req.auditResult = 'Rejected';
      return res.status(403).json({ success: false, message: 'This account has view-only access. Changes and send actions are disabled.' });
    }
  }
  const role = getRole(user);
  const isDesigner = ['DESIGN', 'MEDIA', 'CREATIVE'].some(part => role.includes(part));
  if (!isDesigner || isPortalAdmin(user)) return next();

  const path = String(req.originalUrl || '').split('?')[0].toLowerCase();
  const allowedPublicRead = req.method === 'GET' && path.startsWith('/api/public/');
  const allowedCareerFeed = req.method === 'GET' && path === '/api/career-hub';
  const allowedEvents = req.method === 'GET' && path === '/api/tpo/events';
  const allowedDesignStudio = path === '/api/design' || path.startsWith('/api/design/');
  if (allowedPublicRead || allowedCareerFeed || allowedEvents || allowedDesignStudio) return next();
  return res.status(403).json({ success: false, message: 'This module is not available for the Designer workspace.' });
});

app.get('/api/career-hub', requireSession('portal'), careerHubControllers.getCareerFeed);
app.post('/api/game-pal/team/rooms', requireSession('portal'), teamGamePal.createRoom);
app.get('/api/game-pal/team/rooms/:code', requireSession('portal'), teamGamePal.getRoom);
app.post('/api/game-pal/team/rooms/:code/join', requireSession('portal'), teamGamePal.joinRoom);
app.post('/api/game-pal/team/rooms/:code/start', requireSession('portal'), teamGamePal.startRoom);
app.post('/api/game-pal/team/rooms/:code/answer', requireSession('portal'), teamGamePal.submitAnswer);
app.post('/api/game-pal/team/rooms/:code/advance', requireSession('portal'), teamGamePal.advanceRoom);
app.get('/api/courses', requireSession('portal'), controllers.getCourses);
app.use('/api/v1/assets', (req, res, next) => {
  if (isMysqlAssetManagementEnabled()
    && (String(process.env.MYSQL_ENABLED || '').trim().toLowerCase() !== 'true' || !useMysqlTpoAuth())) {
    return res.status(503).json({
      success: false,
      code: 'ASSET_MYSQL_PREREQUISITES_MISSING',
      message: 'MySQL asset mode requires the shared MySQL connection and MySQL staff sign-in to be enabled first.',
    });
  }
  return next();
}, requireSession('assets'));
app.use('/api/design', requireSession('design'));
app.use('/api/academic', requireSession('academic'));
app.use('/api/tpo/students', requireSession('portal'));
app.use('/api/tpo/dashboard-stats', requireSession('portal'));
app.use('/api/tpo/applications', requireSession('portal'));
app.use('/api/tpo/reports', requireSession('portal'));
app.use('/api/tpo/placed-students', requireSession('portal'));
app.use('/api/tpo/talentino', requireSession('portal'));
app.use('/api/tpo/issues', requireSession('portal'));
app.use('/api/tpo/vacancies', requireSession('portal'));
app.use('/api/tpo/clients', (req, res, next) => {
  if (req.method === 'GET' && /^\/\d+$/.test(req.path)) return requireSession('clients')(req, res, next);
  if (req.method === 'POST' && req.path === '/submit-mou') return next();
  return requireSession('clients')(req, res, next);
});

// ---------------------------------------------------------
// TPO & PLACEMENT ROUTES
// ---------------------------------------------------------
app.post('/api/tpo/dashboard-stats', controllers.getDashboardStats);
app.get('/api/tpo/notifications', requireSession('portal'), controllers.getNotifications);
app.post('/api/tpo/students', controllers.getStudents);
app.post('/api/tpo/students/reset-password', controllers.resetStudentPassword);
app.post('/api/tpo/students/lookup', controllers.lookupTpoStudent);
app.post('/api/tpo/students/edit-requests', controllers.submitStudentEditRequest);
app.post('/api/tpo/students/delete-requests', controllers.submitStudentAccountDeletionRequest);
app.post('/api/tpo/students/update-student', controllers.updateStudent);
app.post('/api/tpo/applications', controllers.getApplications);
app.post('/api/tpo/applications/update', upload.single('offerLetterFile'), controllers.updateApplication);
app.post('/api/tpo/applications/update-log', upload.single('offerLetterFile'), controllers.updatePlacementLog);
app.post('/api/tpo/applications/update-placed', upload.single('offerLetterFile'), controllers.updatePlacedStudent);
app.post('/api/tpo/applications/add', upload.single('offerLetterFile'), controllers.addApplication);
app.post('/api/tpo/applications/direct-interview', controllers.addDirectInterview);
app.get('/api/tpo/interview-recipients', requireSession('portal'), controllers.getInterviewCcOptions);
app.post('/api/tpo/applications/email-student', controllers.emailStudent);
app.get('/api/tpo/vacancies', controllers.getVacancies);
app.get('/api/tpo/vacancies/form-options', requireSession('vacancies-write'), controllers.getVacancyFormOptions);
app.post('/api/tpo/vacancies/add', requireSession('vacancies-write'), parseVacancyLogo, controllers.addVacancy);
app.put('/api/tpo/vacancies/:jobId', requireSession('vacancies-write'), parseVacancyLogo, controllers.updateVacancy);
app.delete('/api/tpo/vacancies/:jobId', requireSession('vacancies-write'), controllers.deleteVacancy);
app.get('/api/tpo/events', requireSession('portal'), controllers.getEvents);
app.get('/api/tpo/branches', requireSession('events-write'), controllers.getBranches);
app.post('/api/tpo/events/add', requireSession('events-write'), upload.single('posterFile'), controllers.addEvent);
app.post('/api/tpo/events/:eventKey/cancel', requireSession('events-write'), controllers.cancelEvent);
app.post('/api/tpo/events/:eventKey/reschedule', requireSession('events-write'), controllers.rescheduleEvent);
app.post('/api/tpo/issues', controllers.getIssues);
app.post('/api/tpo/issues/update', controllers.updateIssue);
app.post('/api/tpo/reports', controllers.getReports);
app.get('/api/tpo/reports/recipients', controllers.getMonthlyReportRecipients);
app.post('/api/tpo/reports/send', controllers.sendMonthlyTpoReport);
app.post('/api/tpo/reports/send-branch', controllers.sendMonthlyBranchReport);
app.post('/api/tpo/placed-students', controllers.getPlacedStudents);
app.post('/api/tpo/placed-students/classification-suggestion', controllers.getPlacementClassificationSuggestion);
app.post('/api/tpo/placed-students/delete', requireSession('portal'), controllers.deletePlacedStudent);
app.get('/api/tpo/delete-requests', requireSession('portal'), controllers.getTpoDeleteRequests);
app.post('/api/tpo/delete-requests/:requestId/review', requireSession('portal'), controllers.reviewTpoDeleteRequest);
app.get('/api/admin/student-edit-requests', requireSession('portal'), controllers.getStudentEditRequests);
app.post('/api/admin/student-edit-requests/:requestId/review', requireSession('portal'), controllers.reviewStudentEditRequest);
app.get('/api/admin/student-account-deletion-requests', requireSession('portal'), controllers.getStudentAccountDeletionRequests);
app.post('/api/admin/student-account-deletion-requests/:requestId/review', requireSession('portal'), controllers.reviewStudentAccountDeletionRequest);
app.post('/api/tpo/talentino', controllers.getTalentino);
app.post('/api/tpo/talentino/online-attendance/:requestId/review', requireSession('portal'), controllers.reviewOnlineTalentinoAttendance);
app.post('/api/tpo/clients', controllers.getClients);
app.get('/api/public/partners', controllers.getPublicPartners);
app.get('/api/public/placement-team', controllers.getPublicPlacementTeam);
app.get('/api/public/openings', controllers.getPublicOpenings);
app.post('/api/public/corporate-training-inquiries', publicInquiryRateLimit, controllers.submitCorporateTrainingInquiry);
app.post('/api/public/hiring-inquiries', publicInquiryRateLimit, controllers.submitHiringInquiry);
app.get('/api/placement/hiring-inquiries', requireSession('hiring-inquiries'), controllers.getHiringInquiries);
app.get('/api/placement/hiring-inquiries/tpos', requireSession('hiring-inquiries'), controllers.getHiringInquiryTpos);
app.post('/api/placement/hiring-inquiries/assign', requireSession('hiring-inquiries'), controllers.assignHiringInquiry);
app.get('/api/public/mou/:token', controllers.getMouByToken);
app.get('/api/public/placement-posters', controllers.getPublicPlacementPosters);
app.get('/api/public/placement-posters/:fileId', controllers.streamPublicPlacementPoster);
app.get('/api/public/team-photos', controllers.getPublicTeamPhotos);
app.get('/api/public/team-photos/:fileId', controllers.streamPublicTeamPhoto);
app.get('/api/public/magazines', controllers.getPublicMagazines);
app.post('/api/public/college/register', publicInquiryRateLimit, collegeReferralControllers.register);
app.get('/api/public/college/session', collegeReferralControllers.getParticipant);
app.get('/api/public/college/aptitude', collegeReferralControllers.getQuestions);
app.post('/api/public/college/aptitude/submit', collegeReferralControllers.submitQuestions);
app.post('/api/public/college/activities/:type/complete', collegeReferralControllers.completeActivity);
app.get('/api/public/college/gamepal/games', collegeReferralControllers.listCollegeGames);
app.post('/api/public/college/gamepal/rooms', collegeReferralControllers.createCollegeGameRoom);
app.get('/api/public/college/gamepal/rooms/:code', collegeReferralControllers.getCollegeGameRoom);
app.post('/api/public/college/gamepal/rooms/:code/join', collegeReferralControllers.joinCollegeGameRoom);
app.post('/api/public/college/gamepal/rooms/:code/start', collegeReferralControllers.startCollegeGameRoom);
app.post('/api/public/college/gamepal/rooms/:code/score', collegeReferralControllers.submitCollegeGameRoomScore);
app.get('/api/tpo/clients/:id', controllers.getClientById);
app.post('/api/tpo/clients/update', upload.single('logoFile'), controllers.updateClient);
app.post('/api/tpo/clients/upload-signed-mou', parseSignedClientMou, controllers.uploadSignedClientMou);
app.post('/api/tpo/clients/request-mou', controllers.requestMou);
app.post('/api/tpo/clients/submit-mou', mouSubmitRateLimit, parseMouUploads, controllers.submitMou);
app.post('/api/tpo/clients/add', upload.single('logoFile'), controllers.addClient);
app.post('/api/tpo/profile/update-photo', requireSession('portal'), upload.single('photo'), controllers.updatePhoto);
app.get('/api/tpo/drives', requireSession('placement-drive'), controllers.getDrives);
app.post('/api/tpo/drives/update', requireSession('placement-drive'), controllers.updateDriveStatus);
app.get('/api/tpo/corporate-mailbox', requireSession('portal'), controllers.getCorporateMailboxMessages);
app.get('/api/tpo/corporate-mailbox/:messageId', requireSession('portal'), controllers.getCorporateMailboxMessage);
app.get('/api/tpo/corporate-mailbox/:messageId/attachments/:attachmentId', requireSession('portal'), controllers.getCorporateMailboxAttachment);
app.get('/api/tpo/referrals', requireSession('portal'), controllers.getStudentReferrals);
app.get('/api/tpo/college-referrals', requireSession('portal'), collegeReferralControllers.listGroups);
app.put('/api/tpo/college-referrals/:groupId/assign', requireSession('portal'), collegeReferralControllers.assignGroup);
app.get('/api/tpo/trigger-resumes', requireSession('portal-admin'), controllers.triggerDailyCron);

// 🚨 INSTANT TEST ROUTE: Trigger both daily tasks manually anytime
app.get('/api/tpo/test-daily-mail', requireSession('portal-admin'), controllers.triggerDailyCron);

// ---------------------------------------------------------
// ADMIN ROUTES
// ---------------------------------------------------------
app.use('/api/admin', requireSession('portal-admin'));
app.get('/api/admin/referral-mail/preview', controllers.getMonthlyReferralPreview);
app.post('/api/admin/referral-mail/send', controllers.sendMonthlyReferralPreviewedBranch);
app.get('/api/admin/users', controllers.getAdminUsers);
app.post('/api/admin/users/add', controllers.addAdminUser);
app.post('/api/admin/users/update', controllers.updateAdminUser);
app.post('/api/admin/users/profile-photo', upload.single('photo'), controllers.updateAdminUserPhoto);
app.post('/api/admin/users/delete', controllers.deleteAdminUser);
app.get('/api/admin/courses', controllers.getCourses);
app.post('/api/admin/courses/add', controllers.addCourse);
app.post('/api/admin/courses/delete', controllers.deleteCourse); 
app.get('/api/admin/security-logs', requireSecurityLogViewer, controllers.getSecurityLogs);
app.get('/api/admin/placement-reconciliation', requirePlacementReconciliationOwner, controllers.getPlacementReconciliation);
app.post('/api/admin/placement-reconciliation/refresh', requirePlacementReconciliationOwner, controllers.refreshPlacementReconciliation);
app.post('/api/admin/placement-reconciliation/repair-manual-saves', requirePlacementReconciliationOwner, controllers.repairManualPlacementSaves);
app.post('/api/admin/placement-reconciliation/rebuild', requirePlacementReconciliationOwner, controllers.rebuildPlacedStudentProjection);
app.get('/api/admin/placement-audit', requirePlacementReconciliationOwner, controllers.getPlacementAudit);
app.post('/api/admin/trigger-resume-delivery', controllers.triggerDailyCron);
app.post('/api/admin/company-opening-report', requirePlacementReconciliationOwner, controllers.triggerCompanyOpeningReport);
app.get('/api/admin/corporate-training-inquiries', controllers.getCorporateTrainingInquiries);
app.post('/api/admin/corporate-training-inquiries/assign', controllers.assignCorporateTrainingInquiry);
app.get('/api/admin/branches', controllers.getBranches);
app.post('/api/admin/branches/add', controllers.addBranch);
app.post('/api/admin/branches/update', controllers.updateBranch); 
app.post('/api/admin/branches/delete', controllers.deleteBranch);
app.get('/api/admin/trainer-logs', controllers.getTrainerLogs);
app.post('/api/admin/trainer-logs/add', controllers.addTrainerLog);
app.post('/api/admin/trainer-logs/update', controllers.updateTrainerLog);

// ---------------------------------------------------------
// STUDY MATERIAL & EXAMS ROUTES
// ---------------------------------------------------------
app.use('/api/lms/materials', requireSession('learning'));
app.get('/api/lms/materials', controllers.getMaterials);
app.get('/api/lms/materials/:materialId/view', controllers.getMaterialViewLink);
app.post('/api/lms/materials/add', requireSession('learning-write'), controllers.addMaterial);
app.post('/api/lms/materials/update', requireSession('learning-write'), controllers.updateMaterial);
app.post('/api/lms/materials/delete', requireSession('learning-write'), controllers.deleteMaterial);
app.use('/api/exams', requireSession('exams'));
app.use('/api/aptitude', requireSession('exams'));
app.get('/api/exams/questions', controllers.getQuestions);
app.post('/api/exams/questions/add', requireSession('exam-manager'), controllers.addQuestion);
app.post('/api/exams/questions/update', requireSession('exam-manager'), controllers.updateQuestion);
app.post('/api/exams/questions/delete', requireSession('exam-manager'), controllers.deleteQuestion);
app.get('/api/exams/results', controllers.getResults);
app.get('/api/aptitude/questions', controllers.getAptQuestions);
app.get('/api/aptitude/results', controllers.getAptResults);
app.post('/api/aptitude/questions/add', requireSession('portal-admin'), controllers.addAptQuestion);
app.post('/api/aptitude/questions/update', requireSession('portal-admin'), controllers.updateAptQuestion);
app.post('/api/aptitude/questions/delete', requireSession('portal-admin'), controllers.deleteAptQuestion);
app.use('/api/talentino-exams', (req, res, next) => requireSession('exams')(req, res, () => {
  if (hasRoleToken(getRole(req.portalUser), 'RTH') || getRole(req.portalUser).includes('REGIONAL TECHNICAL HEAD')) {
    return res.status(403).json({ success: false, message: 'Talentino assessments are not available in the Regional Technical Head Exams Hub.' });
  }
  next();
}));
app.get('/api/talentino-exams/questions', controllers.getTalExamQuestions);
app.get('/api/talentino-exams/results', controllers.getTalExamResults);
app.post('/api/talentino-exams/questions/add', requireSession('portal-admin'), controllers.addTalExamQuestion);
app.post('/api/talentino-exams/questions/update', requireSession('portal-admin'), controllers.updateTalExamQuestion);
app.post('/api/talentino-exams/questions/delete', requireSession('portal-admin'), controllers.deleteTalExamQuestion);
app.post('/api/tpo/activity', requireSession('portal'), controllers.updateTpoActivity);

// ---------------------------------------------------------
// 🚨 ASSET MANAGEMENT (ERP) ROUTES
// ---------------------------------------------------------
app.get('/api/v1/assets/form-data', assetController(mysqlAssetManagement.controllers.getRegistrationData, assetControllers.getRegistrationData));
app.post('/api/v1/assets/add', requireSession('asset-operations'), upload.single('photo'), assetController(mysqlAssetManagement.controllers.addAsset, assetControllers.addAsset));
app.put('/api/v1/assets/:assetId', requireSession('asset-operations'), upload.single('photo'), assetController(mysqlAssetManagement.controllers.updateAsset, assetControllers.updateAsset));
app.post('/api/v1/assets/:assetId/damage', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.markAssetDamaged, assetControllers.markAssetDamaged));
app.post('/api/v1/assets/:assetId/archive', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.archiveAsset, assetControllers.archiveAsset));
app.get('/api/v1/assets', assetController(mysqlAssetManagement.controllers.getAssets, assetControllers.getAssets));
app.get('/api/v1/assets/:assetId/details', assetController(mysqlAssetManagement.controllers.getAssetDetails, assetControllers.getAssetDetails));
app.post('/api/v1/assets/:assetId/qr-label', assetController(mysqlAssetManagement.controllers.registerAssetQrLabel, assetControllers.registerAssetQrLabel));
app.get('/api/v1/assets/:assetId/qr-image', assetController(mysqlAssetManagement.controllers.downloadAssetQrImage, assetControllers.downloadAssetQrImage));
app.post('/api/v1/assets/assign', requireSession('asset-operations'), upload.fields([{ name: 'photo', maxCount: 1 }, { name: 'returnPhoto', maxCount: 1 }]), assetController(mysqlAssetManagement.controllers.assignAsset, assetControllers.assignAsset));
app.post('/api/v1/assets/return', requireSession('asset-operations'), upload.single('photo'), assetController(mysqlAssetManagement.controllers.returnAsset, assetControllers.returnAsset));
app.get('/api/v1/assets/dashboard', assetController(mysqlAssetManagement.controllers.getAssetDashboardStats, assetControllers.getAssetDashboardStats));
app.get('/api/v1/assets/activity', assetController(mysqlAssetManagement.controllers.getAssetActivity, assetControllers.getAssetActivity));
app.get('/api/v1/assets/notifications', assetController(mysqlAssetManagement.controllers.getAssetNotifications, assetControllers.getAssetNotifications));
app.get('/api/v1/assets/approvals', assetController(mysqlAssetManagement.controllers.getAssetApprovals, assetControllers.getAssetApprovals));
app.post('/api/v1/assets/approvals/:requestId/decision', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.decideAssetApproval, assetControllers.decideAssetApproval));

// 🚨 INVENTORY, TRANSFERS, AND MAINTENANCE ROUTES
app.get('/api/v1/assets/inventory', assetController(mysqlAssetManagement.controllers.getInventory, assetControllers.getInventory));
app.post('/api/v1/assets/inventory/add', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.addInventory, assetControllers.addInventory));
app.post('/api/v1/assets/inventory/stock', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.updateStock, assetControllers.updateStock));

app.get('/api/v1/assets/transfers', assetController(mysqlAssetManagement.controllers.getTransfers, assetControllers.getTransfers));
app.post('/api/v1/assets/transfers/request', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.requestTransfer, assetControllers.requestTransfer));
app.post('/api/v1/assets/transfers/approve', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.approveTransfer, assetControllers.approveTransfer));
app.post('/api/v1/assets/transfers/reject', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.rejectTransfer, assetControllers.rejectTransfer));
app.post('/api/v1/assets/transfers/receive', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.receiveTransfer, assetControllers.receiveTransfer));
app.post('/api/v1/assets/notifications/summary', assetController(mysqlAssetManagement.controllers.sendAssetSummaryEmail, assetControllers.sendAssetSummaryEmail));

app.get('/api/v1/assets/maintenance', assetController(mysqlAssetManagement.controllers.getMaintenance, assetControllers.getMaintenance));
app.post('/api/v1/assets/maintenance/report', assetController(mysqlAssetManagement.controllers.reportMaintenance, assetControllers.reportMaintenance));
app.post('/api/v1/assets/maintenance/resolve', assetController(mysqlAssetManagement.controllers.resolveMaintenance, assetControllers.resolveMaintenance));

// 🚨 SYSTEM CONFIGURATION ROUTES (CATEGORIES, LOCATIONS, VENDORS)
app.post('/api/v1/assets/config/category', requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addCategory, assetControllers.addCategory));
app.post('/api/v1/assets/config/subcategory', requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addSubcategory, assetControllers.addSubcategory));
app.post('/api/v1/assets/config/asset-type', requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addAssetType, assetControllers.addAssetType));
app.post('/api/v1/assets/config/location', requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addLocation, assetControllers.addLocation));
app.post('/api/v1/assets/config/vendor', requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addVendor, assetControllers.addVendor));

// 🚨 ASSET DOCUMENTS & DISPOSAL
app.post('/api/v1/assets/documents/upload', upload.single('file'), assetController(mysqlAssetManagement.controllers.uploadAssetDocument, assetControllers.uploadAssetDocument));
app.post('/api/v1/assets/dispose', requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.disposeAsset, assetControllers.disposeAsset));

// ---------------------------------------------------------
// CREATIVE & DESIGN MANAGEMENT 
// ---------------------------------------------------------

const designControllers = require('./src/designControllers');

app.get('/api/design/tasks', designControllers.getDesignDashboardData);
app.post('/api/design/upload', upload.single('file'), designControllers.uploadDesignFile);
app.post('/api/design/social', designControllers.trackSocialMedia);
app.post('/api/design/sync-existing', designControllers.syncExistingPlacements);
// 🚨 ADD THESE TWO NEW ROUTES:
app.post('/api/design/category', designControllers.addDesignCategory);
app.post('/api/design/task', designControllers.createManualTask);

// ---------------------------------------------------------
// ACADEMIC & TRAINING ROUTES 
// ---------------------------------------------------------

const academicControllers = require('./src/academicControllers');

app.get('/api/academic/training', academicControllers.getTrainingData);
app.get('/api/academic/data', academicControllers.getAcademicData);
app.get('/api/academic/attendance/register', academicControllers.getAttendanceRegister);
app.post('/api/academic/training/add', academicControllers.addTraining);
app.post('/api/academic/training/update', academicControllers.updateTraining);
app.post('/api/academic/batches/add', academicControllers.addBatch);
app.post('/api/academic/batches/update', academicControllers.updateBatch);
app.post('/api/academic/sessions/add', academicControllers.addSession);
app.post('/api/academic/topics/add', academicControllers.addAcademicTopic);
app.post('/api/academic/students/update', academicControllers.updateStudentAcademics);
app.post('/api/academic/attendance/update', academicControllers.updateAttendance);
app.post('/api/academic/attendance/mark-day', academicControllers.markDailyAttendance);
app.post('/api/academic/attendance/import-master', academicControllers.importLegacyMasterAttendance);
app.post('/api/academic/leaves/review', academicControllers.reviewLeaveRequest);
app.post('/api/academic/diary/add', academicControllers.addDiaryEntry);

// ---------------------------------------------------------
// SERVER INITIALIZATION & SCHEDULED AUTOMATIONS
// ---------------------------------------------------------

let resumeDeliveryRetryTimer = null;
let resumeDeliveryRetryAttempt = 0;
const MAX_RESUME_DELIVERY_RETRIES = 48;
const scheduleResumeDeliveryRetry = reason => {
  if (!runsBackgroundJobs || resumeDeliveryRetryTimer || resumeDeliveryRetryAttempt >= MAX_RESUME_DELIVERY_RETRIES) return;
  resumeDeliveryRetryAttempt += 1;
  const delayMs = Math.min(30 * 60 * 1000, 5 * 60 * 1000 * (2 ** Math.min(resumeDeliveryRetryAttempt - 1, 3)));
  console.warn(`[RESUME DELIVERY] Retry ${resumeDeliveryRetryAttempt}/${MAX_RESUME_DELIVERY_RETRIES} scheduled in ${Math.round(delayMs / 60000)} minutes after ${reason}.`);
  resumeDeliveryRetryTimer = setTimeout(async () => {
    resumeDeliveryRetryTimer = null;
    const requestId = randomUUID();
    try {
      const result = await controllers.runDailyCron({ resumeOnly: true });
      const report = result?.resumes || {};
      if (report.blocked) {
        // runDailyCron already owns a slower, bounded retry for its safety
        // cache. Avoid creating a second retry loop for the same outage.
        resumeDeliveryRetryAttempt = 0;
        return;
      }
      resumeDeliveryRetryAttempt = 0;
      logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Resume delivery recovery completed', resource: 'Resume delivery', result: 'Success', details: { sent: report.sent || 0, queued: report.queued || 0, alreadyHandled: report.alreadyHandled || 0 } });
      console.log('[RESUME DELIVERY] Recovery run complete:', JSON.stringify(report));
    } catch (error) {
      console.error('[RESUME DELIVERY] Recovery run failed:', error.message);
      scheduleResumeDeliveryRetry(error.message || 'a temporary error');
    }
  }, delayMs);
  if (typeof resumeDeliveryRetryTimer.unref === 'function') resumeDeliveryRetryTimer.unref();
};

const indiaPeriod = (monthOffset = 0) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const current = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const shifted = new Date(Date.UTC(Number(current.year), Number(current.month) - 1 + monthOffset, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
};

const runTalentinoDailyReport = async (reason) => {
  const requestId = randomUUID();
  logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Talentino branch report started', resource: 'Talentino daily report', result: 'Started', details: { schedule: reason, reportWindow: 'previous IST day and two-day retry window' } });
  try {
    const result = await controllers.sendPreviousDayTalentinoReports();
    logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Talentino branch report completed', resource: 'Talentino daily report', result: 'Success', details: result || {} });
    return result;
  } catch (error) {
    console.error('[TALENTINO DAILY REPORT] Scheduled report run failed:', error.message);
    logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Talentino branch report failed', resource: 'Talentino daily report', result: 'Error', details: { error: String(error.message || error).slice(0, 500) } });
    return { failed: true, message: String(error.message || error).slice(0, 500) };
  }
};

const runMonthlyReferralReport = async (period, reason) => {
  const requestId = randomUUID();
  logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Monthly referral report started', resource: 'Referral mail', result: 'Started', details: { schedule: reason, period, reportWindow: 'previous month 26th through current month 25th' } });
  try {
    const result = await controllers.sendMonthlyReferralEmails({ period });
    logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Monthly referral report completed', resource: 'Referral mail', result: 'Success', details: result || {} });
    console.log(`[REFERRAL MAIL] ${result?.period || period} report ${reason}: ${result?.sent || 0} sent, ${result?.queued || 0} queued, ${result?.skipped || 0} skipped.`);
    return result;
  } catch (error) {
    console.error('[REFERRAL MAIL] Monthly report run failed:', error.message);
    logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Monthly referral report failed', resource: 'Referral mail', result: 'Error', details: { error: String(error.message || error).slice(0, 500) } });
    return { failed: true, period, message: String(error.message || error).slice(0, 500) };
  }
};

if (runsBackgroundJobs) {
  // ⏰ AUTOMATED CRON: Triggers every day at 8:00 AM IST
  cron.schedule('00 08 * * *', async () => {
    console.log("⏰ [08:00 AM IST] Executing Daily Automated Tasks...");
    const requestId = randomUUID();
    logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Daily scheduled tasks started', resource: 'Daily job', result: 'Started', details: { schedule: '08:00 Asia/Kolkata' } });
    try {
      const result = await controllers.runDailyCron();
      logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Daily scheduled tasks completed', resource: 'Daily job', result: 'Success', details: { completed: true, summary: result?.summary || '' } });
    } catch (error) {
      logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Daily scheduled tasks failed', resource: 'Daily job', result: 'Error', details: { error: String(error.message || error).slice(0, 500) } });
      console.error('[DAILY JOB] Scheduled run failed:', error.message);
      scheduleResumeDeliveryRetry(error.message || 'the scheduled daily run failed');
    }
  }, {
    scheduled: true,
    timezone: "Asia/Kolkata"
  });

  // A branch digest is sent the morning after a Talentino session, once its
  // attendance rows are available. The sheet ledger makes each branch/date
  // delivery idempotent across ordinary cron retries.
  cron.schedule('30 08 * * *', () => runTalentinoDailyReport('08:30 Asia/Kolkata'), { scheduled: true, timezone: 'Asia/Kolkata' });
  // Retry the last three IST dates after the main run. The report ledger makes
  // this safe when the 08:30 run already sent or queued a branch report.
  cron.schedule('15 09 * * *', () => runTalentinoDailyReport('09:15 Asia/Kolkata retry'), { scheduled: true, timezone: 'Asia/Kolkata' });

  // Send the rolling referral window on the 25th: previous month 26th through
  // current month 25th. Keep this on the single background worker instance.
  cron.schedule('59 23 25 * *', () => runMonthlyReferralReport(indiaPeriod(), '23:59 Asia/Kolkata'), { scheduled: true, timezone: 'Asia/Kolkata' });
  // Recover a missed 25th run while the current reporting period is still
  // recent, and check the prior period on the first of the next month.
  cron.schedule('5 09 26-31 * *', () => runMonthlyReferralReport(indiaPeriod(), '09:05 Asia/Kolkata catch-up'), { scheduled: true, timezone: 'Asia/Kolkata' });
  cron.schedule('10 09 1 * *', () => runMonthlyReferralReport(indiaPeriod(-1), '09:10 Asia/Kolkata previous-period catch-up'), { scheduled: true, timezone: 'Asia/Kolkata' });
  console.log('[REFERRAL MAIL] Automatic report is scheduled at 23:59 IST on the 25th, with catch-up retries.');

  // A production worker restart after the 25th or the daily report window must
  // not silently lose mail jobs. Existing delivery ledgers keep this idempotent.
  if (process.env.NODE_ENV === 'production') {
    const startupRecovery = setTimeout(() => {
      void runTalentinoDailyReport('production worker startup recovery');
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', day: '2-digit' }).formatToParts(new Date());
      const day = Number(parts.find(part => part.type === 'day')?.value || 0);
      const period = indiaPeriod(day > 25 ? 0 : -1);
      void runMonthlyReferralReport(period, 'production worker startup catch-up');
    }, 20_000);
    startupRecovery.unref?.();
  }

  // Mail dashboards refresh independently of outgoing mail.
  startMailDashboardRefresh();
} else {
  console.log(`[BACKGROUND JOBS] Disabled for PORTAL_SERVICE_ROLE=${portalServiceRole}; this instance serves portal requests only.`);
}

const reportRecipients = String(process.env.MAIL_REPORT_RECIPIENTS || 'gifty@ipcsglobal.com').trim();
const mailReportsEnabled = String(process.env.MAIL_REPORTS_ENABLED ?? 'true').toLowerCase() !== 'false'
  && String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() !== 'true';
if (runsBackgroundJobs && mailReportsEnabled && reportRecipients) {
  const scheduleMailReport = (envKey, fallbackCron, period) => {
    const expression = String(process.env[envKey] || fallbackCron).trim();
    if (!cron.validate(expression)) {
      console.error(`[MAIL REPORT] Invalid ${envKey} cron expression; ${period} report schedule was not registered.`);
      return;
    }
    cron.schedule(expression, async () => {
      const requestId = randomUUID();
      logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Scheduled mail report started', resource: 'Mail report', result: 'Started', details: { period, schedule: expression } });
      try {
        await sendScheduledMailReport(period);
        logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Scheduled mail report completed', resource: 'Mail report', result: 'Success', details: { period } });
      } catch (error) {
        console.error(`[MAIL REPORT] ${period} report could not be sent:`, error.message);
        logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Scheduled mail report failed', resource: 'Mail report', result: 'Error', details: { period, error: String(error.message || error).slice(0, 500) } });
      }
    }, { scheduled: true, timezone: 'Asia/Kolkata' });
    console.log(`[MAIL REPORT] ${period} report scheduled with ${envKey} (${expression}, Asia/Kolkata).`);
  };
  scheduleMailReport('MAIL_REPORT_DAILY_CRON', '15 8 * * *', 'daily');
  scheduleMailReport('MAIL_REPORT_MONTHLY_CRON', '30 8 1 * *', 'monthly');
  scheduleMailReport('MAIL_REPORT_YEARLY_CRON', '0 9 1 1 *', 'yearly');
} else {
  console.log(String(process.env.MYSQL_EMAIL_ENABLED || '').trim().toLowerCase() === 'true'
    ? '[MAIL REPORT] Scheduled reports are paused because the MySQL report builder is not migrated yet.'
    : '[MAIL REPORT] Scheduled report emails are disabled or no recipient is configured.');
}

const PORT = process.env.PORT || 5000;
const httpServer = app.listen(PORT, () => {
  console.log(`🚀 IPCS Backend is running on http://localhost:${PORT}`);
  logPortalAuditEvent({ actorType: 'Bot', source: 'Automation', action: 'Portal backend started', resource: 'Portal backend', result: 'Success', details: { serviceRole: portalServiceRole, backendInstanceId, processId: process.pid, environment: process.env.NODE_ENV || 'development' } });
  if (runsBackgroundJobs) {
    startMysqlToSheetsBackup();
    startEmailWorker();
    // Avoid overnight catch-up on boot. Before the morning slot, wait until
    // 08:15 IST. After the slot, retry within five minutes instead of waiting
    // until the following day.
    const now = new Date();
    const indiaDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(now);
    const indiaTime = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now).map(part => [part.type, part.value]));
    const beforeCatchUpSlot = Number(indiaTime.hour) < 8 || (Number(indiaTime.hour) === 8 && Number(indiaTime.minute) < 15);
    const catchUpAt = beforeCatchUpSlot
      ? new Date(`${indiaDate}T08:15:00+05:30`)
      : new Date(now.getTime() + 5 * 60 * 1000);
    const catchUpDelayMs = catchUpAt.getTime() - now.getTime();
    console.log(`[RESUME DELIVERY] Startup catch-up scheduled for ${catchUpAt.toISOString()} (${beforeCatchUpSlot ? '08:15 Asia/Kolkata' : 'five minutes after startup'}).`);
    const startupCatchUpTimer = setTimeout(() => {
      const requestId = randomUUID();
      logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Resume delivery startup catch-up started', resource: 'Resume delivery', result: 'Started' });
      controllers.runDailyCron({ resumeOnly: true })
        .then(result => {
          console.log('[RESUME DELIVERY] Startup catch-up complete:', JSON.stringify(result?.resumes || {}));
          logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Resume delivery startup catch-up completed', resource: 'Resume delivery', result: 'Success', details: { completed: true } });
        })
        .catch(error => {
          console.error('[RESUME DELIVERY] Startup catch-up could not run:', error.message);
          logPortalAuditEvent({ requestId, actorType: 'Bot', source: 'Automation', action: 'Resume delivery startup catch-up failed', resource: 'Resume delivery', result: 'Error', details: { error: String(error.message || error).slice(0, 500) } });
          scheduleResumeDeliveryRetry(error.message || 'startup catch-up failed');
        });
    }, catchUpDelayMs);
    if (typeof startupCatchUpTimer.unref === 'function') startupCatchUpTimer.unref();
  }
});

let auditShutdownStarted = false;
const shutdownPortal = signal => {
  if (auditShutdownStarted) return;
  auditShutdownStarted = true;
  logPortalAuditEvent({ actorType: 'Bot', source: 'Automation', action: 'Portal backend shutting down', resource: 'Portal backend', result: 'Started', details: { signal } });
  const forceExit = setTimeout(() => {
    console.error('[PORTAL AUDIT] Shutdown timed out before the audit queue could be flushed.');
    process.exit(1);
  }, 10000);
  httpServer.close(async () => {
    const flushed = await flushPortalAuditEvents();
    clearTimeout(forceExit);
    if (!flushed) console.error('[PORTAL AUDIT] Some queued audit events could not be flushed before shutdown.');
    process.exit(flushed ? 0 : 1);
  });
};
process.on('SIGTERM', () => shutdownPortal('SIGTERM'));
process.on('SIGINT', () => shutdownPortal('SIGINT'));
