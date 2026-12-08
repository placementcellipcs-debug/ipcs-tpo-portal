import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { ArrowClockwise, ArrowLeft, EnvelopeOpen, EnvelopeSimple, MagnifyingGlass, PaperPlaneTilt, WarningCircle } from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import './CorporateMailbox.css';

const readUser = () => {
  try { return JSON.parse(localStorage.getItem('tpoData') || '{}'); }
  catch { return {}; }
};
const isGifty = user => String(user?.email || '').trim().toLowerCase() === 'gifty@ipcsglobal.com';
const dateLabel = value => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
    : 'Date unavailable';
};

export default function CorporateMailbox() {
  const user = useMemo(readUser, []);
  const [folder, setFolder] = useState('inbox');
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [nextPageToken, setNextPageToken] = useState('');
  const [pageTokens, setPageTokens] = useState(['']);
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [mailboxAddress, setMailboxAddress] = useState('corporate.ipcs@gmail.com');

  const loadMessages = useCallback(async ({ reset = false, pageToken = '' } = {}) => {
    setLoading(true);
    setError('');
    if (reset) {
      setPageIndex(0);
      setPageTokens(['']);
      setSelectedId('');
      setSelectedMessage(null);
    }
    const token = reset ? '' : pageToken;
    try {
      const response = await axios.get(`${API_BASE}/api/tpo/corporate-mailbox`, {
        params: { folder, q: appliedQuery, pageToken: token },
        timeout: 30000,
      });
      if (response.data?.success === false) throw new Error(response.data.message || 'Mailbox could not be loaded.');
      setMailboxAddress(response.data.mailbox || 'corporate.ipcs@gmail.com');
      setMessages(Array.isArray(response.data.messages) ? response.data.messages : []);
      setNextPageToken(response.data.nextPageToken || '');
    } catch (requestError) {
      setMessages([]);
      setNextPageToken('');
      setError(requestError.response?.data?.message || requestError.message || 'Corporate mailbox could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, folder]);

  useEffect(() => {
    if (isGifty(user)) loadMessages({ reset: true });
  }, [folder, appliedQuery, user, loadMessages]);

  const openMessage = async messageId => {
    setSelectedId(messageId);
    setSelectedMessage(null);
    setOpening(true);
    setError('');
    try {
      const response = await axios.get(`${API_BASE}/api/tpo/corporate-mailbox/${encodeURIComponent(messageId)}`, { timeout: 30000 });
      if (response.data?.success === false) throw new Error(response.data.message || 'Message could not be opened.');
      setSelectedMessage(response.data.message || null);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Message could not be opened.');
    } finally {
      setOpening(false);
    }
  };

  const search = event => {
    event.preventDefault();
    setAppliedQuery(query.trim());
    setPageIndex(0);
    setPageTokens(['']);
    setSelectedId('');
    setSelectedMessage(null);
  };

  const changePage = direction => {
    if (direction < 0 && pageIndex > 0) {
      const nextPage = pageIndex - 1;
      setPageIndex(nextPage);
      loadMessages({ pageToken: pageTokens[nextPage] || '' });
    }
    if (direction > 0 && nextPageToken) {
      setPageTokens(current => current[pageIndex + 1] ? current : [...current, nextPageToken]);
      setPageIndex(current => current + 1);
      setSelectedId('');
      setSelectedMessage(null);
      loadMessages({ pageToken: nextPageToken });
    }
  };

  if (!isGifty(user)) return <Layout><section className="cm-denied"><WarningCircle size={34} /><h1>Corporate Mail is restricted</h1><p>This mailbox monitor is available only to Gifty.</p></section></Layout>;

  return <Layout>
    <main className="cm-page">
      <header className="cm-hero">
        <div className="cm-icon"><EnvelopeSimple size={26} weight="duotone" /></div>
        <div className="cm-title"><span className="cm-eyebrow">GIFTY ONLY · READ-ONLY MAILBOX</span><h1>Corporate Mail</h1><p>Monitor messages sent and received by <strong>{mailboxAddress}</strong>.</p></div>
        <button type="button" className="cm-refresh" onClick={() => loadMessages({ pageToken: pageTokens[pageIndex] || '' })} disabled={loading} aria-label="Refresh mailbox"><ArrowClockwise size={18} />Refresh</button>
      </header>

      <div className="cm-privacy"><EnvelopeOpen size={18} /><span>This page is restricted to Gifty’s portal account. It can read messages but cannot send, delete, or change mailbox settings.</span></div>

      <section className={`cm-workspace ${selectedId ? 'has-selection' : ''}`}>
        <div className="cm-list-panel">
          <div className="cm-toolbar">
            <div className="cm-tabs" role="tablist" aria-label="Mailbox folder">
              <button type="button" role="tab" aria-selected={folder !== 'sent'} className={folder !== 'sent' ? 'active' : ''} onClick={() => { setFolder('received'); setPageIndex(0); setPageTokens(['']); }}>Received</button>
              <button type="button" role="tab" aria-selected={folder === 'sent'} className={folder === 'sent' ? 'active' : ''} onClick={() => { setFolder('sent'); setPageIndex(0); setPageTokens(['']); }}>Sent</button>
            </div>
            <form className="cm-search" onSubmit={search}><MagnifyingGlass size={17} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search this folder" aria-label="Search this folder" /><button type="submit">Search</button></form>
          </div>

          {error && <div className="cm-error" role="alert"><WarningCircle size={18} />{error}</div>}
          {loading ? <div className="cm-empty">Loading {folder === 'sent' ? 'sent' : 'received'} messages…</div> : messages.length === 0 ? <div className="cm-empty">{error ? 'Mailbox messages are unavailable.' : `No ${folder === 'sent' ? 'sent messages' : 'received messages'} found.`}</div> : (
            <div className="cm-message-list" aria-label={`${folder} messages`}>
              {messages.map(message => <button type="button" key={message.id} className={`cm-message-row ${selectedId === message.id ? 'selected' : ''} ${message.unread ? 'unread' : ''}`} onClick={() => openMessage(message.id)}>
                <span className="cm-row-top"><strong>{folder === 'sent' ? message.to : message.from}</strong><time>{dateLabel(message.internalDate || message.date)}</time></span>
                <span className="cm-subject">{message.subject}</span>
                <span className="cm-snippet">{message.snippet || 'Open to view message details.'}</span>
                {message.hasAttachments && <span className="cm-attachment-tag">Attachment</span>}
              </button>)}
            </div>
          )}
          <footer className="cm-pagination"><span>Page {pageIndex + 1} · {messages.length} messages shown</span><div><button type="button" onClick={() => changePage(-1)} disabled={pageIndex === 0 || loading}>Previous</button><button type="button" onClick={() => changePage(1)} disabled={!nextPageToken || loading}>Next</button></div></footer>
        </div>

        <section className="cm-detail-panel" aria-label="Selected message">
          {selectedId ? <>
            <button type="button" className="cm-back" onClick={() => { setSelectedId(''); setSelectedMessage(null); }}><ArrowLeft size={17} />Back to messages</button>
            {opening ? <div className="cm-empty">Opening message…</div> : selectedMessage ? <article className="cm-detail">
              <span className="cm-detail-folder">{folder === 'sent' ? <><PaperPlaneTilt size={14} /> Sent</> : <><EnvelopeSimple size={14} /> Received</>}</span>
              <h2>{selectedMessage.subject}</h2>
              <div className="cm-addresses"><div><small>From</small><span>{selectedMessage.from || '—'}</span></div><div><small>To</small><span>{selectedMessage.to || '—'}</span></div>{selectedMessage.cc && <div><small>CC</small><span>{selectedMessage.cc}</span></div>}<div><small>Date</small><span>{dateLabel(selectedMessage.internalDate || selectedMessage.date)}</span></div></div>
              <pre className="cm-body">{selectedMessage.body || 'This message has no readable text body.'}</pre>
              {selectedMessage.attachments?.length > 0 && <div className="cm-attachments"><strong>Attachments</strong>{selectedMessage.attachments.map((attachment, index) => <a key={`${attachment.filename}-${index}`} href={`${API_BASE}/api/tpo/corporate-mailbox/${encodeURIComponent(selectedMessage.id)}/attachments/${encodeURIComponent(attachment.attachmentId)}`} onClick={event => { event.preventDefault(); axios.get(event.currentTarget.href, { responseType: 'blob' }).then(response => { const url = URL.createObjectURL(response.data); const link = document.createElement('a'); link.href = url; link.download = attachment.filename || 'mail-attachment'; link.click(); URL.revokeObjectURL(url); }).catch(requestError => setError(requestError.response?.data?.message || 'Attachment could not be downloaded.')); }}>{attachment.filename} · Download</a>)}</div>}
            </article> : <div className="cm-empty">This message could not be opened.</div>}
          </> : <div className="cm-detail-placeholder"><EnvelopeOpen size={36} /><strong>Select a message</strong><span>Open a row to review its sender, recipients, contents, and attachment names.</span></div>}
        </section>
      </section>
    </main>
  </Layout>;
}
