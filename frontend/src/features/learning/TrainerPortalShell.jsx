import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight, BookOpen, Buildings, Brain, CalendarCheck, ChalkboardTeacher,
  ClipboardText, GraduationCap, List, Notebook, SignOut, SquaresFour, UsersFour, X,
} from '@phosphor-icons/react';
import { getTrainerAssignments } from './academicScope';
import './TrainerPortalShell.css';

const tabs = [
  { name: 'Overview', path: '/academic', icon: SquaresFour, description: 'Your teaching snapshot' },
  { name: 'Branches', path: '/academic/branches', icon: Buildings, description: 'Learners by branch' },
  { name: 'Leave approvals', path: '/academic/leaves', icon: ClipboardText, description: 'Review learner requests' },
  { name: 'Student training', path: '/academic/training', icon: GraduationCap, description: 'Learning plans and progress' },
  { name: 'Batches', path: '/academic/batches', icon: UsersFour, description: 'Organize learner groups' },
  { name: 'Daily sessions', path: '/academic/sessions', icon: ChalkboardTeacher, description: 'Record classes and topics' },
  { name: 'Attendance', path: '/academic/attendance', icon: CalendarCheck, description: 'Take and review attendance' },
  { name: 'Syllabus & topics', path: '/academic/topics', icon: BookOpen, description: 'Plan course topics' },
  { name: 'Digital diary', path: '/academic/diary', icon: Notebook, description: 'Learner notes and milestones' },
  { name: 'Mind Gym', path: '/academic/brain-gym', icon: Brain, description: 'Learning activities' },
];

const initials = value => String(value || 'Trainer').trim().split(/\s+/).map(word => word[0]).join('').slice(0, 2).toUpperCase();
const photoUrl = value => {
  const url = String(value || '').trim();
  if (!url || /^n\/?a$/i.test(url)) return '';
  const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
  return match ? `https://lh3.googleusercontent.com/d/${match[1]}` : url;
};

export default function TrainerPortalShell({ user, children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const { branches, courses } = useMemo(() => getTrainerAssignments(user), [user]);
  const activeTab = tabs.find(tab => location.pathname === tab.path || (tab.path !== '/academic' && location.pathname.startsWith(`${tab.path}/`)))
    || (location.pathname.startsWith('/academic') ? tabs[0] : null);
  const photo = photoUrl(user?.photo);
  const localDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date());

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = event => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const logout = () => {
    localStorage.removeItem('tpoData');
    navigate('/', { replace: true });
  };

  return (
    <div className="trainer-portal-shell">
      <header className="trainer-portal-topbar">
        <button type="button" className="trainer-brand-lockup" onClick={() => navigate('/academic')} aria-label="Go to trainer overview">
          <span className="trainer-brand-mark"><StudioMark /></span>
          <span><b>IPCS</b><small>YOUR TRAINING STUDIO</small></span>
        </button>
        <div className="trainer-breadcrumb"><span>TRAINER STUDIO</span><i>/</i><b>{activeTab?.name || 'Workspace'}</b></div>
        <div className="trainer-topbar-actions">
          <span className="trainer-online-status"><i /> ONLINE</span>
          <button type="button" className={`trainer-profile-trigger${menuOpen ? ' is-open' : ''}`} onClick={() => setMenuOpen(open => !open)} aria-expanded={menuOpen} aria-controls="trainer-navigation-drawer" aria-label={`${menuOpen ? 'Close' : 'Open'} trainer menu for ${user?.name || 'trainer'}`}>
            <span className="trainer-profile-avatar">{photo ? <img src={photo} alt="" /> : initials(user?.name)}</span>
            <span className="trainer-profile-trigger-copy"><b>{user?.name || 'Trainer'}</b><small>{activeTab?.name || 'Trainer workspace'}</small></span>
            <List className="trainer-profile-menu-icon" size={18} weight="bold" />
          </button>
        </div>
      </header>

      <main className="trainer-portal-main">
        <section className="trainer-page-intro" aria-label="Current trainer workspace">
          <div className="trainer-page-intro-mark"><GraduationCap size={19} weight="duotone" /></div>
          <div><span>YOUR TRAINING STUDIO</span><h1>{activeTab?.name || 'Trainer workspace'}</h1><p>{activeTab?.description || 'Your learners, classes, and progress in one place.'}</p></div>
          <div className="trainer-page-date"><span>TODAY · INDIA</span><b>{localDate}</b></div>
        </section>
        <div className="trainer-portal-content">{children}</div>
      </main>

      {menuOpen && <>
        <button type="button" className="trainer-drawer-backdrop" onClick={() => setMenuOpen(false)} aria-label="Close trainer menu" />
        <aside id="trainer-navigation-drawer" className="trainer-navigation-drawer" aria-label="Trainer navigation">
          <div className="trainer-drawer-head">
            <div><span>IPCS LEARNING</span><h2>Your workspace</h2></div>
            <button type="button" className="trainer-drawer-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={19} /></button>
          </div>

          <section className="trainer-drawer-identity">
            <span className="trainer-drawer-avatar">{photo ? <img src={photo} alt="" /> : initials(user?.name)}</span>
            <div><span>WELCOME BACK</span><b>{user?.name || 'Trainer'}</b><small>{user?.role || 'Academic trainer'}</small></div>
            <i title="Signed in" />
          </section>

          <section className="trainer-drawer-assignment">
            <div className="trainer-drawer-section-title">YOUR ASSIGNMENT <span><i /> LIVE</span></div>
            <div className="trainer-assignment-group"><span>COURSES</span><div>{courses.length ? courses.map(course => <i key={course}><BookOpen size={13} />{course}</i>) : <small>Course assignment pending</small>}</div></div>
            <div className="trainer-assignment-group branch-assignment"><span>BRANCHES</span><div>{branches.length ? branches.map(branch => <i key={branch}><Buildings size={13} />{branch}</i>) : <small>Branch assignment pending</small>}</div></div>
          </section>

          <nav className="trainer-drawer-nav" aria-label="Trainer portal pages">
            <span className="trainer-drawer-nav-label">WORKSPACE</span>
            {tabs.map((tab, index) => {
              const Icon = tab.icon;
              const active = activeTab?.path === tab.path;
              return <button type="button" key={tab.path} className={`trainer-drawer-link trainer-tool-tone-${index % 8}${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(tab.path)}>
                <span className="trainer-drawer-link-icon"><Icon size={18} weight="duotone" /></span>
                <span><b>{tab.name}</b><small>{tab.description}</small></span>
                <small className="trainer-drawer-number">{String(index + 1).padStart(2, '0')}</small>
              </button>;
            })}
          </nav>

          <footer className="trainer-drawer-footer">
            <div className="trainer-drawer-footer-note"><SparkleMark /><span><b>Every learner has a next step.</b><small>Your teaching workspace is ready.</small></span></div>
            <button type="button" className="trainer-logout-button" onClick={logout}><SignOut size={17} /> Sign out <ArrowRight size={15} /></button>
            <small className="trainer-sidebar-footnote">IPCS · SECURE LEARNING WORKSPACE</small>
          </footer>
        </aside>
      </>}
    </div>
  );
}

function SparkleMark() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.7 14.1 9.9 21.3 12l-7.2 2.1L12 21.3l-2.1-7.2L2.7 12l7.2-2.1L12 2.7Z" fill="currentColor" /></svg>;
}

function StudioMark() {
  return <svg className="trainer-studio-svg" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 13.2 16 7l11 6.2L16 19.5 5 13.2Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/><path d="M9.3 15.8v5.1c3.8 3.2 9.6 3.2 13.4 0v-5.1M27 13.5v7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><path d="M13 23.7h6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="27" cy="21.8" r="1.3" fill="currentColor"/></svg>;
}
