const test = require('node:test');
const assert = require('node:assert/strict');
const { extractTalentinoMeetingLink, cleanTalentinoDescription } = require('../src/talentinoMeetingLink');

test('extracts a meeting URL from the structured event marker', () => {
  assert.equal(extractTalentinoMeetingLink('Details\n[[TALENTINO_MEETING_LINK]] https://meet.google.com/abc-defg-hij'), 'https://meet.google.com/abc-defg-hij');
});

test('extracts a meeting URL from legacy event descriptions without throwing', () => {
  assert.equal(extractTalentinoMeetingLink('Join the session: https://meet.google.com/abc-defg-hij.'), 'https://meet.google.com/abc-defg-hij');
});

test('returns an empty URL when the description has no link and removes only the marker from display text', () => {
  assert.equal(extractTalentinoMeetingLink('Session details only'), '');
  assert.equal(cleanTalentinoDescription('Instructions\n[[TALENTINO_MEETING_LINK]] https://meet.google.com/abc-defg-hij'), 'Instructions');
});
