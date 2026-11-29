require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const crypto = require('crypto');
const { google } = require('googleapis');
const { JWT } = require('google-auth-library');
const mysqlPool = require('../src/mysqlPool');
const { hashPassword, isPasswordHash } = require('../src/passwords');

const spreadsheetId = String(
  process.env.BANGALORE_ATTENDANCE_SPREADSHEET_ID
  || process.env.ATTENDANCE_SPREADSHEET_ID
  || '1Ba2Nk8IiMmBh-jvxbBKLosCLi_De-uMHEzgeNz0mRik'
).trim();
const sourceKey = 'tpo_academic';
const selectedTab = String(process.argv.find(arg => arg.startsWith('--tab='))?.slice('--tab='.length) || '').trim();
const sourceDescriptor = JSON.stringify([{ portal: 'TPO Portal', setting: 'BANGALORE_ATTENDANCE_SPREADSHEET_ID', spreadsheetId }]);
const normalizeHeader = value => String(value || '').normalize('NFKC').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const isNonemptyRow = row => (row || []).some(value => String(value ?? '') !== '');
const colLabel = number => {
  let value = Math.max(1, Number(number) || 1);
  let label = '';
  while (value > 0) { value -= 1; label = String.fromCharCode(65 + value % 26) + label; value = Math.floor(value / 26); }
  return label;
};
const quote = value => `'${String(value || '').replace(/'/g, "''")}'`;
const makeFields = (headers, cells) => {
  const output = {};
  headers.forEach((header, index) => {
    const keyBase = String(header || '').trim();
    if (!keyBase) return;
    let key = keyBase;
    let suffix = 2;
    while (Object.prototype.hasOwnProperty.call(output, key)) key = `${keyBase}#${suffix++}`;
    output[key] = cells[index] ?? '';
  });
  return output;
};
const makeFingerprint = (headers, cells) => crypto.createHash('sha256').update(JSON.stringify({
  headers,
  cells: cells.map((value, index) => ['password', 'password_hash'].includes(normalizeHeader(headers[index])) ? (value ? '[password-hash-present]' : '') : value),
})).digest('hex');

async function protectPasswords(headers, cells) {
  const next = [...cells];
  for (let index = 0; index < headers.length; index += 1) {
    if (!['password', 'password_hash'].includes(normalizeHeader(headers[index]))) continue;
    const value = String(next[index] ?? '');
    if (!value || isPasswordHash(value) || /^\$2[aby]\$\d{2}\$/.test(value)) continue;
    next[index] = await hashPassword(value, { allowShortLegacy: true });
  }
  return next;
}

async function importWorkbook() {
  const auth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: String(process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  const api = google.sheets({ version: 'v4', auth });
  const meta = await api.spreadsheets.get({
    spreadsheetId,
    fields: 'properties(title),sheets(properties(title,gridProperties(rowCount,columnCount)))',
  });
  const sheets = (meta.data.sheets || []).filter(sheet => !selectedTab || sheet.properties?.title === selectedTab);
  if (selectedTab && !sheets.length) throw new Error(`Workbook tab ${selectedTab} was not found.`);
  const ranges = sheets.map(({ properties }) => {
    const title = String(properties.title || '').replace(/'/g, "''");
    const columns = Number(properties.gridProperties?.columnCount) || 702;
    const rows = Number(properties.gridProperties?.rowCount) || 1000;
    return `${quote(title)}!A1:${colLabel(columns)}${rows}`;
  });
  const response = ranges.length ? await api.spreadsheets.values.batchGet({ spreadsheetId, ranges, valueRenderOption: 'FORMATTED_VALUE' }) : { data: { valueRanges: [] } };
  const runId = crypto.randomUUID();
  const pool = mysqlPool.getPool();
  await pool.execute('INSERT INTO source_import_runs (id, status) VALUES (?, ?)', [runId, 'running']);
  let recordCount = 0;
  let tabCount = 0;
  try {
    for (const [index, sheet] of sheets.entries()) {
      const title = String(sheet.properties.title || '');
      const rows = response.data.valueRanges?.[index]?.values || [];
      const headerIndex = rows.findIndex(isNonemptyRow);
      const rowWidth = rows.reduce((width, row) => Math.max(width, row.length), 0);
      const headers = headerIndex < 0 ? [] : Array.from({ length: rowWidth }, (_unused, column) => String(rows[headerIndex]?.[column] ?? ''));
      const headerRow = headerIndex < 0 ? null : headerIndex + 1;
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [existing] = await connection.execute(
          'SELECT imported_run_id, workbook_sources, headers_json, header_row_number, imported_record_count FROM source_sheet_manifest WHERE source_key = ? AND tab_name = ? LIMIT 1 FOR UPDATE',
          [sourceKey, title],
        );
        if (existing.length) {
          await connection.execute(
            `INSERT IGNORE INTO source_sheet_manifest_history
             (source_key, tab_name, source_import_run_id, workbook_sources, headers_json, header_row_number, imported_record_count)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [sourceKey, title, existing[0].imported_run_id, JSON.stringify(existing[0].workbook_sources), JSON.stringify(existing[0].headers_json), existing[0].header_row_number, existing[0].imported_record_count],
          );
          await connection.execute(
            `INSERT IGNORE INTO source_sheet_record_history
             (source_key, tab_name, sheet_row_number, source_import_run_id, replaced_by_import_run_id, row_data_json, row_fingerprint)
             SELECT source_key, tab_name, sheet_row_number, imported_run_id, ?, row_data_json, row_fingerprint
             FROM source_sheet_records WHERE source_key = ? AND tab_name = ?`,
            [runId, sourceKey, title],
          );
        }
        await connection.execute(
          `INSERT INTO source_sheet_manifest
           (source_key, tab_name, workbook_sources, headers_json, header_row_number, imported_record_count, imported_run_id)
           VALUES (?, ?, ?, ?, ?, 0, ?)
           ON DUPLICATE KEY UPDATE workbook_sources = VALUES(workbook_sources), headers_json = VALUES(headers_json),
             header_row_number = VALUES(header_row_number), imported_record_count = 0, imported_run_id = VALUES(imported_run_id), imported_at = CURRENT_TIMESTAMP`,
          [sourceKey, title, sourceDescriptor, JSON.stringify(headers), headerRow, runId],
        );
        await connection.execute('DELETE FROM source_sheet_records WHERE source_key = ? AND tab_name = ?', [sourceKey, title]);
        let savedRows = 0;
        let pending = [];
        for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
          if (rowIndex === headerIndex || !isNonemptyRow(rows[rowIndex])) continue;
          const cells = await protectPasswords(headers, Array.from({ length: rowWidth }, (_unused, column) => rows[rowIndex]?.[column] ?? ''));
          const rowJson = { fields: makeFields(headers, cells), cells };
          pending.push([sourceKey, title, rowIndex + 1, JSON.stringify(rowJson), makeFingerprint(headers, cells), runId]);
          savedRows += 1;
          if (pending.length >= 250) {
            const placeholders = pending.map(() => '(?, ?, ?, ?, ?, ?)').join(',');
            await connection.query(`INSERT INTO source_sheet_records (source_key, tab_name, sheet_row_number, row_data_json, row_fingerprint, imported_run_id) VALUES ${placeholders}`, pending.flat());
            pending = [];
          }
        }
        if (pending.length) {
          const placeholders = pending.map(() => '(?, ?, ?, ?, ?, ?)').join(',');
          await connection.query(`INSERT INTO source_sheet_records (source_key, tab_name, sheet_row_number, row_data_json, row_fingerprint, imported_run_id) VALUES ${placeholders}`, pending.flat());
        }
        await connection.execute('UPDATE source_sheet_manifest SET imported_record_count = ? WHERE source_key = ? AND tab_name = ?', [savedRows, sourceKey, title]);
        await connection.commit();
        recordCount += savedRows;
        tabCount += 1;
        console.log(`Imported ${title}: ${savedRows} data rows (header row ${headerRow || 'none'}).`);
      } catch (error) {
        await connection.rollback().catch(() => {});
        throw error;
      } finally { connection.release(); }
    }
    await pool.execute(
      `UPDATE source_import_runs SET completed_at = CURRENT_TIMESTAMP, status = 'completed', workbook_count = 1,
       tab_count = ?, record_count = ?, warning_message = NULL WHERE id = ?`,
      [tabCount, recordCount, runId],
    );
    console.log(JSON.stringify({ status: 'completed', source: 'Bangalore branch attendance', workbook: meta.data.properties?.title, tabs: tabCount, rows: recordCount }));
  } catch (error) {
    await pool.execute("UPDATE source_import_runs SET completed_at = CURRENT_TIMESTAMP, status = 'failed', warning_message = ? WHERE id = ?", [String(error.message || error).slice(0, 500), runId]).catch(() => {});
    throw error;
  }
}

importWorkbook().catch(async error => {
  console.error(`Bangalore attendance import failed: ${error.code || ''} ${error.message}`);
  await mysqlPool.close().catch(() => {});
  process.exitCode = 1;
}).finally(() => mysqlPool.close().catch(() => {}));
