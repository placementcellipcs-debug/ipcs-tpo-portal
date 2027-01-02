const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mysqlPool = require('./mysqlPool');

const text = value => String(value ?? '').normalize('NFKC').trim();
const normalized = value => text(value).toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
const compact = value => normalized(value).replace(/[^a-z0-9]/g, '');
const hashStudentPortalPassword = password => bcrypt.hash(String(password ?? ''), 10);
const DIRECTORY_ROWS_CACHE_TTL_MS = 15000;
let directoryRowsCache = null;
let directoryRowsCacheExpiresAt = 0;
let directoryRowsCachePromise = null;
let directoryRowsCacheGeneration = 0;

function invalidateDirectoryRowsCache() {
  directoryRowsCacheGeneration += 1;
  directoryRowsCache = null;
  directoryRowsCacheExpiresAt = 0;
  directoryRowsCachePromise = null;
}

function parseJson(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return {}; }
}

function sourceFields(row) {
  const data = parseJson(row.row_data_json);
  const fields = data.fields && typeof data.fields === 'object' ? data.fields : {};
  return Object.fromEntries(Object.entries(fields).filter(([key]) => !/password|secret|token/i.test(key)));
}

function putField(fields, aliases, value) {
  const wanted = new Set(aliases.map(compact));
  const existing = Object.keys(fields).find(key => wanted.has(compact(key)));
  fields[existing || aliases[0]] = value ?? '';
}

function putFieldIfMissing(fields, aliases, value) {
  const wanted = new Set(aliases.map(compact));
  if (!Object.keys(fields).some(key => wanted.has(compact(key)))) putField(fields, aliases, value);
}

function rowFromFields(fields, rowNumber, studentId = '') {
  const headerValues = Object.keys(fields);
  const row = {
    rowNumber: Number(rowNumber) || 2,
    studentId,
    _worksheet: { headerValues },
    _rawData: headerValues.map(header => fields[header] == null ? '' : String(fields[header])),
    get: header => fields[header] == null ? '' : String(fields[header]),
    toObject: () => ({ ...fields }),
  };
  return row;
}

function profileFields(row) {
  const metadata = parseJson(row.metadata);
  const fields = { ...(metadata.fields || {}) };
  // The source-cell values in metadata remain the directory display values.
  // Normalized columns are fallbacks only; writing their trimmed/normalized
  // forms over source text would silently lose spaces and original casing.
  putFieldIfMissing(fields, ['Name', 'Student Name'], row.full_name);
  putFieldIfMissing(fields, ['Mail ID', 'Email'], row.personal_email || row.email);
  putFieldIfMissing(fields, ['Phone No.', 'Contact Number', 'Phone'], row.profile_phone || row.user_phone);
  putFieldIfMissing(fields, ['IPCS Roll Number', 'Roll Number', 'Roll No'], row.roll_number);
  putFieldIfMissing(fields, ['Course', 'Program'], row.course_name);
  putFieldIfMissing(fields, ['Branch', 'Sitting Branch'], row.branch_name);
  putFieldIfMissing(fields, ['Profile Photo', 'Photo'], row.profile_photo_url || '');
  putFieldIfMissing(fields, ['Resume', 'Resume Link'], row.resume_url || '');
  putFieldIfMissing(fields, ['Status'], row.student_status || 'active');
  return { fields, metadata };
}

function trackerFields(row) {
  const fields = { ...(parseJson(row.metadata).fields || {}) };
  putField(fields, ['Timestamp', 'Date'], row.occurred_at || '');
  putField(fields, ['Student Name', 'Name'], row.student_name || '');
  putField(fields, ['Roll Number', 'IPCS Roll Number', 'Roll No'], row.roll_number || '');
  putField(fields, ['Job ID', 'Job Code'], row.job_code || '');
  putField(fields, ['Company Name', 'Company'], row.company_name || '');
  putField(fields, ['Position', 'Role'], row.position_title || '');
  putField(fields, ['Status'], row.status || '');
  return fields;
}

function applicationFields(row, history) {
  const metadata = parseJson(row.metadata);
  const fields = { ...(metadata.studentSourceFields || {}), ...(metadata.openingSourceFields || {}) };
  putField(fields, ['Timestamp', 'Date'], row.applied_at || '');
  putField(fields, ['Student Name', 'Name'], row.student_name || '');
  putField(fields, ['Contact', 'Phone'], row.student_phone || '');
  putField(fields, ['Mail ID', 'Email'], row.student_email || '');
  putField(fields, ['Roll Number', 'IPCS Roll Number', 'Roll No'], row.roll_number || '');
  putField(fields, ['Course', 'Program'], row.course_name || '');
  putField(fields, ['Branch', 'Sitting Branch'], row.branch_name || '');
  putField(fields, ['Job ID', 'Job Code'], row.job_code || '');
  putField(fields, ['Company Name', 'Company'], row.company_name || '');
  putField(fields, ['Position', 'Role'], row.position_title || '');
  putField(fields, ['Status'], row.status || 'Applied');
  putField(fields, ['Remarks'], history.at(-1)?.note || '');
  putField(fields, ['Status History'], JSON.stringify(history.map(item => ({
    status: item.new_status,
    changedAt: item.occurred_at,
    changedBy: item.changed_by || 'Placement team',
    remarks: item.note || '',
  }))));
  return fields;
}

async function loadDirectoryRows({ connection: suppliedConnection = null, skipCache = false } = {}) {
  if (!suppliedConnection && !skipCache && directoryRowsCache && directoryRowsCacheExpiresAt > Date.now()) return directoryRowsCache;
  if (!suppliedConnection && !skipCache && directoryRowsCachePromise) return directoryRowsCachePromise;
  if (!suppliedConnection && !skipCache) {
    const generation = directoryRowsCacheGeneration;
    const pendingLoad = loadDirectoryRows({ skipCache: true });
    directoryRowsCachePromise = pendingLoad;
    try {
      const result = await pendingLoad;
      if (generation === directoryRowsCacheGeneration) {
        directoryRowsCache = result;
        directoryRowsCacheExpiresAt = Date.now() + DIRECTORY_ROWS_CACHE_TTL_MS;
      }
      return result;
    } finally {
      if (directoryRowsCachePromise === pendingLoad) directoryRowsCachePromise = null;
    }
  }
  const ownsConnection = !suppliedConnection;
  const connection = suppliedConnection || await mysqlPool.getPool().getConnection();
  try {
    const [profileRows] = await connection.execute(
      `SELECT sp.id AS student_id, sp.user_id, sp.roll_number, sp.personal_email,
              sp.phone AS profile_phone, sp.resume_url, sp.profile_photo_url,
              sp.status AS student_status, sp.metadata, u.email, u.full_name, u.created_at AS account_created_at,
              u.phone AS user_phone, c.name AS course_name, b.name AS branch_name
       FROM student_profiles sp
       LEFT JOIN users u ON u.id = sp.user_id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN branches b ON b.id = sp.branch_id
       ORDER BY COALESCE(b.name, ''), COALESCE(c.name, ''), u.full_name, sp.roll_number`,
    );
    const students = profileRows.map((record, index) => {
      const { fields, metadata } = profileFields(record);
      const student = rowFromFields(fields, Number(metadata.sourceRow) || index + 2, record.student_id);
      student.accountCreatedAt = record.account_created_at || '';
      return student;
    });

    const profileSourceRows = new Set(profileRows.map(record => Number(parseJson(record.metadata).sourceRow)).filter(Number.isInteger));
    const [sourceRows] = await connection.execute(
      `SELECT sheet_row_number, row_data_json
       FROM source_sheet_records
       WHERE source_key = 'shared_student_data' AND tab_name = 'Data'
       ORDER BY sheet_row_number`,
    );
    const [sourceOverrides] = await connection.execute(
      `SELECT source_row_number, fields_json
       FROM student_directory_source_overrides
       WHERE source_key = 'shared_student_data' AND source_tab = 'Data'`,
    );
    const overridesByRow = new Map(sourceOverrides.map(row => [Number(row.source_row_number), parseJson(row.fields_json)]));
    sourceRows.forEach(sourceRow => {
      const rowNumber = Number(sourceRow.sheet_row_number);
      if (profileSourceRows.has(rowNumber)) return;
      const fields = { ...sourceFields(sourceRow), ...(overridesByRow.get(rowNumber) || {}) };
      const row = rowFromFields(fields, rowNumber, `SOURCE-ROW-${rowNumber}`);
      row.sourceRecordOnly = true;
      students.push(row);
    });

    const [trackerRows] = await connection.execute(
      `SELECT id, source_tab, source_row_number, student_id, roll_number, student_name,
              job_code, company_name, position_title, status, occurred_at, metadata
       FROM placement_tracker_records
       WHERE source_key = 'shared_placement'
         AND source_tab IN ('Opening_Applied', 'TPO_Log')
         AND LOWER(COALESCE(status, '')) <> 'deleted'
         AND (source_tab <> 'Opening_Applied' OR NOT EXISTS (
           SELECT 1 FROM job_applications legacy
           WHERE legacy.source = 'legacy_opening_applied'
             AND legacy.student_id = placement_tracker_records.student_id
             AND legacy.vacancy_id = placement_tracker_records.vacancy_id
         ))
       ORDER BY occurred_at, source_row_number`,
    );
    const applications = trackerRows
      .filter(row => row.source_tab === 'Opening_Applied')
      .map(row => rowFromFields(trackerFields(row), row.source_row_number));
    const tpoLogs = trackerRows
      .filter(row => row.source_tab === 'TPO_Log')
      .map(row => rowFromFields(trackerFields(row), row.source_row_number));

    const [applicationRows] = await connection.execute(
      `SELECT ja.id, ja.status, ja.applied_at, ja.metadata, sp.roll_number,
              sp.personal_email AS student_email, sp.phone AS student_phone,
              u.full_name AS student_name, c.name AS course_name, b.name AS branch_name,
              v.job_code, v.company_name, v.title AS position_title
       FROM job_applications ja
       JOIN student_profiles sp ON sp.id = ja.student_id
       LEFT JOIN users u ON u.id = sp.user_id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN branches b ON b.id = sp.branch_id
       JOIN vacancies v ON v.id = ja.vacancy_id
       WHERE LOWER(COALESCE(ja.status, '')) <> 'deleted'
       ORDER BY ja.applied_at, ja.id`,
    );
    const applicationIds = applicationRows.map(row => row.id);
    const [historyRows] = applicationIds.length ? await connection.query(
      `SELECT h.application_id, h.new_status, h.note, h.occurred_at,
              COALESCE(actor.full_name, JSON_UNQUOTE(JSON_EXTRACT(h.metadata, '$.changedBy'))) AS changed_by
       FROM application_status_history h
       LEFT JOIN users actor ON actor.id = h.actor_user_id
       WHERE h.application_id IN (${applicationIds.map(() => '?').join(',')})
       ORDER BY h.application_id, h.occurred_at, h.history_sequence`,
      applicationIds,
    ) : [[]];
    const historyByApplication = new Map();
    for (const history of historyRows) {
      const events = historyByApplication.get(history.application_id) || [];
      events.push(history);
      historyByApplication.set(history.application_id, events);
    }
    for (const row of applicationRows) {
      applications.push(rowFromFields(
        applicationFields(row, historyByApplication.get(row.id) || []),
        1000000 + applications.length,
      ));
    }
    return { students, applications, tpoLogs };
  } finally {
    if (ownsConnection) connection.release();
  }
}

async function lookupStudent({ email = '', phone = '', connection: suppliedConnection = null } = {}) {
  const emailKey = normalized(email);
  const phoneDigits = String(phone || '').replace(/\D/g, '');
  const ownsConnection = !suppliedConnection;
  const connection = suppliedConnection || await mysqlPool.getPool().getConnection();
  try {
    const params = emailKey ? [emailKey] : [phoneDigits.slice(-10)];
    const where = emailKey
      ? 'LOWER(TRIM(COALESCE(sp.personal_email, u.email, \'\'))) = ?'
      : 'RIGHT(REGEXP_REPLACE(COALESCE(sp.phone, u.phone, \'\'), \'[^0-9]\', \'\'), 10) = ?';
    const [rows] = await connection.execute(
      `SELECT sp.id AS student_id, sp.roll_number, sp.personal_email,
              sp.phone AS profile_phone, sp.metadata, u.email, u.full_name,
              u.phone AS user_phone, c.name AS course_name, b.name AS branch_name
       FROM student_profiles sp
       LEFT JOIN users u ON u.id = sp.user_id
       LEFT JOIN courses c ON c.id = sp.course_id
       LEFT JOIN branches b ON b.id = sp.branch_id
       WHERE ${where} ORDER BY u.full_name, sp.roll_number LIMIT 25`,
      params,
    );
    return rows.map(row => {
      const fields = profileFields(row).fields;
      return {
        studentId: row.student_id,
        name: text(row.full_name),
        email: text(row.personal_email || row.email),
        phone: text(row.profile_phone || row.user_phone),
        roll: text(row.roll_number),
        course: text(row.course_name),
        branch: text(row.branch_name),
        fields,
      };
    });
  } finally {
    if (ownsConnection) connection.release();
  }
}

async function findStudent({ studentId = '', rowNumber = 0, connection: suppliedConnection = null, forUpdate = false } = {}) {
  const ownsConnection = !suppliedConnection;
  const connection = suppliedConnection || await mysqlPool.getPool().getConnection();
  try {
    const [rows] = studentId
      ? await connection.execute(
        `SELECT sp.id AS student_id, sp.user_id, sp.roll_number, sp.normalized_roll_number,
                sp.personal_email, sp.phone AS profile_phone, sp.resume_url, sp.profile_photo_url,
                sp.course_id, sp.branch_id, sp.status AS student_status, sp.metadata,
                u.email, u.full_name, u.phone AS user_phone,
                c.name AS course_name, b.name AS branch_name
         FROM student_profiles sp
         LEFT JOIN users u ON u.id = sp.user_id
         LEFT JOIN courses c ON c.id = sp.course_id
         LEFT JOIN branches b ON b.id = sp.branch_id
         WHERE sp.id = ? LIMIT 1${forUpdate ? ' FOR UPDATE' : ''}`, [studentId],
      )
      : await connection.execute(
        `SELECT sp.id AS student_id, sp.user_id, sp.roll_number, sp.normalized_roll_number,
                sp.personal_email, sp.phone AS profile_phone, sp.resume_url, sp.profile_photo_url,
                sp.course_id, sp.branch_id, sp.status AS student_status, sp.metadata,
                u.email, u.full_name, u.phone AS user_phone,
                c.name AS course_name, b.name AS branch_name
         FROM student_profiles sp
         LEFT JOIN users u ON u.id = sp.user_id
         LEFT JOIN courses c ON c.id = sp.course_id
         LEFT JOIN branches b ON b.id = sp.branch_id
         WHERE CAST(JSON_UNQUOTE(JSON_EXTRACT(sp.metadata, '$.sourceRow')) AS UNSIGNED) = ?
         LIMIT 2${forUpdate ? ' FOR UPDATE' : ''}`, [Number(rowNumber)],
      );
    if (rows.length > 1) {
      const error = new Error('More than one student profile matches this legacy record number. Refresh and select the student again.');
      error.status = 409;
      throw error;
    }
    if (!rows.length) return null;
    const row = rows[0];
    const { fields, metadata } = profileFields(row);
    return { ...row, fields, profileMetadata: metadata };
  } finally {
    if (ownsConnection) connection.release();
  }
}

async function updateStudentAccess({ studentId = '', rowNumber = 0, actor = {}, updates = {}, requestId = '' }) {
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await connection.beginTransaction();
    const row = await findStudent({ studentId, rowNumber, connection });
    if (!row) {
      const error = new Error('The student could not be found in the shared database. Refresh the directory and try again.');
      error.status = 404;
      throw error;
    }
    if (String(row.student_status || '').toLowerCase() === 'inactive') {
      const error = new Error('This student profile is inactive and cannot be updated here.');
      error.status = 409;
      throw error;
    }

    const nextFields = { ...row.fields };
    for (const [aliases, value] of updates) putField(nextFields, aliases, value);
    await connection.execute(
      'UPDATE student_profiles SET metadata = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
      [JSON.stringify({ ...row.profileMetadata, fields: nextFields }), row.student_id],
    );
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, (SELECT id FROM users WHERE normalized_email = ? LIMIT 1), 'student_access.updated',
               'student_profile', ?, UTC_TIMESTAMP(), ?, ?)`,
      [
        crypto.randomUUID(), normalized(actor.email), row.student_id, text(requestId) || null,
        JSON.stringify({ fields: updates.map(([aliases]) => aliases[0]), source: 'tpo_student_directory' }),
      ],
    );
    await connection.commit();
    invalidateDirectoryRowsCache();
    return {
      studentId: row.student_id,
      vacancyAccess: text(nextFields[Object.keys(nextFields).find(key => compact(key) === 'vacancyopen') || 'Vacancy Open']),
    };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

async function resetStudentPassword({ studentId = '', rowNumber = 0, actor = {}, password, requestId = '' }) {
  const normalizedPassword = String(password || '');
  if (!normalizedPassword || Buffer.byteLength(normalizedPassword, 'utf8') > 72) {
    const error = new Error('The temporary password is invalid.');
    error.status = 400;
    throw error;
  }
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await connection.beginTransaction();
    const row = await findStudent({ studentId, rowNumber, connection, forUpdate: true });
    if (!row || !row.user_id) {
      const error = new Error('This student does not have a linked portal login account.');
      error.status = 404;
      throw error;
    }
    if (String(row.student_status || '').toLowerCase() === 'inactive') {
      const error = new Error('This student profile is inactive and cannot be reset here.');
      error.status = 409;
      throw error;
    }

    // Student Portal authentication uses bcrypt hashes for both the MySQL
    // account and the legacy Data.Password credential.
    const passwordHash = await hashStudentPortalPassword(normalizedPassword);
    const nextSessionVersion = crypto.randomBytes(24).toString('hex');
    const [accountUpdate] = await connection.execute(
      'UPDATE users SET password_hash = ?, session_version = ? WHERE id = ? AND LOWER(role) = \'student\'',
      [passwordHash, nextSessionVersion, row.user_id],
    );
    if (accountUpdate.affectedRows !== 1) {
      const error = new Error('This student does not have an active portal login account.');
      error.status = 404;
      throw error;
    }
    await connection.execute(
      `UPDATE student_password_reset_tokens
          SET status = 'used', used_at = UTC_TIMESTAMP(6)
        WHERE user_id = ? AND status = 'pending'`,
      [row.user_id],
    );

    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, (SELECT id FROM users WHERE normalized_email = ? LIMIT 1), 'student_password.reset_by_tpo',
               'student_profile', ?, UTC_TIMESTAMP(), ?, JSON_OBJECT('source', 'tpo_student_directory'))`,
      [crypto.randomUUID(), normalized(actor.email), row.student_id, text(requestId) || null],
    );
    await connection.commit();
    invalidateDirectoryRowsCache();
    return { studentId: row.student_id };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

async function updateStudentProfileFields({ rowNumber = 0, studentId = '', actor = {}, changes = {}, requestId = '', connection: suppliedConnection = null, forUpdate = false }) {
  const ownsConnection = !suppliedConnection;
  const connection = suppliedConnection || await mysqlPool.getPool().getConnection();
  try {
    if (ownsConnection) await connection.beginTransaction();
    const row = await findStudent({ studentId, rowNumber, connection, forUpdate });
    if (!row) {
      const error = new Error('The student could not be found in the shared MySQL directory. Refresh the student directory and try again.');
      error.status = 404;
      throw error;
    }

    const nextFields = { ...row.fields };
    const changedEntries = Object.entries(changes || {});
    const valueFor = aliases => {
      const wanted = new Set(aliases.map(compact));
      const entry = changedEntries.find(([header]) => wanted.has(compact(header)));
      return entry ? text(entry[1]) : undefined;
    };
    for (const [header, value] of changedEntries) {
      const fieldKey = compact(header);
      const aliases = fieldKey === 'name' || fieldKey === 'studentname' || fieldKey === 'nameofstudent' ? ['Name', 'Student Name']
        : ['mailid', 'email', 'emailid', 'studentemail'].includes(fieldKey) ? ['Mail ID', 'Email', 'Email ID', 'Student Email']
          : ['contactnumber', 'phoneno', 'phone', 'phonenumber', 'mobilenumber', 'studentphone'].includes(fieldKey) ? ['Contact Number', 'Phone No.', 'Phone', 'Phone Number', 'Mobile Number', 'Student Phone']
            : ['ipcsrollnumber', 'rollnumber', 'rollno', 'roll'].includes(fieldKey) ? ['IPCS Roll Number', 'Roll Number', 'Roll No']
              : fieldKey === 'course' || fieldKey === 'program' ? ['Course', 'Program']
                : fieldKey === 'branch' || fieldKey === 'sittingbranch' ? ['Branch', 'Sitting Branch']
                  : fieldKey === 'resume' || fieldKey === 'resumelink' ? ['Resume', 'Resume Link']
                    : fieldKey === 'profilephoto' || fieldKey === 'photo' ? ['Profile Photo', 'Photo']
                      : [header];
      putField(nextFields, aliases, value);
    }

    let courseId = row.course_id || null;
    const courseName = valueFor(['Course', 'Program']);
    if (courseName !== undefined) {
      if (!courseName) {
        const error = new Error('A student must remain assigned to a course in the MySQL directory. Choose an existing course.');
        error.status = 409;
        throw error;
      }
      const [courses] = await connection.execute('SELECT id FROM courses WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1', [courseName]);
      if (!courses.length) {
        const error = new Error(`The course “${courseName}” does not exist in MySQL. Choose an existing course.`);
        error.status = 409;
        throw error;
      }
      courseId = courses[0].id;
    }

    let branchId = row.branch_id || null;
    const branchName = valueFor(['Branch', 'Sitting Branch']);
    if (branchName !== undefined) {
      if (!branchName) {
        const error = new Error('A student must remain assigned to a branch in the MySQL directory. Choose an existing branch.');
        error.status = 409;
        throw error;
      }
      const [branches] = await connection.execute('SELECT id FROM branches WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1', [branchName]);
      if (!branches.length) {
        const error = new Error(`The branch “${branchName}” does not exist in MySQL. Choose an existing branch.`);
        error.status = 409;
        throw error;
      }
      branchId = branches[0].id;
    }

    const nextName = valueFor(['Name', 'Student Name', 'Name of Student']);
    const nextEmail = valueFor(['Mail ID', 'Email', 'Email ID', 'Student Email']);
    const nextPhone = valueFor(['Contact Number', 'Phone No.', 'Phone', 'Phone Number', 'Mobile Number', 'Student Phone']);
    const nextRoll = valueFor(['IPCS Roll Number', 'Roll Number', 'Roll No', 'Roll']);
    const nextResume = valueFor(['Resume', 'Resume Link']);
    const nextPhoto = valueFor(['Profile Photo', 'Photo']);
    const rollNumber = nextRoll === undefined ? row.roll_number : nextRoll;
    const personalEmail = nextEmail === undefined ? row.personal_email : nextEmail;
    const phone = nextPhone === undefined ? row.profile_phone : nextPhone;
    const resumeUrl = nextResume === undefined ? row.resume_url : nextResume;
    const profilePhotoUrl = nextPhoto === undefined ? row.profile_photo_url : nextPhoto;

    await connection.execute(
      `UPDATE student_profiles
       SET roll_number = ?, normalized_roll_number = ?, personal_email = ?, phone = ?,
           resume_url = ?, profile_photo_url = ?, course_id = ?, branch_id = ?,
           metadata = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [rollNumber, compact(rollNumber), personalEmail || null, phone || null, resumeUrl || null,
        profilePhotoUrl || null, courseId, branchId, JSON.stringify({ ...row.profileMetadata, fields: nextFields }), row.student_id],
    );
    if (nextName !== undefined && row.user_id) {
      await connection.execute('UPDATE users SET full_name = ? WHERE id = ?', [nextName, row.user_id]);
    }
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, (SELECT id FROM users WHERE normalized_email = ? LIMIT 1), 'student_profile.details.approved',
               'student_profile', ?, UTC_TIMESTAMP(), ?, ?)`,
      [crypto.randomUUID(), normalized(actor.email), row.student_id, text(requestId) || null,
        JSON.stringify({ changedFields: changedEntries.map(([header]) => header), source: 'tpo_student_directory_approval' })],
    );
    if (ownsConnection) {
      await connection.commit();
      invalidateDirectoryRowsCache();
    }
    return { studentId: row.student_id, fields: nextFields };
  } catch (error) {
    if (ownsConnection) await connection.rollback().catch(() => {});
    throw error;
  } finally {
    if (ownsConnection) connection.release();
  }
}

async function updateDirectoryFields({ studentId = '', rowNumber = 0, actor = {}, changes = {}, requestId = '' }) {
  const id = text(studentId);
  const sourceRow = Number(rowNumber) || Number(id.match(/^SOURCE-ROW-(\d+)$/i)?.[1]) || 0;
  if (!sourceRow) {
    return updateStudentProfileFields({ studentId: id, actor, changes, requestId });
  }
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [records] = await connection.execute(
      `SELECT row_data_json FROM source_sheet_records
       WHERE source_key = 'shared_student_data' AND tab_name = 'Data' AND sheet_row_number = ?
       LIMIT 1 FOR UPDATE`, [sourceRow],
    );
    if (!records.length) {
      const error = new Error('The student row could not be found in the shared MySQL directory.');
      error.status = 404;
      throw error;
    }
    const [overrides] = await connection.execute(
      `SELECT fields_json FROM student_directory_source_overrides
       WHERE source_key = 'shared_student_data' AND source_tab = 'Data' AND source_row_number = ? FOR UPDATE`, [sourceRow],
    );
    const currentFields = { ...sourceFields(records[0]), ...(overrides.length ? parseJson(overrides[0].fields_json) : {}) };
    const nextFields = { ...currentFields, ...changes };
    const [actorRows] = await connection.execute('SELECT id FROM users WHERE normalized_email = ? LIMIT 1', [normalized(actor.email)]);
    await connection.execute(
      `INSERT INTO student_directory_source_overrides
        (source_key, source_tab, source_row_number, fields_json, updated_by_user_id)
       VALUES ('shared_student_data', 'Data', ?, ?, ?)
       ON DUPLICATE KEY UPDATE fields_json = VALUES(fields_json), updated_by_user_id = VALUES(updated_by_user_id), updated_at = UTC_TIMESTAMP()`,
      [sourceRow, JSON.stringify(nextFields), actorRows[0]?.id || null],
    );
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, ?, 'student_profile.academics.updated', 'student_source_row', ?, UTC_TIMESTAMP(), ?, ?)`,
      [crypto.randomUUID(), actorRows[0]?.id || null, String(sourceRow), text(requestId) || null,
        JSON.stringify({ changedFields: Object.keys(changes), source: 'trainer_academics' })],
    );
    await connection.commit();
    invalidateDirectoryRowsCache();
    return { studentId: id, rowNumber: sourceRow, fields: nextFields };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

function requestShape(row) {
  const json = value => {
    if (value && typeof value === 'object') return value;
    try { return JSON.parse(value || '{}'); } catch { return {}; }
  };
  return {
    requestId: row.request_id,
    status: row.status,
    requestedAt: row.requested_at,
    requestedByName: row.requested_by_name,
    requestedByEmail: row.requested_by_email,
    requestedByRole: row.requested_by_role || '',
    studentRowNumber: Number(row.source_row_number),
    studentRollNumber: row.student_roll_number || '',
    studentName: row.student_name,
    studentBranch: row.student_branch || '',
    changeSummary: row.change_summary,
    originalData: json(row.original_data_json),
    proposedData: json(row.proposed_data_json),
    reviewedByName: row.reviewed_by_name || '',
    reviewedByEmail: row.reviewed_by_email || '',
    reviewedAt: row.reviewed_at || '',
    decisionNotes: row.decision_notes || '',
    executionMessage: row.execution_message || '',
    rowNumber: Number(row.source_row_number),
  };
}

async function createStudentEditRequest({ sourceRowNumber, requester, studentRollNumber = '', studentName, studentBranch = '', changeSummary, originalData, proposedData }) {
  const connection = await mysqlPool.getPool().getConnection();
  const requestId = `STU-EDIT-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  try {
    await connection.beginTransaction();
    const student = await findStudent({ rowNumber: sourceRowNumber, connection, forUpdate: true });
    const [sourceRows] = student ? [[]] : await connection.execute(
      `SELECT sheet_row_number FROM source_sheet_records
       WHERE source_key = 'shared_student_data' AND tab_name = 'Data' AND sheet_row_number = ? LIMIT 1 FOR UPDATE`,
      [Number(sourceRowNumber)],
    );
    if (!student && !sourceRows.length) {
      const error = new Error('The selected student no longer exists in the shared database. Reload the directory and try again.');
      error.status = 404;
      throw error;
    }
    const requesterEmail = normalized(requester?.email);
    const [users] = await connection.execute('SELECT id FROM users WHERE normalized_email = ? LIMIT 1', [requesterEmail]);
    if (!users.length) {
      const error = new Error('Your staff account is not linked to the shared database yet. Contact the portal administrator.');
      error.status = 409;
      throw error;
    }
    const [pending] = await connection.execute(
      `SELECT request_id FROM student_profile_change_requests
       WHERE LOWER(status) IN ('pending', 'processing')
         AND ((student_profile_id = ? AND ? IS NOT NULL)
           OR (student_profile_id IS NULL AND source_row_number = ?))
       LIMIT 1`,
      [student?.student_id || null, student?.student_id || null, Number(sourceRowNumber)],
    );
    if (pending.length) {
      const error = new Error('This student already has a pending detail change request. Gifty must review it before another one is submitted.');
      error.status = 409;
      throw error;
    }
    await connection.execute(
      `INSERT INTO student_profile_change_requests
        (request_id, student_profile_id, source_row_number, student_roll_number, student_name, student_branch,
         requested_by_user_id, requested_by_name, requested_by_email, requested_by_role, change_summary,
         original_data_json, proposed_data_json, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [requestId, student?.student_id || null, Number(sourceRowNumber), text(studentRollNumber).slice(0, 160) || null,
        text(studentName).slice(0, 200), text(studentBranch).slice(0, 160) || null, users[0].id,
        text(requester?.name).slice(0, 160), text(requester?.email).slice(0, 254), text(requester?.role).slice(0, 100),
        text(changeSummary).slice(0, 500), JSON.stringify(originalData || {}), JSON.stringify(proposedData || {})],
    );
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, ?, 'student_profile.details.requested', 'student_profile', ?, UTC_TIMESTAMP(), ?, ?)`,
      [crypto.randomUUID(), users[0].id, student?.student_id || `source-row:${Number(sourceRowNumber)}`, requestId,
        JSON.stringify({ changedFields: Object.keys(proposedData || {}), studentRowNumber: Number(sourceRowNumber) })],
    );
    await connection.commit();
    return { requestId, status: 'Pending' };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

async function listStudentEditRequests(status = '') {
  const filter = text(status);
  const params = [];
  let where = '';
  if (filter && filter.toLowerCase() !== 'all') {
    where = 'WHERE LOWER(r.status) = LOWER(?)';
    params.push(filter);
  }
  const [rows] = await mysqlPool.query(
    `SELECT r.* FROM student_profile_change_requests r ${where}
     ORDER BY r.requested_at DESC, r.request_id DESC LIMIT 1000`, params,
  );
  return rows.map(requestShape);
}

async function reviewStudentEditRequest({ requestId, decision, reviewer, decisionNotes = '' }) {
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await connection.beginTransaction();
    const [requests] = await connection.execute(
      'SELECT * FROM student_profile_change_requests WHERE request_id = ? FOR UPDATE', [text(requestId)],
    );
    if (!requests.length) {
      const error = new Error('The student detail request was not found.');
      error.status = 404;
      throw error;
    }
    const request = requestShape(requests[0]);
    if (request.status.toLowerCase() !== 'pending') {
      const error = new Error(`This request is already ${request.status.toLowerCase() || 'processed'}.`);
      error.status = 409;
      throw error;
    }
    const reviewerEmail = normalized(reviewer?.email);
    const [reviewers] = await connection.execute('SELECT id FROM users WHERE normalized_email = ? LIMIT 1', [reviewerEmail]);
    if (!reviewers.length) {
      const error = new Error('The reviewer account is not linked to the shared database.');
      error.status = 409;
      throw error;
    }
    const reviewerId = reviewers[0].id;
    let notificationTitle;
    let notificationMessage;
    let executionMessage;
    if (decision === 'approve') {
      let currentFields;
      if (requests[0].student_profile_id) {
        const student = await findStudent({ studentId: requests[0].student_profile_id, connection, forUpdate: true });
        if (!student) {
          const error = new Error('The student record is missing from the shared database.');
          error.status = 409;
          throw error;
        }
        currentFields = student.fields;
      } else {
        const [sourceRows] = await connection.execute(
          `SELECT sheet_row_number, row_data_json
           FROM source_sheet_records
           WHERE source_key = 'shared_student_data' AND tab_name = 'Data' AND sheet_row_number = ?
           LIMIT 1 FOR UPDATE`,
          [request.studentRowNumber],
        );
        if (!sourceRows.length) {
          const error = new Error('The original student source record is missing from MySQL.');
          error.status = 409;
          throw error;
        }
        const [overrides] = await connection.execute(
          `SELECT fields_json FROM student_directory_source_overrides
           WHERE source_key = 'shared_student_data' AND source_tab = 'Data' AND source_row_number = ? FOR UPDATE`,
          [request.studentRowNumber],
        );
        currentFields = { ...sourceFields(sourceRows[0]), ...(overrides.length ? parseJson(overrides[0].fields_json) : {}) };
      }
      const currentByName = new Map(Object.entries(currentFields).map(([key, value]) => [compact(key), String(value ?? '')]));
      const conflictFields = Object.entries(request.proposedData).filter(([header, value]) => {
        const key = compact(header);
        const current = currentByName.get(key) ?? '';
        const original = String(request.originalData[header] ?? '');
        return current !== original && current !== String(value ?? '');
      }).map(([header]) => header);
      if (conflictFields.length) {
        const error = new Error(`The student record changed after this request was submitted (${conflictFields.join(', ')}). Reload and submit a fresh request.`);
        error.status = 409;
        throw error;
      }
      if (requests[0].student_profile_id) {
        await updateStudentProfileFields({
          studentId: requests[0].student_profile_id, actor: reviewer, changes: request.proposedData,
          requestId, connection,
        });
      } else {
        const nextFields = { ...currentFields, ...request.proposedData };
        await connection.execute(
          `INSERT INTO student_directory_source_overrides
            (source_key, source_tab, source_row_number, fields_json, updated_by_user_id)
           VALUES ('shared_student_data', 'Data', ?, ?, ?)
           ON DUPLICATE KEY UPDATE fields_json = VALUES(fields_json), updated_by_user_id = VALUES(updated_by_user_id), updated_at = UTC_TIMESTAMP()`,
          [request.studentRowNumber, JSON.stringify(nextFields), reviewerId],
        );
      }
      notificationTitle = 'Student detail edit approved';
      notificationMessage = `${request.changeSummary}. Gifty approved the changes.`;
      executionMessage = 'Student details updated successfully in MySQL.';
    } else {
      notificationTitle = 'Student detail edit rejected';
      notificationMessage = `${request.changeSummary}. Gifty rejected the changes${decisionNotes ? `: ${decisionNotes}` : '.'}`;
      executionMessage = 'No student details were changed.';
    }
    await connection.execute(
      `UPDATE student_profile_change_requests
       SET status = ?, reviewed_by_user_id = ?, reviewed_by_name = ?, reviewed_by_email = ?,
           reviewed_at = UTC_TIMESTAMP(), decision_notes = ?, execution_message = ?
       WHERE request_id = ?`,
      [decision === 'approve' ? 'Approved' : 'Rejected', reviewerId, text(reviewer?.name).slice(0, 160),
        reviewerEmail, text(decisionNotes).slice(0, 1000) || null, executionMessage, requestId],
    );
    if (requests[0].requested_by_user_id) {
      await connection.execute(
        `INSERT INTO portal_notifications (id, user_id, notification_type, title, message, data_json)
         VALUES (?, ?, 'student_profile_change_decision', ?, ?, ?)`,
        [crypto.randomUUID(), requests[0].requested_by_user_id, notificationTitle, notificationMessage,
          JSON.stringify({ requestId, decision: decision === 'approve' ? 'Approved' : 'Rejected', studentRowNumber: request.studentRowNumber })],
      );
    }
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, ?, ?, 'student_profile_change_request', ?, UTC_TIMESTAMP(), ?, ?)`,
      [crypto.randomUUID(), reviewerId, `student_profile.details.${decision === 'approve' ? 'approved' : 'rejected'}`,
        requestId, requestId, JSON.stringify({ studentProfileId: requests[0].student_profile_id, notes: text(decisionNotes).slice(0, 1000) })],
    );
    await connection.commit();
    invalidateDirectoryRowsCache();
    return { requestId, status: decision === 'approve' ? 'Approved' : 'Rejected', executionMessage };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

async function ensureAccountDeletionRequests(connection) {
  await connection.execute(`CREATE TABLE IF NOT EXISTS student_account_deletion_requests (
    request_id VARCHAR(80) NOT NULL PRIMARY KEY,
    student_profile_id VARCHAR(64) NULL,
    source_row_number INT NULL,
    student_roll_number VARCHAR(160) NULL,
    student_name VARCHAR(200) NOT NULL,
    student_branch VARCHAR(160) NULL,
    student_course VARCHAR(160) NULL,
    requested_by_user_id VARCHAR(64) NULL,
    requested_by_name VARCHAR(160) NULL,
    requested_by_email VARCHAR(254) NOT NULL,
    requested_by_role VARCHAR(100) NULL,
    reason VARCHAR(1000) NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'Pending',
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_by_user_id VARCHAR(64) NULL,
    reviewed_by_name VARCHAR(160) NULL,
    reviewed_by_email VARCHAR(254) NULL,
    reviewed_at TIMESTAMP NULL,
    decision_notes VARCHAR(1000) NULL,
    execution_message VARCHAR(1000) NULL,
    KEY idx_student_account_delete_status (status, requested_at),
    KEY idx_student_account_delete_profile (student_profile_id, source_row_number)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

function accountDeletionRequestShape(row) {
  return {
    requestId: row.request_id,
    status: row.status,
    requestedAt: row.requested_at,
    requestedByName: row.requested_by_name || '',
    requestedByEmail: row.requested_by_email || '',
    requestedByRole: row.requested_by_role || '',
    studentProfileId: row.student_profile_id || '',
    studentRowNumber: Number(row.source_row_number) || 0,
    studentRollNumber: row.student_roll_number || '',
    studentName: row.student_name || 'Student record',
    studentBranch: row.student_branch || '',
    studentCourse: row.student_course || '',
    reason: row.reason || '',
    reviewedByName: row.reviewed_by_name || '',
    reviewedByEmail: row.reviewed_by_email || '',
    reviewedAt: row.reviewed_at || '',
    decisionNotes: row.decision_notes || '',
    executionMessage: row.execution_message || '',
  };
}

function deletionField(fields, aliases) {
  const keys = new Set(aliases.map(compact));
  const match = Object.entries(fields || {}).find(([key]) => keys.has(compact(key)));
  return text(match?.[1]);
}

function studentCourseFamily(value) {
  const key = compact(value);
  if (key.includes('bms') || key.includes('cctv')) return 'bmscctv';
  if (key.includes('industrialautomation') || key.includes('automation') || key.includes('plc')) return 'industrialautomation';
  if (key.includes('embedded') || key.includes('iot')) return 'embeddediot';
  if (key.includes('digital') || key.includes('marketing') || key.includes('accdm')) return 'digitalmarketing';
  if (key.includes('informationtechnology') || key === 'it' || key.includes('python') || key.includes('data') || key.includes('software')) return 'informationtechnology';
  return key;
}

async function createStudentAccountDeletionRequest({ studentId = '', sourceRowNumber = 0, requester = {}, reason = '' }) {
  const connection = await mysqlPool.getPool().getConnection();
  const requestId = `STU-DELETE-${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  try {
    await ensureAccountDeletionRequests(connection);
    await connection.beginTransaction();
    const student = await findStudent({ studentId: String(studentId).startsWith('SOURCE-ROW-') ? '' : studentId, rowNumber: sourceRowNumber, connection, forUpdate: true });
    const [sourceRows] = student ? [[]] : await connection.execute(
      `SELECT sheet_row_number, row_data_json FROM source_sheet_records
       WHERE source_key = 'shared_student_data' AND tab_name = 'Data' AND sheet_row_number = ? LIMIT 1 FOR UPDATE`,
      [Number(sourceRowNumber)],
    );
    if (!student && !sourceRows.length) throw Object.assign(new Error('This student is no longer in the shared directory. Refresh the page and try again.'), { status: 404 });
    const fields = student ? student.fields : sourceFields(sourceRows[0]);
    const studentName = deletionField(fields, ['Student Name', 'Name']) || text(student?.full_name) || 'Student record';
    const studentRollNumber = deletionField(fields, ['IPCS Roll Number', 'Roll Number', 'Roll No']) || text(student?.roll_number);
    const studentBranch = deletionField(fields, ['Branch', 'Sitting Branch']) || text(student?.branch_name);
    const studentCourse = deletionField(fields, ['Course', 'Main Course', 'Program']) || text(student?.course_name);
    const requesterEmail = normalized(requester.email);
    const [users] = await connection.execute('SELECT id FROM users WHERE normalized_email = ? LIMIT 1', [requesterEmail]);
    if (!users.length) throw Object.assign(new Error('Your staff account is not linked to the shared database.'), { status: 409 });
    const [pending] = await connection.execute(
      `SELECT request_id FROM student_account_deletion_requests
       WHERE LOWER(status) = 'pending' AND ((student_profile_id = ? AND ? <> '') OR (student_profile_id IS NULL AND source_row_number = ?)) LIMIT 1`,
      [student?.student_id || '', student?.student_id || '', Number(sourceRowNumber)],
    );
    if (pending.length) throw Object.assign(new Error('A deletion request for this student is already waiting for Gifty.'), { status: 409 });
    await connection.execute(
      `INSERT INTO student_account_deletion_requests
       (request_id, student_profile_id, source_row_number, student_roll_number, student_name, student_branch, student_course,
        requested_by_user_id, requested_by_name, requested_by_email, requested_by_role, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`,
      [requestId, student?.student_id || null, Number(sourceRowNumber) || Number(student?.profileMetadata?.sourceRow) || null,
        studentRollNumber || null, studentName.slice(0, 200), studentBranch.slice(0, 160) || null, studentCourse.slice(0, 160) || null,
        users[0].id, text(requester.name).slice(0, 160) || null, requesterEmail, text(requester.role).slice(0, 100) || null,
        text(reason).slice(0, 1000) || null],
    );
    await connection.execute(
      `INSERT INTO portal_notifications (id, user_id, notification_type, title, message, data_json)
       SELECT ?, id, 'student_account_deletion_request', 'Student account deletion needs review', ?, ?
       FROM users WHERE normalized_email = ? LIMIT 1`,
      [crypto.randomUUID(), `${studentName} (${studentRollNumber || 'no roll number'}) was submitted for account deletion review by ${text(requester.name) || requesterEmail}.`, JSON.stringify({ requestId, studentName, studentRollNumber }), 'gifty@ipcsglobal.com'],
    );
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, ?, 'student_account.deletion_requested', 'student_profile', ?, UTC_TIMESTAMP(), ?, ?)`,
      [crypto.randomUUID(), users[0].id, student?.student_id || `source-row:${Number(sourceRowNumber)}`, requestId,
        JSON.stringify({ studentName, studentRollNumber, branch: studentBranch, course: studentCourse })],
    );
    await connection.commit();
    return { requestId, status: 'Pending' };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally { connection.release(); }
}

async function listStudentAccountDeletionRequests(status = '') {
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await ensureAccountDeletionRequests(connection);
    const filter = text(status);
    const [rows] = await connection.execute(
      `SELECT * FROM student_account_deletion_requests ${filter && filter.toLowerCase() !== 'all' ? 'WHERE LOWER(status) = LOWER(?)' : ''}
       ORDER BY requested_at DESC, request_id DESC LIMIT 1000`,
      filter && filter.toLowerCase() !== 'all' ? [filter] : [],
    );
    return rows.map(accountDeletionRequestShape);
  } finally { connection.release(); }
}

async function deleteSourceRowsForStudent(connection, rollNumber) {
  const roll = compact(rollNumber);
  if (!roll) return 0;
  const [rows] = await connection.execute('SELECT source_key, tab_name, sheet_row_number, row_data_json FROM source_sheet_records');
  const matches = rows.filter(row => {
    const fields = sourceFields(row);
    return Object.entries(fields).some(([key, value]) =>
      /^(ipcsrollnumber|rollnumber|rollno)$/.test(compact(key)) && compact(value) === roll);
  });
  for (const row of matches) {
    await connection.execute(
      'DELETE FROM student_directory_source_overrides WHERE source_key = ? AND source_tab = ? AND source_row_number = ?',
      [row.source_key, row.tab_name, row.sheet_row_number],
    );
    await connection.execute(
      'DELETE FROM source_sheet_records WHERE source_key = ? AND tab_name = ? AND sheet_row_number = ?',
      [row.source_key, row.tab_name, row.sheet_row_number],
    );
  }
  return matches.length;
}

async function deleteForeignKeyChildren(connection, parentTable, parentColumn, parentValue, visited = new Set()) {
  if (parentValue == null || parentValue === '') return;
  const relationKey = `${parentTable}.${parentColumn}:${String(parentValue)}`;
  if (visited.has(relationKey)) return;
  visited.add(relationKey);
  const [relations] = await connection.execute(
    `SELECT TABLE_NAME AS table_name, COLUMN_NAME AS column_name
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND REFERENCED_TABLE_NAME = ? AND REFERENCED_COLUMN_NAME = ?
       AND TABLE_NAME <> 'student_account_deletion_requests'`,
    [parentTable, parentColumn],
  );
  for (const relation of relations) {
    const table = String(relation.table_name || '');
    const column = String(relation.column_name || '');
    if (!/^[a-zA-Z0-9_]+$/.test(table) || !/^[a-zA-Z0-9_]+$/.test(column)) continue;
    const [primaryKeys] = await connection.execute(
      `SELECT COLUMN_NAME AS column_name FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY ORDINAL_POSITION`,
      [table],
    );
    if (primaryKeys.length === 1) {
      const primaryKey = String(primaryKeys[0].column_name || '');
      if (/^[a-zA-Z0-9_]+$/.test(primaryKey)) {
        const [children] = await connection.execute(`SELECT \`${primaryKey}\` AS child_id FROM \`${table}\` WHERE \`${column}\` = ?`, [parentValue]);
        for (const child of children) await deleteForeignKeyChildren(connection, table, primaryKey, child.child_id, visited);
      }
    }
    await connection.execute(`DELETE FROM \`${table}\` WHERE \`${column}\` = ?`, [parentValue]);
  }
}

async function importStudentReportDetails(records = []) {
  return mysqlPool.withTransaction(async transaction => {
      const [actors] = await transaction.execute('SELECT id FROM users WHERE normalized_email = ? LIMIT 1', ['gifty@ipcsglobal.com']);
      const importedByUserId = actors[0]?.id || null;
      const [sourceRows] = await transaction.execute(
        `SELECT sheet_row_number, row_data_json FROM source_sheet_records
         WHERE source_key = 'shared_student_data' AND tab_name = 'Data'`,
      );
      const sourceByRoll = new Map();
      const sourceByPhone = new Map();
      for (const sourceRow of sourceRows) {
        const fields = sourceFields(sourceRow);
        const roll = compact(deletionField(fields, ['IPCS Roll Number', 'Roll Number', 'Roll No']));
        const phone = deletionField(fields, ['Phone No.', 'Contact Number', 'Phone']).replace(/\D/g, '').slice(-10);
        const stored = { ...sourceRow, _fields: fields };
        if (roll) {
          const current = sourceByRoll.get(roll) || [];
          current.push(stored);
          sourceByRoll.set(roll, current);
        }
        if (phone.length === 10) {
          const current = sourceByPhone.get(phone) || [];
          current.push(stored);
          sourceByPhone.set(phone, current);
        }
      }
      let updated = 0;
      let unmatched = 0;
      let ambiguous = 0;
      for (const item of records) {
        const roll = compact(item?.roll);
        const phone = text(item?.phone).replace(/\D/g, '').slice(-10);
        if ((!roll && phone.length !== 10) || !text(item?.courseFamily)) { unmatched += 1; continue; }
        const profilesQuery = roll
          ? `SELECT sp.id, sp.metadata, c.name AS course_name, c.category AS course_category
             FROM student_profiles sp LEFT JOIN courses c ON c.id = sp.course_id
             WHERE REPLACE(LOWER(sp.normalized_roll_number), ' ', '') = ? FOR UPDATE`
          : `SELECT sp.id, sp.metadata, c.name AS course_name, c.category AS course_category
             FROM student_profiles sp LEFT JOIN users u ON u.id = sp.user_id LEFT JOIN courses c ON c.id = sp.course_id
             WHERE RIGHT(REGEXP_REPLACE(COALESCE(sp.phone, u.phone, ''), '[^0-9]', ''), 10) = ? FOR UPDATE`;
        let [profiles] = await transaction.execute(profilesQuery, [roll || phone]);
        if (roll && profiles.length === 0 && phone.length === 10) {
          const [phoneProfiles] = await transaction.execute(
            `SELECT sp.id, sp.metadata, c.name AS course_name, c.category AS course_category
             FROM student_profiles sp LEFT JOIN users u ON u.id = sp.user_id LEFT JOIN courses c ON c.id = sp.course_id
             WHERE RIGHT(REGEXP_REPLACE(COALESCE(sp.phone, u.phone, ''), '[^0-9]', ''), 10) = ? FOR UPDATE`, [phone],
          );
          profiles = phoneProfiles;
        }
        const targetFamily = studentCourseFamily(item.courseFamily);
        const matchingProfiles = profiles.filter(profile => studentCourseFamily(profile.course_category || '') === targetFamily
          || studentCourseFamily(profile.course_name || '') === targetFamily
          || studentCourseFamily(deletionField(parseJson(profile.metadata).fields || {}, ['Course', 'Program'])) === targetFamily);
        if (matchingProfiles.length > 1) { ambiguous += 1; continue; }
        const updates = {
          ...(text(item.roll) ? { 'IPCS Roll Number|Roll Number|Roll No': text(item.roll) } : {}),
          'Course|Program': text(item.courseFamily),
          'Branch|Sitting Branch': text(item.branch || 'Bangalore'),
          ...(text(item.joiningDate) ? { 'Joining Date|Date of Joining': text(item.joiningDate) } : {}),
        };
        if (matchingProfiles.length) {
          const metadata = parseJson(matchingProfiles[0].metadata);
          const fields = { ...(metadata.fields || {}) };
          for (const [aliases, value] of Object.entries(updates)) putField(fields, aliases.split('|'), value);
          await transaction.execute(
            `UPDATE student_profiles SET roll_number = COALESCE(NULLIF(?, ''), roll_number),
             normalized_roll_number = COALESCE(NULLIF(?, ''), normalized_roll_number), metadata = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
            [text(item.roll), roll, JSON.stringify({ ...metadata, fields }), matchingProfiles[0].id],
          );
          updated += 1;
          continue;
        }
        const rollCandidates = roll ? (sourceByRoll.get(roll) || []) : [];
        const sourceCandidates = rollCandidates.length ? rollCandidates : (sourceByPhone.get(phone) || []);
        const candidates = sourceCandidates.filter(sourceRow => studentCourseFamily(deletionField(sourceRow._fields, ['Course', 'Program'])) === targetFamily);
        if (candidates.length !== 1) { if (candidates.length > 1) ambiguous += 1; else unmatched += 1; continue; }
        const rowNumber = Number(candidates[0].sheet_row_number);
        const [overrides] = await transaction.execute(
          `SELECT fields_json FROM student_directory_source_overrides
           WHERE source_key = 'shared_student_data' AND source_tab = 'Data' AND source_row_number = ? FOR UPDATE`, [rowNumber],
        );
        const fields = { ...candidates[0]._fields, ...(overrides.length ? parseJson(overrides[0].fields_json) : {}) };
        for (const [aliases, value] of Object.entries(updates)) putField(fields, aliases.split('|'), value);
        await transaction.execute(
          `INSERT INTO student_directory_source_overrides (source_key, source_tab, source_row_number, fields_json, updated_by_user_id)
           VALUES ('shared_student_data', 'Data', ?, ?, ?)
           ON DUPLICATE KEY UPDATE fields_json = VALUES(fields_json), updated_by_user_id = VALUES(updated_by_user_id), updated_at = UTC_TIMESTAMP()`,
          [rowNumber, JSON.stringify(fields), importedByUserId],
        );
        updated += 1;
      }
      invalidateDirectoryRowsCache();
      return { updated, unmatched, ambiguous };
  });
}

async function reviewStudentAccountDeletionRequest({ requestId, decision, reviewer, decisionNotes = '' }) {
  const connection = await mysqlPool.getPool().getConnection();
  try {
    await ensureAccountDeletionRequests(connection);
    await connection.beginTransaction();
    const [requests] = await connection.execute('SELECT * FROM student_account_deletion_requests WHERE request_id = ? FOR UPDATE', [text(requestId)]);
    if (!requests.length) throw Object.assign(new Error('The student account deletion request was not found.'), { status: 404 });
    const request = accountDeletionRequestShape(requests[0]);
    if (request.status.toLowerCase() !== 'pending') throw Object.assign(new Error(`This request is already ${request.status.toLowerCase()}.`), { status: 409 });
    const reviewerEmail = normalized(reviewer?.email);
    if (reviewerEmail !== 'gifty@ipcsglobal.com') throw Object.assign(new Error('Only Gifty can review student account deletion requests.'), { status: 403 });
    const [reviewers] = await connection.execute('SELECT id FROM users WHERE normalized_email = ? LIMIT 1', [reviewerEmail]);
    if (!reviewers.length) throw Object.assign(new Error('Gifty’s account is not linked to the shared database.'), { status: 409 });
    let executionMessage = 'The student account and records were not changed.';
    if (decision === 'approve') {
      const student = request.studentProfileId
        ? await findStudent({ studentId: request.studentProfileId, connection, forUpdate: true })
        : null;
      if (request.studentProfileId && !student) throw Object.assign(new Error('The student profile is already missing. Refresh the request list before reviewing it.'), { status: 409 });
      const roll = request.studentRollNumber || text(student?.roll_number);
      const userId = student?.user_id || null;
      if (roll) {
        await connection.execute('DELETE FROM trainer_attendance_records WHERE student_id = ?', [roll]);
        await deleteSourceRowsForStudent(connection, roll);
      }
      if (request.studentRowNumber) {
        await connection.execute("DELETE FROM source_sheet_records WHERE source_key = 'shared_student_data' AND tab_name = 'Data' AND sheet_row_number = ?", [request.studentRowNumber]);
        await connection.execute("DELETE FROM student_directory_source_overrides WHERE source_key = 'shared_student_data' AND source_tab = 'Data' AND source_row_number = ?", [request.studentRowNumber]);
      }
      if (student) {
        await connection.execute('DELETE FROM student_profile_change_requests WHERE student_profile_id = ?', [student.student_id]);
        await connection.execute('DELETE FROM trainer_attendance_records WHERE student_id = ?', [student.student_id]);
        await connection.execute('DELETE FROM placement_tracker_records WHERE student_id = ? OR roll_number = ?', [student.student_id, roll || '']);
        await deleteForeignKeyChildren(connection, 'student_profiles', 'id', student.student_id);
        await connection.execute('DELETE FROM student_profiles WHERE id = ?', [student.student_id]);
      }
      if (userId) {
        await deleteForeignKeyChildren(connection, 'users', 'id', userId);
        await connection.execute('DELETE FROM users WHERE id = ?', [userId]);
      }
      executionMessage = 'Gifty approved the deletion. The student account, directory rows, placement records, and attendance rows were removed from MySQL.';
    }
    await connection.execute(
      `UPDATE student_account_deletion_requests SET status = ?, reviewed_by_user_id = ?, reviewed_by_name = ?, reviewed_by_email = ?,
       reviewed_at = UTC_TIMESTAMP(), decision_notes = ?, execution_message = ? WHERE request_id = ?`,
      [decision === 'approve' ? 'Approved' : 'Rejected', reviewers[0].id, text(reviewer?.name).slice(0, 160) || null,
        reviewerEmail, text(decisionNotes).slice(0, 1000) || null, executionMessage, requestId],
    );
    if (requests[0].requested_by_user_id) {
      await connection.execute(
        `INSERT INTO portal_notifications (id, user_id, notification_type, title, message, data_json)
         VALUES (?, ?, 'student_account_deletion_decision', ?, ?, ?)`,
        [crypto.randomUUID(), requests[0].requested_by_user_id,
          decision === 'approve' ? 'Student account deleted' : 'Student account deletion rejected',
          decision === 'approve' ? 'The requested student account deletion was approved by Gifty.' : `The student account deletion request was rejected by Gifty.${decisionNotes ? ` Note: ${text(decisionNotes)}` : ''}`,
          JSON.stringify({ requestId, decision: decision === 'approve' ? 'Approved' : 'Rejected', ...(decision === 'reject' ? { studentName: request.studentName } : {}) })],
      );
    }
    await connection.execute(
      `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, request_id, details)
       VALUES (?, ?, ?, 'student_account_deletion_request', ?, UTC_TIMESTAMP(), ?, ?)`,
      [crypto.randomUUID(), reviewers[0].id, `student_account.deletion_${decision === 'approve' ? 'approved' : 'rejected'}`,
        requestId, requestId, JSON.stringify({ deletedStudentAccount: decision === 'approve', notes: text(decisionNotes).slice(0, 1000) })],
    );
    if (decision === 'approve') {
      await connection.execute(
        `UPDATE student_account_deletion_requests SET student_profile_id = NULL, source_row_number = NULL,
         student_roll_number = NULL, student_name = 'Deleted student account', student_branch = NULL,
         student_course = NULL, requested_by_name = NULL WHERE request_id = ?`,
        [requestId],
      );
    }
    await connection.commit();
    invalidateDirectoryRowsCache();
    return { requestId, status: decision === 'approve' ? 'Approved' : 'Rejected', executionMessage };
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally { connection.release(); }
}

async function listPortalNotifications(email, limit = 20) {
  const normalizedEmail = normalized(email);
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 20));
  const [rows] = await mysqlPool.query(
    `SELECT n.id, n.notification_type, n.title, n.message, n.data_json, n.created_at
     FROM portal_notifications n
     JOIN users u ON u.id = n.user_id
     WHERE u.normalized_email = ?
     ORDER BY n.created_at DESC LIMIT ${safeLimit}`,
    [normalizedEmail],
  );
  return rows.map(row => {
    const data = parseJson(row.data_json);
    const decision = String(data.decision || '').trim();
    return {
      id: `student-edit:${data.requestId || row.id}:${decision.toLowerCase()}`,
      type: 'approval',
      decision,
      title: row.title,
      desc: row.message,
      time: row.created_at,
    };
  });
}

module.exports = {
  createStudentEditRequest, createStudentAccountDeletionRequest, findStudent, listPortalNotifications, listStudentEditRequests,
  invalidateDirectoryRowsCache, loadDirectoryRows, lookupStudent, reviewStudentEditRequest, rowFromFields,
  listStudentAccountDeletionRequests, reviewStudentAccountDeletionRequest,
  importStudentReportDetails,
  updateDirectoryFields, updateStudentAccess, updateStudentProfileFields, hashStudentPortalPassword,
  resetStudentPassword,
};
