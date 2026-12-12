import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE } from '../../services/apiConfig';

const tokenKey = 'ipcs:college-session-token';
const choices = [['A','optA'],['B','optB'],['C','optC'],['D','optD']];

export default function CollegeAptitudePage() {
  const navigate = useNavigate();
  const token = useMemo(() => { try { return sessionStorage.getItem(tokenKey) || ''; } catch { return ''; } }, []);
  const headers = useMemo(() => ({ 'x-college-access-token': token }), [token]);
  const [student,setStudent] = useState(null);
  const [questions,setQuestions] = useState([]);
  const [answers,setAnswers] = useState({});
  const [currentIndex,setCurrentIndex] = useState(0);
  const [result,setResult] = useState(null);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const current = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;

  useEffect(() => {
    let active = true;
    if (!token) { setLoading(false); setError('Register for a college session before starting the aptitude test.'); return undefined; }
    const load = async () => {
      setLoading(true); setError('');
      try {
        const [sessionResponse,questionResponse] = await Promise.all([
          axios.get(`${API_BASE}/api/public/college/session`, { headers, timeout: 20000 }),
          axios.get(`${API_BASE}/api/public/college/aptitude`, { headers, timeout: 20000 }),
        ]);
        if (!active) return;
        setStudent(sessionResponse.data.student);
        setQuestions(questionResponse.data.questions || []);
        if (!questionResponse.data.questions?.length) setError('There are no aptitude questions available right now. Please try again later.');
      } catch (requestError) {
        if (!active) return;
        const status = requestError.response?.status;
        if (status === 401) {
          try { sessionStorage.removeItem(tokenKey); } catch { /* storage may be unavailable */ }
          setError('Your college session has expired. Register again to continue.');
        } else setError(requestError.response?.data?.message || 'The aptitude test could not be loaded. Please try again.');
      } finally { if (active) setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, [headers,token]);

  const submit = async event => {
    event.preventDefault();
    if (answeredCount !== questions.length) { setError(`Please answer all ${questions.length} questions before submitting.`); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await axios.post(`${API_BASE}/api/public/college/aptitude/submit`, { answers }, { headers, timeout: 20000 });
      setResult(response.data); setNotice('Your result has been saved to your college session.');
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        try { sessionStorage.removeItem(tokenKey); } catch { /* storage may be unavailable */ }
        setError('Your college session has expired. Register again to continue.');
      } else setError(requestError.response?.data?.message || 'Your result could not be saved. Please try again.');
    } finally { setSaving(false); }
  };

  return <main className="college-aptitude-page">
    <style>{`
      .college-aptitude-page{--ca-ink:#f5f7ff;--ca-muted:#aab8d0;min-height:100vh;padding:22px 20px 72px;color:var(--ca-ink);background:radial-gradient(ellipse at 12% 12%,rgba(30,202,190,.17),transparent 35%),radial-gradient(ellipse at 90% 8%,rgba(139,92,246,.29),transparent 36%),#080a12;font:15px Inter,system-ui,sans-serif;overflow:hidden}
      .ca-shell{width:min(900px,100%);margin:auto;position:relative;z-index:1}.ca-back{display:inline-flex;align-items:center;gap:8px;margin-bottom:18px;padding:10px 14px;border:1px solid #394763;border-radius:12px;background:#111827;color:#e4ebfa;text-decoration:none;font-weight:750;transition:.2s}.ca-back:hover{border-color:#59dbc9;transform:translateX(-2px)}
      .ca-hero{position:relative;isolation:isolate;overflow:hidden;padding:clamp(26px,5vw,46px);border:1px solid #49477f;border-radius:28px;background:linear-gradient(120deg,rgba(11,52,66,.96),rgba(19,23,48,.96) 54%,rgba(54,27,83,.96));box-shadow:0 25px 85px rgba(0,0,0,.3);animation:ca-rise .7s cubic-bezier(.2,.8,.2,1) both}
      .ca-hero:before,.ca-hero:after{content:"";position:absolute;z-index:-1;border:1px solid rgba(165,151,255,.2);border-radius:50%;animation:ca-orbit 20s linear infinite}.ca-hero:before{width:340px;height:340px;right:-105px;top:-195px}.ca-hero:after{width:220px;height:220px;right:-44px;top:-135px;animation-direction:reverse}.ca-eyebrow{display:inline-flex;align-items:center;gap:8px;color:#70e5d2;font-size:.76rem;font-weight:850;letter-spacing:.14em;text-transform:uppercase}.ca-eyebrow i{width:8px;height:8px;border-radius:50%;background:#5eead4;box-shadow:0 0 15px #5eead4;animation:ca-pulse 1.8s ease-in-out infinite}
      .ca-hero h1{margin:13px 0 8px;font-size:clamp(2rem,6vw,3.3rem);line-height:1.02;letter-spacing:-.055em}.ca-hero h1 span{color:#ad9bff}.ca-hero p{max-width:600px;margin:0;color:#c1cbe0;line-height:1.65}.ca-student{display:inline-flex;align-items:center;gap:8px;margin-top:20px;padding:8px 12px;border:1px solid rgba(111,226,208,.25);border-radius:999px;background:rgba(6,20,30,.4);color:#d8e5f6;font-size:.85rem}
      .ca-main{margin-top:18px;padding:clamp(18px,4vw,30px);border:1px solid #2e3b57;border-radius:24px;background:linear-gradient(150deg,rgba(17,25,42,.97),rgba(12,15,29,.97));box-shadow:0 20px 60px rgba(0,0,0,.24);animation:ca-rise .7s .12s cubic-bezier(.2,.8,.2,1) both}.ca-progress-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:10px;color:#a9b7cf;font-size:.87rem}.ca-progress-head strong{color:#e8e5ff}.ca-progress-track{height:9px;overflow:hidden;border-radius:999px;background:#232c41}.ca-progress-fill{height:100%;border-radius:inherit;background:linear-gradient(90deg,#42d8c3,#8b72ff,#cf6dff);box-shadow:0 0 20px rgba(139,114,255,.5);transition:width .5s cubic-bezier(.2,.8,.2,1)}
      .ca-question{position:relative;min-height:300px;margin-top:22px;padding:clamp(20px,4vw,32px);border:1px solid #36425f;border-radius:20px;background:radial-gradient(circle at 100% 0,rgba(112,91,226,.12),transparent 40%),#0b111e;animation:ca-card-in .42s cubic-bezier(.2,.8,.2,1) both}.ca-question-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.ca-number{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:linear-gradient(140deg,#5eead4,#8b72ff);color:#0c1320;font-weight:950;box-shadow:0 7px 20px rgba(94,234,212,.16)}.ca-category{padding:7px 10px;border:1px solid #4a3d73;border-radius:999px;background:#1a1830;color:#c8bdff;font-size:.74rem;font-weight:800}.ca-question h2{max-width:740px;margin:23px 0 22px;font-size:clamp(1.12rem,2.7vw,1.52rem);line-height:1.45;letter-spacing:-.02em}.ca-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ca-option{display:flex;align-items:center;gap:12px;min-height:62px;padding:12px 14px;border:1px solid #313d57;border-radius:14px;background:#111a2a;color:#d7dfed;text-align:left;font:inherit;cursor:pointer;transition:transform .18s,border-color .18s,background .18s,box-shadow .18s}.ca-option:hover{transform:translateY(-2px);border-color:#6685aa;background:#152137}.ca-option.selected{border-color:#8b72ff;background:linear-gradient(105deg,rgba(106,82,224,.2),rgba(43,176,167,.12));box-shadow:0 0 0 2px rgba(139,114,255,.12)}.ca-option-key{display:grid;place-items:center;flex:0 0 32px;height:32px;border:1px solid #45516a;border-radius:10px;background:#19243a;color:#aebdd5;font-size:.82rem;font-weight:900}.ca-option.selected .ca-option-key{border-color:#9c86ff;background:#8067ef;color:white}.ca-option-text{line-height:1.42}
      .ca-controls{display:flex;justify-content:space-between;gap:12px;margin-top:18px}.ca-control{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 17px;border:1px solid #3a4864;border-radius:12px;background:#172136;color:#e0e8f7;font:inherit;font-weight:800;cursor:pointer;transition:.18s}.ca-control:hover:not(:disabled){transform:translateY(-1px);border-color:#7182a7}.ca-control:disabled{opacity:.42;cursor:not-allowed}.ca-control.primary{border:0;background:linear-gradient(100deg,#6555ec,#a24de8);box-shadow:0 8px 24px rgba(130,85,238,.25);color:#fff}.ca-control.primary:hover:not(:disabled){filter:brightness(1.12)}
      .ca-error,.ca-notice{margin:14px 0 0;padding:12px 14px;border-radius:12px;line-height:1.5}.ca-error{border:1px solid #913e4d;background:#29151d;color:#ffc6cc}.ca-notice{border:1px solid #227869;background:#0c2927;color:#a2f2d7}.ca-state{display:grid;place-items:center;min-height:380px;text-align:center}.ca-spinner{width:48px;height:48px;margin-bottom:18px;border:3px solid #29334a;border-top-color:#64e2d0;border-right-color:#947bff;border-radius:50%;animation:ca-spin .9s linear infinite}.ca-state h2{margin:0 0 8px}.ca-state p{margin:0;color:var(--ca-muted);line-height:1.55}.ca-empty-icon{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 17px;border:1px solid #515086;border-radius:20px;background:#1c1a37;color:#b3a4ff;font-size:1.65rem}
      .ca-result{text-align:center;padding:clamp(26px,6vw,52px) 10px;animation:ca-rise .65s cubic-bezier(.2,.8,.2,1) both}.ca-result-orb{display:grid;place-items:center;width:118px;height:118px;margin:0 auto 22px;border:1px solid rgba(94,234,212,.5);border-radius:50%;background:radial-gradient(circle,#244c59,#201b43 70%);box-shadow:0 0 0 9px rgba(139,114,255,.08),0 0 50px rgba(94,234,212,.18);font-size:3rem;animation:ca-float 3s ease-in-out infinite}.ca-result h2{margin:0 0 8px;font-size:clamp(1.7rem,5vw,2.5rem)}.ca-result p{color:var(--ca-muted)}.ca-score{margin:22px auto 26px;color:#ada0ff;font-size:clamp(2.4rem,8vw,4.2rem);font-weight:950;letter-spacing:-.06em}.ca-score small{display:block;margin-top:4px;color:#aab8d0;font-size:.92rem;font-weight:650;letter-spacing:0}.ca-state .ca-control,.ca-result .ca-control{margin-top:14px}
      @keyframes ca-rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}@keyframes ca-card-in{from{opacity:0;transform:translateX(18px) scale(.99)}to{opacity:1;transform:translateX(0) scale(1)}}@keyframes ca-spin{to{transform:rotate(360deg)}}@keyframes ca-pulse{50%{opacity:.4;box-shadow:0 0 4px #5eead4}}@keyframes ca-orbit{to{transform:rotate(360deg)}}@keyframes ca-float{50%{transform:translateY(-7px)}}@media(max-width:640px){.college-aptitude-page{padding:14px 12px 45px}.ca-hero{border-radius:21px}.ca-main{border-radius:18px;padding:15px}.ca-question{min-height:0;padding:18px}.ca-options{grid-template-columns:1fr;gap:9px}.ca-option{min-height:56px}.ca-controls{position:sticky;bottom:10px;z-index:5;padding:8px;border:1px solid #36425f;border-radius:15px;background:rgba(9,13,24,.92);backdrop-filter:blur(12px)}.ca-controls .ca-control{flex:1;padding:0 10px}.ca-progress-head{font-size:.8rem}}
      @media(prefers-reduced-motion:reduce){.college-aptitude-page *, .college-aptitude-page *:before,.college-aptitude-page *:after{animation-duration:.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important;transition-duration:.01ms!important}}
    `}</style>
    <div className="ca-shell">
      <Link className="ca-back" to="/college">← Back to college hub</Link>
      <header className="ca-hero"><span className="ca-eyebrow"><i/> IPCS GLOBAL · COLLEGE CONNECT</span><h1>Aptitude <span>Challenge</span></h1><p>Take a moment, focus on one question at a time, and show what you know. Your progress is saved when you submit your answers.</p>{student&&<span className="ca-student">✦ {student.name} <span aria-hidden="true">·</span> {student.college}</span>}</header>
      <section className="ca-main" aria-live="polite">
        {loading ? <div className="ca-state"><div><div className="ca-spinner"/><h2>Preparing your test</h2><p>Loading your questions and setting up your space…</p></div></div>
          : error && !questions.length ? <div className="ca-state"><div><div className="ca-empty-icon">✦</div><h2>We can’t open the test yet</h2><p>{error}</p><Link className="ca-control primary" to="/college">Return to college hub</Link></div></div>
          : result ? <div className="ca-result"><div className="ca-result-orb">✦</div><span className="ca-eyebrow">TEST COMPLETE</span><h2>Great work{student?.name ? `, ${student.name.split(' ')[0]}` : ''}!</h2><p>{notice || 'Your aptitude result has been saved.'}</p><div className="ca-score">{result.score}<small>out of {result.total} correct · {result.percentage}%</small></div><Link className="ca-control primary" to="/college">Back to college hub →</Link></div>
          : current && <form onSubmit={submit}>
            <div className="ca-progress-head"><span>Question <strong>{currentIndex+1}</strong> of {questions.length}</span><span>{answeredCount} answered</span></div>
            <div className="ca-progress-track" role="progressbar" aria-label="Test completion" aria-valuemin="0" aria-valuemax={questions.length} aria-valuenow={answeredCount}><div className="ca-progress-fill" style={{width:`${progress}%`}}/></div>
            {error&&<p className="ca-error" role="alert">{error}</p>}
            <article className="ca-question" key={current.id || currentIndex}>
              <div className="ca-question-top"><span className="ca-number">{String(currentIndex+1).padStart(2,'0')}</span>{current.category&&<span className="ca-category">{current.category}</span>}</div>
              <h2>{current.question}</h2>
              <div className="ca-options" role="radiogroup" aria-label="Answer choices">{choices.filter(([,field])=>current[field]).map(([letter,field])=><button type="button" role="radio" aria-checked={answers[current.id]===letter} className={`ca-option ${answers[current.id]===letter?'selected':''}`} key={letter} onClick={()=>{setAnswers(previous=>({...previous,[current.id]:letter}));setError('');}}><span className="ca-option-key">{letter}</span><span className="ca-option-text">{current[field]}</span></button>)}</div>
            </article>
            <div className="ca-controls"><button type="button" className="ca-control" disabled={currentIndex===0} onClick={()=>{setCurrentIndex(index=>index-1);setError('');}}>← Previous</button>{currentIndex<questions.length-1?<button type="button" className="ca-control primary" onClick={()=>{setCurrentIndex(index=>index+1);setError('');}}>Next question →</button>:<button type="submit" className="ca-control primary" disabled={saving}>{saving?'Saving result…':'Submit aptitude test ✓'}</button>}</div>
          </form>}
      </section>
    </div>
  </main>;
}
