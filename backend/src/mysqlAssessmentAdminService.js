const crypto = require('crypto');
const mysqlPool = require('./mysqlPool');
const { MysqlSheetArchiveService } = require('./mysqlSheetArchiveService');

let schemaPromise = null;

const CONFIG = {
  aptitude: { tab: 'Aptitude_Questions', resultTab: 'Aptitude_Results' },
  talentino: { tab: 'Talentino_Questions', resultTab: 'Talentino_Results' },
};

const text = value => String(value ?? '');
const clean = value => text(value).trim();
const parseCells = value => {
  if (Array.isArray(value)) return [...value];
  try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
};

const projectQuestion = (type, cells) => type === 'aptitude'
  ? ({ id: clean(cells[0]), category: text(cells[1]), question: text(cells[2]), optA: text(cells[3]), optB: text(cells[4]), optC: text(cells[5]), optD: text(cells[6]), correct: text(cells[7]), explanation: text(cells[8]), status: text(cells[9]) || 'Active', level: text(cells[10]) || 'Easy' })
  : ({ id: clean(cells[0]), testNumber: text(cells[1]), question: text(cells[2]), optA: text(cells[3]), optB: text(cells[4]), optC: text(cells[5]), optD: text(cells[6]), correct: text(cells[7]), explanation: text(cells[8]), status: text(cells[9]) || 'Active' });

const projectResult = (type, cells) => type === 'aptitude'
  ? ({ timestamp: text(cells[0]), rollNo: text(cells[1]), name: text(cells[2]), email: text(cells[3]), branch: text(cells[4]), score: text(cells[5]), total: text(cells[6]), percentage: text(cells[7]), timeTaken: text(cells[8]), categoryBreakdown: text(cells[9]) })
  : ({ timestamp: text(cells[0]), rollNo: text(cells[1]), name: text(cells[2]), email: text(cells[3]), branch: text(cells[4]), testNumber: text(cells[5]), score: text(cells[6]), total: text(cells[7]), percentage: text(cells[8]), timeTaken: text(cells[9]) });

async function ensureSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await mysqlPool.query(`CREATE TABLE IF NOT EXISTS assessment_records (
        id CHAR(36) NOT NULL PRIMARY KEY,
        source_record_key VARCHAR(255) NOT NULL,
        source_key VARCHAR(120) NOT NULL,
        source_tab VARCHAR(160) NOT NULL,
        source_row_number INT UNSIGNED NULL,
        assessment_type VARCHAR(32) NOT NULL,
        record_type VARCHAR(24) NOT NULL,
        assessment_group VARCHAR(240) NULL,
        question_id VARCHAR(160) NULL,
        category VARCHAR(240) NULL,
        question_text MEDIUMTEXT NULL,
        option_a MEDIUMTEXT NULL,
        option_b MEDIUMTEXT NULL,
        option_c MEDIUMTEXT NULL,
        option_d MEDIUMTEXT NULL,
        answer_text MEDIUMTEXT NULL,
        explanation MEDIUMTEXT NULL,
        status_text VARCHAR(120) NULL,
        level_text VARCHAR(120) NULL,
        occurred_at_text VARCHAR(160) NULL,
        student_roll_number VARCHAR(160) NULL,
        student_name VARCHAR(240) NULL,
        student_email VARCHAR(254) NULL,
        student_branch VARCHAR(240) NULL,
        score_text VARCHAR(120) NULL,
        total_questions_text VARCHAR(120) NULL,
        percentage_text VARCHAR(120) NULL,
        time_taken_text VARCHAR(120) NULL,
        source_cells_json JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_assessment_source_record (source_record_key),
        UNIQUE KEY uq_assessment_source_row (source_key, source_tab, source_row_number),
        KEY ix_assessment_question_lookup (assessment_type, record_type, status_text, assessment_group(100)),
        KEY ix_assessment_result_lookup (assessment_type, record_type, student_email),
        KEY ix_assessment_result_time (assessment_type, record_type, source_row_number)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
      await bootstrapAptitudeQuestionsIfEmpty();
      return true;
    })().catch(error => { schemaPromise = null; throw error; });
  }
  return schemaPromise;
}

async function bootstrapAptitudeQuestionsIfEmpty() {
  const [[count]] = await mysqlPool.query("SELECT COUNT(*) AS total FROM assessment_records WHERE assessment_type = 'aptitude' AND record_type = 'question'");
  if (Number(count?.total || 0)) return;
  try {
    const { headers = [], rows = [] } = await MysqlSheetArchiveService.records('Aptitude_Questions');
    if (!rows.length) return;
    const normalized = headers.map(header => clean(header).toLowerCase().replace(/[^a-z0-9]/g, ''));
    const cellAt = (row, aliases, index) => {
      const column = normalized.findIndex(header => aliases.includes(header));
      return column >= 0 ? row[column] : row[index];
    };
    const connection = await mysqlPool.getPool().getConnection();
    try {
      await connection.beginTransaction();
      const [[again]] = await connection.execute("SELECT COUNT(*) AS total FROM assessment_records WHERE assessment_type = 'aptitude' AND record_type = 'question' FOR UPDATE");
      if (Number(again?.total || 0)) { await connection.commit(); return; }
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        const cells = [
          cellAt(row, ['qid', 'questionid', 'id'], 0), cellAt(row, ['category'], 1), cellAt(row, ['question', 'questiontext'], 2),
          cellAt(row, ['optiona', 'opta'], 3), cellAt(row, ['optionb', 'optb'], 4), cellAt(row, ['optionc', 'optc'], 5),
          cellAt(row, ['optiond', 'optd'], 6), cellAt(row, ['correctoption', 'correctanswer', 'answer'], 7),
          cellAt(row, ['explanation'], 8), cellAt(row, ['status'], 9), cellAt(row, ['level', 'difficulty'], 10),
        ].map(value => value == null ? '' : String(value));
        if (!clean(cells[0]) && !clean(cells[2])) continue;
        const id = crypto.randomUUID();
        const projection = projectQuestion('aptitude', cells);
        await connection.execute(
          `INSERT IGNORE INTO assessment_records
           (id, source_record_key, source_key, source_tab, source_row_number, assessment_type, record_type,
            assessment_group, question_id, category, question_text, option_a, option_b, option_c, option_d,
            answer_text, explanation, status_text, level_text, source_cells_json)
           VALUES (?, ?, 'mysql_archive_bootstrap', 'Aptitude_Questions', ?, 'aptitude', 'question', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, `mysql_archive_bootstrap:Aptitude_Questions:${index + 2}`, index + 2,
            clean(cells[1]) || null, clean(cells[0]) || null, clean(cells[1]) || null,
            clean(cells[2]) || null, clean(cells[3]) || null, clean(cells[4]) || null,
            clean(cells[5]) || null, clean(cells[6]) || null, clean(cells[7]) || null,
            clean(cells[8]) || null, clean(cells[9]) || 'Active', clean(cells[10]) || 'Easy', JSON.stringify(cells)],
        );
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback().catch(() => {});
      throw error;
    } finally { connection.release(); }
  } catch (error) {
    // Some deployments already have canonical assessment data and no legacy
    // MySQL archive table. Keep the schema usable and surface real SQL errors.
    if (!/MySQL sheet table .*Aptitude_Questions.*missing/i.test(String(error.message || error))) throw error;
  }
}

async function listQuestions(type) {
  const config = CONFIG[type];
  if (!config) throw new Error('Unsupported assessment type.');
  await ensureSchema();
  const [rows] = await mysqlPool.query(
    `SELECT source_cells_json FROM assessment_records
     WHERE record_type = 'question' AND assessment_type = ? AND source_tab = ?
     ORDER BY source_row_number IS NULL, source_row_number, created_at, id`,
    [type, config.tab],
  );
  return rows.map(row => projectQuestion(type, parseCells(row.source_cells_json))).reverse();
}

async function listResults(type, actor, canSeeAll, userHasBranch) {
  const config = CONFIG[type];
  if (!config) throw new Error('Unsupported assessment type.');
  await ensureSchema();
  const [rows] = await mysqlPool.query(
    `SELECT source_cells_json FROM assessment_records
     WHERE record_type = 'result' AND assessment_type = ? AND source_tab = ?
     ORDER BY source_row_number IS NULL, source_row_number, created_at, id`,
    [type, config.resultTab],
  );
  return rows.map(row => projectResult(type, parseCells(row.source_cells_json)))
    .filter(result => canSeeAll(actor) || userHasBranch(actor, result.branch)).reverse();
}

function fieldsToCells(type, input, current = []) {
  const cells = [...current];
  const valueMap = type === 'aptitude'
    ? [[0, input.id], [1, input.category], [2, input.question], [3, input.optA], [4, input.optB], [5, input.optC], [6, input.optD], [7, input.correct], [8, input.explanation], [9, input.status || 'Active'], [10, input.level || 'Medium']]
    : [[0, input.id], [1, input.testNumber], [2, input.question], [3, input.optA], [4, input.optB], [5, input.optC], [6, input.optD], [7, input.correct], [8, input.explanation], [9, input.status || 'Active']];
  for (const [index, value] of valueMap) if (value !== undefined) cells[index] = text(value);
  return cells;
}

async function audit(connection, actor, action, entityId, details) {
  const email = clean(actor?.email || actor?.loginEmail).toLowerCase();
  const [[user]] = email ? await connection.execute(
    'SELECT id FROM users WHERE normalized_email = ? LIMIT 1', [email],
  ) : [[null]];
  await connection.execute(
    `INSERT INTO audit_events (id, actor_user_id, action, entity_type, entity_id, occurred_at, details)
     VALUES (?, ?, ?, 'assessment_question', ?, UTC_TIMESTAMP(), ?)`,
    [crypto.randomUUID(), user?.id || null, action, entityId || null, JSON.stringify(details || {})],
  );
}

async function saveQuestion(type, input, actor, action) {
  const config = CONFIG[type];
  if (!config) throw new Error('Unsupported assessment type.');
  await ensureSchema();
  const questionId = clean(input.id);
  if (!questionId) throw new Error('A question ID is required.');
  return mysqlPool.withTransaction(async connection => {
    const [matches] = await connection.execute(
      `SELECT id, source_cells_json FROM assessment_records
       WHERE record_type = 'question' AND assessment_type = ? AND source_tab = ? AND question_id = ?
       ORDER BY source_row_number, created_at, id`, [type, config.tab, questionId],
    );
    if (action === 'add' && matches.length) throw new Error('Question ID already exists.');
    if (action !== 'add' && matches.length !== 1) throw new Error(matches.length ? 'Question ID is duplicated and needs review.' : 'Question ID not found.');
    if (action === 'delete') {
      await connection.execute('DELETE FROM assessment_records WHERE id = ?', [matches[0].id]);
      await audit(connection, actor, 'assessment_question_deleted', matches[0].id, {
        type, questionId, previousCells: parseCells(matches[0].source_cells_json),
      });
      return { changed: true };
    }
    const previous = action === 'update' ? parseCells(matches[0].source_cells_json) : [];
    const cells = fieldsToCells(type, input, previous);
    const projection = type === 'aptitude'
      ? { group: clean(cells[1]) || null, category: clean(cells[1]) || null, question: text(cells[2]) || null, a: text(cells[3]) || null, b: text(cells[4]) || null, c: text(cells[5]) || null, d: text(cells[6]) || null, answer: text(cells[7]) || null, explanation: text(cells[8]) || null, status: clean(cells[9]) || null, level: clean(cells[10]) || null }
      : { group: clean(cells[1]) || null, category: null, question: text(cells[2]) || null, a: text(cells[3]) || null, b: text(cells[4]) || null, c: text(cells[5]) || null, d: text(cells[6]) || null, answer: text(cells[7]) || null, explanation: text(cells[8]) || null, status: clean(cells[9]) || null, level: null };
    if (action === 'add') {
      const id = crypto.randomUUID();
      await connection.execute(
        `INSERT INTO assessment_records
         (id, source_record_key, source_key, source_tab, assessment_type, record_type, assessment_group,
          question_id, category, question_text, option_a, option_b, option_c, option_d, answer_text,
          explanation, status_text, level_text, source_cells_json)
         VALUES (?, ?, 'mysql_runtime', ?, ?, 'question', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, `runtime:${id}`, config.tab, type, projection.group, questionId, projection.category,
          projection.question, projection.a, projection.b, projection.c, projection.d, projection.answer,
          projection.explanation, projection.status, projection.level, JSON.stringify(cells)],
      );
      await audit(connection, actor, 'assessment_question_created', id, { type, questionId, newCells: cells });
      return { changed: true, id };
    }
    await connection.execute(
      `UPDATE assessment_records SET question_id = ?, assessment_group = ?, category = ?, question_text = ?, option_a = ?,
       option_b = ?, option_c = ?, option_d = ?, answer_text = ?, explanation = ?, status_text = ?,
       level_text = ?, source_cells_json = ? WHERE id = ?`,
      [questionId, projection.group, projection.category, projection.question, projection.a, projection.b, projection.c,
        projection.d, projection.answer, projection.explanation, projection.status, projection.level,
        JSON.stringify(cells), matches[0].id],
    );
    await audit(connection, actor, 'assessment_question_updated', matches[0].id, {
      type, questionId, previousCells: previous, newCells: cells,
    });
    return { changed: true, id: matches[0].id };
  });
}

module.exports = { listQuestions, listResults, saveQuestion };
