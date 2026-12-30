import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { 
  CircleNotch, Plus, PencilSimple, X, FloppyDisk, 
  CaretLeft, ArrowsClockwise, FilePdf, Trash, Info, DownloadSimple
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import DateInput from '../../components/DateInput';
import DataSourceStatus from '../../components/DataSourceStatus';
import { formatPortalDate, getTodayPortalDateInput, parsePortalDateTime } from '../../utils/dateFormat';
import { API_BASE } from '../../services/apiConfig';
import { isPlacementOfficerAccount } from '../../utils/roleAccess';
import withCacheSyncRetry from '../../services/cacheSyncRetry';
import { inAppConfirm, inAppPrompt } from '../../components/InAppDialogs';
import StatusBadge from '../../components/StatusBadge';
import InternationalPlacementPrompt from '../../components/InternationalPlacementPrompt';
import { normalizePlacementText } from '../../utils/placementRecords';
import { MAIN_PLACEMENT_COURSES, placementMainCourse } from '../../utils/placementMetrics';
import StudentLookupStatus, { useStudentLookup } from './StudentLookup';

const TILE_COLORS = ['#3b82f6', 'var(--accent-primary)', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#0ea5e9', '#f43f5e'];
const MANUAL_PLACEMENT_STUDENT_FIELDS = {
  name: 'name', roll: 'roll', email: 'email', phone: 'phone', course: 'course', branch: 'branch', resume: 'resume'
};

const readTpoData = () => {
  try { return JSON.parse(localStorage.getItem('tpoData') || 'null'); }
  catch { return null; }
};

const getStandardCourse = (c) => {
  if (!c) return 'Others';
  const lower = c.toLowerCase().trim();
  if (lower.includes('bms') || lower.includes('cctv')) return 'BMS AND CCTV';
  if (lower.includes('automation') || lower.includes('plc') || lower.includes('scada')) return 'Industrial Automation';
  if (lower.includes('embed') || lower.includes('iot')) return 'Embedded and IoT';
  if (lower.includes('digital') || lower.includes('dm') || lower.includes('marketing')) return 'Digital Marketing';
  if (lower.includes('information technology') || /(^|[^a-z])it([^a-z]|$)/.test(lower) || lower.includes('python') || lower.includes('software') || lower.includes('data science') || lower.includes('data analytics') || lower.includes('artificial intelligence') || lower.includes('cyber security') || lower.includes('web development') || lower.includes('java') || lower.includes('php')) return 'Information technology (IT)';
  return 'Others';
};
const getPlacementMainCourse = placementMainCourse;
const normalizePlacementLookupStudent = student => ({
  ...student,
  course: student.course ? getStandardCourse(student.course) : ''
});

const parseDate = dStr => parsePortalDateTime(dStr);

const getDrivePdf = (url) => {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
  return match ? `https://drive.google.com/file/d/${match[1]}/preview` : url;
};

const PlacementClassificationGuide = ({ suggestion, selectedStatus }) => {
  const guideStyle = {
    marginTop: '10px',
    padding: '12px 14px',
    border: '1px solid rgba(56, 189, 248, 0.24)',
    borderRadius: '10px',
    background: 'rgba(14, 165, 233, 0.07)',
    color: 'var(--text-secondary, #cbd5e1)',
    fontSize: '0.78rem',
    lineHeight: 1.55
  };
  const statusColor = suggestion?.suggestedStatus === 'Dual Placement' ? '#a78bfa' : '#f0abfc';

  return (
    <div style={guideStyle} role="status" aria-live="polite">
      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
        <Info size={17} weight="fill" color="#38bdf8" style={{ flex: '0 0 auto', marginTop: '1px' }} />
        <div>
          <strong style={{ color: '#e2e8f0' }}>Placement classification reminder</strong>
          <div><strong style={{ color: '#c4b5fd' }}>Dual:</strong> same student, a different company, and the same month.</div>
          <div><strong style={{ color: '#f0abfc' }}>Multiple:</strong> same student and a different company in another month or year.</div>
          <div style={{ marginTop: '4px', color: '#94a3b8' }}>A same-month match takes priority and is suggested as Dual. This check does not change your selection.</div>
          {suggestion?.loading ? (
            <div style={{ marginTop: '7px', color: '#7dd3fc' }}>Checking this student’s placement history…</div>
          ) : suggestion?.error ? (
            <div style={{ marginTop: '7px', color: '#fbbf24' }}>History could not be checked. Please choose the status using the definitions above.</div>
          ) : suggestion?.suggestedStatus ? (
            <div style={{ marginTop: '7px', color: statusColor, fontWeight: 700 }}>
              Suggested: {suggestion.suggestedStatus}. {suggestion.suggestionReason}{' '}
              {String(selectedStatus || '').trim().toLowerCase() === suggestion.suggestedStatus.toLowerCase()
                ? 'Your selected status matches.'
                : `Consider selecting “${suggestion.suggestedStatus}” before saving.`}
            </div>
          ) : suggestion?.checked ? (
            <div style={{ marginTop: '7px', color: '#94a3b8' }}>No different-company placement match was found for these details and date.</div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default function PlacedStudents() {
  const tpoData = readTpoData();
  const [searchParams] = useSearchParams();
  
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [loadError, setLoadError] = useState('');
  const [dataMeta, setDataMeta] = useState(null);
  
  const upperRole = (tpoData?.role || '').toUpperCase();
  const isTpo = isPlacementOfficerAccount(tpoData);
  const isPlacementTeam = upperRole.includes('PLACEMENT TEAM');
  const isAdmin = tpoData?.accessType === 'superadmin' || upperRole.includes('ADMIN') || upperRole.includes('GENERAL MANAGER') || upperRole.includes('ZONAL PLACEMENT HEAD') || upperRole === 'TECHNICAL HEAD';
  const isSuperAdmin = String(tpoData?.accessType || '').trim().toLowerCase() === 'superadmin'
    || ['SYSTEM ADMIN', 'GENERAL MANAGER', 'ZONAL PLACEMENT HEAD', 'TECHNICAL HEAD'].includes(upperRole);
  const canEditPlacement = isTpo || isPlacementTeam || isAdmin;
  const isGifty = /gifty/i.test(`${tpoData?.name || ''} ${tpoData?.email || ''}`);

  const isRth = upperRole.includes('RTH') || upperRole.includes('REGIONAL TECHNICAL HEAD');
  const isTth = upperRole.includes('TTH') || upperRole.includes('TERRITORY TECHNICAL HEAD');
  const isTrainer = upperRole.includes('TRAINER');
  const isCourseSpecific = isRth || isTth || isTrainer;
  
  // 🚨 FIXED: Parse multiple assigned courses splitting by comma and newline
  const rawCourse = tpoData?.assignedCourse || 'All';
  const courseValues = (Array.isArray(rawCourse) ? rawCourse : String(rawCourse).split(/[\n,;]+/)).map(course => String(course).trim()).filter(Boolean);
  const assignedCoursesArray = courseValues.some(course => /^all( courses)?$/i.test(course)) ? ['All'] : [...new Set(courseValues.map(placementMainCourse).filter(Boolean))];
  
  const assignedBranchesArray = Array.isArray(tpoData?.assignedBranchesArray) && tpoData.assignedBranchesArray.length
    ? tpoData.assignedBranchesArray
    : [tpoData?.assignedBranchesArray || tpoData?.assignedBranches || tpoData?.sittingBranch || ''];
  const branchKey = value => String(value || '').trim().toLowerCase().replace(/\bbranches?\b/g, '').replace(/[^a-z0-9]/g, '');
  const assignedBranchKeys = [...new Set(assignedBranchesArray.flatMap(value => String(value || '').split(/[\n,;|]+/))
    .map(value => branchKey(value.replace(/^\d+\.\s*/, ''))).filter(Boolean))];
  const hasAssignedBranch = branch => {
    if (isAdmin || isPlacementTeam) return true;
    const wanted = branchKey(branch);
    return Boolean(wanted && (assignedBranchKeys.some(value => ['all', 'global', 'globalscope'].includes(value)) || assignedBranchKeys.includes(wanted)));
  };
  const [selectedMonth, setSelectedMonth] = useState(() => searchParams.get('international') === '1' ? 'all' : '');
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [placementFilter, setPlacementFilter] = useState(() => searchParams.get('international') === '1' ? 'International' : 'All');
  const [branchFilter, setBranchFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('All');
  const [tpoFilter, setTpoFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All'); 
  const [sortOrder, setSortOrder] = useState('newest');

  useEffect(() => { setPage(1); }, [selectedMonth, rangeStart, rangeEnd, courseFilter, tpoFilter, statusFilter, branchFilter, placementFilter, searchQuery]);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [offerLetterPreview, setOfferLetterPreview] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [deletingRow, setDeletingRow] = useState(null);
  const [internationalPromptOpen, setInternationalPromptOpen] = useState(false);

  const [editForm, setEditForm] = useState({});
  const [editClassificationSuggestion, setEditClassificationSuggestion] = useState(null);
  const [addClassificationSuggestion, setAddClassificationSuggestion] = useState(null);
  const [placementBranches, setPlacementBranches] = useState([]);
  const [placementCcOptions, setPlacementCcOptions] = useState([]);
  const [placementCcManager, setPlacementCcManager] = useState('');
  const [placementCcLoading, setPlacementCcLoading] = useState(false);
  const [addForm, setAddForm] = useState({ 
    name: '', phone: '', email: '', roll: '', course: 'Industrial Automation', branch: '', 
    company: '', position: '', placementLocation: '', status: 'Placed', remarks: '', resume: '',
    branchManagerCcBranch: '', selectedCcEmails: [],
    datePlaced: getTodayPortalDateInput(), packageLpa: '', joiningStatus: 'Joined', offerLetterFile: null
  });
  const studentLookup = useStudentLookup({
    enabled: isAddModalOpen,
    setForm: setAddForm,
    fields: MANUAL_PLACEMENT_STUDENT_FIELDS,
    transformStudent: normalizePlacementLookupStudent
  });
  useEffect(() => {
    if (!isAddModalOpen || !canEditPlacement) return;
    axios.get(`${API_BASE}/api/tpo/interview-recipients`).then(response => {
      if (response.data?.success) setPlacementBranches(Array.isArray(response.data.branches) ? response.data.branches : []);
    }).catch(() => setPlacementBranches([]));
  }, [isAddModalOpen, canEditPlacement]);
  const loadPlacementCc = branch => {
    setAddForm(current => ({ ...current, branchManagerCcBranch: branch, selectedCcEmails: [] }));
    setPlacementCcOptions([]);
    setPlacementCcManager('');
    if (!branch) return;
    setPlacementCcLoading(true);
    axios.get(`${API_BASE}/api/tpo/interview-recipients`, { params: { branch } }).then(response => {
      if (!response.data?.success) throw new Error(response.data?.message || 'Could not load staff CC choices.');
      setPlacementCcOptions(Array.isArray(response.data.recipients) ? response.data.recipients : []);
      setPlacementCcManager(String(response.data.managerEmail || ''));
    }).catch(() => setPlacementCcOptions([])).finally(() => setPlacementCcLoading(false));
  };

  useEffect(() => {
    if (!isEditModalOpen && !isAddModalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isEditModalOpen, isAddModalOpen]);

  useEffect(() => {
    if (!isEditModalOpen || !selectedApp) {
      setEditClassificationSuggestion(null);
      return undefined;
    }
    const payload = {
      name: selectedApp.name,
      roll: selectedApp.roll,
      phone: selectedApp.phone,
      email: selectedApp.email,
      branch: selectedApp.branch,
      company: selectedApp.company,
      datePlaced: editForm.datePlaced,
      excludeRowNumber: selectedApp.rowNumber,
      excludeRecordId: selectedApp.recordId
    };
    if (!payload.company || !payload.datePlaced || !(payload.roll || payload.email || payload.phone || payload.name)) {
      setEditClassificationSuggestion(null);
      return undefined;
    }
    let active = true;
    setEditClassificationSuggestion({ loading: true });
    const timer = window.setTimeout(async () => {
      try {
        const response = await axios.post(`${API_BASE}/api/tpo/placed-students/classification-suggestion`, payload, { timeout: 15000 });
        if (active) setEditClassificationSuggestion({ ...response.data, checked: true });
      } catch {
        if (active) setEditClassificationSuggestion({ error: true, checked: true });
      }
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [isEditModalOpen, selectedApp, editForm.datePlaced]);

  useEffect(() => {
    if (!isAddModalOpen) {
      setAddClassificationSuggestion(null);
      return undefined;
    }
    const payload = {
      name: addForm.name,
      roll: addForm.roll,
      phone: addForm.phone,
      email: addForm.email,
      branch: addForm.branch,
      company: addForm.company,
      datePlaced: addForm.datePlaced
    };
    if (!payload.company || !payload.datePlaced || !(payload.roll || payload.email || payload.phone || payload.name)) {
      setAddClassificationSuggestion(null);
      return undefined;
    }
    let active = true;
    setAddClassificationSuggestion({ loading: true });
    const timer = window.setTimeout(async () => {
      try {
        const response = await axios.post(`${API_BASE}/api/tpo/placed-students/classification-suggestion`, payload, { timeout: 15000 });
        if (active) setAddClassificationSuggestion({ ...response.data, checked: true });
      } catch {
        if (active) setAddClassificationSuggestion({ error: true, checked: true });
      }
    }, 350);
    return () => { active = false; window.clearTimeout(timer); };
  }, [isAddModalOpen, addForm.name, addForm.roll, addForm.phone, addForm.email, addForm.branch, addForm.company, addForm.datePlaced]);

  const fetchData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      if (!tpoData) throw new Error('Your sign-in session is missing or invalid. Please sign in again.');
      const localTpo = tpoData;
      const payload = {
        assignedBranchesArray: localTpo.assignedBranchesArray,
        tpoName: localTpo.name,
        role: localTpo.role,
        assignedCourse: localTpo.assignedCourse
      };

      const placedResponse = await withCacheSyncRetry(() => axios.post(`${API_BASE}/api/tpo/placed-students`, payload, { timeout: 30000 }));
      if (!placedResponse.data?.success) throw new Error(placedResponse.data?.message || 'Placed student records could not be loaded.');
      setDataMeta(placedResponse.data.dataMeta || null);

      const getVal = (row, searchStrs) => {
        const keys = Object.keys(row || {});
        for (const search of searchStrs) {
          const clean = search.toLowerCase().replace(/[^a-z0-9]/g, '');
          const found = keys.find(key => key.toLowerCase().replace(/[^a-z0-9]/g, '') === clean);
          if (found && row[found] && row[found] !== 'N/A') return row[found];
        }
        return '';
      };
      const getJoiningCategory = row => {
        const current = String(getVal(row, ['joiningstatus']) || '').trim();
        if (current) return current;
        // Display older checkbox records as the new dropdown value until the
        // trainer saves them into the single Joining Status column. A saved
        // Joining Status on this placement row always takes precedence.
        if (/^(yes|true|1|marked)$/i.test(String(getVal(row, ['multipleplacement']) || '').trim())) return 'Multiple Placement';
        if (/^(yes|true|1|marked)$/i.test(String(getVal(row, ['dualplacement']) || '').trim())) return 'Dual Placement';
        return 'Joined';
      };

      const placedRecords = (placedResponse.data.records || []).map(row => ({
        rowNumber: row.rowNumber,
        recordId: row.recordId,
        sourceSheet: row.sourceSheet || 'TPO_Log',
        name: getVal(row, ['studentname', 'name']),
        phone: getVal(row, ['contact', 'phone']),
        email: getVal(row, ['mailid', 'email']),
        roll: getVal(row, ['rollnumber', 'roll', 'ipcsroll']),
        course: getVal(row, ['course']),
        branch: getVal(row, ['branch']),
        qual: getVal(row, ['qualification', 'qual']),
        company: getVal(row, ['companyname', 'company']),
        placementLocation: row.location || getVal(row, ['placementlocation', 'worklocation', 'joblocation', 'location']),
        isInternationalPlacement: row.isInternationalPlacement === true,
        position: getVal(row, ['position', 'role']),
        status: getVal(row, ['status']) || 'Placed',
        remarks: getVal(row, ['remarks']),
        datePlaced: getVal(row, ['dateplaced', 'timestamp', 'date']),
        packageLpa: getVal(row, ['package', 'package(lpa)']),
        joiningStatus: getJoiningCategory(row),
        offerLetter: getVal(row, ['offerletterstatus', 'offerletter']),
        tpoName: getVal(row, ['placementofficer', 'tpo']),
        tpoActionLog: getVal(row, ['tpoactionlog']),
        date: getVal(row, ['dateplaced']),
        jobId: getVal(row, ['jobid'])
      }));
      // Status=Placed in TPO_Log is authoritative, even when the row lacks
      // a student name or roll number. Keep every source row visible/countable.
      const finalApps = placedRecords;
      setApplications(finalApps);
    } catch (error) { 
      console.error("Failed to load placed applications", error); 
      const message = error.response?.data?.message || (error.code === 'ECONNABORTED' ? 'Loading placed student records took too long. Please retry.' : error.message);
      setLoadError(message || 'Placed student records could not be loaded. Please retry.');
    } finally { setLoading(false); }
  };

  // This page loads once from the account stored at login; role assignments stay fixed for the session.
  useEffect(() => { fetchData(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const resetFilters = () => {
    setSearchQuery(''); setCourseFilter('All'); setTpoFilter('All'); setStatusFilter('All'); setBranchFilter('All'); setSortOrder('newest'); setPlacementFilter('All');
    setRangeStart(''); setRangeEnd('');
  };

  // 🚨 MULTI-COURSE SCOPING
  const scopedApps = applications.filter(a => {
    if (isCourseSpecific && assignedCoursesArray[0] !== 'All') {
      if (!assignedCoursesArray.some(ac => getPlacementMainCourse(a.course) === ac)) return false;
    }
    // The API already scopes TPO results to placements owned by this TPO,
    // with a branch fallback only for legacy rows without an owner. Do not
    // hide their placements again based on the student's branch here.
    if (isTpo) return true;
    return hasAssignedBranch(a.branch);
  });

  const globallyFiltered = scopedApps.filter(a => {
    const normalizedTpoName = value => String(value || '').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
    const tpoMatch = tpoFilter === 'All' || normalizedTpoName(a.tpoName) === normalizedTpoName(tpoFilter);
    const internationalMatch = placementFilter === 'All'
      || (placementFilter === 'International' ? a.isInternationalPlacement : !a.isInternationalPlacement);
    let sMatch = true;
    if (statusFilter !== 'All') {
      const stat = (a.status || '').toLowerCase();
      const join = (a.joiningStatus || '').toLowerCase();
      
      if (statusFilter === 'Joined') sMatch = join.includes('joined') && !join.includes('not');
      else if (statusFilter === 'Not Joined') sMatch = join.includes('not joined');
      else if (statusFilter === 'Pending Joining') sMatch = join.includes('pending joining');
      else if (statusFilter === 'Dual Placement') sMatch = join.includes('dual placement');
      else if (statusFilter === 'Multiple Placement') sMatch = join.includes('multiple placement');
      else if (statusFilter === 'Got Offer') sMatch = stat.includes('offer');
      else if (statusFilter === 'Placed') sMatch = stat.includes('placed');
    }
    
    return sMatch && internationalMatch && tpoMatch;
  });
  const tpoList = [...new Map(scopedApps.filter(app => String(app.tpoName || '').trim())
    .map(app => [String(app.tpoName).trim().replace(/\s+/g, ' ').toLocaleLowerCase(), String(app.tpoName).trim().replace(/\s+/g, ' ')]))
    .entries()].map(([, name]) => name).sort((a, b) => a.localeCompare(b));
  const branchList = [...new Set(globallyFiltered.map(app => app.branch || 'Unknown'))].sort((a, b) => a.localeCompare(b));
  const branchScopedApps = branchFilter === 'All'
    ? globallyFiltered
    : globallyFiltered.filter(app => branchKey(app.branch || 'Unknown') === branchKey(branchFilter));
  const courseFilteredApps = courseFilter === 'All'
    ? globallyFiltered
    : globallyFiltered.filter(app => getPlacementMainCourse(app.course) === getPlacementMainCourse(courseFilter));
  const branchFilteredApps = branchFilter === 'All'
    ? courseFilteredApps
    : courseFilteredApps.filter(app => branchKey(app.branch || 'Unknown') === branchKey(branchFilter));
  const getMonthKey = app => {
    const date = parseDate(app.datePlaced || app.date);
    return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : 'undated';
  };
  const formatMonthKey = key => key === 'all'
    ? 'All international placements'
    : key === 'undated'
      ? 'Date not recorded'
      : new Date(`${key}-01T12:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const dateRangeActive = Boolean(rangeStart || rangeEnd);
  const dateRangeValid = !(rangeStart && rangeEnd && rangeStart > rangeEnd);
  const showPlacementRecords = Boolean(selectedMonth) || dateRangeActive;
  const getDateKey = value => {
    const date = parseDate(value);
    return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
  };
  const dateRangeLabel = `${rangeStart ? formatPortalDate(rangeStart) : 'First record'} – ${rangeEnd ? formatPortalDate(rangeEnd) : 'Latest record'}`;
  const periodTitle = dateRangeActive ? dateRangeLabel : formatMonthKey(selectedMonth);
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const matchesPlacedSearch = app => !normalizedSearch || [app.name, app.roll, app.email, app.phone, app.company, app.placementLocation]
    .some(value => String(value || '').toLocaleLowerCase().includes(normalizedSearch));
  const applyPeriodFilter = rows => selectedMonth
    ? selectedMonth === 'all' ? rows : rows.filter(app => getMonthKey(app) === selectedMonth)
    : dateRangeActive && dateRangeValid
      ? rows.filter(app => {
        const dateKey = getDateKey(app.datePlaced || app.date);
        return Boolean(dateKey) && (!rangeStart || dateKey >= rangeStart) && (!rangeEnd || dateKey <= rangeEnd);
      })
      : rows;
  const periodScopedApps = applyPeriodFilter(branchFilteredApps);
  const summaryPeriodApps = applyPeriodFilter(branchScopedApps);
  const monthCounts = new Map();
  branchFilteredApps.filter(matchesPlacedSearch).forEach(app => {
    const key = getMonthKey(app);
    monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
  });
  const monthOptions = [...monthCounts.entries()].sort(([left], [right]) => {
    if (left === 'undated') return 1;
    if (right === 'undated') return -1;
    return right.localeCompare(left);
  });
  const activeMonthApps = showPlacementRecords ? periodScopedApps : [];
  const courseSummaryCounts = new Map(MAIN_PLACEMENT_COURSES.map(course => [course, 0]));
  summaryPeriodApps.filter(matchesPlacedSearch).forEach(app => {
    const course = getPlacementMainCourse(app.course);
    if (!courseSummaryCounts.has(course)) return;
    courseSummaryCounts.set(course, (courseSummaryCounts.get(course) || 0) + 1);
  });
  const filteredApps = activeMonthApps.filter(matchesPlacedSearch).sort((a, b) => {
    if (sortOrder === 'newest') return (parseDate(b.datePlaced || b.date) || 0) - (parseDate(a.datePlaced || a.date) || 0);
    if (sortOrder === 'az') return (a.name || '').localeCompare(b.name || '');
    if (sortOrder === 'za') return (b.name || '').localeCompare(a.name || '');
    return 0;
  });
  const pageSize = 40;
  const pageCount = Math.max(1, Math.ceil(filteredApps.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleApps = filteredApps.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const exportPlacedData = () => {
    const headers = ['Student Name', 'Roll Number', 'Email', 'Contact', 'Course', 'Branch', 'Company', 'Position', 'Placement Date', 'Status', 'Joining Status', 'Placement Officer', 'Location', 'Package (LPA)', 'Remarks'];
    const keys = ['name', 'roll', 'email', 'phone', 'course', 'branch', 'company', 'position', 'datePlaced', 'status', 'joiningStatus', 'tpoName', 'placementLocation', 'packageLpa', 'remarks'];
    const quote = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = periodScopedApps.filter(matchesPlacedSearch).map(app => keys.map(key => quote(app[key]).replace(/\r?\n/g, ' ')).join(','));
    const csv = `\uFEFF${[headers.map(quote).join(','), ...rows].join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `placed-students-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const openEditModal = (app) => {
    if (!app.rowNumber && !app.recordId) {
      alert('This placement record has no editable row in the placement log. Refresh the list and try again.');
      return;
    }
    setSelectedApp(app);
    setEditForm({ position: app.position || '', remarks: app.remarks, datePlaced: app.datePlaced, packageLpa: app.packageLpa, offerLetterFile: null, joiningStatus: app.joiningStatus, isInternationalPlacement: app.isInternationalPlacement === true });
    setIsEditModalOpen(true);
  };

  const submitEdit = async () => {
    setSavingStatus(true);
    try {
      const formData = new FormData();
      if (selectedApp.rowNumber) formData.append('rowNumber', selectedApp.rowNumber);
      if (selectedApp.recordId) formData.append('recordId', selectedApp.recordId);
      formData.append('sourceSheet', selectedApp.sourceSheet || 'Opening_Applied');
      formData.append('fullApp', JSON.stringify(selectedApp));
      formData.append('status', selectedApp.status || 'Placed'); 
      formData.append('remarks', editForm.remarks || '');
      formData.append('position', editForm.position || '');
      formData.append('datePlaced', editForm.datePlaced || '');
      formData.append('packageLpa', editForm.packageLpa || '');
      formData.append('joiningStatus', editForm.joiningStatus || '');
      formData.append('isInternationalPlacement', String(Boolean(editForm.isInternationalPlacement)));
      if (editForm.offerLetterFile) formData.append('offerLetterFile', editForm.offerLetterFile);

      const updatePath = selectedApp.sourceSheet === 'Placed_Students' ? 'update-placed' : selectedApp.sourceSheet === 'TPO_Log' ? 'update-log' : 'update';
      const response = await axios.post(`${API_BASE}/api/tpo/applications/${updatePath}`, formData, { headers: { 'Content-Type': 'multipart/form-data' }});
      if (!response.data?.success) throw new Error(response.data?.message || 'The placement update was rejected.');
      setIsEditModalOpen(false);
      if (response.data.warning) alert(`Placement updated. ${response.data.warning}`);
      fetchData();
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'The placement service could not be reached.';
      alert(`Failed to save placement updates: ${message}`);
    } finally { setSavingStatus(false); }
  };

  const deletePlacement = async app => {
    if (!app?.rowNumber && !app?.recordId) return alert('This placement does not have a saved record reference. Refresh the list and try again.');
    const reason = isTpo ? await inAppPrompt(`Why should ${app.name || 'this placement'} be deleted? Gifty will review this reason.`) : '';
    if (isTpo && (reason === null || reason.trim().length < 5)) return;
    const confirmed = await inAppConfirm(isTpo
      ? `Send a deletion request for ${app.name || 'this student'}'s placement at ${app.company || 'this company'} to Gifty? The placement will stay visible until she approves.`
      : `Delete ${app.name || 'this student'}'s placement at ${app.company || 'this company'}? This removes the placement from TPO_Log and its matching Opening_Applied row, then refreshes Placed_Students. This cannot be undone.`);
    if (!confirmed) return;

    setDeletingRow(app.recordId || app.rowNumber);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/placed-students/delete`, {
        rowNumber: app.rowNumber,
        recordId: app.recordId,
        reason: isTpo ? reason.trim() : '',
        expected: {
          name: app.name,
          roll: app.roll,
          jobId: app.jobId,
          company: app.company,
          position: app.position
        }
      }, { timeout: 60000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'The placement delete was rejected.');
      if (response.data.requestSubmitted) {
        alert(`${response.data.message}${response.data.requestId ? ` Request ID: ${response.data.requestId}` : ''}`);
        return;
      }
      await fetchData();
      if (response.data.warning) alert(`Placement deleted. ${response.data.warning}`);
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'The placement service could not be reached.';
      alert(`Could not delete placement: ${message}`);
    } finally {
      setDeletingRow(null);
    }
  };

  const submitAdd = async (internationalChoice) => {
    if (!addForm.roll || !addForm.name || !addForm.company) return alert("Student Name, Roll Number, and Company Name are required.");
    const selectedInternationalChoice = typeof internationalChoice === 'boolean'
      ? internationalChoice
      : (typeof addForm.isInternationalPlacement === 'boolean' ? addForm.isInternationalPlacement : undefined);
    if (/^placed$/i.test(String(addForm.status || '').trim()) && selectedInternationalChoice === undefined) {
      setInternationalPromptOpen(true);
      return;
    }
    setSavingStatus(true);
    try {
      const formData = new FormData();
      formData.append('tpoName', tpoData?.name || 'Admin');
      const appData = {
        name: addForm.name,
        phone: addForm.phone,
        email: addForm.email,
        resume: addForm.resume,
        roll: addForm.roll,
        course: addForm.course,
        branch: addForm.branch,
        company: addForm.company,
        position: addForm.position,
        placementLocation: addForm.placementLocation,
        status: addForm.status,
        remarks: addForm.remarks,
        datePlaced: addForm.datePlaced,
        packageLpa: addForm.packageLpa,
        joiningStatus: addForm.joiningStatus,
        ...(selectedInternationalChoice === undefined ? {} : { isInternationalPlacement: selectedInternationalChoice }),
        selectedCcEmails: addForm.selectedCcEmails || [],
        branchManagerCcBranch: addForm.branchManagerCcBranch || '',
        currentUserEmail: tpoData?.email || ''
      };
      formData.append('appData', JSON.stringify(appData));
      if (addForm.offerLetterFile) formData.append('offerLetterFile', addForm.offerLetterFile);

      const response = await axios.post(`${API_BASE}/api/tpo/applications/add`, formData, { headers: { 'Content-Type': 'multipart/form-data' }});
      if (!response.data?.success) throw new Error(response.data?.message || 'The placement could not be added.');
      setIsAddModalOpen(false);
      setAddForm({ name: '', phone: '', email: '', roll: '', course: 'Industrial Automation', branch: '', company: '', position: '', placementLocation: '', status: 'Placed', remarks: '', resume: '', branchManagerCcBranch: '', selectedCcEmails: [], datePlaced: getTodayPortalDateInput(), packageLpa: '', joiningStatus: 'Joined', offerLetterFile: null });
      if (response.data.warning) alert(`Placement added. ${response.data.warning}`);
      fetchData();
    } catch (error) {
      console.error('Failed to add manual placement:', error);
      const serverMessage = error.response?.data?.message;
      const message = serverMessage || (error.response
        ? `The server returned an error (${error.response.status}).`
        : `${error.message || 'The placement service could not be reached.'} Check your connection and try again.`);
      alert(`Failed to add placement: ${message}`);
    } finally { setSavingStatus(false); }
  };

  return (
    <Layout>
      <div className="page-container" style={{ padding: 0 }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            {showPlacementRecords && <button type="button" onClick={() => { setSelectedMonth(''); setRangeStart(''); setRangeEnd(''); setBranchFilter('All'); setSearchQuery(''); }} style={{ marginBottom: '12px', background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: '#fff', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <CaretLeft weight="bold" size={18} /> Back to month list
            </button>}
            <h1 style={{ fontSize: '2rem', margin: '0 0 5px' }}>{dateRangeActive ? `Placed ${periodTitle}` : selectedMonth ? periodTitle : placementFilter === 'International' ? 'International Placements' : 'Placed Students'}</h1>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>{dateRangeActive ? 'Placement records within the selected date range.' : selectedMonth ? 'Placement records for this month.' : placementFilter === 'International' ? 'International placement records across all months.' : 'Choose a month or set a date range to view placement records.'}</p>
          </div>
          
          {canEditPlacement && (
            <button className="btn-action" style={{ background: '#10b981', color: '#fff', display: 'flex', alignItems: 'center', gap: '8px', width: 'auto' }} onClick={() => setIsAddModalOpen(true)}>
              <Plus weight="bold" /> Add Placement
            </button>
          )}
          {isSuperAdmin && <button type="button" className="btn-secondary" onClick={exportPlacedData} disabled={loading || !applications.length} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <DownloadSimple size={18} /> Download CSV for Excel
          </button>}
        </div>

        {dataMeta && <DataSourceStatus
          source={`${dataMeta.sourceSheet} · ${dataMeta.sourceStatusColumn}`}
          detail="Each matching source row is shown; placement and joining fields do not override Status."
          health={dataMeta.sourceHealthy}
          lastSyncedAt={dataMeta.lastSuccessfulSyncAt}
          lastAttemptAt={dataMeta.lastRefreshAttemptAt}
          onRefresh={() => void fetchData()}
          refreshing={loading}
        />}
        {loadError && applications.length > 0 && <div role="status" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', margin: '12px 0', padding: '11px 14px', border: '1px solid rgba(248,113,113,.35)', borderRadius: 10, color: '#fecaca', background: 'rgba(127,29,29,.2)' }}><span>Refresh failed: {loadError} Previously loaded records are still visible.</span><button type="button" className="btn-secondary" onClick={() => void fetchData()} disabled={loading}>Retry</button></div>}

        <div className="header-controls" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '1.5rem', alignItems: 'center', background: 'var(--card-bg)', padding: '14px 18px', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
          {/* 🚨 DYNAMIC COURSE FILTER FOR MULTI-ASSIGNMENT */}
          {(!isCourseSpecific || assignedCoursesArray.length > 1) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Course:</span>
              <select className="sleek-select" style={{ minWidth: '190px' }} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                {isCourseSpecific ? (
                  <>
                    <option value="All">All My Courses</option>
                    {assignedCoursesArray.map(c => <option key={c} value={c}>{c}</option>)}
                  </>
                ) : (
                  <>
                    <option value="All">All Main Courses</option>
                    <option value="Industrial Automation">Industrial Automation</option>
                    <option value="BMS AND CCTV">BMS AND CCTV</option>
                    <option value="Embedded and IoT">Embedded and IoT</option>
                    <option value="Digital Marketing">Digital Marketing</option>
                    <option value="Information technology (IT)">Information technology (IT)</option>
                  </>
                )}
              </select>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Status:</span>
            <select className="sleek-select" style={{ minWidth: '140px' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="All">All Statuses</option>
              <option value="Placed">Placed</option>
              <option value="Got Offer">Got Offer</option>
              <option value="Joined">Joined Company</option>
              <option value="Not Joined">Not Joined</option>
              <option value="Pending Joining">Pending Joining</option>
              <option value="Dual Placement">Dual Placement</option>
              <option value="Multiple Placement">Multiple Placement</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Placement:</span>
            <select aria-label="Filter domestic or international placements" className="sleek-select" style={{ minWidth: '180px' }} value={placementFilter} onChange={e => setPlacementFilter(e.target.value)}>
              <option value="All">All placements</option>
              <option value="International">International only</option>
              <option value="India">India / not identified as international</option>
            </select>
          </div>

          {(isAdmin || isTpo) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Branch:</span>
              <select aria-label="Filter placed students by branch" className="sleek-select" style={{ minWidth: '160px' }} value={branchFilter} onChange={event => setBranchFilter(event.target.value)}>
                <option value="All">All branches</option>
                {branchList.map(branch => <option key={branch} value={branch}>{branch}</option>)}
              </select>
            </div>
          )}

          {isGifty && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>TPO:</span>
              <select aria-label="Filter placed students by TPO" className="sleek-select" style={{ minWidth: '170px' }} value={tpoFilter} onChange={event => setTpoFilter(event.target.value)}>
                <option value="All">All TPOs</option>
                {tpoList.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Date range:</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
              From <input aria-label="Placed from date" type="date" className="sleek-input" value={rangeStart} max={rangeEnd || undefined} onChange={event => { setSelectedMonth(''); setRangeStart(event.target.value); }} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
              To <input aria-label="Placed to date" type="date" className="sleek-input" value={rangeEnd} min={rangeStart || undefined} onChange={event => { setSelectedMonth(''); setRangeEnd(event.target.value); }} />
            </label>
          </div>
          {dateRangeActive && !dateRangeValid && <span role="alert" style={{ color: '#fca5a5', fontSize: '.82rem' }}>The end date must be the same as or later than the start date.</span>}

          <input type="search" className="sleek-input" aria-label="Search placed students" placeholder="Search student name, roll, email, phone, company, or location..." style={{ minWidth: '260px', flex: 1 }} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          {showPlacementRecords && (
            <>
            <select className="sleek-select" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
              <option value="newest">Sort: Date Placed</option>
              <option value="az">Sort: Student A-Z</option>
              <option value="za">Sort: Student Z-A</option>
            </select>
            </>
          )}

          {(courseFilter !== 'All' || tpoFilter !== 'All' || statusFilter !== 'All' || searchQuery !== '' || branchFilter !== 'All' || placementFilter !== 'All' || dateRangeActive) && (
            <button onClick={resetFilters} style={{ background: 'transparent', border: '1px solid #64748b', color: '#94a3b8', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.85rem' }}>
              <ArrowsClockwise size={14} /> Reset
            </button>
          )}
        </div>

        {!loading && !loadError && (
          <section aria-label="Placement totals by course" style={{ margin: '0 0 18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-main)' }}>Placements by course</h2>
              <span style={{ color: 'var(--text-muted)', fontSize: '.78rem' }}>{dateRangeActive ? dateRangeLabel : selectedMonth ? formatMonthKey(selectedMonth) : 'All placement dates'} · updates with filters</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
              <button type="button" aria-pressed={courseFilter === 'All'} onClick={() => setCourseFilter('All')} style={{ textAlign: 'left', cursor: 'pointer', color: 'var(--text-main)', background: courseFilter === 'All' ? 'linear-gradient(135deg, rgba(16,185,129,.18), var(--card-bg))' : 'var(--card-bg)', border: `1px solid ${courseFilter === 'All' ? 'rgba(16,185,129,.55)' : 'var(--card-border)'}`, borderRadius: 12, padding: '13px 15px' }}>
                <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.72rem', fontWeight: 700, textTransform: 'uppercase' }}>All courses</span>
                <strong style={{ display: 'block', fontSize: '1.55rem', marginTop: 4 }}>{summaryPeriodApps.filter(matchesPlacedSearch).length}</strong>
              </button>
              {MAIN_PLACEMENT_COURSES.map((course, index) => {
                const count = courseSummaryCounts.get(course) || 0;
                const active = courseFilter !== 'All' && getPlacementMainCourse(courseFilter) === course;
                const color = TILE_COLORS[index % TILE_COLORS.length];
                return <button key={course} type="button" aria-pressed={active} onClick={() => setCourseFilter(active ? 'All' : course)} style={{ minWidth: 0, textAlign: 'left', cursor: 'pointer', color: 'var(--text-main)', background: active ? `linear-gradient(135deg, color-mix(in srgb, ${color} 22%, var(--card-bg)), var(--card-bg))` : 'var(--card-bg)', border: `1px solid ${active ? color : 'var(--card-border)'}`, borderLeft: `3px solid ${color}`, borderRadius: 12, padding: '13px 15px' }}>
                  <span style={{ display: 'block', overflow: 'hidden', color: 'var(--text-muted)', fontSize: '.72rem', fontWeight: 700, textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={course}>{course}</span>
                  <strong style={{ display: 'block', fontSize: '1.55rem', marginTop: 4 }}>{count}</strong>
                </button>;
              })}
            </div>
          </section>
        )}

        {loading && applications.length === 0 ? (
          <div style={{ textAlign: 'center', marginTop: '4rem', color: '#10b981' }}>
            <CircleNotch size={50} className="ph-spin" />
            <p style={{ marginTop: '10px', color: 'var(--text-muted)' }}>Loading records from TPO_Log...</p>
          </div>
        ) : loadError && applications.length === 0 ? (
          <div role="alert" style={{ maxWidth: '620px', margin: '3rem auto', padding: '24px', textAlign: 'center', color: 'var(--text-main)', background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '16px' }}>
            <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>{loadError}</p>
            <button type="button" onClick={fetchData} style={{ padding: '9px 18px', border: 0, borderRadius: '9px', background: 'var(--accent-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Retry</button>
          </div>
        ) : !showPlacementRecords ? (
          monthOptions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
              <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', margin: 0 }}>No placed students matched these filters.</p>
            </div>
          ) : (
            <section aria-label="Placement months" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))', gap: '16px', marginTop: '15px' }}>
              {monthOptions.map(([monthKey, count], index) => {
                const color = TILE_COLORS[index % TILE_COLORS.length];
                return (
                  <button key={monthKey} type="button" onClick={() => { setSelectedMonth(monthKey); setRangeStart(''); setRangeEnd(''); }} style={{ textAlign: 'left', background: 'linear-gradient(145deg, color-mix(in srgb, var(--card-bg) 82%, white), var(--card-bg))', border: '1px solid var(--card-border)', borderLeft: `4px solid ${color}`, borderRadius: '15px', padding: '20px', cursor: 'pointer', color: 'var(--text-main)', boxShadow: '0 8px 24px rgba(0,0,0,.16)', transition: 'transform .15s ease, border-color .15s ease' }}>
                    <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: '10px' }}>Placement month</span>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                      <strong style={{ fontSize: '1.25rem' }}>{formatMonthKey(monthKey)}</strong>
                      <span style={{ flexShrink: 0, padding: '5px 10px', borderRadius: '999px', background: color, color: '#fff', fontWeight: 700 }}>{count}</span>
                    </span>
                    <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.88rem', marginTop: '10px' }}>{count === 1 ? '1 placement' : `${count} placements`} · Click to open</span>
                  </button>
                );
              })}
            </section>
          )
        ) : (
          <div style={{ marginTop: '1.5rem' }}>
            <section className="placed-overview" aria-label={`${periodTitle} placement summary`} style={{ marginBottom: '18px', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
              <div><span>Placed rows</span><strong>{filteredApps.length}</strong><small>Matching all current filters</small></div>
              <div style={{ borderColor: 'rgba(56,189,248,.5)', background: 'linear-gradient(145deg, rgba(14,116,144,.18), var(--card-bg))' }}><span style={{ color: '#7dd3fc' }}>International</span><strong style={{ color: '#7dd3fc' }}>{filteredApps.filter(item => item.isInternationalPlacement).length}</strong><small>Matching all current filters</small></div>
              <div><span>Companies</span><strong>{new Set(filteredApps.map(item => (item.company || '').trim().toLowerCase()).filter(Boolean)).size}</strong><small>Matching all current filters</small></div>
              <div><span>Branches</span><strong>{branchList.length}</strong><small>With placement records</small></div>
              <div><span>Average Package</span><strong>{(() => { const values = filteredApps.map(item => Number.parseFloat(String(item.packageLpa || '').replace(/[^\d.]/g, ''))).filter(value => Number.isFinite(value) && value > 0); return values.length ? `${(values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1)} LPA` : '—'; })()}</strong><small>Matching all current filters</small></div>
            </section>
            {filteredApps.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
                No placed students found in {periodTitle} matching these filters.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 2fr 1.5fr 2fr minmax(150px, 1.2fr)', padding: '0 1.5rem', color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600, letterSpacing: '0.5px' }}>
                  <span>STUDENT DETAILS</span><span>COMPANY & POSITION</span><span>PLACED DATE & LPA</span><span>STATUS & JOINING</span><span style={{ textAlign: 'center' }}>ACTION</span>
                </div>

                {visibleApps.map((app, i) => (
                  <div key={app.recordId || app.rowNumber || i} style={{ background: app.isInternationalPlacement ? 'linear-gradient(100deg, rgba(14,116,144,.16), var(--card-bg) 50%)' : 'var(--card-bg)', border: `1px solid ${app.isInternationalPlacement ? 'rgba(56,189,248,.58)' : 'var(--card-border)'}`, borderLeft: app.isInternationalPlacement ? '5px solid #38bdf8' : '1px solid var(--card-border)', borderRadius: '12px', padding: '1rem 1.5rem', display: 'grid', gridTemplateColumns: '2fr 2fr 1.5fr 2fr minmax(150px, 1.2fr)', alignItems: 'center', gap: '15px' }}>
                    <div>
                      <strong style={{ display: 'block', color: '#fff', fontSize: '1.05rem', marginBottom: '4px' }}>{app.name || `Student details missing · row ${app.rowNumber}`}</strong>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{app.roll || 'No Roll #'} • {app.course}</span>
                    </div>
                    <div>
                      <strong style={{ display: 'block', color: '#fff', fontSize: '1rem', marginBottom: '4px' }}>{app.company || 'Company details missing'}</strong>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{app.position || 'Position N/A'}</span>
                      {app.isInternationalPlacement && <span style={{ display: 'inline-flex', alignItems: 'center', margin: '7px 0 0', padding: '4px 8px', borderRadius: '999px', background: 'rgba(14,165,233,.18)', border: '1px solid rgba(56,189,248,.4)', color: '#7dd3fc', fontSize: '.72rem', fontWeight: 800 }}>INTERNATIONAL · {app.placementLocation || 'Outside India'}</span>}
                      {!app.isInternationalPlacement && app.placementLocation && <span style={{ display: 'block', marginTop: '5px', color: 'var(--text-muted)', fontSize: '.75rem' }}>Location: {app.placementLocation}</span>}
                    </div>
                    <div>
                      <strong style={{ display: 'block', color: '#fff', fontSize: '1rem', marginBottom: '4px' }}>
                        {app.datePlaced ? formatPortalDate(app.datePlaced, 'N/A') : 'N/A'}
                      </strong>
                      <span style={{ color: '#10b981', fontSize: '0.85rem', fontWeight: 600 }}>{app.packageLpa ? `${app.packageLpa} LPA` : 'N/A LPA'}</span>
                    </div>
                    <div>
                      <StatusBadge status={app.status || 'Placed'} />
                      <div style={{ marginTop: '6px' }}><StatusBadge status={app.joiningStatus || 'Joined'} /></div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      {(app.offerLetter && app.offerLetter !== 'N/A') ? (
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ padding: '6px 14px', fontSize: '0.75rem', background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)', borderColor: 'var(--accent-primary)', display: 'flex', alignItems: 'center', gap: '5px' }}
                          onClick={() => {
                            const offerLetterUrl = getDrivePdf(app.offerLetter) || app.offerLetter;
                            if (offerLetterUrl) setOfferLetterPreview({ name: app.name || 'Student', url: offerLetterUrl, originalUrl: app.offerLetter });
                          }}
                          aria-label={`View offer letter for ${app.name || 'student'}`}
                          title="View offer letter"
                        >
                          <FilePdf weight="fill" size={14} /> View offer letter
                        </button>
                      ) : !canEditPlacement && (
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>No File</span>
                      )}
                      {canEditPlacement && (app.rowNumber || app.recordId) ? (
                        <>
                          <button className="btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'flex', justifyContent: 'center', gap: '6px' }} onClick={() => openEditModal(app)}>
                            <PencilSimple weight="bold" size={14} /> Edit
                          </button>
                          {!/^(yes|true|1)$/i.test(String(app.tpoActionLog || '').trim()) && (
                            <button
                              className="btn-secondary"
                              style={{ padding: '6px 10px', fontSize: '0.8rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', color: '#f87171', borderColor: 'rgba(248, 113, 113, 0.4)' }}
                              onClick={() => deletePlacement(app)}
                              disabled={Boolean(deletingRow)}
                              aria-label={`${isTpo ? 'Request deletion of' : 'Delete'} ${app.name || 'student'} placement`}
                              title={isTpo ? 'Ask Gifty to approve deletion' : 'Delete placement record'}
                            >
                              {deletingRow === (app.recordId || app.rowNumber) ? <CircleNotch size={14} className="ph-spin" /> : <Trash weight="bold" size={14} />}
                              {isTpo ? 'Request delete' : 'Delete'}
                            </button>
                          )}
                        </>
                      ) : null}
                    </div>
                  </div>
                ))}
                {filteredApps.length > pageSize && <nav aria-label="Placed student pages" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '12px 4px', color: 'var(--text-muted)' }}>
                  <span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredApps.length)} of {filteredApps.length} placement records</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><button type="button" className="btn-secondary" disabled={currentPage <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span aria-live="polite">Page {currentPage} of {pageCount}</span><button type="button" className="btn-secondary" disabled={currentPage >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Next</button></div>
                </nav>}
              </div>
            )}
          </div>
        )}
      </div>

      {offerLetterPreview && createPortal((
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Offer letter for ${offerLetterPreview.name}`}
          style={{ position: 'fixed', inset: 0, zIndex: 100000, background: 'rgba(2, 6, 23, .86)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 18 }}
          onClick={event => { if (event.target === event.currentTarget) setOfferLetterPreview(null); }}
        >
          <section style={{ width: 'min(1100px, 100%)', height: 'min(92vh, 900px)', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: 16, border: '1px solid var(--card-border)', background: '#0f1523', boxShadow: '0 24px 80px rgba(0,0,0,.5)' }}>
            <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: '12px 16px', borderBottom: '1px solid var(--card-border)' }}>
              <div style={{ minWidth: 0 }}><strong style={{ display: 'block', color: '#fff' }}>Offer letter · {offerLetterPreview.name}</strong><small style={{ color: 'var(--text-muted)' }}>Previewing the saved offer letter</small></div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <a className="btn-secondary" href={offerLetterPreview.originalUrl} target="_blank" rel="noopener noreferrer" style={{ padding: '7px 11px', fontSize: '.78rem', textDecoration: 'none' }}>Open original</a>
                <button type="button" className="btn-secondary" onClick={() => setOfferLetterPreview(null)} aria-label="Close offer letter preview" style={{ padding: '7px 10px' }}><X size={18} /></button>
              </div>
            </header>
            <iframe title={`Offer letter for ${offerLetterPreview.name}`} src={offerLetterPreview.url} style={{ flex: 1, width: '100%', border: 0, background: '#fff' }} />
          </section>
        </div>
      ), document.body)}

      {isEditModalOpen && selectedApp && createPortal((
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }} onClick={(e) => { if(e.target === e.currentTarget) setIsEditModalOpen(false); }}>
          <div className="modal-card" style={{ maxWidth: '500px', width: '100%', background: '#0f1523', border: '1px solid var(--card-border)', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: '0 0 5px 0', fontSize: '1.4rem' }}>Update {selectedApp.name || 'student'}'s Placement</h2>
              <X size={24} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setIsEditModalOpen(false)} />
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
              <div>
                <label className="data-label">International placement</label>
                <select className="sleek-select" style={{ width: '100%' }} value={String(Boolean(editForm.isInternationalPlacement))} onChange={e => setEditForm({ ...editForm, isInternationalPlacement: e.target.value === 'true' })}>
                  <option value="false">Within India</option><option value="true">Outside India</option>
                </select>
              </div>
              <div>
                <label className="data-label">Position / Role</label>
                <input type="text" className="sleek-input" placeholder="e.g. Project Engineer" style={{ width: '100%' }} value={editForm.position || ''} onChange={e => setEditForm({ ...editForm, position: e.target.value })} />
              </div>
              <div>
                <label className="data-label">Date Placed</label>
                <DateInput className="sleek-input" style={{ width: '100%' }} value={editForm.datePlaced || ''} onChange={e => setEditForm({...editForm, datePlaced: e.target.value})} />
              </div>
              <div>
                <label className="data-label">Package (LPA)</label>
                <input type="number" step="0.1" className="sleek-input" placeholder="e.g. 4.5" style={{ width: '100%' }} value={editForm.packageLpa || ''} onChange={e => setEditForm({...editForm, packageLpa: e.target.value})} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
              <div>
                <label className="data-label">Joining Status</label>
                <select className="sleek-select" style={{ width: '100%' }} value={editForm.joiningStatus || 'Joined'} onChange={e => setEditForm({...editForm, joiningStatus: e.target.value})}>
                  <option value="Joined">Joined</option>
                  <option value="Not Joined">Not Joined</option>
                  <option value="Pending Joining">Pending Joining</option>
                  <option value="Dual Placement">Dual Placement</option>
                  <option value="Multiple Placement">Multiple Placement</option>
                </select>
              </div>
              <div>
                <label className="data-label">Upload Offer Letter</label>
                <input type="file" className="sleek-input" style={{ width: '100%', padding: '6px' }} onChange={e => setEditForm({...editForm, offerLetterFile: e.target.files[0]})} />
              </div>
            </div>
            <PlacementClassificationGuide suggestion={editClassificationSuggestion} selectedStatus={editForm.joiningStatus} />

            <div style={{ marginBottom: '1.5rem' }}>
              <label className="data-label">Remarks</label>
              <input type="text" className="sleek-input" placeholder="Add remarks..." style={{ width: '100%' }} value={editForm.remarks || ''} onChange={e => setEditForm({...editForm, remarks: e.target.value})} />
            </div>

            <button className="btn-action" style={{ background: '#10b981', color: '#fff', width: '100%' }} onClick={submitEdit} disabled={savingStatus || Boolean(editClassificationSuggestion?.loading)}>
              {savingStatus || editClassificationSuggestion?.loading ? <><CircleNotch size={20} className="ph-spin" /> {savingStatus ? 'Saving…' : 'Checking placement history…'}</> : <><FloppyDisk size={20} weight="bold"/> Save Updates</>}
            </button>
          </div>
        </div>
      ), document.body)}

      {isAddModalOpen && canEditPlacement && createPortal((
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }} onClick={(e) => { if(e.target === e.currentTarget) setIsAddModalOpen(false); }}>
          <div className="modal-card" style={{ maxWidth: '800px', width: '100%', maxHeight: '90vh', overflowY: 'auto', background: '#0f1523', border: '1px solid var(--card-border)', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.4rem' }}>Add Manual Placement</h2>
              <X size={24} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setIsAddModalOpen(false)} />
            </div>
            
            <h3 style={{ fontSize: '0.85rem', color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: '10px' }}>Student Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '15px', marginBottom: '20px' }}>
              <div><label className="data-label">Student Name *</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.name} onChange={e=>setAddForm({...addForm, name: e.target.value})} /></div>
              <div><label className="data-label">Roll Number *</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.roll} onChange={e=>setAddForm({...addForm, roll: e.target.value})} /></div>
              <div><label className="data-label">Contact No.</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.phone} onChange={e=>studentLookup.onPhoneChange(e.target.value)} /></div>
              <div><label className="data-label">Mail ID</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.email} onChange={e=>studentLookup.onEmailChange(e.target.value)} /></div>
              <div>
                <label className="data-label">Course</label>
                <select className="sleek-select" style={{ width: '100%' }} value={addForm.course} onChange={e=>setAddForm({...addForm, course: e.target.value})}>
                  <option value="Industrial Automation">Industrial Automation</option>
                  <option value="BMS AND CCTV">BMS AND CCTV</option>
                  <option value="Embedded and IoT">Embedded and IoT</option>
                  <option value="Digital Marketing">Digital Marketing</option>
                  <option value="Information technology (IT)">Information technology (IT)</option>
                </select>
              </div>
              <div><label className="data-label">Branch</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.branch} onChange={e=>setAddForm({...addForm, branch: e.target.value})} /></div>
              <div style={{ gridColumn: '1 / -1' }}><label className="data-label">Resume link</label><input type="url" className="sleek-input" style={{ width: '100%' }} placeholder="Filled from the MySQL student register when available" value={addForm.resume || ''} onChange={e=>setAddForm({...addForm, resume: e.target.value})} /></div>
            </div>
            <StudentLookupStatus lookup={studentLookup.lookup} onSelect={studentLookup.selectStudent} />

            <h3 style={{ fontSize: '0.85rem', color: 'var(--accent-primary)', textTransform: 'uppercase', marginBottom: '10px' }}>Placement Details</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px' }}>
              <div><label className="data-label">Company Name *</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.company} onChange={e=>setAddForm({...addForm, company: e.target.value})} /></div>
              <div><label className="data-label">Position / Role</label><input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.position} onChange={e=>setAddForm({...addForm, position: e.target.value})} /></div>
              <div><label className="data-label">Work location / country</label><input type="text" className="sleek-input" placeholder="e.g. Bengaluru, India or Dubai, UAE" style={{ width: '100%' }} value={addForm.placementLocation} onChange={e=>setAddForm({...addForm, placementLocation: e.target.value})} /></div>
              <div><label className="data-label">Date Placed</label><DateInput className="sleek-input" style={{ width: '100%' }} value={addForm.datePlaced} onChange={e=>setAddForm({...addForm, datePlaced: e.target.value})} /></div>
              <div><label className="data-label">Package (LPA)</label><input type="number" step="0.1" className="sleek-input" style={{ width: '100%' }} value={addForm.packageLpa} onChange={e=>setAddForm({...addForm, packageLpa: e.target.value})} /></div>
              <div>
                <label className="data-label">Joining Status</label>
                <select className="sleek-select" style={{ width: '100%' }} value={addForm.joiningStatus} onChange={e=>setAddForm({...addForm, joiningStatus: e.target.value})}>
                  <option value="Joined">Joined</option>
                  <option value="Not Joined">Not Joined</option>
                  <option value="Pending Joining">Pending Joining</option>
                  <option value="Dual Placement">Dual Placement</option>
                  <option value="Multiple Placement">Multiple Placement</option>
                </select>
              </div>
              <div><label className="data-label">Upload Offer Letter</label><input type="file" className="sleek-input" style={{ width: '100%', padding: '6px' }} onChange={e=>setAddForm({...addForm, offerLetterFile: e.target.files[0]})} /></div>
            </div>
            <PlacementClassificationGuide suggestion={addClassificationSuggestion} selectedStatus={addForm.joiningStatus} />

            <section style={{ margin: '18px 0', padding: '14px', border: '1px solid rgba(56,189,248,.22)', borderRadius: '12px', background: 'rgba(8,18,33,.55)' }}>
              <strong style={{ display: 'block', color: '#a5f3fc', marginBottom: 8 }}>Email CC recipients</strong>
              <label className="data-label" style={{ display: 'block' }}>Branch manager<select className="sleek-select" style={{ display: 'block', width: '100%', marginTop: 5 }} value={addForm.branchManagerCcBranch || ''} onChange={event => loadPlacementCc(event.target.value)}><option value="">No branch manager CC</option>{placementBranches.map(option => <option key={option.branch} value={option.branch}>{option.branch}</option>)}</select></label>
              <small style={{ display: 'block', color: '#94a3b8', margin: '7px 0' }}>{placementCcLoading ? 'Loading MySQL staff list…' : placementCcManager ? `Branch manager CC: ${placementCcManager}` : addForm.branchManagerCcBranch ? 'No manager email was found for this branch.' : 'Choose the branch whose manager should receive a copy.'}</small>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', gap: 7 }}>{placementCcOptions.filter(option => !/branch manager/i.test(option.role)).map(option => <label key={option.email} style={{ display: 'flex', alignItems: 'flex-start', gap: 7, padding: 8, border: '1px solid rgba(148,163,184,.16)', borderRadius: 8, cursor: 'pointer' }}><input type="checkbox" checked={(addForm.selectedCcEmails || []).includes(option.email)} onChange={event => setAddForm(current => ({ ...current, selectedCcEmails: event.target.checked ? [...(current.selectedCcEmails || []), option.email] : (current.selectedCcEmails || []).filter(email => email !== option.email) }))} /><span>{option.name}<small style={{ display: 'block', color: '#94a3b8', overflowWrap: 'anywhere' }}>{option.email}</small></span></label>)}</div>
            </section>

            <div style={{ marginBottom: '1.5rem' }}>
              <label className="data-label">Remarks</label>
              <input type="text" className="sleek-input" style={{ width: '100%' }} value={addForm.remarks} onChange={e=>setAddForm({...addForm, remarks: e.target.value})} />
            </div>

            <button className="btn-action" style={{ background: '#10b981', color: '#fff', width: '100%' }} onClick={() => void submitAdd()} disabled={savingStatus || Boolean(addClassificationSuggestion?.loading)}>
              {savingStatus || addClassificationSuggestion?.loading ? <><CircleNotch size={20} className="ph-spin" /> {savingStatus ? 'Saving…' : 'Checking placement history…'}</> : <><FloppyDisk size={20} weight="bold"/> Save New Placement</>}
            </button>
          </div>
        </div>
      ), document.body)}
      <InternationalPlacementPrompt
        open={internationalPromptOpen}
        studentName={addForm.name}
        onCancel={() => setInternationalPromptOpen(false)}
        onChoose={choice => {
          setInternationalPromptOpen(false);
          void submitAdd(choice);
        }}
      />
    </Layout>
  );
}
