import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { CircleNotch, CaretLeft, MagnifyingGlass, Star, GraduationCap } from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import DataSourceStatus from '../../components/DataSourceStatus';

import { API_BASE } from '../../services/apiConfig';
import withCacheSyncRetry from '../../services/cacheSyncRetry';
import { formatPortalDate } from '../../utils/dateFormat';

const TILE_COLORS = ['var(--accent-primary)', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#0ea5e9', '#f43f5e'];
const portalDateKey = value => {
  const text = String(value || '').trim();
  const iso = text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return `${iso[1]}-${String(iso[2]).padStart(2, '0')}-${String(iso[3]).padStart(2, '0')}`;
  const local = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (local) return `${local[3]}-${String(local[2]).padStart(2, '0')}-${String(local[1]).padStart(2, '0')}`;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? '' : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
};
const portalDateLabel = key => {
  const match = String(key || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(key || '');
};

export default function Talentino() {
  const [data, setData] = useState({ dates: [], records: [], sessions: [], onlineAttendanceRequests: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [dataMeta, setDataMeta] = useState(null);
  const hasLoadedOnce = useRef(false);
  
  const [selectedBranch, setSelectedBranch] = useState(null);

  const [dateFilter, setDateFilter] = useState('All Dates');
  const [monthFilter, setMonthFilter] = useState('All Months');
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewingRequestId, setReviewingRequestId] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [attendanceDivision, setAttendanceDivision] = useState('Offline');

  useEffect(() => {
    let cancelled = false;
    const fetchTalentino = async () => {
      if (!hasLoadedOnce.current) setLoading(true);
      setLoadError('');
      try {
        const localTpoStr = localStorage.getItem('tpoData');
        if (!localTpoStr) throw new Error('Your sign-in session is missing. Please sign in again.');

        let localTpo;
        try {
          localTpo = JSON.parse(localTpoStr);
        } catch {
          throw new Error('Your sign-in session is invalid. Please sign in again.');
        }

        const response = await withCacheSyncRetry(() => axios.post(`${API_BASE}/api/tpo/talentino`, {
          assignedBranchesArray: localTpo.assignedBranchesArray,
          role: localTpo.role,
          assignedCourse: localTpo.assignedCourse
        }, { timeout: 30000 }), { shouldRetry: () => !cancelled });
        if (!response.data?.success) throw new Error(response.data?.message || 'Talentino data could not be loaded.');
        if (!cancelled) setDataMeta(response.data.dataMeta || null);
        if (!cancelled) {
          hasLoadedOnce.current = true;
          setData({ dates: response.data.dates || [], records: response.data.records || [], sessions: response.data.sessions || [], onlineAttendanceRequests: response.data.onlineAttendanceRequests || [] });
        }
      } catch (error) { 
        console.error("Failed to fetch talentino records", error); 
        if (!cancelled && !hasLoadedOnce.current) setLoadError(error.response?.data?.message || error.message || 'Could not load Talentino records. Please try again.');
      } finally { 
        if (!cancelled) setLoading(false);
      }
    };
    void fetchTalentino();
    return () => { cancelled = true; };
  }, [reloadKey]);

  useEffect(() => {
    const refreshVisibleTracker = () => {
      if (document.visibilityState === 'visible') setReloadKey(value => value + 1);
    };
    const interval = window.setInterval(refreshVisibleTracker, 60_000);
    document.addEventListener('visibilitychange', refreshVisibleTracker);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshVisibleTracker);
    };
  }, []);

  const getMonthKey = value => {
    const text = String(value || '').trim();
    const iso = text.match(/^(\d{4})[-/](\d{1,2})/);
    if (iso) return `${iso[1]}-${String(iso[2]).padStart(2, '0')}`;
    const local = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (local) {
      const first = Number(local[1]);
      const second = Number(local[2]);
      const month = first > 12 ? second : second > 12 ? first : second;
      return `${local[3]}-${String(month).padStart(2, '0')}`;
    }
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? '' : `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
  };
  const monthLabel = key => {
    const [year, month] = key.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  };
  const months = [...new Set([...data.records, ...data.sessions].map(record => getMonthKey(record.date)).filter(Boolean))].sort().reverse();
  const monthRecords = monthFilter === 'All Months' ? data.records : data.records.filter(record => getMonthKey(record.date) === monthFilter);
  const monthSessions = monthFilter === 'All Months' ? data.sessions : data.sessions.filter(session => getMonthKey(session.date) === monthFilter);

  const branchData = {};
  const branchKey = value => String(value || '').toLowerCase().replace(/branch/g, '').replace(/[^a-z0-9]/g, '').trim();
  const ensureBranchEntry = branch => {
    const cleanBranch = String(branch || '').trim() || 'Unknown Branch';
    const key = Object.keys(branchData).find(existing => branchKey(existing) === branchKey(cleanBranch)) || cleanBranch;
    if (!branchData[key]) branchData[key] = { attendance: 0, sessions: 0 };
    return branchData[key];
  };
  monthRecords.forEach(r => {
    ensureBranchEntry(r.branch).attendance++;
  });
  monthSessions.forEach(session => ensureBranchEntry(session.branch).sessions++);
  
  const branchList = Object.keys(branchData).sort();
  const officerStats = new Map();
  const sessionKeys = new Set();
  const getOfficerStats = tpoName => {
    const name = String(tpoName || 'Placement Team').trim() || 'Placement Team';
    if (!officerStats.has(name)) officerStats.set(name, { sessions: 0, ratings: [], branches: new Set() });
    return officerStats.get(name);
  };
  monthSessions.forEach(session => {
    const tpo = String(session.tpo || 'Placement Team').trim() || 'Placement Team';
    const stats = getOfficerStats(tpo);
    const day = String(session.date || '').trim().split(/[ T]/)[0];
    const sessionKey = session.sessionId || `${session.branch || ''}|${getMonthKey(session.date)}|${day}`;
    const uniqueSessionKey = `${tpo}|${sessionKey}`;
    if (!sessionKeys.has(uniqueSessionKey)) { sessionKeys.add(uniqueSessionKey); stats.sessions += 1; }
    if (session.branch) stats.branches.add(session.branch);
  });
  monthRecords.forEach(record => {
    const tpo = String(record.tpo || 'Placement Team').trim() || 'Placement Team';
    const stats = getOfficerStats(tpo);
    if (monthSessions.length === 0) {
      const day = String(record.date || '').trim().split(/[ T]/)[0];
      const sessionKey = record.sessionId || `${record.branch || ''}|${getMonthKey(record.date)}|${day}`;
      const uniqueSessionKey = `${tpo}|${sessionKey}`;
      if (!sessionKeys.has(uniqueSessionKey)) { sessionKeys.add(uniqueSessionKey); stats.sessions += 1; }
    }
    const rating = Number(String(record.rating || '').match(/[\d.]+/)?.[0]);
    if (Number.isFinite(rating) && rating > 0) stats.ratings.push(rating);
    if (record.branch) stats.branches.add(record.branch);
    officerStats.set(tpo, stats);
  });
  const ratingValues = monthRecords.map(record => Number(String(record.rating || '').match(/[\d.]+/)?.[0])).filter(value => Number.isFinite(value) && value > 0);
  const averageRating = ratingValues.length ? (ratingValues.reduce((sum, value) => sum + value, 0) / ratingValues.length).toFixed(1) : '—';

  const branchMatches = value => branchKey(value) === branchKey(selectedBranch);
  const activeRecords = selectedBranch ? monthRecords.filter(r => branchMatches(r.branch)) : [];
  const activeSessions = selectedBranch ? monthSessions.filter(session => branchMatches(session.branch)) : [];
  
  const uniqueDates = [...new Set(activeSessions.map(session => portalDateKey(session.date)).filter(Boolean))].sort().reverse();

  const filteredRecords = activeRecords.filter(r => {
    const matchDate = dateFilter === 'All Dates' || portalDateKey(r.date) === dateFilter;
    const search = searchQuery.trim().toLowerCase();
    const matchSearch = [r.name, r.course, r.phone, r.email, r.notes].some(value => String(value || '').toLowerCase().includes(search));
    return matchDate && matchSearch;
  });
  const onlineRecords = filteredRecords.filter(record => String(record.attendanceMode || 'Offline').toLowerCase() === 'online');
  const offlineRecords = filteredRecords.filter(record => String(record.attendanceMode || 'Offline').toLowerCase() !== 'online');
  const displayedRecords = attendanceDivision === 'Online' ? onlineRecords : offlineRecords;
  const filteredSessions = activeSessions.filter(session => {
    const matchDate = dateFilter === 'All Dates' || portalDateKey(session.date) === dateFilter;
    const haystack = [session.tpo, session.branch, session.date].join(' ').toLowerCase();
    return matchDate && haystack.includes(searchQuery.trim().toLowerCase());
  });
  const visibleOnlineRequests = (data.onlineAttendanceRequests || []).filter(request => !selectedBranch || branchMatches(request.branch));
  const reviewOnlineAttendance = async (requestId, status) => {
    setReviewError('');
    setReviewingRequestId(requestId);
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/talentino/online-attendance/${encodeURIComponent(requestId)}/review`, { status });
      if (!response.data?.success) throw new Error(response.data?.message || 'Attendance review could not be saved.');
      setReloadKey(value => value + 1);
    } catch (error) {
      setReviewError(error.response?.data?.message || error.message || 'Attendance review could not be saved.');
    } finally {
      setReviewingRequestId('');
    }
  };
  const renderOnlineAttendanceQueue = () => visibleOnlineRequests.length > 0 && (
    <section aria-label="Online Talentino attendance review" style={{ margin: '18px 0 24px', padding: '18px', border: '1px solid rgba(45,212,191,.3)', borderRadius: '16px', background: 'var(--card-bg)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
        <div><h2 style={{ margin: 0, color: 'var(--text-main)', fontSize: '1.05rem' }}>Online attendance awaiting review</h2><p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '.82rem' }}>Confirm each student as Present or Absent before it becomes an attendance record.</p></div>
        <strong style={{ color: 'var(--accent-primary)', fontSize: '.85rem' }}>{visibleOnlineRequests.length} pending</strong>
      </div>
      {reviewError && <div role="alert" style={{ marginBottom: '12px', color: '#fecaca', background: 'rgba(127,29,29,.22)', border: '1px solid rgba(248,113,113,.35)', borderRadius: '9px', padding: '10px 12px' }}>{reviewError}</div>}
      <div style={{ display: 'grid', gap: '10px' }}>
        {visibleOnlineRequests.map(request => <article key={request.requestId} style={{ display: 'grid', gridTemplateColumns: 'minmax(190px,1.3fr) minmax(150px,1fr) minmax(130px,.8fr) auto', alignItems: 'center', gap: '12px', padding: '13px', border: '1px solid var(--card-border)', borderRadius: '12px', background: 'color-mix(in srgb, var(--bg-dark) 60%, transparent)' }}>
          <div><strong style={{ display: 'block', color: 'var(--text-main)' }}>{request.name || 'Student'}</strong><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.78rem', marginTop: '3px' }}>{request.course || 'Course not recorded'}</span><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.78rem', marginTop: '3px' }}>Phone: {request.phone || 'Not recorded'}</span><span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.78rem', overflowWrap: 'anywhere' }}>Email: {request.email || 'Not recorded'}</span></div>
          <div style={{ color: 'var(--text-muted)', fontSize: '.82rem' }}><strong style={{ color: 'var(--text-main)' }}>{request.branch || 'Branch not recorded'}</strong><br />{request.roll || 'Roll number not recorded'}</div>
          <div style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>{request.sessionTitle || 'Talentino Online'}<br />{request.sessionDate || 'Date not recorded'}</div>
          <div style={{ display: 'flex', gap: '7px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <button type="button" disabled={Boolean(reviewingRequestId)} onClick={() => reviewOnlineAttendance(request.requestId, 'Present')} style={{ padding: '8px 11px', border: 0, borderRadius: '8px', background: '#0c957c', color: '#fff', fontWeight: 800, cursor: 'pointer', opacity: reviewingRequestId ? .65 : 1 }}>{reviewingRequestId === request.requestId ? 'Saving…' : 'Present'}</button>
            <button type="button" disabled={Boolean(reviewingRequestId)} onClick={() => reviewOnlineAttendance(request.requestId, 'Absent')} style={{ padding: '8px 11px', border: '1px solid rgba(248,113,113,.4)', borderRadius: '8px', background: 'rgba(127,29,29,.25)', color: '#fecaca', fontWeight: 800, cursor: 'pointer', opacity: reviewingRequestId ? .65 : 1 }}>Absent</button>
          </div>
        </article>)}
      </div>
    </section>
  );

  if (!selectedBranch) {
    return (
      <Layout>
        <div className="page-container" style={{ padding: 0 }}>
          <h1 style={{ fontSize: '2.2rem', marginBottom: '5px', textAlign: 'center', marginTop: '20px' }}>Talentino Tracker</h1>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', textAlign: 'center' }}>Review sessions, participation, and ratings across your assigned branches.</p>
          {dataMeta && <DataSourceStatus
            source="Talentino_Attendance, Talentino_Schedule, and Online Attendance"
            detail={`${dataMeta.visibleAttendanceRows} attendance record(s) and ${dataMeta.visibleScheduledSessions} session(s) match your access. Attendance sync: ${dataMeta.attendanceHealthy ? 'healthy' : 'not confirmed'}; schedule sync: ${dataMeta.scheduleHealthy ? 'healthy' : 'not confirmed'}.${dataMeta.scheduleBackfillAdded ? ` Imported ${dataMeta.scheduleBackfillAdded} older Talentino event(s) into the schedule.` : ''}${dataMeta.scheduleSyncError ? ` Sync warning: ${dataMeta.scheduleSyncError}` : ''}`}
            health={dataMeta.attendanceHealthy && dataMeta.scheduleHealthy}
            lastSyncedAt={{ Attendance: dataMeta.attendanceLastSuccessfulSyncAt, Schedule: dataMeta.scheduleLastSuccessfulSyncAt }}
            lastAttemptAt={dataMeta.lastRefreshAttemptAt}
            onRefresh={() => setReloadKey(value => value + 1)}
            refreshing={loading}
          />}
          {renderOnlineAttendanceQueue()}
          
          {loading ? (
            <div style={{ textAlign: 'center', marginTop: '4rem', color: 'var(--accent-primary)' }}><CircleNotch size={50} className="ph-spin" /></div>
          ) : loadError ? (
            <div role="alert" style={{ maxWidth: '620px', margin: '3rem auto', padding: '24px', textAlign: 'center', color: 'var(--text-main)', background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '16px' }}>
              <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>{loadError}</p>
              <button type="button" onClick={() => setReloadKey(value => value + 1)} style={{ padding: '9px 18px', border: 0, borderRadius: '9px', background: 'var(--accent-primary)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Retry</button>
            </div>
          ) : <>
            <section className="talentino-dashboard" aria-label="Talentino overview">
              <div className="talentino-dashboard-head"><div><span>SESSION INSIGHTS</span><h2>Talentino Dashboard</h2></div><label>Month <select className="sleek-input" value={monthFilter} onChange={event => setMonthFilter(event.target.value)}><option value="All Months">All Months</option>{months.map(month => <option key={month} value={month}>{monthLabel(month)}</option>)}</select></label></div>
              <div className="talentino-metrics"><article><span>Talentino Sessions</span><strong>{monthSessions.length}</strong></article><article><span>Placement Officers</span><strong>{officerStats.size}</strong></article><article><span>Average Rating</span><strong>{averageRating}<small>{averageRating === '—' ? '' : ' / 5'}</small></strong></article><article><span>Attendance Records</span><strong>{monthRecords.length}</strong></article></div>
              <div className="talentino-officer-table"><div className="talentino-officer-row talentino-officer-header"><span>Placement Officer</span><span>Sessions</span><span>Average Rating</span><span>Branches</span></div>{[...officerStats.entries()].sort((a, b) => b[1].sessions - a[1].sessions).map(([name, stats]) => { const score = stats.ratings.length ? (stats.ratings.reduce((sum, item) => sum + item, 0) / stats.ratings.length).toFixed(1) : '—'; return <div className="talentino-officer-row" key={name}><strong>{name}</strong><span>{stats.sessions}</span><span>{score}{score === '—' ? '' : ' / 5'}</span><span>{[...stats.branches].join(', ') || '—'}</span></div>; })}{officerStats.size === 0 && <p className="talentino-empty">No session records are available for this month.</p>}</div>
            </section>
            <h2 className="talentino-branch-heading">Branch Activity</h2>
            {branchList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem' }}>No Talentino records found in your assigned branches for this month.</div>
            ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '30px', padding: '0 20px' }}>
              {branchList.map((branch, index) => {
                const color = TILE_COLORS[index % TILE_COLORS.length];
                return (
                  <div 
                    key={branch} 
                    onClick={() => { setSelectedBranch(branch); setDateFilter('All Dates'); setSearchQuery(''); }}
                    style={{ backgroundColor: color, borderRadius: '24px', padding: '40px 20px', cursor: 'pointer', textAlign: 'center', minHeight: '220px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', transition: 'transform 0.2s ease, box-shadow 0.2s ease' }}
                  >
                    <h2 style={{ color: '#ffffff', fontSize: '2.2rem', margin: '0 0 10px 0', textShadow: '0 2px 4px rgba(0,0,0,0.2)' }}>
                      {branch}
                    </h2>
                    <div style={{ background: 'rgba(255,255,255,0.2)', padding: '8px 16px', borderRadius: '30px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <GraduationCap size={20} color="#ffffff" weight="bold" />
                      <span style={{ color: '#ffffff', fontSize: '.95rem', fontWeight: 'bold' }}>{branchData[branch].sessions} sessions · {branchData[branch].attendance} attendance</span>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </>}
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="page-container" style={{ padding: 0 }}>
        
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '25px', gap: '15px' }}>
          <button 
            onClick={() => setSelectedBranch(null)} 
            style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)', color: '#fff', padding: '10px 15px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <CaretLeft weight="bold" size={18} /> Back to Branches
          </button>
        </div>

        <h1 style={{ fontSize: '2rem', marginBottom: '5px', color: '#fff' }}>Talentino Tracker</h1>
        <p style={{ color: 'var(--accent-primary)', background: 'color-mix(in srgb, var(--accent-primary) 15%, transparent)', padding: '4px 12px', borderRadius: '4px', display: 'inline-block', marginBottom: '2rem', fontWeight: 'bold' }}>
          Viewing student performance records for {selectedBranch}.
        </p>
        {dataMeta && <DataSourceStatus
          source="Talentino_Attendance, Talentino_Schedule, and Online Attendance"
          detail={`${dataMeta.visibleAttendanceRows} attendance record(s) and ${dataMeta.visibleScheduledSessions} session(s) match your access. Attendance sync: ${dataMeta.attendanceHealthy ? 'healthy' : 'not confirmed'}; schedule sync: ${dataMeta.scheduleHealthy ? 'healthy' : 'not confirmed'}.${dataMeta.scheduleBackfillAdded ? ` Imported ${dataMeta.scheduleBackfillAdded} older Talentino event(s) into the schedule.` : ''}${dataMeta.scheduleSyncError ? ` Sync warning: ${dataMeta.scheduleSyncError}` : ''}`}
          health={dataMeta.attendanceHealthy && dataMeta.scheduleHealthy}
          lastSyncedAt={{ Attendance: dataMeta.attendanceLastSuccessfulSyncAt, Schedule: dataMeta.scheduleLastSuccessfulSyncAt }}
          lastAttemptAt={dataMeta.lastRefreshAttemptAt}
          onRefresh={() => setReloadKey(value => value + 1)}
          refreshing={loading}
        />}
        {renderOnlineAttendanceQueue()}

        <div style={{ display: 'flex', gap: '15px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="sleek-input" style={{ width: '200px', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }} value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}>
            <option value="All Dates">All Dates</option>
            {uniqueDates.map(date => <option key={date} value={date}>{portalDateLabel(date)}</option>)}
          </select>

          <div style={{ position: 'relative', flex: 1, minWidth: '250px', maxWidth: '350px' }}>
            <MagnifyingGlass size={18} style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input type="text" className="sleek-input" placeholder="Search student or notes..." style={{ width: '100%', paddingLeft: '45px', background: 'var(--card-bg)', border: '1px solid var(--card-border)' }} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>

          <div style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          {displayedRecords.length} {attendanceDivision.toLowerCase()} records found
          </div>
        </div>

        <section aria-label="Scheduled Talentino sessions" style={{ margin: '0 0 24px', padding: '18px', border: '1px solid var(--card-border)', borderRadius: '16px', background: 'var(--card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginBottom: '14px', flexWrap: 'wrap' }}>
            <div><h2 style={{ margin: 0, color: 'var(--text-main)', fontSize: '1.05rem' }}>Scheduled sessions</h2><p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '.82rem' }}>Events appear here as soon as they are registered, before attendance is entered.</p></div>
            <strong style={{ color: 'var(--accent-primary)', fontSize: '.85rem' }}>{filteredSessions.length} session{filteredSessions.length === 1 ? '' : 's'}</strong>
          </div>
          {filteredSessions.length ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '12px' }}>
            {filteredSessions.map((session, index) => <button key={session.sessionId || `${session.branch}-${session.date}-${session.tpo}-${index}`} type="button" aria-pressed={dateFilter === portalDateKey(session.date)} title="Show attendance for this session date" onClick={() => { const key = portalDateKey(session.date); if (key) setDateFilter(key); }} style={{ width: '100%', padding: '15px', border: `1px solid ${dateFilter === portalDateKey(session.date) ? 'var(--accent-primary)' : 'var(--card-border)'}`, borderLeft: '3px solid var(--accent-primary)', borderRadius: '12px', background: 'color-mix(in srgb, var(--bg-dark) 65%, transparent)', textAlign: 'left', cursor: 'pointer', color: 'inherit' }}>
              <strong style={{ color: 'var(--text-main)', lineHeight: 1.4 }}>{session.date ? formatPortalDate(session.date, session.date) : 'Date not set'}</strong>
              <div style={{ display: 'grid', gap: '7px', marginTop: '11px', color: 'var(--text-muted)', fontSize: '.8rem' }}>
                <span><b>Conducted by:</b> {session.tpo || 'Not recorded'}</span>
                <span><b>Conducted in:</b> {session.branch || 'Not recorded'}</span>
                <span><b>Mode:</b> {session.attendanceMode || 'Offline'}</span>
              </div>
            </button>)}
          </div> : <p style={{ margin: 0, padding: '12px 4px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '.86rem' }}>No scheduled Talentino sessions match this branch, month, and search.</p>}
        </section>

        <section aria-label="Talentino online and offline attendance" style={{ marginBottom: '12px' }}>
          <div role="tablist" aria-label="Attendance type" style={{ display: 'flex', gap: '10px', margin: '0 0 14px', flexWrap: 'wrap' }}>
            {['Online', 'Offline'].map(mode => {
              const count = mode === 'Online' ? onlineRecords.length : offlineRecords.length;
              const selected = attendanceDivision === mode;
              return <button key={mode} type="button" role="tab" aria-selected={selected} onClick={() => setAttendanceDivision(mode)} style={{ border: `1px solid ${selected ? 'var(--accent-primary)' : 'var(--card-border)'}`, background: selected ? 'color-mix(in srgb, var(--accent-primary) 18%, var(--card-bg))' : 'var(--card-bg)', color: selected ? 'var(--text-main)' : 'var(--text-muted)', borderRadius: '10px', padding: '10px 16px', fontWeight: 800, cursor: 'pointer' }}>{mode} attendance <span style={{ opacity: .8 }}>· {count}</span></button>;
            })}
          </div>
        </section>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px,1.5fr) .8fr .9fr .65fr .7fr minmax(150px,1.2fr)', padding: '10px 20px', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px', minWidth: '900px' }}>
            <div>STUDENT</div>
            <div>BRANCH</div>
            <div>DATE</div>
            <div>RATING</div>
            <div>STATUS</div>
            <div>NOTES</div>
          </div>

          {displayedRecords.length > 0 ? displayedRecords.map((r, idx) => {
            let rawRating = '-';
            if (r.rating) {
              const match = r.rating.toString().match(/[\d.]+/);
              if (match) rawRating = match[0];
            }

            return (
              <div 
                key={idx} 
                style={{ 
                  display: 'grid', gridTemplateColumns: 'minmax(220px,1.5fr) .8fr .9fr .65fr .7fr minmax(150px,1.2fr)', alignItems: 'center', minWidth: '900px',
                  background: 'var(--card-bg)', border: '1px solid var(--card-border)', borderRadius: '12px', 
                  padding: '16px 20px', marginBottom: '10px', transition: 'background 0.2s'
                }}
              >
                <div style={{ color: '#fff', minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: '1rem', textTransform: 'uppercase' }}>{r.name || 'Unknown'}</strong>
                  <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.8rem', marginTop: '4px' }}>{r.course || 'Course not recorded'}</span>
                  <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.78rem', marginTop: '3px' }}>☎ {r.phone || 'Phone not recorded'}</span>
                  <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: '.78rem', overflowWrap: 'anywhere' }}>{r.email || 'Email not recorded'}</span>
                </div>
                <div style={{ color: '#cbd5e1', fontSize: '0.9rem' }}>
                  {r.branch}
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  {r.date ? formatPortalDate(r.date, r.date) : 'N/A'}
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  {rawRating !== '-' ? (
                    <>
                      <strong style={{ color: '#fff', fontSize: '1rem' }}>{rawRating}</strong> / 5 STARS
                    </>
                  ) : (
                    'Not Rated'
                  )}
                </div>
                <div style={{ color: r.attendanceStatus === 'Absent' ? '#f87171' : '#34d399', fontSize: '0.78rem', fontWeight: 800 }}>{r.attendanceMode === 'Online' ? `${r.attendanceMode} · ${r.attendanceStatus}` : r.attendanceStatus || 'Present'}</div>
                <div style={{ color: '#cbd5e1', fontSize: '0.9rem', lineHeight: '1.4' }}>
                  {r.notes || 'None'}
                </div>
              </div>
            );
          }) : (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)', background: 'var(--card-bg)', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
              <Star size={32} style={{ opacity: 0.5, marginBottom: '10px' }} /><br/>
              {displayedRecords.length === 0 && attendanceDivision === 'Offline' && activeRecords.length === 0 && activeSessions.length > 0
                ? 'The scheduled sessions are listed above. Student records appear here after attendance is entered in Talentino_Attendance for this branch.'
                : `No ${attendanceDivision.toLowerCase()} attendance records match your search or date filter.`}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
