import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { 
  ShieldCheck, CircleNotch,
  Eye, Prohibit
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import { formatPortalDateTime, parsePortalDateTime } from '../../utils/dateFormat';
import { isArunBusinessHeadAccount } from '../../utils/roleAccess';

const formatActiveDuration = value => {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  if (hours) return `${hours} hr ${minutes} min`;
  if (minutes) return `${minutes} min ${remainder} sec`;
  return `${remainder} sec`;
};

export default function SecurityActivity() {
  const tpoData = JSON.parse(localStorage.getItem('tpoData') || '{}');
  const isSuperAdmin = tpoData?.accessType === 'superadmin';
  const canViewSecurityLogs = isSuperAdmin || isArunBusinessHeadAccount(tpoData);

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [deviceFilter, setDeviceFilter] = useState('All');
  const [selectedRole, setSelectedRole] = useState('');
  const [activityFilter, setActivityFilter] = useState('All');
  const [selectedUser, setSelectedUser] = useState(null);
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!selectedUser) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => { if (event.key === 'Escape') setSelectedUser(null); };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [selectedUser]);

  useEffect(() => {
    let active = true;
    const fetchLogs = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/admin/security-logs`);
        if (active && res.data.success) {
          setLogs(res.data.logs || []);
        }
      } catch (err) { console.error("Failed to load security logs", err); } finally { if (active) setLoading(false); }
    };
    if (!canViewSecurityLogs) return () => { active = false; };
    fetchLogs();
    const refreshTimer = window.setInterval(fetchLogs, 120_000);
    return () => { active = false; window.clearInterval(refreshTimer); };
  }, [canViewSecurityLogs]);

  if (!canViewSecurityLogs) {
    return (
      <Layout>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', textAlign: 'center' }}>
          <Prohibit size={64} color="#ef4444" weight="fill" style={{ marginBottom: '20px' }} />
          <h2>Restricted Security Module</h2>
          <p style={{ color: 'var(--text-muted)' }}>This account is not authorized to inspect user security logs.</p>
        </div>
      </Layout>
    );
  }

  const uniqueUsersMap = new Map();
  logs.forEach(log => {
    const email = (log.email || '').toLowerCase();
    if (!email) return;
    if (!uniqueUsersMap.has(email)) {
      uniqueUsersMap.set(email, { ...log, history: [log] });
    } else {
      uniqueUsersMap.get(email).history.push(log);
    }
  });
  
  const uniqueUsersList = Array.from(uniqueUsersMap.values());
  const uniqueRoles = [...new Set(uniqueUsersList.map(l => l.role).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  const getLoginAgeDays = user => {
    const date = parsePortalDateTime(user.lastActivityAt || user.timestamp);
    return date ? Math.max(0, Math.floor((currentTime - date.getTime()) / 86_400_000)) : null;
  };
  const getActivityClass = user => {
    const age = getLoginAgeDays(user);
    if (age === 0) return 'Active today';
    if (age !== null && age > 7) return 'Inactive';
    if (age !== null) return 'Used this week';
    return 'No login recorded';
  };
  const roleUsers = uniqueUsersList.filter(user => !selectedRole || user.role === selectedRole);

  const filteredUsers = uniqueUsersList.filter(log => {
    const q = searchQuery.toLowerCase();
    const matchQuery = (log.userName || '').toLowerCase().includes(q) ||
                       (log.email || '').toLowerCase().includes(q) ||
                       (log.ipAddress || '').toLowerCase().includes(q) ||
                       (log.branch || '').toLowerCase().includes(q);
    const matchRole = selectedRole ? log.role === selectedRole : roleFilter === 'All' || log.role === roleFilter;
    const matchDevice = deviceFilter === 'All' || log.device === deviceFilter;
    const matchActivity = activityFilter === 'All' || getActivityClass(log) === activityFilter;
    return matchQuery && matchRole && matchDevice && matchActivity;
  });

  const getSessionPresence = log => {
    const activityDate = parsePortalDateTime(log.lastActivityAt || log.timestamp);
    const seenDate = parsePortalDateTime(log.lastSeenAt || log.timestamp);
    const activityAge = activityDate ? currentTime - activityDate.getTime() : Infinity;
    const seenAge = seenDate ? currentTime - seenDate.getTime() : Infinity;
    if (activityAge <= 3 * 60 * 1000) return 'Active Now';
    if (seenAge <= 7 * 60 * 1000) return 'Idle';
    if (!log.lastSeenAt && activityAge < 4 * 60 * 60 * 1000) return 'Signed in';
    return 'Offline';
  };

  return (
    <Layout>
      <div className="page-container" style={{ padding: 0 }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '25px', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <h1 style={{ fontSize: '2rem', margin: '0 0 5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ShieldCheck color="var(--accent-primary)" weight="fill" /> User Login & Security Activity
            </h1>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>
              Review staff sign-ins, devices, and active portal time. Duration is recorded for sign-ins after tracking was enabled; earlier sessions cannot be reconstructed.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px', marginBottom: '25px' }}>
          <div style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '20px', borderRadius: '14px' }}>
            <div style={{ color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '5px' }}>Total Recorded Logins</div>
            <div style={{ fontSize: '2rem', color: 'var(--accent-primary)', fontWeight: 'bold' }}>{logs.filter(log => log.timestamp).length}</div>
          </div>
          <div style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '20px', borderRadius: '14px' }}>
            <div style={{ color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '5px' }}>Unique Staff Accounts</div>
            <div style={{ fontSize: '2rem', color: '#10b981', fontWeight: 'bold' }}>{uniqueUsersList.length}</div>
          </div>
          <div style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '20px', borderRadius: '14px' }}>
            <div style={{ color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '5px' }}>Desktop Workstations</div>
            <div style={{ fontSize: '2rem', color: '#f59e0b', fontWeight: 'bold' }}>{logs.filter(l => l.timestamp && l.device === 'Desktop').length}</div>
          </div>
          <div style={{ background: '#0f1523', border: '1px solid #1e293b', padding: '20px', borderRadius: '14px' }}>
            <div style={{ color: '#94a3b8', fontSize: '0.8rem', textTransform: 'uppercase', marginBottom: '5px' }}>Mobile Logins</div>
            <div style={{ fontSize: '2rem', color: '#a855f7', fontWeight: 'bold' }}>{logs.filter(l => l.timestamp && l.device === 'Mobile').length}</div>
          </div>
        </div>

        <section style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <div><h2 style={{ margin: 0, fontSize: '1.2rem' }}>Staff by role</h2><p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '.86rem' }}>Choose a role to review its users and login activity.</p></div>
            {selectedRole && <button className="btn-secondary" onClick={() => { setSelectedRole(''); setRoleFilter('All'); }}>All roles</button>}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
            {uniqueRoles.map((role, index) => {
              const members = uniqueUsersList.filter(user => user.role === role);
              const activeToday = members.filter(user => getActivityClass(user) === 'Active today').length;
              const inactive = members.filter(user => getActivityClass(user) === 'Inactive').length;
              return <button key={role} onClick={() => { setSelectedRole(role); setRoleFilter('All'); }} style={{ textAlign: 'left', cursor: 'pointer', padding: 16, borderRadius: 14, border: `1px solid ${selectedRole === role ? '#8b5cf6' : '#26354a'}`, background: selectedRole === role ? 'linear-gradient(135deg, rgba(124,58,237,.2), #101827)' : 'linear-gradient(135deg, rgba(14,165,233,.08), #101827)', color: '#e2e8f0' }}>
                <div style={{ color: index % 2 ? '#2dd4bf' : '#a78bfa', fontWeight: 800, fontSize: '.76rem', textTransform: 'uppercase', letterSpacing: '.08em' }}>Role</div>
                <div style={{ fontWeight: 750, fontSize: '1.02rem', margin: '7px 0 12px' }}>{role}</div>
                <div style={{ display: 'flex', gap: 10, color: '#94a3b8', fontSize: '.8rem' }}><span>{members.length} users</span><span style={{ color: '#34d399' }}>{activeToday} today</span><span style={{ color: '#fb7185' }}>{inactive} inactive</span></div>
              </button>;
            })}
          </div>
        </section>

        {selectedRole && <div style={{ marginBottom: 12, color: '#cbd5e1', fontWeight: 700 }}>{selectedRole} · {roleUsers.length} users</div>}
        {selectedRole && <div style={{ display: 'flex', gap: '15px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="text" className="sleek-input" placeholder="Search staff, email, branch, or IP..." style={{ width: '320px' }} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          {!selectedRole && <select className="sleek-select" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}><option value="All">All Roles</option>{uniqueRoles.map(r => <option key={r} value={r}>{r}</option>)}</select>}
          <select className="sleek-select" value={activityFilter} onChange={e => setActivityFilter(e.target.value)}><option value="All">All activity</option><option>Active today</option><option>Used this week</option><option>Inactive</option><option>No login recorded</option></select>
          <select className="sleek-select" value={deviceFilter} onChange={(e) => setDeviceFilter(e.target.value)}>
            <option value="All">All Devices</option>
            <option value="Desktop">Desktop Only</option>
            <option value="Mobile">Mobile Only</option>
            <option value="Tablet">Tablet Only</option>
          </select>
        </div>}

        {selectedRole && <div className="table-container">
          <table className="modern-table" style={{ whiteSpace: 'nowrap' }}>
            <thead>
              <tr>
                <th>User Identity</th>
                <th>Role & Branch</th>
                <th>Latest IP</th>
                <th>Active duration</th>
                <th>Current Status</th>
                <th style={{ textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '3rem' }}><CircleNotch size={32} className="ph-spin" color="var(--accent-primary)" /></td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No login activity matches the criteria.</td></tr>
              ) : (
                filteredUsers.map((user, i) => {
                  const presence = getSessionPresence(user);
                      const activityClass = getActivityClass(user);
                      const ageDays = getLoginAgeDays(user);
                      const activityColor = activityClass === 'Active today' ? '#10b981' : activityClass === 'Inactive' ? '#fb7185' : activityClass === 'Used this week' ? '#f59e0b' : '#94a3b8';
                  const durationTracked = user.activeSeconds !== '' && user.activeSeconds !== null && user.activeSeconds !== undefined;
                  return (
                    <tr key={i}>
                      <td>
                        <span className="primary-text" style={{ fontWeight: 'bold' }}>{user.userName}</span>
                        <span className="sub-text">{user.email}</span>
                      </td>
                      <td>
                        <span className="primary-text">{user.role}</span>
                        <span className="sub-text">{user.branch}</span>
                      </td>
                      <td>
                        <span style={{ color: 'var(--accent-primary)', fontFamily: 'monospace', fontSize: '0.9rem' }}>{user.ipAddress}</span>
                      </td>
                      <td>
                        <span className="primary-text" style={{ fontWeight: 700 }}>{durationTracked ? formatActiveDuration(user.activeSeconds) : 'Not tracked yet'}</span>
                        {user.sessionStartedAt && <span className="sub-text">Since {formatPortalDateTime(user.sessionStartedAt, String(user.sessionStartedAt))}</span>}
                      </td>
                      <td>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 10px', borderRadius: '20px', background: `${activityColor}18`, color: activityColor, fontSize: '0.8rem', fontWeight: 'bold' }}>
                          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: activityColor }}></span>
                          {activityClass}{activityClass === 'Inactive' && ageDays !== null ? ` · ${ageDays} days` : ''}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button 
                          onClick={() => setSelectedUser(user)}
                          style={{ background: 'rgba(56, 189, 248, 0.1)', color: 'var(--accent-primary)', border: '1px solid #0284c7', padding: '6px 12px', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 'bold' }}
                        >
                          <Eye size={16} /> Audit User
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>}

        {selectedUser && typeof document !== 'undefined' && createPortal(
          <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSelectedUser(null); }} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(2,6,14,.78)', backdropFilter: 'blur(7px)', zIndex: 100300, display: 'grid', placeItems: 'center', padding: '18px' }}>
            <div role="dialog" aria-modal="true" aria-labelledby="security-user-history-title" style={{ maxWidth: '700px', width: '100%', maxHeight: 'min(86dvh, 800px)', display: 'flex', flexDirection: 'column', background: 'linear-gradient(145deg, #172338, #0f1523)', border: '1px solid rgba(56,189,248,.5)', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 30px 90px rgba(0,0,0,.5)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, borderBottom: '1px solid #1e293b', padding: '18px 22px', flexShrink: 0 }}>
                <div>
                  <h3 id="security-user-history-title" style={{ margin: 0, fontSize: '1.3rem', color: '#fff' }}>Login History: {selectedUser.userName || 'Staff user'}</h3>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{selectedUser.email} • {selectedUser.role}</span>
                </div>
                <button type="button" onClick={() => setSelectedUser(null)} style={{ background: '#0b1320', border: '1px solid #334155', borderRadius: 9, padding: '8px 11px', color: '#cbd5e1', cursor: 'pointer' }}>Close</button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '18px 22px 22px', overflowY: 'auto', overscrollBehavior: 'contain' }}>
                {(() => {
                  const today = new Date();
                  const year = today.getFullYear();
                  const month = today.getMonth();
                  const firstWeekday = new Date(year, month, 1).getDay();
                  const daysInMonth = new Date(year, month + 1, 0).getDate();
                  const usedDays = new Set((selectedUser.history || []).map(item => {
                    const date = parsePortalDateTime(item.lastActivityAt || item.timestamp);
                    return date ? `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}` : '';
                  }).filter(Boolean));
                  return <section style={{ background: '#0d1725', border: '1px solid #26354a', borderRadius: 12, padding: 14, marginBottom: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
                      <strong>{today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })} login calendar</strong>
                      <span style={{ color: '#94a3b8', fontSize: '.76rem' }}>Green = login recorded · Red × = no login recorded</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(30px, 1fr))', gap: 5, textAlign: 'center', color: '#94a3b8', fontSize: '.7rem', marginBottom: 5 }}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(30px, 1fr))', gap: 5, textAlign: 'center' }}>
                      {Array.from({ length: firstWeekday }, (_, index) => <span key={`blank-${index}`} />)}
                      {Array.from({ length: daysInMonth }, (_, index) => {
                        const day = index + 1;
                        if (day > today.getDate()) return <span key={day} title="Future date" style={{ minHeight: 32, display: 'grid', placeItems: 'center', borderRadius: 999, color: '#475569', fontSize: '.75rem' }}>{day}</span>;
                        const used = usedDays.has(`${year}-${month}-${day}`);
                        return <span key={day} title={used ? 'Login recorded' : 'No login recorded'} style={{ minHeight: 32, display: 'grid', placeItems: 'center', borderRadius: 999, background: used ? 'rgba(16,185,129,.17)' : 'rgba(244,63,94,.1)', border: `1px solid ${used ? 'rgba(16,185,129,.45)' : 'rgba(244,63,94,.25)'}`, color: used ? '#34d399' : '#fb7185', fontSize: '.75rem', fontWeight: 700 }}>{used ? `● ${day}` : `× ${day}`}</span>;
                      })}
                    </div>
                  </section>;
                })()}
                {(Array.isArray(selectedUser.history) ? selectedUser.history : []).length ? selectedUser.history.map((item, idx) => (
                  <div key={`${item.timestamp || 'login'}-${idx}`} style={{ background: '#111b2b', border: '1px solid #26354a', borderRadius: '10px', padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ color: '#fff', fontWeight: 'bold', fontSize: '0.95rem' }}>{item.os} • {item.browser} ({item.device})</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '4px' }}>IP Network: <span style={{ fontFamily: 'monospace', color: 'var(--accent-primary)' }}>{item.ipAddress}</span></div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: '#10b981', fontSize: '0.8rem', fontWeight: 'bold' }}>{item.activeSeconds !== '' && item.activeSeconds !== undefined ? `Active ${formatActiveDuration(item.activeSeconds)}` : 'Active time not tracked'}</div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '2px' }}>Signed in {formatPortalDateTime(item.sessionStartedAt || item.timestamp, String(item.sessionStartedAt || item.timestamp || ''))}</div>
                      {item.lastActivityAt && <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: '2px' }}>Last active {formatPortalDateTime(item.lastActivityAt, String(item.lastActivityAt))}</div>}
                    </div>
                  </div>
                )) : <div style={{ padding: 22, color: '#94a3b8', textAlign: 'center' }}>No sign-in history is recorded for this account yet.</div>}
              </div>
            </div>
          </div>, document.body
        )}

      </div>
    </Layout>
  );
}
