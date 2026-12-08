'use strict';

const { randomInt } = require('crypto');

const rooms = new Map();
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const prompts = [
  'A new teammate joins tomorrow. What is one useful thing you can do to help them feel included?',
  'Your team has ten minutes before a company call. How will you divide the preparation?',
  'A student is nervous before an interview. What would you say to help them reset?',
  'Two teammates disagree about a plan. What is a fair next step the whole team can take?',
  'Name one small team habit that would make this week easier for everyone.',
];

const clean = value => String(value ?? '').trim();
const keyFor = user => clean(user?.email || user?.loginId || user?.name).toLowerCase();
const staffAllowed = user => {
  const email = clean(user?.email).toLowerCase();
  const role = clean(user?.role).toUpperCase();
  return email === 'gifty@ipcsglobal.com' || /\bTPO\b|PLACEMENT OFFICER|ZONAL PLACEMENT HEAD/.test(role);
};
const roomFor = code => {
  const room = rooms.get(clean(code).toUpperCase());
  if (room && Date.now() - room.updatedAt > ROOM_TTL_MS) {
    rooms.delete(room.code);
    return null;
  }
  return room || null;
};
const publicRoom = (room, viewerKey = '') => ({
  code: room.code,
  title: room.title,
  status: room.status,
  round: room.round,
  totalRounds: prompts.length,
  prompt: prompts[room.round - 1] || '',
  createdAt: new Date(room.createdAt).toISOString(),
  host: room.hostName,
  teamScore: room.teamScore,
  members: [...room.members.values()].map(member => ({
    name: member.name,
    hasAnswered: Boolean(member.answers[room.round]),
    score: member.score,
  })),
  answers: [...room.members.values()].filter(member => member.answers[room.round]).map(member => ({
    name: member.name,
    text: member.answers[room.round],
  })),
  viewerHasAnswered: Boolean(room.members.get(viewerKey)?.answers[room.round]),
});

function requireTeamStaff(req, res) {
  if (staffAllowed(req.portalUser)) return true;
  res.status(403).json({ success: false, message: 'Team GamePal is available to Gifty and placement officers only.' });
  return false;
}

exports.createRoom = (req, res) => {
  if (!requireTeamStaff(req, res)) return;
  const userKey = keyFor(req.portalUser);
  if (!userKey) return res.status(401).json({ success: false, message: 'Sign in again to create a team session.' });
  let code = '';
  do { code = String(randomInt(100000, 1000000)); } while (rooms.has(code));
  const name = clean(req.portalUser.name || req.portalUser.userName || 'Placement team').slice(0, 80);
  const now = Date.now();
  const room = {
    code, title: clean(req.body?.title || 'Team Connection Sprint').slice(0, 90), host: userKey,
    hostName: name, createdAt: now, updatedAt: now, status: 'lobby', round: 1, teamScore: 0,
    members: new Map([[userKey, { name, score: 0, answers: {} }]]),
  };
  rooms.set(code, room);
  return res.status(201).json({ success: true, room: publicRoom(room, userKey), isHost: true });
};

exports.getRoom = (req, res) => {
  if (!requireTeamStaff(req, res)) return;
  const room = roomFor(req.params.code);
  if (!room) return res.status(404).json({ success: false, message: 'That team session has expired or the code is incorrect.' });
  if (!room.members.has(keyFor(req.portalUser))) return res.status(403).json({ success: false, message: 'Join this session before viewing it.' });
  return res.json({ success: true, room: publicRoom(room, keyFor(req.portalUser)), isHost: room.host === keyFor(req.portalUser) });
};

exports.joinRoom = (req, res) => {
  if (!requireTeamStaff(req, res)) return;
  const room = roomFor(req.params.code);
  if (!room) return res.status(404).json({ success: false, message: 'That team session has expired or the code is incorrect.' });
  const userKey = keyFor(req.portalUser);
  if (room.members.has(userKey)) return res.json({ success: true, room: publicRoom(room, userKey), isHost: room.host === userKey });
  if (room.status !== 'lobby') return res.status(409).json({ success: false, message: 'This session has already started.' });
  if (room.members.size >= 12) return res.status(409).json({ success: false, message: 'This team session is full (12 participants).' });
  const name = clean(req.portalUser.name || req.portalUser.userName || 'Placement team').slice(0, 80);
  room.members.set(userKey, { name, score: 0, answers: {} });
  room.updatedAt = Date.now();
  return res.json({ success: true, room: publicRoom(room, userKey), isHost: false });
};

exports.startRoom = (req, res) => {
  if (!requireTeamStaff(req, res)) return;
  const room = roomFor(req.params.code);
  if (!room) return res.status(404).json({ success: false, message: 'That team session has expired or the code is incorrect.' });
  if (room.host !== keyFor(req.portalUser)) return res.status(403).json({ success: false, message: 'Only the session host can start the activity.' });
  if (room.members.size < 2) return res.status(409).json({ success: false, message: 'Invite at least one teammate before starting.' });
  room.status = 'playing';
  room.updatedAt = Date.now();
  return res.json({ success: true, room: publicRoom(room, keyFor(req.portalUser)), isHost: true });
};

exports.submitAnswer = (req, res) => {
  if (!requireTeamStaff(req, res)) return;
  const room = roomFor(req.params.code);
  if (!room) return res.status(404).json({ success: false, message: 'That team session has expired or the code is incorrect.' });
  const member = room.members.get(keyFor(req.portalUser));
  if (!member) return res.status(403).json({ success: false, message: 'Join this session before answering.' });
  if (room.status !== 'playing') return res.status(409).json({ success: false, message: 'The team activity is not accepting answers right now.' });
  const answer = clean(req.body?.answer).slice(0, 500);
  if (answer.length < 2) return res.status(400).json({ success: false, message: 'Add a short answer before submitting.' });
  if (member.answers[room.round]) return res.status(409).json({ success: false, message: 'Your answer for this round is already in.' });
  member.answers[room.round] = answer;
  member.score += 10;
  room.teamScore += 10;
  room.updatedAt = Date.now();
  return res.json({ success: true, room: publicRoom(room, keyFor(req.portalUser)), isHost: room.host === keyFor(req.portalUser) });
};

exports.advanceRoom = (req, res) => {
  if (!requireTeamStaff(req, res)) return;
  const room = roomFor(req.params.code);
  if (!room) return res.status(404).json({ success: false, message: 'That team session has expired or the code is incorrect.' });
  if (room.host !== keyFor(req.portalUser)) return res.status(403).json({ success: false, message: 'Only the session host can move the team to the next round.' });
  if (room.status !== 'playing') return res.status(409).json({ success: false, message: 'Start the team activity first.' });
  if (room.round >= prompts.length) room.status = 'finished';
  else room.round += 1;
  room.updatedAt = Date.now();
  return res.json({ success: true, room: publicRoom(room, keyFor(req.portalUser)), isHost: true });
};
