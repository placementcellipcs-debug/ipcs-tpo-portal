// Reconcile active Google Sheets tabs into the sheet-shaped MySQL archive.
// Dry-run by default. Pass --apply to update matching rows and append new ones.
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const { google } = require('googleapis');
const { JWT } = require('google-auth-library');
const mysqlPool = require('../src/mysqlPool');
const { MysqlSheetArchiveService } = require('../src/mysqlSheetArchiveService');

const defaultLearningSpreadsheetId = '18alS1bVj33kZ8wX7VcQiwrPzLSfOyQWkc8fRooTD7Nk';
const legacySpreadsheetId = String(process.env.SPREADSHEET_ID || '').trim();
const learningSpreadsheetId = String(process.env.LEARNING_SPREADSHEET_ID || defaultLearningSpreadsheetId).trim();
const academicSpreadsheetId = legacySpreadsheetId && learningSpreadsheetId === legacySpreadsheetId
  ? (process.env.ACADEMIC_SPREADSHEET_ID || '1mhTuK_3dXLKk1DcUCTA7KFWHiCKirwmYP6l7wMLYPlo')
  : learningSpreadsheetId;
const sources = [
  { id: process.env.STUDENT_DATA_SPREADSHEET_ID, tabs: ['Data', 'Student_Diary', 'Leave_Applications'] },
  { id: process.env.PLACEMENT_SPREADSHEET_ID, tabs: ['NewsLetter', 'Event', 'Drive_Registration', 'Opening_Applied', 'Clients', 'TPO_Log', 'Placed_Students', 'TPO_Stats', 'Corporate Training Inquiries', 'Hiring Inquiries', 'Talentino_Online_Attendance'] },
  { id: learningSpreadsheetId, tabs: ['Courses', 'Study_Materials', 'StudyMaterials', 'Talentino_Schedule', 'Talentino_Attendance', 'Talentino_Online_Attendance', 'Talentino_Daily_Report_Log', 'Tech_Questions', 'Tech_Results', 'Aptitude_Questions', 'Aptitude_Results', 'Talentino_Questions', 'Talentino_Results'] },
  { id: process.env.OPERATIONS_SPREADSHEET_ID, tabs: ['Issues', 'Contact', 'User', 'Branches', 'Mail', 'EmailQueue', 'EmailQuotaUsage', 'MailDeliveryAttempts', 'Mail_Usage_Dashboard', 'Mail_Usage_History', 'Security_Logs', 'Auth_Sessions', 'Password_Reset_Tokens', 'Trainer/TL_Log', 'Placement_Audit_Log', 'TPO_Delete_Requests', 'Student_Edit_Requests'] },
  { id: academicSpreadsheetId, tabs: ['Training', 'Batches', 'Topics', 'Sessions', 'Attendance', 'Topic_Progress', 'Diary', 'Trainer_Remarks', 'Assignments', 'Assessments', 'Assessment_Results', 'Activities', 'Certificate_Requests', 'Certificates', 'Attendance_Corrections', 'Audit_Log'] },
  { id: process.env.GAMEPAL_SPREADSHEET_ID || '12RupXBnUo61InzNP9tWApVmDSY-h7QZCj6YAer_9jcs', tabs: ['GamePal_Stats', 'GamePal_Logs', 'GamePal_Challenges', 'GamePal_Rooms', 'GamePal_Room_Members'] },
  { id: process.env.ASSET_SPREADSHEET_ID || '1rSinOxDvXjYlkJJUeqdLngP_iUGCa1I0vduOf8DtJFE', tabs: ['Asset_Register_V3', 'Asset_Inventory_V3', 'Asset_Category_Master_V3', 'Asset_Subcategory_Master_V3', 'Asset_Type_Master_V3', 'Asset_Migration_Log', 'Asset_Approvals_V3', 'Asset_Notification_Log_V3', 'Asset_QR_Registry_V3', 'Asset_Activity_Log_V3', 'Asset_Assignments_V3', 'Asset_History_V3', 'Asset_Disposals_V3', 'Asset_Custom_Data_V3', 'Asset_Transfers_V3', 'Asset_Transfer_Items_V3', 'Asset_Maintenance_V3', 'Asset_Inventory_Transactions_V3', 'Asset_Vendors_V3', 'Asset_Documents_V3', 'Asset_Locations_V3', 'Asset_Audits_V3', 'Asset_Audit_Items_V3'] },
  { id: process.env.DESIGN_SPREADSHEET_ID || '149BVIP9GDXjPx3QYWE_b_6Wt4-J4Slu0kfYWWubu8sI', tabs: ['Design_Tasks', 'Design_Files', 'Design_Categories', 'Design_Social_Media', 'Design_Activity_Log', 'Design_Settings'] },
];
const normalize = value => String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
const cleanRows = values => (values || []).map(row => Array.isArray(row) ? row.map(cell => String(cell ?? '')) : []);
const isBlank = row => !row?.some(value => String(value ?? '').trim());
const sameRow = (left, right, width) => Array.from({ length: width }, (_, i) => String(left?.[i] ?? '').trim()).every((value, i) => value === String(right?.[i] ?? '').trim());
const columnName = number => { let n = number, out = ''; while (n > 0) { n--; out = String.fromCharCode(65 + n % 26) + out; n = Math.floor(n / 26); } return out; };
const quoteTab = value => `'${String(value).replace(/'/g, "''")}'`;
const selectedTabsArg = process.argv.find(argument => argument.startsWith('--only='));
const selectedTabs = selectedTabsArg ? new Set(selectedTabsArg.slice('--only='.length).split(',').map(normalize)) : null;
const keyCandidates = {
  Data: [['IPCS Roll Number'], ['Mail ID', 'Phone No.']],
  NewsLetter: [['JOBID']],
  Event: [['Event_ID']],
  Drive_Registration: [['Drive ID', 'Mail ID']],
  Opening_Applied: [['Roll Number', 'Job ID', 'Company Name', 'Placement Officer'], ['TimeStamp', 'Mail ID', 'Job ID', 'Company Name'], ['TimeStamp', 'Roll Number', 'Job ID', 'Student Name']],
  Clients: [['Company Name', 'Placement Officer', 'Company Website', 'Company Location', 'Company Contact', 'Company Contact Person'], ['Company Name', 'Placement Officer', 'Company Website', 'Company Contact'], ['Company Name', 'Company Contact Person', 'Company Location'], ['Company Name', 'Placement Officer'], ['Company Name', 'Company Location'], ['Company Name']],
  TPO_Log: [['TimeStamp', 'Roll Number', 'Job ID', 'Placement Officer', 'TPO Action Log'], ['TimeStamp', 'Roll Number', 'Job ID', 'Placement Officer', 'Status'], ['TimeStamp', 'Student Name', 'Job ID', 'Placement Officer', 'Status']],
  Placed_Students: [['Record Key']],
  Study_Materials: [['Material ID']],
  MailDeliveryAttempts: [['AttemptID']],
  User: [['User_ID'], ['Employee_ID'], ['Email']],
  Contact: [['Emp ID'], ['Mail ID']],
  Security_Logs: [['TimeStamp', 'Email', 'Status'], ['TimeStamp', 'Email', 'IPAddress', 'Status']],
  Auth_Sessions: [['Email']],
  GamePal_Stats: [['Email']],
  GamePal_Logs: [['Timestamp', 'Email', 'GameName', 'Score'], ['Timestamp', 'RollNo', 'GameName', 'Score']],
  GamePal_Challenges: [['Challenge ID']],
  GamePal_Rooms: [['Room Code']],
  GamePal_Room_Members: [['Room Code', 'Student Email']],
  Asset_Register_V3: [['Asset_ID']],
  Asset_Inventory_V3: [['Item_ID']],
  Asset_Category_Master_V3: [['Category_ID']],
  Asset_Subcategory_Master_V3: [['Subcategory_ID']],
  Asset_Type_Master_V3: [['Asset_Type_ID']],
  Asset_Migration_Log: [['Migration_Key']],
  Asset_Approvals_V3: [['Approval_ID']],
  Asset_Notification_Log_V3: [['Notification_ID']],
  Asset_QR_Registry_V3: [['QR_ID']],
  Asset_Activity_Log_V3: [['Event_ID']],
  Asset_Assignments_V3: [['Assignment_ID']],
  Asset_History_V3: [['History_ID']],
  Asset_Disposals_V3: [['Disposal_ID']],
  Asset_Custom_Data_V3: [['Field_ID']],
  Asset_Transfers_V3: [['Transfer_ID']],
  Asset_Transfer_Items_V3: [['Transfer_ID', 'Asset_ID']],
  Asset_Maintenance_V3: [['Maintenance_ID']],
  Asset_Inventory_Transactions_V3: [['Transaction_ID']],
  Asset_Vendors_V3: [['Vendor_ID']],
  Asset_Documents_V3: [['Document_ID']],
  Asset_Locations_V3: [['Location_ID']],
  Asset_Audits_V3: [['Audit_ID']],
  Asset_Audit_Items_V3: [['Audit_Item_ID']],
  Design_Tasks: [['Design ID']],
  Design_Files: [['File ID']],
  Design_Categories: [['Category', 'Design Type']],
  Design_Social_Media: [['Social ID']],
  Design_Activity_Log: [['Log ID']],
};
function uniqueKeyFor(tab, headers, rows, candidates = keyCandidates[tab] || []) {
  const positions = new Map(headers.map((header, index) => [normalize(header), index]));
  let best = null;
  for (const fields of candidates) {
    const indexes = fields.map(field => positions.get(normalize(field)));
    if (indexes.some(index => index == null)) continue;
    const eligible = row => indexes.every(index => String(row?.[index] ?? '').trim());
    const keys = rows.filter(eligible).map(row => indexes.map(index => String(row?.[index] ?? '').trim().toLowerCase()).join('\u001f'));
    if (!keys.length) continue;
    const counts = new Map();
    keys.forEach(key => counts.set(key, (counts.get(key) || 0) + 1));
    const uniqueKeys = new Set([...counts].filter(([, count]) => count === 1).map(([key]) => key));
    if (!uniqueKeys.size) continue;
    if (!best || uniqueKeys.size > best.uniqueKeys.size) best = { key: row => indexes.map(index => String(row?.[index] ?? '').trim().toLowerCase()).join('\u001f'), eligible, fields, uniqueKeys, counts };
  }
  return best;
}

async function main() {
  if (!mysqlPool.isEnabled()) throw new Error('MYSQL_ENABLED is not true.');
  const auth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: String(process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  const sheets = google.sheets({ version: 'v4', auth });
  const results = [];
  for (const source of sources) {
    if (!source.id) continue;
    const { data: metadata } = await sheets.spreadsheets.get({ spreadsheetId: source.id, fields: 'sheets(properties(title,gridProperties(rowCount,columnCount)))' });
    const available = new Map((metadata.sheets || []).map(sheet => [sheet.properties.title, sheet.properties]));
    const tabs = source.tabs.filter(tab => available.has(tab) && (!selectedTabs || selectedTabs.has(normalize(tab))));
    if (!tabs.length) continue;
    const ranges = tabs.map(tab => {
      const props = available.get(tab);
      return `${quoteTab(tab)}!A1:${columnName(Math.max(1, Number(props.gridProperties?.columnCount) || 26))}${Math.max(1, Number(props.gridProperties?.rowCount) || 1000)}`;
    });
    const { data } = await sheets.spreadsheets.values.batchGet({ spreadsheetId: source.id, ranges, valueRenderOption: 'FORMATTED_VALUE' });
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      try {
        const manifest = await MysqlSheetArchiveService.manifest(tab);
        const sourceMatrix = cleanRows(data.valueRanges?.[i]?.values);
        const sheetHeaders = sourceMatrix[0] || [];
        const databaseHeaders = manifest.headers || [];
        if (!databaseHeaders.length || sheetHeaders.length !== databaseHeaders.length || sheetHeaders.some((header, index) => normalize(header) !== normalize(databaseHeaders[index]))) {
          results.push({ tab, result: 'header-mismatch', sheetColumns: sheetHeaders.length, mysqlColumns: databaseHeaders.length });
          continue;
        }
        const sourceRows = sourceMatrix.slice(1).map(row => Array.from({ length: databaseHeaders.length }, (_, index) => String(row?.[index] ?? ''))).filter(row => !isBlank(row));
        const archived = await MysqlSheetArchiveService.records(tab);
        const indexedMysqlRows = cleanRows(archived.rows).map((row, index) => ({ row, index })).filter(item => !isBlank(item.row));
        const mysqlRows = indexedMysqlRows.map(item => item.row);
        let sourceKey = null, mysqlKey = null, sharedCount = 0;
        for (const fields of keyCandidates[tab] || []) {
          const sourceCandidate = uniqueKeyFor(tab, databaseHeaders, sourceRows, [fields]);
          const mysqlCandidate = uniqueKeyFor(tab, databaseHeaders, mysqlRows, [fields]);
          if (!sourceCandidate || !mysqlCandidate) continue;
          const shared = [...sourceCandidate.uniqueKeys].filter(key => mysqlCandidate.uniqueKeys.has(key)).length;
          if (shared > sharedCount) { sourceKey = sourceCandidate; mysqlKey = mysqlCandidate; sharedCount = shared; }
        }
        if (!sourceKey || !mysqlKey) {
          results.push({ tab, result: 'skipped-no-unique-key', sourceRows: sourceRows.length, mysqlRows: mysqlRows.length });
          continue;
        }
        const mysqlIndexByKey = new Map(indexedMysqlRows.filter(item => mysqlKey.eligible(item.row) && mysqlKey.uniqueKeys.has(mysqlKey.key(item.row))).map(item => [mysqlKey.key(item.row), item.index]));
        const mysqlAllKeys = new Set(indexedMysqlRows.filter(item => mysqlKey.eligible(item.row)).map(item => mysqlKey.key(item.row)));
        const sourceKeys = new Set(sourceRows.filter(row => sourceKey.eligible(row) && sourceKey.uniqueKeys.has(sourceKey.key(row))).map(sourceKey.key));
        const changed = [];
        const missing = [];
        let unkeyedSourceRows = 0;
        for (const row of sourceRows) {
          if (!sourceKey.eligible(row) || !sourceKey.uniqueKeys.has(sourceKey.key(row))) { unkeyedSourceRows++; continue; }
          const key = sourceKey.key(row), index = mysqlIndexByKey.get(key);
          if (index == null) {
            if (!mysqlAllKeys.has(key)) missing.push(row);
          } else if (!sameRow(row, indexedMysqlRows.find(item => item.index === index)?.row, databaseHeaders.length)) changed.push({ sourceRow: row, mysqlIndex: index });
        }
        const mysqlOnlyRowsPreserved = indexedMysqlRows.filter(item => mysqlKey.eligible(item.row) && mysqlKey.uniqueKeys.has(mysqlKey.key(item.row)) && !sourceKeys.has(mysqlKey.key(item.row))).length;
        const unkeyedMysqlRows = indexedMysqlRows.filter(item => !mysqlKey.eligible(item.row) || !mysqlKey.uniqueKeys.has(mysqlKey.key(item.row))).length;
        results.push({ tab, result: 'matched', matchKeys: sourceKey.fields, sourceRows: sourceRows.length, mysqlRows: mysqlRows.length, changedRows: changed.length, appendedRows: missing.length, mysqlOnlyRowsPreserved, unkeyedSourceRows, unkeyedMysqlRows });
        if (process.argv.includes('--apply')) {
          const endColumn = columnName(databaseHeaders.length);
          for (const row of changed) {
            const targetRow = row.mysqlIndex + 2;
            await MysqlSheetArchiveService.write(`${tab}!A${targetRow}:${endColumn}${targetRow}`, [row.sourceRow]);
          }
          if (missing.length) await MysqlSheetArchiveService.appendRows(tab, missing);
        }
      } catch (error) {
        results.push({ tab, result: 'error', message: error.message });
      }
    }
  }
  for (const result of results) console.log(JSON.stringify(result));
  await mysqlPool.close();
}

main().catch(async error => {
  console.error(error.message);
  await mysqlPool.close().catch(() => {});
  process.exitCode = 1;
});
