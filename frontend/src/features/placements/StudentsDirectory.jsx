import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { 
  CircleNotch, SquaresFour, List, PencilSimple, X, FloppyDisk, 
  UserMinus, ClockClockwise, Prohibit, UsersThree, Briefcase, Files, Confetti, 
  FilePdf, GraduationCap, CaretLeft, Phone, WhatsappLogo, EnvelopeSimple, LinkedinLogo,
  InstagramLogo, ArrowsClockwise, DownloadSimple
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import DataSourceStatus from '../../components/DataSourceStatus';
import InternationalPlacementPrompt from '../../components/InternationalPlacementPrompt';
import SafeAvatar from '../../components/SafeAvatar';
import { API_BASE } from '../../services/apiConfig';
import { isPlacementOfficerAccount } from '../../utils/roleAccess';
import withCacheSyncRetry from '../../services/cacheSyncRetry';
import StatusBadge from '../../components/StatusBadge';
import { PortalConfirmDialog, PortalToast } from '../../components/PortalFeedback';
import { parsePortalDateTime } from '../../utils/dateFormat';
import { coursePercentageValue, isPlacementEligiblePending, MAIN_PLACEMENT_COURSES, placementMainCourse } from '../../utils/placementMetrics';

const TILE_COLORS = ['#10b981', '#ef4444', '#3b82f6', 'var(--accent-primary)', '#f59e0b', '#ec4899', '#0ea5e9', '#f43f5e'];

const getStandardCourse = placementMainCourse;

const parseDate = dStr => parsePortalDateTime(dStr);
const normalizeStatus = value => String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
const studentRegistrationDate = student => {
  const raw = student?.rawData || {};
  const normalized = Object.entries(raw).map(([key, value]) => [normalizeStatus(key), value]);
  const preferredKeys = new Set([
    'registrationdate', 'dateofregistration', 'registeredat', 'registrationtimestamp',
    'accountcreatedat', 'accountcreateddate', 'talenzoaccountcreated', 'useraccountcreatedat',
    'portalaccountcreatedat', 'createdat', 'createdon', 'timestamp'
  ]);
  const candidates = [student?.accountCreatedAt, ...normalized
    .filter(([key]) => preferredKeys.has(key))
    .map(([, value]) => value)];
  const fallbackDates = normalized
    .filter(([key]) => key.includes('date') && !/(birth|dob|interview|deadline|joining|placement)/.test(key))
    .map(([, value]) => value);
  for (const value of [...candidates, ...fallbackDates]) {
    const date = parseDate(value);
    if (date && !Number.isNaN(date.getTime())) return date;
  }
  return null;
};
const studentRegistrationMonth = student => {
  const date = studentRegistrationDate(student);
  return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}` : '';
};
const studentRegistrationDateKey = student => {
  const date = studentRegistrationDate(student);
  return date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : '';
};
const coursePercentageOption = value => {
  const parsed = coursePercentageValue(value);
  return `${Math.min(100, Math.max(1, Math.round(parsed || 50)))}% completed`;
};
const formatMonthYear = value => {
  if (!value) return 'Not recorded';
  const date = parseDate(value);
  return date ? date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : String(value);
};
const coursePercentageNumber = student => {
  const raw = student?.coursePercentage ?? Object.entries(student?.rawData || {}).find(([key]) => normalizeStatus(key) === 'coursepercentage')?.[1] ?? '';
  return coursePercentageValue(raw);
};
const courseStatusValue = student => {
  const value = String(student?.courseStatus || student?.status || Object.entries(student?.rawData || {}).find(([key]) => ['coursestatus', 'statuscurrently'].includes(normalizeStatus(key)))?.[1] || '').trim();
  return !value || /^n\/?a$/i.test(value) ? 'Currently Studying' : value;
};
const placementStatusValue = student => String(student?.placementStatus || '');
const isStudentPlaced = student => {
  const status = normalizeStatus(placementStatusValue(student));
  return status === 'placed' || status.startsWith('placed') || status.includes('alreadyplaced');
};
const isStudentNotResponding = student => normalizeStatus(placementStatusValue(student)).includes('notresponding') || Boolean(student?.placementMetrics?.notResponding);
const isStudentNoPlacementNeeded = student => normalizeStatus(placementStatusValue(student)).includes('noneed');
const studentHasResume = student => {
  const resume = String(student?.resume || '').trim();
  return Boolean(resume && !/^(?:n\/?a|none|no|not available)$/i.test(resume));
};
const isCourseCompleted = student => {
  const status = normalizeStatus(courseStatusValue(student));
  return ['complete', 'completed', 'completedcourse', 'coursecompleted'].includes(status) || status.startsWith('coursecompleted') || coursePercentageNumber(student) >= 100;
};
const isEligibleForPlacementPending = student => isPlacementEligiblePending(placementStatusValue(student), coursePercentageNumber(student));
const directoryStatusLabel = student => {
  if (isStudentPlaced(student)) return 'Placed';
  if (isStudentNoPlacementNeeded(student)) return 'No Placement Needed';
  if (isStudentNotResponding(student)) return 'Not Responding';
  if (isEligibleForPlacementPending(student)) return isCourseCompleted(student) ? 'Course Completed · Waiting for Placement' : 'Pending for Placement';
  if (isCourseCompleted(student)) return 'Course Completed';
  return 'Currently Studying';
};

export default function StudentsDirectory() {
  const tpoDataStr = localStorage.getItem('tpoData');
  const tpoData = (() => {
    try { return tpoDataStr ? JSON.parse(tpoDataStr) : null; }
    catch { return null; }
  })();
  
  const [rawStudents, setRawStudents] = useState([]);
  const [globalStats, setGlobalStats] = useState({ totalStudents: 0, pendingApps: 0, placementPending: 0, placed: 0, activeVacancies: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [dataMeta, setDataMeta] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [page, setPage] = useState(1);
  
  const upperRole = (tpoData?.role || '').toUpperCase();
  const isGifty = /gifty/i.test(`${tpoData?.name || ''} ${tpoData?.email || ''}`);
  const isSuperAdmin = tpoData?.accessType === 'superadmin' || upperRole.includes('ADMIN') || upperRole.includes('GENERAL MANAGER') || upperRole.includes('ZONAL PLACEMENT HEAD') || upperRole === 'TECHNICAL HEAD';
  const assignedBranchesArray = Array.isArray(tpoData?.assignedBranchesArray) && tpoData.assignedBranchesArray.length
    ? tpoData.assignedBranchesArray
    : [tpoData?.assignedBranchesArray || tpoData?.assignedBranches || tpoData?.sittingBranch || ''];
  const branchKey = value => String(value || '').trim().toLowerCase().replace(/\bbranches?\b/g, '').replace(/[^a-z0-9]/g, '');
  const assignedBranchKeys = [...new Set(assignedBranchesArray.flatMap(value => String(value || '').split(/[\n,;|]+/))
    .map(value => branchKey(value.replace(/^\d+\.\s*/, ''))).filter(Boolean))];
  const hasAssignedBranch = branch => {
    if (isSuperAdmin) return true;
    const wanted = branchKey(branch);
    return Boolean(wanted && (assignedBranchKeys.some(value => ['all', 'global', 'globalscope'].includes(value)) || assignedBranchKeys.includes(wanted)));
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [courseFilter, setCourseFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('');
  const [placementStatusFilter, setPlacementStatusFilter] = useState('All'); 
  const [placementTypeFilter, setPlacementTypeFilter] = useState('All');
  const [tpoFilter, setTpoFilter] = useState('All');
  const [registrationRangeStart, setRegistrationRangeStart] = useState('');
  const [registrationRangeEnd, setRegistrationRangeEnd] = useState('');
  const [sortOrder, setSortOrder] = useState('newest'); 
  const [viewType, setViewType] = useState('list');

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFullEditRequestOpen, setIsFullEditRequestOpen] = useState(false);
  const [fullEditValues, setFullEditValues] = useState({});
  const [submittingFullEditRequest, setSubmittingFullEditRequest] = useState(false);
  const [fullEditRequestResult, setFullEditRequestResult] = useState(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [internationalPromptOpen, setInternationalPromptOpen] = useState(false);
  const [resettingPasswordFor, setResettingPasswordFor] = useState('');
  const [accountDeleteDialogOpen, setAccountDeleteDialogOpen] = useState(false);
  const [accountDeleteBusy, setAccountDeleteBusy] = useState(false);
  const [accountDeleteToast, setAccountDeleteToast] = useState(null);
  
  const [localVacState, setLocalVacState] = useState('');
  const [localPlacementState, setLocalPlacementState] = useState('');
  const [localStudyAccess, setLocalStudyAccess] = useState('');
  const [localExamAccess, setLocalExamAccess] = useState('');
  const [localCourseStatus, setLocalCourseStatus] = useState(''); 
  const [localCoursePercentage, setLocalCoursePercentage] = useState('');

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = event => { if (event.key === 'Escape') setIsModalOpen(false); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isModalOpen]);

  useEffect(() => {
    const handleApprovalNotification = event => {
      const notification = event.detail || {};
      if (notification.type === 'approval' && notification.decision === 'Approved' && String(notification.id || '').startsWith('student-edit:')) {
        setReloadKey(key => key + 1);
      }
    };
    window.addEventListener('ipcs:approval-notification', handleApprovalNotification);
    return () => window.removeEventListener('ipcs:approval-notification', handleApprovalNotification);
  }, []);

  const isTpo = isPlacementOfficerAccount(tpoData);
  const isRth = /(^|[^A-Z0-9])RTH([^A-Z0-9]|$)/.test(upperRole) || upperRole.includes('REGIONAL TECHNICAL HEAD');
  const isTth = /(^|[^A-Z0-9])TTH([^A-Z0-9]|$)/.test(upperRole) || upperRole.includes('TERRITORY TECHNICAL HEAD');
  const isTrainer = upperRole.includes('TRAINER');
  
  const isBranchManager = upperRole === 'BM' || upperRole.includes('BRANCH MANAGER');
  const isTechnicalLead = /TECH(?:NICAL)?\s+LEAD/.test(upperRole) || /(^|[^A-Z0-9])TL([^A-Z0-9]|$)/.test(upperRole);
  const isCourseSpecific = isRth || isTth || isTrainer;
  const isDirectBranchRole = (isTechnicalLead || isTrainer || isBranchManager) && assignedBranchesArray.length === 1 && !['all', 'all branches'].includes(assignedBranchesArray[0]);
  const initialDirectBranch = isDirectBranchRole
    ? (hasAssignedBranch(tpoData?.sittingBranch) ? tpoData.sittingBranch : assignedBranchesArray[0])
    : null;
  const [selectedBranch, setSelectedBranch] = useState(initialDirectBranch);
  
  // 🚨 FIXED: Parse multiple assigned courses splitting by comma and newline
  const rawCourse = tpoData?.assignedCourse || 'All';
  const courseValues = (Array.isArray(rawCourse) ? rawCourse : String(rawCourse).split(/[\n,;]+/)).map(course => String(course).trim()).filter(Boolean);
  const assignedCoursesArray = courseValues.some(course => /^all( courses)?$/i.test(course)) ? ['All'] : [...new Set(courseValues.map(getStandardCourse).filter(Boolean))];

  const canEditAll = isSuperAdmin || isTpo; 
  const canEditAcademic = canEditAll || isRth || isTth || isTrainer || isTechnicalLead;
  const canSave = canEditAll || canEditAcademic; 
  const canViewStudentDirectoryDetails = isSuperAdmin || isTpo;
  const fullEditHasChanges = Boolean(selectedStudent && Object.entries(fullEditValues).some(([header, value]) => String(value ?? '') !== String(selectedStudent.rawData?.[header] ?? '')));

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      const localTpoStr = localStorage.getItem('tpoData');
      if (!localTpoStr) {
        setLoadError('Your sign-in session is missing. Please sign in again.');
        setLoading(false);
        return;
      }
      let localTpo;
      try { localTpo = JSON.parse(localTpoStr); }
      catch {
        setLoadError('Your sign-in session is invalid. Please sign in again.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setLoadError('');
        const payload = { 
          assignedBranchesArray: localTpo.assignedBranchesArray,
          role: localTpo.role,
          assignedCourse: localTpo.assignedCourse
        };

        const [stuResult, statResult] = await Promise.allSettled([
          withCacheSyncRetry(() => axios.post(`${API_BASE}/api/tpo/students`, payload, { timeout: 90000 }), { shouldRetry: () => active }),
          withCacheSyncRetry(() => axios.post(`${API_BASE}/api/tpo/dashboard-stats`, payload, { timeout: 90000 }), { shouldRetry: () => active })
        ]);
        if (stuResult.status === 'rejected') throw stuResult.reason;
        const stuRes = stuResult.value;
        if (!stuRes.data?.success) throw new Error(stuRes.data?.message || 'Student records could not be loaded.');
        if (!active) return;
        setDataMeta(stuRes.data.dataMeta || null);
        const loadedStudents = stuRes.data.students || [];
        setRawStudents(loadedStudents);
        setSelectedStudent(current => current
          ? loadedStudents.find(student => student.rowIdx === current.rowIdx) || current
          : current);
        if (isDirectBranchRole && loadedStudents.length) {
          const directBranch = loadedStudents.find(student => hasAssignedBranch(student.branch))?.branch;
          if (directBranch) setSelectedBranch(directBranch);
        }
        if (statResult.status === 'fulfilled' && statResult.value.data?.success) {
          setGlobalStats(statResult.value.data.stats || globalStats);
        }
      } catch (error) { 
        console.error('Failed to fetch students', error);
        if (active) setLoadError(error.response?.data?.message || (error.code === 'ECONNABORTED' ? 'Loading student records took too long. Please retry.' : error.message) || 'Student records could not be loaded.');
      } finally { if (active) setLoading(false); }
    };
    fetchData();
    return () => { active = false; };
  }, [reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps -- Load the signed-in account's fixed branch/course scope on mount and explicit reload.

  useEffect(() => { setPage(1); }, [selectedBranch, courseFilter, monthFilter, placementStatusFilter, placementTypeFilter, tpoFilter, registrationRangeStart, registrationRangeEnd, searchQuery, sortOrder]);

  const resetFilters = () => {
    setSearchQuery(''); setCourseFilter('All'); setMonthFilter(''); setPlacementStatusFilter('All'); setPlacementTypeFilter('All'); setTpoFilter('All'); setRegistrationRangeStart(''); setRegistrationRangeEnd(''); setSortOrder('newest');
  };

  const resetStudentPassword = async student => {
    const identity = student?.studentId || `${student?.email || ''}:${student?.rowIdx || ''}`;
    if (!isTpo || !identity || resettingPasswordFor) return;
    const confirmed = window.confirm(`Reset ${student.name || 'this student'}'s portal password to STUDENT@IPCS? They will need to change it in Settings after signing in.`);
    if (!confirmed) return;
    setResettingPasswordFor(identity);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/students/reset-password`, {
        rowNumber: student.rowIdx,
        studentId: student.studentId || ''
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'The password could not be reset.');
      window.alert(response.data.message || 'Password reset to STUDENT@IPCS.');
    } catch (error) {
      window.alert(error.response?.data?.message || error.message || 'The password could not be reset. Please try again.');
    } finally {
      setResettingPasswordFor('');
    }
  };

  const getDriveImage = (url) => {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
    return match ? `https://lh3.googleusercontent.com/d/${match[1]}` : url;
  };

  const getPhotoDownloadUrl = url => {
    if (!url || typeof url !== 'string') return '';
    const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{20,})/);
    return match ? `https://drive.google.com/uc?export=download&id=${match[1]}` : url;
  };

  const getDrivePdf = (url) => {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
    return match ? `https://drive.google.com/file/d/${match[1]}/view` : url;
  };

  const renderAvatar = (url, name) => {
    const fixedUrl = getDriveImage(url);
    const initial = name ? name.charAt(0).toUpperCase() : '?';
    return (
      <SafeAvatar
        src={fixedUrl === 'N/A' ? '' : fixedUrl}
        alt={name || 'Student'}
        initial={initial}
        imageStyle={{ width: '100%', height: '100%', objectFit: 'cover' }}
        fallbackStyle={{ fontSize: '1.4rem', fontWeight: 'bold' }}
      />
    );
  };

  const openStudentModal = (student) => {
    setSelectedStudent(student);
    setLocalVacState(student.vacOpen || 'Yes');
    setLocalPlacementState(student.placementStatus || '');
    setLocalStudyAccess(student.studyAccess || 'No');
    setLocalExamAccess(student.examAccess || 'No');
    
    const cStatKey = Object.keys(student.rawData || {}).find(k => k.toLowerCase().replace(/\s/g, '') === 'coursestatus' || k.toLowerCase().replace(/\s/g, '').includes('status(currently'));
    const storedCourseStatus = student.courseStatus && student.courseStatus !== 'N/A' ? student.courseStatus : (cStatKey && student.rawData[cStatKey] && student.rawData[cStatKey] !== 'N/A' ? student.rawData[cStatKey] : 'Currently Studying');
    setLocalCourseStatus(normalizeStatus(storedCourseStatus).includes('complete') ? 'Completed Course' : 'Currently Studying');

    const cPercKey = Object.keys(student.rawData || {}).find(k => k.toLowerCase().replace(/\s/g, '') === 'coursepercentage');
    setLocalCoursePercentage(coursePercentageOption(student.coursePercentage || (cPercKey && student.rawData[cPercKey] && student.rawData[cPercKey] !== 'N/A' ? student.rawData[cPercKey] : '50% completed')));

    setIsModalOpen(true);
  };

  const openFullEditRequest = () => {
    const values = Object.fromEntries(Object.entries(selectedStudent?.rawData || {}).map(([header, value]) => [header, String(value ?? '')]));
    setFullEditValues(values);
    setFullEditRequestResult(null);
    setIsFullEditRequestOpen(true);
  };

  const submitFullEditRequest = async () => {
    if (!selectedStudent || submittingFullEditRequest || fullEditRequestResult?.success) return;
    setSubmittingFullEditRequest(true);
    setFullEditRequestResult(null);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/students/edit-requests`, {
        rowNumber: selectedStudent.rowIdx,
        changes: fullEditValues
      }, { timeout: 30000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'Your request could not be submitted.');
      setFullEditRequestResult({ success: true, message: response.data.message, requestId: response.data.requestId });
    } catch (error) {
      setFullEditRequestResult({ success: false, message: error.response?.data?.message || error.message || 'Your request could not be submitted.' });
    } finally {
      setSubmittingFullEditRequest(false);
    }
  };

  const submitAccountDeletionRequest = async () => {
    if (!selectedStudent || accountDeleteBusy) return;
    setAccountDeleteBusy(true);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/students/delete-requests`, {
        studentId: selectedStudent.studentId || '',
        sourceRowNumber: Number(selectedStudent.rowIdx) || 0,
        reason: 'Requested from the TPO Student Directory.',
      }, { timeout: 45000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'Could not send the deletion request.');
      setAccountDeleteDialogOpen(false);
      setAccountDeleteToast({ type: 'success', title: 'Request sent to Gifty', message: `${selectedStudent.name}’s account stays active until Gifty reviews the request.` });
    } catch (error) {
      setAccountDeleteToast({ type: 'error', title: 'Request could not be sent', message: error.response?.data?.message || error.message || 'Please retry after the portal connection is restored.' });
    } finally { setAccountDeleteBusy(false); }
  };

  const handleCoursePercentageChange = (e) => {
    const val = e.target.value;
    setLocalCoursePercentage(val);
    if (val === '100% completed' || val === '100%') {
      setLocalCourseStatus('Completed Course');
    }
  };

  const saveStudentUpdates = async (internationalChoice) => {
    const selectedInternationalChoice = typeof internationalChoice === 'boolean'
      ? internationalChoice
      : undefined;
    const existingPlacementRecorded = isStudentPlaced(selectedStudent);
    if (existingPlacementRecorded && normalizeStatus(localPlacementState) !== 'placed') {
      alert('This student already has a placement record. Update the placement in the Placed Students tab, or submit a deletion request if the record is incorrect.');
      return;
    }
    const placingNow = /^placed$/i.test(String(localPlacementState || '').trim())
      && !/^placed$/i.test(String(selectedStudent?.placementStatus || '').trim());
    const placementStatusChanged = normalizeStatus(localPlacementState) !== normalizeStatus(selectedStudent?.placementStatus || '');
    if (placingNow && selectedInternationalChoice === undefined) {
      setInternationalPromptOpen(true);
      return;
    }
    setSavingStatus(true);
    try {
      const updatePayload = {
        rowNumber: selectedStudent.rowIdx,
        vacOpen: localVacState, 
        ...(placementStatusChanged ? { placementStatus: localPlacementState } : {}),
        ...(placingNow || selectedInternationalChoice !== undefined ? { isInternationalPlacement: selectedInternationalChoice } : {}),
        studyAccess: localStudyAccess, 
        examAccess: localExamAccess,
        courseStatus: localCourseStatus,
        coursePercentage: localCoursePercentage
      };
      let response;
      try {
        response = await axios.post(`${API_BASE}/api/tpo/students/update-student`, updatePayload, { timeout: 45000 });
      } catch (firstError) {
        // Browser network failures can be transient while the portal API wakes
        // up or a connection is reset. This update is safe to repeat: the
        // server checks current student and placement state before applying it.
        if (firstError.response || firstError.code !== 'ERR_NETWORK') throw firstError;
        await new Promise(resolve => window.setTimeout(resolve, 1200));
        response = await axios.post(`${API_BASE}/api/tpo/students/update-student`, updatePayload, { timeout: 45000 });
      }
      
      if (response.data.success) {
        const updatedStudents = rawStudents.map(s => {
          if (s.rowIdx !== selectedStudent.rowIdx) return s;
          const rawData = { ...(s.rawData || {}) };
          const updateRawField = (target, value, fallback, aliases = []) => {
            const candidateKeys = [target, ...aliases].map(normalizeStatus);
            const key = Object.keys(rawData).find(rawKey => candidateKeys.includes(normalizeStatus(rawKey)))
              || Object.keys(rawData).find(rawKey => candidateKeys.some(candidate => candidate.length > 5 && normalizeStatus(rawKey).includes(candidate)))
              || fallback || target;
            rawData[key] = value;
          };
          updateRawField('coursepercentage', localCoursePercentage, 'Course Percentage');
          updateRawField('coursestatus', localCoursePercentage === '100% completed' || localCoursePercentage === '100%' ? 'Completed Course' : localCourseStatus, 'Course Status', ['statuscurrently']);
          if (localPlacementState) updateRawField('placementstatus', localPlacementState, 'Placement Status', ['placementstat']);
          if (localStudyAccess) updateRawField('studymaterialaccess', localStudyAccess, 'Study Material Access');
          if (localExamAccess) updateRawField('technicalexamaccess', localExamAccess, 'Technical Exam Access');
          if (localVacState) updateRawField('vacancyopen', localVacState, 'Vacancy Open');
          return {
            ...s,
            vacOpen: localVacState || s.vacOpen,
            placementStatus: localPlacementState || s.placementStatus,
            studyAccess: localStudyAccess || s.studyAccess,
            examAccess: localExamAccess || s.examAccess,
            courseStatus: localCoursePercentage === '100% completed' || localCoursePercentage === '100%' ? 'Completed Course' : localCourseStatus,
            coursePercentage: localCoursePercentage,
            status: localCoursePercentage === '100% completed' || localCoursePercentage === '100%' ? 'Completed Course' : localCourseStatus,
            rawData
          };
        });
        const updatedSelectedStudent = updatedStudents.find(s => s.rowIdx === selectedStudent.rowIdx) || selectedStudent;
        setRawStudents(updatedStudents);
        setSelectedStudent(updatedSelectedStudent);
        setIsModalOpen(false);
        if (response.data.warning) {
          alert(`Student record saved, but a related placement sheet could not be fully synchronized: ${response.data.warning}`);
        }
      } else {
        throw new Error(response.data.message || 'The student update was not saved.');
      }
    } catch (error) {
      const message = error.response?.data?.message
        || (!error.response && ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT'].includes(error.code)
          ? 'Could not reach the portal service to confirm the save. Reload this student first; the update may already have been saved.'
          : error.message)
        || 'The student update could not be saved.';
      alert(`Failed to update student data: ${message}`);
    } finally { setSavingStatus(false); }
  };

  const scopedStudents = rawStudents.filter(s => {
    if (isCourseSpecific && assignedCoursesArray[0] !== 'All') {
      if (!assignedCoursesArray.some(ac => getStandardCourse(s.course) === ac)) return false;
    }
    return hasAssignedBranch(s.branch);
  });

  const globallyFiltered = scopedStudents.filter(s => {
    let cMatch = courseFilter === 'All' || getStandardCourse(s.course) === getStandardCourse(courseFilter);
    const placementHistory = Array.isArray(s.placementHistory) ? s.placementHistory : [];
    const normalizedTpoName = value => String(value || '').trim().toLocaleLowerCase('en-US').replace(/\s+/g, ' ');
    const tpoMatch = tpoFilter === 'All' || placementHistory.some(placement => normalizedTpoName(placement.tpoName) === normalizedTpoName(tpoFilter));
    const placementTypeMatch = placementTypeFilter === 'All' || placementHistory.some(placement => placementTypeFilter === 'International'
      ? placement.isInternationalPlacement === true
      : placement.isInternationalPlacement !== true);
    const monthKey = studentRegistrationMonth(s);
    let mMatch = monthFilter === '' || monthKey === monthFilter;
    const registrationDateKey = studentRegistrationDateKey(s);
    const registrationRangeActive = Boolean(registrationRangeStart || registrationRangeEnd);
    const registrationRangeValid = !(registrationRangeStart && registrationRangeEnd && registrationRangeStart > registrationRangeEnd);
    const dateMatch = !registrationRangeActive || (registrationRangeValid && Boolean(registrationDateKey)
      && (!registrationRangeStart || registrationDateKey >= registrationRangeStart)
      && (!registrationRangeEnd || registrationDateKey <= registrationRangeEnd));
    
    let pMatch = true;
    if (placementStatusFilter !== 'All') {
      if (placementStatusFilter === 'Pending') pMatch = isEligibleForPlacementPending(s);
      else if (placementStatusFilter === 'Placed') pMatch = isStudentPlaced(s);
      else if (placementStatusFilter === 'Has Resume') pMatch = studentHasResume(s);
      else if (placementStatusFilter === 'Not Responding') pMatch = isStudentNotResponding(s);
      else if (placementStatusFilter === 'No Need of Placement') pMatch = isStudentNoPlacementNeeded(s);
      else if (placementStatusFilter === 'Currently Studying') pMatch = !isCourseCompleted(s) && !isStudentPlaced(s);
      else if (placementStatusFilter === 'Course Completed') pMatch = isCourseCompleted(s);
    }
    
    return cMatch && mMatch && dateMatch && pMatch && tpoMatch && placementTypeMatch;
  });

  const tpoList = [...new Map(scopedStudents.flatMap(student => Array.isArray(student.placementHistory) ? student.placementHistory : [])
    .map(placement => String(placement.tpoName || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .map(name => [name.toLocaleLowerCase('en-US'), name])).entries()]
    .map(([, name]) => name)
    .sort((a, b) => a.localeCompare(b));

  const matchesDirectorySearch = student => {
    const query = String(searchQuery || '').trim().toLocaleLowerCase('en-US');
    if (!query) return true;
    const searchableValues = [student.name, student.roll, student.email, student.phone, student.course, student.branch,
      ...(Array.isArray(student.placementHistory) ? student.placementHistory.flatMap(placement => [placement.company, placement.position, placement.location]) : [])];
    if (query.includes('@')) return String(student.email || '').trim().toLocaleLowerCase('en-US').includes(query);

    const phoneQuery = query.replace(/[\s()+.-]/g, '');
    if (/^\d{7,15}$/.test(phoneQuery)) {
      const wanted = phoneQuery.length >= 10 ? phoneQuery.slice(-10) : phoneQuery;
      const phone = String(student.phone || '').replace(/\D/g, '');
      return phoneQuery.length >= 10 ? phone.endsWith(wanted) : phone === wanted;
    }

    return searchableValues.some(value => String(value || '').toLocaleLowerCase('en-US').includes(query));
  };
  const directorySearchMatches = globallyFiltered.filter(matchesDirectorySearch);

  const branchData = {};
  directorySearchMatches.forEach(s => {
    const b = s.branch || 'Unknown';
    branchData[b] = (branchData[b] || 0) + 1;
  });
  const branchList = Object.keys(branchData).sort();
  const availableBranches = [...new Set(scopedStudents.map(student => String(student.branch || 'Unknown').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  const activeStudents = selectedBranch ? globallyFiltered.filter(s => branchKey(s.branch) === branchKey(selectedBranch)) : [];
  const branchStudentsInCourse = selectedBranch ? scopedStudents.filter(s => branchKey(s.branch) === branchKey(selectedBranch)
    && (courseFilter === 'All' || getStandardCourse(s.course) === getStandardCourse(courseFilter))) : [];

  const branchStats = {
    pending: branchStudentsInCourse.filter(isEligibleForPlacementPending).length,
    notResponding: branchStudentsInCourse.filter(isStudentNotResponding).length,
    noNeed: branchStudentsInCourse.filter(isStudentNoPlacementNeeded).length
  };

  let filteredAndSorted = activeStudents.filter(matchesDirectorySearch);

  if (sortOrder === 'az') filteredAndSorted.sort((a, b) => (a.name || '').toString().localeCompare((b.name || '').toString()));
  if (sortOrder === 'za') filteredAndSorted.sort((a, b) => (b.name || '').toString().localeCompare((a.name || '').toString()));
  const pageSize = 40;
  const pageCount = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleStudents = filteredAndSorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <Layout>
      <div className="page-container" style={{ padding: 0 }}>
        
        {!selectedBranch && (
          <div className="universal-kpi-bar" style={{ marginBottom: '2.5rem' }}>
            <div className="kpi-card"><div><div className="kpi-val">{canViewStudentDirectoryDetails ? scopedStudents.length : globallyFiltered.length}</div><div className="kpi-label">{canViewStudentDirectoryDetails ? (isSuperAdmin ? 'Total Students' : 'Students in Assigned Branches') : (isCourseSpecific ? 'Assigned Students' : 'Filtered Students')}</div></div><div className="kpi-icon" style={{ background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)' }}><UsersThree weight="fill"/></div></div>
            <div className="kpi-card"><div><div className="kpi-val">{globalStats.activeVacancies}</div><div className="kpi-label">Active Vacancies</div></div><div className="kpi-icon" style={{ background: 'rgba(168, 85, 247, 0.1)', color: '#a855f7' }}><Briefcase weight="fill"/></div></div>
            <div className="kpi-card"><div><div className="kpi-val">{globalStats.pendingApps}</div><div className="kpi-label">Pending Apps</div></div><div className="kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}><Files weight="fill"/></div></div>
            <div className="kpi-card"><div><div className="kpi-val">{globalStats.placed}</div><div className="kpi-label">Total Hired</div></div><div className="kpi-icon" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981' }}><Confetti weight="fill"/></div></div>
            <div className="kpi-card"><div><div className="kpi-val">{globalStats.placementPending || 0}</div><div className="kpi-label">Placement Pending · 90%+</div></div><div className="kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b' }}><ClockClockwise weight="fill"/></div></div>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '20px', gap: '15px' }}>
          {selectedBranch && !isDirectBranchRole && (
            <button onClick={() => setSelectedBranch(null)} style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: '#fff', padding: '10px 15px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <CaretLeft weight="bold" size={18} /> Back to Branches
            </button>
          )}
          <div>
            <h1 style={{ fontSize: '1.8rem', margin: 0 }}>
              {selectedBranch ? `${selectedBranch} Student Directory` : (isCourseSpecific ? `Branches with My Students` : 'Student Directory')}
            </h1>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              {selectedBranch ? (!canSave ? 'View student profiles, resumes, and vacancy statuses.' : 'Manage student profiles, view resumes, and control access levels.') : 'Select an assigned branch to view its registered students and placement statistics.'}
            </p>
          </div>
        </div>

        {dataMeta && <DataSourceStatus
          source={dataMeta.sourceSheet}
          detail="Student directory records are filtered by the signed-in account's branch and course access."
          health={dataMeta.sourceHealthy}
          lastSyncedAt={dataMeta.lastSuccessfulSyncAt}
          lastAttemptAt={dataMeta.lastRefreshAttemptAt}
          onRefresh={() => setReloadKey(value => value + 1)}
          refreshing={loading}
        />}

        {selectedBranch && (
          <div className="universal-kpi-bar" style={{ marginBottom: '1.5rem', gridTemplateColumns: canViewStudentDirectoryDetails ? 'repeat(auto-fit, minmax(180px, 1fr))' : 'repeat(3, 1fr)' }}>
            {canViewStudentDirectoryDetails && <div className="kpi-card" style={{ background: 'var(--bg-dark)' }}><div><div className="kpi-val">{scopedStudents.filter(s => branchKey(s.branch) === branchKey(selectedBranch)).length}</div><div className="kpi-label">Students in this branch</div></div><div className="kpi-icon" style={{ background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-primary)' }}><UsersThree weight="fill"/></div></div>}
            <div className="kpi-card" style={{ background: 'var(--bg-dark)' }}><div><div className="kpi-val">{branchStats.pending}</div><div className="kpi-label">Placement Pending</div></div><div className="kpi-icon" style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}><ClockClockwise weight="fill"/></div></div>
            <div className="kpi-card" style={{ background: 'var(--bg-dark)' }}><div><div className="kpi-val">{branchStats.notResponding}</div><div className="kpi-label">Not Responding</div></div><div className="kpi-icon" style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444' }}><UserMinus weight="fill"/></div></div>
            <div className="kpi-card" style={{ background: 'var(--bg-dark)' }}><div><div className="kpi-val">{branchStats.noNeed}</div><div className="kpi-label">Placement Not Needed</div></div><div className="kpi-icon" style={{ background: 'rgba(168, 85, 247, 0.15)', color: '#a855f7' }}><Prohibit weight="fill"/></div></div>
          </div>
        )}

        <div className="header-controls" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '1.5rem', alignItems: 'center', background: 'var(--card-bg)', padding: '14px 18px', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
          {(selectedBranch || isSuperAdmin || isTpo) && (
            <input type="search" className="sleek-input" aria-label="Search students" placeholder="Search name, roll, phone, email, course, or company..." style={{ minWidth: '260px', flex: 1 }} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          )}

          {availableBranches.length > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Branch:</span>
              <select aria-label="Filter students by branch" className="sleek-select" style={{ minWidth: '160px' }} value={selectedBranch || 'All'} onChange={event => setSelectedBranch(event.target.value === 'All' ? null : event.target.value)}>
                <option value="All">All branches</option>
                {availableBranches.map(branch => <option key={branch} value={branch}>{branch}</option>)}
              </select>
            </div>
          )}

          {(!isCourseSpecific || assignedCoursesArray.length > 1 || !selectedBranch) && (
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
                    {MAIN_PLACEMENT_COURSES.map(course => <option key={course} value={course}>{course}</option>)}
                  </>
                )}
              </select>
            </div>
          )}

          {!selectedBranch && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Month/Year:</span>
              <input type="month" className="sleek-input" style={{ minWidth: '150px' }} value={monthFilter} onChange={(e) => { setRegistrationRangeStart(''); setRegistrationRangeEnd(''); setMonthFilter(e.target.value); }} />
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Registration date:</span>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
              From <input aria-label="Registered from date" type="date" className="sleek-input" value={registrationRangeStart} max={registrationRangeEnd || undefined} onChange={event => { setMonthFilter(''); setRegistrationRangeStart(event.target.value); }} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '0.78rem' }}>
              To <input aria-label="Registered to date" type="date" className="sleek-input" value={registrationRangeEnd} min={registrationRangeStart || undefined} onChange={event => { setMonthFilter(''); setRegistrationRangeEnd(event.target.value); }} />
            </label>
          </div>
          {registrationRangeStart && registrationRangeEnd && registrationRangeStart > registrationRangeEnd && <span role="alert" style={{ color: '#fca5a5', fontSize: '.82rem' }}>The end date must be the same as or later than the start date.</span>}

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Student status:</span>
            <select className="sleek-select" style={{ minWidth: '150px' }} value={placementStatusFilter} onChange={(e) => setPlacementStatusFilter(e.target.value)}>
              <option value="All">All Students</option>
              <option value="Pending">Pending for Placement (90%+)</option>
              <option value="Placed">Placed</option>
              <option value="Has Resume">Resume Attached</option>
              <option value="Not Responding">Not Responding</option>
              <option value="No Need of Placement">No Placement Needed</option>
              <option value="Currently Studying">Currently Studying</option>
              <option value="Course Completed">Course Completed</option>
            </select>
          </div>

          {isGifty && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Placement:</span>
                <select aria-label="Filter students by placement type" className="sleek-select" style={{ minWidth: '170px' }} value={placementTypeFilter} onChange={event => setPlacementTypeFilter(event.target.value)}>
                  <option value="All">All placements</option>
                  <option value="International">International only</option>
                  <option value="India">India / domestic only</option>
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>TPO:</span>
                <select aria-label="Filter students by TPO" className="sleek-select" style={{ minWidth: '170px' }} value={tpoFilter} onChange={event => setTpoFilter(event.target.value)}>
                  <option value="All">All TPOs</option>
                  {tpoList.map(name => <option key={name} value={name}>{name}</option>)}
                </select>
              </div>
            </>
          )}

          {selectedBranch && (
            <>
              <select className="sleek-select" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)}>
                <option value="newest">Sort: Newest</option>
                <option value="az">Sort: A-Z</option>
                <option value="za">Sort: Z-A</option>
              </select>

              <div className="view-toggles" style={{ marginLeft: 'auto' }}>
                <button className={`view-btn ${viewType === 'grid' ? 'active' : ''}`} onClick={() => setViewType('grid')}><SquaresFour weight="fill" /></button>
                <button className={`view-btn ${viewType === 'list' ? 'active' : ''}`} onClick={() => setViewType('list')}><List weight="bold" /></button>
              </div>
            </>
          )}

          {(courseFilter !== 'All' || monthFilter !== '' || placementStatusFilter !== 'All' || placementTypeFilter !== 'All' || tpoFilter !== 'All' || searchQuery !== '' || registrationRangeStart !== '' || registrationRangeEnd !== '') && (
            <button onClick={resetFilters} style={{ background: 'transparent', border: '1px solid #64748b', color: '#94a3b8', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.85rem' }}>
              <ArrowsClockwise size={14} /> Reset
            </button>
          )}
        </div>

        {loadError && <div role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '16px', padding: '12px 15px', border: '1px solid rgba(248,113,113,.35)', borderRadius: '10px', color: '#fecaca', background: 'rgba(127,29,29,.2)' }}><span>{loadError}</span><button type="button" onClick={() => setReloadKey(value => value + 1)} disabled={loading} style={{ padding: '7px 12px', borderRadius: '8px', border: '1px solid rgba(248,113,113,.5)', background: 'transparent', color: '#fecaca', cursor: 'pointer' }}>Retry</button></div>}

        {loading && rawStudents.length === 0 ? (
          <div style={{ textAlign: 'center', marginTop: '3rem', color: 'var(--accent-primary)' }}>
            <CircleNotch size={40} className="ph-spin" />
            <p>Fetching registered students...</p>
          </div>
        ) : loadError && rawStudents.length === 0 ? null : !selectedBranch ? (
          branchList.length === 0 && !searchQuery.trim() ? (
            <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
              No student records match this access scope. Refresh the directory or check the selected branch and course access.
            </div>
          ) : (
            <>
              {searchQuery.trim() && (
                <section style={{ marginBottom: '22px', background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '14px', overflow: 'hidden' }} aria-label="Students matching directory search">
                  <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--card-border)', color: 'var(--text-main)', fontWeight: 700 }}>
                    {directorySearchMatches.length} matching student{directorySearchMatches.length === 1 ? '' : 's'} in your access scope {directorySearchMatches.length > 25 ? '· showing first 25' : ''}
                  </div>
                  {directorySearchMatches.length ? (
                    <div style={{ overflowX: 'auto' }}>
                      <table className="modern-table" style={{ width: '100%' }}>
                        <thead><tr><th>Student</th><th>Roll number</th><th>Branch</th><th>Course</th><th>Phone</th><th>Email</th><th>Status</th><th></th></tr></thead>
                        <tbody>{directorySearchMatches.slice(0, 25).map((student, index) => (
                          <tr key={student.rowIdx || `search-${index}`}>
                            <td>{student.name || '—'}</td><td>{student.roll || '—'}</td><td>{student.branch || '—'}</td><td>{student.course || '—'}</td>
                            <td>{student.phone || '—'}</td><td>{student.email || '—'}</td><td><StatusBadge status={directoryStatusLabel(student)} /></td>
                            <td style={{ display: 'flex', gap: 7, alignItems: 'center' }}><button type="button" onClick={() => openStudentModal(student)} style={{ border: '1px solid var(--card-border)', background: 'transparent', color: 'var(--accent-primary)', padding: '7px 10px', borderRadius: '7px', cursor: 'pointer', whiteSpace: 'nowrap' }}>View details</button>{isTpo && student.canResetPassword !== false && student.email && <button type="button" onClick={() => resetStudentPassword(student)} disabled={Boolean(resettingPasswordFor)} style={{ border: '1px solid var(--card-border)', background: 'transparent', color: '#fbbf24', padding: '7px 10px', borderRadius: '7px', cursor: resettingPasswordFor ? 'wait' : 'pointer', whiteSpace: 'nowrap', opacity: resettingPasswordFor ? 0.65 : 1 }}>{resettingPasswordFor === (student.studentId || `${student.email || ''}:${student.rowIdx || ''}`) ? 'Resetting…' : 'Reset password'}</button>}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  ) : <p style={{ padding: '0 18px 12px', color: 'var(--text-muted)' }}>No student in your assigned branches and courses matches this search.</p>}
                </section>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '25px' }}>
                {branchList.map((branch, index) => {
                  const color = TILE_COLORS[index % TILE_COLORS.length];
                  return (
                    <div key={branch} onClick={() => setSelectedBranch(branch)} style={{ backgroundColor: color, borderRadius: '20px', padding: '35px 20px', cursor: 'pointer', textAlign: 'center', minHeight: '200px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
                      <h2 style={{ color: '#ffffff', fontSize: '2rem', margin: '0 0 10px 0', textShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>{branch}</h2>
                      <div style={{ background: 'rgba(255,255,255,0.2)', padding: '8px 16px', borderRadius: '30px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <UsersThree size={20} color="#ffffff" weight="bold" />
                        <span style={{ color: '#ffffff', fontSize: '1.05rem', fontWeight: 'bold' }}>{branchData[branch]} Students</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )
        ) : filteredAndSorted.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
            No students found matching your criteria.
          </div>
        ) : viewType === 'grid' ? (
          <div className="student-grid">
            {visibleStudents.map((st, i) => (
              <div className="student-card" key={st.rowIdx || i}>
                <div className="sc-avatar">{renderAvatar(st.photo, st.name)}</div>
                <div className="sc-name">{st.name}</div>
                <div className="sc-roll">{st.roll !== 'N/A' ? st.roll : 'No Roll #'}</div>
                <div className="sc-details">
                  <div className="sc-detail-row"><span>Branch</span><strong style={{ color: 'var(--text-main)' }}>{st.branch}</strong></div>
                  <div className="sc-detail-row"><span>Course</span><strong style={{ color: 'var(--text-main)' }}>{st.course}</strong></div>
                  <div className="sc-detail-row"><span>Contact</span><strong style={{ color: 'var(--text-main)' }}>{st.phone}</strong></div>
                  <div className="sc-detail-row"><span>Status</span><strong style={{ color: isStudentPlaced(st) || isCourseCompleted(st) ? '#10b981' : isStudentNotResponding(st) ? '#f87171' : 'var(--accent-primary)' }}>{directoryStatusLabel(st)}</strong></div>
                </div>
                <button className="btn-secondary" style={{ width: '100%', padding: '0.5rem' }} onClick={() => openStudentModal(st)}>View Profile</button>
                {isTpo && st.canResetPassword !== false && st.email && <button className="btn-secondary" style={{ width: '100%', padding: '0.5rem', marginTop: 8, color: '#fbbf24' }} disabled={Boolean(resettingPasswordFor)} onClick={() => resetStudentPassword(st)}>{resettingPasswordFor === (st.studentId || `${st.email || ''}:${st.rowIdx || ''}`) ? 'Resetting…' : 'Reset password'}</button>}
              </div>
            ))}
          </div>
        ) : (
          <div className="table-container">
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Student Details</th>
                  <th>Branch & Course</th>
                  <th>Qualification</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((st, i) => (
                  <tr key={st.rowIdx || i}>
                    <td>
                      <div className="avatar-cell">
                        <div className="avatar">{renderAvatar(st.photo, st.name)}</div>
                        <div>
                          <span className="primary-text">{st.name}</span>
                          <span className="sub-text">{st.roll}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="primary-text">{st.branch}</span>
                      <span className="sub-text">{st.course}</span>
                    </td>
                    <td>
                      <span className="primary-text">{st.qual}</span>
                      <span className="sub-text">{st.stream}</span>
                    </td>
                    <td>
                      <StatusBadge status={directoryStatusLabel(st)} />
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <button className="btn-secondary" onClick={() => openStudentModal(st)} style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}><PencilSimple weight="bold" /> View</button>
                        {isTpo && st.canResetPassword !== false && st.email && <button className="btn-secondary" onClick={() => resetStudentPassword(st)} disabled={Boolean(resettingPasswordFor)} style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', color: '#fbbf24' }}>{resettingPasswordFor === (st.studentId || `${st.email || ''}:${st.rowIdx || ''}`) ? 'Resetting…' : 'Reset password'}</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {selectedBranch && filteredAndSorted.length > pageSize && <nav aria-label="Student directory pages" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '14px 4px', color: 'var(--text-muted)' }}>
          <span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredAndSorted.length)} of {filteredAndSorted.length} students</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><button type="button" className="btn-secondary" disabled={currentPage <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span aria-live="polite">Page {currentPage} of {pageCount}</span><button type="button" className="btn-secondary" disabled={currentPage >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Next</button></div>
        </nav>}
      </div>

      {isModalOpen && selectedStudent && createPortal((
      <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(5px)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '15px', overflow: 'hidden' }} onClick={(e) => { if(e.target === e.currentTarget) setIsModalOpen(false); }}>
        <div className="modal-card" style={{ maxWidth: '950px', width: '100%', maxHeight: 'min(95dvh, 95vh)', overflowY: 'auto', overscrollBehavior: 'contain', background: '#0f1523', border: '1px solid var(--card-border)', borderRadius: '16px', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}>
          
          <div style={{ position: 'sticky', top: 0, background: '#0f1523', zIndex: 10, padding: '1.5rem 2rem', borderBottom: '1px solid #1e293b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '15px' }}>
              
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
                <div style={{ width: '65px', height: '65px', borderRadius: '50%', overflow: 'hidden', border: '2px solid var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-dark)', flexShrink: 0 }}>
                  {renderAvatar(selectedStudent.photo, selectedStudent.name)}
                </div>
                <div>
                  <h2 style={{ margin: '0 0 4px 0', fontSize: '1.4rem', color: '#fff' }}>{selectedStudent.name}</h2>
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent-primary)', fontWeight: 700, display: 'block', marginBottom: '8px' }}>{selectedStudent.roll}</span>
                  <StatusBadge status={directoryStatusLabel(selectedStudent)} />
                  
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(() => {
                       const raw = selectedStudent.rawData || {};
                       const getF = (keys) => {
                         const fK = Object.keys(raw).find(k => keys.some(search => k.toLowerCase().replace(/\s/g, '').includes(search.toLowerCase().replace(/\s/g, ''))));
                         return fK && raw[fK] && raw[fK] !== 'N/A' ? raw[fK] : null;
                       };
                       const linkedInUrl = getF(['linkedin']);
                       let instaUrl = getF(['instagram', 'insta']);
                       if (instaUrl && !instaUrl.includes('instagram.com')) instaUrl = `https://instagram.com/${instaUrl.replace('@', '')}`;
                       
                       return (
                         <>
                           <a href={`tel:${selectedStudent.phone}`} style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(14, 165, 233, 0.15)', color: '#0ea5e9', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 'bold', textDecoration: 'none', transition: 'all 0.2s' }}>
                             <Phone size={14} weight="fill" /> Call
                           </a>
                           <a href={`https://api.whatsapp.com/send?phone=${selectedStudent.phone ? (selectedStudent.phone.replace(/\D/g, '').length === 10 ? '91' + selectedStudent.phone.replace(/\D/g, '') : selectedStudent.phone.replace(/\D/g, '')) : ''}`} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(37, 211, 102, 0.15)', color: '#25D366', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 'bold', textDecoration: 'none', transition: 'all 0.2s' }}>
                             <WhatsappLogo size={14} weight="fill" /> WhatsApp
                           </a>
                           <a href={`mailto:${selectedStudent.email}`} style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(234, 67, 53, 0.15)', color: '#ea4335', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 'bold', textDecoration: 'none', transition: 'all 0.2s' }}>
                             <EnvelopeSimple size={14} weight="fill" /> Mail
                           </a>
                           {linkedInUrl && (
                             <a href={linkedInUrl.startsWith('http') ? linkedInUrl : `https://${linkedInUrl}`} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(10, 102, 194, 0.15)', color: '#4facfe', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 'bold', textDecoration: 'none', transition: 'all 0.2s' }}>
                               <LinkedinLogo size={14} weight="fill" /> LinkedIn
                             </a>
                           )}
                           {instaUrl && (
                             <a href={instaUrl} target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: 'rgba(225, 48, 108, 0.15)', color: '#e1306c', padding: '6px 12px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 'bold', textDecoration: 'none', transition: 'all 0.2s' }}>
                               <InstagramLogo size={14} weight="fill" /> Instagram
                             </a>
                           )}
                         </>
                       );
                    })()}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                {canViewStudentDirectoryDetails && selectedStudent.photo && selectedStudent.photo !== 'N/A' && (
                  <a href={getPhotoDownloadUrl(selectedStudent.photo)} download target="_blank" rel="noreferrer" className="btn-secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: '#7dd3fc', borderColor: 'rgba(56,189,248,.45)', textDecoration: 'none', margin: 0, padding: '0.5rem 0.8rem' }}>
                    <DownloadSimple size={18} weight="bold" /> Download photo
                  </a>
                )}
                {selectedStudent.resume && selectedStudent.resume !== 'N/A' && (
                  <button className="btn-secondary" onClick={() => window.open(getDrivePdf(selectedStudent.resume) || selectedStudent.resume, '_blank')} style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', border: '1px solid #f59e0b', margin: 0, padding: '0.5rem 0.8rem' }}>
                    <FilePdf size={18} weight="fill" /> Resume
                  </button>
                )}
                {selectedStudent.certificate && selectedStudent.certificate !== 'N/A' && (
                  <button className="btn-secondary" onClick={() => window.open(getDrivePdf(selectedStudent.certificate) || selectedStudent.certificate, '_blank')} style={{ background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)', border: '1px solid var(--accent-primary)', margin: 0, padding: '0.5rem 0.8rem' }}>
                    <GraduationCap size={18} weight="fill" /> Certificate
                  </button>
                )}
                {isTpo && <button type="button" onClick={openFullEditRequest} style={{ border: '1px solid rgba(45,212,191,.45)', background: 'rgba(13,148,136,.16)', color: '#99f6e4', borderRadius: 9, padding: '8px 12px', fontWeight: 800, cursor: 'pointer' }}><PencilSimple size={16} weight="bold" /> Request full detail edit</button>}
                {isTpo && <button type="button" onClick={() => setAccountDeleteDialogOpen(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(248,113,113,.45)', background: 'rgba(127,29,29,.2)', color: '#fca5a5', borderRadius: 9, padding: '8px 12px', fontWeight: 800, cursor: 'pointer' }}><UserMinus size={16} weight="bold" /> Request account deletion</button>}
                <X size={28} style={{ cursor: 'pointer', color: 'var(--text-muted)', marginLeft: 'auto' }} onClick={() => setIsModalOpen(false)} />
              </div>
            </div>
          </div>

          <div style={{ padding: '2rem' }}>
             <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', marginBottom: '2.5rem' }}>
                {(() => {
                   const raw = selectedStudent.rawData || {};
                   const getF = (keys) => {
                     const fK = Object.keys(raw).find(k => keys.some(search => k.toLowerCase().replace(/\s/g, '').includes(search.toLowerCase().replace(/\s/g, ''))));
                     return fK && raw[fK] && raw[fK] !== 'N/A' ? raw[fK] : null;
                   };
                   
                   const specificFields = [
                     { label: 'Name', val: getF(['name', 'studentname']) || selectedStudent.name },
                     { label: 'Phone No.', val: getF(['phone']) || selectedStudent.phone },
                     { label: 'Mail ID', val: getF(['mail', 'email']) || selectedStudent.email },
                     { label: 'IPCS Roll Number', val: getF(['ipcsroll', 'rollnumber', 'roll']) || selectedStudent.roll },
                     { label: 'Joining Date', val: getF(['joiningdate']) },
                     { label: 'Course', val: getF(['course']) || selectedStudent.course },
                     { label: 'Branch', val: getF(['branch']) || selectedStudent.branch },
                     { label: 'Home Town', val: getF(['hometown', 'town', 'city']) },
                     { label: 'Qualification', val: getF(['qual']) || selectedStudent.qual },
                     { label: 'Stream', val: getF(['stream']) || selectedStudent.stream },
                     { label: 'Experience Status', val: getF(['fresher', 'experience', 'status(fresher']) },
                     { label: 'Specific Requirement', val: getF(['specificrequirement', 'requirement']) },
                     { label: 'Parent Name', val: getF(['parentname', 'father', 'mother']) },
                     { label: 'Parent Contact', val: getF(['parentcontact', 'parentphone']) },
                     { label: 'Course Status', val: getF(['status(currently', 'coursestatus']) || localCourseStatus },
                     { label: 'Course Percentage', val: getF(['coursepercentage']) || localCoursePercentage },
                     { label: 'Placement Status', val: directoryStatusLabel(selectedStudent) },
                     { label: 'IPCS Course Completed Date', val: getF(['coursecompleteddate', 'completeddate']) },
                     { label: 'Age', val: getF(['age', 'dob']) },
                      { label: 'Gender', val: getF(['gender', 'sex']) },
                      ...(canViewStudentDirectoryDetails ? [{
                        label: 'Talenzo Account Created',
                        val: selectedStudent.accountCreatedAt
                          ? (parseDate(selectedStudent.accountCreatedAt)?.toLocaleDateString(undefined, { dateStyle: 'medium' }) || selectedStudent.accountCreatedAt)
                          : 'Not recorded'
                      }] : [])
                   ].filter(f => f.val);

                   return specificFields.map((field, idx) => (
                      <div key={idx} style={{ background: '#161e2e', padding: '12px 16px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                        <span style={{ display: 'block', fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 600 }}>{field.label}</span>
                        <span style={{ fontSize: '0.95rem', color: '#fff', fontWeight: 700, wordBreak: 'break-word' }}>{field.val}</span>
                      </div>
                   ));
                })()}
             </div>

             <section style={{ background: 'linear-gradient(135deg, rgba(20,184,166,.1), rgba(59,130,246,.08))', border: '1px solid rgba(45,212,191,.2)', borderRadius: '14px', padding: '1.25rem', marginBottom: '2rem' }}>
               <div style={{ marginBottom: '14px' }}>
                 <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1rem' }}>Placement activity</h3>
                 <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: '.8rem' }}>Counts are based on this student’s opening and TPO log records.</p>
               </div>
               <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
                 {[
                   ['Openings applied', selectedStudent.placementMetrics?.openingsApplied || 0, '#60a5fa'],
                   ['Openings attended', selectedStudent.placementMetrics?.openingsAttended || 0, '#2dd4bf'],
                   ['Interviews attended', selectedStudent.placementMetrics?.interviewsAttended || 0, '#a78bfa'],
                   ['Interviews not attended', selectedStudent.placementMetrics?.interviewsNotAttended || 0, '#fb7185'],
                   ['Offers rejected', selectedStudent.placementMetrics?.offersRejected || 0, '#fbbf24']
                 ].map(([label, value, color]) => (
                   <div key={label} style={{ background: 'rgba(15,23,42,.72)', border: '1px solid #273449', borderRadius: '10px', padding: '12px 14px' }}>
                     <span style={{ display: 'block', color: '#94a3b8', fontSize: '.68rem', textTransform: 'uppercase', letterSpacing: '.04em', minHeight: '28px' }}>{label}</span>
                     <strong style={{ color, fontSize: '1.35rem', lineHeight: 1.2 }}>{value}</strong>
                   </div>
                 ))}
               </div>
                {canViewStudentDirectoryDetails && (
                  <div style={{ marginTop: '18px' }}>
                    <h4 style={{ margin: '0 0 10px', color: '#e2e8f0', fontSize: '.9rem' }}>Placement history</h4>
                    <div style={{ overflowX: 'auto', border: '1px solid #273449', borderRadius: '10px' }}>
                      <table className="modern-table" style={{ width: '100%', minWidth: '520px' }}>
                        <thead><tr><th>Company</th><th>Position</th><th>Placed month</th></tr></thead>
                        <tbody>
                          {selectedStudent.placementHistory?.length ? selectedStudent.placementHistory.map((placement, index) => (
                            <tr key={`${placement.id || placement.company}-${index}`}>
                              <td>{placement.company || '—'}</td>
                              <td>{placement.position || '—'}</td>
                              <td>{formatMonthYear(placement.placedAt)}</td>
                            </tr>
                          )) : <tr><td colSpan="3" style={{ color: '#94a3b8', textAlign: 'center' }}>No placed company records found.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
             </section>

             {isBranchManager && (
               <div style={{ marginTop: '20px', paddingTop: '20px', borderTop: '1px solid #1e293b' }}>
                 <h3 style={{ margin: '0 0 15px 0', color: 'var(--accent-primary)', fontSize: '1.1rem' }}>Reference Contacts</h3>
                 <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                   {(() => {
                      const raw = selectedStudent.rawData || {};
                      
                      const getRefField = (searchKeywords) => {
                        for (let keyword of searchKeywords) {
                          const cleanKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '');
                          const foundKey = Object.keys(raw).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanKeyword);
                          if (foundKey && raw[foundKey] && raw[foundKey] !== 'N/A') return raw[foundKey];
                        }
                        for (let keyword of searchKeywords) {
                          const cleanKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '');
                          const foundKey = Object.keys(raw).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(cleanKeyword));
                          
                          if (foundKey && foundKey.toLowerCase().replace(/[^a-z0-9]/g, '') === 'contactnumber') continue;
                          if (foundKey && foundKey.toLowerCase().replace(/[^a-z0-9]/g, '') === 'phone') continue;

                          if (foundKey && raw[foundKey] && raw[foundKey] !== 'N/A') return raw[foundKey];
                        }
                        return null;
                      };

                      const f1Name = getRefField(['name(friend1)', 'friend1name', 'namefriend1', 'reference1name']);
                      const f1Cont = getRefField(['contactnumber', 'friend1contact', 'contactnumber1', 'contactnumberfriend1', 'friend1phone']);
                      const f2Name = getRefField(['name(friend2)', 'friend2name', 'namefriend2', 'reference2name']);
                      const f2Cont = getRefField(['contactnumber2', 'friend2contact', 'contactnumberfriend2', 'friend2phone']);

                      const hasRefs = f1Name || f1Cont || f2Name || f2Cont;

                      if (!hasRefs) {
                        return <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>No reference contacts provided by this student.</div>;
                      }

                      return (
                        <>
                          {f1Name && (
                            <div style={{ background: '#161e2e', padding: '12px 16px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                              <span style={{ display: 'block', fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 600 }}>Friend 1 Name</span>
                              <span style={{ fontSize: '0.95rem', color: '#fff', fontWeight: 700 }}>{f1Name}</span>
                            </div>
                          )}
                          {f1Cont && (
                            <div style={{ background: '#161e2e', padding: '12px 16px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                              <span style={{ display: 'block', fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 600 }}>Contact Number 1</span>
                              <span style={{ fontSize: '0.95rem', color: '#fff', fontWeight: 700 }}>{f1Cont}</span>
                            </div>
                          )}
                          {f2Name && (
                            <div style={{ background: '#161e2e', padding: '12px 16px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                              <span style={{ display: 'block', fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 600 }}>Friend 2 Name</span>
                              <span style={{ fontSize: '0.95rem', color: '#fff', fontWeight: 700 }}>{f2Name}</span>
                            </div>
                          )}
                          {f2Cont && (
                            <div style={{ background: '#161e2e', padding: '12px 16px', borderRadius: '10px', border: '1px solid #1e293b' }}>
                              <span style={{ display: 'block', fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', marginBottom: '6px', fontWeight: 600 }}>Contact Number 2</span>
                              <span style={{ fontSize: '0.95rem', color: '#fff', fontWeight: 700 }}>{f2Cont}</span>
                            </div>
                          )}
                        </>
                      );
                   })()}
                 </div>
               </div>
             )}

             {!isBranchManager && (
               <div style={{ background: 'rgba(15, 23, 42, 0.5)', border: '1px solid #1e293b', borderRadius: '16px', padding: '1.5rem', marginTop: '2.5rem' }}>
                  <h3 style={{ margin: '0 0 1.2rem 0', color: '#fff', fontSize: '1.1rem', borderBottom: '1px solid #1e293b', paddingBottom: '0.8rem' }}>Access & Permissions Control</h3>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                    <div className="control-box" style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '1rem', borderRadius: '12px' }}>
                      <span className="control-title" style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '8px', fontSize: '0.9rem' }}>Course Percentage</span>
                      <select className="sleek-select" style={{ width: '100%', cursor: !canEditAcademic ? 'not-allowed' : 'pointer', opacity: !canEditAcademic ? 0.7 : 1, background: '#161e2e' }} value={localCoursePercentage} onChange={handleCoursePercentageChange} disabled={!canEditAcademic}>
                        {Array.from({ length: 100 }, (_, index) => index + 1).map(percentage => (
                          <option key={percentage} value={`${percentage}% completed`}>{percentage}% completed</option>
                        ))}
                      </select>
                    </div>

                    <div className="control-box" style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '1rem', borderRadius: '12px' }}>
                      <span className="control-title" style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '8px', fontSize: '0.9rem' }}>Course Status</span>
                      <select className="sleek-select" style={{ width: '100%', cursor: !canEditAcademic ? 'not-allowed' : 'pointer', opacity: !canEditAcademic ? 0.7 : 1, background: '#161e2e' }} value={localCourseStatus} onChange={(e) => setLocalCourseStatus(e.target.value)} disabled={!canEditAcademic}>
                        <option value="Currently Studying">Currently Studying</option>
                        <option value="Completed Course">Completed Course</option>
                      </select>
                    </div>

                    <div className="control-box" style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '1rem', borderRadius: '12px' }}>
                      <span className="control-title" style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '8px', fontSize: '0.9rem' }}>Study Material Access</span>
                      <select className="sleek-select" style={{ width: '100%', cursor: !canEditAcademic ? 'not-allowed' : 'pointer', opacity: !canEditAcademic ? 0.7 : 1, background: '#161e2e' }} value={localStudyAccess} onChange={(e) => setLocalStudyAccess(e.target.value)} disabled={!canEditAcademic}>
                        <option value="Yes">Yes (Allowed)</option><option value="No">No (Restricted)</option>
                      </select>
                    </div>

                    <div className="control-box" style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '1rem', borderRadius: '12px' }}>
                      <span className="control-title" style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '8px', fontSize: '0.9rem' }}>Technical Exam Access</span>
                      <select className="sleek-select" style={{ width: '100%', cursor: !canEditAcademic ? 'not-allowed' : 'pointer', opacity: !canEditAcademic ? 0.7 : 1, background: '#161e2e' }} value={localExamAccess} onChange={(e) => setLocalExamAccess(e.target.value)} disabled={!canEditAcademic}>
                        <option value="Yes">Yes (Allowed)</option><option value="No">No (Restricted)</option>
                      </select>
                    </div>

                    <div className="control-box" style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '1rem', borderRadius: '12px' }}>
                      <span className="control-title" style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '8px', fontSize: '0.9rem' }}>Vacancy Open</span>
                      <select className="sleek-select" style={{ width: '100%', cursor: !canEditAll ? 'not-allowed' : 'pointer', opacity: !canEditAll ? 0.7 : 1, background: '#161e2e' }} value={localVacState} onChange={(e) => setLocalVacState(e.target.value)} disabled={!canEditAll}>
                        <option value="Yes">Yes (Allowed)</option><option value="No">No (Restricted)</option>
                      </select>
                    </div>

                    <div className="control-box" style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '1rem', borderRadius: '12px' }}>
                      <span className="control-title" style={{ display: 'block', fontWeight: 700, color: '#fff', marginBottom: '8px', fontSize: '0.9rem' }}>Placement Status</span>
                      <select className="sleek-select" style={{ width: '100%', cursor: !canEditAll ? 'not-allowed' : 'pointer', opacity: !canEditAll ? 0.7 : 1, background: '#161e2e' }} value={localPlacementState} onChange={(e) => setLocalPlacementState(e.target.value)} disabled={!canEditAll}>
                        <option value="">Select placement status</option><option value="Placement Needed">Placement Needed</option><option value="Pending">Pending (existing)</option><option value="Placed">Placed</option><option value="Not Responding">Not Responding</option><option value="No Need of Placement">No Need of Placement</option>
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: !canSave ? 'space-between' : 'flex-end', alignItems: 'center', marginTop: '1.5rem' }}>
                     {!canSave && <span style={{ color: '#f59e0b', fontSize: '0.85rem', fontWeight: 600 }}>* View Only Permission for Toggles</span>}
                     <button className="btn-action" style={{ width: 'auto', background: !canSave ? '#1e293b' : 'var(--accent-primary)', color: !canSave ? '#94a3b8' : '#0f172a', padding: '0.8rem 2rem', fontSize: '1rem', margin: 0, cursor: !canSave ? 'not-allowed' : 'pointer', opacity: canSave ? 1 : 0.5 }} onClick={() => void saveStudentUpdates()} disabled={savingStatus || !canSave}>
                        {savingStatus ? <CircleNotch size={20} className="ph-spin" /> : <><FloppyDisk size={20} weight="bold"/> {!canSave ? 'Locked' : 'Save Changes'}</>}
                      </button>
                  </div>
               </div>
             )}
          </div>
        </div>
      </div>
      ), document.body)}
      {isFullEditRequestOpen && selectedStudent && createPortal((
        <div role="presentation" onClick={event => { if (event.target === event.currentTarget) setIsFullEditRequestOpen(false); }} onKeyDown={event => { if (event.key === 'Escape') { event.stopPropagation(); setIsFullEditRequestOpen(false); } }} style={{ position: 'fixed', inset: 0, zIndex: 100001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(2,6,23,.82)', backdropFilter: 'blur(8px)' }}>
          <section role="dialog" aria-modal="true" aria-labelledby="student-edit-request-title" style={{ width: 'min(920px, 100%)', maxHeight: 'min(92dvh, 920px)', overflow: 'auto', background: 'linear-gradient(150deg, #111c2f, #0b1220 78%)', border: '1px solid rgba(94,234,212,.25)', borderRadius: 20, boxShadow: '0 28px 90px rgba(0,0,0,.55)', color: '#e2e8f0' }}>
            <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, padding: '20px 24px', borderBottom: '1px solid rgba(148,163,184,.16)', background: '#101a2b' }}>
              <div>
                <div style={{ color: '#5eead4', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.4 }}>Approval required · Gifty</div>
                <h2 id="student-edit-request-title" style={{ margin: '7px 0 5px', fontSize: 23, color: '#f8fafc' }}>Request student detail edit</h2>
                <p style={{ margin: 0, color: '#94a3b8', fontSize: 13 }}>{selectedStudent.name} · {selectedStudent.roll || 'No roll number'} · {selectedStudent.branch}</p>
              </div>
              <button type="button" aria-label="Close edit request" onClick={() => setIsFullEditRequestOpen(false)} style={{ border: '1px solid #334155', background: 'transparent', color: '#cbd5e1', borderRadius: 9, width: 38, height: 38, cursor: 'pointer', fontSize: 22 }}>×</button>
            </div>
            {fullEditRequestResult?.success ? (
              <div style={{ padding: 24 }}>
                <div style={{ border: '1px solid rgba(52,211,153,.35)', background: 'rgba(6,95,70,.2)', color: '#a7f3d0', borderRadius: 14, padding: 18, lineHeight: 1.6 }}>
                  <strong>Request sent to Gifty for review.</strong><br />The student record remains unchanged until she approves it.
                  {fullEditRequestResult.requestId && <div style={{ marginTop: 8, color: '#cbd5e1', fontSize: 12 }}>Request ID: {fullEditRequestResult.requestId}</div>}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}><button type="button" onClick={() => setIsFullEditRequestOpen(false)} style={{ border: 0, borderRadius: 10, background: '#14b8a6', color: '#042f2e', padding: '10px 18px', fontWeight: 800, cursor: 'pointer' }}>Done</button></div>
              </div>
            ) : (
              <div style={{ padding: 24 }}>
                <div style={{ border: '1px solid rgba(96,165,250,.2)', background: 'rgba(30,64,175,.12)', color: '#bfdbfe', borderRadius: 12, padding: '11px 14px', marginBottom: 18, fontSize: 13, lineHeight: 1.5 }}>
                  Edit the student fields below. Only changed fields will be sent. Gifty will see the old and proposed values; nothing is written to the student register before approval.
                </div>
                {fullEditRequestResult?.message && <div role="alert" style={{ border: '1px solid rgba(248,113,113,.35)', background: 'rgba(127,29,29,.2)', color: '#fecaca', borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 13 }}>{fullEditRequestResult.message}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
                  {Object.entries(fullEditValues).filter(([header]) => String(header || '').trim()).map(([header, value]) => {
                    const longText = String(value || '').length > 130 || /(description|remarks|address|requirement|objective|comment|notes|about)/i.test(header);
                    const fieldStyle = { width: '100%', boxSizing: 'border-box', border: '1px solid #334155', borderRadius: 9, background: '#080f1d', color: '#f8fafc', padding: '10px 12px', font: 'inherit', outlineColor: '#2dd4bf' };
                    return <label key={header} style={{ display: 'grid', alignContent: 'start', gap: 7, color: '#aebbd0', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }}>
                      {header}
                      {longText
                        ? <textarea rows={4} value={value} onChange={event => setFullEditValues(current => ({ ...current, [header]: event.target.value }))} style={{ ...fieldStyle, resize: 'vertical', minHeight: 96, textTransform: 'none', letterSpacing: 'normal', fontSize: 13, fontWeight: 500 }} />
                        : <input value={value} onChange={event => setFullEditValues(current => ({ ...current, [header]: event.target.value }))} style={{ ...fieldStyle, textTransform: 'none', letterSpacing: 'normal', fontSize: 13, fontWeight: 500 }} />}
                    </label>;
                  })}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 22, paddingTop: 16, borderTop: '1px solid rgba(148,163,184,.14)' }}>
                  <button type="button" onClick={() => setIsFullEditRequestOpen(false)} style={{ border: '1px solid #334155', borderRadius: 10, background: 'rgba(15,23,42,.8)', color: '#cbd5e1', padding: '10px 16px', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                  <button type="button" onClick={() => void submitFullEditRequest()} disabled={submittingFullEditRequest || !fullEditHasChanges} style={{ border: 0, borderRadius: 10, background: submittingFullEditRequest || !fullEditHasChanges ? '#155e59' : 'linear-gradient(100deg,#14b8a6,#0ea5e9)', color: '#042f2e', padding: '10px 17px', fontWeight: 900, cursor: submittingFullEditRequest ? 'wait' : !fullEditHasChanges ? 'not-allowed' : 'pointer', opacity: fullEditHasChanges ? 1 : 0.65, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {submittingFullEditRequest ? <CircleNotch size={17} className="ph-spin" /> : <FloppyDisk size={17} weight="bold" />} Send request to Gifty
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ), document.body)}
      <InternationalPlacementPrompt
        open={internationalPromptOpen}
        studentName={selectedStudent?.name}
        onCancel={() => setInternationalPromptOpen(false)}
        onChoose={choice => {
          setInternationalPromptOpen(false);
          void saveStudentUpdates(choice);
        }}
      />
      <PortalConfirmDialog
        open={accountDeleteDialogOpen}
        title="Send a student account deletion request?"
        message={`${selectedStudent?.name || 'This student'}’s request will go to Gifty for review. The account will remain active unless she approves the deletion.`}
        confirmLabel="Send request to Gifty"
        tone="danger"
        busy={accountDeleteBusy}
        onCancel={() => setAccountDeleteDialogOpen(false)}
        onConfirm={submitAccountDeletionRequest}
      />
      <PortalToast toast={accountDeleteToast} onDismiss={() => setAccountDeleteToast(null)} />
    </Layout>
  );
}
