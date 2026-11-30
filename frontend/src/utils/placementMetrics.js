import { normalizePlacementText } from './placementRecords.js';

export const MAIN_PLACEMENT_COURSES = [
  'Industrial Automation',
  'BMS AND CCTV',
  'Embedded and IoT',
  'Digital Marketing',
  'Information technology (IT)'
];

// Use the same five-course mapping in the placement list, reports and totals.
export const placementMainCourse = value => {
  const course = String(value || '').trim().toLowerCase().replace(/[_&/+-]+/g, ' ').replace(/\s+/g, ' ');
  if (!course) return '';
  if (course.includes('bms') || course.includes('cctv') || course.includes('building management')) return 'BMS AND CCTV';
  if (course.includes('embedded') || course.includes('internet of things') || /(^|[^a-z])iot([^a-z]|$)/.test(course)
    || ['microcontroller', 'vlsi'].some(token => course.includes(token))) return 'Embedded and IoT';
  if (course.includes('automation') || course.includes('industrial') || course.includes('plc') || course.includes('scada')
    || course.includes('robotics') || course.includes('mechatronics')) return 'Industrial Automation';
  if (course.includes('digital') || course.includes('marketing') || /(^|[^a-z])dm([^a-z]|$)/.test(course)
    || ['accdm', 'aidm', 'pdmdm', 'seo', 'social media marketing', 'content marketing'].some(token => course.includes(token))) return 'Digital Marketing';
  if (course.includes('information technology') || /(^|[^a-z])it([^a-z]|$)/.test(course)
    || ['python', 'java', 'software', 'data science', 'data analytics', 'artificial intelligence', 'machine learning',
      'cyber security', 'web development', 'full stack', 'mern', 'mean stack', 'cloud computing', 'networking',
      'programming', 'dotnet', '.net', 'php', 'bde'].some(token => course.includes(token))) return 'Information technology (IT)';
  return 'Information technology (IT)';
};

// TPO_Log.Status is the source for Placed counts. When a Joining Status value
// exists, it is the source of truth for joining classifications.
export const placementOutcome = (status, joiningStatus = '') => {
  const normalizedStatus = normalizePlacementText(status);
  const normalizedJoining = normalizePlacementText(joiningStatus);
  const placed = normalizedStatus === 'placed';
  const explicitJoiningStatuses = new Set([
    'joined', 'notjoined', 'notjoining', 'notjoinedyet', 'willnotjoin',
    'pendingjoining', 'dualplacement', 'multipleplacement'
  ]);
  const hasExplicitJoiningStatus = explicitJoiningStatuses.has(normalizedJoining);
  const joined = hasExplicitJoiningStatus
    ? normalizedJoining === 'joined'
    : normalizedStatus === 'joined';
  return {
    placed,
    joined,
    offer: ['offer', 'offered', 'offerreleased', 'offeraccepted'].includes(normalizedStatus),
    // A populated Joining Status is exclusive: each placement row belongs to
    // one joining category, including Pending Joining, Dual, or Multiple.
    notJoined: hasExplicitJoiningStatus
      ? ['notjoined', 'notjoining', 'notjoinedyet', 'willnotjoin'].includes(normalizedJoining)
      : ['notjoined', 'notjoining', 'notplaced', 'rejected', 'notattended', 'declined'].includes(normalizedStatus),
  };
};

export const isPlacedStatus = status => placementOutcome(status).placed;

export const coursePercentageValue = value => {
  const match = String(value ?? '').replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/);
  if (!match) return 0;
  const parsed = Number(match[0]);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(100, parsed > 0 && parsed <= 1 ? parsed * 100 : parsed));
};

export const isPlacementPendingStatus = status => {
  const normalized = normalizePlacementText(status);
  return normalized === 'pending' || normalized === 'placementneeded' || normalized === 'pendingforplacement';
};

export const isPlacementEligiblePending = (status, percentage) =>
  isPlacementPendingStatus(status) && coursePercentageValue(percentage) >= 90;
