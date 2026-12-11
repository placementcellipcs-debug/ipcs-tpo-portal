import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Navigate } from 'react-router-dom';
import { ArrowClockwise, CalendarBlank, CircleNotch, MagnifyingGlass, Phone, UsersThree, UserPlus, WarningCircle } from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import { isPortalAdminAccount } from '../../utils/roleAccess';
import { parsePortalDateTime } from '../../utils/dateFormat';
import CollegeReferralsPanel from './CollegeReferralsPanel';

const downloadStudentReferrals = records => {
  const quote = value => `"${String(value ?? '').replaceAll('"','""')}"`;
  const rows = [['IPCS GLOBAL — COMPANY PROPERTY'],['Student referral register'],['Date','Branch','Student','Course','Student Phone','Student Email','Referral Name','Referral Phone'],...records.map(item=>[item.submittedAt,item.branch,item.student?.name,item.student?.course,item.student?.phone,item.student?.email,item.referral?.name,item.referral?.phone].map(quote)),['IPCS GLOBAL — COMPANY PROPERTY']];
  const url=URL.createObjectURL(new Blob(['\uFEFF',rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download=`IPCS_Student_Referrals_${new Date().toISOString().slice(0,10)}.csv`;anchor.click();URL.revokeObjectURL(url);
};

const monthLabel = value => {
  if (!/^\d{4}-\d{2}$/.test(value || '')) return 'Date not recorded';
  const [year, month] = value.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

const dateLabel = value => {
  const date = parsePortalDateTime(value);
  return date ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Date not recorded';
};

export default function Referrals() {
  const [account] = useState(() => {
    try { return JSON.parse(localStorage.getItem('tpoData') || 'null'); } catch { return null; }
  });
  const role = String(account?.role || '').trim().toUpperCase();
  const isAdmin = isPortalAdminAccount(account);
  const isBranchManager = role === 'BM' || role.includes('BRANCH MANAGER');
  const isTerritoryManager = role.includes('TERRITORY MANAGER') || /(^|[^A-Z0-9])TM([^A-Z0-9]|$)/.test(role);
  const canView = isAdmin || isBranchManager || isTerritoryManager;
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [month, setMonth] = useState('all');
  const [year, setYear] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [branch, setBranch] = useState('');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('student');
  const [selected, setSelected] = useState(() => new Set());

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`${API_BASE}/api/tpo/referrals`, { params: { summary: 1 }, timeout: 30000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'Referral records could not be loaded.');
      setPayload(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Referral records could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (canView) void loadReferrals(); }, [canView, loadReferrals]);

  const loadBranchRecords = useCallback(async () => {
    if (!branch || activeTab !== 'student') { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const response = await axios.get(`${API_BASE}/api/tpo/referrals`, { params: {
        branch, month: month === 'all' ? undefined : month, year: year === 'all' ? undefined : year,
        from: startDate || undefined, to: endDate || undefined, search: search.trim() || undefined, page, limit: 60,
      }, timeout: 30000 });
      if (!response.data?.success) throw new Error(response.data?.message || 'Referral records could not be loaded.');
      setPayload(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Referral records could not be loaded.');
    } finally { setLoading(false); }
  }, [branch, activeTab, month, year, startDate, endDate, search, page]);

  useEffect(() => { if (branch) void loadBranchRecords(); }, [branch, loadBranchRecords]);

  const branches = payload?.branches || [];
  const months = payload?.availableMonths || [];
  const years = [...new Set(months.map(value => String(value).slice(0,4)).filter(value => /^\d{4}$/.test(value)))].sort().reverse();
  const referrals = useMemo(() => branch ? payload?.referrals || [] : [], [payload, branch]);

  const selectedMonthLabel = month === 'all' ? 'All months' : monthLabel(month);
  const uniqueStudents = payload?.studentCount || 0;
  const uniqueBranches = branches.length;

  if (!canView) return <Navigate to="/dashboard" replace />;

  return <Layout>
    <style>{`
      .referrals-page{max-width:1280px;margin:0 auto;color:#eef4ff;padding:4px 0 42px}
      .referrals-hero{position:relative;overflow:hidden;display:flex;justify-content:space-between;align-items:flex-end;gap:24px;padding:30px;border:1px solid rgba(99,102,241,.28);border-radius:22px;background:radial-gradient(circle at 90% 0%,rgba(124,58,237,.24),transparent 36%),linear-gradient(120deg,#102236,#11152b 62%,#1d1740);box-shadow:0 20px 55px rgba(0,0,0,.18)}
      .referrals-eyebrow{display:inline-flex;align-items:center;gap:8px;color:#a5f3e7;font-size:.7rem;font-weight:850;letter-spacing:.14em;text-transform:uppercase}
      .referrals-hero h1{margin:10px 0 7px;font-size:clamp(1.9rem,4vw,2.6rem);letter-spacing:-.045em}
      .referrals-hero p{max-width:700px;margin:0;color:#a9b8ce;line-height:1.6;font-size:.93rem}
      .referrals-refresh{display:inline-flex;align-items:center;gap:8px;flex-shrink:0;padding:10px 14px;border:1px solid #394861;border-radius:10px;background:#121d30;color:#e7efff;font-weight:750;cursor:pointer}
      .referrals-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin:16px 0}
      .referrals-stat{padding:15px 17px;border:1px solid #26334a;border-radius:15px;background:linear-gradient(145deg,#111a2a,#101321)}
      .referrals-stat span{display:block;color:#91a2ba;font-size:.72rem;font-weight:750;text-transform:uppercase;letter-spacing:.07em}
      .referrals-stat strong{display:block;margin-top:5px;font-size:1.55rem;color:#d9c5ff}
      .referrals-filters{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px;border:1px solid #242c40;border-radius:15px;background:#10121f}
      .referrals-search{position:relative;flex:1 1 260px}.referrals-search svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#8293ad}
      .referrals-search input,.referrals-filters select{width:100%;min-height:42px;border:1px solid #303a51;border-radius:10px;background:#090c15;color:#edf4ff;padding:9px 12px;font:inherit;outline:none}
      .referrals-search input{padding-left:38px}.referrals-filters select{width:auto;min-width:185px}
      .referrals-results{display:flex;align-items:center;justify-content:space-between;gap:12px;color:#91a2ba;font-size:.82rem;margin:17px 2px 11px}
      .referrals-tabs{display:flex;gap:8px;margin:15px 0}.referrals-tabs button{padding:10px 15px;border:1px solid #303a51;border-radius:10px;background:#101421;color:#a9b7ca;font:inherit;font-weight:800;cursor:pointer}.referrals-tabs button.active{border-color:#7960e7;background:#211d39;color:#e2dcff}
      .referrals-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.referrals-branch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:12px;margin:18px 0}.referrals-branch-tile{display:grid;gap:9px;min-height:114px;text-align:left;padding:17px;border:1px solid #34425b;border-radius:15px;background:linear-gradient(145deg,#111e30,#14152a);color:#edf3ff;cursor:pointer}.referrals-branch-tile:hover{border-color:#8b6cff;transform:translateY(-1px)}.referrals-branch-tile strong{font-size:1rem}.referrals-branch-tile span{color:#c4b5fd;font-size:1.25rem;font-weight:850}.referrals-branch-tile small,.referrals-pagination span{color:#93a2b9}.referrals-branch-heading{display:flex;align-items:center;gap:14px;margin:18px 0}.referrals-branch-heading h2{margin:0}.referrals-pagination{display:flex;justify-content:center;align-items:center;gap:14px;margin:20px 0}
      .referral-card{padding:17px;border:1px solid #273249;border-radius:15px;background:linear-gradient(150deg,#111827,#0f1220);box-shadow:0 10px 30px rgba(0,0,0,.12)}
      .referral-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding-bottom:13px;border-bottom:1px solid #252e43}
      .referral-card h2{font-size:1rem;margin:0 0 5px}.referral-card-sub{color:#94a5bd;font-size:.8rem}
      .referral-badge{padding:6px 9px;border:1px solid rgba(139,92,246,.35);border-radius:999px;background:rgba(124,58,237,.14);color:#c4b5fd;font-size:.72rem;font-weight:800;white-space:nowrap}
      .referral-card-body{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding-top:13px}
      .referral-person{min-width:0;padding:12px;border:1px solid #242c3d;border-radius:12px;background:#0b0f19}
      .referral-person label{display:block;margin-bottom:7px;color:#8da0ba;font-size:.65rem;font-weight:850;letter-spacing:.1em;text-transform:uppercase}
      .referral-person strong{display:block;overflow-wrap:anywhere;color:#f0f4fb;font-size:.9rem}
      .referral-person p{display:flex;align-items:center;gap:6px;margin:6px 0 0;color:#9aaac0;font-size:.78rem;overflow-wrap:anywhere}
      .referrals-state{display:grid;justify-items:center;gap:10px;min-height:240px;padding:28px;border:1px solid #252d40;border-radius:16px;background:#10121f;text-align:center;color:#9aabc4}
      .referrals-state strong{color:#eef4ff}.referrals-state button{padding:9px 13px;border:1px solid #465570;border-radius:9px;background:#192238;color:#eef4ff;font-weight:750;cursor:pointer}
      @media(max-width:760px){.referrals-hero{align-items:flex-start;flex-direction:column;padding:23px}.referrals-stats{grid-template-columns:1fr}.referrals-grid{grid-template-columns:1fr}.referral-card-body{grid-template-columns:1fr}.referrals-filters select{flex:1}.referrals-results{align-items:flex-start;flex-direction:column}.referrals-branch-heading{align-items:flex-start;flex-direction:column}}
    `}</style>
    <main className="referrals-page">
      <section className="referrals-hero">
        <div><span className="referrals-eyebrow"><UsersThree size={16} weight="fill"/> Student referral register</span><h1>Referrals</h1><p>Review the two people referred by each student, organized by the student registration month and branch. Your view follows your branch assignments.</p></div>
        <button type="button" className="referrals-refresh" onClick={branch ? loadBranchRecords : loadReferrals} disabled={loading}><ArrowClockwise size={17} className={loading ? 'ph-spin' : ''}/> Refresh</button>
      </section>
      <nav className="referrals-tabs" aria-label="Referral types"><button type="button" className={activeTab==='student'?'active':''} onClick={()=>setActiveTab('student')}>IPCS Student Referrals</button><button type="button" className={activeTab==='college'?'active':''} onClick={()=>setActiveTab('college')}>College Referrals</button></nav>
      {activeTab==='college' ? <CollegeReferralsPanel/> : <>
      {!branch && <section className="referrals-stats" aria-label="Referral totals">
        <div className="referrals-stat"><span>Referrals · all months</span><strong>{loading ? '—' : payload?.referralCount || 0}</strong></div>
        <div className="referrals-stat"><span>Branches in your view</span><strong>{loading ? '—' : uniqueBranches}</strong></div>
        <div className="referrals-stat"><span>Choose a branch</span><strong>View records</strong></div>
      </section>}
      {!branch && !loading && !error && <section className="referrals-branch-grid" aria-label="Choose a branch">{branches.map(item => <button key={item.branch} type="button" className="referrals-branch-tile" onClick={()=>{setBranch(item.branch);setPage(1);setMonth('all');setYear('all');setStartDate('');setEndDate('');setSearch('');setSelected(new Set());}}><strong>{item.branch}</strong><span>{item.referralCount} referrals</span><small>{item.studentCount} students</small></button>)}</section>}
      {!branch && loading && <div className="referrals-state" role="status"><CircleNotch size={30} className="ph-spin" color="#a78bfa"/><strong>Loading branch summaries</strong></div>}
      {!branch && error && <div className="referrals-state" role="alert"><WarningCircle size={28} color="#f87171"/><strong>Could not load branch summaries</strong><span>{error}</span><button type="button" onClick={loadReferrals}>Try again</button></div>}
      {branch && <div className="referrals-branch-heading"><button type="button" className="referrals-refresh" onClick={()=>{setBranch('');setPayload(null);setSelected(new Set());void loadReferrals();}}>← All branches</button><h2>{branch} referrals</h2></div>}
      {branch && <section className="referrals-stats" aria-label="Branch referral totals">
        <div className="referrals-stat"><span>Referrals · {selectedMonthLabel}</span><strong>{loading ? '—' : payload?.referralCount || 0}</strong></div>
        <div className="referrals-stat"><span>Students represented</span><strong>{loading ? '—' : uniqueStudents}</strong></div>
        <div className="referrals-stat"><span>Page</span><strong>{loading ? '—' : `${payload?.page || 1} / ${payload?.totalPages || 1}`}</strong></div>
      </section>}
      {branch && <>
      <section className="referrals-filters" aria-label="Filter referrals">
        <label className="referrals-search"><MagnifyingGlass size={17}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search student, referral, course, phone…" aria-label="Search referrals"/></label>
        <select value={month} onChange={event => {setMonth(event.target.value);setPage(1);}} aria-label="Filter by month">
          <option value="all">All months</option>{months.map(value => <option key={value} value={value}>{monthLabel(value)}</option>)}
        </select>
        <select value={year} onChange={event => {setYear(event.target.value);setPage(1);}} aria-label="Filter by year"><option value="all">All years</option>{years.map(value => <option key={value} value={value}>{value}</option>)}</select>
        <input type="date" aria-label="From date" value={startDate} onChange={event => {setStartDate(event.target.value);setPage(1);}}/><input type="date" aria-label="To date" value={endDate} onChange={event => {setEndDate(event.target.value);setPage(1);}}/>
        <button type="button" className="referrals-refresh" disabled={!referrals.length} onClick={()=>downloadStudentReferrals(referrals.filter(item=>selected.has(item.id)).length?referrals.filter(item=>selected.has(item.id)):referrals)}>Download {referrals.some(item=>selected.has(item.id))?'selected':'visible'} IPCS referrals</button>
      </section>
      <div className="referrals-results"><span>{loading ? 'Loading referral records…' : `${payload?.referralCount || 0} referral${payload?.referralCount === 1 ? '' : 's'} found`}</span><span>{payload?.source || ''}</span></div>
      {loading ? <div className="referrals-state" role="status"><CircleNotch size={30} className="ph-spin" color="#a78bfa"/><strong>Loading referrals</strong><span>Reading the student Data table.</span></div>
        : error ? <div className="referrals-state" role="alert"><WarningCircle size={28} color="#f87171"/><strong>Could not load referrals</strong><span>{error}</span><button type="button" onClick={loadBranchRecords}>Try again</button></div>
          : referrals.length ? <><section className="referrals-grid" aria-label="Referral records">{referrals.map(item => <article className="referral-card" key={item.id}>
            <div className="referral-card-head"><label><input type="checkbox" checked={selected.has(item.id)} onChange={()=>setSelected(prev=>{const next=new Set(prev);next.has(item.id)?next.delete(item.id):next.add(item.id);return next;})}/> <strong>{item.student?.name || 'Student'}</strong></label><span className="referral-badge"><CalendarBlank size={12}/> {dateLabel(item.submittedAt)}</span></div><div className="referral-card-sub">{item.student?.course || 'Course not recorded'}{isAdmin ? ` · ${item.branch}` : ''}</div>
            <div className="referral-card-body">
              <div className="referral-person"><label>Referred person {item.referral?.number}</label><strong>{item.referral?.name || 'Name not recorded'}</strong>{item.referral?.phone && <p><Phone size={14}/>{item.referral.phone}</p>}</div>
              <div className="referral-person"><label>Student contact</label><strong>{item.student?.phone || 'Phone not recorded'}</strong>{item.student?.email && <p>{item.student.email}</p>}</div>
            </div>
          </article>)}</section><nav className="referrals-pagination" aria-label="Referral pages"><button type="button" className="referrals-refresh" disabled={(payload?.page||1)<=1||loading} onClick={()=>setPage(value=>Math.max(1,value-1))}>Previous</button><span>Page {payload?.page||1} of {payload?.totalPages||1}</span><button type="button" className="referrals-refresh" disabled={(payload?.page||1)>=(payload?.totalPages||1)||loading} onClick={()=>setPage(value=>value+1)}>Next</button></nav></>
          : <div className="referrals-state"><UserPlus size={30} color="#a78bfa"/><strong>No referrals found</strong><span>{search || month !== 'all' || year !== 'all' ? 'Try changing the search or filters.' : 'No referral names or contact numbers are recorded for this branch.'}</span></div>}
      </>}
      </>}
    </main>
  </Layout>;
}
