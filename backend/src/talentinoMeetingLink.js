const TALENTINO_MEETING_LINK_MARKER = '[[TALENTINO_MEETING_LINK]]';

const extractTalentinoMeetingLink = value => {
  const text = String(value || '');
  const match = text.match(/\[\[TALENTINO_MEETING_LINK\]\]\s*(https?:\/\/[^\s<>"']+)/i)
    || text.match(/https?:\/\/[^\s<>"']+/i);
  return (match?.[1] || match?.[0] || '').replace(/[),.;]+$/, '');
};

const cleanTalentinoDescription = value => String(value || '')
  .replace(/\s*\[\[TALENTINO_MEETING_LINK\]\]\s*https?:\/\/[^\s<>"']+\s*/i, '\n')
  .trim();

module.exports = { TALENTINO_MEETING_LINK_MARKER, extractTalentinoMeetingLink, cleanTalentinoDescription };
