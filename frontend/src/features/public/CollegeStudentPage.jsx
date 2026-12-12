import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { API_BASE } from '../../services/apiConfig';
import BrainGym from '../learning/BrainGym';
import CollegeGameRooms from './CollegeGameRooms';
const tokenKey = 'ipcs:college-session-token';

export default function CollegeStudentPage() {
  const [token,setToken] = useState(() => { try { return sessionStorage.getItem(tokenKey) || ''; } catch { return ''; } });
  const [student,setStudent] = useState(null);
  const [questions,setQuestions] = useState([]);
  const [answers,setAnswers] = useState({});
  const [score,setScore] = useState(null);
  const [busy,setBusy] = useState(false);
  const [sessionLoading,setSessionLoading] = useState(() => Boolean(token));
  const [sessionRetry,setSessionRetry] = useState(0);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [form,setForm] = useState({name:'',contact:'',email:'',college:'',qualification:''});
  const headers = useMemo(() => ({'x-college-access-token':token}),[token]);

  const loadStudent = useCallback(async currentToken => {
    const response = await axios.get(`${API_BASE}/api/public/college/session`,{headers:{'x-college-access-token':currentToken},timeout:20000});
    setStudent(response.data.student);
  },[]);
  useEffect(() => {
    if (!token) { setSessionLoading(false); return undefined; }
    let active = true;
    setSessionLoading(true); setError('');
    void loadStudent(token).catch(requestError => {
      if (!active) return;
      setStudent(null);
      const status = requestError.response?.status;
      if (status === 401) {
        setError(requestError.response?.data?.message || 'Your college session expired. Register again to continue.');
        sessionStorage.removeItem(tokenKey); setToken('');
      } else {
        setError(requestError.response?.data?.message || (status ? `The college service returned an error (${status}). Retry in a moment.` : 'Could not connect to the college service. Check your connection and retry.'));
      }
    }).finally(() => { if (active) setSessionLoading(false); });
    return () => { active = false; };
  },[token,loadStudent,sessionRetry]);

  const register = async event => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const response = await axios.post(`${API_BASE}/api/public/college/register`,form,{timeout:20000});
      sessionStorage.setItem(tokenKey,response.data.token); setToken(response.data.token); setStudent(response.data.student); setNotice('Registration complete. Your college activities are ready.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Registration could not be saved. Try again.'); }
    finally { setBusy(false); }
  };
  const beginAptitude = async () => {
    setBusy(true); setError(''); setNotice(''); setScore(null);
    try { const response=await axios.get(`${API_BASE}/api/public/college/aptitude`,{headers,timeout:20000}); setQuestions(response.data.questions || []); if (!response.data.questions?.length) setNotice('No aptitude questions are available yet. Please contact the IPCS team.'); }
    catch(requestError) { if (requestError.response?.status === 401) { sessionStorage.removeItem(tokenKey); setToken(''); setStudent(null); } setError(requestError.response?.data?.message || 'Could not load the aptitude test.'); }
    finally { setBusy(false); }
  };
  const submitAptitude = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try { const response=await axios.post(`${API_BASE}/api/public/college/aptitude/submit`,{answers},{headers,timeout:20000}); setScore(response.data); setNotice('Your aptitude result has been saved.'); }
    catch(requestError) { if (requestError.response?.status === 401) { sessionStorage.removeItem(tokenKey); setToken(''); setStudent(null); } setError(requestError.response?.data?.message || 'Could not save your result.'); }
    finally { setBusy(false); }
  };
  const saveGameResult = async result => {
    setError('');
    try {
      const response = await axios.post(`${API_BASE}/api/public/college/activities/gamepal/complete`,result,{headers,timeout:20000});
      setNotice(response.data.message || 'Your GamePal score has been saved.');
    } catch (requestError) {
      if (requestError.response?.status === 401) { sessionStorage.removeItem(tokenKey); setToken(''); setStudent(null); }
      setError(requestError.response?.data?.message || 'Your GamePal score could not be saved.');
    }
  };

  return <main className="college-page"><style>{`
    .college-page{min-height:100vh;padding:24px 20px 70px;color:#eff4ff;background:radial-gradient(ellipse at 84% 0,rgba(117,76,238,.28),transparent 32%),radial-gradient(ellipse at 5% 65%,rgba(20,184,166,.12),transparent 38%),#080a11;font:15px Inter,system-ui,sans-serif}.college-shell{width:min(1050px,100%);margin:auto}.college-home-link{display:inline-flex;align-items:center;gap:8px;margin:0 0 14px;padding:9px 12px;border:1px solid #36435c;border-radius:10px;background:#101522;color:#cbd5e1;text-decoration:none;font-weight:750}.college-home-link:hover{border-color:#5eead4;color:#fff}.college-hero{position:relative;overflow:hidden;padding:clamp(28px,6vw,60px);border:1px solid #4f4c91;border-radius:28px;background:radial-gradient(circle at 88% 15%,rgba(168,85,247,.32),transparent 35%),linear-gradient(115deg,#102c3c,#15162c 60%,#291b4e);box-shadow:0 22px 65px rgba(0,0,0,.26)}.college-eyebrow{color:#64e0ce;font-weight:850;letter-spacing:.12em;font-size:.75rem}.college-hero h1{font-size:clamp(2rem,5vw,3.5rem);line-height:1.05;letter-spacing:-.055em;margin:14px 0}.college-hero p{color:#b5c4d9;max-width:690px;line-height:1.65;margin:0}.college-card{margin-top:18px;padding:clamp(19px,3vw,28px);border:1px solid #303b57;border-radius:20px;background:linear-gradient(145deg,rgba(18,27,44,.98),rgba(14,17,31,.98));box-shadow:0 15px 38px rgba(0,0,0,.18)}.college-card h2{margin:0 0 8px;font-size:1.25rem}.college-muted{color:#a5b4ca;line-height:1.65}.college-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px;margin-top:20px}.college-field{display:grid;gap:7px;color:#b9c6d9;font-size:.78rem;font-weight:750}.college-field input,.college-field select{width:100%;box-sizing:border-box;min-height:46px;border:1px solid #3b4965;border-radius:11px;background:#090d16;color:#f5f7ff;padding:10px 12px;font:inherit}.college-field input:focus,.college-field select:focus{outline:2px solid rgba(94,234,212,.6);border-color:#5eead4}.college-field.wide{grid-column:1/-1}.college-btn{min-height:46px;border:0;border-radius:11px;padding:0 18px;background:linear-gradient(100deg,#6554ed,#a24de8);color:white;font-weight:850;cursor:pointer;box-shadow:0 8px 20px rgba(124,58,237,.2)}.college-btn:hover:not(:disabled){filter:brightness(1.1);transform:translateY(-1px)}.college-btn:disabled{opacity:.55;cursor:wait}.college-notice,.college-error{margin-top:16px;padding:12px 14px;border-radius:10px;line-height:1.5}.college-notice{border:1px solid #126d62;background:#09231f;color:#9ce9cf}.college-error{border:1px solid #853b45;background:#29151c;color:#ffc3c7}.college-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}.college-activity{display:flex;flex-direction:column;align-items:flex-start;gap:11px;min-height:165px;padding:19px;border:1px solid #344565;border-radius:16px;background:radial-gradient(circle at 100% 0,rgba(96,165,250,.16),transparent 48%),#0b101b}.college-activity:nth-child(2){border-color:#3c776f;background:radial-gradient(circle at 100% 0,rgba(45,212,191,.17),transparent 48%),#0b101b}.college-activity:nth-child(3){border-color:#60447d;background:radial-gradient(circle at 100% 0,rgba(217,70,239,.17),transparent 48%),#0b101b}.college-activity p{color:#a9b8ce;line-height:1.55;font-size:.84rem;margin:0;flex:1}.college-info-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:16px}.college-info{padding:16px;border:1px solid #34415c;border-radius:14px;background:linear-gradient(145deg,#111d2d,#101321)}.college-info:nth-child(2){border-color:#275e59}.college-info:nth-child(3){border-color:#5b3e71}.college-info h3{margin:0 0 7px;font-size:.95rem}.college-info p{margin:0;color:#a2b1c7;font-size:.83rem;line-height:1.55}.college-quiz{display:grid;gap:14px;margin-top:18px}.college-question{padding:15px;border:1px solid #2c3650;border-radius:13px;background:#0c111d}.college-question p{font-weight:750;margin:0 0 10px}.college-option{display:flex;gap:9px;margin:8px 0;color:#c4cde0;font-size:.88rem}.college-result{color:#74edc5;font-size:1.2rem;font-weight:850}.college-exit{float:right;border:1px solid #46516b;border-radius:9px;background:#151d2c;color:#e6eaff;padding:9px 12px;cursor:pointer}.college-room-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:18px}.college-room-form{display:flex;align-items:end;gap:12px;padding:16px;border:1px solid #34415c;border-radius:14px;background:#0c111d}.college-room-form .college-field{flex:1}.college-room-secondary{min-height:44px;border:1px solid #40506d;border-radius:10px;padding:0 14px;background:#192338;color:#e6edff;font-weight:800;cursor:pointer}.college-room-secondary:disabled{opacity:.5}.college-room-panel{margin-top:16px;padding:18px;border:1px solid #3c4770;border-radius:16px;background:linear-gradient(140deg,#121b30,#16132b)}.college-room-heading{display:flex;align-items:center;gap:28px;flex-wrap:wrap}.college-room-heading>div{display:grid;gap:5px}.college-room-heading strong{font-size:1.8rem;letter-spacing:.18em;color:#a99aff}.college-room-heading b{font-size:1.05rem}.college-room-heading button{margin-left:auto}.college-room-members{margin:18px 0;padding:13px;border:1px solid #303b57;border-radius:12px;background:#0b101b}.college-room-members h3{display:flex;justify-content:space-between;margin:0 0 9px;font-size:.95rem}.college-room-members h3 span,.college-room-member span{color:#9eabc0}.college-room-member{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #263148}.college-room-game{margin-top:14px}.college-room-instructions{margin-top:18px;color:#aebbd0}.college-room-instructions summary{cursor:pointer;font-weight:750;color:#d6d2ff}.college-room-instructions ol{line-height:1.7;padding-left:22px}@media(max-width:750px){.college-page{padding:16px 12px 45px}.college-form,.college-grid,.college-info-grid,.college-room-actions{grid-template-columns:1fr}.college-field.wide{grid-column:auto}.college-card{padding:18px}.college-room-form{align-items:stretch;flex-direction:column}.college-room-heading{gap:14px}.college-room-heading button{margin-left:0}.college-room-member{align-items:flex-start;flex-direction:column}}
  `}</style><div className="college-shell">
    <Link className="college-home-link" to="/">← Back to main page</Link>
    <header className="college-hero"><span className="college-eyebrow">IPCS GLOBAL · COLLEGE CONNECT</span><h1>College Student<br/><span style={{color:'#a99aff'}}>Learning & Placement Hub</span></h1><p>Register once to explore aptitude practice, interactive team activities, GamePal, and placement guidance for college students.</p></header>
    {(error || notice) && <div role={error?'alert':'status'} className={error?'college-error':'college-notice'}>{error || notice}</div>}
    {sessionLoading ? <section className="college-card" role="status"><span className="college-eyebrow">RESTORING YOUR SESSION</span><h2>Connecting to your college hub…</h2><p className="college-muted">Your registration is saved. Please wait while we reconnect.</p></section> : token && !student ? <section className="college-card"><span className="college-eyebrow">COLLEGE SESSION</span><h2>We couldn’t restore your session</h2><p className="college-muted">Your registration token is still saved. Retry the connection, or start a new registration if this device has changed users.</p><div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:18}}><button type="button" className="college-btn" onClick={()=>{setError('');setSessionRetry(value=>value+1);}}>Retry connection</button><button type="button" className="college-btn" style={{background:'#1a2333',border:'1px solid #36435c'}} onClick={()=>{sessionStorage.removeItem(tokenKey);setToken('');setStudent(null);setError('');}}>Start a new registration</button></div></section> : !student ? <section className="college-card"><span className="college-eyebrow">QUICK REGISTRATION · NO PASSWORD</span><h2>Start your college session</h2><p className="college-muted">Enter the five details below. You’ll go straight to your college activity hub after registration.</p><form className="college-form" autoComplete="off" onSubmit={register}>
      {[['name','Full name','text'],['contact','Contact number','tel'],['email','Email address','email'],['college','College name','text']].map(([key,label,type])=><label className="college-field" key={key}>{label}<input required type={type} autoComplete={key==='email'?'email':'on'} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
      <label className="college-field">Qualification<select required value={form.qualification} onChange={e=>setForm({...form,qualification:e.target.value})}><option value="">Select qualification</option><option>Degree</option><option>Diploma</option><option>Other</option></select></label>
      <div className="college-field wide"><button className="college-btn" disabled={busy}>{busy?'Registering…':'Register and open college hub'}</button></div>
    </form></section> : <>
      <section className="college-card"><button className="college-exit" onClick={()=>{sessionStorage.removeItem(tokenKey);setToken('');setStudent(null);setQuestions([]);setScore(null);}}>Start a new registration</button><span className="college-eyebrow">YOUR COLLEGE HUB</span><h2>Welcome, {student.name}</h2><p className="college-muted">{student.college} · {student.qualification} · Your registration is ready.</p></section>
      <section className="college-card"><span className="college-eyebrow">YOUR NEXT STEPS</span><h2>Explore placement preparation</h2><p className="college-muted">IPCS visits colleges to connect students with career guidance and employment opportunities. Join seminars, aptitude practice, teamwork activities, and referral events to prepare for the next step in your career.</p><div className="college-info-grid"><article className="college-info"><h3>Placement activities</h3><p>Take part in campus placement seminars, career readiness sessions, and guidance about hiring opportunities.</p></article><article className="college-info"><h3>Aptitude practice</h3><p>Build confidence in quantitative, verbal, and logical reasoning with short practice tests.</p></article><article className="college-info"><h3>Referrals & teamwork</h3><p>Connect with the IPCS branch team and join interactive group challenges designed for collaboration.</p></article></div></section>
      <section className="college-card"><h2>Aptitude practice</h2><p className="college-muted">Take a short aptitude test. Your result is recorded for this college session.</p>{!questions.length ? <button className="college-btn" disabled={busy} onClick={beginAptitude}>{busy?'Loading…':'Open aptitude test'}</button> : <form className="college-quiz" onSubmit={submitAptitude}>{questions.map(q=><article className="college-question" key={q.id}><p>{q.question}</p>{[['A',q.optA],['B',q.optB],['C',q.optC],['D',q.optD]].filter(([,value])=>value).map(([letter,value])=><label className="college-option" key={letter}><input type="radio" name={q.id} checked={answers[q.id]===letter} onChange={()=>setAnswers({...answers,[q.id]:letter})}/>{letter}. {value}</label>)}</article>)}<button className="college-btn" disabled={busy}>{busy?'Saving…':'Submit aptitude test'}</button></form>}{score&&<p className="college-result">Score: {score.score}/{score.total} · {score.percentage}%</p>}</section>
      <section className="college-card college-gamepal"><span className="college-eyebrow">IPCS GAMEPAL</span><h2>Games, progress, and daily challenges</h2><p className="college-muted">Play the GamePal games students already know. Your scores are saved with this college registration.</p><BrainGym key={student.id} embedded profileId={student.id} onGameResult={saveGameResult}/></section>
      <CollegeGameRooms student={student}/>
    </>}
  </div></main>;
}
