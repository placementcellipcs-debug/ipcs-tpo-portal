import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../../services/apiConfig';

const activities = [
  { id:'word-chain', title:'Team Word Chain', description:'Build a shared chain of words. Each word should connect to the previous one.', kind:'gamepal' },
  { id:'quick-thinking', title:'Quick Thinking', description:'Take one minute to list practical ideas for helping a college team prepare for interviews.', kind:'interactive' },
  { id:'team-plan', title:'Team Activity: 60-second plan', description:'Plan a short seminar or referral drive together: choose a goal, roles, and one next step.', kind:'interactive' },
];
const tokenKey = 'ipcs:college-session-token';

export default function CollegeStudentPage() {
  const [token,setToken] = useState(() => { try { return sessionStorage.getItem(tokenKey) || ''; } catch { return ''; } });
  const [student,setStudent] = useState(null);
  const [questions,setQuestions] = useState([]);
  const [answers,setAnswers] = useState({});
  const [score,setScore] = useState(null);
  const [activeActivity,setActiveActivity] = useState('');
  const [activityResponse,setActivityResponse] = useState('');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [error,setError] = useState('');
  const [authMode,setAuthMode] = useState(() => window.location.pathname.endsWith('/login') ? 'login' : 'register');
  const [form,setForm] = useState({name:'',contact:'',email:'',college:'',age:'',course:'',department:'',qualification:'Degree',password:''});
  const [loginForm,setLoginForm] = useState({email:'',password:''});
  const headers = useMemo(() => ({'x-college-access-token':token}),[token]);

  const loadStudent = useCallback(async currentToken => {
    const response = await axios.get(`${API_BASE}/api/public/college/session`,{headers:{'x-college-access-token':currentToken},timeout:20000});
    setStudent(response.data.student);
  },[]);
  useEffect(() => { if (token) void loadStudent(token).catch(requestError => { setError(requestError.response?.data?.message || 'The session could not be loaded.'); setToken(''); sessionStorage.removeItem(tokenKey); }); },[token,loadStudent]);

  const register = async event => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const response = await axios.post(`${API_BASE}/api/public/college/register`,{...form,age:Number(form.age)},{timeout:20000});
      sessionStorage.setItem(tokenKey,response.data.token); setToken(response.data.token); setStudent(response.data.student); setNotice('Registration complete. Your access is active for 12 hours.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Registration could not be saved. Try again.'); }
    finally { setBusy(false); }
  };
  const login = async event => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const response = await axios.post(`${API_BASE}/api/public/college/login`,loginForm,{timeout:20000});
      sessionStorage.setItem(tokenKey,response.data.token); setToken(response.data.token); setStudent(response.data.student); setNotice('Login successful. Your session is active for 12 hours.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Email or password is incorrect.'); }
    finally { setBusy(false); }
  };
  const beginAptitude = async () => {
    setBusy(true); setError(''); setNotice(''); setScore(null);
    try { const response=await axios.get(`${API_BASE}/api/public/college/aptitude`,{headers,timeout:20000}); setQuestions(response.data.questions || []); if (!response.data.questions?.length) setNotice('No aptitude questions are available yet. Please contact the IPCS team.'); }
    catch(requestError) { setError(requestError.response?.data?.message || 'Could not load the aptitude test.'); }
    finally { setBusy(false); }
  };
  const submitAptitude = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try { const response=await axios.post(`${API_BASE}/api/public/college/aptitude/submit`,{answers},{headers,timeout:20000}); setScore(response.data); setNotice('Your aptitude result has been saved.'); }
    catch(requestError) { setError(requestError.response?.data?.message || 'Could not save your result.'); }
    finally { setBusy(false); }
  };
  const completeActivity = async activity => {
    setBusy(true); setError(''); setNotice('');
    try { const response=await axios.post(`${API_BASE}/api/public/college/activities/${activity.kind}/complete`,{activity:activity.id,response:activityResponse},{headers,timeout:20000}); setNotice(response.data.message); setActiveActivity('');setActivityResponse(''); }
    catch(requestError) { setError(requestError.response?.data?.message || 'The activity could not be recorded.'); }
    finally { setBusy(false); }
  };

  return <main className="college-page"><style>{`
    .college-page{min-height:100vh;padding:34px 20px 70px;color:#eff4ff;background:radial-gradient(ellipse at 84% 0,rgba(117,76,238,.22),transparent 32%),#080a11;font:15px Inter,system-ui,sans-serif}.college-shell{width:min(1050px,100%);margin:auto}.college-hero{padding:clamp(26px,6vw,56px);border:1px solid #333b66;border-radius:26px;background:linear-gradient(115deg,#10243a,#15162c 60%,#241a45)}.college-eyebrow{color:#64e0ce;font-weight:800;letter-spacing:.12em;font-size:.75rem}.college-hero h1{font-size:clamp(2rem,5vw,3.5rem);line-height:1.05;letter-spacing:-.055em;margin:14px 0}.college-hero p{color:#aebbd0;max-width:690px;line-height:1.65;margin:0}.college-card{margin-top:18px;padding:24px;border:1px solid #28354d;border-radius:19px;background:#101522}.college-card h2{margin:0 0 8px;font-size:1.25rem}.college-muted{color:#99a8be;line-height:1.6}.college-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:19px}.college-field{display:grid;gap:7px;color:#aebbd0;font-size:.78rem;font-weight:700}.college-field input,.college-field select{width:100%;box-sizing:border-box;min-height:44px;border:1px solid #36435c;border-radius:10px;background:#090d16;color:#f5f7ff;padding:10px 12px;font:inherit}.college-field.wide{grid-column:1/-1}.college-btn{min-height:44px;border:0;border-radius:10px;padding:0 18px;background:linear-gradient(100deg,#6952e8,#994fe6);color:white;font-weight:800;cursor:pointer}.college-btn:disabled{opacity:.55;cursor:wait}.college-notice,.college-error{margin-top:16px;padding:12px 14px;border-radius:10px;line-height:1.5}.college-notice{border:1px solid #126d62;background:#09231f;color:#9ce9cf}.college-error{border:1px solid #853b45;background:#29151c;color:#ffc3c7}.college-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}.college-activity{display:flex;flex-direction:column;align-items:flex-start;gap:11px;min-height:165px;padding:18px;border:1px solid #333650;border-radius:15px;background:#0b101b}.college-activity p{color:#9eabc0;line-height:1.55;font-size:.84rem;margin:0;flex:1}.college-quiz{display:grid;gap:14px;margin-top:18px}.college-question{padding:15px;border:1px solid #2c3650;border-radius:13px;background:#0c111d}.college-question p{font-weight:750;margin:0 0 10px}.college-option{display:flex;gap:9px;margin:8px 0;color:#c4cde0;font-size:.88rem}.college-result{color:#74edc5;font-size:1.2rem;font-weight:850}.college-exit{float:right;border:1px solid #46516b;border-radius:9px;background:#151d2c;color:#e6eaff;padding:9px 12px;cursor:pointer}@media(max-width:750px){.college-page{padding:18px 12px 45px}.college-form,.college-grid{grid-template-columns:1fr}.college-field.wide{grid-column:auto}.college-card{padding:18px}}
  `}</style><div className="college-shell">
    <header className="college-hero"><span className="college-eyebrow">IPCS GLOBAL · COLLEGE CONNECT</span><h1>College Student<br/><span style={{color:'#a99aff'}}>Access Portal</span></h1><p>Register for campus referrals and seminars, practise aptitude, and join interactive GamePal activities created for college students. Use this page to register or resume an active session on this device.</p></header>
    {(error || notice) && <div role={error?'alert':'status'} className={error?'college-error':'college-notice'}>{error || notice}</div>}
    {!student ? <section className="college-card"><div style={{display:'flex',gap:9,marginBottom:18}}><button type="button" className="college-btn" onClick={()=>{setAuthMode('login');setError('');setNotice('');}}>Student Login</button><button type="button" className="college-btn" style={{background:authMode==='register'?'linear-gradient(100deg,#6952e8,#994fe6)':'#1a2333',border:'1px solid #36435c'}} onClick={()=>{setAuthMode('register');setError('');setNotice('');}}>New Registration</button></div>{authMode==='register' ? <><h2>Register to access college activities</h2><p className="college-muted">Complete registration to open the aptitude test and college activities. Your details are stored in the IPCS MySQL referral register. Use your email and password to return later.</p><form className="college-form" onSubmit={register}>
      {[['name','Full name','text'],['contact','Contact number','tel'],['email','Email address','email'],['college','College name','text'],['age','Age','number'],['course','Course / programme','text'],['department','Department / stream','text']].map(([key,label,type])=><label className="college-field" key={key}>{label}<input required type={type} min={type==='number'?15:undefined} max={type==='number'?100:undefined} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
      <label className="college-field">Qualification<select value={form.qualification} onChange={e=>setForm({...form,qualification:e.target.value})}><option>Degree</option><option>Diploma</option><option>Other</option></select></label>
      <label className="college-field">Create password<input required type="password" autoComplete="new-password" minLength={8} value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label>
      <div className="college-field wide"><button className="college-btn" disabled={busy}>{busy?'Saving…':'Register and continue'}</button></div>
    </form></> : <><h2>College student login</h2><p className="college-muted">Sign in with the email and password you set during registration. Access remains active for 12 hours on this device.</p><form className="college-form" onSubmit={login}><label className="college-field wide">Email address<input type="email" autoComplete="username" required value={loginForm.email} onChange={e=>setLoginForm({...loginForm,email:e.target.value})}/></label><label className="college-field wide">Password<input type="password" autoComplete="current-password" required value={loginForm.password} onChange={e=>setLoginForm({...loginForm,password:e.target.value})}/></label><div className="college-field wide"><button className="college-btn" disabled={busy}>{busy?'Signing in…':'Sign in'}</button></div></form></>}</section> : <>
      <section className="college-card"><button className="college-exit" onClick={()=>{sessionStorage.removeItem(tokenKey);setToken('');setStudent(null);setQuestions([]);setScore(null);}}>End session</button><span className="college-eyebrow">COLLEGE SESSION ACCESS</span><h2>Welcome, {student.name}</h2><p className="college-muted">{student.college} · {student.course} · {student.qualification} · {student.department}</p></section>
      <section className="college-card"><h2>Aptitude practice</h2><p className="college-muted">Take a short aptitude test. Your result is recorded for this college session.</p>{!questions.length ? <button className="college-btn" disabled={busy} onClick={beginAptitude}>{busy?'Loading…':'Open aptitude test'}</button> : <form className="college-quiz" onSubmit={submitAptitude}>{questions.map(q=><article className="college-question" key={q.id}><p>{q.question}</p>{[['A',q.optA],['B',q.optB],['C',q.optC],['D',q.optD]].filter(([,value])=>value).map(([letter,value])=><label className="college-option" key={letter}><input type="radio" name={q.id} checked={answers[q.id]===letter} onChange={()=>setAnswers({...answers,[q.id]:letter})}/>{letter}. {value}</label>)}</article>)}<button className="college-btn" disabled={busy}>{busy?'Saving…':'Submit aptitude test'}</button></form>}{score&&<p className="college-result">Score: {score.score}/{score.total} · {score.percentage}%</p>}</section>
      <section className="college-card"><h2>GamePal and interactive sessions</h2><p className="college-muted">Short, collaborative challenges for communication, problem-solving, and teamwork. Submit your response to record participation.</p><div className="college-grid">{activities.map(activity=><article className="college-activity" key={activity.id}><span className="college-eyebrow">{activity.kind==='gamepal'?'GAMEPAL':'TEAM SESSION'}</span><h3 style={{margin:0}}>{activity.title}</h3><p>{activity.description}</p>{activeActivity===activity.id?<><textarea aria-label={`${activity.title} response`} value={activityResponse} onChange={e=>setActivityResponse(e.target.value)} placeholder="Write your idea or response…" style={{width:'100%',minHeight:82,boxSizing:'border-box',resize:'vertical',border:'1px solid #36435c',borderRadius:9,background:'#090d16',color:'#f5f7ff',padding:10,font:'inherit'}}/><button className="college-btn" disabled={busy||activityResponse.trim().length<5} onClick={()=>completeActivity(activity)}>{busy?'Saving…':'Submit response'}</button><button type="button" onClick={()=>{setActiveActivity('');setActivityResponse('');}} style={{border:0,background:'transparent',color:'#aebbd0',cursor:'pointer'}}>Cancel</button></>:<button className="college-btn" disabled={busy} onClick={()=>setActiveActivity(activity.id)}>Start activity</button>}</article>)}</div></section>
    </>}
  </div></main>;
}
