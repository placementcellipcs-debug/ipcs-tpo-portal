import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { createPortal } from 'react-dom';
import axios from 'axios';
import {
  ArrowClockwise, ArrowRight, Briefcase, Buildings, CalendarBlank, CaretDown, CaretRight, CheckCircle, Clock,
  CircleNotch, EnvelopeSimple, FilePdf, FloppyDisk, MagnifyingGlass,
  MapPinLine, PaperPlaneTilt, Phone, Plus, Sparkle, Users, WarningCircle, WhatsappLogo, X
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import DateInput from '../../components/DateInput';
import InternationalPlacementPrompt from '../../components/InternationalPlacementPrompt';
import { API_BASE } from '../../services/apiConfig';
import { isPlacementOfficerAccount } from '../../utils/roleAccess';
import withCacheSyncRetry from '../../services/cacheSyncRetry';
import { getStatusTone } from '../../utils/statusTone';
import { formatPortalDate, formatPortalDateTime, formatPortalTime, parsePortalDateTime } from '../../utils/dateFormat';
import StudentLookupStatus, { useStudentLookup } from './StudentLookup';

const STATUS_OPTIONS = [
  'Applied', 'Pending', 'Shortlisted', 'Interview Scheduled', 'Interview Attended',
  'Interview Not Attended', 'No Response from Student', 'Got Offer', 'Placed',
  'Student Not Interested', 'Student Rejected Offer', 'Company Rejected'
];
const DIVISIONS = [
  { id: 'drive', label: 'Placement Drives' },
  { id: 'application', label: 'Job Applications' },
  { id: 'manual', label: 'Manual Add' }
];
const DIRECT_INTERVIEW_STUDENT_FIELDS = {
  name: 'candidateName', roll: 'candidateRoll', email: 'candidateEmail', phone: 'candidatePhone',
  course: 'candidateCourse', branch: 'candidateBranch', resume: 'candidateResume'
};
const FILTERS = ['All records', 'Needs follow-up', 'Interviews', 'Offers & placements', 'Incomplete details'];
const dateValue = value => {
  if (!value) return 0;
  return parsePortalDateTime(value)?.getTime() || 0;
};
const prettyDate = value => {
  return value ? formatPortalDate(value, 'Date not recorded') : 'Date not recorded';
};
const dateInputValue = value => {
  const parsed = dateValue(value);
  if (!parsed) return '';
  const date = new Date(parsed);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const isInterview = status => String(status || '').toLowerCase().includes('interview scheduled');
const isFollowUp = status => /^(applied|pending|shortlisted|no response from student)$/i.test(String(status || '').trim());
const isPositiveOutcome = status => /offer|placed|joined/i.test(String(status || ''));
const statusMonthDate = record => {
  if (isInterview(record.status)) return record.interviewDate || record.appliedAt;
  if (isPositiveOutcome(record.status)) {
    const outcomeHistory = [...(record.statusHistory || [])].reverse().find(entry => isPositiveOutcome(entry.status));
    return record.datePlaced || outcomeHistory?.changedAt || record.appliedAt;
  }
  return record.appliedAt;
};
const getDrivePdf = url => {
  const value = String(url || '');
  const match = value.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
  return match ? `https://drive.google.com/file/d/${match[1]}/view` : value;
};

const makeRecords = (applications, drives, vacancies = []) => {
  const vacancyById = new Map(vacancies.map(item => [String(item.id || '').trim().toLowerCase(), item]));
  return [
  ...applications.map(app => {
    const manual = /manual|direct|referral/i.test(String(app.origin || '')) || /^(manual-add|direct-referral)$/i.test(String(app.jobId || ''));
    const vacancy = vacancyById.get(String(app.jobId || '').trim().toLowerCase());
    return { ...app, lastDate: app.lastDate || vacancy?.lastDate || '', sourceType: 'application', originType: manual ? 'manual' : 'application', recordKey: app.recordId || `application-${app.rowNumber}`, status: app.status || 'Applied', appliedAt: app.date || '', company: app.company || vacancy?.company || 'Company not recorded' };
  }),
  ...drives.filter(row => row.name === 'NO_APPLICANTS' || (Number.isInteger(Number(row.rowNumber)) && Number(row.rowNumber) >= 2)).map(row => {
    const isEmptyDrive = row.name === 'NO_APPLICANTS';
    return {
      ...row, name: isEmptyDrive ? '' : row.name, isEmptyDrive,
      sourceType: 'drive', originType: 'drive', recordKey: `drive-${row.rowNumber}`,
      status: row.studentStatus || 'Pending', appliedAt: row.regDate || row.driveDate || '',
      company: row.driveId || 'Placement drive', position: row.position || 'Placement drive participant',
      jobId: row.driveId || '', tpoName: row.driveTpo || ''
    };
  })
  ];
};
const groupRecords = records => {
  const groups = new Map();
  records.forEach(record => {
    const company = String(record.company || (record.sourceType === 'drive' ? record.driveId : '') || 'Company not recorded').trim();
    const jobId = String(record.jobId || (record.sourceType === 'drive' ? record.driveId : '') || '').trim();
    const position = String(record.position || '').trim();
    const openingIdentity = jobId || position || 'opening';
    const originType = record.originType || (record.sourceType === 'drive' ? 'drive' : 'application');
    const owner = String(record.tpoName || '').trim().toLowerCase();
    const key = [originType, company.toLowerCase(), openingIdentity.toLowerCase(), owner].join('|');
    if (!groups.has(key)) groups.set(key, {
      key, sourceType: record.sourceType, originType, company, jobId, position,
      driveDate: record.driveDate || '', driveLocation: record.driveLocation || '', lastDate: record.lastDate || '', records: []
    });
    const group = groups.get(key);
    if (!record.isEmptyDrive) group.records.push(record);
    else group.emptyDrive = true;
    if (!group.driveDate && record.driveDate) group.driveDate = record.driveDate;
    if (!group.driveLocation && record.driveLocation) group.driveLocation = record.driveLocation;
    if (!group.lastDate && record.lastDate) group.lastDate = record.lastDate;
  });
  return [...groups.values()].sort((left, right) => dateValue(right.records[0]?.appliedAt || right.driveDate) - dateValue(left.records[0]?.appliedAt || left.driveDate));
};
const callHref = value => {
  const phone = String(value || '').trim();
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  return `tel:${phone.startsWith('+') ? '+' : digits.length === 10 ? '+91' : ''}${digits}`;
};

export default function JobTracker() {
  const [account] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tpoData') || 'null'); }
    catch { return null; }
  });
  const isStrictTpo = isPlacementOfficerAccount(account) && account?.accessType !== 'superadmin';
  const [applications, setApplications] = useState([]);
  const [drives, setDrives] = useState([]);
  const [vacancies, setVacancies] = useState([]);
  const reloadInFlight = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState('');
  const [division, setDivision] = useState('application');
  const [filter, setFilter] = useState('All records');
  const [month, setMonth] = useState('');
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState({});
  const [directForm, setDirectForm] = useState({ candidateName: '', candidateEmail: '', candidatePhone: '', candidateRoll: '', candidateBranch: '', candidateCourse: '', candidateResume: '', company: '', position: '', interviewDate: '', interviewTime: '', interviewVenue: '', remarks: '', selectedCcEmails: [] });
  const [directOpen, setDirectOpen] = useState(false);
  const [directSaving, setDirectSaving] = useState(false);
  const [interviewCcOptions, setInterviewCcOptions] = useState([]);
  const [directCcOptions, setDirectCcOptions] = useState([]);
  const [placementBranches, setPlacementBranches] = useState([]);
  const [interviewCcManagerEmail, setInterviewCcManagerEmail] = useState('');
  const [directCcManagerEmail, setDirectCcManagerEmail] = useState('');
  const [emailCcBranch, setEmailCcBranch] = useState('');
  const [emailCcManagerEmail, setEmailCcManagerEmail] = useState('');
  const [emailCcOptions, setEmailCcOptions] = useState([]);
  const [emailSelectedCcEmails, setEmailSelectedCcEmails] = useState([]);
  const [interviewCcLoading, setInterviewCcLoading] = useState(false);
  const [directCcLoading, setDirectCcLoading] = useState(false);
  const directStudentLookup = useStudentLookup({
    enabled: directOpen,
    setForm: setDirectForm,
    fields: DIRECT_INTERVIEW_STUDENT_FIELDS
  });
  const [interviewTarget, setInterviewTarget] = useState(null);
  const [emailTarget, setEmailTarget] = useState(null);
  const [emailForm, setEmailForm] = useState({ subject: '', message: '' });
  const [emailSaving, setEmailSaving] = useState(false);
  const [detailsRecord, setDetailsRecord] = useState(null);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [selectedOpeningKey, setSelectedOpeningKey] = useState('');
  const [internationalPrompt, setInternationalPrompt] = useState(null);

  const reloadRecords = useCallback(async () => {
    if (reloadInFlight.current) return false;
    reloadInFlight.current = true;
    setRefreshing(true);
    try {
      const [appResult, driveResult, vacancyResult] = await Promise.allSettled([
        withCacheSyncRetry(() => axios.post(`${API_BASE}/api/tpo/applications`, { assignedBranchesArray: account?.assignedBranchesArray, tpoName: account?.name, role: account?.role }, { timeout: 30000 })),
        withCacheSyncRetry(() => axios.get(`${API_BASE}/api/tpo/drives`, { timeout: 30000 })),
        withCacheSyncRetry(() => axios.get(`${API_BASE}/api/tpo/vacancies`, { timeout: 30000 }))
      ]);
      const errors = [];
      if (appResult.status === 'fulfilled' && appResult.value.data?.success) setApplications(appResult.value.data.applications || []);
      else errors.push(appResult.status === 'rejected' ? appResult.reason?.response?.data?.message || appResult.reason?.message : appResult.value?.data?.message || 'Applications could not be loaded.');
      if (driveResult.status === 'fulfilled' && driveResult.value.data?.success) setDrives(driveResult.value.data.drives || []);
      else errors.push(driveResult.status === 'rejected' ? driveResult.reason?.response?.data?.message || driveResult.reason?.message : driveResult.value?.data?.message || 'Drive registrations could not be loaded.');
      if (vacancyResult.status === 'fulfilled' && vacancyResult.value.data?.success) setVacancies(vacancyResult.value.data.vacancies || []);
      setLoadError(errors.join(' '));
      const cacheTime = appResult.status === 'fulfilled' && appResult.value.data?.lastSyncedAt
        ? appResult.value.data.lastSyncedAt
        : driveResult.status === 'fulfilled' ? driveResult.value.data?.lastSyncedAt : '';
      const parsedCacheTime = cacheTime ? new Date(cacheTime) : new Date();
      setLastSyncedAt(Number.isNaN(parsedCacheTime.getTime()) ? new Date() : parsedCacheTime);
      return errors.length === 0;
    } finally {
      reloadInFlight.current = false;
      setRefreshing(false);
    }
  }, [account]);

  useEffect(() => {
    if (!account) return;
    if (!isStrictTpo) {
      window.location.href = '/dashboard';
      return;
    }
    let active = true;
    setLoading(true);
    reloadRecords().finally(() => { if (active) setLoading(false); });
    axios.get(`${API_BASE}/api/tpo/interview-recipients`).then(response => {
      if (active && response.data?.success) setPlacementBranches(response.data.branches || []);
    }).catch(() => { if (active) setPlacementBranches([]); });
    const refreshTimer = window.setInterval(() => { void reloadRecords(); }, 60_000);
    return () => { active = false; window.clearInterval(refreshTimer); };
  }, [account, isStrictTpo, reloadRecords]);

  const records = useMemo(() => makeRecords(applications, drives, vacancies), [applications, drives, vacancies]);
  const candidateRecords = records.filter(record => !record.isEmptyDrive);
  const incompleteCount = candidateRecords.filter(record => !record.name || !record.email || !record.phone || !record.resume).length;
  const divisionRecords = useMemo(() => records.filter(record => {
    if (division === 'drive') return record.sourceType === 'drive';
    if (division === 'manual') return record.sourceType === 'application' && record.originType === 'manual';
    return record.sourceType === 'application' && record.originType !== 'manual';
  }), [records, division]);
  const visibleRecords = useMemo(() => divisionRecords.filter(record => {
    const text = query.trim().toLowerCase();
    const matchesQuery = !text || [record.name, record.roll, record.company, record.position, record.jobId, record.branch, record.course, record.remarks]
      .some(value => String(value || '').toLowerCase().includes(text));
    const parsedDate = dateValue(statusMonthDate(record));
    const recordMonth = parsedDate ? `${new Date(parsedDate).getFullYear()}-${String(new Date(parsedDate).getMonth() + 1).padStart(2, '0')}` : '';
    const matchesMonth = !month || recordMonth === month;
    const status = String(record.status || '');
    let matchesFilter = true;
    if (record.isEmptyDrive) matchesFilter = filter === 'All records';
    else if (filter === 'Needs follow-up') matchesFilter = isFollowUp(status);
    else if (filter === 'Interviews') matchesFilter = isInterview(status);
    else if (filter === 'Offers & placements') matchesFilter = /offer|placed|joined/i.test(status);
    else if (filter === 'Incomplete details') matchesFilter = !record.name || !record.email || !record.phone || !record.resume;
    return matchesQuery && matchesMonth && matchesFilter;
  }).sort((a, b) => dateValue(b.appliedAt) - dateValue(a.appliedAt)), [divisionRecords, query, month, filter]);
  const visibleGroups = useMemo(() => groupRecords(visibleRecords), [visibleRecords]);
  const getFilterCount = label => {
    const text = query.trim().toLowerCase();
    const scoped = divisionRecords.filter(record => {
      const parsedDate = dateValue(statusMonthDate(record));
      const recordMonth = parsedDate ? `${new Date(parsedDate).getFullYear()}-${String(new Date(parsedDate).getMonth() + 1).padStart(2, '0')}` : '';
      const matchesMonth = !month || recordMonth === month;
      const matchesQuery = !text || [record.name, record.roll, record.company, record.position, record.jobId, record.branch, record.course, record.remarks]
        .some(value => String(value || '').toLowerCase().includes(text));
      return matchesMonth && matchesQuery;
    });
    if (label === 'All records') return scoped.length;
    const candidates = scoped.filter(record => !record.isEmptyDrive);
    if (label === 'Needs follow-up') return candidates.filter(record => isFollowUp(record.status)).length;
    if (label === 'Interviews') return candidates.filter(record => isInterview(record.status)).length;
    if (label === 'Incomplete details') return candidates.filter(record => !record.name || !record.email || !record.phone || !record.resume).length;
    return candidates.filter(record => isPositiveOutcome(record.status)).length;
  };
  const upcomingInterviews = candidateRecords.filter(record => isInterview(record.status)).length;
  const followUps = candidateRecords.filter(record => isFollowUp(record.status)).length;
  const placedCount = candidateRecords.filter(record => /offer|placed|joined/i.test(record.status)).length;

  const setEdit = (record, field, value) => setEdits(current => ({ ...current, [record.recordKey]: { ...current[record.recordKey], [field]: value } }));
  const updateLocalRecord = (record, changes) => {
    if (record.sourceType === 'application') setApplications(current => current.map(item => (record.recordId ? item.recordId === record.recordId : item.rowNumber === record.rowNumber) ? { ...item, ...changes } : item));
    else setDrives(current => current.map(item => item.rowNumber === record.rowNumber ? { ...item, studentStatus: changes.status ?? item.studentStatus, remarks: changes.remarks ?? item.remarks, interviewDate: changes.interviewDate ?? item.interviewDate, interviewTime: changes.interviewTime ?? item.interviewTime, interviewVenue: changes.interviewVenue ?? item.interviewVenue, isInternationalPlacement: changes.isInternationalPlacement ?? item.isInternationalPlacement, statusHistory: changes.statusHistory ?? item.statusHistory } : item));
  };

  const fetchInterviewCcOptions = async branch => {
    const cleanBranch = String(branch || '').trim();
    if (!cleanBranch) return [];
    const response = await axios.get(`${API_BASE}/api/tpo/interview-recipients`, { params: { branch: cleanBranch } });
    if (!response.data?.success) throw new Error(response.data?.message || 'Could not load branch interview recipients.');
    return {
      recipients: Array.isArray(response.data.recipients) ? response.data.recipients : [],
      managerEmail: String(response.data.managerEmail || ''),
    };
  };

  const saveRecord = async (record, extra = {}) => {
    const changes = edits[record.recordKey] || {};
    const status = extra.status ?? changes.status ?? record.status;
    const remarks = extra.remarks ?? changes.remarks ?? record.remarks ?? '';
    const isNewPlacement = /^placed$/i.test(String(status || '').trim()) && !/^placed$/i.test(String(record.status || '').trim());
    const internationalChoice = extra.isInternationalPlacement ?? changes.isInternationalPlacement;
    if (isNewPlacement && internationalChoice === undefined) {
      setInternationalPrompt({ record, extra });
      return false;
    }
    if (isInterview(status) && [extra.interviewDate ?? record.interviewDate, extra.interviewTime ?? record.interviewTime, extra.interviewVenue ?? record.interviewVenue].some(value => !String(value || '').trim())) {
      setNotice({ tone: 'error', text: 'Add the interview date, time, and venue before saving this status.' });
      return false;
    }
    setSaving(current => ({ ...current, [record.recordKey]: true }));
    try {
      const url = record.sourceType === 'application' ? '/api/tpo/applications/update' : '/api/tpo/drives/update';
      const payload = record.sourceType === 'application'
        ? { recordId: record.recordId, rowNumber: record.rowNumber, status, remarks, fullApp: record, currentUserEmail: account?.email || '', isInternationalPlacement: internationalChoice, interviewDate: extra.interviewDate ?? record.interviewDate ?? '', interviewTime: extra.interviewTime ?? record.interviewTime ?? '', interviewVenue: extra.interviewVenue ?? record.interviewVenue ?? '', selectedCcEmails: extra.selectedCcEmails ?? changes.selectedCcEmails ?? [], branchManagerCcBranch: extra.branchManagerCcBranch ?? changes.branchManagerCcBranch ?? record.branch ?? '' }
        : { rowNumber: record.rowNumber, driveId: record.driveId, roll: record.roll, name: record.name, regDate: record.regDate, studentStatus: status, remarks, isInternationalPlacement: internationalChoice, interviewDate: extra.interviewDate ?? record.interviewDate ?? '', interviewTime: extra.interviewTime ?? record.interviewTime ?? '', interviewVenue: extra.interviewVenue ?? record.interviewVenue ?? '', selectedCcEmails: extra.selectedCcEmails ?? changes.selectedCcEmails ?? [], branchManagerCcBranch: extra.branchManagerCcBranch ?? changes.branchManagerCcBranch ?? record.branch ?? '' };
      const response = await axios.post(`${API_BASE}${url}`, payload);
      if (!response.data?.success) throw new Error(response.data?.message || 'The update could not be saved.');
      updateLocalRecord(record, { status, remarks, ...extra, isInternationalPlacement: internationalChoice, statusHistory: response.data.statusHistory });
      setEdits(current => { const next = { ...current }; delete next[record.recordKey]; return next; });
      setNotice(response.data.warning ? { tone: 'warning', text: response.data.warning } : { tone: 'success', text: 'Student update saved.' });
      setTimeout(() => setNotice(null), 6000);
      setInterviewTarget(null);
      return true;
    } catch (error) {
      setNotice({ tone: 'error', text: error.response?.data?.message || error.message || 'Update failed.' });
      return false;
    } finally {
      setSaving(current => ({ ...current, [record.recordKey]: false }));
    }
  };

  const openSchedule = (record, nextStatus = record.status) => {
    const target = { record, status: nextStatus, previousStatus: record.status, interviewDate: dateInputValue(record.interviewDate), interviewTime: record.interviewTime || '', interviewVenue: record.interviewVenue || '', selectedCcEmails: [], branchManagerCcBranch: record.branch || '' };
    setInterviewTarget(target);
    setInterviewCcOptions([]);
    setInterviewCcManagerEmail('');
    setInterviewCcLoading(true);
    fetchInterviewCcOptions(record.branch).then(({ recipients, managerEmail }) => {
      setInterviewCcOptions(recipients);
      setInterviewCcManagerEmail(managerEmail);
      setInterviewTarget(current => current?.record.recordKey === record.recordKey ? { ...current, selectedCcEmails: [] } : current);
    }).catch(error => setNotice({ tone: 'warning', text: error.response?.data?.message || error.message || 'Could not load CC choices.' }))
      .finally(() => setInterviewCcLoading(false));
  };
  const selectInterviewCcBranch = branch => {
    setInterviewTarget(current => current ? { ...current, branchManagerCcBranch: branch } : current);
    setInterviewCcManagerEmail('');
    if (!branch) return;
    setInterviewCcLoading(true);
    fetchInterviewCcOptions(branch).then(({ recipients, managerEmail }) => {
      setInterviewCcOptions(recipients);
      setInterviewCcManagerEmail(managerEmail);
      setInterviewTarget(current => current ? { ...current, selectedCcEmails: current.selectedCcEmails.filter(email => recipients.some(option => option.email === email)) } : current);
    }).catch(error => setNotice({ tone: 'warning', text: error.response?.data?.message || error.message || 'Could not load the branch manager.' }))
      .finally(() => setInterviewCcLoading(false));
  };
  const selectDirectCcBranch = branch => {
    setDirectForm(current => ({ ...current, candidateBranch: branch, selectedCcEmails: [] }));
    setDirectCcManagerEmail('');
    setDirectCcLoading(Boolean(branch));
    if (!branch) { setDirectCcOptions([]); return; }
    fetchInterviewCcOptions(branch).then(({ recipients, managerEmail }) => {
      setDirectCcOptions(recipients);
      setDirectCcManagerEmail(managerEmail);
    }).catch(error => setNotice({ tone: 'warning', text: error.response?.data?.message || error.message || 'Could not load the branch manager.' }))
      .finally(() => setDirectCcLoading(false));
  };
  const closeSchedule = () => {
    if (interviewTarget && !isInterview(interviewTarget.previousStatus)) setEdit(interviewTarget.record, 'status', interviewTarget.previousStatus || 'Applied');
    setInterviewTarget(null);
  };
  const openDirectInterview = () => setDirectOpen(true);
  const submitDirectInterview = async event => {
    event.preventDefault();
    setDirectSaving(true);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/applications/direct-interview`, { ...directForm, branchManagerCcBranch: directForm.candidateBranch });
      if (!response.data?.success) throw new Error(response.data?.message || 'Could not add the interview.');
      setDirectOpen(false); setDirectForm({ candidateName: '', candidateEmail: '', candidatePhone: '', candidateRoll: '', candidateBranch: '', candidateCourse: '', candidateResume: '', company: '', position: '', interviewDate: '', interviewTime: '', interviewVenue: '', remarks: '', selectedCcEmails: [] });
      setNotice(response.data.warning ? { tone: 'warning', text: response.data.warning } : { tone: 'success', text: response.data.message || 'Interview added and invitation sent.' });
      await reloadRecords();
    } catch (error) {
      setNotice({ tone: 'error', text: error.response?.data?.message || error.message || 'Could not add the interview.' });
    } finally { setDirectSaving(false); }
  };

  const openEmail = record => {
    setEmailTarget(record);
    setEmailCcBranch(record.branch || '');
    setEmailCcManagerEmail('');
    setEmailSelectedCcEmails([]);
    setEmailCcOptions([]);
    if (record.branch) fetchInterviewCcOptions(record.branch).then(result => { setEmailCcManagerEmail(result.managerEmail); setEmailCcOptions(result.recipients); }).catch(() => setEmailCcManagerEmail(''));
    setEmailForm({ subject: `Placement update${record.company ? ` — ${record.company}` : ''}`, message: `Dear ${record.name || 'Student'},\n\nWe are contacting you regarding ${record.position || 'the placement opportunity'}${record.company ? ` at ${record.company}` : ''}.\n\nPlease reply to this email if you have any questions.\n\nRegards,\n${account?.name || 'Placement Officer'}\nIPCS Global Placement Cell` });
  };
  const selectEmailCcBranch = branch => {
    setEmailCcBranch(branch);
    setEmailCcManagerEmail('');
    setEmailCcOptions([]);
    setEmailSelectedCcEmails([]);
    if (!branch) return;
    fetchInterviewCcOptions(branch).then(result => {
      setEmailCcManagerEmail(result.managerEmail);
      setEmailCcOptions(result.recipients);
    }).catch(() => setEmailCcManagerEmail(''));
  };
  const submitEmail = async event => {
    event.preventDefault();
    if (!emailTarget) return;
    setEmailSaving(true);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/applications/email-student`, { recordId: emailTarget.recordId, rowNumber: emailTarget.rowNumber, sourceType: emailTarget.sourceType, roll: emailTarget.roll, subject: emailForm.subject, message: emailForm.message, selectedCcEmails: emailSelectedCcEmails, branchManagerCcBranch: emailCcBranch });
      if (!response.data?.success) throw new Error(response.data?.message || 'Email could not be sent.');
      setEmailTarget(null); setNotice({ tone: response.data.queued ? 'warning' : 'success', text: response.data.message || 'Email sent.' });
    } catch (error) {
      setNotice({ tone: 'error', text: error.response?.data?.message || error.message || 'Email could not be sent.' });
    } finally { setEmailSaving(false); }
  };

  const initials = value => String(value || 'S').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  if (!isStrictTpo) return null;

  return <Layout>
    <main className="tracker-page">
      <motion.section className="tracker-hero" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32 }}>
        <div className="tracker-hero-copy"><div className="tracker-eyebrow"><span className="tracker-live-dot" /> PLACEMENT OPERATIONS <i /> THREE SEPARATE WORK QUEUES</div><h1>Talent, in <span>motion.</span></h1><p>Keep placement drive registrations, job applications, and manually added interview referrals in separate sections.</p><div className="tracker-hero-actions"><button type="button" className="tracker-primary-action" onClick={openDirectInterview}><Plus size={18} weight="bold" /> Add a manual interview</button><span><Sparkle size={15} /> Your openings and every student who applied</span></div></div>
        <div className="tracker-orbit" aria-hidden="true"><div className="tracker-orbit-ring ring-a" /><div className="tracker-orbit-ring ring-b" /><div className="tracker-orbit-core"><Briefcase size={33} weight="duotone" /></div><i /><b /></div>
      </motion.section>

      <section className="tracker-kpis" aria-label="Placement pipeline overview">
        <div className="tracker-kpi"><span><Users size={18} /> TRACKED RECORDS</span><strong>{candidateRecords.length}</strong><small>Applications + drive registrations + manual additions</small></div>
        <div className="tracker-kpi kpi-attention"><span><Clock size={18} /> NEEDS FOLLOW-UP</span><strong>{followUps}</strong><small>Applied, pending, or shortlisted</small></div>
        <div className="tracker-kpi kpi-interview"><span><CalendarBlank size={18} /> INTERVIEWS</span><strong>{upcomingInterviews}</strong><small>Scheduled across both sources</small></div>
        <div className="tracker-kpi kpi-outcome"><span><CheckCircle size={18} /> OFFERS &amp; PLACEMENTS</span><strong>{placedCount}</strong><small>Positive hiring outcomes</small></div>
      </section>

      {incompleteCount > 0 && <div className="tracker-data-alert"><WarningCircle size={18} /><span><strong>{incompleteCount} record{incompleteCount === 1 ? '' : 's'} need a data check across the three sections</strong><small>Choose a section, then use “Incomplete details” to review its records with missing name, email, phone number, or resume.</small></span></div>}

      <section className="tracker-board">
        <header className="tracker-board-heading"><div><span className="tracker-section-label">{division === 'drive' ? 'YOUR PLACEMENT DRIVES' : division === 'manual' ? 'YOUR MANUAL ADDITIONS' : 'YOUR OPENINGS · ALL APPLICANTS'}</span><h2>{DIVISIONS.find(item => item.id === division)?.label} <small>{visibleRecords.length} shown</small></h2></div><div className="tracker-board-tools"><div className="tracker-sync"><button type="button" onClick={() => void reloadRecords()} disabled={refreshing} aria-label="Refresh placement records" title="Refresh placement records">{refreshing ? <CircleNotch className="ph-spin" size={17} /> : <ArrowClockwise size={17} />}<span>{refreshing ? 'Refreshing' : 'Refresh'}</span></button><small>{lastSyncedAt ? `Updated ${lastSyncedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Waiting to sync'}</small></div><label className="tracker-search"><MagnifyingGlass size={18} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Find student, company, role, or ID" /></label><label className="tracker-month"><CalendarBlank size={17} /><input type="month" value={month} onChange={event => setMonth(event.target.value)} aria-label="Filter by month" /></label></div></header>
        <div className="tracker-division-row" role="tablist" aria-label="Job tracker sections">{DIVISIONS.map(item => {
          const count = item.id === 'drive' ? records.filter(record => record.sourceType === 'drive').length : item.id === 'manual' ? records.filter(record => record.originType === 'manual').length : records.filter(record => record.sourceType === 'application' && record.originType !== 'manual').length;
          return <button type="button" role="tab" aria-selected={division === item.id} key={item.id} className={division === item.id ? 'active' : ''} onClick={() => { setDivision(item.id); setFilter('All records'); setSelectedOpeningKey(''); }}>{item.label}<span>{count}</span></button>;
        })}</div>
        <div className="tracker-filter-row" role="group" aria-label="Filter this section">{FILTERS.map(label => <button type="button" key={label} className={filter === label ? 'active' : ''} aria-pressed={filter === label} onClick={() => setFilter(label)}>{label}<span>{getFilterCount(label)}</span></button>)}</div>
        {notice && <motion.div className={`tracker-notice ${notice.tone}`} initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} role={notice.tone === 'error' ? 'alert' : 'status'}><span>{notice.tone === 'error' ? <WarningCircle size={18} /> : notice.tone === 'warning' ? <WarningCircle size={18} /> : <CheckCircle size={18} />}{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message"><X size={16} /></button></motion.div>}
        {loadError && <div className="tracker-load-warning"><WarningCircle size={16} /> {loadError} <button type="button" onClick={() => { setLoading(true); reloadRecords().finally(() => setLoading(false)); }}>Retry</button></div>}
        {!loading && visibleRecords.length > 0 && <div className="tracker-origin-legend" aria-label="Current record section"><span className={`origin-${division}`}><i /> {division === 'drive' ? 'Drive registrations' : division === 'manual' ? 'Records explicitly marked Manual Add' : 'Student job applications'}</span></div>}
        {loading ? <div className="tracker-state"><CircleNotch className="ph-spin" size={30} /><strong>Syncing {DIVISIONS.find(item => item.id === division)?.label.toLowerCase()}</strong><span>{division === 'application' ? 'Loading applicants for your openings…' : division === 'drive' ? 'Loading registrations for your placement drives…' : 'Loading manual additions made from your account…'}</span></div> : visibleGroups.length === 0 ? <div className="tracker-state"><div><MagnifyingGlass size={26} /></div><strong>{divisionRecords.length ? 'No matching records' : division === 'drive' ? 'No placement drive registrations yet' : division === 'manual' ? 'No manual additions yet' : 'No job applications yet'}</strong><span>{divisionRecords.length ? 'Change the filters or search terms.' : division === 'manual' ? 'Manual interview referrals you add will appear in this section only.' : division === 'drive' ? 'Registrations for placement drives created by your account will appear here.' : 'Students from any branch who applied to your openings will appear here.'}</span></div> : ['application', 'drive'].includes(division) && (!selectedOpeningKey || !visibleGroups.some(group => group.key === selectedOpeningKey)) ? <div className="tracker-opening-tiles" aria-label={division === 'drive' ? 'Placement drive tiles' : 'Job openings'}><div className="tracker-tiles-intro"><div><strong>{division === 'drive' ? 'Select a placement drive' : 'Select an opening'}</strong><span>{division === 'drive' ? 'Choose a drive to review its registrations and update student status.' : 'Choose a Job ID to review applicants and update their progress.'}</span></div><span>{visibleGroups.length} {division === 'drive' ? 'drives' : 'openings'}</span></div>{visibleGroups.map((group, groupIndex) => {
          const tileDate = division === 'drive' ? group.driveDate : group.lastDate;
          const dueAt = dateValue(tileDate);
          const overdue = dueAt && dueAt < Date.now() && new Date(dueAt).toDateString() !== new Date().toDateString();
          return <motion.button type="button" layout key={group.key} className="tracker-opening-tile" onClick={() => setSelectedOpeningKey(group.key)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(groupIndex * .018, .14), duration: .18 }}>
            <span className={`tracker-tile-due ${overdue ? 'overdue' : ''}`}><small>{division === 'drive' ? 'DRIVE DATE' : 'APPLICATION DUE DATE'}</small><strong>{tileDate ? prettyDate(tileDate) : 'Not provided'}</strong></span>
            <span className="tracker-tile-company"><span className="tracker-opening-mark"><Buildings size={19} /></span><span><small>{group.jobId || 'Job ID unavailable'}</small><strong>{group.company}</strong><em>{group.position || 'Position not recorded'}</em></span></span>
            <span className="tracker-tile-footer"><span><Users size={15} /> {group.records.length} {division === 'drive' ? (group.records.length === 1 ? 'registration' : 'registrations') : (group.records.length === 1 ? 'applicant' : 'applicants')}</span><span>{division === 'drive' ? 'View registrations' : 'View applicants'} <ArrowRight size={15} /></span></span>
          </motion.button>;
        })}</div> : <div className="tracker-opening-list">
          {visibleGroups.filter(group => !['application', 'drive'].includes(division) || !selectedOpeningKey || group.key === selectedOpeningKey).map((group, groupIndex) => <motion.section layout key={group.key} className={`tracker-opening-group origin-${group.originType}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(groupIndex * .025, .16), duration: .2 }}>
            <header className="tracker-opening-header">{['application', 'drive'].includes(division) && <button type="button" className="tracker-back-openings" onClick={() => setSelectedOpeningKey('')}><CaretRight size={15} /> {division === 'drive' ? 'All drives' : 'All openings'}</button>}<span className={`tracker-opening-mark ${group.originType}`}><Buildings size={19} /></span><div className="tracker-opening-copy"><span className="tracker-opening-kind">{group.originType === 'drive' ? 'PLACEMENT DRIVE' : group.originType === 'manual' ? 'MANUAL ADD' : 'JOB APPLICATION'}</span><h3>{group.company}</h3><p>{group.jobId && <code>{group.originType === 'manual' ? 'Manual Add' : group.jobId}</code>}{group.position && <span>{group.position}</span>}{group.lastDate && <span className="tracker-due-inline"><CalendarBlank size={13} /> Due {prettyDate(group.lastDate)}</span>}{group.driveDate && <span><CalendarBlank size={13} /> {prettyDate(group.driveDate)}</span>}{group.driveLocation && <span><MapPinLine size={13} /> {group.driveLocation}</span>}</p></div><div className="tracker-opening-count"><strong>{group.records.length}</strong><span>{group.records.length === 1 ? 'candidate' : 'candidates'}</span></div>{!['application', 'drive'].includes(division) && <button className="tracker-group-toggle" type="button" aria-label={`${collapsedGroups[group.key] ? 'Show' : 'Hide'} ${group.company} candidates`} aria-expanded={!collapsedGroups[group.key]} onClick={() => setCollapsedGroups(current => ({ ...current, [group.key]: !current[group.key] }))}>{collapsedGroups[group.key] ? <CaretRight size={17} weight="bold" /> : <CaretDown size={17} weight="bold" />}</button>}</header>
            {!collapsedGroups[group.key] && <motion.div className="tracker-opening-candidates" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: .2 }}>{group.records.length === 0 ? <div style={{ padding: '18px 12px', color: '#8295ac', fontSize: '.7rem' }}>No students have registered for this drive yet.</div> : <><div className="tracker-list-header"><span>STUDENT</span><span>APPLIED / INTERVIEW</span><span>STATUS &amp; UPDATE</span><span>ACTIONS</span></div>
              {group.records.map(record => {
                const edited = edits[record.recordKey] || {};
                const status = edited.status ?? record.status;
                const remarks = edited.remarks ?? record.remarks ?? '';
                const busy = Boolean(saving[record.recordKey]);
                return <article key={record.recordKey} className="tracker-record">
                  <div className="tracker-student-cell"><div className="tracker-avatar">{initials(record.name)}</div><div className="tracker-student-copy"><strong>{record.name || 'Student name missing'}</strong><span>{[record.roll, record.branch, record.course].filter(Boolean).join(' · ') || 'Branch and course not recorded'}</span><div className="tracker-tags"><span className={`${record.originType}-tag`}>{record.originType === 'drive' ? 'DRIVE REGISTRATION' : record.originType === 'manual' ? 'MANUAL ADDITION' : 'JOB APPLICATION · JOB ID'}</span></div><div className="tracker-quicklinks">{record.phone && <a href={`https://wa.me/91${String(record.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer" title="Open WhatsApp"><WhatsappLogo size={14} weight="fill" /> Chat</a>}{record.email && <a href={`mailto:${record.email}`} title="Email student"><EnvelopeSimple size={14} /> Email</a>}{record.resume && <a href={getDrivePdf(record.resume)} target="_blank" rel="noreferrer" title="Open resume"><FilePdf size={14} weight="fill" /> Resume</a>}{(!record.email || !record.phone || !record.resume) && <span className="tracker-incomplete-pill">Missing: {[!record.email && 'email', !record.phone && 'phone', !record.resume && 'resume'].filter(Boolean).join(', ')}</span>}</div></div></div>
                  <div className="tracker-interview-cell"><span className="tracker-applied-date">{prettyDate(record.appliedAt)}</span>{isInterview(record.status) ? <button type="button" className="tracker-interview-summary" onClick={() => setDetailsRecord(record)}><CalendarBlank size={15} /><span>{record.interviewDate ? prettyDate(record.interviewDate) : 'Interview details missing'}{record.interviewTime ? ` · ${formatPortalTime(record.interviewTime)}` : ''}</span><ArrowRight size={14} /></button> : <span className="tracker-source-caption">{record.sourceType === 'drive' ? `Drive · ${record.driveId || 'registered'}` : record.originType === 'manual' ? 'Manual Add' : `Applied · ${record.jobId || 'opening'}`}</span>}</div>
                  <div className="tracker-status-cell"><div className="tracker-status-line"><select aria-label={`Update status for ${record.name}`} className={`tracker-status-select tone-${getStatusTone(status)}`} value={status} onChange={event => { const next = event.target.value; setEdit(record, 'status', next); if (next !== record.status) { setEdit(record, 'branchManagerCcBranch', record.branch || ''); setEdit(record, 'selectedCcEmails', []); fetchInterviewCcOptions(record.branch).then(({ recipients }) => setInterviewCcOptions(recipients)).catch(() => setInterviewCcOptions([])); } if (isInterview(next)) openSchedule(record, next); }}><option value={status}>{status}</option>{STATUS_OPTIONS.filter(option => option !== status).map(option => <option key={option} value={option}>{option}</option>)}</select><button type="button" className="tracker-history-link" onClick={() => setDetailsRecord(record)}>Timeline <ArrowRight size={13} /></button></div>{edits[record.recordKey]?.status && edits[record.recordKey].status !== record.status && !isInterview(edits[record.recordKey].status) && <><label className="tracker-cc-branch-inline">Branch manager CC<select value={edits[record.recordKey].branchManagerCcBranch || ''} onChange={event => setEdit(record, 'branchManagerCcBranch', event.target.value)}><option value="">No branch manager CC</option>{placementBranches.map(option => <option key={option.branch} value={option.branch}>{option.branch}</option>)}</select></label><div className="tracker-status-cc"><strong>Additional CC recipients</strong>{interviewCcOptions.length ? interviewCcOptions.filter(option => !/branch manager/i.test(option.role)).map(option => <label key={option.email}><input type="checkbox" checked={(edits[record.recordKey]?.selectedCcEmails || []).includes(option.email)} onChange={event => { const selected = edits[record.recordKey]?.selectedCcEmails || []; setEdit(record, 'selectedCcEmails', event.target.checked ? [...selected, option.email] : selected.filter(email => email !== option.email)); }} /><span>{option.name} <small>{option.email}</small></span></label>) : <small>Staff CC options could not be loaded yet.</small>}</div></>}<textarea rows={2} value={remarks} onChange={event => setEdit(record, 'remarks', event.target.value)} placeholder="Add an internal remark…" aria-label={`Remarks for ${record.name}`} /></div>
                  <div className="tracker-actions">{record.phone && <a className="tracker-icon-action call" href={callHref(record.phone)} title={`Call ${record.name}`}><Phone size={16} /><span>Call</span></a>}<button type="button" className="tracker-icon-action schedule" onClick={() => openSchedule(record)} title={isInterview(record.status) ? 'Edit interview schedule' : 'Schedule interview'}><CalendarBlank size={16} /><span>{isInterview(record.status) ? 'Reschedule' : 'Schedule'}</span></button><button type="button" className="tracker-icon-action mail" onClick={() => openEmail(record)} title="Compose email to student"><EnvelopeSimple size={16} /><span>Email</span></button><button type="button" className="tracker-save-action" disabled={busy} onClick={() => saveRecord(record)}>{busy ? <CircleNotch className="ph-spin" size={17} /> : <FloppyDisk size={16} />}{busy ? 'Saving' : 'Save'}</button><button type="button" className="tracker-mobile-details" onClick={() => setDetailsRecord(record)}>Details</button></div>
                </article>;
              })}</>}
            </motion.div>}
          </motion.section>)}
        </div>}
      </section>
    </main>

    <InternationalPlacementPrompt
      open={Boolean(internationalPrompt)}
      studentName={internationalPrompt?.record?.name}
      onCancel={() => setInternationalPrompt(null)}
      onChoose={choice => {
        const pending = internationalPrompt;
        setInternationalPrompt(null);
        if (pending) void saveRecord(pending.record, { ...pending.extra, isInternationalPlacement: choice });
      }}
    />

    {typeof document !== 'undefined' && createPortal(<AnimatePresence>
      {interviewTarget && <motion.div className="tracker-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={event => { if (event.currentTarget === event.target) closeSchedule(); }}><motion.form className="tracker-modal" onSubmit={event => { event.preventDefault(); if (!interviewTarget.interviewDate || !interviewTarget.interviewTime || !interviewTarget.interviewVenue.trim()) return; saveRecord(interviewTarget.record, { status: 'Interview Scheduled', interviewDate: interviewTarget.interviewDate, interviewTime: interviewTarget.interviewTime, interviewVenue: interviewTarget.interviewVenue, selectedCcEmails: interviewTarget.selectedCcEmails, branchManagerCcBranch: interviewTarget.branchManagerCcBranch }); }} initial={{ opacity: 0, y: 16, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .985 }}>
        <header><div><span>INTERVIEW COORDINATION</span><h2>{isInterview(interviewTarget.previousStatus) ? 'Update interview' : 'Schedule interview'}</h2><p>{interviewTarget.record.name} · {interviewTarget.record.company}</p></div><button type="button" onClick={closeSchedule} aria-label="Close"><X size={19} /></button></header>
        <div className="tracker-modal-grid"><label>Interview date<DateInput required className="tracker-date-input" value={interviewTarget.interviewDate} onChange={event => setInterviewTarget({ ...interviewTarget, interviewDate: event.target.value })} /></label><label>Interview time<input required type="time" step="1" value={interviewTarget.interviewTime} onChange={event => setInterviewTarget({ ...interviewTarget, interviewTime: event.target.value })} /></label><label className="wide-field">Venue or online meeting link<input required value={interviewTarget.interviewVenue} onChange={event => setInterviewTarget({ ...interviewTarget, interviewVenue: event.target.value })} placeholder="Branch address or meeting link" /></label></div>
        <div className="tracker-interview-cc"><strong>CC recipients</strong><span>Choose a branch to CC its manager. You can also add other placement staff.</span><label className="tracker-cc-branch">Branch manager<select value={interviewTarget.branchManagerCcBranch} onChange={event => selectInterviewCcBranch(event.target.value)}><option value="">No branch manager CC</option>{placementBranches.map(option => <option key={option.branch} value={option.branch}>{option.branch}</option>)}</select></label>{interviewCcLoading ? <small>Loading branch contacts…</small> : interviewTarget.branchManagerCcBranch ? <small>{interviewCcManagerEmail ? `Branch manager will be CC’d: ${interviewCcManagerEmail}` : 'No active branch manager email was found for this branch.'}</small> : null}{interviewCcOptions.filter(option => !/branch manager/i.test(option.role)).length ? <div>{interviewCcOptions.filter(option => !/branch manager/i.test(option.role)).map(option => <label key={option.email}><input type="checkbox" checked={interviewTarget.selectedCcEmails.includes(option.email)} onChange={event => setInterviewTarget(current => ({ ...current, selectedCcEmails: event.target.checked ? [...current.selectedCcEmails, option.email] : current.selectedCcEmails.filter(email => email !== option.email) }))} /><span><b>{option.name}</b><small>{option.role} · {option.email}</small></span></label>)}</div> : null}</div>
        <div className="tracker-modal-footer"><button type="button" className="tracker-secondary-button" onClick={closeSchedule}>Cancel</button><button type="submit" className="tracker-primary-action" disabled={Boolean(saving[interviewTarget.record.recordKey])}>{saving[interviewTarget.record.recordKey] ? <CircleNotch className="ph-spin" size={17} /> : <PaperPlaneTilt size={17} />} Save &amp; send invitation</button></div>
      </motion.form></motion.div>}

      {directOpen && <motion.div className="tracker-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={event => { if (event.currentTarget === event.target && !directSaving) setDirectOpen(false); }}><motion.form className="tracker-modal tracker-direct-modal" onSubmit={submitDirectInterview} initial={{ opacity: 0, y: 16, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .985 }}>
        <header><div><span>MANUAL ADD</span><h2>Add a manual interview record</h2><p>This creates a manually entered interview referral. It appears only in the Manual Add section and is saved with a Manual Add source label.</p></div><button type="button" onClick={() => !directSaving && setDirectOpen(false)} aria-label="Close"><X size={19} /></button></header>
        <div className="tracker-modal-grid">
          <label>Candidate name<input required value={directForm.candidateName} onChange={event => setDirectForm({ ...directForm, candidateName: event.target.value })} placeholder="Full name" /></label>
          <label>Candidate email <small>Used for interview invitation</small><input required type="email" value={directForm.candidateEmail} onChange={event => directStudentLookup.onEmailChange(event.target.value)} placeholder="candidate@example.com" /></label>
          <label>Phone <small>Optional</small><input type="tel" value={directForm.candidatePhone} onChange={event => directStudentLookup.onPhoneChange(event.target.value)} placeholder="Contact number" /></label>
          <label>Roll number <small>Optional</small><input value={directForm.candidateRoll} onChange={event => setDirectForm({ ...directForm, candidateRoll: event.target.value })} placeholder="If available" /></label>
          <label>Branch <small>Branch manager CC is selected below</small><select value={directForm.candidateBranch} onChange={event => selectDirectCcBranch(event.target.value)}><option value="">Choose branch…</option>{placementBranches.map(option => <option key={option.branch} value={option.branch}>{option.branch}</option>)}</select></label>
          <label>Course <small>Optional</small><input value={directForm.candidateCourse} onChange={event => setDirectForm({ ...directForm, candidateCourse: event.target.value })} placeholder="Course" /></label>
          <label className="wide-field">Resume link <small>Optional</small><input type="url" value={directForm.candidateResume} onChange={event => setDirectForm({ ...directForm, candidateResume: event.target.value })} placeholder="https://..." /></label>
          <label>Company<input required value={directForm.company} onChange={event => setDirectForm({ ...directForm, company: event.target.value })} placeholder="Company name" /></label>
          <label>Position<input required value={directForm.position} onChange={event => setDirectForm({ ...directForm, position: event.target.value })} placeholder="Job title" /></label>
          <label>Interview date<DateInput required className="tracker-date-input" value={directForm.interviewDate} onChange={event => setDirectForm({ ...directForm, interviewDate: event.target.value })} /></label>
          <label>Interview time<input required type="time" step="1" value={directForm.interviewTime} onChange={event => setDirectForm({ ...directForm, interviewTime: event.target.value })} /></label>
          <label className="wide-field">Venue or online meeting link<input required value={directForm.interviewVenue} onChange={event => setDirectForm({ ...directForm, interviewVenue: event.target.value })} placeholder="Branch address or meeting link" /></label>
          <div className="wide-field tracker-interview-cc"><strong>CC recipients</strong><span>The selected branch manager will be copied on the invitation.</span>{directCcLoading ? <small>Loading branch contacts…</small> : directCcManagerEmail ? <small>Branch manager: {directCcManagerEmail}</small> : directForm.candidateBranch ? <small>No active branch manager email was found for this branch.</small> : <small>Choose a branch to load its manager.</small>}{directCcOptions.filter(option => !/branch manager/i.test(option.role)).length > 0 && <div>{directCcOptions.filter(option => !/branch manager/i.test(option.role)).map(option => <label key={option.email}><input type="checkbox" checked={directForm.selectedCcEmails.includes(option.email)} onChange={event => setDirectForm(current => ({ ...current, selectedCcEmails: event.target.checked ? [...current.selectedCcEmails, option.email] : current.selectedCcEmails.filter(email => email !== option.email) }))} /><span><b>{option.name}</b><small>{option.role} · {option.email}</small></span></label>)}</div>}</div>
          <label className="wide-field">Remarks<textarea rows={3} value={directForm.remarks} onChange={event => setDirectForm({ ...directForm, remarks: event.target.value })} placeholder="Optional context for the placement team" /></label>
        </div>
        <StudentLookupStatus lookup={directStudentLookup.lookup} onSelect={directStudentLookup.selectStudent} />
        <div className="tracker-modal-footer"><button type="button" className="tracker-secondary-button" disabled={directSaving} onClick={() => setDirectOpen(false)}>Cancel</button><button type="submit" className="tracker-primary-action" disabled={directSaving || !directForm.candidateName.trim()}>{directSaving ? <CircleNotch className="ph-spin" size={17} /> : <PaperPlaneTilt size={17} />} Add manual record &amp; send invitation</button></div>
      </motion.form></motion.div>}

      {emailTarget && <motion.div className="tracker-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={event => { if (event.currentTarget === event.target && !emailSaving) setEmailTarget(null); }}><motion.form className="tracker-modal" onSubmit={submitEmail} initial={{ opacity: 0, y: 16, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .985 }}>
        <header><div><span>STUDENT COMMUNICATION</span><h2>Compose an email</h2><p>To {emailTarget.name} · {emailTarget.email || 'Email is read from the student register'}</p></div><button type="button" onClick={() => setEmailTarget(null)} aria-label="Close"><X size={19} /></button></header>
        <div className="tracker-compose-fields"><label>Subject<input required value={emailForm.subject} onChange={event => setEmailForm({ ...emailForm, subject: event.target.value })} /></label><label>Message<textarea required rows={9} value={emailForm.message} onChange={event => setEmailForm({ ...emailForm, message: event.target.value })} /></label><label>CC branch manager<select value={emailCcBranch} onChange={event => selectEmailCcBranch(event.target.value)}><option value="">No branch manager CC</option>{placementBranches.map(option => <option key={option.branch} value={option.branch}>{option.branch}</option>)}</select><small>{emailCcManagerEmail ? `CC: ${emailCcManagerEmail}` : emailCcBranch ? 'No active branch manager email was found for this branch.' : 'Select a branch to add its manager to CC.'}</small></label><div className="tracker-email-cc"><strong>Additional CC recipients</strong>{emailCcOptions.filter(option => !/branch manager/i.test(option.role)).length ? emailCcOptions.filter(option => !/branch manager/i.test(option.role)).map(option => <label key={option.email}><input type="checkbox" checked={emailSelectedCcEmails.includes(option.email)} onChange={event => setEmailSelectedCcEmails(current => event.target.checked ? [...current, option.email] : current.filter(email => email !== option.email))} /><span>{option.name} <small>{option.role} · {option.email}</small></span></label>) : <small>Select a branch to load all active staff from the MySQL User directory.</small>}</div><small>The message is sent to the student email on file and recorded in the portal mail log.</small></div>
        <div className="tracker-modal-footer"><button type="button" className="tracker-secondary-button" disabled={emailSaving} onClick={() => setEmailTarget(null)}>Cancel</button><button type="submit" className="tracker-primary-action" disabled={emailSaving}>{emailSaving ? <CircleNotch className="ph-spin" size={17} /> : <PaperPlaneTilt size={17} />} Send email</button></div>
      </motion.form></motion.div>}

      {detailsRecord && <motion.div className="tracker-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={event => { if (event.currentTarget === event.target) setDetailsRecord(null); }}><motion.section className="tracker-modal tracker-details-modal" role="dialog" aria-modal="true" aria-labelledby="tracker-details-title" initial={{ opacity: 0, y: 16, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .985 }}>
         <header><div><span>{detailsRecord.originType === 'manual' ? 'MANUAL ADD' : detailsRecord.sourceType === 'drive' ? 'PLACEMENT DRIVE' : 'JOB APPLICATION'}</span><h2 id="tracker-details-title">{detailsRecord.name}</h2><p>{detailsRecord.company} · {detailsRecord.position}</p></div><button type="button" onClick={() => setDetailsRecord(null)} aria-label="Close"><X size={19} /></button></header>
         <div className="tracker-detail-summary"><span className={`tracker-source-pill ${detailsRecord.originType === 'manual' ? 'manual' : detailsRecord.sourceType}`}>{detailsRecord.originType === 'manual' ? 'Manual addition' : detailsRecord.sourceType === 'drive' ? 'Drive registration' : 'Job application'}</span><span className={`tracker-detail-status tone-${getStatusTone(detailsRecord.status)}`}>{detailsRecord.status}</span><span>{[detailsRecord.roll, detailsRecord.branch, detailsRecord.course].filter(Boolean).join(' · ')}</span></div>
        {isInterview(detailsRecord.status) && <div className="tracker-interview-grid"><div><span><CalendarBlank size={15} /> DATE</span><strong>{detailsRecord.interviewDate ? prettyDate(detailsRecord.interviewDate) : 'Not recorded'}</strong></div><div><span><Clock size={15} /> TIME</span><strong>{formatPortalTime(detailsRecord.interviewTime, 'Not recorded')}</strong></div><div className="wide-field"><span><MapPinLine size={15} /> VENUE / LINK</span><strong>{detailsRecord.interviewVenue || 'Not recorded'}</strong></div></div>}
        <section className="tracker-detail-remarks"><h3>Current remarks</h3><p>{detailsRecord.remarks || 'No remarks have been added.'}</p></section>
        <section className="tracker-timeline"><h3>Status timeline <small>{(detailsRecord.statusHistory || []).length}</small></h3>{(detailsRecord.statusHistory || []).length ? <ol>{[...detailsRecord.statusHistory].reverse().map((item, index) => <li key={`${item.changedAt || 'step'}-${index}`}><i /><div><div className="tracker-timeline-heading"><strong>{item.status || 'Record updated'}</strong><time>{formatPortalDateTime(item.changedAt, '')}</time></div><span>{item.event || 'Status update'}{item.changedBy ? ` · ${item.changedBy}` : ''}</span>{item.interviewDate || item.interviewTime || item.interviewVenue ? <small><CalendarBlank size={13} /> {[item.interviewDate ? prettyDate(item.interviewDate) : '', item.interviewTime ? formatPortalTime(item.interviewTime, '') : '', item.interviewVenue].filter(Boolean).join(' · ')}</small> : null}{item.remarks ? <p>{item.remarks}</p> : null}</div></li>)}</ol> : <p className="tracker-empty-timeline">No saved status changes are available for this record yet. Changes made from now on will appear here.</p>}</section>
      </motion.section></motion.div>}
    </AnimatePresence>, document.body)}

    <style>{`
      .tracker-page{max-width:1510px;margin:0 auto;padding:0 0 48px;color:var(--text-main);--tracker-border:rgba(148,163,184,.14);--tracker-muted:#8393aa}
      .tracker-hero{position:relative;isolation:isolate;min-height:290px;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:clamp(24px,4vw,43px);border:1px solid rgba(103,232,249,.15);border-radius:29px;background:radial-gradient(ellipse at 11% 2%,rgba(8,145,178,.2),transparent 42%),radial-gradient(ellipse at 75% 110%,rgba(124,58,237,.18),transparent 38%),linear-gradient(125deg,#0b1729,#111a2d 53%,#121427);box-shadow:0 26px 70px rgba(2,8,23,.27)}
      .tracker-hero-copy{max-width:780px;position:relative;z-index:2}.tracker-eyebrow{display:flex;align-items:center;gap:9px;color:#8ea5c1;font-size:.64rem;font-weight:850;letter-spacing:.17em}.tracker-eyebrow i{height:13px;width:1px;margin:0 4px;background:rgba(148,163,184,.25)}.tracker-live-dot{width:7px;height:7px;border-radius:50%;background:#34d399;box-shadow:0 0 13px #34d399;animation:trackerPulse 1.8s infinite}.tracker-hero h1{margin:17px 0 0;color:#f5f9ff;font-size:clamp(2.4rem,5vw,4.15rem);line-height:.98;letter-spacing:-.075em}.tracker-hero h1 span{color:transparent;background:linear-gradient(92deg,#67e8f9,#a5b4fc 58%,#c4b5fd);background-clip:text;-webkit-background-clip:text}.tracker-hero p{max-width:650px;margin:14px 0 0;color:#a0b1c7;font-size:.94rem;line-height:1.65}.tracker-hero-actions{display:flex;align-items:center;flex-wrap:wrap;gap:17px;margin-top:22px}.tracker-hero-actions>span{display:flex;align-items:center;gap:6px;color:#8496ad;font-size:.7rem}.tracker-hero-actions>span svg{color:#a78bfa}.tracker-primary-action,.tracker-secondary-button{min-height:43px;display:inline-flex;align-items:center;justify-content:center;gap:9px;padding:0 15px;border:1px solid rgba(103,232,249,.28);border-radius:13px;background:linear-gradient(110deg,#0e7490,#4f46e5);box-shadow:0 8px 24px rgba(14,116,144,.2);color:#f8fafc;font-size:.76rem;font-weight:800;cursor:pointer;transition:transform .18s,filter .18s,box-shadow .18s}.tracker-primary-action:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.1);box-shadow:0 12px 27px rgba(14,116,144,.27)}.tracker-primary-action:disabled{opacity:.55;cursor:not-allowed}.tracker-secondary-button{border-color:var(--tracker-border);background:rgba(15,23,42,.8);box-shadow:none;color:#b9c6d7}.tracker-orbit{position:relative;width:204px;height:204px;flex:0 0 204px;margin-right:5%;display:grid;place-items:center;opacity:.82}.tracker-orbit-ring{position:absolute;inset:15px;border:1px solid rgba(103,232,249,.23);border-radius:50%;transform:rotate(22deg) scaleY(.63)}.ring-b{inset:-2px;border-color:rgba(196,181,253,.18);transform:rotate(-41deg) scaleY(.63)}.tracker-orbit-core{width:83px;height:83px;display:grid;place-items:center;border:1px solid rgba(125,211,252,.3);border-radius:26px;background:linear-gradient(145deg,rgba(14,165,233,.22),rgba(129,140,248,.14));color:#a5f3fc;box-shadow:0 0 60px rgba(34,211,238,.15);transform:rotate(-8deg)}.tracker-orbit>i,.tracker-orbit>b{position:absolute;width:11px;height:11px;border:2px solid #111b2d;border-radius:50%;background:#67e8f9;box-shadow:0 0 15px #67e8f9}.tracker-orbit>i{top:16px;left:68px}.tracker-orbit>b{right:7px;bottom:55px;background:#c4b5fd;box-shadow:0 0 15px #c4b5fd}
      .tracker-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px;margin:15px 0 25px}.tracker-kpi{position:relative;overflow:hidden;display:flex;flex-direction:column;min-height:120px;padding:16px;border:1px solid var(--tracker-border);border-radius:17px;background:linear-gradient(140deg,rgba(24,37,59,.93),rgba(13,21,36,.91));box-shadow:0 10px 26px rgba(2,8,23,.13)}.tracker-kpi::after{position:absolute;right:-35px;top:-48px;width:115px;height:115px;border-radius:50%;background:#38bdf8;opacity:.06;content:''}.tracker-kpi>span{display:flex;align-items:center;gap:7px;color:#91a5bf;font-size:.6rem;font-weight:850;letter-spacing:.1em}.tracker-kpi>span svg{color:#7dd3fc}.tracker-kpi strong{margin-top:9px;color:#f8fafc;font-size:1.8rem;line-height:1;letter-spacing:-.06em}.tracker-kpi small{margin-top:8px;color:#73869e;font-size:.66rem}.kpi-attention>span svg{color:#fbbf24}.kpi-interview>span svg{color:#a78bfa}.kpi-outcome>span svg{color:#34d399}
      .tracker-board{overflow:hidden;border:1px solid var(--tracker-border);border-radius:22px;background:linear-gradient(150deg,rgba(15,25,42,.93),rgba(10,17,30,.96));box-shadow:0 20px 52px rgba(2,8,23,.18)}.tracker-board-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;padding:22px 23px 17px}.tracker-section-label{color:#7192b2;font-size:.61rem;font-weight:850;letter-spacing:.16em}.tracker-board-heading h2{margin:5px 0 0;color:#eef5ff;font-size:1.25rem;letter-spacing:-.04em}.tracker-board-heading h2 small{margin-left:7px;color:#7c8fa8;font-size:.68rem;font-weight:600;letter-spacing:0}.tracker-board-tools{display:flex;align-items:center;gap:8px}.tracker-search,.tracker-month{height:41px;display:flex;align-items:center;gap:9px;padding:0 12px;border:1px solid var(--tracker-border);border-radius:12px;background:rgba(2,8,23,.26);color:#8196af}.tracker-search{width:min(330px,33vw)}.tracker-search input,.tracker-month input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#dfe9f6;font:inherit;font-size:.73rem}.tracker-search input::placeholder{color:#71839a}.tracker-month{width:155px}.tracker-month input{color-scheme:dark}.tracker-filter-row{display:flex;align-items:center;gap:5px;overflow:auto;padding:0 20px 13px;border-bottom:1px solid rgba(148,163,184,.1);scrollbar-width:thin}.tracker-filter-row>button{flex:0 0 auto;min-height:36px;display:flex;align-items:center;gap:8px;padding:0 11px;border:1px solid transparent;border-radius:10px;background:transparent;color:#8c9eb4;font-size:.68rem;font-weight:700;white-space:nowrap;cursor:pointer}.tracker-filter-row>button span{display:grid;min-width:20px;height:20px;place-items:center;border-radius:7px;background:rgba(148,163,184,.08);color:#98acc3;font-size:.61rem}.tracker-filter-row>button:hover{background:rgba(148,163,184,.07);color:#d5e1ef}.tracker-filter-row>button.active{border-color:rgba(103,232,249,.2);background:linear-gradient(105deg,rgba(14,165,233,.14),rgba(99,102,241,.12));color:#a5f3fc}.tracker-filter-row>button.active span{background:rgba(103,232,249,.13);color:#a5f3fc}.tracker-course-filter{height:33px;display:flex;align-items:center;gap:7px;margin-left:auto;padding:0 10px;border:1px solid var(--tracker-border);border-radius:10px;color:#7189a3}.tracker-course-filter select{max-width:180px;border:0;outline:0;background:transparent;color:#b8c8da;font-size:.67rem}.tracker-course-filter option{background:#101827;color:#e2e8f0}
      .tracker-notice,.tracker-load-warning{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:13px 20px 0;padding:11px 13px;border:1px solid rgba(52,211,153,.18);border-radius:12px;background:rgba(16,185,129,.07);color:#a7f3d0;font-size:.75rem}.tracker-notice>span,.tracker-load-warning{display:flex;align-items:center;gap:8px}.tracker-notice button,.tracker-load-warning button{border:0;background:transparent;color:inherit;font-size:.7rem;font-weight:800;cursor:pointer}.tracker-notice.warning{border-color:rgba(251,191,36,.22);background:rgba(245,158,11,.07);color:#fcd34d}.tracker-notice.error,.tracker-load-warning{border-color:rgba(248,113,113,.2);background:rgba(239,68,68,.07);color:#fda4af}.tracker-load-warning{justify-content:flex-start}.tracker-load-warning button{margin-left:auto;text-decoration:underline}
      .tracker-list-header,.tracker-record{display:grid;grid-template-columns:minmax(250px,1.45fr) minmax(145px,.75fr) minmax(245px,1.25fr) minmax(195px,.9fr);gap:17px}.tracker-list-header{padding:13px 20px 9px;color:#69809b;font-size:.56rem;font-weight:850;letter-spacing:.12em}.tracker-list-header span:last-child{text-align:right}.tracker-record-list{padding:0 13px 14px}.tracker-record{align-items:center;margin-bottom:8px;padding:15px 12px;border:1px solid rgba(148,163,184,.1);border-radius:15px;background:linear-gradient(115deg,rgba(22,34,54,.79),rgba(13,21,35,.8));transition:border-color .17s,background .17s,transform .17s}.tracker-record:hover{transform:translateY(-1px);border-color:rgba(103,232,249,.2);background:linear-gradient(115deg,rgba(24,41,64,.89),rgba(15,25,42,.92))}.tracker-student-cell{display:flex;align-items:flex-start;gap:11px;min-width:0}.tracker-avatar{width:39px;height:39px;flex:0 0 39px;display:grid;place-items:center;border:1px solid rgba(103,232,249,.2);border-radius:13px;background:linear-gradient(145deg,rgba(14,165,233,.17),rgba(129,140,248,.17));color:#b9f3ff;font-size:.68rem;font-weight:850}.tracker-student-copy{min-width:0}.tracker-student-copy>strong{display:block;overflow:hidden;color:#e6eef9;font-size:.82rem;text-overflow:ellipsis;white-space:nowrap}.tracker-student-copy>span{display:block;overflow:hidden;margin-top:4px;color:#8598b0;font-size:.65rem;text-overflow:ellipsis;white-space:nowrap}.tracker-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.tracker-tags span,.tracker-source-pill{padding:3px 6px;border:1px solid rgba(148,163,184,.12);border-radius:6px;color:#8295ac;font-size:.5rem;font-weight:850;letter-spacing:.04em}.tracker-tags .application-tag,.tracker-source-pill.application{border-color:rgba(56,189,248,.2);background:rgba(56,189,248,.06);color:#7dd3fc}.tracker-tags .drive-tag,.tracker-source-pill.drive{border-color:rgba(167,139,250,.22);background:rgba(167,139,250,.07);color:#c4b5fd}.tracker-opportunity{display:flex;align-items:center;gap:5px;overflow:hidden;margin-top:8px;color:#92a4ba;font-size:.64rem;white-space:nowrap}.tracker-opportunity svg{flex:0 0 auto;color:#8b9bb0}.tracker-opportunity b{overflow:hidden;color:#b9c8d9;font-weight:700;text-overflow:ellipsis}.tracker-opportunity i{color:#536780;font-style:normal}.tracker-interview-cell{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-width:0}.tracker-applied-date{color:#d3deec;font-size:.72rem;font-weight:750}.tracker-source-caption{overflow:hidden;color:#71859e;font-size:.63rem;text-overflow:ellipsis;white-space:nowrap}.tracker-interview-summary{max-width:100%;display:flex;align-items:center;gap:6px;padding:6px 8px;border:1px solid rgba(167,139,250,.18);border-radius:9px;background:rgba(139,92,246,.08);color:#d2c4ff;font-size:.63rem;cursor:pointer}.tracker-interview-summary span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tracker-status-cell{min-width:0}.tracker-status-line{display:flex;align-items:center;justify-content:space-between;gap:7px}.tracker-status-select{max-width:calc(100% - 60px);min-height:31px;padding:0 8px;border:1px solid rgba(148,163,184,.16);border-radius:9px;background:#0b1220;color:#dce6f3;font-size:.65rem;cursor:pointer}.tracker-status-select option{background:#111b2d;color:#e2e8f0}.tracker-status-select.tone-success{border-color:rgba(52,211,153,.28);color:#6ee7b7}.tracker-status-select.tone-danger{border-color:rgba(248,113,113,.28);color:#fda4af}.tracker-status-select.tone-warning{border-color:rgba(251,191,36,.26);color:#fcd34d}.tracker-history-link{display:inline-flex;align-items:center;gap:3px;padding:4px 0;border:0;background:transparent;color:#78cde8;font-size:.61rem;font-weight:750;white-space:nowrap;cursor:pointer}.tracker-status-cell textarea{width:100%;min-height:46px;resize:vertical;margin-top:7px;padding:7px 9px;border:1px solid rgba(148,163,184,.1);border-radius:9px;outline:0;background:rgba(2,8,23,.29);color:#bdcada;font:inherit;font-size:.65rem;line-height:1.45}.tracker-status-cell textarea:focus,.tracker-modal input:focus,.tracker-modal textarea:focus,.tracker-search:focus-within{border-color:rgba(103,232,249,.42);box-shadow:0 0 0 3px rgba(34,211,238,.07)}.tracker-status-cell textarea::placeholder{color:#61738b}.tracker-actions{display:flex;justify-content:flex-end;align-items:center;flex-wrap:wrap;gap:5px}.tracker-icon-action,.tracker-save-action,.tracker-mobile-details{min-height:32px;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:0 8px;border:1px solid rgba(148,163,184,.13);border-radius:9px;background:rgba(15,23,42,.54);color:#9fb0c4;font-size:.62rem;font-weight:750;cursor:pointer;transition:border-color .16s,color .16s,background .16s}.tracker-icon-action.schedule:hover{border-color:rgba(167,139,250,.25);color:#c4b5fd}.tracker-icon-action.mail:hover{border-color:rgba(56,189,248,.25);color:#7dd3fc}.tracker-save-action{border-color:rgba(52,211,153,.22);background:rgba(16,185,129,.08);color:#6ee7b7}.tracker-save-action:disabled{opacity:.55;cursor:wait}.tracker-mobile-details{display:none}
      .tracker-state{min-height:230px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#7dd3fc;text-align:center}.tracker-state>div{width:48px;height:48px;display:grid;place-items:center;border:1px solid rgba(103,232,249,.19);border-radius:15px;background:rgba(14,165,233,.07)}.tracker-state strong{margin-top:5px;color:#dce8f6;font-size:.9rem}.tracker-state span{color:#8193aa;font-size:.72rem}
      .tracker-overlay{position:fixed;inset:0;z-index:10020;display:grid;place-items:center;padding:18px;background:rgba(2,6,15,.79);backdrop-filter:blur(12px)}.tracker-modal{width:min(580px,100%);max-height:min(91vh,920px);overflow:auto;padding:0 22px 20px;border:1px solid rgba(148,163,184,.18);border-radius:22px;background:radial-gradient(circle at 100% 0%,rgba(56,189,248,.08),transparent 31%),linear-gradient(155deg,#111c30,#0b1220);box-shadow:0 30px 85px rgba(0,0,0,.48);color:#e2e8f0}.tracker-modal>header{position:sticky;top:0;z-index:2;display:flex;justify-content:space-between;align-items:flex-start;gap:16px;padding:20px 0 15px;border-bottom:1px solid rgba(148,163,184,.11);background:linear-gradient(#111b2e 83%,rgba(17,27,46,.91))}.tracker-modal>header>div>span{color:#7dd3fc;font-size:.58rem;font-weight:850;letter-spacing:.16em}.tracker-modal>header h2{margin:6px 0 0;color:#f0f6ff;font-size:1.25rem;letter-spacing:-.04em}.tracker-modal>header p{margin:5px 0 0;color:#8698af;font-size:.69rem;line-height:1.5}.tracker-modal>header button{width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;border:1px solid rgba(148,163,184,.16);border-radius:10px;background:rgba(15,23,42,.7);color:#aab9ca;cursor:pointer}.tracker-modal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:17px}.tracker-modal label,.tracker-compose-fields label{display:flex;flex-direction:column;gap:6px;color:#92a5bd;font-size:.65rem;font-weight:750}.tracker-modal label small{color:#71839b;font-size:.58rem;font-weight:600}.tracker-modal input,.tracker-modal textarea,.tracker-compose-fields input,.tracker-compose-fields textarea{width:100%;min-width:0;min-height:40px;padding:9px 10px;border:1px solid rgba(148,163,184,.15);border-radius:10px;outline:0;background:rgba(2,8,23,.38);color:#dce7f4;font:inherit;font-size:.72rem;transition:border-color .17s,box-shadow .17s}.tracker-modal input[type=date],.tracker-modal input[type=time]{color-scheme:dark}.tracker-modal textarea,.tracker-compose-fields textarea{resize:vertical;line-height:1.55}.tracker-modal .wide-field{grid-column:1/-1}.tracker-modal-footer{display:flex;justify-content:flex-end;gap:8px;margin-top:19px;padding-top:15px;border-top:1px solid rgba(148,163,184,.11)}.tracker-modal-footer .tracker-primary-action{min-height:39px;font-size:.69rem}.tracker-student-picker{margin-top:15px}.tracker-student-picker>label{display:flex;flex-direction:column;gap:6px;color:#92a5bd;font-size:.65rem;font-weight:750}.tracker-student-options{max-height:155px;overflow:auto;display:grid;gap:5px;margin-top:7px}.tracker-student-options button{display:grid;grid-template-columns:30px minmax(100px,.75fr) minmax(130px,1fr);align-items:center;gap:8px;padding:7px;border:1px solid rgba(148,163,184,.09);border-radius:10px;background:rgba(15,23,42,.45);color:#dbe7f5;text-align:left;cursor:pointer}.tracker-student-options button:hover{border-color:rgba(103,232,249,.24);background:rgba(14,165,233,.07)}.tracker-student-options button>span{width:29px;height:29px;display:grid;place-items:center;border:1px solid rgba(103,232,249,.18);border-radius:9px;background:rgba(14,165,233,.08);color:#a5f3fc;font-size:.57rem;font-weight:850}.tracker-student-options strong{overflow:hidden;font-size:.68rem;text-overflow:ellipsis;white-space:nowrap}.tracker-student-options small{overflow:hidden;color:#7f93ab;font-size:.58rem;text-overflow:ellipsis;white-space:nowrap}.tracker-student-options p,.tracker-picker-state{display:flex;align-items:center;gap:7px;padding:10px;color:#8598af;font-size:.67rem}.tracker-selected-student{display:flex;align-items:center;gap:9px;margin-top:7px;padding:9px;border:1px solid rgba(52,211,153,.19);border-radius:11px;background:rgba(16,185,129,.06)}.tracker-selected-student>div:nth-child(2){display:grid;gap:3px}.tracker-selected-student strong{color:#e1ecf8;font-size:.72rem}.tracker-selected-student span{color:#8397ae;font-size:.61rem}.tracker-selected-student button{margin-left:auto;border:0;background:transparent;color:#8295ac;cursor:pointer}.tracker-compose-fields{display:grid;gap:13px;margin-top:17px}.tracker-compose-fields>small{color:#7589a2;font-size:.61rem}.tracker-detail-summary{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:15px 0;color:#8194ac;font-size:.65rem}.tracker-detail-status{padding:5px 8px;border:1px solid rgba(148,163,184,.16);border-radius:8px;background:rgba(15,23,42,.55);font-size:.64rem;font-weight:800}.tracker-detail-status.tone-success{color:#6ee7b7}.tracker-detail-status.tone-warning{color:#fcd34d}.tracker-detail-status.tone-danger{color:#fda4af}.tracker-interview-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:13px}.tracker-interview-grid>div{padding:11px;border:1px solid rgba(148,163,184,.12);border-radius:12px;background:rgba(30,41,59,.36)}.tracker-interview-grid span{display:flex;align-items:center;gap:6px;color:#8097b0;font-size:.57rem;font-weight:850;letter-spacing:.08em}.tracker-interview-grid strong{display:block;margin-top:7px;color:#e1eaf5;font-size:.76rem;line-height:1.5;overflow-wrap:anywhere}.tracker-detail-remarks,.tracker-timeline{margin-top:11px;padding:14px;border:1px solid rgba(148,163,184,.12);border-radius:13px;background:rgba(15,23,42,.44)}.tracker-detail-remarks h3,.tracker-timeline h3{margin:0 0 9px;color:#cbd8e8;font-size:.75rem}.tracker-detail-remarks p,.tracker-empty-timeline{margin:0;color:#abb9ca;font-size:.72rem;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.tracker-timeline h3{display:flex;align-items:center;gap:7px}.tracker-timeline h3 small{display:grid;min-width:20px;height:20px;place-items:center;border-radius:6px;background:rgba(103,232,249,.09);color:#7dd3fc;font-size:.59rem}.tracker-timeline ol{position:relative;display:grid;gap:0;margin:0;padding:0;list-style:none}.tracker-timeline ol::before{position:absolute;left:5px;top:9px;bottom:12px;width:1px;background:linear-gradient(#38bdf8,rgba(148,163,184,.1));content:''}.tracker-timeline li{position:relative;display:grid;grid-template-columns:12px 1fr;gap:10px;padding:7px 0 12px}.tracker-timeline li>i{z-index:1;width:11px;height:11px;margin-top:3px;border:2px solid #10192a;border-radius:50%;background:#38bdf8;box-shadow:0 0 0 1px rgba(56,189,248,.26)}.tracker-timeline-heading{display:flex;justify-content:space-between;gap:12px}.tracker-timeline-heading strong{color:#e6eef9;font-size:.71rem}.tracker-timeline-heading time{color:#71849c;font-size:.59rem;text-align:right}.tracker-timeline li>div>span,.tracker-timeline li>div>small{display:flex;align-items:center;gap:5px;margin-top:4px;color:#8396ad;font-size:.61rem}.tracker-timeline li>div>small{color:#7dd3fc}.tracker-timeline li p{margin:6px 0 0;color:#aab9ca;font-size:.67rem;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.tracker-empty-timeline{padding:8px;border:1px dashed rgba(148,163,184,.16);border-radius:9px;color:#8295ac;font-size:.66rem}
      .tracker-quicklinks{display:flex;gap:6px;margin-top:7px}.tracker-quicklinks a{display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border:1px solid rgba(148,163,184,.12);border-radius:7px;background:rgba(15,23,42,.3);color:#8fa2b9;font-size:.57rem;text-decoration:none}.tracker-quicklinks a:first-child{color:#6ee7b7}.tracker-quicklinks a:hover{border-color:rgba(103,232,249,.25);color:#a5f3fc}
      .tracker-opening-list{display:grid;gap:13px;padding:14px}.tracker-opening-group{overflow:hidden;border:1px solid rgba(148,163,184,.14);border-radius:18px;background:linear-gradient(145deg,rgba(17,29,49,.92),rgba(11,18,32,.96));box-shadow:0 12px 30px rgba(2,8,23,.16)}.tracker-opening-header{display:flex;align-items:center;gap:13px;padding:15px 17px;border-bottom:1px solid rgba(148,163,184,.1);background:radial-gradient(ellipse at 0 0,rgba(34,211,238,.07),transparent 55%),rgba(15,23,42,.3)}.tracker-opening-mark{width:40px;height:40px;flex:0 0 40px;display:grid;place-items:center;border:1px solid rgba(56,189,248,.2);border-radius:13px;background:rgba(14,165,233,.09);color:#7dd3fc}.tracker-opening-mark.drive{border-color:rgba(167,139,250,.22);background:rgba(139,92,246,.09);color:#c4b5fd}.tracker-opening-copy{min-width:0;flex:1}.tracker-opening-kind{color:#7189a5;font-size:.52rem;font-weight:900;letter-spacing:.14em}.tracker-opening-copy h3{overflow:hidden;margin:3px 0;color:#edf5ff;font-size:.94rem;letter-spacing:-.025em;text-overflow:ellipsis;white-space:nowrap}.tracker-opening-copy p{display:flex;align-items:center;flex-wrap:wrap;gap:7px 12px;margin:0;color:#8da0b7;font-size:.62rem}.tracker-opening-copy p span{display:inline-flex;align-items:center;gap:4px}.tracker-opening-copy code{padding:3px 6px;border:1px solid rgba(125,211,252,.15);border-radius:6px;background:rgba(14,165,233,.06);color:#9ddcf2;font:inherit;font-size:.57rem}.tracker-opening-count{min-width:58px;display:grid;justify-items:end}.tracker-opening-count strong{color:#e3f5ff;font-size:1.2rem;line-height:1}.tracker-opening-count span{margin-top:4px;color:#70839a;font-size:.55rem}.tracker-opening-candidates{padding:0 10px 8px}.tracker-opening-candidates .tracker-list-header{padding:12px 11px 8px}.tracker-opening-candidates .tracker-record{margin-bottom:7px;padding:12px 10px}.tracker-opening-candidates .tracker-student-cell{align-items:center}.tracker-opening-candidates .tracker-tags{margin-top:5px}.tracker-opening-candidates .tracker-quicklinks{margin-top:5px}.tracker-icon-action.call:hover{border-color:rgba(52,211,153,.28);color:#6ee7b7}.tracker-quicklinks a:first-child{color:#6ee7b7}
      .tracker-opening-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px;padding:14px}.tracker-tiles-intro{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 2px 5px;color:#91a2b8}.tracker-tiles-intro>div{display:grid;gap:4px}.tracker-tiles-intro strong{color:#eaf3ff;font-size:.82rem}.tracker-tiles-intro span{font-size:.63rem}.tracker-tiles-intro>span{padding:6px 9px;border:1px solid rgba(103,232,249,.15);border-radius:999px;color:#a5f3fc;font-size:.6rem}.tracker-opening-tile{min-width:0;display:grid;gap:13px;padding:14px;border:1px solid rgba(103,232,249,.14);border-radius:15px;background:linear-gradient(145deg,rgba(17,29,49,.96),rgba(11,18,32,.98));color:inherit;text-align:left;cursor:pointer;transition:transform .16s,border-color .16s,box-shadow .16s}.tracker-opening-tile:hover{transform:translateY(-2px);border-color:rgba(103,232,249,.42);box-shadow:0 12px 28px rgba(2,8,23,.28)}.tracker-tile-due{display:grid;gap:4px;padding:9px 10px;border:1px solid rgba(251,191,36,.23);border-radius:10px;background:rgba(245,158,11,.08)}.tracker-tile-due.overdue{border-color:rgba(248,113,113,.35);background:rgba(239,68,68,.1)}.tracker-tile-due small,.tracker-tile-company small{color:#8ba0b9;font-size:.53rem;font-weight:850;letter-spacing:.09em}.tracker-tile-due strong{color:#fcd34d;font-size:.73rem}.tracker-tile-due.overdue strong{color:#fca5a5}.tracker-tile-company{display:flex;align-items:center;gap:10px;min-width:0}.tracker-tile-company>span:last-child{display:grid;gap:4px;min-width:0}.tracker-tile-company strong{overflow:hidden;color:#eff6ff;font-size:.83rem;text-overflow:ellipsis;white-space:nowrap}.tracker-tile-company em{overflow:hidden;color:#8da0b7;font-size:.61rem;font-style:normal;text-overflow:ellipsis;white-space:nowrap}.tracker-tile-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid rgba(148,163,184,.11);color:#91a5bd;font-size:.6rem}.tracker-tile-footer>span{display:inline-flex;align-items:center;gap:5px}.tracker-tile-footer>span:first-child{color:#67e8f9}.tracker-tile-footer>span:last-child{color:#c4b5fd}.tracker-back-openings{display:inline-flex;align-items:center;gap:3px;padding:7px 9px;border:1px solid rgba(103,232,249,.18);border-radius:9px;background:rgba(14,165,233,.07);color:#a5f3fc;font-size:.59rem;font-weight:800;cursor:pointer}.tracker-back-openings svg{transform:rotate(180deg)}.tracker-due-inline{color:#fcd34d!important}
      .tracker-interview-cc{display:grid;gap:7px;padding:13px;border:1px solid rgba(56,189,248,.18);border-radius:13px;background:linear-gradient(130deg,rgba(14,165,233,.06),rgba(15,23,42,.3))}.tracker-interview-cc>strong{color:#e5eef9;font-size:.74rem}.tracker-interview-cc>span,.tracker-interview-cc>small{color:#8da0b7;font-size:.64rem}.tracker-interview-cc>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:7px;margin-top:3px}.tracker-interview-cc label{display:flex;align-items:flex-start;gap:8px;padding:9px;border:1px solid rgba(148,163,184,.13);border-radius:9px;background:rgba(2,8,23,.2);cursor:pointer}.tracker-interview-cc label input{margin:3px 0 0;accent-color:#22d3ee}.tracker-interview-cc label span{display:grid;gap:3px;min-width:0}.tracker-interview-cc label b{color:#dce9f6;font-size:.66rem}.tracker-interview-cc label small{color:#8194ab;font-size:.57rem;overflow-wrap:anywhere}
      .tracker-status-cc,.tracker-email-cc{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px;margin-top:7px;padding:9px;border:1px solid rgba(56,189,248,.16);border-radius:10px;background:rgba(8,18,33,.48)}.tracker-status-cc>strong,.tracker-email-cc>strong{grid-column:1/-1;color:#a5f3fc;font-size:.63rem}.tracker-status-cc>small,.tracker-email-cc>small{grid-column:1/-1;color:#93a4b8;font-size:.6rem}.tracker-status-cc label,.tracker-email-cc label{display:flex;align-items:flex-start;gap:7px;padding:7px;border:1px solid rgba(148,163,184,.12);border-radius:8px;background:rgba(2,8,23,.24);cursor:pointer;color:#dbe7f4;font-size:.61rem}.tracker-status-cc label input,.tracker-email-cc label input{margin:2px 0 0;accent-color:#22d3ee}.tracker-status-cc label span,.tracker-email-cc label span{display:grid;gap:2px;min-width:0}.tracker-status-cc label small,.tracker-email-cc label small{color:#90a2b8;font-size:.55rem;overflow-wrap:anywhere}
      @keyframes trackerPulse{0%,100%{opacity:1;box-shadow:0 0 13px #34d399}50%{opacity:.5;box-shadow:0 0 3px #34d399}}
      @media(max-width:1130px){.tracker-list-header,.tracker-record{grid-template-columns:minmax(230px,1.3fr) minmax(130px,.65fr) minmax(220px,1.15fr)}.tracker-list-header span:last-child{display:none}.tracker-actions{grid-column:1/-1;justify-content:flex-end;margin-top:-3px}.tracker-record{row-gap:10px}.tracker-orbit{margin-right:0}}
      @media(max-width:760px){.tracker-hero{min-height:auto;padding:23px 20px;border-radius:22px}.tracker-hero h1{font-size:2.8rem}.tracker-hero p{font-size:.8rem}.tracker-orbit{display:none}.tracker-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0 19px}.tracker-kpi{min-height:100px;padding:12px}.tracker-kpi>span{font-size:.54rem}.tracker-kpi strong{font-size:1.55rem}.tracker-kpi small{font-size:.58rem}.tracker-board{border-radius:17px}.tracker-board-heading{align-items:flex-start;flex-direction:column;padding:17px 15px 12px}.tracker-board-tools{width:100%}.tracker-search{width:auto;flex:1}.tracker-month{width:142px}.tracker-filter-row{padding:0 12px 10px}.tracker-course-filter{margin-left:0}.tracker-list-header{display:none}.tracker-record{grid-template-columns:minmax(0,1fr) auto;gap:11px;padding:13px}.tracker-student-cell{grid-column:1/-1}.tracker-interview-cell{grid-column:1}.tracker-status-cell{grid-column:1/-1}.tracker-actions{grid-column:1/-1;margin:0;justify-content:flex-start}.tracker-mobile-details{display:inline-flex}.tracker-icon-action,.tracker-save-action,.tracker-mobile-details{min-height:34px}.tracker-status-cell textarea{min-height:54px}.tracker-overlay{padding:8px}.tracker-modal{max-height:95vh;padding:0 16px 16px;border-radius:18px}.tracker-modal>header{padding-top:16px}.tracker-opening-list{padding:9px}.tracker-opening-header{align-items:flex-start;padding:12px}.tracker-opening-mark{width:34px;height:34px;flex-basis:34px}.tracker-opening-count{min-width:44px}.tracker-opening-copy p{gap:6px 9px}.tracker-opening-candidates{padding:0 7px 5px}}
      @media(max-width:430px){.tracker-hero h1{font-size:2.35rem}.tracker-eyebrow{font-size:.53rem;letter-spacing:.1em}.tracker-hero-actions{align-items:flex-start;flex-direction:column;gap:10px}.tracker-board-tools{align-items:stretch;flex-direction:column}.tracker-search,.tracker-month{width:100%;min-height:40px}.tracker-modal-grid{grid-template-columns:1fr}.tracker-modal .wide-field{grid-column:auto}.tracker-student-options button{grid-template-columns:29px minmax(0,1fr)}.tracker-student-options small{grid-column:2}.tracker-modal-footer{flex-wrap:wrap}.tracker-modal-footer>*{flex:1}.tracker-detail-summary{align-items:flex-start;flex-direction:column}.tracker-timeline-heading{flex-direction:column;gap:2px}}
      @media(prefers-reduced-motion:reduce){.tracker-live-dot{animation:none}.tracker-record,.tracker-primary-action{transition:none}}
      .tracker-origin-legend{display:flex;flex-wrap:wrap;gap:8px;margin:12px 20px 0}.tracker-origin-legend>span{display:inline-flex;align-items:center;gap:6px;padding:6px 9px;border:1px solid rgba(148,163,184,.12);border-radius:9px;color:#90a1b7;font-size:.59rem;font-weight:750}.tracker-origin-legend i{width:7px;height:7px;border-radius:50%;background:#38bdf8;box-shadow:0 0 9px currentColor}.tracker-origin-legend .origin-drive i{background:#a78bfa}.tracker-origin-legend .origin-manual i{background:#fb923c}.tracker-opening-group.origin-drive{border-color:rgba(167,139,250,.2)}.tracker-opening-group.origin-manual{border-color:rgba(251,146,60,.2)}.tracker-opening-mark.manual{border-color:rgba(251,146,60,.25);background:rgba(249,115,22,.1);color:#fdba74}.tracker-opening-group.origin-manual .tracker-opening-header{background:radial-gradient(ellipse at 0 0,rgba(249,115,22,.08),transparent 55%),rgba(15,23,42,.3)}.tracker-opening-group.origin-drive .tracker-opening-header{background:radial-gradient(ellipse at 0 0,rgba(139,92,246,.09),transparent 55%),rgba(15,23,42,.3)}.tracker-tags .manual-tag,.tracker-source-pill.manual{border-color:rgba(251,146,60,.25);background:rgba(249,115,22,.09);color:#fdba74}.tracker-group-toggle{width:34px;height:34px;flex:0 0 34px;display:grid;place-items:center;border:1px solid rgba(148,163,184,.15);border-radius:10px;background:rgba(2,8,23,.24);color:#9fb0c4;cursor:pointer;transition:background .17s,border-color .17s,color .17s}.tracker-group-toggle:hover{border-color:rgba(103,232,249,.3);background:rgba(14,165,233,.1);color:#a5f3fc}
      .tracker-sync{display:grid;justify-items:center;gap:4px;flex:0 0 auto}.tracker-sync>button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:38px;padding:0 12px;border:1px solid rgba(103,232,249,.19);border-radius:10px;background:rgba(8,145,178,.09);color:#a5f3fc;font:inherit;font-size:.68rem;font-weight:750;cursor:pointer}.tracker-sync>button:disabled{opacity:.6;cursor:wait}.tracker-sync>small{color:#74869d;font-size:.56rem}.tracker-data-alert{width:100%;display:flex;align-items:center;gap:12px;margin:0 0 16px;padding:12px 15px;border:1px solid rgba(251,191,36,.2);border-radius:13px;background:linear-gradient(100deg,rgba(120,76,10,.14),rgba(16,24,39,.62));color:#fcd34d;text-align:left;cursor:pointer}.tracker-data-alert>span{display:grid;gap:3px;flex:1}.tracker-data-alert strong{color:#fef3c7;font-size:.73rem}.tracker-data-alert small{color:#c4ad7b;font-size:.62rem}.tracker-incomplete-pill{display:inline-flex;align-items:center;padding:3px 6px;border:1px solid rgba(251,191,36,.18);border-radius:7px;background:rgba(120,76,10,.12);color:#fcd34d;font-size:.54rem;font-weight:700}.tracker-filter-row{overflow-x:auto}.tracker-filter-row>button{white-space:nowrap}@media(max-width:760px){.tracker-data-alert{align-items:flex-start}.tracker-sync{width:100%;display:flex;align-items:center;justify-content:space-between}.tracker-sync>small{font-size:.6rem}}
       .tracker-data-alert{cursor:default}.tracker-division-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:14px 20px 12px;border-bottom:1px solid rgba(148,163,184,.1)}.tracker-division-row>button{min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;border:1px solid rgba(148,163,184,.13);border-radius:12px;background:rgba(2,8,23,.2);color:#9aabc0;font-size:.73rem;font-weight:800;cursor:pointer;transition:background .17s,border-color .17s,color .17s}.tracker-division-row>button:hover{border-color:rgba(103,232,249,.22);background:rgba(14,165,233,.07);color:#d9e7f5}.tracker-division-row>button.active{border-color:rgba(103,232,249,.3);background:linear-gradient(105deg,rgba(14,165,233,.15),rgba(99,102,241,.13));color:#a5f3fc}.tracker-division-row>button span{display:grid;min-width:25px;height:24px;place-items:center;border-radius:8px;background:rgba(148,163,184,.09);color:#b5c4d7;font-size:.62rem}.tracker-division-row>button.active span{background:rgba(103,232,249,.14);color:#a5f3fc}
       @media(max-width:760px){.tracker-division-row{gap:5px;padding:12px}.tracker-division-row>button{min-height:43px;padding:0 9px;font-size:.63rem}.tracker-filter-row{padding:0 12px 10px}}
      .tracker-modal select,.tracker-compose-fields select{width:100%;min-height:40px;padding:9px 10px;border:1px solid rgba(148,163,184,.15);border-radius:10px;outline:0;background:#0b1220;color:#dce7f4;font:inherit;font-size:.72rem}.tracker-cc-branch{display:grid!important;gap:5px!important;padding:0!important;border:0!important;background:transparent!important;cursor:default!important}.tracker-cc-branch select{max-width:360px}.tracker-cc-branch-inline{display:grid;gap:4px;margin-top:7px;color:#83a0ba;font-size:.56rem}.tracker-cc-branch-inline select{width:100%;min-height:29px;padding:4px 7px;border:1px solid rgba(148,163,184,.15);border-radius:8px;background:#0b1220;color:#cbd8e8;font-size:.59rem}
    `}</style>
  </Layout>;
}
