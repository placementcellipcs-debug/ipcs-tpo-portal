// Sheet-compatible access to the 99 imported MySQL tables.  This adapter
// intentionally does not create tables or helper/archive tables at runtime.
const mysqlPool = require('./mysqlPool');
const bcrypt = require('bcryptjs');

const quote = value => `\`${String(value).replace(/`/g, '``')}\``;
const normalizeTab = value => String(value || '').trim().replace(/^'+|'+$/g, '').replace(/''/g, "'").toLowerCase().replace(/[^a-z0-9]/g, '');
const columnIndex = label => String(label || 'A').toUpperCase().split('').reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;
const columnLabel = index => { let n = Number(index) + 1, out = ''; while (n > 0) { n--; out = String.fromCharCode(65 + n % 26) + out; n = Math.floor(n / 26); } return out; };
function parseRange(range) {
  const text = String(range || ''), bang = text.lastIndexOf('!');
  if (bang < 0) throw new Error(`Invalid MySQL worksheet range: ${text}`);
  const tabName = text.slice(0, bang).replace(/^'/, '').replace(/'$/, '').replace(/''/g, "'");
  const a1 = text.slice(bang + 1).replace(/\$/g, '').toUpperCase();
  const m = a1.match(/^([A-Z]*)(\d*)(?::([A-Z]*)(\d*))?$/);
  if (!m) throw new Error(`Unsupported MySQL worksheet range: ${text}`);
  return { tabName, startColumn: m[1] ? columnIndex(m[1]) : 0, startRow: Number(m[2] || 1), endColumn: m[3] ? columnIndex(m[3]) : (a1.includes(':') ? null : (m[1] ? columnIndex(m[1]) : null)), endRow: m[4] ? Number(m[4]) : (!a1.includes(':') && m[2] ? Number(m[2]) : null) };
}
const makeFields = (headers, cells) => Object.fromEntries(headers.map((header, i) => [header, cells[i] ?? '']));

const groupTabs = {
  students: ['Data','Student_Diary','Leave_Applications','College_Referrals'],
  placements: ['NewsLetter','Clients','Event','Drive_Registration','Opening_Applied','TPO_Log','TPO_Stats','Corporate Training Inquiries','Hiring Inquiries','Placed_Students','Placed_Students_Backup','Talentino_Online_Attendance'],
  learning: ['Courses','Study_Materials','Talentino_Schedule','Talentino_Attendance','Tech_Questions','Tech_Results','Aptitude_Questions','Aptitude_Results','Talentino_Questions','Talentino_Results','Training','Batches','Topics','Sessions','Attendance','Topic_Progress','Diary','Trainer_Remarks','Assignments','Assessments','Assessment_Results','Activities','Certificate_Requests','Certificates','Attendance_Corrections','Audit_Log','Talentino_Daily_Report_Log'],
  operations: ['Contact','User','Pass','Branches','Issues','Security_Logs','Auth_Sessions','Password_Reset_Tokens','Mail','EmailQueue','EmailQuotaUsage','Trainer/TL_Log','Mail_Usage_Dashboard','Mail_Usage_History','MailDeliveryAttempts','Placement_Audit_Log','TPO_Delete_Requests','Student_Edit_Requests','Referral_Mailing_Log'],
  gamepal: ['GamePal_Stats','GamePal_Logs','GamePal_Challenges','GamePal_Rooms','GamePal_Room_Members'],
  assets: ['Asset_Register_V3','Asset_Inventory_V3','Asset_Category_Master_V3','Asset_Subcategory_Master_V3','Asset_Type_Master_V3','Asset_Migration_Log','Asset_Approvals_V3','Asset_Notification_Log_V3','Asset_QR_Registry_V3','Asset_Activity_Log_V3','Asset_Assignments_V3','Asset_History_V3','Asset_Disposals_V3','Asset_Custom_Data_V3','Asset_Transfers_V3','Asset_Transfer_Items_V3','Asset_Maintenance_V3','Asset_Inventory_Transactions_V3','Asset_Vendors_V3','Asset_Documents_V3','Asset_Locations_V3','Asset_Audits_V3','Asset_Audit_Items_V3'],
  design: ['Design_Tasks','Design_Files','Design_Categories','Design_Social_Media','Design_Activity_Log','Design_Settings'],
};
const tabGroups = new Map(Object.entries(groupTabs).flatMap(([group,tabs]) => tabs.map(tab => [normalizeTab(tab),group])));
const groupFor = tab => tabGroups.get(normalizeTab(tab));
const dashboardRows = [4,12,29,32,35];
const dashboardNames = dashboardRows.map(row => `Mail_Usage_Dashboard_Row${row}`);
const referralHeaders = ['Period','Branch','Idempotency Key','Status','Registered Students','Referrals Listed','Recipient','Delivery Reference','Updated At','Error'];

// Table names and column headers change only when the imported archive schema
// changes. Avoid querying information_schema for every worksheet read: a page
// loading several APIs at once otherwise consumes most of the MySQL pool on
// metadata lookups before it can read any records.
const SCHEMA_CACHE_TTL_MS = 5 * 60 * 1000;
// The portal refreshes its worksheet-compatible cache every two minutes.
// Keep archive snapshots across refresh cycles to avoid a full-table query
// fan-out each time; writes invalidate the changed table immediately.
const RECORD_CACHE_TTL_MS = 150000;
// Keep worksheet-compatible reads from accumulating most of the small Render
// instance's heap. The main portal cache already retains its active rows, so
// this secondary cache only needs to help small repeated lookups.
const RECORD_CACHE_MAX_BYTES = 6 * 1024 * 1024;
const RECORD_CACHE_MAX_TABLE_BYTES = 2 * 1024 * 1024;
let tableCache = null;
let tableCacheLoadedAt = 0;
let tableCachePromise = null;
const columnCache = new Map();
const columnCachePromises = new Map();
const fullRecordsCache = new Map();
const fullRecordsPromises = new Map();
let fullRecordsCacheBytes = 0;
const fullRecordsVersions = new Map();

const recordsVersion = table => fullRecordsVersions.get(table) || 0;
function invalidateFullRecordsCache(tabName = '') {
  const key = normalizeTab(tabName);
  const tablesToInvalidate = key
    ? new Set([...fullRecordsCache.keys(), ...fullRecordsPromises.keys()].filter(table => normalizeTab(table) === key))
    : new Set([...fullRecordsCache.keys(), ...fullRecordsPromises.keys()]);
  tablesToInvalidate.forEach(table => {
    const cached = fullRecordsCache.get(table);
    if (cached) fullRecordsCacheBytes -= cached.bytes;
    fullRecordsCache.delete(table);
    fullRecordsPromises.delete(table);
    fullRecordsVersions.set(table, recordsVersion(table) + 1);
  });
  if (!key) {
    fullRecordsCache.clear();
    fullRecordsPromises.clear();
    fullRecordsCacheBytes = 0;
  }
}

function cloneRows(rows) { return rows.map(row => [...row]); }

function cacheFullRecords(table, headers, rows, version) {
  if (version !== recordsVersion(table) || rows.length > 25000) return;
  let bytes = 0;
  for (const row of rows) {
    for (const value of row) bytes += String(value ?? '').length * 2 + 8;
    if (bytes > RECORD_CACHE_MAX_TABLE_BYTES) return;
  }
  const old = fullRecordsCache.get(table);
  if (old) fullRecordsCacheBytes -= old.bytes;
  fullRecordsCache.delete(table);
  fullRecordsCache.set(table, { headers, rows, loadedAt: Date.now(), bytes });
  fullRecordsCacheBytes += bytes;
  while (fullRecordsCacheBytes > RECORD_CACHE_MAX_BYTES && fullRecordsCache.size) {
    const [oldestTable, oldest] = fullRecordsCache.entries().next().value;
    fullRecordsCache.delete(oldestTable);
    fullRecordsCacheBytes -= oldest.bytes;
  }
}

async function tables() {
  if (tableCache && Date.now() - tableCacheLoadedAt < SCHEMA_CACHE_TTL_MS) return tableCache;
  if (tableCachePromise) return tableCachePromise;
  tableCachePromise = (async () => {
    const [[db]] = await mysqlPool.query('SELECT DATABASE() AS name');
    const [rows] = await mysqlPool.query('SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = \'BASE TABLE\' ORDER BY TABLE_NAME', [db.name]);
    tableCache = rows.map(row => row.TABLE_NAME);
    tableCacheLoadedAt = Date.now();
    return tableCache;
  })();
  try { return await tableCachePromise; }
  catch (error) { tableCache = null; throw error; }
  finally { tableCachePromise = null; }
}
async function tableFor(tabName) {
  const requested = normalizeTab(tabName) === normalizeTab('College_Referrals') ? 'college_referral_register' : tabName;
  const found = (await tables()).find(name => normalizeTab(name) === normalizeTab(requested));
  if (!found) throw new Error(`MySQL sheet table “${tabName}” is missing. The adapter will not fall back to Google Sheets.`);
  return found;
}
async function columnsFor(table) {
  const cached = columnCache.get(table);
  if (cached && Date.now() - cached.loadedAt < SCHEMA_CACHE_TTL_MS) return cached.columns;
  if (columnCachePromises.has(table)) return columnCachePromises.get(table);
  const pending = (async () => {
    const [[db]] = await mysqlPool.query('SELECT DATABASE() AS name');
    const [rows] = await mysqlPool.query('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION', [db.name, table]);
    const columns = rows.map(row => row.COLUMN_NAME);
    columnCache.set(table, { columns, loadedAt: Date.now() });
    return columns;
  })();
  columnCachePromises.set(table, pending);
  try { return await pending; }
  catch (error) { columnCache.delete(table); throw error; }
  finally { columnCachePromises.delete(table); }
}
async function warmColumnCache(tableNames) {
  const names = [...new Set((tableNames || []).filter(Boolean))];
  const missing = names.filter(table => {
    const cached = columnCache.get(table);
    return !cached || Date.now() - cached.loadedAt >= SCHEMA_CACHE_TTL_MS;
  });
  if (!missing.length) return;
  const [[db]] = await mysqlPool.query('SELECT DATABASE() AS name');
  const placeholders = missing.map(() => '?').join(',');
  const [rows] = await mysqlPool.query(
    `SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME IN (${placeholders})
     ORDER BY TABLE_NAME, ORDINAL_POSITION`,
    [db.name, ...missing],
  );
  const found = new Map(missing.map(table => [table, []]));
  rows.forEach(row => found.get(row.TABLE_NAME)?.push(row.COLUMN_NAME));
  const loadedAt = Date.now();
  found.forEach((columns, table) => columnCache.set(table, { columns, loadedAt }));
}
const isHeaderless = cols => cols.length === 1 && cols[0] === '__headers_later__';
async function records(tabName, offset = 0, limit = 1000000, { clone = true } = {}) {
  if (normalizeTab(tabName) === normalizeTab('Referral_Mailing_Log')) {
    const queue = await records('EmailQueue');
    const ledger = [];
    for (let i=0;i<queue.rows.length;i++) {
      const cells=queue.rows[i], contextRaw=cells[4]; let context={};
      try { context=typeof contextRaw==='string'?JSON.parse(contextRaw||'{}'):(contextRaw||{}); } catch {}
      if (String(cells[1]||'')!=='ReferralLedger' || !context.referralMailLedger) continue;
      ledger.push({ id:String(cells[0]||''), cells:referralHeaders.map(h=>context.referralMailLedger[h]??'') });
    }
    return {table:'Referral_Mailing_Log',headers:referralHeaders,rows:ledger.slice(offset,offset+limit).map(x=>x.cells),ledgerRecords:ledger};
  }
  if (normalizeTab(tabName) === normalizeTab('EmailQuotaUsage')) {
    const left = await records('EmailQuotaUsage_A_I', offset, limit), right = await records('EmailQuotaUsage_J_R', offset, limit);
    return { table: tabName, headers: [...left.headers, ...right.headers], rows: Array.from({length:Math.max(left.rows.length,right.rows.length)},(_,i)=>[...(left.rows[i]||Array(left.headers.length).fill('')),...(right.rows[i]||Array(right.headers.length).fill(''))]) };
  }
  if (normalizeTab(tabName) === normalizeTab('Mail_Usage_Dashboard')) return { table: tabName, headers: [], rows: [] };
  const table = await tableFor(tabName), headers = await columnsFor(table);
  if (isHeaderless(headers)) return { table, headers: [], rows: [] };
  const fullRead = Number(offset) === 0 && Number(limit) >= 1000000;
  const cached = fullRead ? fullRecordsCache.get(table) : null;
  if (cached && Date.now() - cached.loadedAt < RECORD_CACHE_TTL_MS) {
    fullRecordsCache.delete(table);
    fullRecordsCache.set(table, cached);
    return { table, headers: [...cached.headers], rows: clone ? cloneRows(cached.rows) : cached.rows };
  }
  if (cached) {
    fullRecordsCache.delete(table);
    fullRecordsCacheBytes -= cached.bytes;
  }
  if (fullRead && fullRecordsPromises.has(table)) {
    const rows = await fullRecordsPromises.get(table);
    return { table, headers: [...headers], rows: clone ? cloneRows(rows) : rows };
  }
  const version = recordsVersion(table);
  const readPromise = (async () => {
    const [result] = await mysqlPool.query(`SELECT * FROM ${quote(table)} LIMIT ? OFFSET ?`, [Math.max(0, Math.min(Number(limit) || 0, 1000000)), Math.max(0, Number(offset) || 0)]);
    const values = result.map(row => headers.map(h => row[h] ?? ''));
    if (fullRead) cacheFullRecords(table, headers, values, version);
    return values;
  })();
  if (fullRead) fullRecordsPromises.set(table, readPromise);
  try {
    const rows = await readPromise;
    return { table, headers, rows: clone ? cloneRows(rows) : rows };
  } finally {
    if (fullRecordsPromises.get(table) === readPromise) fullRecordsPromises.delete(table);
  }
}
async function values(range) {
  const p = parseRange(range);
  if (normalizeTab(p.tabName) === normalizeTab('EmailQuotaUsage')) {
    const left = await records('EmailQuotaUsage_A_I'), right = await records('EmailQuotaUsage_J_R');
    const headers = [...left.headers, ...right.headers];
    const dataRows = Math.max(left.rows.length, right.rows.length);
    const all = [headers, ...Array.from({length:dataRows},(_,i)=>[...(left.rows[i]||Array(left.headers.length).fill('')),...(right.rows[i]||Array(right.headers.length).fill(''))])];
    return all.slice(p.startRow-1,p.endRow||undefined).map(row=>row.slice(p.startColumn,p.endColumn==null?undefined:p.endColumn+1));
  }
  if (normalizeTab(p.tabName) === normalizeTab('Mail_Usage_Dashboard')) {
    const out = [];
    for (let r = p.startRow; r <= (p.endRow || 40); r++) {
      const section = dashboardRows.reduce((found, headerRow, index) => r >= headerRow ? index : found, -1);
      if (section < 0) { out.push([]); continue; }
      const data = await records(dashboardNames[section]);
      const relative = r - dashboardRows[section];
      const cells = relative === 0 ? data.headers : (data.rows[relative - 1] || []);
      out.push(cells.slice(p.startColumn, p.endColumn == null ? undefined : p.endColumn + 1));
    }
    return out;
  }
  // Cache refreshes consume large archive tables in read-only mode. Reuse the
  // row arrays instead of cloning the full table before constructing the
  // worksheet-compatible result; this keeps Render's low-memory worker from
  // holding two complete copies of every table during a refresh.
  const data = await records(p.tabName, Math.max(0, p.startRow - 2), p.endRow ? Math.max(0, p.endRow - p.startRow + 1) : 1000000, { clone: false });
  if (!data.headers.length) return [];
  const output = [];
  const lastRow = p.startRow === 1 ? data.rows.length + 1 : p.startRow + data.rows.length - 1;
  for (let rowNum = p.startRow; rowNum <= (p.endRow || lastRow); rowNum++) {
    const cells = rowNum === 1 ? data.headers : (data.rows[rowNum - 2 - Math.max(0,p.startRow - 2)] || []);
    const requestsWholeRow = p.startColumn === 0 && (p.endColumn == null || p.endColumn >= data.headers.length);
    output.push(requestsWholeRow ? cells : cells.slice(p.startColumn, p.endColumn == null ? undefined : p.endColumn + 1));
  }
  return output;
}
async function replaceDashboardSections(matrix) {
  const normalized = value => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const rows = Array.isArray(matrix?.[0]) ? matrix : [matrix || []];
  const headers = [
    { table: dashboardNames[0], matches: row => normalized(row?.[0]) === 'senderemail' && normalized(row?.[1]) === 'senderkeys' },
    { table: dashboardNames[1], matches: row => normalized(row?.[0]) === 'metric' },
    { table: dashboardNames[2], matches: row => normalized(row?.[0]) === 'senderemail' && normalized(row?.[1]) === 'provider' },
    { table: dashboardNames[3], matches: row => normalized(row?.[0]) === 'emailcategory' },
    { table: dashboardNames[4], matches: row => normalized(row?.[0]) === 'mailtype' },
  ];
  const nonDataRows = new Set(['maileventsanddeliverycounts','providerandsenderdeliverybreakdown','emailcategorydeliverycounts','maillogcountsbymailtype','deliveryfailoverorder','quotanotes','reportcounts']);
  const locations = headers.map((section, index) => ({ ...section, index: rows.findIndex(section.matches) }));
  if (locations.some(section => section.index < 0)) throw new Error('Mail dashboard update is missing one of its five imported table headers.');
  if (locations.some((section, index) => index > 0 && section.index <= locations[index - 1].index)) throw new Error('Mail dashboard sections are out of order.');
  const sections = locations.map((section, index) => {
    const nextIndex = locations[index + 1]?.index ?? rows.length;
    const body = rows.slice(section.index + 1, nextIndex).filter(row => row.some(value => String(value ?? '').trim() !== '')
      && !nonDataRows.has(normalized(row[0])));
    return { table: section.table, body };
  });
  const connection = await mysqlPool.getPool().getConnection();
  let totalRows = 0;
  try {
    await connection.beginTransaction();
    for (const section of sections) {
      const table = await tableFor(section.table), columns = await columnsFor(table);
      if (!columns.length || isHeaderless(columns)) throw new Error(`Mail dashboard table ${table} has no usable columns.`);
      await connection.execute(`DELETE FROM ${quote(table)}`);
      const data = section.body.map(row => columns.map((_column, i) => String(row?.[i] ?? '')));
      if (data.length) {
        const rowSql = `(${columns.map(() => '?').join(',')})`;
        await connection.execute(`INSERT INTO ${quote(table)} (${columns.map(quote).join(',')}) VALUES ${data.map(() => rowSql).join(',')}`, data.flat());
      }
      totalRows += data.length;
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally { connection.release(); }
  return { updatedRows: totalRows, updatedCells: totalRows, updatedRange: 'Mail_Usage_Dashboard!A1:ZZ100', operation: 'refresh' };
}
async function resetStudentPassword(email, password) {
  const normalizedEmail = String(email || '').normalize('NFKC').trim().toLocaleLowerCase('en-US');
  const clearPassword = String(password || '');
  if (!normalizedEmail || !clearPassword || Buffer.byteLength(clearPassword, 'utf8') > 72) {
    throw Object.assign(new Error('A valid student email and temporary password are required.'), { status: 400 });
  }
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [students] = await connection.execute(
      'SELECT `Mail ID` FROM `Data` WHERE LOWER(TRIM(`Mail ID`)) = ? LIMIT 2 FOR UPDATE',
      [normalizedEmail],
    );
    if (!students.length) throw Object.assign(new Error('Student register row was not found for this email.'), { status: 404 });
    if (students.length > 1) throw Object.assign(new Error('More than one student register row uses this email. Correct the duplicate before resetting.'), { status: 409 });

    const passwordHash = await bcrypt.hash(clearPassword, 10);
    const [updated] = await connection.execute(
      'UPDATE `Data` SET `Password` = ? WHERE LOWER(TRIM(`Mail ID`)) = ? LIMIT 2',
      [passwordHash, normalizedEmail],
    );
    if (updated.affectedRows !== 1) throw Object.assign(new Error('MySQL did not update the student password.'), { status: 503 });

    const [sessions] = await connection.execute(
      'SELECT `Email`, `Session Version` FROM `Auth_Sessions` WHERE LOWER(TRIM(`Email`)) = ? LIMIT 2 FOR UPDATE',
      [normalizedEmail],
    );
    if (sessions.length > 1) throw Object.assign(new Error('More than one student session record uses this email. Correct the duplicate before resetting.'), { status: 409 });
    const nextVersion = String((Number(sessions[0]?.['Session Version']) || 0) + 1);
    const updatedAt = new Date().toISOString();
    if (sessions.length) {
      await connection.execute(
        'UPDATE `Auth_Sessions` SET `Session Version` = ?, `Updated At` = ? WHERE LOWER(TRIM(`Email`)) = ? LIMIT 2',
        [nextVersion, updatedAt, normalizedEmail],
      );
    } else {
      await connection.execute(
        'INSERT INTO `Auth_Sessions` (`Email`, `Session Version`, `Updated At`) VALUES (?, ?, ?)',
        [normalizedEmail, nextVersion, updatedAt],
      );
    }
    await connection.commit();
    invalidateFullRecordsCache('Data');
    invalidateFullRecordsCache('Auth_Sessions');
    return { updated: true };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally { connection.release(); }
}

async function write(range, matrix, operation = 'update') {
  const result = await writeRaw(range, matrix, operation);
  const tabName = parseRange(range).tabName;
  const virtual = ['EmailQuotaUsage', 'Mail_Usage_Dashboard'].includes(normalizeTab(tabName));
  invalidateFullRecordsCache(virtual ? '' : tabName);
  return result;
}
async function writeRaw(range, matrix, operation = 'update') {
  const p = parseRange(range), rows = Array.isArray(matrix?.[0]) ? matrix : [matrix || []];
  if (normalizeTab(p.tabName) === normalizeTab('Mail_Usage_Dashboard')) {
    if (p.startRow !== 1 || p.startColumn !== 0) throw new Error('Mail dashboard refreshes must start at A1 so all five imported sections can be replaced together.');
    return replaceDashboardSections(rows);
  }
  if (normalizeTab(p.tabName) === normalizeTab('Mail_Usage_History') && p.startRow === 1 && p.startColumn === 0) {
    const table = await tableFor(p.tabName), columns = await columnsFor(table);
    if (normalizeTab(rows[0]?.[0]) !== normalizeTab(columns[0])) throw new Error('Mail history refresh does not match the imported table header.');
    const data = rows.slice(1).map(row => columns.map((_column, index) => String(row?.[index] ?? '')));
    const connection = await mysqlPool.getPool().getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(`DELETE FROM ${quote(table)}`);
      if (data.length) {
        const rowSql = `(${columns.map(() => '?').join(',')})`;
        await connection.execute(`INSERT INTO ${quote(table)} (${columns.map(quote).join(',')}) VALUES ${data.map(() => rowSql).join(',')}`, data.flat());
      }
      await connection.commit();
    } catch (error) { await connection.rollback().catch(() => {}); throw error; }
    finally { connection.release(); }
    return { updatedRows: data.length, updatedCells: data.length * columns.length, updatedRange: range, operation };
  }
  if (normalizeTab(p.tabName) === normalizeTab('Referral_Mailing_Log')) {
    const data=await records(p.tabName), sheetRow=p.startRow, target=data.ledgerRecords?.[sheetRow-2];
    if (!target) throw new Error('Referral mailing ledger row was not found in EmailQueue.');
    const next=[...target.cells];for(const [i,v] of (rows[0]||[]).entries()) if(p.startColumn+i<next.length)next[p.startColumn+i]=v??'';
    const context={referralMailLedger:makeFields(referralHeaders,next)};
    const [result]=await mysqlPool.query('UPDATE EmailQueue SET Context=?, Status=?, UpdatedAt=?, LastError=? WHERE ID=? AND Category=\'ReferralLedger\' LIMIT 1',[JSON.stringify(context),String(next[3]||''),String(next[8]||''),String(next[9]||''),target.id]);
    return {updatedCells:(rows[0]||[]).length,updatedRows:Number(result.affectedRows||0),updatedRange:range,operation};
  }
  if (normalizeTab(p.tabName) === normalizeTab('EmailQuotaUsage')) {
    const start = p.startColumn < 9 ? 0 : 9;
    const table = await tableFor(start === 0 ? 'EmailQuotaUsage_A_I' : 'EmailQuotaUsage_J_R');
    const localStart = Math.max(0, p.startColumn - start);
    return write(`${table}!${columnLabel(localStart)}${p.startRow}${p.endRow?`:${columnLabel(p.endColumn??localStart)}${p.endRow}`:''}`, rows, operation);
  }
  const table = await tableFor(p.tabName), headers = await columnsFor(table);
  if (isHeaderless(headers)) throw new Error(`The MySQL table for ${p.tabName} has no headers yet; add its headers before writing.`);
  if (p.startRow === 1) throw new Error('Sheet-table column headers are fixed to the imported MySQL column names.');
  let changed = 0;
  for (let i = 0; i < rows.length; i++) {
    const sheetRow = p.startRow + i, dataOffset = sheetRow - 2;
    if (dataOffset < 0) continue;
    const [found] = await mysqlPool.query(`SELECT * FROM ${quote(table)} LIMIT 1 OFFSET ?`, [dataOffset]);
    const old = found[0];
    if (!old) {
      const cells = Array(headers.length).fill('');
      rows[i].forEach((v, j) => { if (p.startColumn + j < cells.length) cells[p.startColumn+j] = v ?? ''; });
      await mysqlPool.query(`INSERT INTO ${quote(table)} (${headers.map(quote).join(',')}) VALUES (${headers.map(()=>'?').join(',')})`, cells.map(v => String(v ?? '')));
      changed++; continue;
    }
    const next = headers.map((h,j) => j >= p.startColumn && j < p.startColumn + rows[i].length ? String(rows[i][j-p.startColumn] ?? '') : String(old[h] ?? ''));
    const predicates = headers.map(h => `${quote(h)} <=> ?`).join(' AND ');
    const updateSql = `UPDATE ${quote(table)} SET ${headers.map(h=>`${quote(h)} = ?`).join(',')} WHERE ${predicates} LIMIT 1`;
    const updateValues = [...next, ...headers.map(h=>old[h])];
    const matches = (record, expected) => Boolean(record) && headers.every((header, index) => String(record[header] ?? '') === String(expected[index] ?? ''));
    const readCurrent = async () => {
      const [currentRows] = await mysqlPool.query(`SELECT * FROM ${quote(table)} LIMIT 1 OFFSET ?`, [dataOffset]);
      return currentRows[0] || null;
    };
    try {
      const [result] = await mysqlPool.query(updateSql, updateValues);
      changed += Number(result.affectedRows || 0);
    } catch (error) {
      // A reset can happen after MySQL committed the UPDATE but before the
      // client received its acknowledgement. Confirm the row state before
      // retrying so a successful write is never applied blindly.
      const retryable = new Set(['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR']);
      if (!retryable.has(error?.code)) throw error;
      let current = await readCurrent();
      if (matches(current, next)) {
        changed += 1;
        continue;
      }
      if (!matches(current, headers.map(header => String(old[header] ?? '')))) throw error;
      try {
        const [result] = await mysqlPool.query(updateSql, updateValues);
        changed += Number(result.affectedRows || 0);
      } catch (retryError) {
        if (!retryable.has(retryError?.code)) throw retryError;
        current = await readCurrent();
        if (!matches(current, next)) throw retryError;
        changed += 1;
      }
    }
  }
  return { updatedCells: rows.reduce((n,row)=>n+row.length,0), updatedRows: changed, updatedRange: range, operation };
}
async function appendRows(tabName, inputRows) {
  if (normalizeTab(tabName) === normalizeTab('Referral_Mailing_Log')) {
    const queueHeaders=await columnsFor('EmailQueue'), index=new Map(queueHeaders.map((h,i)=>[h,i]));
    for(const row of inputRows||[]){const record=makeFields(referralHeaders,row);const key=String(record['Idempotency Key']||`referral:${Date.now()}:${Math.random()}`);const queueRow=Array(queueHeaders.length).fill('');const set=(h,v)=>{const i=index.get(h);if(i!==undefined)queueRow[i]=String(v??'');};
      set('ID',key);set('Category','ReferralLedger');set('EmailCategory','referral-monthly');set('Payload','');set('Context',JSON.stringify({referralMailLedger:record}));set('Status',record.Status||'SENDING');set('Attempts','0');set('NextAttemptAt','');set('CreatedAt',record['Updated At']||new Date().toISOString());set('UpdatedAt',record['Updated At']||new Date().toISOString());set('LastError',record.Error||'');set('Provider','internal');set('LogName',record.Branch||'');set('LogEmail',record.Recipient||'');set('MailType','Monthly student referral report');
      await mysqlPool.query(`INSERT INTO EmailQueue (${queueHeaders.map(quote).join(',')}) VALUES (${queueHeaders.map(()=>'?').join(',')})`,queueRow);
    }
    const [[count]]=await mysqlPool.query("SELECT COUNT(*) AS n FROM EmailQueue WHERE Category='ReferralLedger'");invalidateFullRecordsCache('EmailQueue');return{firstRow:Number(count.n)+1,count:(inputRows||[]).length};
  }
  const quotaVirtual = normalizeTab(tabName) === normalizeTab('EmailQuotaUsage');
  const quotaRightHasValues = row => (row || []).slice(9).some(value => String(value ?? '') !== '');
  const quotaSide = quotaVirtual && (inputRows || []).some(quotaRightHasValues) ? 'EmailQuotaUsage_J_R' : 'EmailQuotaUsage_A_I';
  const table = await tableFor(quotaVirtual ? quotaSide : tabName), headers = await columnsFor(table);
  if (isHeaderless(headers)) throw new Error(`The MySQL table for ${tabName} has no headers yet; add its headers before writing.`);
  const rows = inputRows || [];
  if (!rows.length) return { firstRow: 2, count: 0 };
  // Placement audit rows are append-only and their callers do not need a
  // sheet row index. Skip the serialized count/GET_LOCK path so audit traffic
  // cannot occupy most of the shared connection pool while operational tabs
  // are loading.
  if (normalizeTab(table) === normalizeTab('Placement_Audit_Log')) {
    const values = rows.map(row => headers.map((_, index) => String(row?.[index] ?? '')));
    const sql = `INSERT INTO ${quote(table)} (${headers.map(quote).join(',')}) VALUES ${values.map(() => `(${headers.map(() => '?').join(',')})`).join(',')}`;
    const idColumn = headers[0];
    const eventIds = [...new Set(values.map(row => row[0]).filter(Boolean))];
    const allEventsPersisted = async () => {
      if (!idColumn || eventIds.length !== values.length) return false;
      const placeholders = eventIds.map(() => '?').join(',');
      const [saved] = await mysqlPool.query(`SELECT ${quote(idColumn)} FROM ${quote(table)} WHERE ${quote(idColumn)} IN (${placeholders})`, eventIds);
      return new Set(saved.map(row => String(row[idColumn] ?? ''))).size === eventIds.length;
    };
    const retryable = error => new Set(['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'PROTOCOL_CONNECTION_LOST', 'PROTOCOL_ENQUEUE_AFTER_FATAL_ERROR']).has(error?.code);
    try {
      await mysqlPool.query(sql, values.flat());
    } catch (error) {
      if (!retryable(error)) throw error;
      if (await allEventsPersisted()) {
        invalidateFullRecordsCache('Placement_Audit_Log');
        return { firstRow: 0, count: values.length };
      }
      try {
        await mysqlPool.query(sql, values.flat());
      } catch (retryError) {
        if (!retryable(retryError) || !await allEventsPersisted()) throw retryError;
      }
    }
    invalidateFullRecordsCache('Placement_Audit_Log');
    return { firstRow: 0, count: values.length };
  }
  const lock = `portal-sheet-${normalizeTab(table)}`.slice(0,64), pool = mysqlPool.getPool(), conn = await pool.getConnection();
  try {
    const [[got]] = await conn.execute('SELECT GET_LOCK(?, 10) AS acquired',[lock]);
    if (Number(got.acquired)!==1) throw new Error(`Could not obtain a MySQL write lock for ${tabName}.`);
    const [[count]] = await conn.query(`SELECT COUNT(*) AS n FROM ${quote(table)}`);
    const sourceOffset = quotaVirtual && quotaSide === 'EmailQuotaUsage_J_R' ? 9 : 0;
    const values = rows.map(row => headers.map((_,i)=>String(row?.[i + sourceOffset] ?? '')));
    const sql = `INSERT INTO ${quote(table)} (${headers.map(quote).join(',')}) VALUES ${values.map(()=>`(${headers.map(()=>'?').join(',')})`).join(',')}`;
    await conn.execute(sql, values.flat());
    invalidateFullRecordsCache(table);
    return { firstRow: Number(count.n)+2, count: values.length };
  } finally { await conn.execute('SELECT RELEASE_LOCK(?)',[lock]).catch(()=>{}); conn.release(); }
}
async function append(range, input) { const p=parseRange(range), rows=Array.isArray(input?.[0])?input:[input||[]]; if(normalizeTab(p.tabName)===normalizeTab('EmailQuotaUsage')){const physical=p.startColumn<9?'EmailQuotaUsage_A_I':'EmailQuotaUsage_J_R';const local=p.startColumn<9?0:9;const inserted=await appendRows(physical,rows);return{updates:{updatedRows:inserted.count,updatedRange:`${physical}!${columnLabel(local)}${inserted.firstRow}`}};}const inserted=await appendRows(p.tabName, rows.map(row=>[...Array(p.startColumn).fill(''),...row])); return {updates:{updatedRows:inserted.count,updatedRange:`${p.tabName}!A${inserted.firstRow}`}}; }
async function clear(range) { const p=parseRange(range), data=await records(p.tabName,Math.max(0,p.startRow-2),p.endRow?Math.max(0,p.endRow-p.startRow+1):1000000); const width=Math.max(1,(p.endColumn??data.headers.length-1)-p.startColumn+1); for(let i=0;i<data.rows.length;i++){const rowNum=p.startRow+i;if(rowNum===1)continue;const blanks=Array(width).fill('');await write(`${p.tabName}!${columnLabel(p.startColumn)}${rowNum}`,blanks,'clear');} return true; }
async function deleteRow(tabName, rowNumber) { const data=await records(tabName,Number(rowNumber)-2,1); if (!data.rows.length) return false; const old=data.rows[0], pred=data.headers.map(h=>`${quote(h)} <=> ?`).join(' AND '); await mysqlPool.query(`DELETE FROM ${quote(data.table)} WHERE ${pred} LIMIT 1`,old); invalidateFullRecordsCache(data.table); return true; }
async function manifests() {
  const names=await tables();
  const hidden = new Set(['EmailQuotaUsage_A_I','EmailQuotaUsage_J_R','college_referral_register','college_referrals',...dashboardNames]);
  const result=names.filter(n=>!hidden.has(n)).map(tab_name=>({tab_name,headers:[],headers_json:'[]',header_row_number:1,imported_record_count:0,source_key:groupFor(tab_name)||'operations'}));
  result.push({tab_name:'EmailQuotaUsage',headers:[],headers_json:'[]',header_row_number:1,imported_record_count:0,source_key:'operations'});
  result.push({tab_name:'Mail_Usage_Dashboard',headers:[],headers_json:'[]',header_row_number:1,imported_record_count:0,source_key:'operations'});
  result.push({tab_name:'Referral_Mailing_Log',headers:referralHeaders,headers_json:JSON.stringify(referralHeaders),header_row_number:1,imported_record_count:0,source_key:'operations'});
  if (names.some(name => normalizeTab(name) === normalizeTab('college_referral_register'))) result.push(await manifest('College_Referrals'));
  return result;
}
async function manifest(tabName) { if(normalizeTab(tabName)===normalizeTab('Referral_Mailing_Log')){const data=await records(tabName);return{tab_name:'Referral_Mailing_Log',headers:referralHeaders,headers_json:JSON.stringify(referralHeaders),header_row_number:1,imported_record_count:data.ledgerRecords.length,source_key:'operations'};} if([normalizeTab('EmailQuotaUsage'),normalizeTab('Mail_Usage_Dashboard')].includes(normalizeTab(tabName))){const results=await Promise.all((normalizeTab(tabName)===normalizeTab('EmailQuotaUsage')?['EmailQuotaUsage_A_I','EmailQuotaUsage_J_R']:dashboardNames).map(x=>manifest(x)));const isQuota=normalizeTab(tabName)===normalizeTab('EmailQuotaUsage');return{tab_name:tabName,headers:isQuota?results.flatMap(x=>x.headers):[],headers_json:JSON.stringify(isQuota?results.flatMap(x=>x.headers):[]),header_row_number:1,imported_record_count:isQuota?Math.max(...results.map(x=>x.imported_record_count)):results.reduce((n,x)=>n+x.imported_record_count,0),source_key:'operations'};}const table=await tableFor(tabName), headers=await columnsFor(table); const [[count]]=await mysqlPool.query(`SELECT COUNT(*) AS n FROM ${quote(table)}`); return {tab_name:normalizeTab(tabName)===normalizeTab('College_Referrals')?'College_Referrals':table,headers:isHeaderless(headers)?[]:headers,headers_json:JSON.stringify(headers),header_row_number:1,imported_record_count:Number(count.n),source_key:groupFor(tabName)||'students'}; }
async function ensureTab(title) { return manifest(title); }
function getSourceKeyForRange(value) { const name=String(value||'').includes('!')?parseRange(value).tabName:value; const key=groupFor(name); if (!key) throw new Error(`No MySQL sheet table mapping exists for ${name}.`); return `mysql:${key}`; }
async function updateRanges(updates) { let updatedRows=0, updatedCells=0; for (const item of updates||[]) { const result=await write(item.range,item.values||[]); updatedRows+=result.updatedRows; updatedCells+=result.updatedCells; } return {totalUpdatedRows:updatedRows,totalUpdatedCells:updatedCells}; }

class MysqlSheetArchiveService {
  static getSourceKeyForRange(v){return getSourceKeyForRange(v)} static manifests(){return manifests()} static manifest(n){return manifest(n)} static records(n,o,l){return records(n,o,l)} static ensureTab(n,h){return ensureTab(n,h)} static updateHeaders(){throw new Error('MySQL table headers are the imported sheet headers and cannot be renamed at runtime.')} static getValues(r){return values(r)} static values(r){return values(r)} static appendRow(r,row){return append(r,row)} static appendRows(t,rows){return appendRows(t,rows)} static updateRange(r,row){return write(r,row)} static updateRanges(u){return updateRanges(u)} static write(r,v,op){return write(r,v,op)} static writeMatrix(r,v,op){return write(r,v,op)} static deleteRow(t,r){return deleteRow(t,r)} static clear(r){return clear(r)} static append(r,v){return append(r,v)} static resetStudentPassword(email,password){return resetStudentPassword(email,password)}
}
function makeSheet(info) { const sheet={ title:info.tab_name, sheetId:Math.abs([...info.tab_name].reduce((s,c)=>((s*31)+c.charCodeAt(0))|0,7)), headerValues:info.headers||[], _headerValues:info.headers||[], rowCount:info.imported_record_count+10, columnCount:(info.headers||[]).length, async loadHeaderRow(){const m=await manifest(this.title);this.headerValues=m.headers;this._headerValues=m.headers;return this.headerValues;}, async setHeaderRow(){throw new Error('MySQL table headers are fixed to source sheet headers.');}, async resize(){return this;}, async getRows(opts={}){const {headers,rows}=await records(this.title,Number(opts.offset)||0,opts.limit?Number(opts.limit):1000000);return rows.map((cells,i)=>makeRow(this,Number(opts.offset||0)+i+2,headers,cells));}, async addRow(v){return (await this.addRows([v]))[0];}, async addRows(vals){const data=(vals||[]).map(v=>Array.isArray(v)?v:this.headerValues.map(h=>v?.[h]??''));const x=await appendRows(this.title,data);return data.map((cells,i)=>makeRow(this,x.firstRow+i,this.headerValues,cells));}}; return sheet; }
function makeRow(sheet,rowNumber,headers,cells){const row={_worksheet:sheet,_rawData:cells,rowNumber,get(k){return cells[headers.indexOf(k)]},set(k,v){const i=headers.indexOf(k);if(i<0)throw new Error(`MySQL worksheet ${sheet.title} has no column named ${k}.`);cells[i]=v??'';return this;},assign(o){for(const[k,v]of Object.entries(o||{})){const i=headers.indexOf(k);if(i>=0)cells[i]=v??'';}return this;},toObject(){return makeFields(headers,cells)},async save(){await write(`${sheet.title}!A${rowNumber}`,cells);return this;},async delete(){return deleteRow(sheet.title,rowNumber);}};headers.forEach((h,i)=>{if(!h)return;Object.defineProperty(row,h,{enumerable:true,configurable:true,get(){return cells[i]??''},set(v){cells[i]=v??''}})});return row;}
function createArchiveWorksheet(info){return makeSheet(info);}
function createArchiveSpreadsheet(id='mysql:all') { const s={spreadsheetId:id,_rawProperties:null,_sheets:{},get sheetsByTitle(){return this._sheets},get sheetsByIndex(){return Object.values(this._sheets)},async loadInfo(){
  // Loading worksheet metadata must not COUNT(*) every imported table. The
  // portal reads the rows separately when it builds its cache, so those counts
  // duplicated a full set of database round trips on every cold start.
  const names = await tables();
  const hidden = new Set(['EmailQuotaUsage_A_I','EmailQuotaUsage_J_R',...dashboardNames]);
  let visibleNames = names.filter(name => !hidden.has(name));
  if (id === 'mysql:assets' || id === 'mysql:legacy-assets') visibleNames = visibleNames.filter(name => groupFor(name) === 'assets');
  if (id === 'mysql:design') visibleNames = visibleNames.filter(name => groupFor(name) === 'design');
  const virtualNames = ['EmailQuotaUsage','Mail_Usage_Dashboard','Referral_Mailing_Log'];
  if (id === 'mysql:all' && names.some(name => normalizeTab(name) === normalizeTab('college_referral_register'))) virtualNames.push('College_Referrals');
  if (id === 'mysql:all') visibleNames = [...visibleNames, ...virtualNames];
  await warmColumnCache(names);
  const byNormalizedName = new Map(names.map(name => [normalizeTab(name), name]));
  const items = await Promise.all(visibleNames.map(async tab_name => {
    if (normalizeTab(tab_name) === normalizeTab('College_Referrals')) return manifest('College_Referrals');
    if (normalizeTab(tab_name) === normalizeTab('Referral_Mailing_Log')) return { tab_name, headers: referralHeaders, imported_record_count: 0 };
    if (normalizeTab(tab_name) === normalizeTab('Mail_Usage_Dashboard')) return { tab_name, headers: [], imported_record_count: 0 };
    if (normalizeTab(tab_name) === normalizeTab('EmailQuotaUsage')) {
      const left = columnCache.get(byNormalizedName.get(normalizeTab('EmailQuotaUsage_A_I')))?.columns || [];
      const right = columnCache.get(byNormalizedName.get(normalizeTab('EmailQuotaUsage_J_R')))?.columns || [];
      return { tab_name, headers: [...left, ...right], imported_record_count: 0 };
    }
    const actual = byNormalizedName.get(normalizeTab(tab_name)) || tab_name;
    return { tab_name: actual, headers: columnCache.get(actual)?.columns || [], imported_record_count: 0 };
  }));
  this._sheets = Object.fromEntries(items.map(info => [info.tab_name, createArchiveWorksheet(info)]));
  this._rawProperties={title:'IPCS Portal MySQL Tables'};return this;
},async addSheet(o={}){return createArchiveWorksheet(await ensureTab(o.title));}};return s;}
const archiveReadConcurrency = () => Math.max(1, Math.min(4, Number(process.env.MYSQL_ARCHIVE_READ_CONCURRENCY) || 2));
const mapWithConcurrency = async (items, limit, callback) => {
  const output = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(items.length, limit) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      output[index] = await callback(items[index], index);
    }
  });
  await Promise.all(workers);
  return output;
};
function createArchiveSheetsApi(){const valuesApi={async get(p={}){return{data:{range:p.range,majorDimension:'ROWS',values:await values(p.range)}}},async batchGet(p={}){const ranges=p.ranges||[];const valueRanges=await mapWithConcurrency(ranges,archiveReadConcurrency(),async range=>{try{return{range,majorDimension:'ROWS',values:await values(range)}}catch(error){return{range,majorDimension:'ROWS',values:[],archiveReadError:String(error?.message||error)}}});return{data:{valueRanges}}},async update(p={}){return{data:await MysqlSheetArchiveService.writeMatrix(p.range,p.requestBody?.values||[]) }},async batchUpdate(p={}){return{data:await updateRanges(p.requestBody?.data||[]) }},async clear(p={}){await clear(p.range);return{data:{clearedRange:p.range}}},async append(p={}){return{data:await append(p.range,p.requestBody?.values||[])}}};const api={values:valuesApi,async get(p={}){const all=await manifests();return{data:{spreadsheetId:p.spreadsheetId||'mysql:all',properties:{title:'IPCS Portal MySQL Tables'},sheets:await Promise.all(all.map(async x=>{const m=await manifest(x.tab_name);return{properties:{sheetId:Math.abs([...m.tab_name].reduce((s,c)=>((s*31)+c.charCodeAt(0))|0,7)),title:m.tab_name,gridProperties:{rowCount:m.imported_record_count+1,columnCount:m.headers.length}}}}))}}},async batchUpdate(p={}){const replies=[];for(const req of p.requestBody?.requests||[]){if(req.addSheet){await ensureTab(req.addSheet.properties?.title);replies.push({addSheet:{properties:{title:req.addSheet.properties?.title}}});}else if(req.updateCells){const b=req.updateCells,sid=b.range?.sheetId??b.start?.sheetId,all=await manifests(),item=all.find(x=>Math.abs([...x.tab_name].reduce((s,c)=>((s*31)+c.charCodeAt(0))|0,7))===Number(sid));if(!item)throw new Error('MySQL table for updateCells was not found');const r=b.range?.startRowIndex??b.start?.rowIndex??0,c=b.range?.startColumnIndex??b.start?.columnIndex??0,m=(b.rows||[]).map(x=>(x.values||[]).map(y=>{const v=y.userEnteredValue||{};return v.stringValue??v.numberValue??v.boolValue??''}));for(let i=0;i<m.length;i++)await write(`${item.tab_name}!${columnLabel(c)}${r+i+1}`,m[i]);replies.push({updateCells:{}});}else if(req.deleteDimension){const range=req.deleteDimension.range;if(range.dimension!=='ROWS')throw new Error('Only row deletion is supported');const all=await manifests(),item=all.find(x=>Math.abs([...x.tab_name].reduce((s,c)=>((s*31)+c.charCodeAt(0))|0,7))===Number(range.sheetId));for(let r=range.startIndex;r<range.endIndex;r++)await deleteRow(item.tab_name,r+1);replies.push({deleteDimension:{}});}else if(req.copyPaste||req.updateSpreadsheetProperties||req.updateSheetProperties||req.repeatCell||req.setBasicFilter||req.updateDimensionProperties||req.autoResizeDimensions||req.addConditionalFormatRule||req.deleteConditionalFormatRule||req.addChart||req.updateChartSpec||req.deleteEmbeddedObject)replies.push({});else throw new Error(`Unsupported table operation: ${Object.keys(req)[0]}`);}return{data:{replies}};}};return{spreadsheets:api};}
module.exports={MysqlSheetArchiveService,createArchiveSheetsApi,createArchiveSpreadsheet,columnIndex,columnLabel,normalizeTab,parseRange,groupTabs};
