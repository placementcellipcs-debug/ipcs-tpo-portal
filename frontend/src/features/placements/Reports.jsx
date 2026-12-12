import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { CircleNotch, Target, ChartLineUp, Buildings, ShieldCheck, Briefcase, UsersThree, Plus, PaperPlaneTilt, Trash, MagnifyingGlass, CalendarBlank, CaretDown, CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import DataSourceStatus from '../../components/DataSourceStatus';
import { PortalToast } from '../../components/PortalFeedback';
import { API_BASE } from '../../services/apiConfig';
import { isPlacementOfficerAccount } from '../../utils/roleAccess';
import withCacheSyncRetry from '../../services/cacheSyncRetry';
import { normalizePlacementText } from '../../utils/placementRecords';
import { isPlacedStatus, isPlacementEligiblePending, MAIN_PLACEMENT_COURSES, placementMainCourse, placementOutcome } from '../../utils/placementMetrics';
import { parsePortalDateTime } from '../../utils/dateFormat';

const REPORT_MAIN_COURSES = MAIN_PLACEMENT_COURSES;
const reportMainCourse = placementMainCourse;

const getVal = (obj, searchStr) => {
  const key = Object.keys(obj || {}).find(k => k.toLowerCase().replace(/\s/g, '').includes(searchStr.toLowerCase().replace(/\s/g, '')));
  return key ? obj[key] : '';
};
const normalizeHeader = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const effectiveJoiningStatus = row => {
  const status = String(getVal(row, 'joiningstatus') || '').trim();
  if (status) return status;
  // Legacy records from the former checkbox UI are interpreted as the new
  // single dropdown value only if this placement row has no saved dropdown.
  if (/^(yes|true|1|marked)$/i.test(String(getVal(row, 'multipleplacement') || '').trim())) return 'Multiple Placement';
  if (/^(yes|true|1|marked)$/i.test(String(getVal(row, 'dualplacement') || '').trim())) return 'Dual Placement';
  return '';
};
const isPlacementTypeMarked = (row, type) => {
  const flag = String(getVal(row, `${type}placement`) || '').trim();
  return /^(yes|true|1|marked)$/i.test(flag)
    || normalizePlacementText(effectiveJoiningStatus(row)) === `${type}placement`;
};
const tpoDisplayName = tpo => String(tpo?.userName || tpo?.name || tpo?.email || tpo?.username || tpo?.loginId || tpo?.empId || tpo?.employeeId || 'Unassigned TPO').trim();
const tpoIdentityValues = tpo => [tpo?.userName, tpo?.name, tpo?.email, tpo?.username, tpo?.loginId, tpo?.empId, tpo?.employeeId].map(normalizePlacementText).filter(Boolean);
const reportTpoKey = tpo => normalizePlacementText(tpo?.email || tpo?.userName || tpo?.name || tpo?.username || tpo?.loginId || tpo?.empId || tpo?.employeeId);
const placementOwnerValue = row => {
  const keys = Object.keys(row || {}).filter(key => !key.startsWith('_'));
  for (const field of ['placementofficer', 'tponame', 'tpo', 'createdby', 'createdbyname', 'owner', 'postedby', 'addedby']) {
    const key = keys.find(candidate => normalizeHeader(candidate) === field);
    const value = key ? String(row[key] || '').trim() : '';
    if (value) return value;
  }
  return '';
};
const normalizeBranch = value => normalizePlacementText(String(value || '').trim());
const uniqueBranches = values => {
  const branches = new Map();
  (values || []).forEach(value => {
    const label = String(value || '').trim();
    const key = normalizeBranch(label);
    if (key && !branches.has(key)) branches.set(key, label);
  });
  return [...branches.values()].sort((a, b) => a.localeCompare(b));
};
const safeReportLinks = value => String(value || '').split(/\r?\n/).map(link => link.trim()).filter(link => {
  try { return ['http:', 'https:'].includes(new URL(link).protocol); } catch { return false; }
});
const MONTHLY_ACTIVITY_TYPES = [
  { value: 'company_visit', label: 'Company visit', kind: 'companies' },
  { value: 'instagram_poster', label: 'Instagram poster', kind: 'link' },
  { value: 'instagram_video', label: 'Instagram video', kind: 'link' },
  { value: 'linkedin_post', label: 'LinkedIn post', kind: 'link' },
  { value: 'linkedin_video', label: 'LinkedIn video', kind: 'link' }
];
const MAX_MONTHLY_ACTIVITY_ITEMS = 100;
const createActivityItem = (type = 'company_visit') => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  type,
  companies: type === 'company_visit' ? Array(10).fill('') : [],
  title: '',
  value: '',
  postingStatus: 'pending'
});
const getActivityPostingStatus = item => item?.postingStatus === 'completed' || (!item?.postingStatus && item?.value) ? 'completed' : 'pending';
const getActivityTypeLabel = type => MONTHLY_ACTIVITY_TYPES.find(item => item.value === type)?.label || 'Activity';
const parseActivityItems = (serialized, legacy = {}) => {
  try {
    const saved = JSON.parse(String(serialized || ''));
    if (Array.isArray(saved)) return saved.map(item => ({
      ...createActivityItem(item.type),
      type: MONTHLY_ACTIVITY_TYPES.some(type => type.value === item.type) ? item.type : 'company_visit',
      companies: Array.from({ length: 10 }, (_, index) => String(item.companies?.[index] || '')),
      title: String(item.title || ''),
      value: String(item.value || ''),
      postingStatus: item.postingStatus === 'completed' || item.postingStatus === 'pending'
        ? item.postingStatus
        : (item.value ? 'completed' : 'pending')
    }));
  } catch { /* Older TPO_Stats rows use the legacy text columns. */ }

  const companyNames = String(legacy.companyNamesVisited || '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
  const items = [];
  for (let index = 0; index < companyNames.length; index += 10) {
    items.push({ ...createActivityItem('company_visit'), companies: Array.from({ length: 10 }, (_, offset) => companyNames[index + offset] || '') });
  }

  const links = new Map();
  [
    ['posterLinks', 'instagram_poster'],
    ['videoLinks', 'instagram_video'],
    ['linkedinLinks', 'linkedin_post'],
    ['instagramLinks', 'instagram_poster']
  ].forEach(([field, fallbackType]) => safeReportLinks(legacy[field]).forEach(link => {
    const lower = link.toLowerCase();
    const type = /instagram\.com/.test(lower)
      ? (/\/(reel|reels|tv|video)\//.test(lower) ? 'instagram_video' : 'instagram_poster')
      : /linkedin\.com/.test(lower)
        ? (/video|clip/.test(lower) ? 'linkedin_video' : 'linkedin_post')
        : fallbackType;
    if (!links.has(lower)) links.set(lower, { ...createActivityItem(type), type, value: link });
  }));
  items.push(...links.values());
  return items;
};
const getTpoActivityMonth = stat => {
  const reportMonth = String(getVal(stat, 'reportmonth') || '').trim();
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(reportMonth)) return reportMonth;
  const reportMonthDate = parsePortalDateTime(reportMonth);
  if (reportMonthDate) return `${reportMonthDate.getFullYear()}-${String(reportMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const date = parsePortalDateTime(getVal(stat, 'timestamp'));
  return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : '';
};
const activityItemsFromStats = stat => parseActivityItems(stat ? getVal(stat, 'activityitems') : '', {
  companyNamesVisited: stat ? getVal(stat, 'companynamesvisited') : '',
  posterLinks: stat ? getVal(stat, 'posterlinks') : '',
  videoLinks: stat ? getVal(stat, 'videolinks') : '',
  linkedinLinks: stat ? getVal(stat, 'linkedinlinks') : '',
  instagramLinks: stat ? getVal(stat, 'instagramlinks') : ''
});

export default function Reports() {
  const navigate = useNavigate();
  const tpoDataStr = localStorage.getItem('tpoData');
  let tpoData = null;
  try { tpoData = tpoDataStr ? JSON.parse(tpoDataStr) : null; } catch { tpoData = null; }
  const role = String(tpoData?.role || '').toUpperCase();
  const isSuperAdmin = tpoData?.accessType === 'superadmin' || role.includes('ADMIN') || role.includes('PLACEMENT TEAM') || ['GENERAL MANAGER', 'ZONAL PLACEMENT HEAD', 'TECHNICAL HEAD'].some(adminRole => role.includes(adminRole));
  const isTpo = isPlacementOfficerAccount(tpoData);
  const canSendMonthlyReport = isTpo;
  const myName = (tpoData?.name || '').toLowerCase().trim();
  const myIdentities = tpoIdentityValues(tpoData);
  
  const [activeTab, setActiveTab] = useState(1);

  const today = new Date();
  const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [monthFilter, setMonthFilter] = useState(currentMonthStr);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [monthPickerYear, setMonthPickerYear] = useState(today.getFullYear());
  const monthPickerRef = useRef(null);
  const monthPickerPopoverRef = useRef(null);
  const [monthPickerPosition, setMonthPickerPosition] = useState(null);
  const [reportTpoFilter, setReportTpoFilter] = useState('all');

  const [students, setStudents] = useState([]);
  const [applications, setApplications] = useState([]);
  const [events, setEvents] = useState([]);
  const [placementReportLogs, setPlacementReportLogs] = useState([]);
  
  const [tpoList, setTpoList] = useState(() => !isSuperAdmin && tpoData ? [tpoData] : []);
  const [allBranchesList, setAllBranchesList] = useState([]);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState('');
  const [reportReloadKey, setReportReloadKey] = useState(0);
  const reportSourceRefreshRequested = useRef(false);
  const [dataMeta, setDataMeta] = useState(null);
  const [portalPlacementPending, setPortalPlacementPending] = useState(0);
  const [sendingReport, setSendingReport] = useState('');
  const [sendReportMessage, setSendReportMessage] = useState('');
  const [reportRecipients, setReportRecipients] = useState([]);
  const [reportRecipientsLoading, setReportRecipientsLoading] = useState(false);
  const [reportRecipientsError, setReportRecipientsError] = useState('');
  const [reportRecipientsReloadKey, setReportRecipientsReloadKey] = useState(0);
  const [selectedReportCcEmails, setSelectedReportCcEmails] = useState([]);
  const [showReportCcPicker, setShowReportCcPicker] = useState(false);
  const [reportRecipientSearch, setReportRecipientSearch] = useState('');
  const currentMonthDate = new Date(today.getFullYear(), today.getMonth(), 1);
  const currentMonthKey = `${currentMonthDate.getFullYear()}-${String(currentMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const [referralMonth, setReferralMonth] = useState(currentMonthKey);
  const [referralPreview, setReferralPreview] = useState(null);
  const [selectedReferralBranch, setSelectedReferralBranch] = useState('');
  const [loadingReferralPreview, setLoadingReferralPreview] = useState(false);
  const [sendingReferral, setSendingReferral] = useState(false);
  const [referralPreviewError, setReferralPreviewError] = useState('');
  const [toast, setToast] = useState(null);
  const mainCourses = REPORT_MAIN_COURSES;

  // 🚨 NEW STATES FOR TPO ACTIVITY
  const [tpoStatsData, setTpoStatsData] = useState([]);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [activityForm, setActivityForm] = useState({ tpoName: '', reportMonth: currentMonthStr, activityItems: [], mode: 'add' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const senderEmail = String(tpoData?.email || tpoData?.mailId || tpoData?.loginEmail || '').trim().toLowerCase();
  const selectableReportRecipients = reportRecipients.filter(recipient => recipient.email !== senderEmail);
  const normalizedRecipientSearch = reportRecipientSearch.trim().toLowerCase();
  const filteredReportRecipients = selectableReportRecipients.filter(recipient => !normalizedRecipientSearch || [recipient.name, recipient.position, recipient.branch, recipient.email]
    .some(value => String(value || '').toLowerCase().includes(normalizedRecipientSearch)));
  const monthLabel = (() => {
    const [year, month] = String(monthFilter || '').split('-').map(Number);
    return year && month ? new Date(year, month - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' }) : 'Choose month';
  })();
  const monthNames = Array.from({ length: 12 }, (_, index) => new Date(2026, index, 1).toLocaleDateString('en', { month: 'short' }));

  useEffect(() => {
    if (!showMonthPicker) return undefined;
    const updateMonthPickerPosition = () => {
      const anchor = monthPickerRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = Math.min(340, window.innerWidth - 32);
      const left = Math.max(16, Math.min(anchor.right - width, window.innerWidth - width - 16));
      const popoverHeight = monthPickerPopoverRef.current?.getBoundingClientRect().height || 400;
      let top = anchor.bottom + 11;
      if (top + popoverHeight > window.innerHeight - 12) top = Math.max(12, anchor.top - popoverHeight - 11);
      setMonthPickerPosition({ top, left });
    };
    const dismissOnOutsidePointer = event => {
      if (!monthPickerRef.current?.contains(event.target) && !monthPickerPopoverRef.current?.contains(event.target)) setShowMonthPicker(false);
    };
    const dismissOnEscape = event => {
      if (event.key === 'Escape') setShowMonthPicker(false);
    };
    updateMonthPickerPosition();
    document.addEventListener('pointerdown', dismissOnOutsidePointer);
    document.addEventListener('keydown', dismissOnEscape);
    window.addEventListener('resize', updateMonthPickerPosition);
    window.addEventListener('scroll', updateMonthPickerPosition, true);
    return () => {
      document.removeEventListener('pointerdown', dismissOnOutsidePointer);
      document.removeEventListener('keydown', dismissOnEscape);
      window.removeEventListener('resize', updateMonthPickerPosition);
      window.removeEventListener('scroll', updateMonthPickerPosition, true);
    };
  }, [showMonthPicker]);

  useEffect(() => {
    if (!canSendMonthlyReport) return undefined;
    let active = true;
    setReportRecipientsLoading(true);
    setReportRecipientsError('');
    axios.get(`${API_BASE}/api/tpo/reports/recipients`, { timeout: 30000 })
      .then(response => {
        if (!active) return;
        if (!response.data?.success) throw new Error(response.data?.message || 'Could not load report recipients.');
        setReportRecipients(Array.isArray(response.data.recipients) ? response.data.recipients : []);
      })
      .catch(error => {
        if (active) setReportRecipientsError(error.response?.data?.message || error.message || 'Could not load report recipients.');
      })
      .finally(() => { if (active) setReportRecipientsLoading(false); });
    return () => { active = false; };
  }, [canSendMonthlyReport, reportRecipientsReloadKey]);

  useEffect(() => {
    let active = true;
    let retryTimer = null;
    const refreshSource = reportSourceRefreshRequested.current;
    reportSourceRefreshRequested.current = false;
    setReportLoading(true);
    setReportError('');

    const scheduleRetry = attempt => {
      if (attempt >= 12) return false;
      retryTimer = setTimeout(() => fetchReports(attempt + 1, false), 2000);
      return true;
    };
    const fetchReports = async (attempt, requestRefresh) => {
      try {
        const response = await axios.post(`${API_BASE}/api/tpo/reports`, { refreshSource: requestRefresh }, { timeout: 30000 });
        if (!active) return;
        if (!response.data?.success) throw new Error(response.data?.message || 'Could not load report data.');
        const data = response.data;
        const reportStudents = data.students || [];
        const reportApplications = data.applications || [];
        const reportLogs = data.tpoLogs || [];
        setDataMeta(data.dataMeta || null);
        setPortalPlacementPending(Number(data.portalPlacementPending || 0));
        setStudents(reportStudents);
        setApplications(reportApplications);
        setEvents(data.events || []);
        setPlacementReportLogs(Array.isArray(data.placementReportLogs) ? data.placementReportLogs : []);
        setTpoStatsData(data.tpoStats || []);
        if (isSuperAdmin) setTpoList(Array.isArray(data.activeTpos) ? data.activeTpos : []);
        setAllBranchesList(uniqueBranches([...reportStudents, ...reportLogs, ...(Array.isArray(data.placementReportLogs) ? data.placementReportLogs : [])]
          .map(item => item?.branch)));
        if (data.dataMeta?.cacheRefreshInProgress && scheduleRetry(attempt)) return;
        setReportLoading(false);
      } catch (error) {
        const message = error.response?.data?.message || error.message || 'Could not load report data.';
        const cacheStillSyncing = error.response?.status === 503 && /sync/i.test(message);
        if (active && cacheStillSyncing && scheduleRetry(attempt)) return;
        if (active) {
          console.error('Failed to fetch reports', error);
          setReportError(message);
          setReportLoading(false);
        }
      }
    };
    void fetchReports(0, refreshSource);

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [isSuperAdmin, reportReloadKey]);

  useEffect(() => {
    if (!isSuperAdmin) return undefined;
    let active = true;
    axios.get(`${API_BASE}/api/admin/branches`).then(branchesResult => {
      if (!active) return;
      if (branchesResult?.data?.success) {
        const branches = (branchesResult.data.branches || []).map(branch => branch.branch).filter(Boolean).sort((a, b) => a.localeCompare(b));
        if (branches.length) setAllBranchesList(current => uniqueBranches([...current, ...branches]));
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [isSuperAdmin]);

  const getCourse = course => reportMainCourse(course) || 'Information technology (IT)';
  const matchesTpoStatsOwner = (stat, tpo) => {
    const statOwner = normalizePlacementText(getVal(stat, 'user'));
    if (tpoIdentityValues(tpo).includes(statOwner)) return true;
    // The report API limits a TPO response to that signed-in officer's own
    // TPO_Stats rows. Trust that server-side scope if an old row has a name
    // that no longer exactly matches the current account profile.
    return isTpo && !isSuperAdmin && tpoList.length === 1;
  };
  const getMonthlyTarget = (tpo, reportMonth) => {
    const matchingRows = tpoStatsData.filter(stat => matchesTpoStatsOwner(stat, tpo)
      && getTpoActivityMonth(stat) === reportMonth);
    const rowsWithTarget = matchingRows.filter(stat => String(getVal(stat, 'monthlytarget') ?? '').trim() !== '');
    const savedTarget = rowsWithTarget.length ? getVal(rowsWithTarget[rowsWithTarget.length - 1], 'monthlytarget') : '';
    return String(savedTarget ?? '').trim() !== ''
      ? savedTarget
      : (String(tpo?.targetMonth || '') === reportMonth ? tpo?.target : '');
  };
  const getPlacementCourse = placement => {
    const course = reportMainCourse(getVal(placement, 'course'));
    if (course) return course;
    const roll = normalizePlacementText(getVal(placement, 'rollnumber'));
    const name = normalizePlacementText(getVal(placement, 'studentname'));
    const branch = normalizeBranch(getVal(placement, 'branch'));
    const student = students.find(row => {
      const rowRoll = normalizePlacementText(row.roll);
      const rowName = normalizePlacementText(row.name);
      return roll ? rowRoll === roll : Boolean(name && rowName === name && (!branch || normalizeBranch(row.branch) === branch));
    });
    return reportMainCourse(student?.course) || 'Information technology (IT)';
  };

  const checkMonth = (dateStr) => {
    if (!monthFilter) return true;
    const date = parsePortalDateTime(dateStr);
    if (!date) return false;
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` === monthFilter;
  };

  // Keep the historical report month rule: DATE PLACED takes precedence, and
  // the TPO log date is used only when DATE PLACED is blank.
  const getPlacementDate = row => ['dateplaced', 'timestamp', 'date']
    .map(field => parsePortalDateTime(getVal(row, field)))
    .find(Boolean) || null;
  const checkPlacementMonth = row => checkMonth(getPlacementDate(row));

  const selectedReportTpo = isSuperAdmin && reportTpoFilter !== 'all'
    ? tpoList.find(tpo => reportTpoKey(tpo) === reportTpoFilter || tpoIdentityValues(tpo).includes(reportTpoFilter))
    : null;
  const selectedTpoIdentities = new Set(tpoIdentityValues(selectedReportTpo));
  const isSelectedTpoLog = log => !selectedReportTpo || selectedTpoIdentities.has(normalizePlacementText(placementOwnerValue(log)));
  const visibleTpoList = selectedReportTpo ? [selectedReportTpo] : tpoList;
  const placementLogs = selectedReportTpo ? placementReportLogs.filter(isSelectedTpoLog) : placementReportLogs;
  const isAssignedBranch = (b) => {
    if (!tpoData) return false;
    if (isSuperAdmin && !selectedReportTpo) return true;
    const scopeUser = selectedReportTpo || tpoData;
    const assignedValues = Array.isArray(scopeUser.assignedBranchesArray) && scopeUser.assignedBranchesArray.length
      ? scopeUser.assignedBranchesArray
      : [scopeUser.assignedBranchesArray || scopeUser.assignedBranches || scopeUser.sittingBranch || ''];
    const key = value => String(value || '').trim().toLowerCase().replace(/\bbranches?\b/g, '').replace(/[^a-z0-9]/g, '');
    const assignedBranches = assignedValues.flatMap(value => String(value || '').split(/[\n,;|]+/)).map(key).filter(Boolean);
    const target = key(b);
    return Boolean(target && (assignedBranches.some(value => ['all', 'global', 'globalscope'].includes(value)) || assignedBranches.includes(target)));
  };

  const displayMonthName = new Date(monthFilter + '-01').toLocaleString('default', { month: 'long', year: 'numeric' });
  const targetSourceRows = placementLogs.filter(log => isPlacedStatus(getVal(log, 'status')));
  const targetSourceRowsThisMonth = targetSourceRows.filter(checkPlacementMonth);
  const internationalRowsThisMonth = targetSourceRowsThisMonth.filter(log => log.isInternationalPlacement === true);
  const dualPlacementsThisMonth = targetSourceRowsThisMonth.filter(log => isPlacementTypeMarked(log, 'dual')).length;
  const multiplePlacementsThisMonth = targetSourceRowsThisMonth.filter(log => isPlacementTypeMarked(log, 'multiple')).length;
  const reportTpoIdentities = new Set(tpoList.flatMap(tpoIdentityValues));
  const currentMonthRowsWithoutMatchedTpo = targetSourceRowsThisMonth.filter(log => !reportTpoIdentities.has(normalizePlacementText(placementOwnerValue(log)))).length;
  const placedRowsWithoutUsableDate = targetSourceRows.filter(log => !getPlacementDate(log)).length;
  const targetLogHealthy = dataMeta?.tpoLogSourceHealthy ?? dataMeta?.sheetHealth?.tpoLogs;
  const targetLogLastSyncedAt = dataMeta?.tpoLogSourceReadAt || dataMeta?.sheetLastSuccessfulSyncAt?.tpoLogs || '';

  // 1. BRANCH ENROLLMENTS
  const canonicalBranch = value => {
    const target = normalizeBranch(value);
    return allBranchesList.find(branch => normalizeBranch(branch) === target) || String(value || '').trim();
  };
  const assignedBranches = [...new Set(students.filter(s => isAssignedBranch(s.branch)).map(s => canonicalBranch(s.branch)))].filter(Boolean).sort((a, b) => a.localeCompare(b));
  const branchEnrolls = {};
  const enrollTotals = { Total: 0 };
  mainCourses.forEach(c => enrollTotals[c] = 0);

  assignedBranches.forEach(b => {
    branchEnrolls[b] = { Total: 0 };
    mainCourses.forEach(c => branchEnrolls[b][c] = 0);
  });

  students.forEach(s => {
    const branch = canonicalBranch(s.branch);
    if (isAssignedBranch(s.branch) && branchEnrolls[branch]) {
      const c = getCourse(s.course);
      branchEnrolls[branch][c]++;
      enrollTotals[c]++;
      branchEnrolls[branch].Total++;
      enrollTotals.Total++;
    }
  });

  // 2. BRANCH PLACEMENT MATRIX
  const branchPlaces = {};
  const placeTotals = { International: 0, Total: 0 };
  mainCourses.forEach(c => placeTotals[c] = 0);

  allBranchesList.forEach(b => {
    branchPlaces[b] = { International: 0, Total: 0 };
    mainCourses.forEach(c => branchPlaces[b][c] = 0);
  });

  placementLogs.forEach(log => {
    const b = canonicalBranch(getVal(log, 'branch'));
    const logTpo = normalizePlacementText(placementOwnerValue(log));
    
    // Admins see all, TPOs see only their own placements
    const hasAccessToLog = isSuperAdmin || !logTpo || myIdentities.includes(logTpo);

    if (branchPlaces[b] && checkPlacementMonth(log) && hasAccessToLog) {
      const outcome = placementOutcome(getVal(log, 'status'), effectiveJoiningStatus(log));
      if (outcome.placed) {
        const c = getPlacementCourse(log);
        branchPlaces[b][c]++;
        placeTotals[c]++;
        branchPlaces[b].Total++;
        placeTotals.Total++;
        if (log.isInternationalPlacement === true) {
          branchPlaces[b].International++;
          placeTotals.International++;
        }
      }
    }
  });

  // 3. BRANCH VS TPO STATUS
  const branchTPO = {};
  // Determine which TPOs to show as columns based on access level
  const displayTpos = isSuperAdmin
    ? visibleTpoList.map(person => ({ key: reportTpoKey(person) || normalizePlacementText(tpoDisplayName(person)), label: tpoDisplayName(person), person }))
      .filter((entry, index, list) => entry.key && list.findIndex(item => item.key === entry.key) === index)
    : [{ key: reportTpoKey(tpoData) || 'my-placements', label: tpoDisplayName(tpoData), person: tpoData }];
  
  allBranchesList.forEach(b => {
    branchTPO[b] = { Total: 0 };
    displayTpos.forEach(tpo => branchTPO[b][tpo.key] = 0);
  });

  placementLogs.forEach(log => {
    const b = canonicalBranch(getVal(log, 'branch'));
    const logTpoRaw = placementOwnerValue(log);
    const logTpo = normalizePlacementText(logTpoRaw);

    if (branchTPO[b] && checkPlacementMonth(log)) {
      const outcome = placementOutcome(getVal(log, 'status'), effectiveJoiningStatus(log));
      if (outcome.placed) {
        
        // Find matching column
        const matchedTpoColumn = displayTpos.find(tpo => {
           const identities = tpoIdentityValues(tpo.person);
           return identities.includes(logTpo);
        });

        if (matchedTpoColumn && branchTPO[b][matchedTpoColumn.key] !== undefined) {
          branchTPO[b][matchedTpoColumn.key]++;
          branchTPO[b].Total++;
        }
      }
    }
  });

  // 4. PIPELINE TRACKER
  const pipeline = {};
  mainCourses.forEach(c => pipeline[c] = { placed: 0, joined: 0, offers: 0, notJoined: 0, pendingJoining: 0, dual: 0, multiple: 0 });

  placementLogs.forEach(log => {
    const logTpo = normalizePlacementText(placementOwnerValue(log));
    const hasAccessToLog = isSuperAdmin || !logTpo || myIdentities.includes(logTpo);

    if (!checkPlacementMonth(log) || !hasAccessToLog) return;
    
    const c = getPlacementCourse(log);
    if (!pipeline[c]) return;
    const outcome = placementOutcome(getVal(log, 'status'), effectiveJoiningStatus(log));
    if (outcome.placed) pipeline[c].placed++;
    if (isPlacementTypeMarked(log, 'dual')) pipeline[c].dual++;
    if (isPlacementTypeMarked(log, 'multiple')) pipeline[c].multiple++;
    if (outcome.joined) pipeline[c].joined++;
    if (outcome.offer) pipeline[c].offers++;
    if (outcome.notJoined) pipeline[c].notJoined++;
    if (normalizePlacementText(effectiveJoiningStatus(log)) === 'pendingjoining') pipeline[c].pendingJoining++;
  });

  // 5. PENDING STUDENTS
  const pendingByCourse = {};
  const pendTotals = { Total: 0 };
  mainCourses.forEach(c => pendTotals[c] = 0);

  assignedBranches.forEach(b => {
    pendingByCourse[b] = { Total: 0 };
    mainCourses.forEach(c => pendingByCourse[b][c] = 0);
  });
  
  students.forEach(s => {
    const branch = canonicalBranch(s.branch);
    if (isAssignedBranch(s.branch) && pendingByCourse[branch]) {
      if (isPlacementEligiblePending(s.placementStatus, s.coursePercentage)) {
        const c = getCourse(s.course);
        pendingByCourse[branch][c]++;
        pendTotals[c]++;
        pendingByCourse[branch].Total++;
        pendTotals.Total++;
      }
    }
  });

  // TPO ACTIVITY LOGIC
  const tpoActivity = visibleTpoList.map(t => {
    const targetName = normalizePlacementText(tpoDisplayName(t));
    const tpoIdentities = tpoIdentityValues(t);
    
    // 🚨 Find manual stats for this TPO in the selected month
    const currentMonthPrefix = monthFilter; // "YYYY-MM" format
    const manualStats = tpoStatsData.filter(stat => {
      const statUser = normalizePlacementText(getVal(stat, 'user'));
      return matchesTpoStatsOwner(stat, t) && (tpoIdentities.includes(statUser) || (isTpo && !isSuperAdmin))
        && getTpoActivityMonth(stat) === currentMonthPrefix;
    }).at(-1);
    const reportTarget = getMonthlyTarget(t, currentMonthPrefix);

    // Application totals come from OpeningApplied; TPO_Log is only the status history.
    const appsForTpo = applications.filter(application => {
      const owner = normalizePlacementText(getVal(application, 'tponame'));
      return owner && tpoIdentities.includes(owner) && checkMonth(getVal(application, 'date') || getVal(application, 'timestamp'));
    });

    // Joining Status from TPO Logs
    const logs = placementLogs.filter(log => {
       const logTpo = normalizePlacementText(placementOwnerValue(log));
       return checkPlacementMonth(log) && tpoIdentities.includes(logTpo);
    });
    
    const joined = logs.filter(log => placementOutcome(getVal(log, 'status'), effectiveJoiningStatus(log)).joined).length;
    const notJoined = logs.filter(log => placementOutcome(getVal(log, 'status'), effectiveJoiningStatus(log)).notJoined).length;
    const autoUniqueCompanies = new Set(logs.map(log => normalizePlacementText(getVal(log, 'companyname') || getVal(log, 'company'))).filter(Boolean)).size;

    // Drives Conducted from Event Sheet
    const tpoEvents = events.filter(e => checkMonth(e.date) && tpoIdentities.includes(normalizePlacementText(e.tpo)));
    const drivesConducted = tpoEvents.filter(e => (e.type || '').toLowerCase().includes('drive')).length;

    const legacyActivity = {
      companyNamesVisited: manualStats ? getVal(manualStats, 'companynamesvisited') : '',
      posterLinks: manualStats ? getVal(manualStats, 'posterlinks') : '',
      videoLinks: manualStats ? getVal(manualStats, 'videolinks') : '',
      linkedinLinks: manualStats ? getVal(manualStats, 'linkedinlinks') : '',
      instagramLinks: manualStats ? getVal(manualStats, 'instagramlinks') : ''
    };
    const activityItems = activityItemsFromStats(manualStats);
    const companyItems = [...new Map(activityItems.flatMap(item => item.type === 'company_visit' ? item.companies || [] : [])
      .map(name => [normalizePlacementText(name), name]).filter(([key]) => key)).values()];

    return {
      tpo: tpoDisplayName(t),
      reportTarget,
      reportMonth: currentMonthPrefix,
      hasActivitySession: Boolean(manualStats),
      companiesVisited: manualStats ? (companyItems.length || parseInt(manualStats['Companies Visited'] || 0, 10) || 0) : autoUniqueCompanies,
      branchVideos: manualStats ? (activityItems.some(item => ['instagram_video', 'linkedin_video'].includes(item.type))
        ? activityItems.filter(item => ['instagram_video', 'linkedin_video'].includes(item.type) && getActivityPostingStatus(item) === 'completed' && item.value).length
        : parseInt(manualStats['Branch Videos'] || 0, 10) || 0) : 0,
      branchPosters: manualStats ? (activityItems.some(item => ['instagram_poster', 'linkedin_post'].includes(item.type))
        ? activityItems.filter(item => ['instagram_poster', 'linkedin_post'].includes(item.type) && getActivityPostingStatus(item) === 'completed' && item.value).length
        : parseInt(manualStats['Branch Posters'] || 0, 10) || 0) : 0,
      ...legacyActivity,
      activityItems,
      companyItems,
      posterItems: activityItems.filter(item => ['instagram_poster', 'linkedin_post'].includes(item.type)),
      videoItems: activityItems.filter(item => ['instagram_video', 'linkedin_video'].includes(item.type)),
      drivesConducted: drivesConducted,
      joining: joined,
      notJoining: notJoined,
      totalApps: appsForTpo.length
    };
  });

  const submitActivityStats = async (e) => {
    e.preventDefault();
    const activityItems = activityForm.activityItems.map(item => item.type === 'company_visit'
      ? { type: item.type, companies: (item.companies || []).slice(0, 10).map(company => String(company || '').trim()).filter(Boolean) }
      : { type: item.type, title: String(item.title || '').trim(), value: String(item.value || '').trim(), postingStatus: getActivityPostingStatus(item) })
      .filter(item => item.type === 'company_visit' ? item.companies.length > 0 : (item.title || item.value));
    const invalidLinkItem = activityItems.find(item => {
      if (item.type === 'company_visit') return false;
      if (item.postingStatus === 'completed' && !item.value) return true;
      if (!item.value) return false;
      try { return !['http:', 'https:'].includes(new URL(item.value).protocol); } catch { return true; }
    });
    if (invalidLinkItem) {
      setToast({ type: 'error', title: 'Check the activity link', message: invalidLinkItem.postingStatus === 'completed' && !invalidLinkItem.value
        ? `Add the published link or set ${getActivityTypeLabel(invalidLinkItem.type)} to Pending to post.`
        : `Enter a valid http or https link for ${getActivityTypeLabel(invalidLinkItem.type)}.` });
      return;
    }
    const companyNames = activityItems.filter(item => item.type === 'company_visit').flatMap(item => item.companies);
    const uniqueCompanyNames = [...new Map(companyNames.map(company => [company.toLowerCase(), company])).values()];
    const instagramPostLinks = activityItems.filter(item => item.type === 'instagram_poster' && item.postingStatus === 'completed' && item.value).map(item => item.value);
    const instagramVideoLinks = activityItems.filter(item => item.type === 'instagram_video' && item.postingStatus === 'completed' && item.value).map(item => item.value);
    const linkedinPostLinks = activityItems.filter(item => item.type === 'linkedin_post' && item.postingStatus === 'completed' && item.value).map(item => item.value);
    const linkedinVideoLinks = activityItems.filter(item => item.type === 'linkedin_video' && item.postingStatus === 'completed' && item.value).map(item => item.value);
    const posterLinks = [...instagramPostLinks, ...linkedinPostLinks];
    const videoLinks = [...instagramVideoLinks, ...linkedinVideoLinks];
    setIsSubmitting(true);
    try {
      const res = await axios.post(`${API_BASE}/api/tpo/activity`, {
        tpoName: activityForm.tpoName || tpoData?.name || tpoData?.userName,
        companiesVisited: uniqueCompanyNames.length,
        branchVideos: videoLinks.length,
        branchPosters: posterLinks.length,
        reportMonth: activityForm.reportMonth,
        activityItems,
        companyNamesVisited: uniqueCompanyNames.join('\n'),
        posterLinks: posterLinks.join('\n'),
        videoLinks: videoLinks.join('\n'),
        linkedinLinks: [...linkedinPostLinks, ...linkedinVideoLinks].join('\n'),
        instagramLinks: [...instagramPostLinks, ...instagramVideoLinks].join('\n')
      });
      if (res.data.success) {
        setMonthFilter(activityForm.reportMonth);
        const ownerName = activityForm.tpoName || tpoData?.name || tpoData?.userName;
        const updatedStats = {
          USER: ownerName,
          'Report Month': activityForm.reportMonth,
          'Activity Items': JSON.stringify(activityItems),
          'Company Names Visited': uniqueCompanyNames.join('\n'),
          'Poster Links': posterLinks.join('\n'),
          'Video Links': videoLinks.join('\n'),
          'LinkedIn Links': [...linkedinPostLinks, ...linkedinVideoLinks].join('\n'),
          'Instagram Links': [...instagramPostLinks, ...instagramVideoLinks].join('\n'),
          'Companies Visited': uniqueCompanyNames.length,
          'Branch Videos': videoLinks.length,
          'Branch Posters': posterLinks.length
        };
        setTpoStatsData(current => {
          const matchingIndex = current.findIndex(stat =>
            normalizePlacementText(getVal(stat, 'user')) === normalizePlacementText(ownerName)
            && getTpoActivityMonth(stat) === activityForm.reportMonth
          );
          if (matchingIndex < 0) return [...current, updatedStats];
          return current.map((stat, index) => index === matchingIndex ? { ...stat, ...updatedStats } : stat);
        });
        setShowActivityModal(false);
        setToast({ type: 'success', title: activityForm.mode === 'edit' ? 'Activity updated' : 'Activity saved', message: `${activityItems.length} item${activityItems.length === 1 ? '' : 's'} saved for ${activityForm.reportMonth}.` });
      }
    } catch (err) {
      const errorMsg = err.response?.data?.message || err.message || "Unknown error occurred";
      setToast({ type: 'error', title: 'Activity could not be saved', message: errorMsg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddActivityClick = () => {
    const targetName = tpoData?.name || tpoData?.userName || myName;
    const currentMyStat = tpoActivity.find(t => normalizePlacementText(t.tpo) === normalizePlacementText(targetName));
    setActivityForm({
      tpoName: targetName,
      reportMonth: monthFilter,
      activityItems: (currentMyStat?.activityItems || []).map(item => ({ ...item, companies: [...(item.companies || [])] })),
      mode: currentMyStat?.hasActivitySession ? 'edit' : 'add'
    });
    setShowActivityModal(true);
  };

  const handleEditActivityClick = activity => {
    setActivityForm({
      tpoName: activity.tpo,
      reportMonth: activity.reportMonth || monthFilter,
      activityItems: activity.activityItems.map(item => ({ ...item, companies: [...(item.companies || [])] })),
      mode: 'edit'
    });
    setShowActivityModal(true);
  };

  const sendMonthlyReport = async (deliveryMode = 'gifty') => {
    if (!monthFilter || sendingReport) return;
    setSendingReport(deliveryMode);
    setSendReportMessage('');
    try {
      const payload = { month: monthFilter, deliveryMode };
      if (deliveryMode === 'gifty_custom_cc') payload.ccRecipients = selectedReportCcEmails;
      const endpoint = deliveryMode === 'branch' ? '/api/tpo/reports/send-branch' : '/api/tpo/reports/send';
      const response = await axios.post(`${API_BASE}${endpoint}`, payload, { timeout: 60000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'The report could not be sent.');
      if (deliveryMode === 'branch') {
        const branchReports = Array.isArray(response.data.branchReports) ? response.data.branchReports : [];
        const branchNames = branchReports.map(report => report.branch).filter(Boolean);
        const cc = Array.isArray(response.data.cc) ? response.data.cc : [];
        const queuedCount = branchReports.filter(report => report.queued).length;
        const delivery = queuedCount === branchReports.length ? 'queued' : queuedCount ? 'sent or queued' : 'sent';
        const message = `Branch report ${delivery} for ${branchNames.join(', ') || 'assigned branches'} (${displayMonthName})${cc.length ? ` · CC: ${cc.join(', ')}` : ''}.`;
        setSendReportMessage(message);
        setToast({ type: 'success', title: 'Branch report processed', message });
        return;
      }
      const cc = Array.isArray(response.data.cc) ? response.data.cc : [];
      const delivery = response.data.queued ? 'queued as a new email' : 'sent as a new email';
      const message = `Monthly report ${delivery} to ${response.data.to || 'gifty@ipcsglobal.com'}${cc.length ? ` · CC: ${cc.join(', ')}` : ''} (${displayMonthName}).`;
      setSendReportMessage(message);
      setToast({ type: 'success', title: 'Monthly report sent', message });
      if (deliveryMode === 'gifty_custom_cc') setShowReportCcPicker(false);
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'The report could not be sent.';
      setSendReportMessage(message);
      setToast({ type: 'error', title: deliveryMode === 'branch' ? 'Branch report could not be sent' : 'Monthly report could not be sent', message });
    } finally {
      setSendingReport('');
    }
  };

  const loadReferralPreview = async () => {
    if (!isSuperAdmin || !referralMonth || loadingReferralPreview) return;
    setLoadingReferralPreview(true);
    setReferralPreviewError('');
    try {
      const response = await withCacheSyncRetry(() => axios.get(`${API_BASE}/api/admin/referral-mail/preview`, { params: { month: referralMonth }, timeout: 30000 }));
      if (!response.data?.success) throw new Error(response.data?.message || 'The referral preview could not be prepared.');
      const reports = Array.isArray(response.data.reports) ? response.data.reports : [];
      setReferralPreview({ ...response.data, reports });
      setSelectedReferralBranch(current => reports.some(report => report.branch === current) ? current : reports[0]?.branch || '');
    } catch (error) {
      setReferralPreview(null);
      setReferralPreviewError(error.response?.data?.message || error.message || 'The referral preview could not be prepared.');
    } finally {
      setLoadingReferralPreview(false);
    }
  };

  const sendReviewedReferral = async () => {
    const report = referralPreview?.reports?.find(item => item.branch === selectedReferralBranch);
    if (!report || sendingReferral || !report.recipient || report.sendBlocked) return;
    const confirmed = window.confirm(`Send the ${referralPreview.monthLabel} referral email for ${report.branch}?\n\nTo: ${report.recipient}\nCC: ${report.cc.join(', ') || 'None'}\nStudents: ${report.registeredStudents}\nReferrals: ${report.referralCount}\n\nThe email will be sent only for this branch.`);
    if (!confirmed) return;
    setSendingReferral(true);
    try {
      const response = await axios.post(`${API_BASE}/api/admin/referral-mail/send`, { month: referralPreview.period, branch: report.branch, reviewHash: report.reviewHash }, { timeout: 60000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'The referral email could not be sent.');
      const delivery = response.data.deliveries?.[0];
      const message = delivery?.reason || `${report.branch}: ${delivery?.status || 'processed'} (${delivery?.students ?? report.registeredStudents} students, ${delivery?.referrals ?? report.referralCount} referrals).`;
      setToast({ type: delivery?.status === 'failed' || delivery?.status === 'review' ? 'error' : 'success', title: 'Referral email processed', message });
      await loadReferralPreview();
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'The referral email could not be sent.';
      setReferralPreviewError(message);
      setToast({ type: 'error', title: 'Referral email was not sent', message });
    } finally {
      setSendingReferral(false);
    }
  };

  const selectedReferralReport = referralPreview?.reports?.find(item => item.branch === selectedReferralBranch) || null;

  const reportStyles = `
    .rt-tabs { display: flex; gap: 15px; margin-bottom: 30px; overflow-x: auto; padding-bottom: 10px; }
    .rt-tab { background: var(--card-bg); border: 1px solid var(--card-border); color: var(--text-muted); padding: 14px 28px; border-radius: 30px; cursor: pointer; white-space: nowrap; font-weight: bold; font-size: 1.05rem; transition: all 0.2s; display: flex; align-items: center; gap: 10px; }
    .rt-tab:hover { background: #1e293b; color: #fff; }
    .rt-tab.active { background: rgba(56, 189, 248, 0.15); color: var(--accent-primary); border-color: var(--accent-primary); box-shadow: 0 4px 15px rgba(56, 189, 248, 0.2); }
    .referral-preview-grid { display: grid; grid-template-columns: minmax(230px, .72fr) minmax(0, 1.7fr); gap: 14px; margin-top: 16px; }
    @media (max-width: 820px) { .referral-preview-grid { grid-template-columns: minmax(0, 1fr); } }
    .report-cc-search { display: flex; align-items: center; gap: 9px; width: 100%; box-sizing: border-box; margin: 0 0 9px; padding: 10px 11px; border: 1px solid rgba(148,163,184,.22); border-radius: 9px; background: #0b1220; }
    .report-cc-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: #e5edf7; font: inherit; font-size: .86rem; }
    .report-cc-search input::placeholder { color: #718096; }
    .report-cc-search button { border: 0; background: transparent; color: #94a3b8; cursor: pointer; font-size: 1.15rem; line-height: 1; }
    .report-cc-table { overflow: hidden; border: 1px solid rgba(148,163,184,.18); border-radius: 9px; }
    .report-cc-row { display: grid; grid-template-columns: 22px minmax(125px, 1.1fr) minmax(90px, .75fr) minmax(145px, 1.25fr); align-items: center; gap: 10px; }
    .report-cc-heading { padding: 8px 11px; background: #182235; color: #94a3b8; font-size: .68rem; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
    .report-cc-list { max-height: min(38vh, 330px); overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; scroll-behavior: smooth; scrollbar-gutter: stable; }
    .report-cc-person { box-sizing: border-box; min-height: 58px; padding: 8px 11px; border-top: 1px solid rgba(148,163,184,.1); background: #111a2a; cursor: pointer; transition: background .15s ease; }
    .report-cc-person:hover { background: #1a2940; }
    .report-cc-person:has(input:checked) { background: rgba(37,99,235,.13); }
    .report-cc-checkbox { display: grid; place-items: center; }
    .report-cc-person input { width: 16px; height: 16px; margin: 0; accent-color: #38bdf8; }
    .report-cc-identity, .report-cc-branch, .report-cc-email { min-width: 0; overflow-wrap: anywhere; }
    .report-cc-identity b { display: block; color: #e5edf7; font-size: .82rem; line-height: 1.25; }
    .report-cc-identity span { display: block; margin-top: 3px; color: #8fa2bb; font-size: .72rem; line-height: 1.25; }
    .report-cc-branch { color: #cbd5e1; font-size: .76rem; line-height: 1.35; }
    .report-cc-email { color: #7dd3fc; font-size: .75rem; line-height: 1.35; }
    .report-cc-empty { padding: 16px 12px; color: #94a3b8; font-size: .83rem; }
    .report-month-control { position: relative; }
    .report-month-trigger { display: inline-flex; align-items: center; gap: 11px; min-width: 224px; padding: 8px 13px 8px 9px; border: 1px solid rgba(45,212,191,.42); border-radius: 12px; color: #f1f5f9; background: linear-gradient(145deg, rgba(15,23,42,.98), rgba(10,16,29,.98)); box-shadow: inset 0 1px 0 rgba(255,255,255,.045), 0 8px 24px rgba(2,6,23,.25); cursor: pointer; text-align: left; transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease; }
    .report-month-trigger:hover, .report-month-trigger[aria-expanded="true"] { border-color: rgba(45,212,191,.8); box-shadow: inset 0 1px 0 rgba(255,255,255,.06), 0 0 0 3px rgba(20,184,166,.1), 0 12px 30px rgba(2,6,23,.34); }
    .report-month-trigger:active { transform: translateY(1px); }
    .report-month-icon { width: 40px; height: 40px; display: grid; place-items: center; flex: 0 0 auto; border: 1px solid rgba(45,212,191,.18); border-radius: 10px; color: #5eead4; background: linear-gradient(145deg, rgba(20,184,166,.2), rgba(14,116,144,.1)); }
    .report-month-copy { display: grid; gap: 2px; flex: 1; }
    .report-month-eyebrow { color: #64748b; font-size: .61rem; font-weight: 850; letter-spacing: .13em; line-height: 1; }
    .report-month-value { color: #ccfbf1; font-size: 1rem; font-weight: 800; letter-spacing: -.015em; white-space: nowrap; }
    .report-month-chevron { color: #64748b; transition: transform .18s ease; }
    .report-month-trigger[aria-expanded="true"] .report-month-chevron { transform: rotate(180deg); color: #5eead4; }
    .report-month-popover { position: fixed; z-index: 100000; width: min(340px, calc(100vw - 32px)); box-sizing: border-box; padding: 17px; border: 1px solid rgba(45,212,191,.2); border-radius: 17px; color: #e2e8f0; background: radial-gradient(ellipse at 5% 0%, rgba(13,148,136,.13), transparent 48%), linear-gradient(145deg, #111a2a, #0b1220 74%); box-shadow: 0 24px 70px rgba(0,0,0,.58), inset 0 1px 0 rgba(255,255,255,.045); animation: report-month-pop .16s ease-out; transform-origin: top right; }
    .report-month-popover-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; }
    .report-month-popover-title { display: flex; align-items: center; gap: 8px; color: #99f6e4; font-size: .67rem; font-weight: 850; letter-spacing: .12em; }
    .report-month-close { width: 30px; height: 30px; display: grid; place-items: center; border: 1px solid rgba(148,163,184,.13); border-radius: 8px; color: #94a3b8; background: rgba(15,23,42,.58); cursor: pointer; }
    .report-month-close:hover { color: #e2e8f0; border-color: rgba(148,163,184,.32); background: rgba(30,41,59,.75); }
    .report-month-year { display: grid; grid-template-columns: 40px 1fr 40px; align-items: center; gap: 9px; margin-bottom: 13px; padding: 8px 9px; border: 1px solid rgba(148,163,184,.1); border-radius: 12px; background: rgba(2,6,23,.25); }
    .report-month-year-button { width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid rgba(148,163,184,.12); border-radius: 10px; color: #cbd5e1; background: #121d2e; cursor: pointer; transition: .16s ease; }
    .report-month-year-button:hover { color: #5eead4; border-color: rgba(45,212,191,.35); background: rgba(13,148,136,.12); }
    .report-month-year-label { display: grid; justify-items: center; gap: 1px; }
    .report-month-year-label small { color: #64748b; font-size: .58rem; font-weight: 850; letter-spacing: .16em; }
    .report-month-year-label strong { color: #f8fafc; font-size: 1.42rem; line-height: 1.1; letter-spacing: -.04em; }
    .report-month-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; }
    .report-month-cell { position: relative; min-height: 48px; border: 1px solid rgba(148,163,184,.1); border-radius: 10px; color: #aebed1; background: rgba(15,23,42,.72); font: inherit; font-size: .82rem; font-weight: 750; cursor: pointer; transition: border-color .16s ease, color .16s ease, background .16s ease, transform .16s ease; }
    .report-month-cell:hover { transform: translateY(-1px); border-color: rgba(45,212,191,.42); color: #f0fdfa; background: rgba(13,148,136,.13); }
    .report-month-cell.current:not(.selected) { border-color: rgba(45,212,191,.35); color: #5eead4; }
    .report-month-cell.current:not(.selected)::after { position: absolute; right: 6px; top: 6px; width: 4px; height: 4px; border-radius: 50%; background: #2dd4bf; content: ''; }
    .report-month-cell.selected { border-color: rgba(45,212,191,.85); color: #ecfdf5; background: linear-gradient(145deg, rgba(13,148,136,.7), rgba(15,118,110,.5)); box-shadow: 0 5px 16px rgba(13,148,136,.18), inset 0 1px 0 rgba(255,255,255,.12); }
    .report-month-footer { display: flex; justify-content: space-between; align-items: center; gap: 9px; margin-top: 14px; padding-top: 12px; border-top: 1px solid rgba(148,163,184,.1); }
    .report-month-selected-label { overflow: hidden; color: #64748b; font-size: .68rem; text-overflow: ellipsis; white-space: nowrap; }
    .report-month-today { display: inline-flex; align-items: center; gap: 7px; padding: 8px 10px; border: 1px solid rgba(45,212,191,.25); border-radius: 9px; color: #99f6e4; background: rgba(13,148,136,.1); font-size: .72rem; font-weight: 800; cursor: pointer; white-space: nowrap; transition: .16s ease; }
    .report-month-today:hover { border-color: rgba(45,212,191,.58); background: rgba(13,148,136,.2); }
    @keyframes report-month-pop { from { opacity: 0; transform: translateY(-5px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @media (max-width: 600px) {
      .report-cc-picker { right: 0 !important; padding: 12px !important; }
      .report-month-trigger { min-width: 195px; }
      .report-cc-heading { display: none; }
      .report-cc-row { grid-template-columns: 22px minmax(0, 1fr); gap: 8px; }
      .report-cc-identity { grid-column: 2; }
      .report-cc-branch, .report-cc-email { grid-column: 2; }
      .report-cc-person { padding: 9px 10px; }
    }
    
    .hero-card { background: #0f1523; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; margin-bottom: 3rem; box-shadow: 0 10px 30px rgba(0,0,0,0.3); }
    .hc-header { background: linear-gradient(90deg, #0284c7, #3b82f6); color: #fff; padding: 22px 30px; font-size: 1.4rem; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; display: flex; justify-content: space-between; align-items: center; }
    .hc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1px; background: #1e293b; }
    .hc-item { background: #0f1523; padding: 25px 30px; }
    .hc-label { font-size: 0.9rem; color: #94a3b8; text-transform: uppercase; margin-bottom: 10px; font-weight: bold; letter-spacing: 0.5px; }
    .hc-value { font-size: 1.4rem; color: #fff; font-weight: 700; word-break: break-word; }
    .hc-subheader { background: #161e2e; color: var(--accent-primary); padding: 18px 30px; font-weight: bold; font-size: 1.2rem; border-top: 1px solid #1e293b; border-bottom: 1px solid #1e293b; display: flex; align-items: center; gap: 10px; }
    
    .data-table-wrap { background: #0f1523; border: 1px solid #1e293b; border-radius: 16px; overflow: hidden; margin-bottom: 3rem; box-shadow: 0 4px 20px rgba(0,0,0,0.15); }
    .data-table-head { background: #161e2e; padding: 22px 30px; font-weight: bold; font-size: 1.25rem; color: #fff; border-bottom: 1px solid #1e293b; display: flex; justify-content: space-between; align-items: center; }
    .dt { width: 100%; border-collapse: collapse; }
    .dt th { background: #0f1523; color: #94a3b8; padding: 18px 25px; text-align: center; font-size: 1rem; text-transform: uppercase; border-bottom: 1px solid #1e293b; white-space: nowrap; font-weight: 800; border-right: 1px solid #1e293b; }
    .dt th:first-child { text-align: left; }
    .dt td { padding: 18px 25px; color: #cbd5e1; border-bottom: 1px solid #1e293b; font-size: 1.15rem; text-align: center; border-right: 1px solid #1e293b; font-weight: 600; }
    .dt td:first-child { text-align: left; color: #fff; }
    .dt tr:hover td { background: #161e2e; }
    .dt .dt-total { color: var(--accent-primary); font-weight: 800; background: rgba(56, 189, 248, 0.05); }
    .dt .dt-zero { color: #475569; font-weight: 400; }
    .dt tfoot td { background: rgba(255,255,255,0.05); font-weight: 800; color: #fff; font-size: 1.25rem; border-top: 2px solid var(--accent-primary); border-bottom: none; }
  `;

  return (
    <Layout>
      <style>{reportStyles}</style>
      <div className="page-container" style={{ padding: 0 }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <h1 style={{ fontSize: '2.4rem', margin: '0 0 8px 0' }}>Live Analytics Reports</h1>
            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '1.1rem' }}>Comprehensive tracking, matrices, and placement data.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div ref={monthPickerRef} className="report-month-control">
              <button type="button" className="report-month-trigger" aria-label={`Choose report month, currently ${monthLabel}`} aria-haspopup="dialog" aria-expanded={showMonthPicker} onClick={() => {
                if (!showMonthPicker) {
                  const selectedYear = Number(String(monthFilter).slice(0, 4));
                  setMonthPickerYear(Number.isInteger(selectedYear) && selectedYear > 0 ? selectedYear : today.getFullYear());
                  const anchor = monthPickerRef.current?.getBoundingClientRect();
                  if (anchor) {
                    const width = Math.min(340, window.innerWidth - 32);
                    setMonthPickerPosition({ top: anchor.bottom + 11, left: Math.max(16, Math.min(anchor.right - width, window.innerWidth - width - 16)) });
                  }
                  setShowMonthPicker(true);
                  return;
                }
                setShowMonthPicker(false);
              }}>
                <span className="report-month-icon"><CalendarBlank size={20} weight="duotone" /></span>
                <span className="report-month-copy"><span className="report-month-eyebrow">REPORT MONTH</span><span className="report-month-value">{monthLabel}</span></span>
                <CaretDown className="report-month-chevron" size={16} weight="bold" />
              </button>
            </div>
            {showMonthPicker && monthPickerPosition && createPortal(
              <div ref={monthPickerPopoverRef} className="report-month-popover" role="dialog" aria-label="Choose report month" style={monthPickerPosition}>
                <div className="report-month-popover-top">
                  <span className="report-month-popover-title"><CalendarBlank size={15} weight="fill" /> SELECT REPORT MONTH</span>
                  <button type="button" className="report-month-close" aria-label="Close month picker" onClick={() => setShowMonthPicker(false)}><X size={15} weight="bold" /></button>
                </div>
                <div className="report-month-year">
                  <button type="button" className="report-month-year-button" aria-label="Previous year" onClick={() => setMonthPickerYear(year => year - 1)}><CaretLeft size={17} weight="bold" /></button>
                  <div className="report-month-year-label"><small>YEAR</small><strong>{monthPickerYear}</strong></div>
                  <button type="button" className="report-month-year-button" aria-label="Next year" onClick={() => setMonthPickerYear(year => year + 1)}><CaretRight size={17} weight="bold" /></button>
                </div>
                <div className="report-month-grid">
                  {monthNames.map((name, index) => {
                    const value = `${monthPickerYear}-${String(index + 1).padStart(2, '0')}`;
                    const selected = monthFilter === value;
                    const current = currentMonthStr === value;
                    return <button key={value} type="button" className={`report-month-cell${selected ? ' selected' : ''}${current ? ' current' : ''}`} aria-pressed={selected} aria-label={`${name} ${monthPickerYear}`} onClick={() => { setMonthFilter(value); setShowMonthPicker(false); }}>{name}</button>;
                  })}
                </div>
                <div className="report-month-footer">
                  <span className="report-month-selected-label">Selected · {monthLabel}</span>
                  <button type="button" className="report-month-today" onClick={() => { setMonthFilter(currentMonthStr); setMonthPickerYear(today.getFullYear()); setShowMonthPicker(false); }}><CalendarBlank size={14} weight="fill" /> This month</button>
                </div>
              </div>, document.body
            )}
            {isSuperAdmin && <select aria-label="Filter reports by TPO" className="sleek-input" style={{ background: '#0f1523', border: '1px solid var(--card-border)', color: 'var(--text-main)', fontWeight: 700, padding: '12px 16px', minWidth: '210px' }} value={reportTpoFilter} onChange={event => setReportTpoFilter(event.target.value)}>
              <option value="all">All TPOs</option>
              {tpoList.map((tpo, index) => <option key={`${reportTpoKey(tpo)}-${index}`} value={reportTpoKey(tpo)}>{tpo.userName || tpo.name || tpo.email}</option>)}
            </select>}
            {canSendMonthlyReport && <>
              <button type="button" onClick={() => sendMonthlyReport('gifty')} disabled={reportLoading || Boolean(sendingReport) || !monthFilter} title="To Gifty · CC the sending account" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '10px', border: '1px solid rgba(52,211,153,.4)', background: 'linear-gradient(120deg, rgba(16,185,129,.2), rgba(14,165,233,.17))', color: '#a7f3d0', fontWeight: 800, cursor: reportLoading || sendingReport ? 'wait' : 'pointer', opacity: reportLoading || sendingReport ? .65 : 1 }}>
                {sendingReport === 'gifty' ? <CircleNotch size={17} className="ph-spin" /> : <PaperPlaneTilt size={17} weight="fill" />}
                {sendingReport === 'gifty' ? 'Sending…' : 'Send monthly report'}
              </button>
              <button type="button" onClick={() => sendMonthlyReport('branch')} disabled={Boolean(sendingReport) || !monthFilter} title="Send one branch-only report to each specifically assigned branch. Gifty and Rakesh are copied." style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '10px', border: '1px solid rgba(96,165,250,.42)', background: 'linear-gradient(120deg, rgba(59,130,246,.2), rgba(139,92,246,.17))', color: '#dbeafe', fontWeight: 800, cursor: sendingReport ? 'wait' : 'pointer', opacity: sendingReport ? .65 : 1 }}>
                {sendingReport === 'branch' ? <CircleNotch size={17} className="ph-spin" /> : <Buildings size={17} weight="fill" />}
                {sendingReport === 'branch' ? 'Sending branch report…' : 'Send branch report'}
              </button>
              <div>
                <button type="button" onClick={() => setShowReportCcPicker(value => !value)} disabled={reportLoading || Boolean(sendingReport) || !monthFilter} aria-expanded={showReportCcPicker} title="Choose additional people to copy on this report" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '10px', border: '1px solid rgba(96,165,250,.42)', background: 'linear-gradient(120deg, rgba(59,130,246,.2), rgba(139,92,246,.17))', color: '#bfdbfe', fontWeight: 800, cursor: reportLoading || sendingReport ? 'wait' : 'pointer', opacity: reportLoading || sendingReport ? .65 : 1 }}>
                  <UsersThree size={17} weight="fill" />
                  {selectedReportCcEmails.length ? `Choose CC (${selectedReportCcEmails.length + 1})` : 'Choose CC recipients'}
                  <span aria-hidden="true">▾</span>
                </button>
                {showReportCcPicker && createPortal(
                  <div role="presentation" onClick={event => { if (event.target === event.currentTarget) setShowReportCcPicker(false); }} style={{ position: 'fixed', inset: 0, zIndex: 99999, isolation: 'isolate', display: 'flex', justifyContent: 'center', alignItems: 'center', overflowY: 'auto', boxSizing: 'border-box', padding: '24px 16px', background: 'rgba(2,6,23,.92)', backdropFilter: 'blur(8px)' }}>
                  <div role="dialog" aria-modal="true" aria-label="Choose monthly report CC recipients" className="report-cc-picker" style={{ position: 'relative', width: 'min(680px, 100%)', maxHeight: 'min(82dvh, 760px)', overflowY: 'auto', boxSizing: 'border-box', padding: '16px', borderRadius: '16px', border: '1px solid rgba(96,165,250,.42)', background: 'linear-gradient(155deg, #121c2d, #0f1725 72%)', boxShadow: '0 28px 90px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.04)', color: '#e5edf7' }} onClick={event => event.stopPropagation()}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '13px' }}>
                    <div>
                      <strong style={{ display: 'block', fontSize: '1rem' }}>Send report with CC</strong>
                      <span style={{ display: 'block', marginTop: '4px', color: '#94a3b8', fontSize: '.82rem' }}>The report goes to Gifty. Your account and Rakesh are always copied.</span>
                    </div>
                    <button type="button" aria-label="Close CC recipient list" onClick={() => setShowReportCcPicker(false)} style={{ border: 0, background: 'transparent', color: '#94a3b8', fontSize: '1.2rem', cursor: 'pointer' }}>×</button>
                  </div>
                  <div style={{ display: 'grid', gap: '7px', marginBottom: '12px' }}>
                    <div style={{ padding: '9px 10px', borderRadius: '8px', background: 'rgba(16,185,129,.1)', border: '1px solid rgba(52,211,153,.2)', fontSize: '.82rem' }}><b>To</b> · Gifty · gifty@ipcsglobal.com</div>
                    <div style={{ padding: '9px 10px', borderRadius: '8px', background: 'rgba(148,163,184,.08)', border: '1px solid rgba(148,163,184,.16)', fontSize: '.82rem' }}><b>CC · Always</b> · {tpoData?.name || tpoData?.userName || 'Your account'}{senderEmail ? ` · ${senderEmail}` : ''}</div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '9px', padding: '9px 10px', borderRadius: '8px', background: 'rgba(148,163,184,.08)', border: '1px solid rgba(148,163,184,.16)', fontSize: '.82rem', cursor: 'not-allowed' }}>
                      <input type="checkbox" checked disabled readOnly />
                      <span><b>CC · Required</b> · Rakesh · rakesh@ipcsglobal.com</span>
                    </label>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '8px' }}>
                    <div style={{ color: '#94a3b8', fontSize: '.75rem', fontWeight: 800, letterSpacing: '.06em', textTransform: 'uppercase' }}>Additional recipients</div>
                    <span style={{ color: '#64748b', fontSize: '.75rem' }}>{filteredReportRecipients.length} of {selectableReportRecipients.length} people</span>
                  </div>
                  {reportRecipientsLoading ? <div style={{ padding: '16px 8px', color: '#94a3b8', fontSize: '.85rem' }}><CircleNotch size={15} className="ph-spin" /> Loading portal users…</div>
                    : reportRecipientsError ? <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '10px', borderRadius: '8px', color: '#fecaca', background: 'rgba(127,29,29,.25)', fontSize: '.82rem' }}><span>{reportRecipientsError}</span><button type="button" onClick={() => setReportRecipientsReloadKey(value => value + 1)} style={{ flexShrink: 0, padding: '6px 10px', border: '1px solid rgba(248,113,113,.45)', borderRadius: '7px', background: 'transparent', color: '#fecaca', cursor: 'pointer' }}>Retry</button></div>
                      : <>
                        <div className="report-cc-search" role="search">
                          <MagnifyingGlass size={17} color="#94a3b8" />
                          <input aria-label="Search portal recipients" type="search" value={reportRecipientSearch} onChange={event => setReportRecipientSearch(event.target.value)} placeholder="Search name, role, branch, or email" />
                          {reportRecipientSearch && <button type="button" onClick={() => setReportRecipientSearch('')} aria-label="Clear recipient search">×</button>}
                        </div>
                        <div className="report-cc-table" role="table" aria-label="Portal recipients">
                          <div className="report-cc-row report-cc-heading" role="row">
                            <span aria-hidden="true" />
                            <span role="columnheader">Person / role</span>
                            <span role="columnheader">Branch</span>
                            <span role="columnheader">Email</span>
                          </div>
                          <div className="report-cc-list" role="rowgroup">
                            {filteredReportRecipients.length ? filteredReportRecipients.map(recipient => <label className="report-cc-row report-cc-person" role="row" key={recipient.email}>
                              <span role="cell" className="report-cc-checkbox"><input aria-label={`Select ${recipient.name}`} type="checkbox" checked={selectedReportCcEmails.includes(recipient.email)} onChange={() => setSelectedReportCcEmails(current => current.includes(recipient.email) ? current.filter(email => email !== recipient.email) : [...current, recipient.email])} /></span>
                              <span role="cell" className="report-cc-identity"><b>{recipient.name}</b><span>{recipient.position || 'Portal user'}</span></span>
                              <span role="cell" className="report-cc-branch">{recipient.branch || '—'}</span>
                              <span role="cell" className="report-cc-email">{recipient.email}</span>
                            </label>) : <div className="report-cc-empty">{normalizedRecipientSearch ? 'No people match that search.' : 'No other portal users are available.'}</div>}
                          </div>
                        </div>
                      </>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginTop: '13px' }}>
                    <span style={{ color: '#94a3b8', fontSize: '.75rem' }}>{selectedReportCcEmails.length} additional selected</span>
                    <button type="button" onClick={() => sendMonthlyReport('gifty_custom_cc')} disabled={reportLoading || Boolean(sendingReport) || !monthFilter || reportRecipientsLoading || Boolean(reportRecipientsError)} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 13px', borderRadius: '9px', border: '1px solid rgba(52,211,153,.4)', background: 'linear-gradient(120deg, rgba(16,185,129,.25), rgba(14,165,233,.19))', color: '#a7f3d0', fontWeight: 800, cursor: 'pointer', opacity: sendingReport ? .65 : 1 }}>
                      {sendingReport === 'gifty_custom_cc' ? <CircleNotch size={16} className="ph-spin" /> : <PaperPlaneTilt size={16} weight="fill" />}
                      {sendingReport === 'gifty_custom_cc' ? 'Sending…' : 'Send report'}
                    </button>
                  </div>
                </div>
                </div>, document.body
                )}
              </div>
            </>}
          </div>
        </div>

        {isSuperAdmin && <section aria-label="Monthly referral email preview" style={{ marginBottom: 22, padding: 20, borderRadius: 16, border: '1px solid rgba(45,212,191,.28)', background: 'linear-gradient(145deg, rgba(15,32,47,.96), rgba(15,21,35,.98))', boxShadow: '0 12px 32px rgba(0,0,0,.18)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 240, flex: 1 }}>
              <span style={{ color: '#5eead4', fontSize: '.7rem', letterSpacing: '.12em', fontWeight: 850 }}>ADMIN · REFERRAL MAIL</span>
              <h2 style={{ margin: '5px 0', color: '#f1f5f9', fontSize: '1.2rem' }}>Review before sending</h2>
              <p style={{ margin: 0, color: '#9caec2', fontSize: '.84rem', lineHeight: 1.55 }}>Each report covers the 26th of the previous month through the 25th of the selected month. Reports are sent automatically at 23:59 on the 25th.</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
              <label style={{ display: 'grid', gap: 4, color: '#9caec2', fontSize: '.68rem', fontWeight: 800, letterSpacing: '.06em' }}>
                MONTH
                <input aria-label="Referral report month" type="month" value={referralMonth} max={currentMonthKey} onChange={event => { setReferralMonth(event.target.value); setReferralPreview(null); setSelectedReferralBranch(''); }} style={{ minHeight: 39, padding: '7px 10px', border: '1px solid #334155', borderRadius: 8, color: '#f8fafc', background: '#0b1220', font: 'inherit', colorScheme: 'dark' }} />
              </label>
              <button type="button" onClick={loadReferralPreview} disabled={loadingReferralPreview || sendingReferral || !referralMonth} style={{ alignSelf: 'end', display: 'inline-flex', alignItems: 'center', gap: 7, minHeight: 39, padding: '9px 13px', border: '1px solid rgba(45,212,191,.4)', borderRadius: 9, color: '#99f6e4', background: 'rgba(13,148,136,.18)', fontWeight: 800, cursor: loadingReferralPreview ? 'wait' : 'pointer', opacity: loadingReferralPreview ? .65 : 1 }}>
                {loadingReferralPreview ? <CircleNotch size={16} className="ph-spin" /> : <MagnifyingGlass size={16} />} {loadingReferralPreview ? 'Preparing…' : 'Build preview'}
              </button>
            </div>
          </div>

          {referralPreviewError && <div role="alert" style={{ marginTop: 13, padding: '10px 12px', borderRadius: 9, border: '1px solid rgba(248,113,113,.35)', color: '#fecaca', background: 'rgba(127,29,29,.2)', fontSize: '.84rem' }}>{referralPreviewError}</div>}

          {referralPreview && <div className="referral-preview-grid">
            <div style={{ minWidth: 0, padding: 14, borderRadius: 12, border: '1px solid rgba(148,163,184,.16)', background: 'rgba(2,6,23,.34)' }}>
              <div style={{ color: '#94a3b8', fontSize: '.68rem', fontWeight: 800, letterSpacing: '.08em' }}>REPORT SNAPSHOT</div>
              <strong style={{ display: 'block', marginTop: 5, color: '#f8fafc' }}>{referralPreview.monthLabel}</strong>
              <div style={{ marginTop: 4, color: '#9caec2', fontSize: '.74rem' }}>Included dates: {referralPreview.rangeLabel}</div>
              <div style={{ marginTop: 5, color: '#94a3b8', fontSize: '.76rem' }}>Source: {referralPreview.source} · {referralPreview.reports.length} branches</div>
              {!referralPreview.reports.length ? <p style={{ color: '#fcd34d', fontSize: '.84rem', lineHeight: 1.5 }}>No branches were found in the MySQL Branches table.</p> : <>
                <label style={{ display: 'grid', gap: 6, marginTop: 15, color: '#a5b4c6', fontSize: '.7rem', fontWeight: 800 }}>
                  BRANCH TO REVIEW
                  <select aria-label="Choose branch referral report" value={selectedReferralBranch} onChange={event => setSelectedReferralBranch(event.target.value)} style={{ width: '100%', minHeight: 39, padding: '8px 10px', border: '1px solid #334155', borderRadius: 8, color: '#f8fafc', background: '#0b1220' }}>
                    {referralPreview.reports.map(report => <option key={report.branch} value={report.branch}>{report.branch} · {report.registeredStudents} students</option>)}
                  </select>
                </label>
                {selectedReferralReport && <>
                  <div style={{ display: 'grid', gap: 7, marginTop: 14, color: '#cbd5e1', fontSize: '.78rem', overflowWrap: 'anywhere' }}>
                    <div><b style={{ color: '#5eead4' }}>To</b> · {selectedReferralReport.recipient || 'No branch email or branch manager found'}</div>
                    <div><b style={{ color: '#5eead4' }}>CC</b> · {selectedReferralReport.cc.join(', ') || 'None'}</div>
                    <div><b style={{ color: '#5eead4' }}>Registered students</b> · {selectedReferralReport.registeredStudents}</div>
                    <div><b style={{ color: '#5eead4' }}>Referrals</b> · {selectedReferralReport.referralCount}</div>
                    <div><b style={{ color: '#5eead4' }}>Delivery state</b> · {selectedReferralReport.status}</div>
                    {selectedReferralReport.deliveryDetails && <>
                      {selectedReferralReport.deliveryDetails.attempts > 0 && <div><b style={{ color: '#5eead4' }}>Attempts</b> · {selectedReferralReport.deliveryDetails.attempts}</div>}
                      {selectedReferralReport.deliveryDetails.availableAt && selectedReferralReport.status === 'PENDING' && <div><b style={{ color: '#5eead4' }}>Next retry</b> · {new Date(selectedReferralReport.deliveryDetails.availableAt).toLocaleString()}</div>}
                      {selectedReferralReport.deliveryDetails.sentAt && <div><b style={{ color: '#5eead4' }}>Provider accepted</b> · {new Date(selectedReferralReport.deliveryDetails.sentAt).toLocaleString()}</div>}
                    </>}
                  </div>
                  {selectedReferralReport.deliveryDetails?.lastError && <div role="alert" style={{ marginTop: 11, padding: '9px 10px', borderRadius: 8, border: '1px solid rgba(248,113,113,.32)', color: '#fecaca', background: 'rgba(127,29,29,.18)', fontSize: '.74rem', lineHeight: 1.45 }}><b>Last delivery error</b><br />{selectedReferralReport.deliveryDetails.lastError}</div>}
                  {selectedReferralReport.mailLedgerError && <div role="alert" style={{ marginTop: 11, padding: '9px 10px', borderRadius: 8, border: '1px solid rgba(248,113,113,.32)', color: '#fecaca', background: 'rgba(127,29,29,.18)', fontSize: '.74rem', lineHeight: 1.45 }}>The MySQL email ledger is not reachable, so this is preview-only and sending is disabled. Check database access before enabling the mail queue.</div>}
                  <button type="button" onClick={sendReviewedReferral} disabled={sendingReferral || !selectedReferralReport.recipient || selectedReferralReport.sendBlocked} style={{ width: '100%', marginTop: 16, display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: 8, minHeight: 42, padding: '10px 12px', border: '1px solid rgba(52,211,153,.42)', borderRadius: 9, color: selectedReferralReport.sendBlocked ? '#94a3b8' : '#a7f3d0', background: selectedReferralReport.sendBlocked ? 'rgba(71,85,105,.18)' : 'linear-gradient(120deg, rgba(16,185,129,.24), rgba(14,165,233,.2))', fontWeight: 850, cursor: sendingReferral || selectedReferralReport.sendBlocked ? 'not-allowed' : 'pointer', opacity: sendingReferral ? .65 : 1 }}>
                    {sendingReferral ? <CircleNotch size={16} className="ph-spin" /> : <PaperPlaneTilt size={16} weight="fill" />}
                    {sendingReferral ? 'Sending…' : selectedReferralReport.status === 'NO_REFERRALS' ? 'No referrals in this date range' : selectedReferralReport.status === 'SENT' ? 'Sent — provider accepted' : selectedReferralReport.status === 'PENDING' || selectedReferralReport.status === 'QUEUED' ? 'Queued — waiting for delivery' : selectedReferralReport.status === 'SENDING' ? 'Delivery in progress' : selectedReferralReport.status === 'REVIEW' ? 'Needs delivery review' : selectedReferralReport.status === 'FAILED' ? 'Failed — review error above' : selectedReferralReport.sendBlocked ? 'Already sent or queued' : 'Send this reviewed branch'}
                  </button>
                  <small style={{ display: 'block', marginTop: 8, color: '#8092a8', fontSize: '.7rem', lineHeight: 1.45 }}>A confirmation appears before manual delivery. Automatic referral emails are scheduled for 23:59 on the 25th of each month.</small>
                </>}
              </>}
            </div>
            {selectedReferralReport ? <iframe title={`${selectedReferralReport.branch} referral email preview`} sandbox="" srcDoc={selectedReferralReport.emailHtml} style={{ width: '100%', height: 570, border: '1px solid rgba(148,163,184,.2)', borderRadius: 12, background: '#edf2f7' }} /> : <div style={{ minHeight: 240, display: 'grid', placeItems: 'center', border: '1px dashed rgba(148,163,184,.22)', borderRadius: 12, color: '#94a3b8' }}>Build a preview to view the email.</div>}
          </div>}
        </section>}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '18px', padding: '14px 18px', borderRadius: '12px', border: '1px solid rgba(245,158,11,.28)', background: 'rgba(120,75,17,.12)' }}>
          <span style={{ color: '#fcd79a', fontWeight: 750 }}>{selectedReportTpo ? `Eligible pending · assigned branches for ${selectedReportTpo.userName || selectedReportTpo.name}` : 'Portal-wide placement pending'} · only students marked Pending / Placement Needed at 90%+ course completion</span>
          <strong style={{ color: '#fff', fontSize: '1.35rem' }}>{(selectedReportTpo ? pendTotals.Total : portalPlacementPending).toLocaleString('en-IN')}</strong>
        </div>
        {sendReportMessage && <div role="status" style={{ marginBottom: '18px', padding: '12px 15px', borderRadius: '10px', border: `1px solid ${/could not|failed/i.test(sendReportMessage) ? 'rgba(248,113,113,.4)' : 'rgba(52,211,153,.35)'}`, color: /could not|failed/i.test(sendReportMessage) ? '#fecaca' : '#a7f3d0', background: /could not|failed/i.test(sendReportMessage) ? 'rgba(127,29,29,.18)' : 'rgba(6,78,59,.18)' }}>{sendReportMessage}</div>}

        {reportLoading && <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px', color: 'var(--text-muted)' }}><CircleNotch className="ph-spin" size={20} />Loading report data…</div>}
        {reportError && <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '18px', padding: '13px 16px', border: '1px solid rgba(248,113,113,.35)', borderRadius: '10px', color: '#fecaca', background: 'rgba(127,29,29,.2)' }}><span>Report data could not be loaded: {reportError}</span><button type="button" onClick={() => setReportReloadKey(value => value + 1)} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid rgba(248,113,113,.5)', background: 'transparent', color: '#fecaca', cursor: 'pointer' }}>Retry</button></div>}

        {dataMeta && <DataSourceStatus
          source="TPO_Log"
          detail="Monthly targets count every canonical TPO_Log row with Status = Placed, including repeat placements. Action-history snapshots are excluded. Date Placed assigns the report month; TPO_Log Timestamp or Date is used only when Date Placed is blank."
          health={targetLogHealthy}
          lastSyncedAt={targetLogLastSyncedAt}
          lastAttemptAt={dataMeta.lastRefreshAttemptAt}
          onRefresh={() => {
            reportSourceRefreshRequested.current = true;
            setReportReloadKey(value => value + 1);
          }}
          refreshing={reportLoading}
        />}

        <div className="rt-tabs">
          <button className={`rt-tab ${activeTab === 1 ? 'active' : ''}`} onClick={() => setActiveTab(1)}>
            <Target size={24} weight={activeTab === 1 ? "fill" : "regular"} /> {isSuperAdmin ? 'TPO Target Reports' : 'My Target Report'}
          </button>
          <button className={`rt-tab ${activeTab === 2 ? 'active' : ''}`} onClick={() => setActiveTab(2)}>
            <Buildings size={24} weight={activeTab === 2 ? "fill" : "regular"} /> Branch Matrices
          </button>
          <button className={`rt-tab ${activeTab === 3 ? 'active' : ''}`} onClick={() => setActiveTab(3)}>
            <ChartLineUp size={24} weight={activeTab === 3 ? "fill" : "regular"} /> Placement Tracker
          </button>
          <button className={`rt-tab ${activeTab === 4 ? 'active' : ''}`} onClick={() => setActiveTab(4)}>
            <ShieldCheck size={24} weight={activeTab === 4 ? "fill" : "regular"} /> TPO Activities
          </button>
        </div>

        {/* ========================================================= */}
        {/* TAB 1: DYNAMIC STACKED TPO TARGET REPORTS                 */}
        {/* ========================================================= */}
        {activeTab === 1 && (
          <div className="fade-in">
            {isSuperAdmin && !reportLoading && tpoList.length > 0 && (
              <section aria-label="Placement count reconciliation" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', margin: '0 0 22px', padding: '14px', borderRadius: '12px', border: '1px solid var(--card-border)', background: 'var(--card-bg)' }}>
                <div><small style={{ color: 'var(--text-muted)' }}>TPO_Log Placed rows · {displayMonthName}</small><strong style={{ display: 'block', fontSize: '1.3rem', color: 'var(--text-main)' }}>{targetSourceRowsThisMonth.length}</strong></div>
                <div><small style={{ color: 'var(--text-muted)' }}>Rows matched to listed TPOs</small><strong style={{ display: 'block', fontSize: '1.3rem', color: 'var(--text-main)' }}>{targetSourceRowsThisMonth.length - currentMonthRowsWithoutMatchedTpo}</strong></div>
                <div><small style={{ color: 'var(--text-muted)' }}>Rows without a recognized TPO</small><strong style={{ display: 'block', fontSize: '1.3rem', color: currentMonthRowsWithoutMatchedTpo ? '#fbbf24' : 'var(--text-main)' }}>{currentMonthRowsWithoutMatchedTpo}</strong></div>
                <div><small style={{ color: 'var(--text-muted)' }}>Placed rows missing a usable date · all months</small><strong style={{ display: 'block', fontSize: '1.3rem', color: placedRowsWithoutUsableDate ? '#fbbf24' : 'var(--text-main)' }}>{placedRowsWithoutUsableDate}</strong></div>
                <p style={{ gridColumn: '1 / -1', margin: 0, color: 'var(--text-muted)', fontSize: '.85rem' }}>This compares source rows with the TPO accounts shown below. Rows without a matching owner or usable date cannot be assigned to a TPO/month total.</p>
              </section>
            )}
            <section aria-label="Placement classifications for selected month" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px', flexWrap: 'wrap', margin: '0 0 22px', padding: '15px 18px', borderRadius: '12px', border: '1px solid rgba(56,189,248,.38)', background: 'linear-gradient(100deg, rgba(14,116,144,.2), rgba(15,23,42,.68))' }}>
              <div><div style={{ color: '#7dd3fc', fontWeight: 800 }}>Placements · {displayMonthName}</div><small style={{ color: 'var(--text-muted)' }}>Joined, Not Joined, Pending Joining, Dual, and Multiple counts come from the single Joining Status dropdown.</small></div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}><strong style={{ color: '#7dd3fc', fontSize: '1rem', padding: '7px 10px', borderRadius: '9px', background: 'rgba(14,116,144,.16)' }}>International · {internationalRowsThisMonth.length}</strong><strong style={{ color: '#c4b5fd', fontSize: '1rem', padding: '7px 10px', borderRadius: '9px', background: 'rgba(109,40,217,.16)' }}>Dual · {dualPlacementsThisMonth}</strong><strong style={{ color: '#f9a8d4', fontSize: '1rem', padding: '7px 10px', borderRadius: '9px', background: 'rgba(190,24,93,.15)' }}>Multiple · {multiplePlacementsThisMonth}</strong></div>
              <button type="button" onClick={() => navigate('/placed?international=1')} style={{ padding: '8px 12px', borderRadius: '9px', border: '1px solid rgba(56,189,248,.48)', color: '#bae6fd', background: 'rgba(14,116,144,.18)', cursor: 'pointer', fontWeight: 750 }}>View international records →</button>
            </section>
            {isSuperAdmin && visibleTpoList.length === 0 && <div role="status" style={{ margin: '18px 0', padding: '18px 20px', border: '1px solid rgba(245,158,11,.35)', borderRadius: 12, color: '#f4d49a', background: 'rgba(120,72,12,.12)' }}>
              No placement officer records are available for this report. Check that TPOs are listed as active in the Contact or User directory, then reload the report data.
            </div>}
            {visibleTpoList.map((tpo, idx) => {
              const placedStudentsLog = placementLogs.filter(log => {
                const logTpo = normalizePlacementText(placementOwnerValue(log));
                const identities = tpoIdentityValues(tpo);
                if (!logTpo || !identities.includes(logTpo)) return false;
                if (!isPlacedStatus(getVal(log, 'status'))) return false;

                return checkPlacementMonth(log);
              });

              const counts = Object.fromEntries(mainCourses.map(course => [course, 0]));
              placedStudentsLog.forEach(placement => {
                const course = getPlacementCourse(placement);
                counts[course] = (counts[course] || 0) + 1;
              });
              const totalPlacements = placedStudentsLog.length;
              const tpoIdentities = tpoIdentityValues(tpo);
              const reportTarget = getMonthlyTarget(tpo, monthFilter);
              const parsedTarget = Number.parseInt(reportTarget, 10);
              const targetGoal = Number.isFinite(parsedTarget) ? parsedTarget : 0;
              const hasTarget = targetGoal > 0;
              const dualCount = placedStudentsLog.filter(log => isPlacementTypeMarked(log, 'dual')).length;
              const multipleCount = placedStudentsLog.filter(log => isPlacementTypeMarked(log, 'multiple')).length;
              const progressPercent = targetGoal > 0 ? Math.min((totalPlacements / targetGoal) * 100, 100) : 0;

              return (
                <div key={idx} style={{ marginBottom: '4rem' }}>
                  <div className="hero-card">
                    <div className="hc-header">
                      <span>Placement Report</span>
                      <span style={{ color: '#bae6fd' }}>{displayMonthName.toUpperCase()}</span>
                    </div>
                    
                    <div className="hc-grid">
                      <div className="hc-item"><div className="hc-label">Name of the Employee</div><div className="hc-value">{tpo.userName || tpo.name || 'Officer'}</div></div>
                      <div className="hc-item"><div className="hc-label">Sitting Branch</div><div className="hc-value">{tpo.sittingBranch || 'N/A'}</div></div>
                      <div className="hc-item"><div className="hc-label">Emp ID</div><div className="hc-value">{tpo.empId}</div></div>
                      <div className="hc-item"><div className="hc-label">Assigned Branches</div><div className="hc-value" style={{ fontSize: '1rem' }}>{Array.isArray(tpo.assignedBranchesArray) ? tpo.assignedBranchesArray.join(', ').toUpperCase() : (tpo.assignedBranches || '').toUpperCase()}</div></div>
                      <div className="hc-item" style={{ background: 'rgba(16, 185, 129, 0.05)' }}>
                        <div className="hc-label" style={{ color: '#10b981' }}>Target For The Month</div>
                        <div className="hc-value" style={{ color: '#10b981', fontSize: hasTarget ? '2rem' : '1.2rem' }}>{hasTarget ? targetGoal : 'Not set'}</div>
                      </div>
                    </div>

                    <div className="hc-subheader" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}><Briefcase size={24} weight="fill" /> Current Status On Placements</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}><span style={{ color: '#7dd3fc', fontSize: '.82rem', padding: '6px 10px', border: '1px solid rgba(56,189,248,.35)', borderRadius: '999px', background: 'rgba(14,116,144,.14)' }}>International · {placedStudentsLog.filter(log => log.isInternationalPlacement === true).length}</span><span style={{ color: '#c4b5fd', fontSize: '.82rem', padding: '6px 10px', border: '1px solid rgba(167,139,250,.35)', borderRadius: '999px', background: 'rgba(109,40,217,.13)' }}>Dual placement · {dualCount}</span><span style={{ color: '#f9a8d4', fontSize: '.82rem', padding: '6px 10px', border: '1px solid rgba(244,114,182,.35)', borderRadius: '999px', background: 'rgba(190,24,93,.12)' }}>Multiple placement · {multipleCount}</span></div></div>
                    
                    <div className="hc-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
                      {mainCourses.map(c => (
                        <div key={c} className="hc-item" style={{ textAlign: 'center' }}>
                          <div className="hc-label">{c}</div>
                          <div className="hc-value" style={{ fontSize: '2.4rem', color: counts[c] > 0 ? 'var(--accent-primary)' : '#475569' }}>{counts[c]}</div>
                        </div>
                      ))}
                    </div>

                    <div style={{ background: '#0f1523', padding: '25px 30px', borderTop: '1px solid #1e293b' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 'bold', fontSize: '1.1rem' }}>Progress to Target</span>
                        <span style={{ color: '#fff', fontSize: '1.4rem', fontWeight: 'bold' }}>{hasTarget ? `${totalPlacements} / ${targetGoal} Placements` : `${totalPlacements} placements · No target set`}</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={hasTarget ? `Monthly placement target progress: ${totalPlacements} of ${targetGoal}` : 'Monthly placement target progress; no target recorded'}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={hasTarget ? progressPercent : 0}
                        style={{ width: '100%', height: '14px', background: '#1e293b', borderRadius: '10px', overflow: 'hidden' }}
                      >
                        <div style={{ width: `${hasTarget ? progressPercent : 0}%`, height: '100%', background: progressPercent >= 100 ? '#10b981' : 'var(--accent-primary)', transition: 'width 1s ease-in-out' }}></div>
                      </div>
                      {!hasTarget && <div style={{ marginTop: '8px', color: 'var(--text-muted)', fontSize: '.82rem' }}>Progress will fill when a monthly target is recorded for {displayMonthName}.</div>}
                      <div style={{ marginTop: '8px', color: 'var(--text-muted)', fontSize: '.82rem' }}>{placedStudentsLog.length} placement records counted for this TPO and month.</div>
                    </div>
                  </div>

                  <div className="data-table-wrap">
                    <div className="data-table-head">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Target size={26} color="#10b981" weight="fill"/> Logged Placements</div>
                      <div style={{ fontSize: '1rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.1)', padding: '6px 16px', borderRadius: '20px' }}>By {tpo.userName || tpo.name}</div>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                      <table className="dt" style={{ textAlign: 'left' }}>
                        <thead>
                          <tr>
                            <th style={{ textAlign: 'left', paddingLeft: '30px' }}>Student Details</th>
                            <th style={{ textAlign: 'left' }}>Company & Role</th>
                            <th style={{ textAlign: 'left' }}>Salary Package</th>
                            <th style={{ textAlign: 'left' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {placedStudentsLog.length === 0 ? (
                            <tr>
                              <td colSpan="4" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', fontSize: '1.1rem' }}>
                                No placements recorded for this month.
                              </td>
                            </tr>
                          ) : (
                            placedStudentsLog.map((log, i) => (
                              <tr key={i}>
                                <td style={{ textAlign: 'left', paddingLeft: '30px' }}>
                                  <strong style={{ display: 'block', color: '#fff', fontSize: '1.2rem', marginBottom: '5px' }}>{getVal(log, 'studentname')}</strong>
                                  <span style={{ fontSize: '0.95rem', color: '#94a3b8' }}>{getVal(log, 'branch')} • {getVal(log, 'course')}</span>
                                </td>
                                <td style={{ textAlign: 'left' }}>
                                  <strong style={{ display: 'block', color: 'var(--accent-primary)', fontSize: '1.2rem', marginBottom: '5px' }}>{getVal(log, 'companyname')}</strong>
                                  <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>{getVal(log, 'position') || 'N/A'}</span>
                                </td>
                                <td style={{ textAlign: 'left', color: '#10b981', fontWeight: 'bold', fontSize: '1.2rem' }}>
                                  {getVal(log, 'package') ? `${getVal(log, 'package')} LPA` : '-'}
                                </td>
                                <td style={{ textAlign: 'left' }}>
                                  <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '6px 14px', borderRadius: '12px', fontSize: '0.9rem', fontWeight: 'bold' }}>
                                    {(getVal(log, 'status') || 'Placed').toUpperCase()}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: BRANCH MATRICES                                    */}
        {/* ========================================================= */}
        {activeTab === 2 && (
          <div className="fade-in">
            <div className="data-table-wrap">
              <div className="data-table-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><UsersThree size={26} color="#f59e0b" weight="fill"/> Branchwise Student Enrollment</div>
                <div style={{ fontSize: '1rem', color: '#94a3b8' }}>{isSuperAdmin ? `All branches · ${portalPlacementPending} portal-wide` : 'My Assigned Branches'}</div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="dt">
                  <thead>
                    <tr><th>Branch Name</th>{mainCourses.map(c => <th key={c}>{c}</th>)}<th className="dt-total">Total Students</th></tr>
                  </thead>
                  <tbody>
                    {assignedBranches.length === 0 ? <tr><td colSpan={mainCourses.length + 2} style={{textAlign:'center', padding: '2rem'}}>No students found in assigned branches.</td></tr> : 
                    assignedBranches.map(b => (
                      <tr key={`en-${b}`}>
                        <td>{b}</td>
                        {mainCourses.map(c => <td key={c} className={branchEnrolls[b][c] === 0 ? 'dt-zero' : ''}>{branchEnrolls[b][c]}</td>)}
                        <td className="dt-total">{branchEnrolls[b].Total}</td>
                      </tr>
                    ))}
                  </tbody>
                  {assignedBranches.length > 0 && (
                    <tfoot>
                      <tr>
                        <td>TOTAL ENROLLMENT</td>
                        {mainCourses.map(c => <td key={`foot-${c}`}>{enrollTotals[c]}</td>)}
                        <td style={{ color: 'var(--accent-primary)' }}>{enrollTotals.Total}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            <div className="data-table-wrap">
              <div className="data-table-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Target size={26} color="#10b981" weight="fill"/> Branchwise Placement Matrix</div>
                <div style={{ fontSize: '1rem', color: '#94a3b8' }}>All Branches • {displayMonthName}</div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="dt">
                  <thead>
                    <tr><th>Branch Name</th>{mainCourses.map(c => <th key={c}>{c}</th>)}<th style={{ color: '#7dd3fc' }}>International</th><th className="dt-total" style={{ color: '#10b981' }}>Total Placed</th></tr>
                  </thead>
                  <tbody>
                    {allBranchesList.map(b => (
                      <tr key={`pl-${b}`}>
                        <td>{b}</td>
                        {mainCourses.map(c => <td key={c} className={(branchPlaces[b]?.[c] ?? 0) === 0 ? 'dt-zero' : ''}>{branchPlaces[b]?.[c] ?? 0}</td>)}
                        <td style={{ color: (branchPlaces[b]?.International ?? 0) > 0 ? '#7dd3fc' : '' }} className={(branchPlaces[b]?.International ?? 0) === 0 ? 'dt-zero' : ''}>{branchPlaces[b]?.International ?? 0}</td>
                        <td className="dt-total" style={{ color: '#10b981' }}>{branchPlaces[b]?.Total ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>TOTAL PLACED</td>
                      {mainCourses.map(c => <td key={`pfoot-${c}`}>{placeTotals[c]}</td>)}
                      <td style={{ color: '#7dd3fc' }}>{placeTotals.International}</td>
                      <td style={{ color: '#10b981' }}>{placeTotals.Total}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="data-table-wrap">
              <div className="data-table-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><Buildings size={26} color="var(--accent-primary)" weight="fill"/> Branch vs TPO Status</div>
                <div style={{ fontSize: '1rem', color: '#94a3b8' }}>All Branches • {displayMonthName}</div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Branch Name</th>
                      {displayTpos.map(tpo => <th key={tpo.key} style={{ color: '#fff' }}>{tpo.label.toUpperCase()}</th>)}
                      <th className="dt-total" style={{ color: 'var(--accent-primary)' }}>Branch Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allBranchesList.map(b => (
                      <tr key={`tpo-${b}`}>
                        <td>{b}</td>
                        {displayTpos.map(tpo => (
                          <td key={tpo.key} className={(branchTPO[b]?.[tpo.key] ?? 0) === 0 ? 'dt-zero' : ''} style={{ color: (branchTPO[b]?.[tpo.key] ?? 0) > 0 ? '#fff' : '' }}>
                            {branchTPO[b]?.[tpo.key] ?? 0}
                          </td>
                        ))}
                        <td className="dt-total" style={{ color: 'var(--accent-primary)' }}>{branchTPO[b]?.Total ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: PLACEMENT TRACKER                                  */}
        {/* ========================================================= */}
        {activeTab === 3 && (
          <div className="fade-in">
            <div className="data-table-wrap">
              <div className="data-table-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><ChartLineUp size={26} color="#ec4899" weight="fill"/> Placement Data Tracking</div>
                <div style={{ fontSize: '1rem', color: '#94a3b8' }}>{displayMonthName}</div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Course Name</th>
                      <th style={{ color: '#10b981' }}>Status = Placed</th>
                      <th>Students Joined</th>
                      <th>Offers</th>
                      <th>Not Joined</th>
                      <th>Pending Joining</th>
                      <th style={{ color: '#c4b5fd' }}>Dual Placement</th>
                      <th style={{ color: '#f9a8d4' }}>Multiple Placement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mainCourses.map(c => {
                      const d = pipeline[c];
                      return (
                        <tr key={`trk-${c}`}>
                          <td>{c}</td>
                          <td style={{ color: '#10b981', fontWeight: 'bold' }} className={d.placed === 0 ? 'dt-zero' : ''}>{d.placed}</td>
                          <td className={d.joined === 0 ? 'dt-zero' : ''}>{d.joined}</td>
                          <td className={d.offers === 0 ? 'dt-zero' : ''}>{d.offers}</td>
                          <td className={d.notJoined === 0 ? 'dt-zero' : ''}>{d.notJoined}</td>
                          <td className={d.pendingJoining === 0 ? 'dt-zero' : ''}>{d.pendingJoining}</td>
                          <td style={{ color: d.dual ? '#c4b5fd' : undefined }} className={d.dual === 0 ? 'dt-zero' : ''}>{d.dual}</td>
                          <td style={{ color: d.multiple ? '#f9a8d4' : undefined }} className={d.multiple === 0 ? 'dt-zero' : ''}>{d.multiple}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="data-table-wrap">
              <div className="data-table-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><CircleNotch size={26} color="#f59e0b" weight="fill"/> Placement Pending Students</div>
                <div style={{ fontSize: '1rem', color: '#94a3b8' }}>My Assigned Branches</div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="dt">
                  <thead>
                    <tr><th>Branch Name</th>{mainCourses.map(c => <th key={c}>{c}</th>)}<th className="dt-total" style={{ color: '#f59e0b' }}>Total Pending</th></tr>
                  </thead>
                  <tbody>
                    {assignedBranches.length === 0 ? <tr><td colSpan={mainCourses.length + 2} style={{textAlign:'center', padding: '2rem'}}>No pending students in assigned branches.</td></tr> : 
                    assignedBranches.map(b => (
                      <tr key={`pend-${b}`}>
                        <td>{b}</td>
                        {mainCourses.map(c => <td key={c} className={pendingByCourse[b][c] === 0 ? 'dt-zero' : ''}>{pendingByCourse[b][c]}</td>)}
                        <td className="dt-total" style={{ color: '#f59e0b' }}>{pendingByCourse[b].Total}</td>
                      </tr>
                    ))}
                  </tbody>
                  {assignedBranches.length > 0 && (
                    <tfoot>
                      <tr>
                        <td>TOTAL PENDING</td>
                        {mainCourses.map(c => <td key={`pdfoot-${c}`}>{pendTotals[c]}</td>)}
                        <td style={{ color: '#f59e0b' }}>{pendTotals.Total}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: TPO ACTIVITIES                                     */}
        {/* ========================================================= */}
        {activeTab === 4 && (
          <div className="fade-in">
            <div className="data-table-wrap">
              <div className="data-table-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <ShieldCheck size={26} color="#0ea5e9" weight="fill"/> Placement Officer Activities & Logs
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                  <div style={{ fontSize: '1rem', color: '#94a3b8' }}>{displayMonthName}</div>
                  {canSendMonthlyReport && <button
                    onClick={handleAddActivityClick}
                    style={{ background: '#0284c7', border: 'none', color: 'white', padding: '8px 16px', borderRadius: '6px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Plus weight="bold" /> Add Activity Count
                  </button>}
                </div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Placement Officer</th>
                      <th>Month</th>
                      <th>Company Count</th>
                      <th>Companies visited · S.No.</th>
                      <th>Drives Conducted</th>
                      <th>Poster Count</th>
                      <th>Posters · S.No. / Title</th>
                      <th>Video Count</th>
                      <th>Videos · S.No. / Title</th>
                      <th style={{ color: '#10b981' }}>Total Joined</th>
                      <th style={{ color: '#ef4444' }}>Not Joining</th>
                      <th className="dt-total">Total Apps Handled</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tpoActivity.length === 0 ? <tr><td colSpan="13" style={{textAlign:'center', padding: '2rem'}}>No TPO activities logged this month.</td></tr> :
                    tpoActivity.map(t => (
                      <tr key={`act-${t.tpo}`}>
                        <td>{t.tpo}</td>
                        <td>{t.reportMonth}</td>
                        <td className={t.companiesVisited === 0 ? 'dt-zero' : ''}>{t.companiesVisited}</td>
                        <td style={{ textAlign: 'left', minWidth: '190px' }}>
                          {t.companyItems.length ? <ol style={{ margin: 0, paddingLeft: '24px' }}>{t.companyItems.map((company, index) => <li key={`${company}-${index}`} style={{ padding: '2px 0' }}>{company}</li>)}</ol> : '—'}
                        </td>
                        <td className={t.drivesConducted === 0 ? 'dt-zero' : ''}>{t.drivesConducted}</td>
                        <td className={t.branchPosters === 0 ? 'dt-zero' : ''}>{t.branchPosters}</td>
                        <td style={{ textAlign: 'left', minWidth: '210px' }}>
                          {t.posterItems.length ? <ol style={{ margin: 0, paddingLeft: '24px' }}>{t.posterItems.map((item, index) => <li key={`${item.id || item.value || item.title}-${index}`} style={{ padding: '2px 0' }}>
                            {getActivityPostingStatus(item) === 'completed' && item.value
                              ? <a href={item.value} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)' }}>{item.title || getActivityTypeLabel(item.type)}</a>
                              : <span style={{ color: '#cbd5e1' }}>{item.title || getActivityTypeLabel(item.type)}</span>}
                            <span style={{ marginLeft: 7, fontSize: '.72rem', color: getActivityPostingStatus(item) === 'completed' ? '#6ee7b7' : '#fbbf24' }}>{getActivityPostingStatus(item) === 'completed' ? 'Post completed' : 'Pending to post'}</span>
                          </li>)}</ol> : '—'}
                        </td>
                        <td className={t.branchVideos === 0 ? 'dt-zero' : ''}>{t.branchVideos}</td>
                        <td style={{ textAlign: 'left', minWidth: '210px' }}>
                          {t.videoItems.length ? <ol style={{ margin: 0, paddingLeft: '24px' }}>{t.videoItems.map((item, index) => <li key={`${item.id || item.value || item.title}-${index}`} style={{ padding: '2px 0' }}>
                            {getActivityPostingStatus(item) === 'completed' && item.value
                              ? <a href={item.value} target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)' }}>{item.title || getActivityTypeLabel(item.type)}</a>
                              : <span style={{ color: '#cbd5e1' }}>{item.title || getActivityTypeLabel(item.type)}</span>}
                            <span style={{ marginLeft: 7, fontSize: '.72rem', color: getActivityPostingStatus(item) === 'completed' ? '#6ee7b7' : '#fbbf24' }}>{getActivityPostingStatus(item) === 'completed' ? 'Post completed' : 'Pending to post'}</span>
                          </li>)}</ol> : '—'}
                        </td>
                        <td style={{ color: '#10b981', fontWeight: 'bold' }} className={t.joining === 0 ? 'dt-zero' : ''}>{t.joining}</td>
                        <td style={{ color: '#ef4444', fontWeight: 'bold' }} className={t.notJoining === 0 ? 'dt-zero' : ''}>{t.notJoining}</td>
                        <td className="dt-total">{t.totalApps}</td>
                        <td>
                          {(isSuperAdmin || myIdentities.includes(normalizePlacementText(t.tpo))) && t.hasActivitySession
                            ? <button type="button" onClick={() => handleEditActivityClick(t)} style={{ border: '1px solid rgba(56,189,248,.35)', borderRadius: '7px', padding: '7px 11px', color: '#bae6fd', background: 'rgba(2,132,199,.12)', fontWeight: 750, cursor: 'pointer' }}>Edit</button>
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* 🚨 TPO ACTIVITY MODAL */}
      {showActivityModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px' }} onClick={event => { if (event.target === event.currentTarget) setShowActivityModal(false); }}>
          <div style={{ background: '#0f1523', padding: '30px', borderRadius: '12px', border: '1px solid #1e293b', width: '680px', maxWidth: '94vw', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ marginTop: 0, color: '#fff', borderBottom: '1px solid #1e293b', paddingBottom: '15px' }}>{activityForm.mode === 'edit' ? 'Edit activity session' : 'Add activity session'}</h2>
            <form onSubmit={submitActivityStats}>
              <p style={{ color: '#94a3b8', fontSize: '.9rem', margin: '0 0 18px' }}>Choose the month, then add company visits and titled social posts or videos. Completed posts are counted; pending posts stay listed until they are published.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px', marginBottom: '18px' }}>
                <label style={{ display: 'grid', gap: '6px', color: '#94a3b8', fontSize: '.8rem' }}>
                  Report month
                  <input type="month" required value={activityForm.reportMonth || monthFilter} onChange={event => {
                    const reportMonth = event.target.value;
                    const ownerKey = normalizePlacementText(activityForm.tpoName);
                    const matchingSession = tpoStatsData.find(stat => normalizePlacementText(getVal(stat, 'user')) === ownerKey && getTpoActivityMonth(stat) === reportMonth);
                    setActivityForm(current => ({
                      ...current,
                      reportMonth,
                      activityItems: activityItemsFromStats(matchingSession).map(item => ({ ...item, companies: [...(item.companies || [])] })),
                      mode: matchingSession ? 'edit' : 'add'
                    }));
                  }} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#1e293b', color: '#fff' }} />
                </label>
                <div style={{ display: 'grid', gap: '6px', color: '#94a3b8', fontSize: '.8rem' }}>
                  Activity owner
                  <div style={{ padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#121c2c', color: '#e2e8f0' }}>{activityForm.tpoName || tpoData?.name || 'Trainer'}</div>
                </div>
              </div>
              <div style={{ display: 'grid', gap: '14px', marginBottom: '16px' }}>
                {activityForm.activityItems.map((item, itemIndex) => (
                  <section key={item.id} style={{ padding: '15px', border: '1px solid #29384f', borderRadius: '10px', background: '#121c2c' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) auto', alignItems: 'end', gap: '10px', marginBottom: '13px' }}>
                      <div>
                        <label htmlFor={`activity-type-${item.id}`} style={{ display: 'block', color: '#94a3b8', fontSize: '.8rem', marginBottom: '6px' }}>Activity type</label>
                        <select id={`activity-type-${item.id}`} value={item.type} onChange={event => {
                          const type = event.target.value;
                          setActivityForm(current => ({ ...current, activityItems: current.activityItems.map(entry => entry.id === item.id ? { ...createActivityItem(type), id: item.id } : entry) }));
                        }} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#1e293b', color: '#fff' }}>
                          {MONTHLY_ACTIVITY_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
                        </select>
                      </div>
                      <button type="button" aria-label={`Remove activity ${itemIndex + 1}`} onClick={() => setActivityForm(current => ({ ...current, activityItems: current.activityItems.filter(entry => entry.id !== item.id) }))} style={{ width: '39px', height: '39px', display: 'grid', placeItems: 'center', borderRadius: '7px', border: '1px solid #693b4a', background: 'rgba(127,29,29,.2)', color: '#fda4af', cursor: 'pointer' }}><Trash size={17} /></button>
                    </div>
                    {item.type === 'company_visit' ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '9px' }}>
                        {Array.from({ length: 10 }, (_, companyIndex) => <input key={companyIndex} aria-label={`Company name ${companyIndex + 1} for visit ${itemIndex + 1}`} value={item.companies?.[companyIndex] || ''} onChange={event => setActivityForm(current => ({ ...current, activityItems: current.activityItems.map(entry => entry.id === item.id ? { ...entry, companies: Array.from({ length: 10 }, (_, index) => index === companyIndex ? event.target.value : entry.companies?.[index] || '') } : entry) }))} placeholder={`Company ${companyIndex + 1}`} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#0d1522', color: '#fff' }} />)}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '10px' }}>
                        <label htmlFor={`activity-title-${item.id}`} style={{ display: 'grid', gap: '6px', color: '#94a3b8', fontSize: '.8rem' }}>{getActivityTypeLabel(item.type)} title / name <span style={{ color: '#64748b', fontSize: '.7rem' }}>Optional</span>
                          <input id={`activity-title-${item.id}`} type="text" maxLength={180} value={item.title || ''} onChange={event => setActivityForm(current => ({ ...current, activityItems: current.activityItems.map(entry => entry.id === item.id ? { ...entry, title: event.target.value } : entry) }))} placeholder={`Optional: name this ${item.type.includes('video') ? 'video' : 'poster'}`} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#0d1522', color: '#fff' }} />
                        </label>
                        <label htmlFor={`activity-link-${item.id}`} style={{ display: 'grid', gap: '6px', color: '#94a3b8', fontSize: '.8rem' }}>{getActivityTypeLabel(item.type)} link
                          <input id={`activity-link-${item.id}`} type="url" inputMode="url" value={item.value || ''} onChange={event => setActivityForm(current => ({ ...current, activityItems: current.activityItems.map(entry => entry.id === item.id ? { ...entry, value: event.target.value } : entry) }))} placeholder={item.postingStatus === 'pending' ? 'Optional until posted' : 'https://...'} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#0d1522', color: '#fff' }} />
                        </label>
                        <label htmlFor={`activity-status-${item.id}`} style={{ display: 'grid', gap: '6px', color: '#94a3b8', fontSize: '.8rem' }}>Posting status
                          <select id={`activity-status-${item.id}`} value={getActivityPostingStatus(item)} onChange={event => setActivityForm(current => ({ ...current, activityItems: current.activityItems.map(entry => entry.id === item.id ? { ...entry, postingStatus: event.target.value } : entry) }))} style={{ width: '100%', boxSizing: 'border-box', padding: '10px', borderRadius: '6px', border: '1px solid #334155', background: '#1e293b', color: '#fff' }}>
                            <option value="completed">Post completed</option>
                            <option value="pending">Pending to post</option>
                          </select>
                        </label>
                      </div>
                    )}
                  </section>
                ))}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button type="button" disabled={activityForm.activityItems.length >= MAX_MONTHLY_ACTIVITY_ITEMS} onClick={() => setActivityForm(current => ({ ...current, activityItems: [...current.activityItems, createActivityItem()] }))} style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 13px', borderRadius: '7px', border: '1px solid rgba(45,212,191,.4)', background: 'rgba(13,148,136,.15)', color: '#99f6e4', fontWeight: 700, cursor: activityForm.activityItems.length >= MAX_MONTHLY_ACTIVITY_ITEMS ? 'not-allowed' : 'pointer', opacity: activityForm.activityItems.length >= MAX_MONTHLY_ACTIVITY_ITEMS ? .55 : 1 }}><Plus size={17} weight="bold" /> Add activity</button>
                <small style={{ color: '#94a3b8' }}>{activityForm.activityItems.length} of {MAX_MONTHLY_ACTIVITY_ITEMS} entries</small>
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setShowActivityModal(false)} style={{ padding: '10px 20px', borderRadius: '6px', border: '1px solid #334155', background: 'transparent', color: '#fff', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={isSubmitting} style={{ padding: '10px 20px', borderRadius: '6px', border: 'none', background: 'var(--accent-primary)', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>
                  {isSubmitting ? 'Saving...' : activityForm.mode === 'edit' ? 'Save changes' : 'Save activity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PortalToast toast={toast} onDismiss={() => setToast(null)} />
    </Layout>
  );
}
