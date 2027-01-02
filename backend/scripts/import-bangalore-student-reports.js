const fs = require('fs');
const path = require('path');
const mysqlStudentDirectory = require('../src/mysqlStudentDirectoryService');
const mysqlTrainerAttendance = require('../src/mysqlTrainerAttendanceService');

const inputPath = path.resolve(process.argv[2] || 'tmp/bangalore_student_import.json');

async function main() {
  if (!fs.existsSync(inputPath)) throw new Error(`Report JSON was not found at ${inputPath}. Run prepare-bangalore-student-reports.py first.`);
  const data = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
  const roster = Array.isArray(data.roster) ? data.roster : [];
  const attendanceByKey = new Map();
  for (const studentMonth of Array.isArray(data.attendance) ? data.attendance : []) {
    const [year, month] = String(studentMonth.month || '').split('-').map(Number);
    if (!year || !month || month < 1 || month > 12) continue;
    studentMonth.marks.forEach((status, index) => {
      if (!['P', 'A', 'H', 'HH', 'S', 'X', 'AA'].includes(String(status || '').toUpperCase())) return;
      const date = `${year}-${String(month).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}`;
      const key = `${studentMonth.roll}|${date}|${studentMonth.courseFamily}`.toLowerCase();
      attendanceByKey.set(key, {
        studentId: String(studentMonth.roll),
        studentName: String(studentMonth.name || studentMonth.roll),
        mainCourse: String(studentMonth.courseFamily || ''),
        subCourse: String(studentMonth.subCourse || ''),
        branch: 'Bangalore',
        date,
        status: String(status).toUpperCase(),
        markingMethod: 'Bangalore Master Attendance PDF Import',
        verifiedBy: 'Bangalore Master Attendance Database PDF',
        batch: String(studentMonth.batch || ''),
        courseDuration: String(studentMonth.duration || ''),
      });
    });
  }
  const details = await mysqlStudentDirectory.importStudentReportDetails(roster);
  const attendanceImported = await mysqlTrainerAttendance.importRecords([...attendanceByKey.values()]);
  console.log(JSON.stringify({
    source: path.basename(inputPath),
    studentDirectory: details,
    attendanceSourceRows: (data.attendance || []).length,
    attendanceMarksPrepared: attendanceByKey.size,
    attendanceMarksInserted: attendanceImported,
  }, null, 2));
}

main().catch(error => {
  console.error(`Bangalore student report import failed: ${error.message}`);
  process.exitCode = 1;
});
