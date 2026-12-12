// Import the supplied month/student/day attendance grid into MySQL.
// Usage: node backend/scripts/import-trainer-attendance.js "path/to/attendance.txt"
const fs = require('fs');
const mysqlPool = require('../src/mysqlPool');
const attendanceStore = require('../src/mysqlTrainerAttendanceService');

const normalize = value => String(value ?? '').normalize('NFKC').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const read = (row, aliases) => {
  const wanted = new Set(aliases.map(normalize));
  const key = Object.keys(row).find(header => wanted.has(normalize(header)));
  return key ? String(row[key] ?? '').trim() : '';
};
const parseMonth = value => {
  const text = String(value || '').trim();
  const date = new Date(`${text} 1`);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

async function main() {
  const sourcePath = process.argv[2];
  if (!sourcePath) throw new Error('Pass the attendance text file path as the first argument.');
  if (!mysqlPool.isEnabled()) throw new Error('MySQL is disabled. Set the backend database configuration before importing.');
  const lines = fs.readFileSync(sourcePath, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  const headerLine = lines.findIndex(line => {
    const names = line.split('\t').map(normalize);
    return names.includes('month year') && names.includes('ipcs roll number') && names.includes('student name');
  });
  if (headerLine < 0) throw new Error('Could not find the Month & Year / IPCS Roll Number / Student Name header row.');
  const headers = lines[headerLine].split('\t').map(value => value.trim());
  const dataRows = lines.slice(headerLine + 1).filter(line => line.trim()).map(line => {
    const cells = line.split('\t');
    return Object.fromEntries(headers.map((header, index) => [header, cells[index] || '']));
  });

  const [sourceRows] = await mysqlPool.query('SELECT * FROM `Data`');
  const studentsByRoll = new Map();
  const studentsByNameCourse = new Map();
  for (const row of sourceRows) {
    const profile = {
      studentId: read(row, ['IPCS Roll Number', 'Roll Number', 'Roll No']),
      studentName: read(row, ['Student Name', 'Name']),
      branch: read(row, ['Branch', 'Sitting Branch']),
      mainCourse: read(row, ['Master Course', 'Main Course', 'Department', 'Course']),
      subCourse: read(row, ['Course', 'Sub Course', 'Specialization']),
      phone: read(row, ['Phone', 'Mobile Number']),
      email: read(row, ['Email', 'Mail ID']),
      batch: read(row, ['Batch']),
    };
    if (profile.studentId) studentsByRoll.set(normalize(profile.studentId), profile);
    const nameCourse = `${normalize(profile.studentName)}|${normalize(profile.mainCourse)}|${normalize(profile.subCourse)}`;
    if (profile.studentName && !studentsByNameCourse.has(nameCourse)) studentsByNameCourse.set(nameCourse, profile);
    else if (profile.studentName) studentsByNameCourse.set(nameCourse, null);
  }

  const payload = [];
  let skippedRows = 0;
  let skippedMarks = 0;
  const allowed = new Set(['P', 'A', 'H', 'HH', 'S', 'X', 'AA']);
  for (const source of dataRows) {
    const roll = read(source, ['IPCS Roll Number', 'Roll Number', 'Roll No']);
    const name = read(source, ['Student Name', 'Name']);
    const masterCourse = read(source, ['Master Course', 'Main Course']);
    const course = read(source, ['Course', 'Sub Course']);
    const monthKey = parseMonth(read(source, ['Month & Year', 'Month and Year', 'Month']));
    const profile = (roll && studentsByRoll.get(normalize(roll))) || studentsByNameCourse.get(`${normalize(name)}|${normalize(masterCourse)}|${normalize(course)}`);
    if (!monthKey || !name || !profile?.branch) { skippedRows++; continue; }
    const [year, month] = monthKey.split('-').map(Number);
    const dayCount = new Date(year, month, 0).getDate();
    for (let day = 1; day <= dayCount; day++) {
      const mark = read(source, [String(day)]).toUpperCase();
      if (!mark) continue;
      if (!allowed.has(mark)) { skippedMarks++; continue; }
      const status = mark === 'AA' ? 'AA' : mark;
      const date = `${monthKey}-${String(day).padStart(2, '0')}`;
      payload.push({
        studentId: roll || profile.studentId || `${name}:${masterCourse}:${course}`,
        studentName: name,
        mainCourse: masterCourse || profile.mainCourse,
        subCourse: course || profile.subCourse,
        branch: profile.branch,
        date,
        status,
        statusLabel: attendanceStore.statusLabels[status],
        markingMethod: 'Master Attendance Import',
        verifiedBy: 'Master Attendance Database',
        remarks: `Imported from supplied attendance grid; month ${monthKey}.`,
        masterCourse: masterCourse || profile.mainCourse,
        batch: read(source, ['Batch']) || profile.batch,
        courseDuration: read(source, ['Duration of the Course', 'Course Duration']),
        syllabusCompleted: read(source, ['Syllabus completed', 'Syllabus Completed']),
        modeOfClass: read(source, ['Mode of Class']),
        studentStatus: read(source, ['Student Status']),
        placementStatus: read(source, ['Placement Status']),
      });
    }
  }

  const batchSize = 500;
  let imported = 0;
  for (let start = 0; start < payload.length; start += batchSize) {
    imported += await attendanceStore.importRecords(payload.slice(start, start + batchSize));
  }
  console.log(JSON.stringify({ sourceRows: dataRows.length, importedMarks: imported, skippedRows, skippedMarks }, null, 2));
}

main().catch(error => {
  console.error(`Attendance import failed: ${error.message}`);
  process.exitCode = 1;
}).finally(() => mysqlPool.close().catch(() => {}));
