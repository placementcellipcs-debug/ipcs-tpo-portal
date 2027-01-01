const crypto = require('crypto');
const mysqlPool = require('./mysqlPool');
const { groupTabs, normalizeTab } = require('./mysqlSheetArchiveService');
const { serviceAccountAuth, createLiveSheetsClient } = require('./config');

const spreadsheetIds = {
  students: process.env.STUDENT_DATA_SPREADSHEET_ID || '14WvBO50cY66NLQVQXs1OrR-jcOD6AQSKz9Yya60KG3o',
  placements: process.env.PLACEMENT_SPREADSHEET_ID || '1eSMP6u8G11ErXOYS1XTU0qR4RvyCNcFQtP19dHkNz5c',
  learning: process.env.LEARNING_SPREADSHEET_ID || '18alS1bVj33kZ8wX7VcQiwrPzLSfOyQWkc8fRooTD7Nk',
  operations: process.env.OPERATIONS_SPREADSHEET_ID || '1qLS3e0xJX0IVhNoGFGM8uPtet7mxI6QHzpz-AwfoBnI',
  assets: process.env.ASSET_SPREADSHEET_ID || '1rSinOxDvXjYlkJJUeqdLngP_iUGCa1I0vduOf8DtJFE',
  gamepal: process.env.GAMEPAL_SPREADSHEET_ID || '12RupXBnUo61InzNP9tWApVmDSY-h7QZCj6YAer_9jcs',
  design: process.env.DESIGN_SPREADSHEET_ID || '149BVIP9GDXjPx3QYWE_b_6Wt4-J4Slu0kfYWWubu8sI',
};
const indexTab = 'MySQL_Backup_Index';
const backupPrefix = 'MySQL_';
const intervalMinutes = Math.max(5, Math.min(60, Number(process.env.MYSQL_SHEETS_BACKUP_INTERVAL_MINUTES) || 15));
const quote = value => `\`${String(value).replace(/`/g, '``')}\``;
const asCell = value => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return value.toString('base64');
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
};
const columnName = index => {
  let value = Number(index) + 1, label = '';
  while (value > 0) { value -= 1; label = String.fromCharCode(65 + value % 26) + label; value = Math.floor(value / 26); }
  return label;
};
const backupTitle = table => `${backupPrefix}${String(table).replace(/[\\/*?:\[\]]/g, '_')}`.slice(0, 95);
const groupByTable = new Map(Object.entries(groupTabs).flatMap(([group, tabs]) => tabs.map(tab => [normalizeTab(tab), group])));
function groupForTable(table) {
  const normalized = normalizeTab(table);
  if (groupByTable.has(normalized)) return groupByTable.get(normalized);
  if (/^(asset|assets)/.test(normalized)) return 'assets';
  if (/^design/.test(normalized)) return 'design';
  if (/^gamepal/.test(normalized)) return 'gamepal';
  if (/^(student|college|leave|diary|data$)/.test(normalized)) return 'students';
  if (/^(course|study|talentino|tech|aptitude|training|batch|topic|session|attendance|assessment|activity|certificate|trainer|assignment)/.test(normalized)) return 'learning';
  if (/^(newsletter|client|event|drive|opening|tpo|placed|corporate|hiring|vacancy)/.test(normalized)) return 'placements';
  return 'operations';
}
async function listTables() {
  const [rows] = await mysqlPool.query('SHOW FULL TABLES');
  return rows.filter(row => String(Object.values(row)[1] || 'BASE TABLE').toUpperCase() === 'BASE TABLE').map(row => String(Object.values(row)[0]));
}
async function readIndex(sheets, spreadsheetId) {
  try {
    const response = await sheets.spreadsheets.values.get({ spreadsheetId, range: `'${indexTab}'!A1:D500` });
    return new Map((response.data.values || []).slice(1).map(row => [String(row[0] || ''), String(row[3] || '')]));
  } catch (error) {
    if (error.code !== 400 && error.code !== 404) throw error;
    return new Map();
  }
}
async function ensureBackupTabs(sheets, spreadsheetId, tables) {
  const response = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))' });
  const byTitle = new Map((response.data.sheets || []).map(sheet => [sheet.properties.title, sheet.properties]));
  const wanted = [...new Set([indexTab, ...tables.map(backupTitle)])];
  const missing = wanted.filter(title => !byTitle.has(title));
  if (missing.length) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: missing.map(title => ({ addSheet: { properties: { title, gridProperties: { rowCount: 1000, columnCount: 26 } } } })) } });
    const refreshed = await sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))' });
    for (const sheet of refreshed.data.sheets || []) byTitle.set(sheet.properties.title, sheet.properties);
  }
  return byTitle;
}
async function getTableShape(table) {
  const [columns] = await mysqlPool.query(`SHOW COLUMNS FROM ${quote(table)}`);
  const headers = columns.map(column => String(column.Field));
  const [[count]] = await mysqlPool.query(`SELECT COUNT(*) AS row_count FROM ${quote(table)}`);
  return { headers, rowCount: Number(count.row_count) || 0 };
}
async function forEachMysqlRow(table, callback) {
  const connection = await mysqlPool.getPool().getConnection();
  try {
    // Keep a smaller MySQL stream buffer on the shared low-memory Render
    // instance while the portal cache and Sheets backup work are both active.
    const stream = connection.query(`SELECT * FROM ${quote(table)}`).stream({ highWaterMark: 8 });
    for await (const row of stream) await callback(row);
  } finally {
    connection.release();
  }
}
async function hashTable(table, headers) {
  const hash = crypto.createHash('sha256');
  hash.update(JSON.stringify(headers));
  await forEachMysqlRow(table, row => hash.update(`\n${JSON.stringify(headers.map(header => asCell(row[header])))}`));
  return hash.digest('hex');
}
async function writeTableSnapshot(sheets, spreadsheetId, table, title, shape, properties) {
  const propertiesRowCount = Number(properties.gridProperties?.rowCount || 1000);
  const propertiesColumnCount = Number(properties.gridProperties?.columnCount || 26);
  const neededRows = Math.max(propertiesRowCount, shape.rowCount + 1);
  const neededColumns = Math.max(propertiesColumnCount, shape.headers.length);
  if (neededRows !== propertiesRowCount || neededColumns !== propertiesColumnCount) {
    await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests: [{ updateSheetProperties: { properties: { sheetId: properties.sheetId, gridProperties: { rowCount: neededRows, columnCount: neededColumns } }, fields: 'gridProperties.rowCount,gridProperties.columnCount' } }] } });
    properties.gridProperties = { ...properties.gridProperties, rowCount: neededRows, columnCount: neededColumns };
  }
  const quotedTitle = `'${title.replace(/'/g, "''")}'`;
  await sheets.spreadsheets.values.clear({ spreadsheetId, range: `${quotedTitle}!A:ZZ` });
  const width = Math.max(1, shape.headers.length);
  const endColumn = columnName(width - 1);
  await sheets.spreadsheets.values.update({ spreadsheetId, range: `${quotedTitle}!A1:${endColumn}1`, valueInputOption: 'RAW', requestBody: { values: [shape.headers] } });
  const pageRows = Math.max(100, Math.min(1000, Math.floor(60000 / width)));
  let page = [], pageStart = 2, pageBytes = 0;
  const flush = async () => {
    if (!page.length) return;
    const endRow = pageStart + page.length - 1;
    await sheets.spreadsheets.values.update({ spreadsheetId, range: `${quotedTitle}!A${pageStart}:${endColumn}${endRow}`, valueInputOption: 'RAW', requestBody: { values: page } });
    pageStart = endRow + 1;
    page = [];
    pageBytes = 0;
  };
  await forEachMysqlRow(table, async row => {
    const cells = shape.headers.map(header => asCell(row[header]));
    const bytes = Buffer.byteLength(JSON.stringify(cells));
    if (page.length && (page.length >= pageRows || pageBytes + bytes > 1_000_000)) await flush();
    page.push(cells);
    pageBytes += bytes;
  });
  await flush();
}
let syncPromise;
async function syncMysqlToSheetsBackup({ force = false } = {}) {
  if (!mysqlPool.isEnabled()) return { skipped: 'mysql-disabled' };
  if (syncPromise) return syncPromise;
  syncPromise = (async () => {
    const sheets = createLiveSheetsClient(serviceAccountAuth);
    const tables = await listTables();
    const tablesByGroup = new Map(Object.keys(spreadsheetIds).map(group => [group, []]));
    for (const table of tables) tablesByGroup.get(groupForTable(table)).push(table);
    const summary = { tables: tables.length, updated: 0, unchanged: 0, skipped: 0, failures: [] };
    for (const [group, spreadsheetId] of Object.entries(spreadsheetIds)) {
      const groupTables = tablesByGroup.get(group) || [];
      if (!groupTables.length) continue;
      const propertiesByTitle = await ensureBackupTabs(sheets, spreadsheetId, groupTables);
      const priorHashes = await readIndex(sheets, spreadsheetId);
      const pending = [];
      const indexRows = [['MySQL table', 'Rows', 'Columns', 'SHA-256', 'Last synced at (UTC)']];
      const indexRowByTable = new Map();
      for (const table of groupTables) {
        try {
          const shape = await getTableShape(table);
          const hash = await hashTable(table, shape.headers);
          const title = backupTitle(table);
          if (force || priorHashes.get(table) !== hash) pending.push({ table, title, shape, hash });
          else summary.unchanged += 1;
          indexRowByTable.set(table, [table, shape.rowCount, shape.headers.length, hash, new Date().toISOString()]);
        } catch (error) {
          summary.failures.push({ group, table, error: String(error.message || error).slice(0, 180) });
        }
      }
      if (pending.length) {
        for (const item of pending) {
          try {
            await writeTableSnapshot(sheets, spreadsheetId, item.table, item.title, item.shape, propertiesByTitle.get(item.title));
            summary.updated += 1;
          } catch (error) {
            summary.failures.push({ group, table: item.table, error: String(error.message || error).slice(0, 180) });
            indexRowByTable.delete(item.table);
          }
        }
      }
      indexRows.push(...indexRowByTable.values());
      if (indexRows.length > 1) {
        const title = `'${indexTab}'`;
        await sheets.spreadsheets.values.clear({ spreadsheetId, range: `${title}!A:E` });
        await sheets.spreadsheets.values.update({ spreadsheetId, range: `${title}!A1:E${indexRows.length}`, valueInputOption: 'RAW', requestBody: { values: indexRows } });
      }
    }
    console.info(`[MYSQL SHEETS BACKUP] tables=${summary.tables} changed=${summary.updated} unchanged=${summary.unchanged} failures=${summary.failures.length}`);
    if (summary.failures.length) console.error('[MYSQL SHEETS BACKUP] Failed tables:', JSON.stringify(summary.failures));
    return summary;
  })();
  try { return await syncPromise; } finally { syncPromise = null; }
}
let timer;
function startMysqlToSheetsBackup() {
  if (!mysqlPool.isEnabled() || String(process.env.MYSQL_SHEETS_BACKUP_ENABLED || 'true').trim().toLowerCase() !== 'true' || timer) return false;
  // Let the portal finish its first MySQL-backed cache warmup before the
  // backup streams every table and sends its first Google Sheets batches.
  const initialDelay = Math.max(180_000, Number(process.env.MYSQL_SHEETS_BACKUP_INITIAL_DELAY_MS) || 180_000);
  timer = setTimeout(() => { void syncMysqlToSheetsBackup().catch(error => console.error('[MYSQL SHEETS BACKUP] Initial sync failed:', error.message)); }, initialDelay);
  timer.unref?.();
  const intervalMs = intervalMinutes * 60_000;
  const periodic = setInterval(() => { void syncMysqlToSheetsBackup().catch(error => console.error('[MYSQL SHEETS BACKUP] Periodic sync failed:', error.message)); }, intervalMs);
  periodic.unref?.();
  console.info(`[MYSQL SHEETS BACKUP] Enabled; initial snapshot in ${Math.round(initialDelay / 1000)}s, then every ${intervalMinutes} minutes.`);
  return true;
}
module.exports = { syncMysqlToSheetsBackup, startMysqlToSheetsBackup };
