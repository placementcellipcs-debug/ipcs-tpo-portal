const crypto = require('crypto');
const mysqlPool = require('./mysqlPool');
const { MysqlSheetArchiveService } = require('./mysqlSheetArchiveService');

let schemaPromise = null;
const clean = value => String(value ?? '').normalize('NFKC').trim();
const normalizeEmail = value => clean(value).toLowerCase();
const tokenHash = value => crypto.createHash('sha256').update(String(value || '')).digest('hex');

async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await mysqlPool.query(`CREATE TABLE IF NOT EXISTS college_referral_groups (
        id CHAR(36) NOT NULL PRIMARY KEY,
        college_name VARCHAR(190) NOT NULL,
        event_date DATE NOT NULL,
        assigned_branch VARCHAR(190) NULL,
        assigned_by_email VARCHAR(190) NULL,
        assigned_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_college_referral_group (college_name, event_date),
        KEY ix_college_referral_branch (assigned_branch, event_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await mysqlPool.query(`CREATE TABLE IF NOT EXISTS college_referrals (
        id CHAR(36) NOT NULL PRIMARY KEY,
        group_id CHAR(36) NOT NULL,
        full_name VARCHAR(190) NOT NULL,
        contact_number VARCHAR(40) NOT NULL,
        email VARCHAR(190) NOT NULL,
        normalized_email VARCHAR(190) NOT NULL,
        age TINYINT UNSIGNED NOT NULL,
        course_name VARCHAR(190) NOT NULL,
        department_name VARCHAR(190) NOT NULL,
        qualification VARCHAR(60) NOT NULL,
        password_hash VARCHAR(255) NULL,
        access_token_hash CHAR(64) NOT NULL,
        access_expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_college_referral_email_day (normalized_email, group_id),
        UNIQUE KEY uq_college_referral_token (access_token_hash),
        KEY ix_college_referral_group (group_id, created_at),
        CONSTRAINT fk_college_referral_group FOREIGN KEY (group_id) REFERENCES college_referral_groups(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      const [passwordColumns] = await mysqlPool.query(`SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'college_referrals' AND COLUMN_NAME = 'password_hash' LIMIT 1`);
      if (!passwordColumns.length) await mysqlPool.query('ALTER TABLE college_referrals ADD COLUMN password_hash VARCHAR(255) NULL AFTER qualification');
      await mysqlPool.query(`CREATE TABLE IF NOT EXISTS college_learning_activity (
        id CHAR(36) NOT NULL PRIMARY KEY,
        referral_id CHAR(36) NOT NULL,
        activity_type ENUM('aptitude','gamepal','interactive') NOT NULL,
        score INT UNSIGNED NOT NULL DEFAULT 0,
        total INT UNSIGNED NOT NULL DEFAULT 0,
        details_json JSON NULL,
        completed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        KEY ix_college_activity_referral (referral_id, activity_type, completed_at),
        CONSTRAINT fk_college_activity_referral FOREIGN KEY (referral_id) REFERENCES college_referrals(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await mysqlPool.query(`CREATE TABLE IF NOT EXISTS college_referral_register (
        Registration_ID CHAR(36) NOT NULL PRIMARY KEY,
        Group_ID CHAR(36) NOT NULL,
        College VARCHAR(190) NOT NULL,
        Event_Date DATE NOT NULL,
        Assigned_Branch VARCHAR(190) NULL,
        Assigned_By VARCHAR(190) NULL,
        Assigned_At DATETIME NULL,
        Student_Name VARCHAR(190) NOT NULL,
        Contact_Number VARCHAR(40) NOT NULL,
        Email VARCHAR(190) NOT NULL,
        Age TINYINT UNSIGNED NOT NULL,
        Course VARCHAR(190) NOT NULL,
        Department VARCHAR(190) NOT NULL,
        Qualification VARCHAR(60) NOT NULL,
        Access_Token_Hash CHAR(64) NOT NULL,
        Access_Expires_At DATETIME NOT NULL,
        Registered_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_college_referrals_token (Access_Token_Hash),
        KEY ix_college_referrals_group (Group_ID, Registered_At),
        KEY ix_college_referrals_branch_date (Assigned_Branch, Event_Date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      // Older deployments made these registration fields mandatory. College
      // sign-up now collects only name, phone, email, college, and qualification.
      await mysqlPool.query('ALTER TABLE college_referrals MODIFY age TINYINT UNSIGNED NULL, MODIFY course_name VARCHAR(190) NULL, MODIFY department_name VARCHAR(190) NULL');
      await mysqlPool.query('ALTER TABLE college_referral_register MODIFY Age TINYINT UNSIGNED NULL, MODIFY Course VARCHAR(190) NULL, MODIFY Department VARCHAR(190) NULL');
      return true;
    })().catch(error => { schemaPromise = null; throw error; });
  }
  return schemaPromise;
}

async function register(input) {
  await ensureSchema();
  const name = clean(input.name), contact = clean(input.contact), email = normalizeEmail(input.email);
  const college = clean(input.college);
  const qualification = clean(input.qualification);
  if (!name || !contact || contact.length > 40 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190 || !college || college.length > 190 || !['Degree','Diploma','Other'].includes(qualification)) {
    const error = new Error('Enter your name, contact number, valid email, college, and qualification.'); error.status = 400; throw error;
  }
  const date = new Date(Date.now() + 330 * 60 * 1000);
  const eventDate = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  const groupId = crypto.randomUUID(), referralId = crypto.randomUUID();
  const token = crypto.randomBytes(32).toString('hex');
  let savedReferralId = referralId;
  try {
    await mysqlPool.withTransaction(async connection => {
      const [groups] = await connection.execute('SELECT id FROM college_referral_groups WHERE college_name = ? AND event_date = ? FOR UPDATE', [college, eventDate]);
      const actualGroupId = groups[0]?.id || groupId;
      if (!groups.length) await connection.execute('INSERT INTO college_referral_groups (id, college_name, event_date) VALUES (?, ?, ?)', [groupId, college, eventDate]);
      const [existing] = await connection.execute('SELECT id FROM college_referrals WHERE normalized_email = ? AND group_id = ? LIMIT 1 FOR UPDATE', [email, actualGroupId]);
      if (existing.length) {
        savedReferralId = existing[0].id;
        await connection.execute('UPDATE college_referrals SET full_name = ?, contact_number = ?, email = ?, qualification = ?, access_token_hash = ?, access_expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR) WHERE id = ?', [name, contact, email, qualification, tokenHash(token), savedReferralId]);
        await connection.execute('UPDATE college_referral_register SET Student_Name = ?, Contact_Number = ?, Email = ?, Qualification = ?, Access_Token_Hash = ?, Access_Expires_At = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR) WHERE Registration_ID = ?', [name, contact, email, qualification, tokenHash(token), savedReferralId]);
        return;
      }
      await connection.execute(`INSERT INTO college_referrals
        (id, group_id, full_name, contact_number, email, normalized_email, qualification, access_token_hash, access_expires_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))`,
        [savedReferralId, actualGroupId, name, contact, email, email, qualification, tokenHash(token)]);
      await connection.execute(`INSERT INTO college_referral_register
        (Registration_ID, Group_ID, College, Event_Date, Student_Name, Contact_Number, Email, Qualification, Access_Token_Hash, Access_Expires_At)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 12 HOUR))`,
        [savedReferralId, actualGroupId, college, eventDate, name, contact, email, qualification, tokenHash(token)]);
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') { error.status = 409; error.message = 'This email is already registered for this college session.'; }
    throw error;
  }
  return { token, student: { id: savedReferralId, name, contact, email, college, qualification } };
}

async function resolveToken(token) {
  await ensureSchema();
  const [rows] = await mysqlPool.query(`SELECT r.id, r.full_name AS name, r.contact_number AS contact, r.email, r.qualification, g.college_name AS college, r.access_expires_at
    FROM college_referrals r JOIN college_referral_groups g ON g.id = r.group_id
    WHERE r.access_token_hash = ? AND r.access_expires_at > UTC_TIMESTAMP() LIMIT 1`, [tokenHash(token)]);
  return rows[0] || null;
}

async function listGroups(actor) {
  await ensureSchema();
  const role = clean(actor?.role).toUpperCase();
  const admin = clean(actor?.accessType).toLowerCase().replace(/[^a-z0-9]/g, '') === 'superadmin' || role.includes('ADMIN') || role === 'BUSINESS HEAD';
  const branches = [...new Set([...(Array.isArray(actor?.assignedBranchesArray) ? actor.assignedBranchesArray : []), ...clean(actor?.assignedBranches).split(/[\n,;]+/), clean(actor?.sittingBranch)].map(clean).filter(Boolean))];
  let where = '', params = [];
  if (!admin) {
    if (!branches.length) return [];
    where = `WHERE g.assigned_branch IN (${branches.map(() => '?').join(',')})`;
    params = branches;
  }
  const [rows] = await mysqlPool.query(`SELECT g.id, g.college_name AS college, DATE_FORMAT(g.event_date,'%Y-%m-%d') AS eventDate,
    g.assigned_branch AS branch, g.assigned_by_email AS assignedBy,
    r.id AS studentId, r.full_name AS studentName, r.contact_number AS studentPhone, r.email AS studentEmail,
    r.age AS studentAge, r.course_name AS studentCourse, r.department_name AS studentDepartment, r.qualification AS studentQualification
    FROM college_referral_groups g LEFT JOIN college_referrals r ON r.group_id = g.id ${where}
    ORDER BY g.event_date DESC, g.college_name, r.created_at, r.full_name`, params);
  const groupsById = new Map();
  for (const row of rows) {
    if (!groupsById.has(row.id)) groupsById.set(row.id,{id:row.id,college:row.college,eventDate:row.eventDate,branch:row.branch,assignedBy:row.assignedBy,studentCount:0,students:[]});
    if (row.studentId) {
      const group = groupsById.get(row.id);
      group.studentCount += 1;
      group.students.push({id:row.studentId,name:row.studentName,phone:row.studentPhone,email:row.studentEmail,age:Number(row.studentAge),course:row.studentCourse,department:row.studentDepartment,qualification:row.studentQualification});
    }
  }
  return [...groupsById.values()];
}

async function assignGroup(groupId, branch, actor) {
  await ensureSchema();
  const cleanBranch = clean(branch);
  if (!cleanBranch || cleanBranch.length > 190) { const error = new Error('Select a valid branch.'); error.status = 400; throw error; }
  const [result] = await mysqlPool.query('UPDATE college_referral_groups SET assigned_branch = ?, assigned_by_email = ?, assigned_at = UTC_TIMESTAMP() WHERE id = ?', [cleanBranch, normalizeEmail(actor?.email), groupId]);
  if (!result.affectedRows) { const error = new Error('College referral group not found.'); error.status = 404; throw error; }
  await mysqlPool.query('UPDATE college_referral_register SET Assigned_Branch = ?, Assigned_By = ?, Assigned_At = UTC_TIMESTAMP() WHERE Group_ID = ?', [cleanBranch, normalizeEmail(actor?.email), groupId]);
  // The legacy archive database may not have the canonical users/audit_events
  // tables. Assignment itself must still succeed and remain available there.
  try {
    const [auditUser] = await mysqlPool.query('SELECT id FROM users WHERE normalized_email = ? LIMIT 1',[normalizeEmail(actor?.email)]);
    await mysqlPool.query(`INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, details)
      VALUES (?, ?, 'college_referral_branch_assigned', 'college_referral_group', ?, UTC_TIMESTAMP(), ?)`,
      [crypto.randomUUID(),auditUser[0]?.id || null,groupId,JSON.stringify({branch:cleanBranch})]);
  } catch (error) {
    console.warn('[COLLEGE REFERRALS] Optional assignment audit was skipped:', error.message || error);
  }
  return { branch: cleanBranch };
}

async function listBranchNames() {
  const { headers = [], rows = [] } = await MysqlSheetArchiveService.records('Branches');
  const normalizeHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const nameIndex = headers.findIndex(header => ['branch','branchname','name','sittingbranch'].includes(normalizeHeader(header)));
  if (nameIndex < 0) throw new Error('The MySQL Branches table has no branch-name column.');
  return [...new Set(rows.map(row => clean(row[nameIndex])).filter(Boolean))].sort((a,b) => a.localeCompare(b));
}

async function recordActivity(referral, activityType, score, total, details = {}) {
  await ensureSchema();
  const id = crypto.randomUUID();
  await mysqlPool.query(`INSERT INTO college_learning_activity (id, referral_id, activity_type, score, total, details_json) VALUES (?, ?, ?, ?, ?, ?)`,
    [id, referral.id, activityType, Math.max(0, Number(score) || 0), Math.max(0, Number(total) || 0), JSON.stringify(details)]);
  return { id };
}

module.exports = { ensureSchema, listBranchNames, listGroups, recordActivity, register, resolveToken, assignGroup };
