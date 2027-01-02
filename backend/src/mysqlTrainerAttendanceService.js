const { createHash } = require('crypto');
const mysqlPool = require('./mysqlPool');

const text = value => String(value ?? '').normalize('NFKC').trim();
const normalized = value => text(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const courseFamily = value => {
  const course = normalized(value);
  if (course.includes('bms') || course.includes('cctv')) return 'bms and cctv';
  if (course.includes('automation') || course.includes('plc') || course.includes('scada')) return 'industrial automation';
  if (course.includes('embed') || course.includes('iot')) return 'embedded and iot';
  if (course.includes('digital') || course.includes('marketing') || course === 'dm' || course.includes('accdm')) return 'digital marketing';
  if (course.includes('information technology') || course.includes('python') || course.includes('software') || course.includes('data') || course === 'it') return 'information technology';
  return course;
};
const statusLabels = { P: 'Present', A: 'Absent', H: 'Holiday / leave', HH: 'Half holiday', S: 'Sunday', X: 'No class', AA: 'Approved absence' };
let readyPromise;

const identity = (studentId, date, branch, course) => createHash('sha256')
  .update([normalized(branch), normalized(course), normalized(studentId), text(date)].join('|'))
  .digest('hex');

async function ensureTable() {
  if (!mysqlPool.isEnabled()) throw new Error('MySQL is not enabled for trainer attendance.');
  if (!readyPromise) readyPromise = mysqlPool.query(`CREATE TABLE IF NOT EXISTS trainer_attendance_records (
    attendance_hash CHAR(64) NOT NULL PRIMARY KEY,
    student_id VARCHAR(100) NOT NULL,
    student_name VARCHAR(255) NOT NULL,
    main_course VARCHAR(255) NOT NULL,
    sub_course VARCHAR(255) NULL,
    branch VARCHAR(255) NOT NULL,
    attendance_date DATE NOT NULL,
    status_code VARCHAR(2) NOT NULL,
    attendance_status VARCHAR(40) NOT NULL,
    marking_method VARCHAR(80) NOT NULL DEFAULT 'Trainer',
    verified TINYINT(1) NOT NULL DEFAULT 1,
    verified_by VARCHAR(255) NULL,
    remarks VARCHAR(2000) NULL,
    master_course VARCHAR(255) NULL,
    batch_name VARCHAR(255) NULL,
    course_duration VARCHAR(100) NULL,
    syllabus_completed VARCHAR(40) NULL,
    mode_of_class VARCHAR(80) NULL,
    student_status VARCHAR(100) NULL,
    placement_status VARCHAR(100) NULL,
    imported_from VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_trainer_attendance_month (branch, main_course, attendance_date),
    KEY idx_trainer_attendance_student (student_id, attendance_date)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`)
    .catch(error => { readyPromise = null; throw error; });
  await readyPromise;
}

async function listMonth({ branch, course, from, to }) {
  await ensureTable();
  const filters = ['branch = ?', 'attendance_date >= ?', 'attendance_date <= ?'];
  const values = [text(branch), text(from), text(to)];
  const [rows] = await mysqlPool.query(
    `SELECT attendance_hash, student_id, student_name, main_course, sub_course, branch,
            DATE_FORMAT(attendance_date, '%Y-%m-%d') AS date, status_code,
            attendance_status, marking_method, verified, verified_by, remarks
     FROM trainer_attendance_records WHERE ${filters.join(' AND ')} ORDER BY attendance_date, student_name`, values,
  );
  return rows.filter(row => !text(course) || courseFamily(row.main_course) === courseFamily(course)).map(row => ({
    attendanceId: row.attendance_hash,
    studentId: text(row.student_id), studentName: text(row.student_name),
    mainCourse: text(row.main_course), subCourse: text(row.sub_course), branch: text(row.branch),
    date: text(row.date), attendanceStatus: text(row.attendance_status), statusCode: text(row.status_code),
    markingMethod: text(row.marking_method), verified: row.verified ? 'Yes' : 'No',
    verifiedBy: text(row.verified_by), remarks: text(row.remarks),
  }));
}

async function saveMarks({ date, branch, course, students, marksById, actor }) {
  await ensureTable();
  return mysqlPool.withTransaction(async connection => {
    let saved = 0;
    for (const student of students) {
      const studentId = text(student.studentId);
      const mark = marksById.get(studentId.toLowerCase()) || {};
      const statusCode = text(mark.status).toUpperCase();
      if (!statusCode) continue;
      const remarks = text(mark.remarks).slice(0, 2000);
      const attendanceHash = identity(studentId, date, branch, course);
      await connection.execute(`INSERT INTO trainer_attendance_records (
        attendance_hash, student_id, student_name, main_course, sub_course, branch, attendance_date,
        status_code, attendance_status, marking_method, verified, verified_by, remarks,
        master_course, batch_name, course_duration, syllabus_completed, mode_of_class,
        student_status, placement_status, imported_from
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Trainer', 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
      ON DUPLICATE KEY UPDATE student_name=VALUES(student_name), main_course=VALUES(main_course),
        sub_course=VALUES(sub_course), attendance_status=VALUES(attendance_status),
        marking_method='Trainer', verified=1, verified_by=VALUES(verified_by), remarks=VALUES(remarks),
        master_course=VALUES(master_course), batch_name=VALUES(batch_name), course_duration=VALUES(course_duration),
        syllabus_completed=VALUES(syllabus_completed), mode_of_class=VALUES(mode_of_class),
        student_status=VALUES(student_status), placement_status=VALUES(placement_status)`, [
        attendanceHash, studentId, text(student.studentName) || studentId, text(student.mainCourse || course),
        text(student.subCourse) || null, text(branch), text(date), statusCode, statusLabels[statusCode],
        text(actor) || null, remarks || null, text(student.masterCourse) || null, text(student.batch) || null,
        text(student.courseDuration) || null, text(student.syllabusCompleted) || null,
        text(student.modeOfClass) || null, text(student.courseStatus || student.status) || null,
        text(student.placementStatus) || null,
      ]);
      saved += 1;
    }
    return saved;
  });
}

async function countPresentByStudent(studentIds = []) {
  const ids = [...new Set(studentIds.map(text).filter(Boolean))];
  if (!ids.length) return new Map();
  await ensureTable();
  const placeholders = ids.map(() => '?').join(', ');
  const [rows] = await mysqlPool.query(
    `SELECT student_id, COUNT(DISTINCT attendance_date) AS attended_days
     FROM trainer_attendance_records
     WHERE status_code = 'P' AND student_id IN (${placeholders})
     GROUP BY student_id`, ids,
  );
  return new Map(rows.map(row => [text(row.student_id).toLowerCase(), Number(row.attended_days) || 0]));
}

async function importRecords(records = []) {
  await ensureTable();
  return mysqlPool.withTransaction(async connection => {
    const validRows = [];
    for (const record of records) {
      const studentId = text(record.studentId);
      const branch = text(record.branch);
      const course = text(record.mainCourse);
      const date = text(record.date);
      const statusCode = text(record.status).toUpperCase();
      if (!studentId || !branch || !course || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !statusLabels[statusCode]) continue;
      const attendanceHash = identity(studentId, date, branch, course);
      validRows.push([
        attendanceHash, studentId, text(record.studentName) || studentId, course,
        text(record.subCourse) || null, branch, date, statusCode, text(record.statusLabel) || statusLabels[statusCode],
        text(record.markingMethod) || 'Master Attendance Import', text(record.verifiedBy) || null,
        text(record.remarks) || null, text(record.masterCourse) || null, text(record.batch) || null,
        text(record.courseDuration) || null, text(record.syllabusCompleted) || null,
        text(record.modeOfClass) || null, text(record.studentStatus) || null, text(record.placementStatus) || null,
      ]);
    }
    let imported = 0;
    for (let start = 0; start < validRows.length; start += 250) {
      const batch = validRows.slice(start, start + 250);
      const tuple = '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'Master Attendance Database\')';
      const valueSql = Array(batch.length).fill(tuple).join(',');
      const values = batch.flat();
      const [result] = await connection.execute(`INSERT INTO trainer_attendance_records (
        attendance_hash, student_id, student_name, main_course, sub_course, branch, attendance_date,
        status_code, attendance_status, marking_method, verified, verified_by, remarks,
        master_course, batch_name, course_duration, syllabus_completed, mode_of_class,
        student_status, placement_status, imported_from
      ) VALUES ${valueSql}
      ON DUPLICATE KEY UPDATE student_name=VALUES(student_name), main_course=VALUES(main_course),
        sub_course=VALUES(sub_course), status_code=VALUES(status_code), attendance_status=VALUES(attendance_status),
        marking_method=VALUES(marking_method), verified=1, verified_by=VALUES(verified_by), remarks=VALUES(remarks),
        master_course=VALUES(master_course), batch_name=VALUES(batch_name), course_duration=VALUES(course_duration),
        syllabus_completed=VALUES(syllabus_completed), mode_of_class=VALUES(mode_of_class),
        student_status=VALUES(student_status), placement_status=VALUES(placement_status), imported_from=VALUES(imported_from)`, values);
      imported += Number(result.affectedRows || 0);
    }
    return imported;
  });
}

module.exports = { countPresentByStudent, ensureTable, identity, importRecords, listMonth, saveMarks, statusLabels };
