import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { API_BASE } from '../../services/apiConfig';
import BrainGym, { GAMEPAL_GAMES } from '../learning/BrainGym';

const tokenKey = 'ipcs:college-session-token';
const url = code => `${API_BASE}/api/public/college/gamepal/rooms/${encodeURIComponent(code)}`;

export default function CollegeGameRooms({ student }) {
  const token = useMemo(() => { try { return sessionStorage.getItem(tokenKey) || ''; } catch { return ''; } }, []);
  const headers = useMemo(() => ({ 'x-college-access-token': token }), [token]);
  const [gameId,setGameId] = useState(GAMEPAL_GAMES[0]?.id || '');
  const [code,setCode] = useState('');
  const [room,setRoom] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [submitted,setSubmitted] = useState(false);
  const [pendingResult,setPendingResult] = useState(null);

  const refresh = useCallback(async currentCode => {
    if (!currentCode) return;
    try {
      const response = await axios.get(url(currentCode), { headers, timeout: 15000 });
      setRoom(response.data.room);
      if (response.data.room.allSubmitted) setSubmitted(true);
      setError('');
    } catch (e) { setError(e.response?.data?.message || 'Could not refresh the room.'); }
  }, [headers]);
  useEffect(() => {
    if (!room?.code || ['finished','expired'].includes(room.status)) return undefined;
    const timer = window.setInterval(() => { void refresh(room.code); }, 6000);
    return () => window.clearInterval(timer);
  }, [room?.code, room?.status, refresh]);

  const create = async event => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await axios.post(`${API_BASE}/api/public/college/gamepal/rooms`, { gameId }, { headers, timeout: 15000 });
      setRoom(response.data.room); setCode(response.data.room.code); setSubmitted(false);
      setMessage('Room created. Share the six-character code with your friends. They have five minutes to join.');
    } catch (e) { setError(e.response?.data?.message || 'Could not create the room.'); }
    finally { setBusy(false); }
  };
  const join = async event => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const response = await axios.post(`${url(code)}/join`, {}, { headers, timeout: 15000 });
      setRoom(response.data.room); setCode(response.data.room.code); setSubmitted(false);
      setMessage(`You joined ${response.data.room.gameName}.`);
    } catch (e) { setError(e.response?.data?.message || 'Could not join the room.'); }
    finally { setBusy(false); }
  };
  const start = async () => {
    setBusy(true); setError('');
    try { const response = await axios.post(`${url(room.code)}/start`, {}, { headers, timeout: 15000 }); setRoom(response.data.room); }
    catch (e) { setError(e.response?.data?.message || 'Could not start the game.'); }
    finally { setBusy(false); }
  };
  const submitScore = async result => {
    setBusy(true); setError('');
    try {
      const response = await axios.post(`${url(room.code)}/score`, { ...result, gameId: room.gameId }, { headers, timeout: 15000 });
      setRoom(response.data.room); setSubmitted(true); setPendingResult(null); setMessage('Score submitted. Standings will appear when everyone has finished.');
    } catch (e) { setPendingResult(result); setError(e.response?.data?.message || 'Your room score could not be saved.'); }
    finally { setBusy(false); }
  };

  const isHost = room?.members?.some(member => member.id === student.id && member.isHost);
  const alreadyJoined = room?.members?.some(member => member.id === student.id);
  return <section className="college-card college-friends" aria-labelledby="college-friends-title">
    <span className="college-eyebrow">PLAYING WITH FRIENDS</span>
    <h2 id="college-friends-title">Challenge your friends in GamePal</h2>
    <p className="college-muted">Choose a game and create a room, or join a classmate’s room with their six-character code. Rooms accept players for five minutes.</p>
    {error && <p className="college-error" role="alert">{error}</p>}
    {message && <p className="college-notice" role="status">{message}</p>}
    {!room ? <div className="college-room-actions">
      <form className="college-room-form" onSubmit={create}>
        <label className="college-field">Choose a game<select value={gameId} onChange={e=>setGameId(e.target.value)}>{GAMEPAL_GAMES.map(game=><option key={game.id} value={game.id}>{game.title}</option>)}</select></label>
        <button className="college-btn" disabled={busy || !gameId}>{busy?'Creating…':'Create a group room'}</button>
      </form>
      <form className="college-room-form" onSubmit={join}>
        <label className="college-field">Six-character room code<input required minLength={6} maxLength={6} autoCapitalize="characters" value={code} onChange={e=>setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''))} placeholder="ABC234" /></label>
        <button className="college-btn college-room-secondary" disabled={busy || code.length !== 6}>{busy?'Joining…':'Join a room'}</button>
      </form>
    </div> : <div className="college-room-panel">
      <div className="college-room-heading"><div><span className="college-eyebrow">ROOM CODE</span><strong>{room.code}</strong></div><div><span className="college-eyebrow">GAME</span><b>{room.gameName}</b></div><button type="button" className="college-room-secondary" onClick={()=>{setRoom(null);setCode('');setSubmitted(false);setError('');setMessage('');}}>Leave room</button></div>
      <p className="college-muted">{room.status==='lobby'?'Waiting for friends to join. Room updates about every six seconds.':room.status==='playing'?'The game is underway. The room is closed to new players.':room.status==='finished'?'Everyone has submitted. Here are the final standings.':'This room has expired.'}</p>
      <div className="college-room-members"><h3>Players <span>{room.members.length}/12</span></h3>{room.members.map((member,index)=><div className="college-room-member" key={member.id}><b>{room.allSubmitted ? `${index+1}. ` : ''}{member.name}{member.isHost?' · Host':''}</b><span>{room.allSubmitted?`${member.score} points`:member.submitted?'Score submitted':room.status==='playing'?'Playing':'Joined'}</span></div>)}</div>
      {room.status==='lobby' && isHost && <button type="button" className="college-btn" disabled={busy || room.members.length<2} onClick={start}>{busy?'Starting…':room.members.length<2?'Waiting for at least two players':'Start game'}</button>}
      {room.status==='playing' && !submitted && alreadyJoined && <div className="college-room-game"><p className="college-muted">Play your own run of {room.gameName}, then submit your score.</p><BrainGym key={`${student.id}:${room.code}`} embedded profileId={`${student.id}:${room.code}`} initialGameId={room.gameId} onGameResult={submitScore}/></div>}
      {room.status==='playing' && pendingResult && <button type="button" className="college-btn" disabled={busy} onClick={()=>submitScore(pendingResult)}>{busy?'Saving…':'Retry score submission'}</button>}
      {room.status==='playing' && submitted && <p className="college-notice">Your result is saved. Waiting for the other players to finish.</p>}
      {room.allSubmitted && <p className="college-notice">Final results are visible to all players in the room.</p>}
    </div>}
    <details className="college-room-instructions"><summary>How group rooms work</summary><ol><li>Choose a game and create a room.</li><li>Share its six-character code. Friends can join for five minutes.</li><li>The host can start after at least two players join; starting closes the room.</li><li>Each player completes their own run and submits a score.</li><li>Standings appear after every participant submits.</li></ol></details>
  </section>;
}
