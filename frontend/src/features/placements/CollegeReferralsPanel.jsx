import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../../services/apiConfig';

const monthOf = date => String(date || '').slice(0,7);
const csvCell = value => `"${String(value ?? '').replaceAll('"','""')}"`;
const downloadRows = (rows, fileName) => {
  const content = ['IPCS GLOBAL — COMPANY PROPERTY','College referral register',
    ['Registration Date','Branch','College','Student Name','Contact','Email','Age','Course','Department','Qualification'].map(csvCell).join(','),
    ...rows.map(row => [row.eventDate,row.branch || 'Pending assignment',row.college,row.name,row.phone,row.email,row.age,row.course,row.department,row.qualification].map(csvCell).join(',')),
    'IPCS GLOBAL — COMPANY PROPERTY'].join('\r\n');
  const link=document.createElement('a'); link.href=URL.createObjectURL(new Blob(['\uFEFF',content],{type:'text/csv;charset=utf-8'})); link.download=fileName; link.click(); URL.revokeObjectURL(link.href);
};

export default function CollegeReferralsPanel() {
  const [groups,setGroups]=useState([]),[branches,setBranches]=useState([]),[canAssign,setCanAssign]=useState(false);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState('');
  const [month,setMonth]=useState('all'),[year,setYear]=useState('all'),[branch,setBranch]=useState(''),[start,setStart]=useState(''),[end,setEnd]=useState('');
  const [selected,setSelected]=useState(()=>new Set()),[assignments,setAssignments]=useState({}),[saving,setSaving]=useState('');
  const load=useCallback(async()=>{setLoading(true);setError('');try{const response=await axios.get(`${API_BASE}/api/tpo/college-referrals`,{timeout:30000});setGroups(response.data.groups||[]);setBranches(response.data.branches||[]);setCanAssign(Boolean(response.data.canAssign));}catch(e){setError(e.response?.data?.message||e.message||'Could not load college referrals.');}finally{setLoading(false);}},[]);
  useEffect(()=>{void load();},[load]);
  const years=useMemo(()=>[...new Set(groups.map(g=>String(g.eventDate||'').slice(0,4)).filter(Boolean))].sort().reverse(),[groups]);
  const visibleGroups=useMemo(()=>groups.filter(g=>{
    if(month!=='all'&&monthOf(g.eventDate).slice(5)!==month)return false;
    if(year!=='all'&&String(g.eventDate).slice(0,4)!==year)return false;
    if(branch==='Awaiting branch assignment'&&g.branch)return false;
    if(branch&&branch!=='Awaiting branch assignment'&&g.branch!==branch)return false;
    if(start&&g.eventDate<start)return false;if(end&&g.eventDate>end)return false;
    const q=query.trim().toLowerCase();return !q||[g.college,g.branch,...(g.students||[]).flatMap(s=>[s.name,s.email,s.phone,s.course,s.department])].some(v=>String(v||'').toLowerCase().includes(q));
  }),[groups,month,year,branch,start,end,query]);
  const visibleStudents=visibleGroups.flatMap(g=>(g.students||[]).map(s=>({...s,groupId:g.id,college:g.college,eventDate:g.eventDate,branch:g.branch||''})));
  const selectedRows=visibleStudents.filter(s=>selected.has(s.id));
  const allVisible=visibleStudents.length>0&&visibleStudents.every(s=>selected.has(s.id));
  const groupedByBranch=useMemo(()=>visibleGroups.reduce((acc,g)=>{const label=g.branch||'Awaiting branch assignment';(acc[label] ||= []).push(g);return acc;},{}),[visibleGroups]);
  const branchTiles=useMemo(()=>{
    const keyOf=value=>String(value||'').trim().toLocaleLowerCase().replace(/\s+branch$/,'');
    const names=new Map();
    groups.map(group=>group.branch).filter(Boolean).forEach(name=>names.set(keyOf(name),name));
    branches.forEach(name=>{if(!names.has(keyOf(name)))names.set(keyOf(name),name);});
    const tiles=[...names.entries()].map(([key,name])=>{const rows=groups.filter(group=>keyOf(group.branch)===key);return{name,count:rows.reduce((n,group)=>n+group.studentCount,0),groups:rows.length};});
    if(canAssign){const rows=groups.filter(group=>!group.branch);tiles.unshift({name:'Awaiting branch assignment',count:rows.reduce((n,group)=>n+group.studentCount,0),groups:rows.length});}
    return tiles;
  },[branches,groups,canAssign]);
  const assign=async groupId=>{const value=assignments[groupId];if(!value)return;setSaving(groupId);setError('');try{await axios.put(`${API_BASE}/api/tpo/college-referrals/${encodeURIComponent(groupId)}/assign`,{branch:value},{timeout:20000});await load();}catch(e){setError(e.response?.data?.message||'Assignment failed.');}finally{setSaving('');}};
  const toggle=id=>setSelected(prev=>{const next=new Set(prev);next.has(id)?next.delete(id):next.add(id);return next;});
  const exportCsv=()=>{const rows=selectedRows.length?selectedRows:visibleStudents;if(!rows.length)return;downloadRows(rows,`IPCS_College_Referrals_${new Date().toISOString().slice(0,10)}.csv`);};

  return <section className="college-referrals-panel"><style>{`
    .cr-panel{color:#edf3ff}.cr-tools{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin:14px 0;padding:14px;border:1px solid #28344a;border-radius:14px;background:#101421}.cr-tools input,.cr-tools select{min-height:39px;border:1px solid #35415a;border-radius:9px;background:#090d16;color:#eef3ff;padding:8px 10px;font:inherit}.cr-tools input[type=search]{flex:1 1 230px}.cr-tools button,.cr-assign button,.cr-back{min-height:39px;border:1px solid #4f477e;border-radius:9px;background:#231d3d;color:#dfd8ff;padding:8px 13px;font-weight:750;cursor:pointer}.cr-branch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:12px;margin:18px 0}.cr-branch-tile{display:grid;gap:9px;min-height:114px;text-align:left;padding:17px;border:1px solid #34425b;border-radius:15px;background:linear-gradient(145deg,#111e30,#14152a);color:#edf3ff;cursor:pointer}.cr-branch-tile:hover{border-color:#8b6cff;transform:translateY(-1px)}.cr-branch-tile strong{font-size:1rem}.cr-branch-tile span{color:#c4b5fd;font-size:1.25rem;font-weight:850}.cr-branch-tile small{color:#93a2b9}.cr-branch{margin:20px 0 9px;color:#9e8dff;font-size:.75rem;font-weight:850;letter-spacing:.12em;text-transform:uppercase}.cr-group{margin:10px 0;padding:17px;border:1px solid #29344c;border-radius:15px;background:linear-gradient(145deg,#111827,#0e121e)}.cr-group-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px}.cr-group h3{margin:0 0 5px}.cr-muted{color:#93a2b9;font-size:.84rem}.cr-badge{padding:6px 9px;border-radius:999px;background:#211d39;color:#c7bbff;font-size:.73rem;font-weight:800}.cr-students{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:13px}.cr-student{padding:12px;border:1px solid #263047;border-radius:11px;background:#0a0e17;display:grid;grid-template-columns:auto 1fr;gap:9px;align-items:start}.cr-student strong{display:block}.cr-student small{display:block;color:#98a8bd;margin-top:4px;overflow-wrap:anywhere}.cr-assign{display:flex;gap:8px;align-items:center;margin-top:14px}.cr-assign select{min-height:38px;min-width:200px;border:1px solid #35415a;border-radius:8px;background:#090d16;color:#eef3ff;padding:7px}.cr-state{padding:26px;text-align:center;color:#a9b7ca;border:1px solid #273249;border-radius:14px;background:#101421}.cr-error{margin:10px 0;padding:11px;border:1px solid #853c48;border-radius:9px;background:#28161d;color:#ffbec4}@media(max-width:700px){.cr-students{grid-template-columns:1fr}.cr-group-head{flex-direction:column}.cr-assign{align-items:stretch;flex-direction:column}.cr-assign select{width:100%}}
  `}</style><div className="cr-panel">
    <p className="cr-muted">College registrations are grouped by college and event date. Administrators assign groups to a branch; assigned Branch and Territory Managers can then view their branch records.</p>
    {error&&<div role="alert" className="cr-error">{error}</div>}
    {!branch && !loading && <div className="cr-branch-grid" aria-label="Choose a referral branch">{branchTiles.map(tile=><button type="button" key={tile.name} className="cr-branch-tile" onClick={()=>setBranch(tile.name)}><strong>{tile.name}</strong><span>{tile.count} registrations</span><small>{tile.groups} college session{tile.groups===1?'':'s'}</small></button>)}</div>}
    {branch && <button type="button" className="cr-back" onClick={()=>{setBranch('');setSelected(new Set());}}>← All branches</button>}
    {branch && <div className="cr-tools"><input type="search" placeholder="Search college, student, course…" value={query} onChange={e=>setQuery(e.target.value)}/>
      <select value={month} onChange={e=>setMonth(e.target.value)}><option value="all">All months</option>{Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map(m=><option key={m} value={m}>{new Date(2020,Number(m)-1,1).toLocaleString('en',{month:'long'})}</option>)}</select>
      <select value={year} onChange={e=>setYear(e.target.value)}><option value="all">All years</option>{years.map(y=><option key={y}>{y}</option>)}</select>
      <input aria-label="From date" type="date" value={start} onChange={e=>setStart(e.target.value)}/><input aria-label="To date" type="date" value={end} onChange={e=>setEnd(e.target.value)}/>
      <button type="button" onClick={load} disabled={loading}>Refresh</button><button type="button" onClick={exportCsv} disabled={!visibleStudents.length}>Download {selectedRows.length?`${selectedRows.length} selected`:'filtered'}</button>
    </div>}
    {branch && <label className="cr-muted"><input type="checkbox" checked={allVisible} onChange={e=>setSelected(e.target.checked?new Set(visibleStudents.map(s=>s.id)):new Set())}/> Select all visible referrals</label>}
    {loading?<div className="cr-state">Loading college referrals…</div>:branch&&!visibleGroups.length?<div className="cr-state">No college referrals match these filters. New registrations will appear here.</div>:branch&&Object.entries(groupedByBranch).map(([branchName,branchGroups])=><section key={branchName}><h3 className="cr-branch">{branchName} · {branchGroups.reduce((n,g)=>n+g.studentCount,0)} registrations</h3>{branchGroups.map(group=><article className="cr-group" key={group.id}>
      <div className="cr-group-head"><div><h3>{group.college}</h3><span className="cr-muted">{group.eventDate} · {group.studentCount} student{group.studentCount===1?'':'s'}</span></div><span className="cr-badge">{group.branch||'Unassigned'}</span></div>
      <div className="cr-students">{group.students.map(student=><label className="cr-student" key={student.id}><input type="checkbox" checked={selected.has(student.id)} onChange={()=>toggle(student.id)}/><span><strong>{student.name}</strong><small>{student.email} · {student.phone}</small><small>{student.course} · {student.department} · {student.qualification} · age {student.age}</small></span></label>)}</div>
      {canAssign&&!group.branch&&<div className="cr-assign"><select aria-label={`Assign ${group.college} to branch`} value={assignments[group.id]||''} onChange={e=>setAssignments({...assignments,[group.id]:e.target.value})}><option value="">Choose branch…</option>{branches.map(value=><option key={value}>{value}</option>)}</select><button type="button" disabled={!assignments[group.id]||saving===group.id} onClick={()=>assign(group.id)}>{saving===group.id?'Assigning…':'Assign to branch'}</button></div>}
    </article>)}</section>)}</div>
  </section>;
}
