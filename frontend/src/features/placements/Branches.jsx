import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { 
  CircleNotch, MapPin, Plus, Trash, PencilSimple, X, WarningCircle, FloppyDisk
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';

import { API_BASE } from '../../services/apiConfig';
import { isPortalAdminAccount } from '../../utils/roleAccess';
import { inAppConfirm } from '../../components/InAppDialogs';

const branchArtwork = (branch, region, index) => {
  const seed = Array.from(String(branch || index)).reduce((value, character) => (value * 31 + character.charCodeAt(0)) % 360, 0);
  const sky = `hsl(${seed} 58% 30%)`;
  const ground = `hsl(${(seed + 34) % 360} 64% 18%)`;
  const glow = `hsl(${(seed + 12) % 360} 90% 72%)`;
  const regionKey = String(region || '').toLowerCase();
  const skyline = regionKey.includes('kerala')
    ? '<path d="M0 132 Q45 112 88 130 T176 124 T264 130 T360 118 V190 H0Z" fill="#0f766e" opacity=".72"/><path d="M0 151 Q52 139 104 150 T208 146 T360 145 V190 H0Z" fill="#0e7490" opacity=".7"/>'
    : regionKey.includes('gcc')
      ? '<path d="M34 154V90h38v64m17 0V61h50v93m17 0V82h32v72m24 0V46h48v108m17 0V96h38v58" fill="#0f172a" opacity=".82"/><path d="M0 155h360v35H0z" fill="#334155" opacity=".7"/>'
      : `<path d="M${18 + (index % 5) * 3} 155V${96 + (index % 4) * 7}h38v59m17 0V${70 + (index % 6) * 4}h49v79m15 0V${91 + (index % 3) * 5}h31v60m19 0V${54 + (index % 7) * 3}h48v97m15 0V${84 + (index % 4) * 6}h45v67" fill="#0f172a" opacity=".82"/><path d="M0 155h360v35H0z" fill="#334155" opacity=".72"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 190"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${ground}"/></linearGradient><radialGradient id="r"><stop stop-color="${glow}" stop-opacity=".82"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs><rect width="360" height="190" fill="url(#g)"/><circle cx="278" cy="38" r="100" fill="url(#r)"/>${skyline}<path d="M0 168Q76 145 145 169T290 160T360 166V190H0Z" fill="#020617" opacity=".36"/><circle cx="48" cy="38" r="2" fill="white" opacity=".8"/><circle cx="105" cy="28" r="1.5" fill="white" opacity=".6"/><circle cx="211" cy="50" r="1.4" fill="white" opacity=".7"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
};

export default function Branches() {
  const tpoDataStr = localStorage.getItem('tpoData');
  const tpoData = tpoDataStr ? JSON.parse(tpoDataStr) : null;
  const isSuperAdmin = isPortalAdminAccount(tpoData);

  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [formData, setFormData] = useState({ oldBranch: '', no: '', region: '', branch: '', email: '', latitude: '', longitude: '' });

  const fetchBranches = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_BASE}/api/admin/branches`);
      if (response.data.success) {
        setBranches(response.data.branches || []);
      }
    } catch (error) {
      console.error("Failed to fetch branches", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isSuperAdmin) {
      window.location.href = '/dashboard';
    } else {
      fetchBranches();
    }
  }, [isSuperAdmin]);

  const openAddModal = () => {
    setIsEditMode(false);
    // 🚨 Auto-generates the next index number based on the list length
    setFormData({ oldBranch: '', no: (branches.length + 1).toString(), region: '', branch: '', email: '', latitude: '', longitude: '' });
    setIsModalOpen(true);
  };

  const openEditModal = (b) => {
    setIsEditMode(true);
    setFormData({ oldBranch: b.branch, no: b.no, region: b.region, branch: b.branch, email: b.email || '', latitude: b.latitude || '', longitude: b.longitude || '' });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.branch || !formData.region) return alert("Region and Branch are required");
    if (formData.latitude !== '' && (Number(formData.latitude) < -90 || Number(formData.latitude) > 90)) return alert('Latitude must be between -90 and 90.');
    if (formData.longitude !== '' && (Number(formData.longitude) < -180 || Number(formData.longitude) > 180)) return alert('Longitude must be between -180 and 180.');
    setIsSubmitting(true);

    const endpoint = isEditMode ? `${API_BASE}/api/admin/branches/update` : `${API_BASE}/api/admin/branches/add`;

    try {
      const res = await axios.post(endpoint, formData);
      if (res.data.success) {
        setIsModalOpen(false);
        fetchBranches();
      }
    } catch {
      alert(`Failed to ${isEditMode ? 'update' : 'add'} branch`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (branchName) => {
    if (!(await inAppConfirm(`Are you sure you want to delete ${branchName}? This may affect students assigned to it.`))) return;
    try {
      const res = await axios.post(`${API_BASE}/api/admin/branches/delete`, { branch: branchName });
      if (res.data.success) {
        setBranches(branches.filter(b => b.branch !== branchName));
      }
    } catch {
      alert("Failed to delete branch");
    }
  };

  if (!isSuperAdmin) return null;

  return (
    <Layout>
      <div className="page-container" style={{ padding: 0 }}>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '15px' }}>
          <div>
            <h1 style={{ fontSize: '2rem', margin: '0 0 5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <MapPin color="var(--accent-primary)" weight="fill" /> Branch Management
            </h1>
            <p style={{ color: 'var(--text-muted)', margin: 0 }}>Control the official master list of active branch locations.</p>
          </div>
          <button className="btn-action" style={{ width: 'auto', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px' }} onClick={openAddModal}>
            <Plus weight="bold" /> Add New Branch
          </button>
        </div>

        {loading ? <div className="table-container" style={{ display: 'grid', placeItems: 'center', minHeight: 220 }}><CircleNotch size={32} className="ph-spin" color="var(--accent-primary)" /></div> : branches.length === 0 ? <div className="table-container" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>No branches found. Add a branch to get started.</div> :
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: 16 }}>
            {branches.map((b, i) => <article key={`${b.no || i}-${b.branch}`} style={{ minHeight: 230, position: 'relative', overflow: 'hidden', border: '1px solid #334155', borderRadius: 18, background: '#0d1522', boxShadow: '0 14px 35px rgba(0,0,0,.2)' }}>
              <div aria-hidden="true" style={{ position: 'absolute', inset: 0, backgroundImage: branchArtwork(b.branch, b.region, i), backgroundSize: 'cover', backgroundPosition: 'center', opacity: .9 }} />
              <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,10,20,.08), rgba(5,10,20,.35) 36%, rgba(5,10,20,.96) 100%)' }} />
              <div style={{ position: 'relative', zIndex: 1, minHeight: 230, padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}><span style={{ background: 'rgba(2,6,23,.55)', border: '1px solid rgba(255,255,255,.18)', borderRadius: 999, padding: '5px 10px', color: '#cbd5e1', fontSize: '.75rem' }}>{b.region}</span><span style={{ color: '#cbd5e1', fontSize: '.74rem' }}>#{b.no || i + 1}</span></div>
                <div><h2 style={{ margin: '0 0 5px', fontSize: '1.45rem', color: '#fff', textShadow: '0 2px 16px #020617' }}>{b.branch}</h2><div style={{ color: '#cbd5e1', fontSize: '.78rem', overflowWrap: 'anywhere' }}>{b.email || 'Branch email not set'}</div><div style={{ color: '#94a3b8', fontSize: '.72rem', marginTop: 5 }}>{b.latitude || b.longitude ? `${b.latitude || '—'}, ${b.longitude || '—'}` : 'Coordinates not set'}</div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}><button onClick={() => openEditModal(b)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(14,165,233,.16)', color: '#bae6fd', border: '1px solid rgba(56,189,248,.55)', padding: '8px 11px', borderRadius: 9, cursor: 'pointer' }} title="Edit branch"><PencilSimple size={16} weight="bold" /> Edit</button><button onClick={() => handleDelete(b.branch)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(239,68,68,.14)', color: '#fecaca', border: '1px solid rgba(248,113,113,.55)', padding: '8px 11px', borderRadius: 9, cursor: 'pointer' }} title="Delete branch"><Trash size={16} weight="bold" /> Delete</button></div>
                </div>
              </div>
            </article>)}
          </div>}
      </div>

      {isModalOpen && createPortal((
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(5px)', zIndex: 99999, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px' }} onClick={event => { if (event.target === event.currentTarget) setIsModalOpen(false); }}>
          <div className="modal-card" style={{ maxWidth: '500px', width: '100%', background: '#0f1523', border: '1px solid var(--card-border)', borderRadius: '16px', padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e293b', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}><MapPin color="var(--accent-primary)" /> {isEditMode ? 'Edit Branch' : 'Add Official Branch'}</h2>
              <X size={24} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} onClick={() => setIsModalOpen(false)} />
            </div>

            <div style={{ background: 'rgba(245, 158, 11, 0.1)', color: '#f59e0b', padding: '15px', borderRadius: '8px', border: '1px solid rgba(245, 158, 11, 0.3)', marginBottom: '20px', fontSize: '0.8rem', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <WarningCircle size={20} weight="fill" style={{ flexShrink: 0 }} />
              <div>Changes here update the branch master record and portal dropdowns.</div>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '5px' }}>Index Number (Auto-Generated)</label>
                <input type="text" className="sleek-input" style={{ width: '100%' }} value={formData.no} onChange={e => setFormData({...formData, no: e.target.value})} />
              </div>

              <div className="form-group" style={{ marginBottom: '15px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '5px' }}>Region / State *</label>
                <input type="text" className="sleek-input" style={{ width: '100%' }} value={formData.region} onChange={e => setFormData({...formData, region: e.target.value})} placeholder="e.g. Kerala, Tamil Nadu" required />
              </div>

              <div className="form-group" style={{ marginBottom: '25px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '5px' }}>Branch Name *</label>
                <input type="text" className="sleek-input" style={{ width: '100%' }} value={formData.branch} onChange={e => setFormData({...formData, branch: e.target.value})} placeholder="e.g. Calicut" required />
              </div>

              <div className="form-group" style={{ marginBottom: '25px' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '5px' }}>Branch email (used for Corporate Training assignments)</label>
                <input type="email" className="sleek-input" style={{ width: '100%' }} value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="e.g. calicut@ipcsglobal.com" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '22px' }}>
                <div className="form-group"><label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '5px' }}>Latitude</label><input type="number" step="any" min="-90" max="90" className="sleek-input" style={{ width: '100%' }} value={formData.latitude} onChange={e => setFormData({ ...formData, latitude: e.target.value })} placeholder="e.g. 8.5241" /></div>
                <div className="form-group"><label style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '5px' }}>Longitude</label><input type="number" step="any" min="-180" max="180" className="sleek-input" style={{ width: '100%' }} value={formData.longitude} onChange={e => setFormData({ ...formData, longitude: e.target.value })} placeholder="e.g. 76.9366" /></div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #1e293b', paddingTop: '1.5rem' }}>
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn-action" style={{ width: 'auto' }} disabled={isSubmitting}>
                  {isSubmitting ? <CircleNotch size={20} className="ph-spin" /> : (isEditMode ? <><FloppyDisk size={18} weight="bold"/> Save Updates</> : 'Register Branch')}
                </button>
              </div>
            </form>
          </div>
        </div>
      ), document.body)}
    </Layout>
  );
}
