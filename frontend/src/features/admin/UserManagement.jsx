import { useEffect, useState } from 'react';
import axios from 'axios';
import { createPortal } from 'react-dom';
import { 
  Users, UserPlus, Trash, PencilSimple, CircleNotch, WarningCircle, X, Prohibit, Camera, Eye, EyeSlash,
  CaretLeft, SquaresFour, List
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import SafeAvatar from '../../components/SafeAvatar';
import { PortalConfirmDialog, PortalToast } from '../../components/PortalFeedback';

const TILE_COLORS = ['#10b981', '#3b82f6', 'var(--accent-primary)', '#f59e0b', '#ec4899', '#0ea5e9', '#ef4444', '#f43f5e'];
const currentIndiaMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
const isTpoRole = role => /\b(tpo|placement officer)\b/i.test(String(role || ''));
const isCourseRestrictedRole = role => /regional technical head|territory technical head|\b(rth|tth)\b/i.test(String(role || ''));
const birthdayInputValue = value => {
  const clean = String(value || '').trim();
  const dayFirst = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dayFirst) return `${dayFirst[3]}-${dayFirst[2].padStart(2, '0')}-${dayFirst[1].padStart(2, '0')}`;
  const iso = clean.match(/^(\d{4}-\d{2}-\d{2})/);
  return iso ? iso[1] : '';
};
const birthdaySheetValue = value => {
  const iso = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : String(value || '').trim();
};

const ALL_BRANCHES = [
  "Trivandrum", "Attingal", "Kollam", "Calicut", "Kannur", "Perinthalmanna", 
  "Palakkad", "Kochi", "Kottayam", "Thrissur", "Coimbatore", "Trichy", 
  "Salem", "Madurai", "Tirunelveli", "Tambaram", "Anna Nagar", "Chennai", 
  "Bangalore", "Mysore", "Mangalore", "Pune", "Mumbai", "Ramwadi", 
  "Nagpur", "Kolkata", "Bhopal", "Ranchi", "Global"
];
const ALL_COURSES = [
  'BMS AND CCTV', 'Industrial Automation', 'Embedded and IoT',
  'Digital Marketing', 'Information technology (IT)', 'N/A'
];
const ROLE_CHOICES = ['TPO', 'Branch Asset Manager', 'Regional Technical Head', 'Territory Technical Head', 'Regional Manager', 'Territory Manager', 'Branch Manager', 'Technical Lead', 'TRAINER', 'Business Head', 'General Manager', 'Technical Head', 'Zonal Placement Head'];
const ACCESS_CHOICES = ['View Only', 'View & Edit', 'SUPER ADMIN'];
const accessChoiceValue = value => {
  const key = String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (key === 'superadmin') return 'SUPER_ADMIN';
  if (key === 'viewonly') return 'View Only';
  if (key === 'viewedit') return 'View & Edit';
  return String(value || 'View Only');
};
const courseValues = value => Array.isArray(value)
  ? value.map(item => String(item || '').trim()).filter(item => item && !['all courses', 'no course assigned'].includes(item.toLowerCase())).map(item => item.toLowerCase() === 'n/a' ? 'N/A' : item)
  : String(value || '').split(/[,;|\n]+/).map(item => item.trim()).filter(item => item && !['all courses', 'no course assigned'].includes(item.toLowerCase())).map(item => item.toLowerCase() === 'n/a' ? 'N/A' : item);
const hasCourse = (value, course) => courseValues(value).some(item => item.toLowerCase() === course.toLowerCase());

function StaffDirectoryDetails({ user }) {
  const fields = [
    ['User ID', user.directoryId], ['Employee ID', user.empId], ['Profile photo URL', user.profilePhoto], ['Department', user.department],
    ['LinkedIn', user.linkedIn], ['Birthday', user.birthday], ['Position', user.position], ['Description', user.description],
    ['Level', user.level], ['Reports to · User ID', user.reportsToUserId], ['Zone', user.zone],
    ['Region', user.region], ['Territory', user.territory], ['Sitting branch', user.sittingBranch],
    ['Assigned branches', user.assignedBranches], ['Assigned courses', user.course || 'All Courses'],
    ['Access type', user.access], ['Status', user.status], ['Mail eligible', user.mailEligible],
    ['Created at', user.createdAt], ['Updated at', user.updatedAt]
  ];
  return <details style={{ marginTop: 10, width: '100%', minWidth: 0, borderTop: '1px solid var(--card-border)', paddingTop: 8 }}>
    <summary style={{ cursor: 'pointer', color: 'var(--accent-primary)', fontSize: '.78rem', fontWeight: 750 }}>View staff directory details</summary>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 205px), 1fr))', gap: '11px 18px', marginTop: 12 }}>
      {fields.map(([label, value]) => {
        const cleanValue = String(value ?? '').trim();
        const isProfilePhoto = label === 'Profile photo URL' && /^https?:\/\//i.test(cleanValue);
        return <div key={label} style={{ minWidth: 0 }}>
          <small style={{ display: 'block', color: 'var(--text-muted)' }}>{label}</small>
          {isProfilePhoto
            ? <a href={cleanValue} target="_blank" rel="noreferrer" title={cleanValue} style={{ display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--accent-primary)', fontSize: '.78rem', marginTop: 3 }}>Open profile photo ↗</a>
            : <strong title={cleanValue} style={{ display: 'block', overflowWrap: 'anywhere', color: 'var(--text-main)', fontSize: '.78rem', lineHeight: 1.45, marginTop: 3, ...(label === 'Description' ? { display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}) }}>{cleanValue || '—'}</strong>}
        </div>;
      })}
    </div>
  </details>;
}

export default function UserManagement() {
  const tpoData = JSON.parse(localStorage.getItem('tpoData'));
  const [users, setUsers] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [userStatusScope, setUserStatusScope] = useState('active');
  
  const [selectedRole, setSelectedRole] = useState(null); 
  const [viewType, setViewType] = useState('list');
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [targetDisplayMonth, setTargetDisplayMonth] = useState(currentIndiaMonth());
  const [targetTouched, setTargetTouched] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoSaving, setPhotoSaving] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteWorking, setDeleteWorking] = useState(false);
  const [toast, setToast] = useState(null);

  // 🚨 SECURITY CHECK: IS THIS GIFTY?
  const isGifty = String(tpoData?.email || '').toLowerCase().includes('gifty');
  const isSuperAdmin = String(tpoData?.accessType || '').toLowerCase().replace(/[^a-z0-9]/g, '') === 'superadmin';
  
  const initialFormState = {
    userId: null, sheet: 'User', rowNumber: null, userName: '', email: '', contact: '', newPassword: '',
    directoryId: '', role: 'Regional Technical Head', course: [], sittingBranch: '',
    assignedBranches: [], access: 'View Only',
    empId: '', target: '', targetMonth: currentIndiaMonth(), profilePhoto: '',
    linkedIn: '', birthday: '', position: '', description: '', status: 'Active',
    department: '', level: '', reportsToUserId: '', zone: '', region: '', territory: '', mailEligible: 'NO',
    createdAt: '', updatedAt: ''
  };
  const [formData, setFormData] = useState(initialFormState);

  const fetchUsers = async (month = currentIndiaMonth()) => {
    setTargetDisplayMonth(month);
    setLoading(true);
    try {
      let res;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          res = await axios.get(`${API_BASE}/api/admin/users`, { params: { month }, timeout: 30000 });
          break;
        } catch (requestError) {
          const retryable = requestError.code === 'ERR_NETWORK' || !requestError.response || requestError.response.status >= 500;
          if (attempt > 0 || !retryable) throw requestError;
          await new Promise(resolve => window.setTimeout(resolve, 1200));
        }
      }
      if (res.data && res.data.success) {
        setUsers(res.data.users || []);
        if (Array.isArray(res.data.availableCourses)) setAvailableCourses(res.data.availableCourses);
        setLoadError('');
      } else {
        throw new Error(res.data?.message || 'The staff directory could not be loaded.');
      }
    } catch (err) {
      console.error("Failed to load users", err);
      const message = err.response?.data?.message || err.message;
      setLoadError(message === 'Network Error'
        ? 'The portal API could not be reached after retrying. Check that the backend is live and its CORS settings include this portal, then try again.'
        : message || 'The staff directory could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (!isModalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => { if (event.key === 'Escape' && !isSubmitting) setIsModalOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isModalOpen, isSubmitting]);

  useEffect(() => {
    if (!photoFile) { setPhotoPreview(''); return undefined; }
    const previewUrl = URL.createObjectURL(photoFile);
    setPhotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [photoFile]);

  useEffect(() => {
    const isTpoAccount = /tpo|placement officer/i.test(String(formData.role || ''));
    if (!isModalOpen || !isEditMode || !isTpoAccount || (!formData.userId && !formData.rowNumber) || !formData.targetMonth) return undefined;
    let active = true;
    axios.get(`${API_BASE}/api/admin/users`, { params: { month: formData.targetMonth } })
      .then(response => {
        if (!active || !response.data?.success) return;
        const match = (response.data.users || []).find(user => formData.userId
          ? user.userId === formData.userId
          : user.sheet === formData.sheet && Number(user.rowNumber) === Number(formData.rowNumber));
        setFormData(current => current.targetMonth === formData.targetMonth && current.target === ''
          ? { ...current, target: match?.target ?? '' }
          : current);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isModalOpen, isEditMode, formData.userId, formData.sheet, formData.rowNumber, formData.role, formData.targetMonth]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'target' || name === 'targetMonth') setTargetTouched(true);
    setFormData(current => ({ ...current, [name]: value, ...(name === 'targetMonth' ? { target: '' } : {}) }));
  };

  const toggleBranchSelection = (branch) => {
    setFormData(prev => {
      const isSelected = prev.assignedBranches.includes(branch);
      if (isSelected) {
        return { ...prev, assignedBranches: prev.assignedBranches.filter(b => b !== branch) };
      } else {
        return { ...prev, assignedBranches: [...prev.assignedBranches, branch] };
      }
    });
  };

  const toggleCourseSelection = course => setFormData(current => {
    const selected = courseValues(current.course);
    if (course.toLowerCase() === 'n/a') return { ...current, course: hasCourse(selected, 'N/A') ? [] : ['N/A'] };
    const withoutNotApplicable = selected.filter(item => item.toLowerCase() !== 'n/a');
    const existing = withoutNotApplicable.find(item => item.toLowerCase() === course.toLowerCase());
    return {
      ...current,
      course: existing ? withoutNotApplicable.filter(item => item.toLowerCase() !== course.toLowerCase()) : [...withoutNotApplicable, course]
    };
  });

  const openAddModal = () => {
    setFormData(initialFormState);
    setTargetTouched(false);
    setPhotoFile(null);
    setShowNewPassword(false);
    setIsEditMode(false);
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (user) => {
    setTargetTouched(false);
    setFormData({
      userId: user.userId || null,
      directoryId: user.directoryId || '',
      sheet: user.sheet,
      rowNumber: user.rowNumber,
      userName: user.userName,
      email: user.email,
      contact: user.contact,
      newPassword: '',
      role: user.role,
      course: courseValues(user.course),
      sittingBranch: user.sittingBranch,
      assignedBranches: user.assignedBranches ? user.assignedBranches.split(',').map(b => b.trim()) : [],
      access: accessChoiceValue(user.access),
      empId: user.empId || '', 
      target: user.target || '',
      targetMonth: user.targetMonth || targetDisplayMonth || currentIndiaMonth(),
      profilePhoto: user.profilePhoto || '',
      linkedIn: user.linkedIn || '',
      birthday: birthdayInputValue(user.birthday),
      position: user.position || '',
      description: user.description || '',
      status: /^inactive$/i.test(String(user.status || '')) ? 'Inactive' : 'Active',
      department: user.department || '',
      level: user.level || '',
      reportsToUserId: user.reportsToUserId || '',
      zone: user.zone || '',
      region: user.region || '',
      territory: user.territory || '',
      mailEligible: /^yes|true|1$/i.test(String(user.mailEligible || '')) ? 'YES' : 'NO',
      createdAt: user.createdAt || '',
      updatedAt: user.updatedAt || ''
    });
    setPhotoFile(null);
    setShowNewPassword(false);
    setIsEditMode(true);
    setError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    const selectedCourses = courseValues(formData.course);
    if (!isTpoRole(formData.role) && isCourseRestrictedRole(formData.role)
      && (!selectedCourses.length || selectedCourses.some(course => course.toLowerCase() === 'n/a'))) {
      setError('Select at least one assigned course for a Regional or Territory Technical Head. You can select more than one.');
      setIsSubmitting(false);
      return;
    }

    const payload = {
      ...formData,
      course: selectedCourses.join(', '),
      assignedBranches: formData.assignedBranches.join(', '),
      birthday: birthdaySheetValue(formData.birthday),
      targetChanged: isEditMode ? targetTouched : String(formData.target ?? '').trim() !== ''
    };

    try {
      const endpoint = isEditMode 
        ? `${API_BASE}/api/admin/users/update` 
        : `${API_BASE}/api/admin/users/add`;
        
      const res = await axios.post(endpoint, payload);
      if (res.data.success) {
        let photoWarning = '';
        let photoSaved = false;
        const photoTarget = isEditMode
          ? { userId: formData.userId, sheet: formData.sheet, rowNumber: formData.rowNumber }
          : res.data.user;
        if (photoFile && (photoTarget?.userId || (photoTarget?.sheet && photoTarget?.rowNumber))) {
          try {
            const photoResponse = await uploadAdminProfilePhoto(photoTarget, photoFile);
            photoSaved = Boolean(photoResponse.data?.photoUrl);
          } catch (photoError) {
            const reason = photoError.response?.data?.message || photoError.message || 'Please try again.';
            photoWarning = isEditMode
              ? `The other profile details were saved, but the photo was not saved: ${reason}`
              : `The account was created, but its photo was not saved: ${reason}`;
          }
        }
        if (isEditMode && photoWarning) {
          setError(photoWarning);
          setToast({ type: 'error', title: 'Details saved; photo not saved', message: photoWarning });
          fetchUsers(formData.targetMonth || currentIndiaMonth());
          return;
        }
        setIsModalOpen(false);
        setLoading(true);
        const targetMail = res.data.targetMail;
        const mailNeedsAttention = ['failed', 'review'].includes(targetMail?.status);
        const mailSent = targetMail?.status === 'sent';
        const mailQueued = targetMail?.status === 'queued';
        const targetMessage = targetMail?.message ? ` ${targetMail.message}` : '';
        setToast({
          type: photoWarning || mailNeedsAttention || targetMail ? 'info' : 'success',
          title: mailNeedsAttention ? 'Target saved; email needs attention' : mailSent ? 'Targets saved; team email sent' : mailQueued ? 'Targets saved; email queued' : isEditMode ? 'User updated' : 'User created',
          message: `${formData.userName} was ${isEditMode ? 'updated' : 'added'} successfully.${photoSaved ? ' Profile photo uploaded to Drive and saved.' : ''}${photoWarning}${targetMessage}`
        });
        fetchUsers(formData.targetMonth || currentIndiaMonth());
      }
    } catch (err) {
      const message = err.response?.data?.message || `Failed to ${isEditMode ? 'update' : 'add'} user.`;
      setError(message);
      setToast({ type: 'error', title: isEditMode ? 'User could not be updated' : 'User could not be created', message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = user => setDeleteTarget({ userId: user.userId, sheet: user.sheet, rowNumber: user.rowNumber, userName: user.userName });

  const uploadAdminProfilePhoto = async (account, file) => {
    const payload = new FormData();
    payload.append('photo', file);
    if (account.userId) payload.append('userId', account.userId);
    if (account.sheet) payload.append('sheet', account.sheet);
    if (account.rowNumber) payload.append('rowNumber', String(account.rowNumber));
    const response = await axios.post(`${API_BASE}/api/admin/users/profile-photo`, payload);
    if (!response.data?.success) throw new Error(response.data?.message || 'The profile photo could not be updated.');
    return response;
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleteWorking(true);
    try {
      const res = await axios.post(`${API_BASE}/api/admin/users/delete`, { userId: deleteTarget.userId, sheet: deleteTarget.sheet, rowNumber: deleteTarget.rowNumber });
      if (res.data.success) {
        if (deleteTarget.userId) {
          setUsers(current => current.map(user => user.userId === deleteTarget.userId ? { ...user, status: 'Inactive' } : user));
        } else {
          setUsers(current => current.filter(user => user.rowNumber !== deleteTarget.rowNumber || user.sheet !== deleteTarget.sheet));
        }
        setToast({ type: 'success', title: 'User deactivated', message: `${deleteTarget.userName || 'The user'} can no longer sign in.` });
        setDeleteTarget(null);
      } else throw new Error(res.data?.message || 'The user could not be removed.');
    } catch (deleteError) {
      setToast({ type: 'error', title: 'Could not remove user', message: deleteError.response?.data?.message || deleteError.message || 'Please try again.' });
    } finally {
      setDeleteWorking(false);
    }
  };

  const saveProfilePhoto = async (remove = false) => {
    if ((!formData.userId && (!formData.sheet || !formData.rowNumber)) || (!remove && !photoFile)) return;
    setPhotoSaving(true);
    try {
      let response;
      if (remove) {
        response = await axios.post(`${API_BASE}/api/admin/users/profile-photo`, { userId: formData.userId, sheet: formData.sheet, rowNumber: formData.rowNumber, remove: true });
      } else {
        response = await uploadAdminProfilePhoto(formData, photoFile);
      }
      if (!response.data?.success) throw new Error(response.data?.message || 'The profile photo could not be updated.');
      const profilePhoto = remove ? '' : response.data.photoUrl || '';
      setFormData(current => ({ ...current, profilePhoto }));
      setPhotoFile(null);
      setUsers(current => current.map(user => formData.userId
        ? user.userId === formData.userId ? { ...user, profilePhoto } : user
        : user.sheet === formData.sheet && Number(user.rowNumber) === Number(formData.rowNumber) ? { ...user, profilePhoto } : user));
      setToast({ type: 'success', title: remove ? 'Profile photo removed' : 'Profile photo updated', message: `${formData.userName}'s profile photo was ${remove ? 'removed' : 'saved'}.` });
    } catch (photoError) {
      setToast({ type: 'error', title: 'Profile photo could not be saved', message: photoError.response?.data?.message || photoError.message || 'Please try again.' });
    } finally {
      setPhotoSaving(false);
    }
  };

  const getDriveImage = (url) => {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
    return match ? `https://lh3.googleusercontent.com/d/${match[1]}` : url;
  };

  if (tpoData?.accessType !== 'superadmin') {
    return (
      <Layout>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', color: 'var(--text-muted)', textAlign: 'center' }}>
          <Prohibit size={64} color="#ef4444" weight="fill" style={{ marginBottom: '20px' }} />
          <h2>Access Denied</h2>
          <p>You do not have Super Admin privileges to view this page.</p>
        </div>
      </Layout>
    );
  }

  const validUsers = (users || []).filter(u => String(u.email || '').toLowerCase() !== String(tpoData.email).toLowerCase());

  const isInactiveUser = user => /^(inactive|disabled|suspended|terminated|left|revoked)$/i.test(String(user?.status || '').trim());
  const activeStaffUsers = validUsers.filter(user => !isInactiveUser(user));
  const inactiveStaffUsers = validUsers.filter(isInactiveUser);
  const visibleUsers = userStatusScope === 'inactive' ? inactiveStaffUsers : activeStaffUsers;
  const roleData = {};
  visibleUsers.forEach(u => {
    const r = u.role || 'Unassigned';
    roleData[r] = (roleData[r] || 0) + 1;
  });
  const roleList = Object.keys(roleData).sort();

  const activeUsers = selectedRole ? visibleUsers.filter(u => (u.role || 'Unassigned') === selectedRole) : [];
  const filteredUsers = activeUsers.filter(u => 
    String(u.userName || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
    String(u.email || '').toLowerCase().includes(searchQuery.toLowerCase())
  );
  const pageSize = 30;
  const pageCount = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pagedUsers = filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const branchOptions = [...new Set([...ALL_BRANCHES, ...formData.assignedBranches])];
  const courseOptions = [...new Map([...ALL_COURSES, ...availableCourses, ...courseValues(formData.course)].map(course => [course.toLowerCase(), course])).values()];
  const selectAllCourses = () => setFormData(current => ({ ...current, course: courseOptions.filter(course => course.toLowerCase() !== 'n/a') }));
  const clearCourseSelection = () => setFormData(current => ({ ...current, course: [] }));

  return (
    <Layout>
      <div className="page-container" style={{ padding: 0 }}>
        
        {!selectedRole ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '30px', flexWrap: 'wrap', gap: '15px' }}>
              <div>
                <h1 style={{ fontSize: '2rem', margin: '0 0 5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Users color="var(--accent-primary)" weight="fill" /> User Management
                </h1>
                <p style={{ color: 'var(--text-muted)', margin: 0 }}>Choose Active or Inactive, then select a position to manage those staff accounts.</p>
              </div>
              <button className="btn-action" onClick={openAddModal} style={{ width: 'auto', padding: '0.8rem 1.5rem' }}>
                <UserPlus size={20} weight="bold" /> Add New User
              </button>
            </div>

            <section aria-label="User account status" style={{ margin: '0 0 22px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                {[
                  { key: 'active', label: 'Active users', count: activeStaffUsers.length, color: '#10b981', hint: 'Can sign in and use the portal' },
                  { key: 'inactive', label: 'Inactive users', count: inactiveStaffUsers.length, color: '#f97373', hint: 'Sign-in and portal access blocked' },
                ].map(item => (
                  <button key={item.key} type="button" aria-pressed={userStatusScope === item.key}
                    onClick={() => { setUserStatusScope(item.key); setPage(1); }}
                    style={{ textAlign: 'left', padding: '18px 20px', borderRadius: 16, cursor: 'pointer', border: `1px solid ${userStatusScope === item.key ? item.color : 'var(--card-border)'}`, background: userStatusScope === item.key ? `linear-gradient(135deg, ${item.color}22, var(--card-bg))` : 'var(--card-bg)', color: 'var(--text-main)', boxShadow: userStatusScope === item.key ? `0 8px 24px ${item.color}18` : 'none', transition: 'border-color .18s ease, transform .18s ease' }}>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                      <strong style={{ fontSize: '1rem' }}>{item.label}</strong>
                      <strong style={{ color: item.color, fontSize: '1.5rem' }}>{item.count}</strong>
                    </span>
                    <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 7 }}>{item.hint}</small>
                  </button>
                ))}
              </div>
            </section>

            {loading && users.length === 0 ? (
              <div style={{ textAlign: 'center', marginTop: '3rem', color: 'var(--accent-primary)' }}><CircleNotch size={40} className="ph-spin" /><p>Fetching portal users...</p></div>
            ) : loadError && users.length === 0 ? (
              <div className="alert alert-error" role="alert" style={{ marginTop: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><span><WarningCircle size={20} /> {loadError}</span><button type="button" className="btn-secondary" onClick={() => void fetchUsers(targetDisplayMonth)} disabled={loading}>Retry</button></div>
            ) : roleList.length === 0 ? (
              <div style={{ display: 'grid', justifyItems: 'center', gap: 10, padding: '2rem', border: '1px solid var(--card-border)', borderRadius: 16, background: 'var(--card-bg)', textAlign: 'center' }}>
                <Users size={30} color="var(--accent-primary)" />
                <strong>No other staff profiles were returned.</strong>
                <span style={{ maxWidth: 560, color: 'var(--text-muted)', fontSize: '.82rem', lineHeight: 1.6 }}>Your current admin login is hidden from this directory. Staff shown here come from the portal’s Contact and User directories, so a blank result means those staff records have not reached the directory source used by this page.</span>
                <button type="button" className="btn-secondary" onClick={() => void fetchUsers(targetDisplayMonth)} disabled={loading}>Refresh directory</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '30px' }}>
                {roleList.map((role, index) => {
                  const color = TILE_COLORS[index % TILE_COLORS.length];
                  return (
                    <div 
                      key={role} 
                      onClick={() => { setSelectedRole(role); setPage(1); }}
                      style={{ backgroundColor: color, borderRadius: '24px', padding: '40px 20px', cursor: 'pointer', textAlign: 'center', minHeight: '220px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', transition: 'transform 0.2s ease, box-shadow 0.2s ease' }}
                      onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)'; }}
                    >
                      <h2 style={{ color: '#ffffff', fontSize: '1.8rem', margin: '0 0 15px 0', textShadow: '0 2px 4px rgba(0,0,0,0.2)', lineHeight: 1.2 }}>{role}</h2>
                      <div style={{ background: 'rgba(255,255,255,0.2)', padding: '8px 16px', borderRadius: '30px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Users size={20} color="#ffffff" weight="bold" />
                        <span style={{ color: '#ffffff', fontSize: '1.1rem', fontWeight: 'bold' }}>{roleData[role]} Users</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <button onClick={() => { setSelectedRole(null); setPage(1); }} style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: '#fff', padding: '10px 15px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <CaretLeft weight="bold" size={18} /> Back to Roles
                </button>
                <div>
                  <h1 style={{ fontSize: '1.8rem', margin: 0 }}>{selectedRole} · {userStatusScope === 'inactive' ? 'Inactive' : 'Active'} Users</h1>
                  <p style={{ color: 'var(--text-muted)', margin: 0 }}>{userStatusScope === 'inactive' ? 'These accounts cannot sign in or use the portal.' : 'Manage active staff access, reset passwords, or update profiles.'}</p>
                </div>
              </div>
              <button className="btn-action" onClick={openAddModal} style={{ width: 'auto', padding: '0.8rem 1.5rem' }}>
                <UserPlus size={20} weight="bold" /> Add New User
              </button>
            </div>

            {loadError && <div className="alert alert-error" role="alert" style={{ margin: '0 0 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><span><WarningCircle size={20} /> {loadError}{users.length ? ' Previously loaded user records remain visible.' : ''}</span><button type="button" className="btn-secondary" onClick={() => void fetchUsers(targetDisplayMonth)} disabled={loading}>Retry</button></div>}

            <div className="header-controls">
              <div className="filter-group" style={{ position: 'relative', width: '300px' }}>
                <input 
                  type="text" 
                  className="sleek-input" 
                  placeholder={`Search ${selectedRole}s by name or email...`} 
                  style={{ width: '100%' }}
                  value={searchQuery} 
                  onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                />
              </div>
              <div role="group" aria-label="Filter users by account status" style={{ display: 'inline-flex', gap: 7, padding: 4, borderRadius: 12, border: '1px solid var(--card-border)', background: 'var(--card-bg)' }}>
                <button type="button" aria-pressed={userStatusScope === 'active'} onClick={() => { setUserStatusScope('active'); setPage(1); }} className={userStatusScope === 'active' ? 'btn-action' : 'btn-secondary'} style={{ width: 'auto', padding: '8px 12px' }}>Active · {activeStaffUsers.length}</button>
                <button type="button" aria-pressed={userStatusScope === 'inactive'} onClick={() => { setUserStatusScope('inactive'); setPage(1); }} className={userStatusScope === 'inactive' ? 'btn-action' : 'btn-secondary'} style={{ width: 'auto', padding: '8px 12px' }}>Inactive · {inactiveStaffUsers.length}</button>
              </div>
              <div className="view-toggles">
                <button className={`view-btn ${viewType === 'grid' ? 'active' : ''}`} onClick={() => setViewType('grid')}><SquaresFour weight="fill" /></button>
                <button className={`view-btn ${viewType === 'list' ? 'active' : ''}`} onClick={() => setViewType('list')}><List weight="bold" /></button>
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem' }}>No users found for this position.</div>
            ) : viewType === 'grid' ? (
              <div className="student-grid">
                {pagedUsers.map((user, i) => {
                  const accessLvl = String(user.access || '').toLowerCase();
                  const photoUrl = getDriveImage(user.profilePhoto);
                  const initial = user.userName ? String(user.userName).charAt(0).toUpperCase() : '?';

                  return (
                    <div className="student-card" key={i}>
                      <div className="sc-avatar" style={{ border: 'none', background: 'var(--accent-primary)', color: '#0f172a' }}>
                        <SafeAvatar
                          src={photoUrl}
                          alt={user.userName || 'User'}
                          initial={initial}
                          imageStyle={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          fallbackStyle={{ fontSize: '1.5rem', fontWeight: 'bold' }}
                        />
                      </div>
                      <div className="sc-name">{user.userName || 'Unnamed User'}</div>
                      <div className="sc-roll" style={{ textTransform: 'none', color: 'var(--text-muted)' }}>{user.email || 'No Email'}</div>
                      
                      <div className="sc-details" style={{ marginTop: '10px' }}>
                        <div className="sc-detail-row"><span>Access</span><strong style={{ color: accessLvl.includes('super') ? 'var(--accent-primary)' : accessLvl.includes('edit') ? '#10b981' : '#f59e0b' }}>{user.access || 'View Only'}</strong></div>
                        <div className="sc-detail-row"><span>Course</span><strong style={{ color: 'var(--text-main)' }}>{user.course === 'All Courses' ? 'Global Scope' : user.course}</strong></div>
                        <div className="sc-detail-row"><span>Branches</span><strong style={{ color: 'var(--text-main)', maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={user.assignedBranches}>{user.assignedBranches || 'Global'}</strong></div>
                        
                        {isTpoRole(user.role)
                          ? <div className="sc-detail-row"><span>Employee ID / target · {targetDisplayMonth}</span><strong style={{ color: '#a855f7' }}>{user.empId || 'N/A'} / {user.target || '0'}</strong></div>
                          : user.empId && <div className="sc-detail-row"><span>Employee ID</span><strong style={{ color: '#a855f7' }}>{user.empId}</strong></div>}
                      </div>
                      {!isTpoRole(user.role) && <StaffDirectoryDetails user={user} />}
                      
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', width: '100%' }}>
                        <button className="btn-secondary" style={{ padding: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }} onClick={() => openEditModal(user)}>
                          <PencilSimple weight="bold"/> Edit
                        </button>
                        <button className="btn-secondary" style={{ padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderColor: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }} onClick={() => handleDeleteUser(user)}>
                          <Trash weight="bold"/> Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="table-container">
                <table className="modern-table">
                  <thead>
                    <tr>
                      <th>User Details</th>
                      <th>Access Level</th>
                      <th>Scope (Course/Branch)</th>
                      <th>Employee ID{activeUsers.some(user => isTpoRole(user.role)) ? ` / monthly TPO target · ${targetDisplayMonth}` : ''}</th>
                      <th style={{ textAlign: 'center' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedUsers.map((user, i) => {
                      const accessLvl = String(user.access || '').toLowerCase();
                      const photoUrl = getDriveImage(user.profilePhoto);
                      const initial = user.userName ? String(user.userName).charAt(0).toUpperCase() : '?';

                      return (
                        <tr key={i}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)', fontWeight: 'bold', border: '1px solid #0284c7', overflow: 'hidden', flexShrink: 0 }}>
                                <SafeAvatar
                                  src={photoUrl}
                                  alt={user.userName || 'User'}
                                  initial={initial}
                                  imageStyle={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  fallbackStyle={{ fontSize: '1rem', fontWeight: 'bold' }}
                                />
                              </div>
                              <div>
                                <span className="primary-text" style={{ fontSize: '1rem' }}>{user.userName || 'Unnamed User'}</span>
                                <span className="sub-text">{user.email || 'No Email'} • {user.contact || 'No Contact'}{user.directoryId ? ` · ${user.directoryId}` : ''}</span>
                                {user.department && <span className="sub-text">{user.department}{user.level ? ` · Level ${user.level}` : ''}{user.region ? ` · ${user.region}` : ''}</span>}
                              </div>
                            </div>
                            {!isTpoRole(user.role) && <StaffDirectoryDetails user={user} />}
                          </td>
                          <td>
                            <span className={`badge ${accessLvl.includes('super') ? 'badge-blue' : accessLvl.includes('edit') ? 'badge-green' : ''}`} style={{ background: accessLvl.includes('view only') ? 'rgba(245, 158, 11, 0.15)' : '', color: accessLvl.includes('view only') ? '#f59e0b' : '', border: accessLvl.includes('view only') ? '1px solid #f59e0b' : '' }}>
                              {user.access || 'View Only'}
                            </span>
                          </td>
                          <td>
                            <span className="primary-text">{user.course || 'Global Scope'}</span>
                            <span className="sub-text" style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={user.assignedBranches || user.sittingBranch}>{user.assignedBranches || user.sittingBranch || 'Global Scope'}</span>
                          </td>
                          <td>
                            <span className="primary-text" style={{ color: '#a855f7', fontWeight: 'bold', fontSize: '0.85rem' }}>
                              ID: {user.empId || 'N/A'}{isTpoRole(user.role) ? ` | Target: ${user.target || '0'} · ${targetDisplayMonth}` : ''}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                              <button 
                                onClick={() => openEditModal(user)}
                                style={{ background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)', border: '1px solid #0284c7', padding: '8px', borderRadius: '8px', cursor: 'pointer', transition: '0.2s' }}
                                title="Edit User"
                              >
                                <PencilSimple size={18} weight="bold" />
                              </button>
                              <button 
                                onClick={() => handleDeleteUser(user)}
                                style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid #ef4444', padding: '8px', borderRadius: '8px', cursor: 'pointer', transition: '0.2s' }}
                                title="Delete User"
                              >
                                <Trash size={18} weight="bold" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {filteredUsers.length > pageSize && <nav aria-label="User management pages" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '14px 4px', color: 'var(--text-muted)' }}><span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, filteredUsers.length)} of {filteredUsers.length} users</span><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><button type="button" className="btn-secondary" disabled={currentPage <= 1} onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button><span aria-live="polite">Page {currentPage} of {pageCount}</span><button type="button" className="btn-secondary" disabled={currentPage >= pageCount} onClick={() => setPage(value => Math.min(pageCount, value + 1))}>Next</button></div></nav>}
          </>
        )}
      </div>

      {isModalOpen && typeof document !== 'undefined' && createPortal(
        <div role="presentation" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(6px)', zIndex: 100200, display: 'grid', placeItems: 'center', overflowY: 'auto', padding: '16px' }} onMouseDown={event => { if (event.target === event.currentTarget && !isSubmitting) setIsModalOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="user-editor-title" className="modal-card" style={{ maxWidth: '760px', width: '100%', background: '#0f1523', border: '1px solid var(--card-border)', borderRadius: '16px', padding: 0, maxHeight: 'min(92dvh, 920px)', overflow: 'hidden', display: 'flex', flexDirection: 'column', colorScheme: 'dark' }}>
            
            <div style={{ position: 'sticky', top: 0, zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, background: '#121c2c', borderBottom: '1px solid #1e293b', padding: '18px 24px' }}>
              <h2 id="user-editor-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', fontSize: '1.25rem' }}>
                {isEditMode ? <PencilSimple color="var(--accent-primary)" /> : <UserPlus color="var(--accent-primary)" />} 
                {isEditMode ? 'Edit System User' : 'Add New System User'}
              </h2>
              <button type="button" aria-label="Close user editor" onClick={() => setIsModalOpen(false)} style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 9, border: '1px solid #334155', background: '#0b1320', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {error && (
              <div className="alert alert-error" style={{ margin: '14px 24px 0', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                <WarningCircle size={20} /> {error}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', scrollBehavior: 'smooth', scrollbarWidth: 'thin', scrollbarColor: '#475569 transparent', minHeight: 0, flex: 1, padding: '18px 24px' }}>
              
              {(!isTpoRole(formData.role) || isGifty) && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px', padding: '15px', background: 'rgba(168, 85, 247, 0.05)', border: '1px solid rgba(168, 85, 247, 0.3)', borderRadius: '12px' }}>
                  {!isTpoRole(formData.role) && <div className="form-group">
                    <label style={{ color: '#a855f7', fontWeight: 'bold' }}>Employee ID</label>
                    <input type="text" name="empId" value={formData.empId} onChange={handleInputChange} className="sleek-input" placeholder="e.g. IPCS-EMP-1024" />
                  </div>}
                  {String(formData.role || '').toLowerCase().includes('tpo') || String(formData.role || '').toLowerCase().includes('placement officer') ? <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label style={{ color: '#a855f7', fontWeight: 'bold' }}>Placement target · choose month</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <input type="month" name="targetMonth" value={formData.targetMonth || currentIndiaMonth()} onChange={handleInputChange} className="sleek-input" aria-label="Month for this TPO placement target" />
                      <input type="number" name="target" min="0" step="1" value={formData.target} onChange={handleInputChange} className="sleek-input" placeholder="Target for selected month" />
                    </div>
                    <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '6px' }}>This changes the selected month only. To clear a target, enter 0.</small>
                  </div> : null}
                </div>
              )}

              {isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) && (
                <section style={{ marginBottom: 18, padding: 15, borderRadius: 12, border: '1px solid rgba(56,189,248,.25)', background: 'rgba(14,165,233,.045)' }}>
                  <h3 style={{ margin: '0 0 14px', color: '#7dd3fc', fontSize: '0.95rem' }}>TPO profile details</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 15 }}>
                    <div className="form-group">
                      <label>LinkedIn</label>
                      <input type="text" name="linkedIn" value={formData.linkedIn} onChange={handleInputChange} className="sleek-input" placeholder="linkedin.com/in/..." />
                    </div>
                    <div className="form-group">
                      <label>Birthday</label>
                      <input type="date" name="birthday" value={formData.birthday} onChange={handleInputChange} className="sleek-input" />
                    </div>
                    <div className="form-group">
                      <label>Position</label>
                      <input type="text" name="position" value={formData.position} onChange={handleInputChange} className="sleek-input" placeholder="Corporate Relations Officer" />
                    </div>
                    <div className="form-group">
                      <label>Account status</label>
                      <select name="status" value={formData.status} onChange={handleInputChange} className="sleek-select" style={{ width: '100%', background: 'var(--input-bg)' }}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label>Description · shown in the public Placement Team section</label>
                      <textarea name="description" value={formData.description} onChange={handleInputChange} className="sleek-input" rows={5} maxLength={5000} placeholder="Add a short professional profile..." style={{ resize: 'vertical', minHeight: 110 }} />
                      <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 5 }}>{formData.description.length}/5000 characters</small>
                    </div>
                  </div>
                </section>
              )}

              {!isTpoRole(formData.role) && (
                <div className="form-group" style={{ maxWidth: 300, marginBottom: 18 }}>
                  <label>Account status</label>
                  <select name="status" value={formData.status} onChange={handleInputChange} className="sleek-select" style={{ width: '100%', background: 'var(--input-bg)' }}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              )}

              {(
                <section style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 18, padding: 14, borderRadius: 12, border: '1px solid rgba(56,189,248,.25)', background: 'rgba(14,165,233,.06)' }}>
                  <div style={{ width: 64, height: 64, flexShrink: 0, overflow: 'hidden', borderRadius: '50%', border: '1px solid rgba(56,189,248,.45)', background: '#0b1320' }}>
                    <SafeAvatar src={photoPreview || getDriveImage(formData.profilePhoto)} alt={`${formData.userName || 'User'} profile`} initial={formData.userName ? formData.userName.charAt(0).toUpperCase() : '?'} imageStyle={{ width: '100%', height: '100%', objectFit: 'cover' }} fallbackStyle={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: '#7dd3fc', fontWeight: 800, fontSize: 22 }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 210 }}>
                    <strong style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#e2e8f0', marginBottom: 4 }}><Camera size={17} color="#7dd3fc" /> Profile photo</strong>
                    <small style={{ color: 'var(--text-muted)', lineHeight: 1.5 }}>{isEditMode ? 'Choose an image, then click Save Changes or Save Photo to upload it.' : 'Choose an image; it will upload after the new account is created.'} JPG, PNG, or WebP.</small>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 11px', border: '1px solid #315171', borderRadius: 9, background: '#14243a', color: '#bae6fd', fontWeight: 750, cursor: 'pointer' }}>
                      <Camera size={16} /> Choose photo
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setPhotoFile(event.target.files?.[0] || null)} style={{ display: 'none' }} />
                    </label>
                    {isEditMode && photoFile && <button type="button" disabled={photoSaving} onClick={() => saveProfilePhoto(false)} style={{ padding: '9px 11px', border: '1px solid rgba(52,211,153,.45)', borderRadius: 9, background: 'rgba(6,78,59,.3)', color: '#a7f3d0', fontWeight: 800, cursor: 'pointer' }}>{photoSaving ? 'Saving…' : 'Save photo'}</button>}
                    {formData.profilePhoto && <button type="button" disabled={photoSaving} onClick={() => saveProfilePhoto(true)} style={{ padding: '9px 11px', border: '1px solid rgba(248,113,113,.35)', borderRadius: 9, background: 'rgba(127,29,29,.2)', color: '#fecaca', fontWeight: 750, cursor: 'pointer' }}>{photoSaving ? 'Working…' : 'Remove photo'}</button>}
                  </div>
                </section>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label>Full Name</label>
                  <input type="text" name="userName" value={formData.userName} onChange={handleInputChange} className="sleek-input" required />
                </div>
                <div className="form-group">
                  <label>Login Mail ID</label>
                  <input type="email" name="email" value={formData.email} onChange={handleInputChange} className="sleek-input" required />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label>Contact Number</label>
                  <input type="text" name="contact" value={formData.contact} onChange={handleInputChange} className="sleek-input" />
                </div>
                {(!isEditMode || isSuperAdmin) ? <div className="form-group">
                  <label>{isEditMode ? 'Reset portal password (optional)' : 'Initial password'}</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input type={showNewPassword ? 'text' : 'password'} name="newPassword" value={formData.newPassword} onChange={handleInputChange} className="sleek-input" required={!isEditMode} minLength={12} maxLength={128} autoComplete="new-password" />
                    <button type="button" onClick={() => setShowNewPassword(value => !value)} aria-label={showNewPassword ? 'Hide entered password' : 'Show entered password'} title={showNewPassword ? 'Hide entered password' : 'Show entered password'} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: 42, border: '1px solid #334155', borderRadius: 9, background: '#0b1320', color: '#cbd5e1', cursor: 'pointer' }}>
                      {showNewPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                  <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: '6px' }}>{isEditMode ? 'Current passwords are stored securely and cannot be viewed. Enter a new password to reset it; leave blank to keep the existing password.' : 'Use at least 12 characters. The password is stored securely and cannot be viewed later.'}</small>
                </div> : <div className="form-group" style={{ alignSelf: 'center', color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.5 }}>
                  Password reset is available to Super Admin accounts. Current passwords cannot be viewed because they are stored securely.
                </div>}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <label>Account Role</label>
                  <select name="role" value={formData.role} onChange={handleInputChange} className="sleek-select" style={{ width: '100%', background: 'var(--input-bg)' }} disabled={formData.sheet === 'Contact'}>
                    {formData.role && !ROLE_CHOICES.some(role => role.toLowerCase() === formData.role.toLowerCase()) && <option value={formData.role}>{formData.role} · current role</option>}
                    <option value="TPO" disabled={isEditMode && formData.sheet === 'User'}>Placement Officer (TPO){isEditMode && formData.sheet === 'User' ? ' · managed in the TPO directory' : ''}</option>
                    {/* 🚨 ADDED BRANCH ASSET MANAGER ROLE HERE */}
                    <option value="Branch Asset Manager">Branch Asset Manager (BAM)</option>
                    <option value="Regional Technical Head">Regional Technical Head (RTH)</option>
                    <option value="Territory Technical Head">Territory Technical Head (TTH)</option>
                    <option value="Regional Manager">Regional Manager (RM)</option>
                    <option value="Territory Manager">Territory Manager (TM)</option>
                    <option value="Branch Manager">Branch Manager (BM)</option>
                    <option value="Technical Lead">Technical Lead (TL)</option>
                    <option value="TRAINER">Trainer</option>
                    <option value="Business Head">Business Head (Read-only Admin)</option>
                    <option value="General Manager">General Manager (Admin)</option>
                    <option value="Technical Head">Technical Head (Admin)</option>
                    <option value="Zonal Placement Head">Zonal Placement Head (Admin)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Access Permissions</label>
                  <select name="access" value={formData.access} onChange={handleInputChange} className="sleek-select" style={{ width: '100%', background: 'var(--input-bg)' }} disabled={formData.sheet === 'Contact'}>
                    {formData.access && !ACCESS_CHOICES.some(access => access.toLowerCase().replace(/[^a-z0-9]/g, '') === formData.access.toLowerCase().replace(/[^a-z0-9]/g, '')) && <option value={formData.access}>{formData.access} · current access</option>}
                    <option value="View Only">View Only</option>
                    <option value="View & Edit">View & Edit</option>
                    <option value="SUPER_ADMIN">SUPER ADMIN</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                <div className="form-group">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 7 }}>
                    <label style={{ margin: 0 }}>Assigned courses · select multiple</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn-secondary" disabled={formData.sheet === 'Contact'} onClick={selectAllCourses} style={{ padding: '5px 8px', fontSize: '.72rem' }}>Select all</button>
                      <button type="button" className="btn-secondary" disabled={formData.sheet === 'Contact'} onClick={clearCourseSelection} style={{ padding: '5px 8px', fontSize: '.72rem' }}>Clear</button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 7, padding: 10, border: '1px solid var(--card-border)', borderRadius: 10, background: 'var(--input-bg)', opacity: formData.sheet === 'Contact' ? 0.6 : 1 }}>
                    {courseOptions.map(course => (
                      <label key={course} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', margin: 0, borderRadius: 7, background: hasCourse(formData.course, course) ? 'rgba(56,189,248,.12)' : 'transparent', color: 'var(--text-main)', fontWeight: 600, textTransform: 'none', cursor: formData.sheet === 'Contact' ? 'not-allowed' : 'pointer' }}>
                        <input type="checkbox" checked={hasCourse(formData.course, course)} disabled={formData.sheet === 'Contact'} onChange={() => toggleCourseSelection(course)} style={{ width: 'auto' }} />
                        {course === 'N/A' ? 'N/A — no course assignment' : course}
                      </label>
                    ))}
                  </div>
                  <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 5 }}>
                    {formData.sheet === 'Contact'
                      ? 'TPO course scope is managed through the placement team directory.'
                      : isCourseRestrictedRole(formData.role)
                        ? 'At least one course is required for this role. Select multiple course checkboxes when needed.'
                        : courseValues(formData.course).length
                          ? `Selected: ${courseValues(formData.course).join(' · ')}`
                          : 'No selection means All Courses. Select multiple checkboxes to limit access to more than one course.'}
                  </small>
                </div>
                <div className="form-group">
                  <label>Sitting Branch</label>
                  <select name="sittingBranch" value={formData.sittingBranch} onChange={handleInputChange} className="sleek-select" style={{ width: '100%', background: 'var(--input-bg)' }}>
                    <option value="">-- Select Sitting Branch --</option>
                    {!ALL_BRANCHES.some(branch => branch.toLowerCase() === formData.sittingBranch.toLowerCase()) && formData.sittingBranch && <option value={formData.sittingBranch}>{formData.sittingBranch} · current</option>}
                    {ALL_BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '25px', position: 'relative' }}>
                <label>Assigned Branches</label>
                <div 
                  className="sleek-input" 
                  style={{ width: '100%', minHeight: '45px', cursor: 'pointer', display: 'flex', alignItems: 'center', background: 'var(--input-bg)', flexWrap: 'wrap', gap: '5px' }}
                  onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
                >
                  {formData.assignedBranches.length === 0 ? <span style={{ color: 'var(--text-muted)' }}>Select branches...</span> : formData.assignedBranches.map(b => (
                    <span key={b} style={{ background: 'rgba(56, 189, 248, 0.15)', color: 'var(--accent-primary)', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', border: '1px solid #0284c7' }}>{b}</span>
                  ))}
                </div>

                {isBranchDropdownOpen && (
                  <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '8px', marginTop: '5px', zIndex: 10, maxHeight: '200px', overflowY: 'auto', padding: '10px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
                    {branchOptions.map(branch => (
                      <label key={branch} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', cursor: 'pointer', textTransform: 'none', color: 'var(--text-main)', fontWeight: 'normal', margin: 0, borderRadius: '4px' }}>
                        <input 
                          type="checkbox" 
                          style={{ width: 'auto' }}
                          checked={formData.assignedBranches.includes(branch)}
                          onChange={() => toggleBranchSelection(branch)}
                        />
                        {branch}
                      </label>
                    ))}
                    <button type="button" onClick={() => setIsBranchDropdownOpen(false)} style={{ width: '100%', background: 'var(--accent-primary)', color: '#000', border: 'none', padding: '8px', borderRadius: '6px', marginTop: '10px', cursor: 'pointer', fontWeight: 'bold' }}>Done</button>
                  </div>
                )}
              </div>

              {!isTpoRole(formData.role) && formData.sheet !== 'Contact' && (
                <section style={{ margin: '0 0 18px', padding: 15, borderRadius: 12, border: '1px solid rgba(168,85,247,.28)', background: 'rgba(168,85,247,.05)' }}>
                  <h3 style={{ margin: '0 0 12px', color: '#c4a1ff', fontSize: '.95rem' }}>Staff profile and directory details</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                    <label className="form-group">User ID <input name="directoryId" value={formData.directoryId} onChange={handleInputChange} className="sleek-input" placeholder="Generated automatically when blank" /></label>
                    <label className="form-group">Department <input name="department" value={formData.department} onChange={handleInputChange} className="sleek-input" placeholder="Technical, Academic, Placement…" /></label>
                    <label className="form-group">Level <input name="level" value={formData.level} onChange={handleInputChange} className="sleek-input" placeholder="e.g. 1, 2, 3" /></label>
                    <label className="form-group">Reports to · User ID <input name="reportsToUserId" value={formData.reportsToUserId} onChange={handleInputChange} className="sleek-input" placeholder="Manager's User ID" /></label>
                    <label className="form-group">Zone <input name="zone" value={formData.zone} onChange={handleInputChange} className="sleek-input" /></label>
                    <label className="form-group">Region <input name="region" value={formData.region} onChange={handleInputChange} className="sleek-input" /></label>
                    <label className="form-group">Territory <input name="territory" value={formData.territory} onChange={handleInputChange} className="sleek-input" /></label>
                    <label className="form-group">Mail eligible <select name="mailEligible" value={formData.mailEligible} onChange={handleInputChange} className="sleek-select" style={{ width: '100%', background: 'var(--input-bg)' }}><option value="YES">Yes</option><option value="NO">No</option></select></label>
                    <label className="form-group">LinkedIn <input name="linkedIn" value={formData.linkedIn} onChange={handleInputChange} className="sleek-input" placeholder="linkedin.com/in/…" /></label>
                    <label className="form-group">Birthday <input type="date" name="birthday" value={formData.birthday} onChange={handleInputChange} className="sleek-input" /></label>
                    <label className="form-group">Position <input name="position" value={formData.position} onChange={handleInputChange} className="sleek-input" placeholder="Team Lead, Trainer…" /></label>
                    <label className="form-group" style={{ gridColumn: '1 / -1' }}>Description <textarea name="description" value={formData.description} onChange={handleInputChange} className="sleek-input" rows={4} maxLength={5000} placeholder="Professional profile or role description" style={{ resize: 'vertical', minHeight: 90 }} /></label>
                    <label className="form-group">Created at <input value={formData.createdAt} readOnly className="sleek-input" placeholder="Set when the account is created" /></label>
                    <label className="form-group">Updated at <input value={formData.updatedAt} readOnly className="sleek-input" placeholder="Set when the account is saved" /></label>
                  </div>
                  <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 8 }}>These directory fields are saved with the account used by the portal. Passwords are never shown; leave the password box blank to keep the current password.</small>
                </section>
              )}

              </div>
              <div style={{ position: 'sticky', bottom: 0, zIndex: 2, display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '14px 24px', borderTop: '1px solid #1e293b', background: '#121c2c', flexShrink: 0 }}>
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-action" style={{ width: 'auto' }} disabled={isSubmitting}>
                  {isSubmitting ? <CircleNotch size={20} className="ph-spin" /> : (isEditMode ? 'Save Changes' : 'Create User')}
                </button>
              </div>
            </form>

          </div>
        </div>, document.body
      )}
      <PortalConfirmDialog open={Boolean(deleteTarget)} title="Deactivate system user?" message={`${deleteTarget?.userName || 'This account'} will lose portal access. Its historical records will remain available.`} confirmLabel="Deactivate user" tone="danger" busy={deleteWorking} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDeleteUser} />
      <PortalToast toast={toast} onDismiss={() => setToast(null)} />
    </Layout>
  );
}
