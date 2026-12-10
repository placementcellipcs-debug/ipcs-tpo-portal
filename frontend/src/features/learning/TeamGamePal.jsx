import { useEffect, useState } from 'react';
import axios from 'axios';
import { ArrowLeft, ArrowsClockwise, CheckCircle, CopySimple, PaperPlaneTilt, Play, Sparkle, Trophy, UsersThree, WarningCircle } from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import './TeamGamePal.css';

const endpoint = code => `${API_BASE}/api/game-pal/team/rooms/${encodeURIComponent(code)}`;

export default function TeamGamePal({ onChooseGames }) {
  const [room, setRoom] = useState(null);
  const [code, setCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [title, setTitle] = useState('Team Connection Sprint');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const acceptRoom = payload => {
    setRoom(payload.room || null);
    setCode(payload.room?.code || '');
    setError('');
    setNotice('');
    if (payload.isHost !== undefined) setRoomHost(Boolean(payload.isHost));
  };
  const [isHost, setRoomHost] = useState(false);

  const refreshRoom = async () => {
    if (!code) return;
    try {
      const response = await axios.get(endpoint(code));
      if (response.data?.success) acceptRoom(response.data);
    } catch (loadError) {
      setError(loadError.response?.data?.message || 'Could not refresh this team session.');
    }
  };

  useEffect(() => {
    if (!code) return undefined;
    const timer = window.setInterval(refreshRoom, 3000);
    return () => window.clearInterval(timer);
  }, [code]);

  const runAction = async action => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await action();
      if (!response.data?.success) throw new Error(response.data?.message || 'The action could not be completed.');
      acceptRoom(response.data);
      return true;
    } catch (actionError) {
      setError(actionError.response?.data?.message || actionError.message || 'The action could not be completed.');
      return false;
    } finally { setBusy(false); }
  };

  const createRoom = async event => {
    event.preventDefault();
    const ok = await runAction(() => axios.post(`${API_BASE}/api/game-pal/team/rooms`, { title }));
    if (ok) setNotice('Session created. Share the six-digit code with your team.');
  };

  const joinRoom = async event => {
    event.preventDefault();
    const cleanCode = joinCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) { setError('Enter the six-digit session code.'); return; }
    setCode(cleanCode);
    const ok = await runAction(() => axios.post(`${endpoint(cleanCode)}/join`));
    if (!ok) setCode('');
    else setNotice('You joined the team session.');
  };

  const submitAnswer = async event => {
    event.preventDefault();
    const ok = await runAction(() => axios.post(`${endpoint(code)}/answer`, { answer }));
    if (ok) { setAnswer(''); setNotice('Your idea is in. You can see the team responses as they arrive.'); }
  };

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(room.code); setNotice('Session code copied.'); }
    catch { setNotice(`Share code ${room.code} with your team.`); }
  };

  const leaveRoom = () => { setRoom(null); setCode(''); setIsHost(false); setAnswer(''); setError(''); setNotice(''); };
  const memberCount = room?.members?.length || 0;
  const answeredCount = room?.members?.filter(member => member.hasAnswered).length || 0;
  const currentMember = Boolean(room?.viewerHasAnswered);

  return <Layout><main className="team-gamepal page-container">
    {onChooseGames && <nav className="gamepal-mode-switch" aria-label="GamePal modes" role="tablist">
      <button type="button" role="tab" aria-selected="false" onClick={onChooseGames}><Sparkle size={17} weight="fill" /> Individual Games</button>
      <button type="button" role="tab" aria-selected="true" className="active"><UsersThree size={17} weight="fill" /> Team Activities</button>
    </nav>}
    <header className="team-gamepal-header"><span><Sparkle size={15} weight="fill" /> PLACEMENT TEAM · GAMEPAL</span><h1>Think together.<br /><em>Build better teams.</em></h1><p>Quick, guided team activities for TPOs and placement leaders. Create a room, invite colleagues, and share one idea per round.</p></header>
    {error && <div className="team-gamepal-alert error" role="alert"><WarningCircle size={19} />{error}</div>}
    {notice && <div className="team-gamepal-alert success" role="status"><CheckCircle size={19} />{notice}</div>}

    {!room ? <section className="team-gamepal-start-grid">
      <form className="team-gamepal-panel" onSubmit={createRoom}>
        <div className="team-gamepal-panel-icon"><UsersThree size={23} weight="fill" /></div><span className="team-gamepal-kicker">HOST A TEAM SESSION</span><h2>Team Connection Sprint</h2>
        <p>Five short prompts about communication, support, and working through everyday team challenges.</p>
        <label>Session name<input value={title} onChange={event => setTitle(event.target.value)} maxLength={90} /></label>
        <button className="team-gamepal-primary" disabled={busy}><Play size={17} weight="fill" />{busy ? 'Creating…' : 'Create session'}</button>
      </form>
      <form className="team-gamepal-panel team-gamepal-join" onSubmit={joinRoom}>
        <div className="team-gamepal-panel-icon"><ArrowLeft size={23} /></div><span className="team-gamepal-kicker">JOIN YOUR TEAM</span><h2>Have a room code?</h2>
        <p>Join a colleague’s open session. Up to 12 placement staff can share ideas together.</p>
        <label>Six-digit session code<input inputMode="numeric" autoComplete="one-time-code" placeholder="000000" value={joinCode} onChange={event => setJoinCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
        <button className="team-gamepal-secondary" disabled={busy}>Join session</button>
      </form>
    </section> : <section className="team-gamepal-session">
      <div className="team-gamepal-session-head"><div><button className="team-gamepal-back" onClick={leaveRoom}>← Leave room</button><span className="team-gamepal-kicker">{room.status === 'lobby' ? 'TEAM LOBBY' : room.status === 'finished' ? 'SESSION COMPLETE' : `ROUND ${room.round} OF ${room.totalRounds}`}</span><h2>{room.title}</h2></div><div className="team-gamepal-room-code"><small>SHARE THIS CODE</small><strong>{room.code}</strong><button onClick={copyCode} aria-label="Copy session code"><CopySimple size={17} /> Copy</button></div></div>
      {room.status === 'lobby' ? <div className="team-gamepal-lobby"><div className="team-gamepal-prompt-card"><span>READY WHEN YOU ARE</span><h3>Bring your team into the room.</h3><p>The host can start once at least two placement staff have joined.</p>{isHost && <button className="team-gamepal-primary" disabled={busy || memberCount < 2} onClick={() => runAction(() => axios.post(`${endpoint(code)}/start`))}><Play size={17} weight="fill" /> Start the sprint</button>}</div><MemberList room={room} /></div>
        : room.status === 'finished' ? <div className="team-gamepal-finish"><Trophy size={42} weight="fill" /><span>TEAM SCORE</span><strong>{room.teamScore}</strong><p>Thanks for sharing your ideas. The room will remain available for six hours.</p><button className="team-gamepal-secondary" onClick={leaveRoom}>Start another session</button></div>
          : <div className="team-gamepal-play-grid"><section className="team-gamepal-round"><div className="team-gamepal-round-meta"><span>TEAM CONNECTION SPRINT</span><b>{room.round} / {room.totalRounds}</b></div><h3>{room.prompt}</h3>{currentMember ? <div className="team-gamepal-submitted"><CheckCircle size={21} /> Your response is submitted. Watch the team ideas arrive below.</div> : <form onSubmit={submitAnswer}><label htmlFor="team-game-answer">Your idea</label><textarea id="team-game-answer" rows={4} maxLength={500} value={answer} onChange={event => setAnswer(event.target.value)} placeholder="Share a practical, supportive idea…" /><div className="team-gamepal-answer-footer"><span>{answer.length}/500 · One response per round</span><button className="team-gamepal-primary" disabled={busy || answeredCount >= memberCount}><PaperPlaneTilt size={17} /> Send idea</button></div></form>}<div className="team-gamepal-response-list"><div><b>Team ideas</b><span>{answeredCount} of {memberCount} shared</span></div>{room.answers.length ? room.answers.map((item, index) => <article key={`${item.name}-${index}`}><b>{item.name}</b><p>{item.text}</p></article>) : <p className="team-gamepal-waiting">Responses appear here as teammates submit them.</p>}</div>{isHost && <button className="team-gamepal-advance" disabled={busy} onClick={() => runAction(() => axios.post(`${endpoint(code)}/advance`))}>{room.round === room.totalRounds ? 'Finish team sprint' : 'Move to next round'} <ArrowsClockwise size={16} /></button>}</section><MemberList room={room} /></div>}
      <div className="team-gamepal-session-foot"><span>Live updates every few seconds · Room expires 6 hours after its last activity</span><button onClick={refreshRoom} disabled={busy}><ArrowsClockwise size={15} /> Refresh</button></div>
    </section>}
  </main></Layout>;
}

function MemberList({ room }) {
  return <aside className="team-gamepal-members"><div><UsersThree size={19} /><b>Your team</b><span>{room.members.length}/12</span></div>{room.members.map((member, index) => <article key={`${member.name}-${index}`}><i>{member.name.slice(0, 1).toUpperCase()}</i><span><b>{member.name}</b><small>{room.status === 'lobby' ? (index === 0 ? 'Session host' : 'Ready to play') : member.hasAnswered ? 'Idea shared' : 'Thinking…'}</small></span>{room.status !== 'lobby' && <strong>{member.score}</strong>}</article>)}</aside>;
}
