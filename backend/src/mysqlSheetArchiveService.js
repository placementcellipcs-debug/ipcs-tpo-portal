const crypto = require('crypto');
const mysqlPool = require('./mysqlPool');

const normalizeTab = value => String(value || '').trim().replace(/^'+|'+$/g, '').replace(/''/g, "'").toLowerCase().replace(/[^a-z0-9]/g, '');
const parseJson = value => typeof value === 'string' ? JSON.parse(value) : value;
const quoteIdentifier = value => `\`${String(value).replace(/`/g, '``')}\``;
const columnIndex = label => String(label || 'A').toUpperCase().split('').reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;
const columnLabel = number => {
  let value = Number(number) + 1;
  let label = '';
  while (value > 0) { value -= 1; label = String.fromCharCode(65 + value % 26) + label; value = Math.floor(value / 26); }
  return label;
};
let manifestCache = { expiresAt: 0, rows: [] };

function parseRange(range) {
  const value = String(range || '');
  const bang = value.lastIndexOf('!');
  if (bang < 0) throw new Error(`Invalid MySQL worksheet range: ${value}`);
  const tabName = value.slice(0, bang).replace(/^'/, '').replace(/'$/, '').replace(/''/g, "'");
  const a1 = value.slice(bang + 1).replace(/\$/g, '').toUpperCase();
  const match = a1.match(/^([A-Z]*)(\d*)(?::([A-Z]*)(\d*))?$/);
  if (!match) throw new Error(`Unsupported MySQL worksheet range: ${value}`);
  const [, startColumn, startRow, endColumn, endRow] = match;
  return {
    tabName,
    startColumn: startColumn ? columnIndex(startColumn) : 0,
    startRow: startRow ? Number(startRow) : 1,
    endColumn: endColumn ? columnIndex(endColumn) : (a1.includes(':') ? null : (startColumn ? columnIndex(startColumn) : null)),
    endRow: endRow ? Number(endRow) : (!a1.includes(':') && startRow ? Number(startRow) : null),
  };
}

const makeFields = (headers, cells) => {
  const fields = {};
  headers.forEach((header, index) => { if (header) fields[header] = cells[index] ?? ''; });
  return fields;
};
const rowCells = raw => {
  const parsed = parseJson(raw) || {};
  return Array.isArray(parsed.cells) ? parsed.cells : [];
};

async function syncPerSheetTable(connection, sourceKey, tabName, rowNumber, cells, rowFingerprint, runId) {
  let registry;
  try {
    [[registry]] = await connection.execute(
      'SELECT table_name, column_map_json FROM source_sheet_table_registry WHERE source_key = ? AND tab_name = ? LIMIT 1',
      [sourceKey, tabName],
    );
  } catch (error) {
    if (error.code === 'ER_NO_SUCH_TABLE') return false;
    throw error;
  }
  if (!registry) return false;
  const columnMap = parseJson(registry.column_map_json) || [];
  const rawCells = [...cells];
  const columns = ['source_row_number', 'raw_cells_json', 'row_fingerprint', 'source_import_run_id', ...columnMap.map(column => column.column_name)];
  const values = [Number(rowNumber), JSON.stringify(rawCells), rowFingerprint, String(runId), ...columnMap.map(column => String(rawCells[column.index] ?? ''))];
  const updates = columns.slice(1).map(column => `${quoteIdentifier(column)} = VALUES(${quoteIdentifier(column)})`).join(', ');
  await connection.execute(
    `INSERT INTO ${quoteIdentifier(registry.table_name)} (${columns.map(quoteIdentifier).join(', ')})
     VALUES (${columns.map(() => '?').join(', ')}) ON DUPLICATE KEY UPDATE ${updates}`,
    values,
  );
  return true;
}
const sourcePriority = sourceKey => ({ tpo_academic: 0, shared_learning: 2 }[sourceKey] ?? 1);
const selectPreferredManifest = rows => {
  if (!rows.length) return null;
  const ordered = [...rows].sort((a, b) => Number(b.imported_record_count || 0) - Number(a.imported_record_count || 0)
    || sourcePriority(b.source_key) - sourcePriority(a.source_key));
  if (ordered.length > 1
    && Number(ordered[0].imported_record_count || 0) === Number(ordered[1].imported_record_count || 0)
    && sourcePriority(ordered[0].source_key) === sourcePriority(ordered[1].source_key)) {
    throw new Error(`Worksheet ${ordered[0].tab_name} exists in multiple MySQL archives with equal priority.`);
  }
  return ordered[0];
};

class MysqlSheetArchiveService {
  static async manifests() {
    if (manifestCache.expiresAt > Date.now()) return manifestCache.rows;
    const [rows] = await mysqlPool.query('SELECT source_key, tab_name, headers_json, header_row_number, imported_record_count FROM source_sheet_manifest ORDER BY source_key, tab_name');
    manifestCache = { expiresAt: Date.now() + 15000, rows: rows.map(row => ({ ...row, headers: parseJson(row.headers_json) || [] })) };
    const grouped = new Map();
    for (const row of manifestCache.rows) grouped.set(normalizeTab(row.tab_name), [...(grouped.get(normalizeTab(row.tab_name)) || []), row]);
    return [...grouped.values()].map(selectPreferredManifest);
  }

  static async manifest(tabName, sourceKey = '') {
    const rows = (await this.manifests()).filter(row => normalizeTab(row.tab_name) === normalizeTab(tabName) && (!sourceKey || row.source_key === sourceKey));
    if (!rows.length) return null;
    const manifest = selectPreferredManifest(rows);
    return { ...manifest, headers: parseJson(manifest.headers_json) || [] };
  }

  static async records(tabName, sourceKey = '') {
    const manifest = await this.manifest(tabName, sourceKey);
    if (!manifest) return { manifest: null, rows: [] };
    let projection;
    try {
      [[projection]] = await mysqlPool.query(
        'SELECT table_name FROM source_sheet_table_registry WHERE source_key = ? AND tab_name = ? LIMIT 1',
        [manifest.source_key, manifest.tab_name],
      );
    } catch (error) {
      if (error.code !== 'ER_NO_SUCH_TABLE') throw error;
    }
    if (projection) {
      const [rows] = await mysqlPool.query(
        `SELECT source_row_number, raw_cells_json FROM ${quoteIdentifier(projection.table_name)} ORDER BY source_row_number`,
      );
      return { manifest, rows: rows.map(row => ({ rowNumber: Number(row.source_row_number), cells: parseJson(row.raw_cells_json) || [] })) };
    }
    const [rows] = await mysqlPool.query(
      'SELECT sheet_row_number, row_data_json FROM source_sheet_records WHERE source_key = ? AND tab_name = ? ORDER BY sheet_row_number',
      [manifest.source_key, manifest.tab_name],
    );
    return { manifest, rows: rows.map(row => ({ rowNumber: Number(row.sheet_row_number), cells: rowCells(row.row_data_json) })) };
  }

  static async ensureTab(tabName, headers = []) {
    const existing = await this.manifest(tabName);
    if (existing) return existing;
    const pool = mysqlPool.getPool();
    const [[run]] = await pool.execute("SELECT id FROM source_import_runs WHERE status = 'completed' ORDER BY started_at DESC LIMIT 1");
    if (!run?.id) throw new Error('No completed MySQL archive exists; a new worksheet cannot be created yet.');
    const all = await this.manifests();
    const name = normalizeTab(tabName);
    const sibling = all.find(row => (name.includes('asset') && normalizeTab(row.tab_name).includes('asset'))
      || (name.includes('placedstudents') && normalizeTab(row.tab_name) === 'tpoolog')
      || (name.includes('mail') && normalizeTab(row.tab_name) === 'emailqueue'));
    const sourceKey = sibling?.source_key || (name.includes('asset') ? 'tpo_assets' : 'shared_operations');
    await pool.execute(
      `INSERT INTO source_sheet_manifest
       (source_key, tab_name, workbook_sources, headers_json, header_row_number, imported_record_count, imported_run_id)
       VALUES (?, ?, JSON_ARRAY(), ?, 1, 0, ?)`,
      [sourceKey, tabName, JSON.stringify(headers), run.id],
    );
    manifestCache.expiresAt = 0;
    return this.manifest(tabName);
  }

  static async updateHeaders(tabName, headers) {
    const manifest = await this.manifest(tabName);
    if (!manifest) throw new Error(`Worksheet ${tabName} is missing from the MySQL archive.`);
    const nextHeaders = [...headers];
    await mysqlPool.query('UPDATE source_sheet_manifest SET headers_json = ? WHERE source_key = ? AND tab_name = ?', [JSON.stringify(nextHeaders), manifest.source_key, manifest.tab_name]);
    manifestCache.expiresAt = 0;
    return true;
  }

  static async values(range) {
    const parsed = parseRange(range);
    const { manifest, rows } = await this.records(parsed.tabName);
    if (!manifest) return [];
    const records = new Map(rows.map(row => [row.rowNumber, row.cells]));
    const lastRow = Math.max(Number(manifest.header_row_number || 1), ...rows.map(row => row.rowNumber));
    const finalRow = Math.min(parsed.endRow || lastRow, lastRow);
    const maxColumns = Math.max(manifest.headers.length, ...rows.map(row => row.cells.length), parsed.startColumn + 1);
    const finalColumn = Math.min(parsed.endColumn ?? maxColumns - 1, maxColumns - 1);
    const output = [];
    for (let row = parsed.startRow; row <= finalRow; row += 1) {
      const values = row === Number(manifest.header_row_number) ? manifest.headers : (records.get(row) || []);
      output.push(Array.from({ length: Math.max(0, finalColumn - parsed.startColumn + 1) }, (_unused, offset) => values[parsed.startColumn + offset] ?? ''));
    }
    return output;
  }

  static async write(range, values, operation = 'update') {
    const parsed = parseRange(range);
    const rowValues = Array.isArray(values?.[0]) ? values[0] : (Array.isArray(values) ? values : []);
    if (!parsed.endRow || parsed.startRow !== parsed.endRow) throw new Error(`MySQL sheet writes must specify one row: ${range}`);
    const headerManifest = await this.manifest(parsed.tabName);
    if (!headerManifest) throw new Error(`Worksheet ${parsed.tabName} is missing from the MySQL archive.`);
    if (parsed.startRow === Number(headerManifest.header_row_number)) {
      const headers = [...headerManifest.headers];
      rowValues.forEach((value, offset) => { headers[parsed.startColumn + offset] = String(value ?? ''); });
      await this.updateHeaders(parsed.tabName, headers);
      return { updatedCells: rowValues.length, updatedRows: 1, updatedRange: range, operation };
    }
    const connection = await mysqlPool.getPool().getConnection();
    try {
      await connection.beginTransaction();
      const foundManifest = await this.manifest(parsed.tabName);
      const manifests = foundManifest ? [{ source_key: foundManifest.source_key, tab_name: foundManifest.tab_name, headers_json: JSON.stringify(foundManifest.headers), header_row_number: foundManifest.header_row_number }] : [];
      if (manifests.length !== 1) throw new Error(manifests.length ? `Worksheet ${parsed.tabName} has ambiguous MySQL archives.` : `Worksheet ${parsed.tabName} is missing from the MySQL archive.`);
      const manifest = manifests[0];
      if (parsed.startRow === Number(manifest.header_row_number)) throw new Error('MySQL sheet header writes are disabled in runtime mode.');
      const [found] = await connection.execute(
        'SELECT row_data_json FROM source_sheet_records WHERE source_key = ? AND tab_name = ? AND sheet_row_number = ? FOR UPDATE',
        [manifest.source_key, manifest.tab_name, parsed.startRow],
      );
      const oldJson = found.length ? parseJson(found[0].row_data_json) : null;
      const cells = [...(oldJson?.cells || [])];
      rowValues.forEach((value, offset) => { cells[parsed.startColumn + offset] = value ?? ''; });
      const headers = parseJson(manifest.headers_json) || [];
      const data = { fields: makeFields(headers, cells), cells };
      const [runs] = await connection.execute("SELECT id FROM source_import_runs WHERE status = 'completed' ORDER BY started_at DESC LIMIT 1");
      if (!runs.length) throw new Error('No completed MySQL data archive exists yet.');
      const fingerprint = crypto.createHash('sha256').update(JSON.stringify({ headers, cells })).digest('hex');
      await connection.execute(
        `INSERT INTO source_sheet_records (source_key, tab_name, sheet_row_number, row_data_json, row_fingerprint, imported_run_id)
         VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE row_data_json = VALUES(row_data_json), row_fingerprint = VALUES(row_fingerprint), imported_run_id = VALUES(imported_run_id), imported_at = CURRENT_TIMESTAMP`,
        [manifest.source_key, manifest.tab_name, parsed.startRow, JSON.stringify(data), fingerprint, runs[0].id],
      );
      await syncPerSheetTable(connection, manifest.source_key, manifest.tab_name, parsed.startRow, cells, fingerprint, runs[0].id);
      await connection.execute(
        `INSERT INTO mysql_sheet_record_history
         (source_key, tab_name, sheet_row_number, operation, old_row_data_json, new_row_data_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [manifest.source_key, manifest.tab_name, parsed.startRow, operation, oldJson ? JSON.stringify(oldJson) : null, JSON.stringify(data)],
      );
      if (!oldJson) await connection.execute('UPDATE source_sheet_manifest SET imported_record_count = imported_record_count + 1 WHERE source_key = ? AND tab_name = ?', [manifest.source_key, manifest.tab_name]);
      await connection.commit();
      manifestCache.expiresAt = 0;
      return { updatedCells: rowValues.length, updatedRows: 1, updatedRange: range, operation };
    } catch (error) {
      await connection.rollback().catch(() => {});
      throw error;
    } finally { connection.release(); }
  }

  static async append(range, values) {
    const parsed = parseRange(range);
    const rowsToAdd = Array.isArray(values?.[0]) ? values : [values || []];
    const startColumn = parsed.startColumn;
    const output = await this.appendRows(parsed.tabName, rowsToAdd.map(row => [...Array(startColumn).fill(''), ...row]));
    return { updates: { updatedRows: output.count, updatedRange: `${parsed.tabName}!A${output.firstRow}` } };
  }

  static async appendRows(tabName, rowsToAdd) {
    const connection = await mysqlPool.getPool().getConnection();
    const lockName = `mysql-sheet:${normalizeTab(tabName)}`.slice(0, 64);
    try {
      const [[lock]] = await connection.execute('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      if (Number(lock.acquired) !== 1) throw new Error(`Could not obtain a MySQL worksheet lock for ${tabName}.`);
      await connection.beginTransaction();
      const foundManifest = await this.manifest(tabName);
      const manifests = foundManifest ? [{ source_key: foundManifest.source_key, tab_name: foundManifest.tab_name, headers_json: JSON.stringify(foundManifest.headers), header_row_number: foundManifest.header_row_number }] : [];
      if (manifests.length !== 1) throw new Error(manifests.length ? `Worksheet ${tabName} has ambiguous MySQL archives.` : `Worksheet ${tabName} is missing from the MySQL archive.`);
      const manifest = manifests[0];
      const [[last]] = await connection.execute(
        'SELECT MAX(sheet_row_number) AS max_row FROM source_sheet_records WHERE source_key = ? AND tab_name = ? FOR UPDATE',
        [manifest.source_key, manifest.tab_name],
      );
      const [[run]] = await connection.execute("SELECT id FROM source_import_runs WHERE status = 'completed' ORDER BY started_at DESC LIMIT 1");
      if (!run?.id) throw new Error('No completed MySQL data archive exists yet.');
      const headers = parseJson(manifest.headers_json) || [];
      let rowNumber = Math.max(Number(manifest.header_row_number || 1), Number(last.max_row || 0)) + 1;
      const firstRow = rowNumber;
      for (const input of rowsToAdd || []) {
        const cells = Array.isArray(input) ? input : headers.map(header => input?.[header] ?? '');
        const data = { fields: makeFields(headers, cells), cells };
        const fingerprint = crypto.createHash('sha256').update(JSON.stringify({ headers, cells })).digest('hex');
        await connection.execute(
          'INSERT INTO source_sheet_records (source_key, tab_name, sheet_row_number, row_data_json, row_fingerprint, imported_run_id) VALUES (?, ?, ?, ?, ?, ?)',
          [manifest.source_key, manifest.tab_name, rowNumber++, JSON.stringify(data), fingerprint, run.id],
        );
        await syncPerSheetTable(connection, manifest.source_key, manifest.tab_name, rowNumber - 1, cells, fingerprint, run.id);
        await connection.execute(
          `INSERT INTO mysql_sheet_record_history
           (source_key, tab_name, sheet_row_number, operation, old_row_data_json, new_row_data_json)
           VALUES (?, ?, ?, 'append', NULL, ?)`,
          [manifest.source_key, manifest.tab_name, rowNumber - 1, JSON.stringify(data)],
        );
      }
      await connection.execute(
        'UPDATE source_sheet_manifest SET imported_record_count = imported_record_count + ? WHERE source_key = ? AND tab_name = ?',
        [rowsToAdd?.length || 0, manifest.source_key, manifest.tab_name],
      );
      await connection.commit();
      manifestCache.expiresAt = 0;
      return { firstRow, count: rowsToAdd?.length || 0 };
    } catch (error) {
      await connection.rollback().catch(() => {});
      throw error;
    } finally {
      await connection.execute('SELECT RELEASE_LOCK(?)', [lockName]).catch(() => {});
      connection.release();
    }
  }

  static async deleteRow(tabName, rowNumber) {
    const manifest = await this.manifest(tabName);
    if (!manifest) return false;
    if (Number(rowNumber) === Number(manifest.header_row_number)) throw new Error('Cannot delete a MySQL archive header row.');
    const cells = Array(manifest.headers.length).fill('');
    return this.write(`${manifest.tab_name}!A${Number(rowNumber)}`, cells, 'delete');
  }

  static async writeMatrix(range, values, operation = 'update') {
    const parsed = parseRange(range);
    const matrix = Array.isArray(values?.[0]) ? values : [values || []];
    for (let offset = 0; offset < matrix.length; offset += 1) {
      await this.write(`${parsed.tabName}!${columnLabel(parsed.startColumn)}${parsed.startRow + offset}`, matrix[offset], operation);
    }
    return { updatedRows: matrix.length, updatedCells: matrix.reduce((sum, row) => sum + row.length, 0), updatedRange: range };
  }

  static async clear(range) {
    const parsed = parseRange(range);
    const { manifest, rows } = await this.records(parsed.tabName);
    if (!manifest) return false;
    const startRow = parsed.startRow;
    const endRow = Math.min(parsed.endRow || Math.max(...rows.map(row => row.rowNumber), startRow), Math.max(...rows.map(row => row.rowNumber), startRow));
    const startColumn = parsed.startColumn;
    const width = Math.max(1, (parsed.endColumn ?? manifest.headers.length - 1) - startColumn + 1);
    for (let rowNumber = startRow; rowNumber <= endRow; rowNumber += 1) {
      if (rowNumber === Number(manifest.header_row_number)) continue;
      await this.write(`${parsed.tabName}!${columnLabel(startColumn)}${rowNumber}`, Array(width).fill(''), 'clear');
    }
    return true;
  }
}

function makeRow(sheet, rowNumber, cells) {
  const row = {
    _worksheet: sheet,
    _rawData: cells,
    rowNumber,
    get(key) { const index = sheet.headerValues.indexOf(key); return index < 0 ? undefined : (this._rawData[index] ?? ''); },
    assign(values) {
      for (const [key, value] of Object.entries(values || {})) {
        const index = sheet.headerValues.indexOf(key);
        if (index >= 0) this._rawData[index] = value ?? '';
      }
      return this;
    },
    toObject() { return makeFields(sheet.headerValues, this._rawData); },
    async save() {
      await MysqlSheetArchiveService.write(`${sheet.title}!A${this.rowNumber}`, this._rawData);
      return this;
    },
    async delete() { return MysqlSheetArchiveService.deleteRow(sheet.title, this.rowNumber); },
  };
  sheet.headerValues.forEach((header, index) => {
    if (!header) return;
    Object.defineProperty(row, header, {
      enumerable: true,
      configurable: true,
      get() { return this._rawData[index] ?? ''; },
      set(value) { this._rawData[index] = value ?? ''; },
    });
  });
  return row;
}

function createArchiveWorksheet(manifest) {
  const sheet = {
    title: manifest.tab_name,
    sheetId: Math.abs([...manifest.tab_name].reduce((sum, char) => ((sum * 31) + char.charCodeAt(0)) | 0, 7)),
    _headerValues: [...manifest.headers],
    headerValues: [...manifest.headers],
    rowCount: Math.max(1000, Number(manifest.imported_record_count || 0) + 10),
    columnCount: manifest.headers.length,
    async loadHeaderRow() { return this.headerValues; },
    async setHeaderRow(headers) {
      await MysqlSheetArchiveService.updateHeaders(this.title, headers);
      this.headerValues = [...headers];
      this._headerValues = [...headers];
      this.columnCount = headers.length;
      return this;
    },
    async resize() { return this; },
    async getRows(options = {}) {
      const { manifest, rows } = await MysqlSheetArchiveService.records(this.title);
      if (!manifest) return [];
      const offset = Math.max(0, Number(options.offset) || 0);
      const selected = rows.filter(row => row.rowNumber > Number(manifest.header_row_number || 1) && row.cells.some(value => String(value ?? '') !== '')).slice(offset, options.limit ? offset + Number(options.limit) : undefined);
      return selected.map(row => makeRow(this, row.rowNumber, [...row.cells]));
    },
    async addRow(values) { return (await this.addRows([values]))[0]; },
    async addRows(values) {
      const dataRows = (values || []).map(value => Array.isArray(value) ? value : this.headerValues.map(header => value?.[header] ?? ''));
      const inserted = await MysqlSheetArchiveService.appendRows(this.title, dataRows);
      return dataRows.map((cells, offset) => makeRow(this, inserted.firstRow + offset, [...cells]));
    },
  };
  return sheet;
}

function createArchiveSpreadsheet(id = 'mysql:archive') {
  const spreadsheet = {
    spreadsheetId: id,
    _rawProperties: null,
    _sheets: {},
    get sheetsByTitle() { return this._sheets; },
    get sheetsByIndex() { return Object.values(this._sheets); },
    async loadInfo() {
      const manifests = await MysqlSheetArchiveService.manifests();
      this._sheets = Object.fromEntries(manifests.map(manifest => [manifest.tab_name, createArchiveWorksheet(manifest)]));
      this._rawProperties = { title: 'IPCS Portal MySQL Archive' };
      return this;
    },
    async addSheet(options = {}) {
      const title = String(options.title || '').trim();
      if (!title) throw new Error('A worksheet title is required.');
      const manifest = await MysqlSheetArchiveService.ensureTab(title, options.headerValues || []);
      const sheet = createArchiveWorksheet(manifest);
      this._sheets[title] = sheet;
      return sheet;
    },
  };
  return spreadsheet;
}

function createArchiveSheetsApi() {
  const unwrap = value => value && typeof value === 'object' ? value : {};
  const valuesApi = {
    async get(params = {}) {
      const values = await MysqlSheetArchiveService.values(params.range);
      return { data: { range: params.range, majorDimension: 'ROWS', values } };
    },
    async batchGet(params = {}) {
      const valueRanges = await Promise.all((params.ranges || []).map(async range => ({ range, majorDimension: 'ROWS', values: await MysqlSheetArchiveService.values(range) })));
      return { data: { valueRanges } };
    },
    async update(params = {}) {
      const updated = await MysqlSheetArchiveService.writeMatrix(params.range, params.requestBody?.values || [], 'update');
      return { data: updated };
    },
    async batchUpdate(params = {}) {
      const updates = params.requestBody?.data || [];
      let totalUpdatedRows = 0;
      let totalUpdatedCells = 0;
      for (const update of updates) {
        const result = await MysqlSheetArchiveService.writeMatrix(update.range, update.values || [], 'update');
        totalUpdatedRows += result.updatedRows;
        totalUpdatedCells += result.updatedCells;
      }
      return { data: { totalUpdatedRows, totalUpdatedCells } };
    },
    async clear(params = {}) { await MysqlSheetArchiveService.clear(params.range); return { data: { clearedRange: params.range } }; },
    async append(params = {}) { return { data: await MysqlSheetArchiveService.append(params.range, params.requestBody?.values || []) }; },
  };
  const sheetTitleForId = async sheetId => {
    const all = await MysqlSheetArchiveService.manifests();
    const found = all.find(manifest => createArchiveWorksheet(manifest).sheetId === Number(sheetId));
    if (!found) throw new Error(`MySQL archive worksheet id ${sheetId} was not found.`);
    return found.tab_name;
  };
  const sheetById = async sheetId => {
    const title = await sheetTitleForId(sheetId);
    return { title, manifest: await MysqlSheetArchiveService.manifest(title) };
  };
  const spreadsheetsApi = {
    values: valuesApi,
    async get(params = {}) {
      const manifests = await MysqlSheetArchiveService.manifests();
      return { data: { spreadsheetId: params.spreadsheetId || 'mysql:archive', properties: { title: 'IPCS Portal MySQL Archive', locale: 'en_GB', timeZone: 'Asia/Kolkata' }, sheets: manifests.map(manifest => ({ properties: { sheetId: createArchiveWorksheet(manifest).sheetId, title: manifest.tab_name, gridProperties: { rowCount: Number(manifest.imported_record_count || 0) + 1, columnCount: manifest.headers.length } } })) } };
    },
    async batchUpdate(params = {}) {
      const replies = [];
      for (const request of params.requestBody?.requests || []) {
        if (request.addSheet) {
          const properties = request.addSheet.properties || {};
          const sheet = await MysqlSheetArchiveService.ensureTab(properties.title, []);
          replies.push({ addSheet: { properties: { sheetId: createArchiveWorksheet(sheet).sheetId, title: sheet.tab_name } } });
          continue;
        }
        if (request.updateCells) {
          const block = request.updateCells;
          const sheetId = block.range?.sheetId ?? block.start?.sheetId;
          const { title } = await sheetById(sheetId);
          const rowIndex = block.range?.startRowIndex ?? block.start?.rowIndex ?? 0;
          const columnIndexValue = block.range?.startColumnIndex ?? block.start?.columnIndex ?? 0;
          const matrix = (block.rows || []).map(row => (row.values || []).map(cell => {
            const value = cell.userEnteredValue || {};
            if (value.stringValue !== undefined) return value.stringValue;
            if (value.numberValue !== undefined) return value.numberValue;
            if (value.boolValue !== undefined) return value.boolValue;
            return '';
          }));
          const width = block.range ? Math.max(1, Number(block.range.endColumnIndex) - columnIndexValue) : (matrix[0]?.length || 1);
          const startColumn = columnLabel(columnIndexValue);
          for (let offset = 0; offset < matrix.length; offset += 1) {
            const cells = matrix[offset];
            while (cells.length < width) cells.push('');
            await MysqlSheetArchiveService.write(`${title}!${startColumn}${rowIndex + offset + 1}`, cells);
          }
          replies.push({ updateCells: {} });
          continue;
        }
        if (request.deleteDimension) {
          const range = request.deleteDimension.range || {};
          const { title } = await sheetById(range.sheetId);
          if (range.dimension !== 'ROWS') throw new Error('Only row deletion is supported by the MySQL worksheet adapter.');
          for (let row = Number(range.startIndex || 0) + 1; row < Number(range.endIndex || 0) + 1; row += 1) await MysqlSheetArchiveService.deleteRow(title, row);
          replies.push({ deleteDimension: {} });
          continue;
        }
        if (request.copyPaste) {
          const copy = request.copyPaste;
          const { title: sourceTitle } = await sheetById(copy.source.sheetId);
          const { title: destinationTitle } = await sheetById(copy.destination.sheetId);
          const startRow = Number(copy.source.startRowIndex || 0) + 1;
          const endRow = Number(copy.source.endRowIndex || startRow);
          const startColumn = Number(copy.source.startColumnIndex || 0);
          const endColumn = Number(copy.source.endColumnIndex || startColumn + 1);
          for (let row = startRow; row <= endRow; row += 1) {
            const cells = await MysqlSheetArchiveService.values(`'${sourceTitle.replace(/'/g, "''")}'!${columnLabel(startColumn)}${row}:${columnLabel(endColumn - 1)}${row}`);
            const destinationRow = Number(copy.destination.startRowIndex || 0) + 1 + row - startRow;
            await MysqlSheetArchiveService.write(`${destinationTitle}!${columnLabel(Number(copy.destination.startColumnIndex || 0))}${destinationRow}`, cells[0] || []);
          }
          replies.push({ copyPaste: {} });
          continue;
        }
        if (request.updateSpreadsheetProperties || request.updateSheetProperties || request.repeatCell || request.setBasicFilter || request.updateDimensionProperties || request.autoResizeDimensions || request.addConditionalFormatRule || request.deleteConditionalFormatRule || request.addChart || request.updateChartSpec || request.deleteEmbeddedObject) {
          replies.push({});
          continue;
        }
        throw new Error(`Unsupported MySQL worksheet batch operation: ${Object.keys(request)[0] || 'unknown'}`);
      }
      return { data: { replies } };
    },
  };
  return { spreadsheets: spreadsheetsApi };
}

module.exports = { MysqlSheetArchiveService, createArchiveSheetsApi, createArchiveSpreadsheet, columnIndex, columnLabel, normalizeTab, parseRange };
