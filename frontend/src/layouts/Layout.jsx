import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import axios from 'axios';
import { 
  Bell, X, SquaresFour, Trophy, ListChecks, ShieldCheck, UserMinus,
  UserCheck, Gear, Users, Briefcase, Files, CalendarStar, ChartBar, Handshake,
  Book, FileText, Bookmarks, IdentificationCard, CaretLeft, MapPin, ClipboardText,
  WarningCircle, Package, CheckCircle, XCircle, PencilSimple,
  Headset, SignOut, EnvelopeSimple,
  PaintBrush, CaretDown, Brain, Newspaper, GraduationCap, UsersThree
} from '@phosphor-icons/react';
import { API_BASE } from '../services/apiConfig';
import { applyAppearance, readAppearance } from '../services/appearance';
import { formatPortalDateTime, parsePortalDateTime } from '../utils/dateFormat';
import { isAcademicTrainerAccount, isArunBusinessHeadAccount, isPlacementOfficerAccount, isPortalAdminAccount } from '../utils/roleAccess';
import AssetPortalShell from '../features/assets/AssetPortalShell';
import MediaPortalShell from '../features/media/MediaPortalShell';
import TrainerPortalShell from '../features/learning/TrainerPortalShell';

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [tpoData, setTpoData] = useState(() => {
    try {
      const data = localStorage.getItem('tpoData');
      return data ? JSON.parse(data) : null;
    } catch { return null; }
  });
  
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [talenzoLogoError, setTalenzoLogoError] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [approvalToast, setApprovalToast] = useState(null);
  const approvalToastTimer = useRef(null);
  const [adminNavSections, setAdminNavSections] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ipcs-admin-nav-sections-v2') || '{}'); }
    catch { return {}; }
  });

  useEffect(() => { setImgError(false); }, [tpoData?.photo]);

  useEffect(() => {
    if (!tpoData) {
      navigate('/');
      return;
    }

    // Keep a signed-in workday session alive through a longer inactive period.
    const INACTIVITY_TIMEOUT = 12 * 60 * 60 * 1000;
    let lastActivity = Date.now();
    let lastHeartbeatAt = Date.now();
    const activityStorageKey = tpoData?.securitySessionId ? `ipcs:security-active-seconds:${tpoData.securitySessionId}` : '';
    let activeSeconds = 0;
    if (activityStorageKey) {
      try { activeSeconds = Math.max(0, Number(localStorage.getItem(activityStorageKey)) || 0); } catch { /* Activity totals remain in memory if browser storage is unavailable. */ }
    }
    const handleUserInteraction = () => { lastActivity = Date.now(); };
    const activityEvents = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    activityEvents.forEach((evt) => window.addEventListener(evt, handleUserInteraction, { passive: true }));

    const inactivityInterval = setInterval(() => {
      if (Date.now() - lastActivity >= INACTIVITY_TIMEOUT) {
        clearInterval(inactivityInterval);
        activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserInteraction));
        localStorage.removeItem('tpoData');
        alert("Session Expired: You have been logged out due to 12 hours of inactivity.");
        window.location.href = '/';
      }
    }, 10000);

    const sessionHeartbeat = setInterval(async () => {
      const heartbeatAt = Date.now();
      const elapsedSeconds = Math.min(60, Math.max(0, Math.floor((heartbeatAt - lastHeartbeatAt) / 1000)));
      lastHeartbeatAt = heartbeatAt;
      if (heartbeatAt - lastActivity <= 90_000) activeSeconds += elapsedSeconds;
      if (activityStorageKey) {
        try { localStorage.setItem(activityStorageKey, String(activeSeconds)); } catch { /* Keep the session counter in memory. */ }
      }
      try {
        if (!tpoData?.email || !tpoData?.sessionToken) return;
        const res = await axios.post(`${API_BASE}/api/auth/verify-session`, {
          email: tpoData.email,
          sessionToken: tpoData.sessionToken,
          activeSeconds,
          lastActivityAt: new Date(lastActivity).toISOString()
        });
        if (res.data?.valid === true && res.data.profile) {
          const next = {
            ...tpoData,
            photo: res.data.profile.photo ?? tpoData.photo ?? '',
            profilePhoto: res.data.profile.photo ?? tpoData.profilePhoto ?? '',
            position: res.data.profile.position ?? tpoData.position ?? '',
            description: res.data.profile.description ?? tpoData.description ?? ''
          };
          if (next.photo !== tpoData.photo || next.position !== tpoData.position || next.description !== tpoData.description) {
            setTpoData(next);
            try { localStorage.setItem('tpoData', JSON.stringify(next)); } catch { /* Keep the current in-memory profile. */ }
            window.dispatchEvent(new Event('ipcs:profile-updated'));
          }
        }
        if (res.data && res.data.valid === false) {
          clearInterval(sessionHeartbeat);
          clearInterval(inactivityInterval);
          activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserInteraction));
          localStorage.removeItem('tpoData');
          alert("Security Notice: " + (res.data.message || "Your account was logged in on another device."));
          window.location.href = '/';
        }
      } catch (error) { console.error('Session verification failed.', error); }
    }, 30000);

    return () => {
      clearInterval(inactivityInterval);
      clearInterval(sessionHeartbeat);
      activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserInteraction));
    };
  }, [tpoData, navigate]);

  useEffect(() => {
    if (!tpoData) return;
    applyAppearance(readAppearance());
    
    let active = true;
    const loadNotifications = () => axios.get(`${API_BASE}/api/tpo/notifications`, { timeout: 15000 })
      .then(response => {
        if (!active) return;
        const rows = Array.isArray(response.data?.notifications) ? response.data.notifications : [];
        setNotifications(rows.map((notification, index) => {
          const palette = notification.type === 'approval'
            ? notification.decision === 'Rejected'
              ? { icon: <XCircle size={18} weight="bold" />, color: '#f87171', bg: 'rgba(248, 113, 113, 0.12)' }
              : { icon: <CheckCircle size={18} weight="bold" />, color: '#34d399', bg: 'rgba(52, 211, 153, 0.12)' }
            : notification.type === 'placement'
            ? { icon: <Trophy size={18} weight="bold" />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' }
            : notification.type === 'interview'
              ? { icon: <CalendarStar size={18} weight="bold" />, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.1)' }
              : notification.type === 'alert'
                ? { icon: <WarningCircle size={18} weight="bold" />, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)' }
                : { icon: <ListChecks size={18} weight="bold" />, color: 'var(--accent-primary)', bg: 'rgba(56, 189, 248, 0.1)' };
          return {
            ...notification,
            ...palette,
            key: notification.id || `notice-${index}`,
            time: formatPortalDateTime(notification.time, 'Recently')
          };
        }));
        const decisionRows = rows.filter(notification => notification.type === 'approval' && notification.id);
        if (decisionRows.length) {
          const storageKey = `ipcs:approval-notifications:${String(tpoData.email || '').trim().toLowerCase()}`;
          let storedIds = [];
          let storageExists = false;
          try {
            const saved = window.localStorage.getItem(storageKey);
            storageExists = saved !== null;
            storedIds = saved ? JSON.parse(saved) : [];
            if (!Array.isArray(storedIds)) storedIds = [];
          } catch { storedIds = []; }
          const newDecisions = decisionRows.filter(notification => !storedIds.includes(notification.id));
          const recentDecisions = newDecisions.filter(notification => {
            const occurredAt = parsePortalDateTime(notification.time);
            return occurredAt && Date.now() - occurredAt.getTime() <= 3 * 24 * 60 * 60 * 1000;
          });
          const notice = (storageExists ? newDecisions : recentDecisions)[0];
          if (notice) {
            setApprovalToast(notice);
            window.dispatchEvent(new CustomEvent('ipcs:approval-notification', { detail: notice }));
          }
          // Show one decision at a time. Leave other recent decisions unseen so
          // the next poll can display their own popup instead of losing them.
          const expiredFirstRunIds = storageExists ? [] : newDecisions
            .filter(notification => !recentDecisions.includes(notification))
            .map(notification => notification.id);
          const nextIds = [...new Set([...storedIds, ...expiredFirstRunIds, ...(notice ? [notice.id] : [])])].slice(-100);
          try { window.localStorage.setItem(storageKey, JSON.stringify(nextIds)); } catch { /* The in-app list remains available when browser storage is blocked. */ }
        }
      })
      .catch(error => console.warn('Could not load activity notifications:', error.response?.data?.message || error.message));
    loadNotifications();
    const notificationRefresh = window.setInterval(loadNotifications, 60_000);
    return () => { active = false; window.clearInterval(notificationRefresh); };
  }, [tpoData]);

  useEffect(() => {
    if (!approvalToast) return undefined;
    if (approvalToastTimer.current) window.clearTimeout(approvalToastTimer.current);
    approvalToastTimer.current = window.setTimeout(() => setApprovalToast(null), 9000);
    return () => {
      if (approvalToastTimer.current) window.clearTimeout(approvalToastTimer.current);
    };
  }, [approvalToast]);

  if (!tpoData) return <div style={{ minHeight: '100vh', background: '#020617' }}>{children}</div>;

  const userRole = (tpoData.role || '').toUpperCase();
  const sheetAccess = (tpoData.accessType || '').toLowerCase();

  const isRth = /(^|[^A-Z0-9])RTH([^A-Z0-9]|$)/.test(userRole) || userRole.includes('REGIONAL TECHNICAL HEAD');
  const isTth = /(^|[^A-Z0-9])TTH([^A-Z0-9]|$)/.test(userRole) || userRole.includes('TERRITORY TECHNICAL HEAD');
  const isTrainer = userRole.includes('TRAINER');
  const isAcademicTrainer = isAcademicTrainerAccount(tpoData);
  const isTechnicalLead = /TECH(?:NICAL)?\s+LEAD/.test(userRole) || /(^|[^A-Z0-9])TL([^A-Z0-9]|$)/.test(userRole);
  const isBranchManager = userRole === 'BM' || userRole.includes('BRANCH MANAGER');
  const isTerritoryManager = userRole.includes('TERRITORY MANAGER') || /(^|[^A-Z0-9])TM([^A-Z0-9]|$)/.test(userRole);
  const canViewClients = !(isRth || isTth || isTrainer || isTechnicalLead);
  
  const isAssetManager = userRole.includes('ASSET') || sheetAccess.includes('asset');
  const isDesigner = userRole.includes('DESIGN') || userRole.includes('MEDIA') || userRole.includes('CREATIVE');
  const isSuperAdmin = isPortalAdminAccount(tpoData);
  const isArunBusinessHead = isArunBusinessHeadAccount(tpoData);
  const showReferrals = isSuperAdmin || isBranchManager || isTerritoryManager;
  const isHiringInboxOwner = String(tpoData.email || '').trim().toLowerCase() === 'gifty@ipcsglobal.com';
  const isDesignerWorkspace = isDesigner && !isSuperAdmin;
  const isAssetWorkspace = isAssetManager && !isSuperAdmin;
  
  // Designers get a focused workspace with news, games, events, and media tools.
  const showPlacementAndAcademic = !isDesignerWorkspace;

  const canCollapseAdminNav = isSuperAdmin || userRole.includes('ADMIN');
  const isTpo = isPlacementOfficerAccount(tpoData);
  const canViewPlacementDrives = isSuperAdmin || userRole.includes('ADMIN') || isBranchManager || isTpo;
  // Role Checks
  const showTracker = (isTpo && !isSuperAdmin) && showPlacementAndAcademic;
  const showReports = (isSuperAdmin || isTpo) && showPlacementAndAcademic && !isArunBusinessHead;
  const showManageAdmin = isSuperAdmin;
  const showStudyMaterials = (isSuperAdmin || isRth || isTth || isTechnicalLead || isAcademicTrainer) && showPlacementAndAcademic;
  const showExams = (isSuperAdmin || isTpo || isRth || isTth || isTechnicalLead || isAcademicTrainer) && showPlacementAndAcademic;
  const showStudentApps = isTpo && !isSuperAdmin && showPlacementAndAcademic;
  const showIssues = !isArunBusinessHead && (isTpo || isSuperAdmin || ((isBranchManager || isRth) && showPlacementAndAcademic) || userRole.includes('ZONAL')) && showPlacementAndAcademic;

  const getDriveImage = (url) => {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
    return match ? `https://lh3.googleusercontent.com/d/${match[1]}` : url;
  };
  
  const profilePhotoUrl = getDriveImage(tpoData.photo);
  const isActive = (path) => location.pathname.startsWith(path) ? 'var(--accent-primary)' : '#94a3b8';

  const handleLogout = () => { localStorage.removeItem('tpoData'); navigate('/'); };
  const handleNav = (path) => { setIsDrawerOpen(false); navigate(path); };
  const isAdminSectionOpen = key => !canCollapseAdminNav || adminNavSections[key] !== false;
  const toggleAdminSection = key => setAdminNavSections(current => {
    const next = { ...current, [key]: current[key] === false };
    try { localStorage.setItem('ipcs-admin-nav-sections-v2', JSON.stringify(next)); } catch { /* State remains for this session. */ }
    return next;
  });
  const navSectionHeading = (key, label, style = {}) => canCollapseAdminNav
    ? <button type="button" className="pd-divider-label pd-section-toggle" style={style} aria-expanded={isAdminSectionOpen(key)} onClick={() => toggleAdminSection(key)}>{label}<CaretDown size={15} className={isAdminSectionOpen(key) ? '' : 'collapsed'} /></button>
    : <span className="pd-divider-label" style={style}>{label}</span>;

  const renderAvatar = () => {
    const initial = tpoData.name ? String(tpoData.name).charAt(0).toUpperCase() : '?';
    if (!profilePhotoUrl || profilePhotoUrl === 'N/A' || imgError) return <span style={{ fontSize: '1.2rem', fontWeight: 'bold', color: '#ffffff' }}>{initial}</span>;
    return <img src={profilePhotoUrl} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={() => setImgError(true)} />;
  };

  const sectionTheme = location.pathname.startsWith('/assets') ? 'assets' : location.pathname.startsWith('/academic') ? 'academic' : location.pathname.startsWith('/media') ? 'media' : location.pathname.startsWith('/clients') ? 'partners' : 'placement';
  const dashboardPath = '/dashboard';
  const defaultBackPath = isAssetWorkspace ? '/assets/dashboard' : '/dashboard';
  const designerAllowedPath = ['/career-hub', '/game-pal', '/events'].some(path => location.pathname === path || location.pathname.startsWith(`${path}/`)) || location.pathname.startsWith('/media');

  if (isDesignerWorkspace && !designerAllowedPath) return <Navigate to="/career-hub" replace />;
  if (isAssetWorkspace && !location.pathname.startsWith('/assets')) return <Navigate to="/assets/dashboard" replace />;
  if (isTerritoryManager && location.pathname.startsWith('/assets')) return <Navigate to="/dashboard" replace />;
  if (!canViewClients && location.pathname.startsWith('/clients')) return <Navigate to="/students" replace />;
  if (!canViewPlacementDrives && location.pathname.startsWith('/placement-drives')) return <Navigate to="/dashboard" replace />;
  if (isTechnicalLead && location.pathname.startsWith('/exams/') && !location.pathname.startsWith('/exams/technical')) return <Navigate to="/exams/technical?view=results" replace />;
  if (isRth && location.pathname.startsWith('/exams/talentino')) return <Navigate to="/exams" replace />;

  if (isAcademicTrainer) {
    if (!location.pathname.startsWith('/academic')) return <Navigate to="/academic" replace />;
    return <TrainerPortalShell user={tpoData}>{children}</TrainerPortalShell>;
  }

  if (location.pathname.startsWith('/assets')) return <AssetPortalShell user={tpoData}>{children}</AssetPortalShell>;
  if (location.pathname.startsWith('/media')) return <MediaPortalShell user={tpoData}>{children}</MediaPortalShell>;

  return (
    <div className={`app-layout app-section-${sectionTheme}`}>
      <main className="main-content">
        <header className="top-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 30px', border: 'none' }}>
          <div className="header-left" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
            <img src="https://lh3.googleusercontent.com/d/1VqmH9-l2lBHErJPW1tCjtCu-SrTEMPtN" alt="IPCS Logo" style={{ height: '35px', objectFit: 'contain' }} />
            {talenzoLogoError ? <span className="header-talenzo-fallback">TALENZO</span> : <img className="header-talenzo-logo" src="https://lh3.googleusercontent.com/d/1bHpUfH_578DmfityB9cOgFNYhbBGdG9J" alt="Talenzo Logo" onError={() => setTalenzoLogoError(true)} />}
          </div>

          <div className="header-actions" style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <div style={{ position: 'relative' }}>
              <button className="icon-btn" onClick={() => setIsNotifOpen(!isNotifOpen)} style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}>
                <Bell size={24} weight="fill" />
                {notifications.length > 0 && <span style={{ position: 'absolute', top: '-2px', right: '-2px', width: '10px', height: '10px', background: '#ef4444', borderRadius: '50%', border: '2px solid var(--bg-dark)' }}></span>}
              </button>

              {isNotifOpen && (
                <div className="notification-panel" style={{ position: 'absolute', top: '40px', right: '0', background: '#0f1523', border: '1px solid #1e293b', borderRadius: '12px', width: '350px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)', zIndex: 9999, overflow: 'hidden' }}>
                  <div style={{ padding: '15px', borderBottom: '1px solid #1e293b', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff' }}>
                    Activity Notifications
                    <span style={{ fontSize: '0.7rem', background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)', padding: '3px 8px', borderRadius: '10px' }}>Live Updates</span>
                  </div>
                  <div style={{ padding: '0', maxHeight: '350px', overflowY: 'auto' }}>
                    {notifications.length === 0 ? (
                      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No recent activity.</div>
                    ) : (
                      notifications.map(notif => (
                        <div key={notif.key} style={{ padding: '15px', display: 'flex', gap: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <div style={{ background: notif.bg, color: notif.color, width: '35px', height: '35px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{notif.icon}</div>
                          <div>
                            <div style={{ fontSize: '0.9rem', color: '#fff', fontWeight: 'bold', marginBottom: '3px' }}>{notif.title}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>{notif.desc}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '5px' }}>{formatPortalDateTime(notif.time, 'Recently')}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="header-profile" onClick={() => setIsDrawerOpen(true)} style={{ cursor: 'pointer' }}>
              <div className="header-avatar" style={{ width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--card-border)', border: '2px solid rgba(255,255,255,0.1)' }}>{renderAvatar()}</div>
            </div>
          </div>
        </header>

        {approvalToast && (
          <div role="status" aria-live="polite" style={{ position: 'fixed', top: 82, right: 24, zIndex: 100000, width: 'min(420px, calc(100vw - 32px))', padding: '15px 16px', borderRadius: 15, border: `1px solid ${approvalToast.decision === 'Rejected' ? 'rgba(248,113,113,.42)' : 'rgba(52,211,153,.4)'}`, background: 'linear-gradient(135deg, rgba(15,23,42,.98), rgba(8,15,28,.98))', boxShadow: '0 18px 50px rgba(0,0,0,.45)', color: '#e2e8f0', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ color: approvalToast.decision === 'Rejected' ? '#f87171' : '#34d399', flexShrink: 0, paddingTop: 2 }}>{approvalToast.decision === 'Rejected' ? <XCircle size={22} weight="fill" /> : <CheckCircle size={22} weight="fill" />}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ display: 'block', color: '#f8fafc', fontSize: 14, marginBottom: 4 }}>{approvalToast.title}</strong>
              <span style={{ display: 'block', color: '#aebbd0', fontSize: 13, lineHeight: 1.45 }}>{approvalToast.desc}</span>
              <span style={{ display: 'block', color: '#64748b', fontSize: 11, marginTop: 7 }}>{formatPortalDateTime(approvalToast.time, 'Just now')}</span>
            </div>
            <button type="button" aria-label="Dismiss notification" onClick={() => setApprovalToast(null)} style={{ border: 0, background: 'transparent', color: '#94a3b8', cursor: 'pointer', padding: 0, fontSize: 18 }}>×</button>
          </div>
        )}

        <div className="page-container" style={{ padding: '20px 30px', position: 'relative' }} onClick={() => setIsNotifOpen(false)}>
          {sheetAccess === 'view' && <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, padding: '11px 14px', border: '1px solid rgba(45,212,191,.3)', borderRadius: 11, background: 'rgba(13,148,136,.09)', color: '#a5f3e7', fontSize: '.84rem', fontWeight: 700 }}><ShieldCheck size={18} /> Read-only access · You can view portal records, but cannot change records or send messages.</div>}
          {!location.pathname.startsWith('/assets') && !['/dashboard', '/trainer', '/academic'].includes(location.pathname) && location.pathname !== '/media/dashboard' && !location.pathname.includes('/academic/') && (
            <div style={{ marginBottom: '25px' }}>
              <button onClick={() => navigate(defaultBackPath)} style={{ background: 'transparent', border: '1px solid var(--card-border)', color: 'var(--text-muted)', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 'bold', transition: '0.2s' }}>
                <CaretLeft weight="bold" size={16} /> Back to Dashboard
              </button>
            </div>
          )}
          {children}
        </div>
      </main>

      <div className={`premium-drawer-overlay ${isDrawerOpen ? 'open' : ''}`} onClick={(e) => { if(e.target.classList.contains('premium-drawer-overlay')) setIsDrawerOpen(false); }}>
        <div className="premium-drawer-card">
          
          <div className="pd-header">
            <div className="pd-close-btn" onClick={() => setIsDrawerOpen(false)}>
              <X size={18} weight="bold" />
            </div>
            <div className="pd-profile-group">
              <div className="pd-avatar-ring">
                <div className="pd-avatar-inner">{renderAvatar()}</div>
              </div>
              <h3 className="pd-name">{tpoData.name}</h3>
              <p className="pd-role">{tpoData.role || 'User'}</p>
            </div>
          </div>

          <div className="pd-nav-list">
            <>
            {!isDesignerWorkspace && !isAssetWorkspace && <div className={`pd-nav-item ${location.pathname === dashboardPath || location.pathname === '/dashboard' ? 'active' : ''}`} onClick={() => handleNav(dashboardPath)}><SquaresFour size={22} /><span>Dashboard</span></div>}
            {isDesignerWorkspace && <>
              {navSectionHeading('designer-events', 'Events', { marginTop: '15px' })}
              <div className={`pd-nav-item ${isActive('/events') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/events')}><CalendarStar size={22} /><span>All Branch Events</span></div>
            </>}
            
            {showPlacementAndAcademic && !isAssetWorkspace && (
              <>
                {/* 🚨 PLACEMENT MENU */}
                {navSectionHeading('placement', 'Main Menu')}
                <div className="pd-nav-section-content" hidden={!isAdminSectionOpen('placement')}>
                <div className={`pd-nav-item ${isActive('/students') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/students')}><Users size={22} weight={isActive('/students') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Students Directory</span></div>
                {showReferrals && <div className={`pd-nav-item ${isActive('/referrals') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/referrals')}><UsersThree size={22} weight={isActive('/referrals') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Referrals</span></div>}
                {showIssues && <div className={`pd-nav-item ${isActive('/issues') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/issues')}><Headset size={22} weight={isActive('/issues') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Issue Resolution</span></div>}
                {showTracker && <div className={`pd-nav-item ${isActive('/tracker') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/tracker')}><Files size={22} weight={isActive('/tracker') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Job &amp; Drive Tracker</span></div>}
                {showReports && <div className={`pd-nav-item ${isActive('/reports') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/reports')}><ChartBar size={22} weight={isActive('/reports') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Reports</span></div>}
                <div className={`pd-nav-item ${isActive('/placed') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/placed')}><Trophy size={22} weight={isActive('/placed') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Placed Students</span></div>
                {showStudentApps && <div className={`pd-nav-item ${isActive('/applications') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/applications')}><ListChecks size={22} weight={isActive('/applications') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Student Apps</span></div>}
                {isHiringInboxOwner && <div className={`pd-nav-item ${isActive('/hiring-inquiries') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/hiring-inquiries')}><Briefcase size={22} weight={isActive('/hiring-inquiries') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Hire from us requests</span></div>}
                {isHiringInboxOwner && <div className={`pd-nav-item ${isActive('/corporate-mailbox') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/corporate-mailbox')}><EnvelopeSimple size={22} weight={isActive('/corporate-mailbox') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Corporate Mail</span></div>}
                {isHiringInboxOwner && <div className={`pd-nav-item ${isActive('/delete-approvals') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/delete-approvals')}><ShieldCheck size={22} weight={isActive('/delete-approvals') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Delete record approvals</span></div>}
                {isHiringInboxOwner && <div className={`pd-nav-item ${isActive('/student-edit-approvals') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/student-edit-approvals')}><PencilSimple size={22} weight={isActive('/student-edit-approvals') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Student detail approvals</span></div>}
                {isHiringInboxOwner && <div className={`pd-nav-item ${isActive('/student-account-deletion-approvals') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/student-account-deletion-approvals')}><UserMinus size={22} weight={isActive('/student-account-deletion-approvals') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Student account deletion</span></div>}
                <div className={`pd-nav-item ${isActive('/vacancies') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/vacancies')}><Briefcase size={22} weight={isActive('/vacancies') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Vacancies</span></div>
                {canViewPlacementDrives && (!isTpo || isSuperAdmin) && <div className={`pd-nav-item ${isActive('/placement-drives') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/placement-drives')}><IdentificationCard size={22} weight={isActive('/placement-drives') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Placement Drives</span></div>}
                {canViewClients && <div className={`pd-nav-item ${isActive('/clients') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/clients')}><Handshake size={22} weight={isActive('/clients') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Clients & Partners</span></div>}
                </div>

                {/* 🚨 ACADEMIC & OPS (RESTORED) */}
                {!isArunBusinessHead && navSectionHeading('ops', 'Academic & Ops', { marginTop: '15px' })}
                {!isArunBusinessHead && <div className="pd-nav-section-content" hidden={!isAdminSectionOpen('ops')}>
                {!isSuperAdmin && <div className={`pd-nav-item ${isActive('/events') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/events')}><CalendarStar size={22} weight={isActive('/events') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Events</span></div>}
                <div className={`pd-nav-item ${isActive('/talentino') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/talentino')}><UserCheck size={22} weight={isActive('/talentino') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Talentino</span></div>
                {isAcademicTrainer && <div className={`pd-nav-item ${isActive('/academic') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/academic')}><GraduationCap size={22} weight={isActive('/academic') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Training &amp; Academics</span></div>}
                {showStudyMaterials && <div className={`pd-nav-item ${isActive('/study-materials') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/study-materials')}><Book size={22} weight={isActive('/study-materials') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Study Materials</span></div>}
                {showExams && <div className={`pd-nav-item ${isActive('/exams') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/exams')}><FileText size={22} weight={isActive('/exams') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Exams Hub</span></div>}
                </div>}

              </>
            )}

            {/* Standalone Media & Design Studio entry point */}
            {(isSuperAdmin || isDesigner) && !isArunBusinessHead && (
              <div className={`pd-nav-item ${location.pathname.startsWith('/media') ? 'active' : ''}`} onClick={() => handleNav('/media/dashboard')}>
                <PaintBrush size={22} weight={location.pathname.startsWith('/media') ? 'fill' : 'regular'} /> <span>Media &amp; Design Studio</span>
              </div>
            )}

            {(isSuperAdmin || isBranchManager || isAssetManager) && !isDesigner && !isTerritoryManager && !isArunBusinessHead && (
              <div className={`pd-nav-item ${location.pathname.startsWith('/assets') ? 'active' : ''}`} onClick={() => handleNav('/assets/dashboard')}>
                <Package size={22} weight={location.pathname.startsWith('/assets') ? 'fill' : 'regular'} /> <span>Asset Management</span>
              </div>
            )}

            {showManageAdmin && (
              <>
                {navSectionHeading('system', 'System Admin', { marginTop: '15px' })}
                <div className="pd-nav-section-content" hidden={!isAdminSectionOpen('system')}>
                {!isArunBusinessHead && <div className={`pd-nav-item ${isActive('/branches') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/branches')}>
                  <MapPin size={22} weight={isActive('/branches') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Manage Branches</span>
                </div>}
                <div className={`pd-nav-item ${isActive('/admin/corporate-training') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/admin/corporate-training')}>
                  <GraduationCap size={22} weight={isActive('/admin/corporate-training') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Corporate Training</span>
                </div>
                <div className={`pd-nav-item ${isActive('/events') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/events')}>
                  <CalendarStar size={22} weight={isActive('/events') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Events</span>
                </div>
                {!isArunBusinessHead && <div className={`pd-nav-item ${isActive('/courses') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/courses')}>
                  <Bookmarks size={22} weight={isActive('/courses') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Manage Courses</span>
                </div>}
                {!isArunBusinessHead && <div className={`pd-nav-item ${isActive('/users') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/users')}>
                  <ShieldCheck size={22} weight={isActive('/users') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>User Management</span>
                </div>}
                <div className={`pd-nav-item ${isActive('/security-logs') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/security-logs')}>
                  <ShieldCheck size={22} weight={isActive('/security-logs') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Security Logs</span>
                </div>
                </div>
              </>
            )}

            {isHiringInboxOwner && <div className={`pd-nav-item ${isActive('/placement-reconciliation') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/placement-reconciliation')}>
              <ClipboardText size={22} weight={isActive('/placement-reconciliation') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Placement Reconciliation</span>
            </div>}
            {!isAssetWorkspace && navSectionHeading('career', 'News & Games', { marginTop: '15px' })}
            {!isAssetWorkspace && <div className="pd-nav-section-content" hidden={!isAdminSectionOpen('career')}>
              <div className={`pd-nav-item ${location.pathname.startsWith('/career-hub') ? 'active' : ''}`} onClick={() => handleNav('/career-hub')}><Newspaper size={22} /><span>News &amp; Blog</span></div>
              <div className={`pd-nav-item ${location.pathname.startsWith('/game-pal') ? 'active' : ''}`} onClick={() => handleNav('/game-pal')}><Brain size={22} weight={location.pathname.startsWith('/game-pal') ? 'fill' : 'regular'} /><span>GamePal</span></div>
            </div>}
            {!isDesignerWorkspace && !isAssetWorkspace && <>
              {navSectionHeading('preferences', 'Preferences', { marginTop: '15px' })}
              <div className="pd-nav-section-content" hidden={!isAdminSectionOpen('preferences')}>
              <div className={`pd-nav-item ${isActive('/settings') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() => handleNav('/settings')}>
                <Gear size={22} weight={isActive('/settings') === 'var(--accent-primary)' ? 'fill' : 'regular'} /> <span>Settings</span>
              </div>
              </div>
            </>}
            </>
          </div>

          <div className="pd-footer">
            <button className="pd-logout-btn hover-lift" onClick={handleLogout}>
              <SignOut size={20} weight="bold" /> Logout
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .premium-drawer-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(2, 6, 23, 0.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); z-index: 9999; opacity: 0; pointer-events: none; transition: opacity 0.3s ease; }
        .premium-drawer-overlay.open { opacity: 1; pointer-events: all; }
        .premium-drawer-card { position: absolute; top: 20px; right: -350px; bottom: 20px; width: 320px; background: #12121f; border-radius: 28px; display: flex; flex-direction: column; box-shadow: -15px 15px 40px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.05); transition: right 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); overflow: hidden; }
        .premium-drawer-overlay.open .premium-drawer-card { right: 20px; }
        @media (max-width: 480px) { .premium-drawer-card { top: 0; bottom: 0; right: -100%; width: 85%; border-radius: 20px 0 0 20px; } .premium-drawer-overlay.open .premium-drawer-card { right: 0; } }
        .pd-header { padding: 30px 20px 20px 20px; display: flex; flex-direction: column; align-items: center; position: relative; }
        .pd-close-btn { position: absolute; top: 20px; right: 20px; width: 32px; height: 32px; background: rgba(255,255,255,0.05); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #94a3b8; cursor: pointer; transition: 0.2s; }
        .pd-close-btn:hover { background: rgba(239, 68, 68, 0.1); color: #ef4444; transform: rotate(90deg); }
        .pd-profile-group { display: flex; flex-direction: column; align-items: center; text-align: center; }
        .pd-avatar-ring { width: 76px; height: 76px; border-radius: 50%; background: linear-gradient(135deg, var(--accent-primary), var(--accent-primary)); padding: 3px; margin-bottom: 12px; box-shadow: 0 4px 15px rgba(56, 189, 248, 0.3); }
        .pd-avatar-inner { width: 100%; height: 100%; border-radius: 50%; background: #0f1523; overflow: hidden; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: bold; font-size: 1.5rem; }
        .pd-avatar-inner img { width: 100%; height: 100%; object-fit: cover; }
        .pd-name { margin: 0 0 4px 0; color: #f8fafc; font-size: 1.2rem; font-weight: 700; letter-spacing: -0.5px; }
        .pd-role { margin: 0; color: #94a3b8; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; }
        .pd-divider-label { display: block; color: #475569; font-size: 0.65rem; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 800; margin: 10px 0 8px 15px; }
        .pd-section-toggle { width: calc(100% - 12px); display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; border: 0; border-radius: 9px; color: #71839b; text-align: left; background: transparent; cursor: pointer; }
        .pd-section-toggle:hover { color: #cbd8e8; background: rgba(255,255,255,.035); }
        .pd-section-toggle svg { transition: transform .2s ease; }
        .pd-section-toggle svg.collapsed { transform: rotate(-90deg); }
        .pd-nav-section-content[hidden] { display: none !important; }
        .pd-nav-list { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 0 15px; display: flex; flex-direction: column; gap: 6px; scrollbar-width: thin; }
        .pd-nav-list::-webkit-scrollbar { width: 4px; }
        .pd-nav-list::-webkit-scrollbar-track { background: transparent; }
        .pd-nav-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        .pd-nav-item { display: flex; align-items: center; gap: 15px; padding: 12px 18px; border-radius: 16px; color: #94a3b8; font-size: 0.95rem; font-weight: 600; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); }
        .pd-nav-item:hover { background: rgba(255,255,255,0.03); color: #e2e8f0; transform: translateX(4px); }
        
        .pd-nav-item.active { background: linear-gradient(135deg, var(--accent-primary), color-mix(in srgb, var(--accent-primary) 72%, #111827)); color: #ffffff; box-shadow: 0 8px 20px -6px var(--accent-glow); }
        .pd-nav-item.active-acad { background: linear-gradient(135deg, #10b981, #059669); color: #ffffff; box-shadow: 0 8px 20px -6px rgba(16, 185, 129, 0.6); }
        .header-talenzo-logo { display: block; width: 160px; height: 46px; object-fit: contain; object-position: left center; filter: brightness(1.16) contrast(1.8); mix-blend-mode: screen; }
        .header-talenzo-fallback { width: 160px; color: #22d3ee; font-size: 1rem; font-style: italic; font-weight: 900; letter-spacing: .08em; }
        @media (max-width: 520px) { .header-talenzo-logo { width: 122px; height: 38px; } }

        .pd-footer { padding: 20px; background: rgba(0,0,0,0.1); }
        .pd-logout-btn { width: 100%; background: #fff; color: #0f172a; border: none; padding: 14px; border-radius: 14px; font-weight: 800; font-size: 0.95rem; display: flex; align-items: center; justify-content: center; gap: 10px; cursor: pointer; transition: 0.2s ease; }
        .pd-logout-btn:hover { background: #ef4444; color: #fff; box-shadow: 0 8px 20px -6px rgba(239, 68, 68, 0.5); }
      `}</style>
    </div>
  );
}
