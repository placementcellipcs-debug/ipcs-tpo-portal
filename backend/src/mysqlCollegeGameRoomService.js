const crypto = require('crypto');
const mysqlPool = require('./mysqlPool');
const collegeService = require('./mysqlCollegeReferralService');

let schemaPromise = null;
const codeChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const clean = value => String(value ?? '').normalize('NFKC').trim();
const gameCatalog = [
  ['pinpoint','Pinpoint'],['crossclimb','Crossclimb'],['queens','Queens'],['tango','Tango'],['zip','Zip'],
  ['sudoku','Mini Sudoku'],['patches','Patches'],['wend','Wend'],['memory','Memory Board'],['stroop','Color Clash'],
  ['quickmath','Quick Math'],['rapidmatch','Rapid Match'],['sorting','Sorting Shift'],
];
const games = new Map(gameCatalog);

async function ensureSchema() {
  if (!schemaPromise) schemaPromise = (async () => {
    await collegeService.ensureSchema();
    await mysqlPool.query(`CREATE TABLE IF NOT EXISTS college_game_rooms (
      id CHAR(36) NOT NULL PRIMARY KEY,
      room_code CHAR(6) NOT NULL,
      host_referral_id CHAR(36) NOT NULL,
      game_id VARCHAR(120) NOT NULL,
      game_name VARCHAR(160) NOT NULL,
      status ENUM('lobby','playing','finished','expired') NOT NULL DEFAULT 'lobby',
      join_expires_at DATETIME NOT NULL,
      started_at DATETIME NULL,
      finished_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_college_game_room_code (room_code),
      KEY ix_college_game_room_status (status, join_expires_at),
      CONSTRAINT fk_college_game_host FOREIGN KEY (host_referral_id) REFERENCES college_referrals(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    await mysqlPool.query(`CREATE TABLE IF NOT EXISTS college_game_room_members (
      id CHAR(36) NOT NULL PRIMARY KEY,
      room_id CHAR(36) NOT NULL,
      referral_id CHAR(36) NOT NULL,
      score INT UNSIGNED NULL,
      won TINYINT(1) NULL,
      submitted_at DATETIME NULL,
      joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_college_game_member (room_id, referral_id),
      KEY ix_college_game_member_room (room_id, joined_at),
      CONSTRAINT fk_college_game_member_room FOREIGN KEY (room_id) REFERENCES college_game_rooms(id) ON DELETE CASCADE,
      CONSTRAINT fk_college_game_member_referral FOREIGN KEY (referral_id) REFERENCES college_referrals(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    return true;
  })().catch(error => { schemaPromise = null; throw error; });
  return schemaPromise;
}

function newCode() {
  return Array.from({ length: 6 }, () => codeChars[crypto.randomInt(codeChars.length)]).join('');
}
function publicRoom(room, members) {
  const allSubmitted = members.length > 0 && members.every(member => member.submittedAt);
  const status = room.status === 'lobby' && new Date(room.join_expires_at).getTime() <= Date.now() ? 'expired' : room.status;
  return {
    id: room.id, code: room.room_code, gameId: room.game_id, gameName: room.game_name,
    status, joinExpiresAt: room.join_expires_at,
    startedAt: room.started_at, finishedAt: room.finished_at,
    allSubmitted,
    members: members.map(member => ({ id: member.referral_id, name: member.full_name,
      isHost: member.referral_id === room.host_referral_id,
      submitted: Boolean(member.submittedAt),
      ...(allSubmitted ? { score: Number(member.score || 0), won: Boolean(member.won) } : {}),
    })).sort((a,b) => allSubmitted ? b.score - a.score || a.name.localeCompare(b.name) : Number(b.isHost)-Number(a.isHost) || a.name.localeCompare(b.name)),
  };
}
async function readRoom(connection, roomId, lock = false) {
  const [rooms] = await connection.execute(`SELECT * FROM college_game_rooms WHERE id = ? LIMIT 1${lock ? ' FOR UPDATE' : ''}`, [roomId]);
  if (!rooms.length) return null;
  const [members] = await connection.execute(`SELECT m.referral_id, m.score, m.won, m.submitted_at AS submittedAt, r.full_name
    FROM college_game_room_members m JOIN college_referrals r ON r.id = m.referral_id WHERE m.room_id = ? ORDER BY m.joined_at, r.full_name`, [roomId]);
  return publicRoom(rooms[0], members);
}
async function createRoom(student, gameId) {
  await ensureSchema();
  const gameName = games.get(clean(gameId));
  if (!gameName) { const error = new Error('Choose a valid GamePal game.'); error.status = 400; throw error; }
  return mysqlPool.withTransaction(async connection => {
    let code, exists;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      code = newCode();
      const [found] = await connection.execute('SELECT id FROM college_game_rooms WHERE room_code = ? LIMIT 1', [code]);
      exists = found.length;
      if (!exists) break;
    }
    if (exists) throw new Error('Could not create a unique room code. Please retry.');
    const id = crypto.randomUUID();
    await connection.execute(`INSERT INTO college_game_rooms (id, room_code, host_referral_id, game_id, game_name, status, join_expires_at)
      VALUES (?, ?, ?, ?, ?, 'lobby', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 5 MINUTE))`, [id, code, student.id, clean(gameId), gameName]);
    await connection.execute('INSERT INTO college_game_room_members (id, room_id, referral_id) VALUES (?, ?, ?)', [crypto.randomUUID(), id, student.id]);
    return readRoom(connection, id);
  });
}
async function getRoom(student, code) {
  await ensureSchema();
  const [rows] = await mysqlPool.query('SELECT id FROM college_game_rooms WHERE room_code = ? LIMIT 1', [clean(code).toUpperCase()]);
  if (!rows.length) { const error = new Error('Room not found. Check the six-character code.'); error.status = 404; throw error; }
  const room = await mysqlPool.withTransaction(async connection => readRoom(connection, rows[0].id));
  if (!room.members.some(member => member.id === student.id)) { const error = new Error('Join this room before viewing it.'); error.status = 403; throw error; }
  return room;
}
async function joinRoom(student, code) {
  await ensureSchema();
  return mysqlPool.withTransaction(async connection => {
    const [rows] = await connection.execute('SELECT * FROM college_game_rooms WHERE room_code = ? LIMIT 1 FOR UPDATE', [clean(code).toUpperCase()]);
    const room = rows[0];
    if (!room) { const error = new Error('Room not found. Check the six-character code.'); error.status = 404; throw error; }
    const [already] = await connection.execute('SELECT id FROM college_game_room_members WHERE room_id = ? AND referral_id = ? LIMIT 1', [room.id, student.id]);
    if (!already.length) {
      if (room.status !== 'lobby' || new Date(room.join_expires_at).getTime() <= Date.now()) { const error = new Error('This room is no longer accepting players.'); error.status = 409; throw error; }
      const [[{ total }]] = await connection.execute('SELECT COUNT(*) AS total FROM college_game_room_members WHERE room_id = ?', [room.id]);
      if (Number(total) >= 12) { const error = new Error('This room is full (12 players maximum).'); error.status = 409; throw error; }
      await connection.execute('INSERT INTO college_game_room_members (id, room_id, referral_id) VALUES (?, ?, ?)', [crypto.randomUUID(), room.id, student.id]);
    }
    return readRoom(connection, room.id);
  });
}
async function startRoom(student, code) {
  await ensureSchema();
  return mysqlPool.withTransaction(async connection => {
    const [rows] = await connection.execute('SELECT * FROM college_game_rooms WHERE room_code = ? LIMIT 1 FOR UPDATE', [clean(code).toUpperCase()]);
    const room = rows[0];
    if (!room) { const error = new Error('Room not found.'); error.status = 404; throw error; }
    if (room.host_referral_id !== student.id) { const error = new Error('Only the room host can start this game.'); error.status = 403; throw error; }
    const [[{ total }]] = await connection.execute('SELECT COUNT(*) AS total FROM college_game_room_members WHERE room_id = ?', [room.id]);
    if (Number(total) < 2) { const error = new Error('At least two students must join before the host can start.'); error.status = 409; throw error; }
    if (room.status !== 'lobby' || new Date(room.join_expires_at).getTime() <= Date.now()) { const error = new Error('This room is no longer available to start.'); error.status = 409; throw error; }
    await connection.execute("UPDATE college_game_rooms SET status = 'playing', started_at = UTC_TIMESTAMP() WHERE id = ?", [room.id]);
    return readRoom(connection, room.id);
  });
}
async function submitScore(student, code, result) {
  await ensureSchema();
  const gameId = clean(result?.gameId), score = Number(result?.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) { const error = new Error('Submit a valid score between 0 and 100.'); error.status = 400; throw error; }
  return mysqlPool.withTransaction(async connection => {
    const [rows] = await connection.execute('SELECT * FROM college_game_rooms WHERE room_code = ? LIMIT 1 FOR UPDATE', [clean(code).toUpperCase()]);
    const room = rows[0];
    if (!room) { const error = new Error('Room not found.'); error.status = 404; throw error; }
    if (room.status !== 'playing' || room.game_id !== gameId) { const error = new Error('This game room is not accepting this score.'); error.status = 409; throw error; }
    const [members] = await connection.execute('SELECT id FROM college_game_room_members WHERE room_id = ? AND referral_id = ? LIMIT 1 FOR UPDATE', [room.id, student.id]);
    if (!members.length) { const error = new Error('You are not a member of this room.'); error.status = 403; throw error; }
    const [memberState] = await connection.execute('SELECT submitted_at FROM college_game_room_members WHERE id = ? FOR UPDATE', [members[0].id]);
    if (memberState[0]?.submitted_at) { const error = new Error('Your score has already been submitted.'); error.status = 409; throw error; }
    await connection.execute('UPDATE college_game_room_members SET score = ?, won = ?, submitted_at = UTC_TIMESTAMP() WHERE id = ?', [Math.round(score), result.won ? 1 : 0, members[0].id]);
    await connection.execute(`INSERT INTO college_learning_activity (id, referral_id, activity_type, score, total, details_json)
      VALUES (?, ?, 'gamepal', ?, 100, ?)`, [crypto.randomUUID(), student.id, Math.round(score), JSON.stringify({ gameId, gameName:room.game_name, won:Boolean(result.won), roomCode:room.room_code })]);
    const [[{ pending }]] = await connection.execute('SELECT COUNT(*) AS pending FROM college_game_room_members WHERE room_id = ? AND submitted_at IS NULL', [room.id]);
    if (Number(pending) === 0) await connection.execute("UPDATE college_game_rooms SET status = 'finished', finished_at = UTC_TIMESTAMP() WHERE id = ?", [room.id]);
    return readRoom(connection, room.id);
  });
}

module.exports = { createRoom, ensureSchema, getRoom, games: gameCatalog.map(([id,title]) => ({id,title})), joinRoom, startRoom, submitScore };
