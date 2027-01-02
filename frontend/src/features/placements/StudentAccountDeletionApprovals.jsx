import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { ArrowsClockwise, CheckCircle, CircleNotch, ShieldWarning, UserMinus, XCircle } from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import { formatPortalDateTime } from '../../utils/dateFormat';
import { PortalConfirmDialog, PortalToast } from '../../components/PortalFeedback';

const filters = ['Pending', 'Approved', 'Rejected', 'All'];

export default function StudentAccountDeletionApprovals() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('Pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [workingId, setWorkingId] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notes, setNotes] = useState('');
  const [toast, setToast] = useState(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await axios.get(`${API_BASE}/api/admin/student-account-deletion-requests`, { timeout: 30000 });
      if (!result.data?.success) throw new Error(result.data?.message || 'Could not load deletion requests.');
      setRequests(Array.isArray(result.data.requests) ? result.data.requests : []);
    } catch (reason) {
      setError(reason.response?.data?.message || reason.message || 'Could not load deletion requests.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadRequests(); }, [loadRequests]);
  const pendingCount = useMemo(() => requests.filter(item => String(item.status).toLowerCase() === 'pending').length, [requests]);
  const shown = useMemo(() => filter === 'All' ? requests : requests.filter(item => String(item.status).toLowerCase() === filter.toLowerCase()), [filter, requests]);

  const submitDecision = async () => {
    if (!dialog) return;
    const { request, decision } = dialog;
    setWorkingId(request.requestId);
    try {
      const result = await axios.post(`${API_BASE}/api/admin/student-account-deletion-requests/${encodeURIComponent(request.requestId)}/review`, {
        decision, decisionNotes: notes.trim(),
      }, { timeout: 60000 });
      if (!result.data?.success) throw new Error(result.data?.message || 'Could not complete the review.');
      setDialog(null);
      setNotes('');
      setToast({ type: 'success', title: decision === 'approve' ? 'Student account deleted' : 'Request rejected', message: result.data.message || `${request.studentName}’s request is ${decision === 'approve' ? 'approved' : 'rejected'}.` });
      await loadRequests();
    } catch (reason) {
      setToast({ type: 'error', title: 'Review failed', message: reason.response?.data?.message || reason.message || 'Could not complete the review.' });
      await loadRequests();
    } finally { setWorkingId(''); }
  };

  return <Layout>
    <main style={{ maxWidth: 1240, margin: '0 auto', padding: '24px 22px 48px', color: '#e2e8f0' }}>
      <section style={{ padding: '26px 30px', marginBottom: 18, border: '1px solid rgba(248,113,113,.3)', borderRadius: 20, background: 'linear-gradient(115deg,rgba(69,10,10,.34),rgba(15,23,42,.95) 55%,rgba(49,46,129,.32))' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 18, flexWrap: 'wrap' }}>
          <div><div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fca5a5', fontSize: 11, fontWeight: 800, letterSpacing: 1.4, textTransform: 'uppercase' }}><ShieldWarning size={18} /> Gifty’s review desk</div>
            <h1 style={{ margin: '9px 0 6px', color: '#f8fafc', fontSize: 'clamp(27px,4vw,40px)', letterSpacing: '-1px' }}>Student account deletion</h1>
            <p style={{ maxWidth: 680, margin: 0, color: '#b3c0d1', lineHeight: 1.55 }}>TPO requests stay pending until reviewed here. Approval permanently removes the student’s portal account and linked student records from MySQL.</p></div>
          <div style={{ minWidth: 135, padding: '14px 17px', border: '1px solid rgba(148,163,184,.22)', borderRadius: 15, background: 'rgba(7,13,25,.56)' }}><small style={{ color: '#94a3b8', fontWeight: 800, letterSpacing: 1 }}>AWAITING REVIEW</small><div style={{ color: '#fbbf24', fontSize: 34, fontWeight: 800 }}>{pendingCount}</div></div>
        </div>
      </section>
      <section style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{filters.map(item => <button key={item} onClick={() => setFilter(item)} style={{ padding: '9px 14px', borderRadius: 999, cursor: 'pointer', fontWeight: 700, color: filter === item ? '#fecaca' : '#aab8cc', border: `1px solid ${filter === item ? 'rgba(248,113,113,.48)' : '#263449'}`, background: filter === item ? 'rgba(127,29,29,.2)' : '#101827' }}>{item}{item === 'Pending' ? ` · ${pendingCount}` : ''}</button>)}</div>
        <button type="button" onClick={() => void loadRequests()} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 14px', border: '1px solid #334155', borderRadius: 10, background: '#101827', color: '#dbeafe', cursor: 'pointer' }}><ArrowsClockwise size={17} /> Refresh</button>
      </section>
      {error && <div role="alert" style={{ padding: 14, marginBottom: 14, border: '1px solid rgba(248,113,113,.4)', borderRadius: 12, background: 'rgba(127,29,29,.18)', color: '#fecaca' }}>{error}</div>}
      {loading ? <div style={{ minHeight: 180, display: 'grid', placeItems: 'center', border: '1px solid #263449', borderRadius: 18, background: '#101827', color: '#94a3b8' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}><CircleNotch size={19} className="ph-spin" /> Loading requests…</span></div>
        : shown.length ? <div style={{ display: 'grid', gap: 12 }}>{shown.map(request => {
          const pending = String(request.status).toLowerCase() === 'pending';
          return <article key={request.requestId} style={{ padding: '17px 19px', border: '1px solid rgba(148,163,184,.18)', borderLeft: `4px solid ${pending ? '#fbbf24' : request.status === 'Approved' ? '#34d399' : '#f87171'}`, borderRadius: 15, background: 'linear-gradient(110deg,#131d2e,#0d1422)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}><div style={{ minWidth: 240, flex: 1 }}><div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}><strong style={{ color: '#f8fafc', fontSize: 18 }}>{request.studentName}</strong><span style={{ padding: '4px 9px', borderRadius: 999, color: pending ? '#fbbf24' : request.status === 'Approved' ? '#6ee7b7' : '#fca5a5', background: 'rgba(15,23,42,.8)', fontSize: 11, fontWeight: 800 }}>{request.status}</span></div>
              <div style={{ marginTop: 7, color: '#93c5fd', fontSize: 13, fontWeight: 700 }}>{request.studentRollNumber || 'No roll number'} · {request.studentCourse || 'Course not recorded'} · {request.studentBranch || 'Branch not recorded'}</div>
              <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 10, color: '#94a3b8', fontSize: 12 }}><span>Requested by <b style={{ color: '#dbeafe' }}>{request.requestedByName || request.requestedByEmail}</b></span><span>{formatPortalDateTime(request.requestedAt, 'Time unavailable')}</span><span>{request.requestId}</span></div>
              {request.reason && <p style={{ margin: '10px 0 0', color: '#cbd5e1' }}>Reason: {request.reason}</p>}{request.executionMessage && !pending && <p style={{ margin: '10px 0 0', color: '#9fb0c4', fontSize: 12 }}>{request.executionMessage}</p>}</div>
              {pending && <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><button type="button" disabled={Boolean(workingId)} onClick={() => { setNotes(''); setDialog({ request, decision: 'reject' }); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 13px', borderRadius: 10, border: '1px solid rgba(248,113,113,.4)', color: '#fca5a5', background: 'rgba(127,29,29,.18)', cursor: 'pointer', fontWeight: 800 }}><XCircle size={17} /> Reject</button><button type="button" disabled={Boolean(workingId)} onClick={() => { setNotes(''); setDialog({ request, decision: 'approve' }); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '10px 13px', borderRadius: 10, border: '1px solid rgba(248,113,113,.45)', color: '#fecaca', background: 'rgba(127,29,29,.28)', cursor: 'pointer', fontWeight: 800 }}>{workingId === request.requestId ? <CircleNotch size={17} className="ph-spin" /> : <UserMinus size={17} />} Approve deletion</button></div>}
            </div>
          </article>;
        })}</div> : <div style={{ minHeight: 210, display: 'grid', placeContent: 'center', textAlign: 'center', border: '1px dashed rgba(148,163,184,.28)', borderRadius: 18, background: 'rgba(15,23,42,.55)' }}><CheckCircle size={30} color="#5eead4" style={{ justifySelf: 'center' }} /><h2 style={{ margin: '10px 0 5px', color: '#f1f5f9', fontSize: 19 }}>No {filter.toLowerCase()} requests</h2><p style={{ margin: 0, color: '#94a3b8' }}>Account deletion requests from TPOs will appear here.</p></div>}
    </main>
    <PortalConfirmDialog open={Boolean(dialog)} title={dialog?.decision === 'approve' ? 'Permanently delete this student account?' : 'Reject this deletion request?'} message={dialog?.decision === 'approve' ? `${dialog?.request?.studentName} and linked MySQL student records will be permanently removed. This cannot be undone.` : `${dialog?.request?.studentName}’s account will stay in the portal.`} confirmLabel={dialog?.decision === 'approve' ? 'Approve permanent deletion' : 'Reject request'} tone="danger" busy={Boolean(workingId)} onCancel={() => { setDialog(null); setNotes(''); }} onConfirm={submitDecision}>{dialog?.decision === 'reject' && <label style={{ display: 'grid', gap: 7, color: '#cbd5e1', fontSize: 13 }}>Reason for rejection<textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={1000} rows={3} style={{ padding: 10, borderRadius: 9, border: '1px solid #334155', background: '#0b1320', color: '#f8fafc' }} /></label>}</PortalConfirmDialog>
    <PortalToast toast={toast} onDismiss={() => setToast(null)} />
  </Layout>;
}
