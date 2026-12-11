import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { renderToStaticMarkup } from 'react-dom/server';
import axios from 'axios';
import { 
  CircleNotch, PencilSimple, PaperPlaneRight, FilePdf, X, FloppyDisk, 
  CheckCircle, WarningCircle, Handshake, Clock, ArrowSquareOut, 
  MapPinLine, UserCircle, EnvelopeSimple, Phone, Buildings, IdentificationCard, Plus,
  DownloadSimple, UploadSimple
} from '@phosphor-icons/react';
import Layout from '../../layouts/Layout';
import { API_BASE } from '../../services/apiConfig';
import { isPlacementOfficerAccount } from '../../utils/roleAccess';
import { formatPortalDate } from '../../utils/dateFormat';
import MouAgreementDocument, { ipcsLogo, ipcsSignature, IPCS_WATERMARK_URL } from '../admin/MouAgreementDocument';

const ClientLogo = ({ client, size = 70, noMargin = false }) => {
  const [imgErr, setImgErr] = useState(false);
  if (!client) return null;

  const getDriveImage = (url) => {
    if (!url) return null;
    const match = url.match(/(?:file\/d\/|id=|\/d\/)([\w-]{25,})/);
    return match ? `https://lh3.googleusercontent.com/d/${match[1]}` : url;
  };

  const logoUrl = getDriveImage(client.logo);
  const initial = String(client.companyName || 'C').charAt(0).toUpperCase();

  return (
    <div className="client-logo-box" style={{ width: `${size}px`, height: `${size}px`, marginBottom: noMargin ? '0' : '15px' }}>
      {(!logoUrl || imgErr) ? (
        <div className="client-fallback">{initial}</div>
      ) : (
        <img src={logoUrl} alt="Logo" onError={() => setImgErr(true)} />
      )}
    </div>
  );
};

const fetchImageDataUrl = async (source, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(source, { mode: 'cors', cache: 'force-cache', signal: controller.signal });
    if (!response.ok) throw new Error(`Could not load an agreement image (${response.status}).`);
    const imageBlob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not prepare an agreement image.'));
      reader.readAsDataURL(imageBlob);
    });
  } finally {
    clearTimeout(timeout);
  }
};

const waitForImage = image => new Promise((resolve, reject) => {
  if (image.complete) {
    if (image.naturalWidth > 0) resolve();
    else reject(new Error('An agreement logo or watermark could not be loaded.'));
    return;
  }
  const timeout = setTimeout(() => reject(new Error('An agreement logo or watermark took too long to load.')), 5000);
  const finish = () => {
    clearTimeout(timeout);
    if (image.naturalWidth > 0) resolve();
    else reject(new Error('An agreement logo or watermark could not be loaded.'));
  };
  image.addEventListener('load', finish, { once: true });
  image.addEventListener('error', finish, { once: true });
});

const downloadUnsignedMou = async (client, printWindow) => {
  const safeCompanyName = String(client.companyName || 'Hiring_Partner')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim();
  const filename = `${safeCompanyName || 'Hiring_Partner'}_Hiring_Partnership_MOU.pdf`;
  const escapedTitle = filename.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
  const [logoData, signatureData, watermarkResult] = await Promise.all([
    fetchImageDataUrl(ipcsLogo),
    fetchImageDataUrl(ipcsSignature),
    fetchImageDataUrl(IPCS_WATERMARK_URL, 2500).then(data => ({ data })).catch(() => ({ data: null }))
  ]);
  const watermarkData = watermarkResult.data || logoData;
  const markup = renderToStaticMarkup(
    <MouAgreementDocument
      client={{ ...client, email: client.email || '' }}
      currentDate={formatPortalDate(new Date())}
      isPreparing
      downloadMode
      ipcsLogoSrc={logoData}
      ipcsSignatureSrc={signatureData}
      watermarkSrc={watermarkData}
    />
  );

  const printDocument = printWindow.document;
  printDocument.open();
  printDocument.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <base href="${window.location.origin}/">
    <title>${escapedTitle}</title>
    <style>
      @page { size: A4 portrait; margin: 0; }
      html, body { margin: 0; padding: 0; background: #fff; color: #000; }
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      #mou-print-root { width: 210mm !important; max-width: none !important; margin: 0 !important; display: block !important; overflow: visible !important; }
      #mou-print-root > div { width: 210mm !important; max-width: none !important; display: block !important; overflow: visible !important; gap: 0 !important; }
      .mou-print-frame { position: relative; width: 210mm; height: 297mm; margin: 0; padding: 0; overflow: hidden; break-after: page; page-break-after: always; }
      .mou-print-frame:last-child { break-after: auto; page-break-after: auto; }
      .mou-print-frame [data-mou-pdf-page] { position: relative !important; top: auto !important; left: auto !important; width: 210mm !important; height: 297mm !important; min-height: 297mm !important; margin: 0 !important; padding: 15mm 16mm 18mm !important; transform: none !important; box-shadow: none !important; }
      .mou-print-frame [data-mou-pdf-page] > div:last-child { left: 16mm !important; right: 16mm !important; bottom: 7mm !important; }
      #mou-print-action { display: none; }
      @media screen { body { background: #e2e8f0; padding: 20px 0; } .mou-print-frame { margin: 0 auto 20px; background: #fff; box-shadow: 0 2px 12px #64748b55; } #mou-print-action { display: block; position: fixed; z-index: 10; top: 12px; right: 12px; padding: 10px 16px; border: 0; border-radius: 6px; background: #6d4aff; color: white; font: 600 14px Arial, sans-serif; cursor: pointer; } }
      @media print { #mou-print-action { display: none !important; } }
    </style>
  </head>
  <body><button id="mou-print-action" type="button">Print / Save as PDF</button><main id="mou-print-root">${markup}</main></body>
</html>`);
  printDocument.close();

  const pages = [...printDocument.querySelectorAll('[data-mou-pdf-page]')];
  if (pages.length !== 3) throw new Error('The original agreement pages could not be prepared. Please try again.');
  for (const page of pages) {
    const frame = printDocument.createElement('div');
    frame.className = 'mou-print-frame';
    page.parentNode.insertBefore(frame, page);
    frame.appendChild(page);
  }
  await Promise.all([...printDocument.querySelectorAll('img')].map(waitForImage));
  await printDocument.fonts?.ready;
  printWindow.document.title = filename;
  printDocument.getElementById('mou-print-action').addEventListener('click', () => printWindow.print());
  printWindow.onafterprint = () => printWindow.close();
  printWindow.focus();
  printWindow.print();
};
export default function Clients() {
  const [tpoData] = useState(() => {
    try {
      const data = localStorage.getItem('tpoData');
      return data ? JSON.parse(data) : {};
    } catch { return {}; }
  });

  const upperRole = String(tpoData?.role || '').toUpperCase().trim();
  const accessType = String(tpoData?.accessType || '').toLowerCase().trim();
  
  // ROLE COMPUTATIONS
  const isSuperAdmin = accessType === 'superadmin' || upperRole.includes('SYSTEM ADMIN') || upperRole.includes('GENERAL MANAGER') || upperRole.includes('ZONAL PLACEMENT HEAD') || upperRole === 'TECHNICAL HEAD';
  const isTpo = isPlacementOfficerAccount(tpoData);
  const canManageClients = isTpo && !isSuperAdmin;
  const isBranchManager = upperRole === 'BM' || upperRole.includes('BRANCH MANAGER');
  const isRestrictedTechnicalRole = /(^|[^A-Z0-9])RTH([^A-Z0-9]|$)/.test(upperRole) || upperRole.includes('REGIONAL TECHNICAL HEAD') || upperRole.includes('TECHNICAL LEAD') || /(^|[^A-Z0-9])TTH([^A-Z0-9]|$)/.test(upperRole) || upperRole.includes('TRAINER');
  const canViewClients = !isRestrictedTechnicalRole;

  const isRestrictedManager = !isSuperAdmin && !isTpo && isBranchManager;
  const clientCacheKey = `dash_clients:${String(tpoData?.email || tpoData?.name || upperRole).toLowerCase()}`;

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('All');
  const [courseFilter, setCourseFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ companyName: '', website: '', location: '', phone: '', email: '', contactPerson: '', logoFile: null });

  const [savingStatus, setSavingStatus] = useState(false);
  const [sendingRequest, setSendingRequest] = useState(null);
  const [downloadingMou, setDownloadingMou] = useState(null);
  const [uploadingMou, setUploadingMou] = useState(null);
  const [notification, setNotification] = useState(null);

  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    if (!isAddModalOpen && !isEditModalOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isAddModalOpen, isEditModalOpen]);

  useEffect(() => { 
    let isMounted = true;
    
    const fetchClientsInitial = async () => {
      setLoading(true);
      
      // Attempt cache
      try {
        const cached = localStorage.getItem(clientCacheKey);
        if (cached && cached !== 'undefined' && cached !== 'null') { 
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length > 0) {
                if (isMounted) { setClients(parsed); setLoading(false); }
            }
        }
      } catch { console.error('Could not read the partner cache.'); }

      // Fetch fresh data
      try {
        const payload = { tpoName: (isSuperAdmin || isRestrictedManager) ? '' : (tpoData?.name || '') };
        const res = await axios.post(`${API_BASE}/api/tpo/clients`, payload, { timeout: 10000 }); // 10s strict timeout
        if (res.data && res.data.success && isMounted) {
          setClients(res.data.clients || []);
          localStorage.setItem(clientCacheKey, JSON.stringify(res.data.clients || []));
        }
      } catch {
        if (isMounted) showToast('Could not refresh partner records.', 'error');
      } finally { 
        if (isMounted) setLoading(false); // 🚨 GUARANTEED ANTI-FREEZE
      }
    };
    
    fetchClientsInitial();
    
    // 🚨 Emergency Failsafe: Force stop spinner after 6 seconds no matter what
    const failsafe = setTimeout(() => { if (isMounted) setLoading(false); }, 6000);
    
    return () => { 
      isMounted = false; 
      clearTimeout(failsafe); 
    };
  }, [clientCacheKey, isRestrictedManager, isSuperAdmin, tpoData?.name]);

  const submitAddClient = async () => {
    if (!addForm.companyName) return showToast("Company Name is required", "error");
    setSavingStatus(true);
    try {
      const formData = new FormData();
      formData.append('tpoName', tpoData.name || 'Unknown');
      formData.append('companyName', addForm.companyName);
      formData.append('website', addForm.website);
      formData.append('location', addForm.location);
      formData.append('phone', addForm.phone);
      formData.append('email', addForm.email);
      formData.append('contactPerson', addForm.contactPerson);
      if (addForm.logoFile) formData.append('logoFile', addForm.logoFile);

      const res = await axios.post(`${API_BASE}/api/tpo/clients/add`, formData);
      if (!res.data?.success) throw new Error(res.data?.message || 'The client could not be added.');
      // This runs after form submission, outside render; Date.now provides a local fallback row key.
      // eslint-disable-next-line react-hooks/purity
      const newClient = res.data.client || { ...addForm, contact: addForm.phone, logo: '', rowNumber: Date.now(), tpoName: tpoData.name };
      setClients(current => [newClient, ...current]);
      localStorage.setItem(clientCacheKey, JSON.stringify([newClient, ...safeClients]));
      setIsAddModalOpen(false);
      setAddForm({ companyName: '', website: '', location: '', phone: '', email: '', contactPerson: '', logoFile: null });
      showToast("New Hiring Partner added successfully!");
    } catch (error) { showToast(`Failed to add: ${error.response?.data?.message || error.message}`, 'error'); } 
    finally { setSavingStatus(false); }
  };

  const openEditModal = (client) => {
    setSelectedClient(client);
    setEditForm({ companyName: client.companyName || '', website: client.website || '', email: client.email || '', phone: client.contact || '', location: client.location || '', contactPerson: client.contactPerson || '', logoFile: null });
    setIsEditModalOpen(true);
  };

  const submitEdit = async () => {
    setSavingStatus(true);
    try {
      const formData = new FormData();
      formData.append('rowNumber', selectedClient.rowNumber);
      formData.append('companyName', editForm.companyName);
      formData.append('website', editForm.website);
      formData.append('email', editForm.email);
      formData.append('phone', editForm.phone);
      formData.append('location', editForm.location);
      formData.append('contactPerson', editForm.contactPerson);
      formData.append('logo', selectedClient.logo);
      if (editForm.logoFile) formData.append('logoFile', editForm.logoFile);

      const res = await axios.post(`${API_BASE}/api/tpo/clients/update`, formData);
      if (!res.data?.success) throw new Error(res.data?.message || 'The client could not be updated.');
      const updatedClient = { ...selectedClient, companyName: editForm.companyName, website: editForm.website, email: editForm.email, contact: editForm.phone, location: editForm.location, contactPerson: editForm.contactPerson, logo: res.data.logoLink || selectedClient.logo };
      setClients(current => current.map(client => String(client.rowNumber) === String(selectedClient.rowNumber) ? updatedClient : client));
      localStorage.setItem(clientCacheKey, JSON.stringify(safeClients.map(client => String(client.rowNumber) === String(selectedClient.rowNumber) ? updatedClient : client)));
      setIsEditModalOpen(false);
      showToast("Company details updated successfully!");
    } catch (error) { showToast(`Failed to update: ${error.response?.data?.message || error.message}`, 'error'); } 
    finally { setSavingStatus(false); }
  };

  const sendRequest = async (client) => {
    if(!client.email) return showToast("Company Mail ID is missing. Please click 'Edit' and add an email first.", 'error');
    if (!Number.isInteger(Number(client.rowNumber))) return showToast('This client record has no valid sheet row. Refresh the page and try again.', 'error');
    setSendingRequest(String(client.rowNumber));
    try {
      const response = await axios.post(`${API_BASE}/api/tpo/clients/request-mou`, {
        rowNumber: client.rowNumber, companyEmail: client.email, companyName: client.companyName, mouApiBase: API_BASE
      });
      const mailQueued = response.data?.mailQueued === true;
      if (response.data?.success !== true || (response.data?.mailSent !== true && !mailQueued)) {
        throw new Error(response.data?.message || 'The MOU email was not sent.');
      }
      const updatedClients = (Array.isArray(clients) ? clients : []).map(item =>
        String(item.rowNumber) === String(client.rowNumber) ? { ...item, mailStatus: mailQueued ? 'Request Queued' : 'Request Sent' } : item
      );
      setClients(updatedClients);
      localStorage.setItem(clientCacheKey, JSON.stringify(updatedClients));
      if (response.data.statusUpdated === false) {
        showToast(response.data.message || 'Email status could not be updated. Check before resending.', 'error');
      } else if (mailQueued) {
        showToast(`MOU email queued for delivery to ${client.companyName}.`);
      } else {
        showToast(`Email sent successfully to ${client.companyName}!`);
      }
    } catch (error) { showToast(`Failed to send request: ${error.response?.data?.message || error.message}`, 'error'); } 
    finally { setSendingRequest(null); }
  };

  const downloadMou = async client => {
    setDownloadingMou(String(client.rowNumber));
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setDownloadingMou(null);
      return showToast('Allow pop-ups for this portal to prepare and save the MOU.', 'error');
    }
    printWindow.document.write('<!doctype html><title>Preparing MOU</title><p style="font:16px Arial;padding:24px">Preparing the agreement for printing…</p>');
    try {
      await downloadUnsignedMou(client, printWindow);
      showToast('In Chrome’s print window, choose “Save as PDF” and click Save. The PDF is A4 size.');
    } catch (error) {
      printWindow.close();
      console.error('Could not prepare the partner MOU:', error);
      showToast(`Could not prepare the MOU: ${error.message || 'Please try again.'}`, 'error');
    } finally {
      setDownloadingMou(null);
    }
  };

  const uploadSignedMou = async (client, event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!Number.isInteger(Number(client.rowNumber))) {
      input.value = '';
      return showToast('This company record has no valid sheet row. Refresh the page and try again.', 'error');
    }
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      input.value = '';
      return showToast('Select the signed MOU as a PDF file.', 'error');
    }

    setUploadingMou(String(client.rowNumber));
    try {
      const formData = new FormData();
      formData.append('rowNumber', String(client.rowNumber));
      formData.append('signedMou', file, file.name);
      const response = await axios.post(`${API_BASE}/api/tpo/clients/upload-signed-mou`, formData);
      if (response.data?.success !== true || !response.data?.mouLink) {
        throw new Error(response.data?.message || 'The signed MOU was not saved.');
      }
      const updatedClients = safeClients.map(item => String(item.rowNumber) === String(client.rowNumber)
        ? { ...item, mouLink: response.data.mouLink, documentStatus: 'Completed' }
        : item);
      setClients(updatedClients);
      localStorage.setItem(clientCacheKey, JSON.stringify(updatedClients));
      showToast(`Signed MOU saved to the company records for ${client.companyName}.`);
    } catch (error) {
      showToast(`Failed to upload signed MOU: ${error.response?.data?.message || error.message}`, 'error');
    } finally {
      setUploadingMou(null);
      input.value = '';
    }
  };

  // Safe Filtering
  const safeClients = Array.isArray(clients) ? clients : [];
  const courseOptions = [...new Set(safeClients.map(client => String(client.course || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const departmentOptions = [...new Set(safeClients.map(client => String(client.department || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const filteredClients = safeClients.filter(c => {
    const matchSearch = String(c.companyName || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                        String(c.location || '').toLowerCase().includes(searchQuery.toLowerCase());
    const isSigned = String(c.documentStatus || '').toLowerCase() === 'completed' || Boolean(c.mouLink);
    const tabMatch = activeTab === 'All' || (activeTab === 'Signed' ? isSigned : !isSigned);
    const courseMatch = !isSuperAdmin || courseFilter === 'All' || String(c.course || '').trim() === courseFilter;
    const departmentMatch = !isSuperAdmin || departmentFilter === 'All' || String(c.department || '').trim() === departmentFilter;
    return matchSearch && tabMatch && courseMatch && departmentMatch;
  });

  const totalPartners = safeClients.length;
  const totalSigned = safeClients.filter(c => String(c.documentStatus || '').toLowerCase() === 'completed' || Boolean(c.mouLink)).length;
  const totalPending = totalPartners - totalSigned;
  const uniqueTPOs = new Set(safeClients.map(c => c.tpoName || 'Unknown').filter(n => n !== 'Unknown')).size;

  if (!canViewClients) {
    return <Layout><div className="empty-state-card" role="status">Clients &amp; Partners is not available for this role.</div></Layout>;
  }

  return (
    <Layout>
      <div className="premium-dashboard-wrapper page-container" style={{ maxWidth: '1600px', margin: '0 auto', paddingBottom: '50px' }}>
        
        {/* HERO SECTION */}
        <div className="top-hero-section">
          <div className="hero-text">
            <h1 style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Handshake color="var(--accent-primary)" weight="fill" /> 
              {isRestrictedManager ? 'Corporate MOUs & Agreements' : 'Hiring Partners & MOUs'}
            </h1>
            <p>
              {isRestrictedManager 
                ? 'Directory of global corporate tie-ups and official institutional agreements.' 
                : 'Directory of corporate partners and countersigned institutional agreements.'}
            </p>
          </div>
          {canManageClients && (
            <button className="premium-btn primary hover-lift" onClick={() => setIsAddModalOpen(true)}>
              <Plus weight="bold" size={20} /> Add Partner
            </button>
          )}
        </div>

        {/* 🚨 Emergency Cache Reset Button (In case of future empty state issues) */}
        {loading && (
          <div style={{ textAlign: 'center', marginTop: '10px', padding: '10px' }}>
             <button onClick={() => { localStorage.clear(); window.location.href='/'; }} style={{ background: 'transparent', border: '1px solid #ef4444', color: '#ef4444', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.8rem' }}>Force App Reset (If stuck)</button>
          </div>
        )}

        {isSuperAdmin && !isRestrictedManager && (
          <div className="mini-dash-grid">
            <div className="kpi-card glass-panel hover-lift">
              <div className="kpi-top"><div><div className="kpi-title">Total Partners</div><div className="kpi-val">{totalPartners}</div></div><div className="kpi-icon blue"><Buildings weight="fill" size={26}/></div></div>
            </div>
            <div className="kpi-card glass-panel hover-lift">
              <div className="kpi-top"><div><div className="kpi-title">Signed MOUs</div><div className="kpi-val">{totalSigned}</div></div><div className="kpi-icon green"><CheckCircle weight="fill" size={26}/></div></div>
            </div>
            <div className="kpi-card glass-panel hover-lift">
              <div className="kpi-top"><div><div className="kpi-title">Pending MOUs</div><div className="kpi-val">{totalPending}</div></div><div className="kpi-icon orange"><Clock weight="fill" size={26}/></div></div>
            </div>
            <div className="kpi-card glass-panel hover-lift">
              <div className="kpi-top"><div><div className="kpi-title">Active TPOs</div><div className="kpi-val">{uniqueTPOs}</div></div><div className="kpi-icon purple"><IdentificationCard weight="fill" size={26}/></div></div>
            </div>
          </div>
        )}

        <div className="glass-panel control-action-bar" style={{ flexDirection: 'row', justifyContent: isRestrictedManager ? 'center' : 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="segmented-tabs">
            <button className={`seg-tab ${activeTab === 'All' ? 'active-blue' : ''}`} onClick={() => setActiveTab('All')}>All MOUs ({totalPartners})</button>
            <button className={`seg-tab ${activeTab === 'Signed' ? 'active-green' : ''}`} onClick={() => setActiveTab('Signed')}>Signed ({totalSigned})</button>
            {(isSuperAdmin || isTpo) && <button className={`seg-tab ${activeTab === 'Pending' ? 'active-orange' : ''}`} onClick={() => setActiveTab('Pending')}>Pending ({totalPending})</button>}
          </div>
          <div className="filter-group" style={{ width: isRestrictedManager ? '100%' : 'auto', maxWidth: isRestrictedManager ? '600px' : 'none' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '300px' }}>
              <input type="text" className="premium-input" placeholder="Search company name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} style={{ width: '100%', paddingLeft: '40px' }} />
              <Buildings size={18} style={{ position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            </div>
            {isSuperAdmin && <>
              <select aria-label="Filter clients by course" className="premium-input" value={courseFilter} onChange={event => setCourseFilter(event.target.value)}>
                <option value="All">All courses</option>{courseOptions.map(course => <option key={course} value={course}>{course}</option>)}
              </select>
              <select aria-label="Filter clients by department" className="premium-input" value={departmentFilter} onChange={event => setDepartmentFilter(event.target.value)}>
                <option value="All">All departments</option>{departmentOptions.map(department => <option key={department} value={department}>{department}</option>)}
              </select>
            </>}
          </div>
        </div>

        {loading ? (
          <div className="empty-state-card"><CircleNotch size={40} className="ph-spin text-blue" /><p>Fetching corporate directory...</p></div>
        ) : filteredClients.length === 0 ? (
          <div className="empty-state-card"><span style={{ fontSize: '2.5rem', margin: '0 auto 10px auto', display: 'block' }}>🏢</span>No companies found.</div>
        ) : (
          <div className="client-grid">
            {filteredClients.map((c, i) => {
              const isSigned = String(c.documentStatus || '').toLowerCase() === 'completed' || Boolean(c.mouLink);
              
              if (isRestrictedManager) {
                return (
                  <div key={i} className="client-card glass-panel hover-lift" style={{ padding: '25px', alignItems: 'center', textAlign: 'center', minHeight: '220px' }}>
                    <ClientLogo client={c} size={70} />
                    <h3 className="client-name" style={{ fontSize: '1.1rem', marginBottom: '15px', wordBreak: 'break-word' }}>{c.companyName || 'Unknown Company'}</h3>
                    <div className="client-footer" style={{ width: '100%', marginTop: 'auto' }}>
                      {isSigned ? (
                        <button className="mou-btn signed-btn" onClick={() => c.mouLink && window.open(c.mouLink, '_blank')}>
                          <FilePdf size={18} weight="fill" /> Open Signed MOU <ArrowSquareOut size={14} />
                        </button>
                      ) : (
                        <div className="mou-btn pending-btn" style={{ opacity: 0.8, cursor: 'default' }}>
                          <Clock size={18} weight="bold"/> MOU Pending
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div key={i} className="client-card glass-panel hover-lift">
                  <div className="client-header">
                    <ClientLogo client={c} size={80} />
                    <h3 className="client-name">{c.companyName || 'Unknown Company'}</h3>
                    <div className="client-loc"><MapPinLine size={14} /> {c.location || 'Location Not Specified'}</div>
                  </div>

                  {(isSuperAdmin || canManageClients) && !isRestrictedManager && (
                    <div className="admin-client-details">
                      <div className="acd-item"><UserCircle size={16} /> <span>{c.contactPerson || 'No Name'}</span></div>
                      <div className="acd-item"><Phone size={16} /> <span>{c.contact || 'No Phone'}</span></div>
                      <div className="acd-item"><EnvelopeSimple size={16} /> <span style={{ wordBreak: 'break-all' }}>{c.email || 'No Email'}</span></div>
                      <div className="acd-tpo">Managed by: <strong>{c.tpoName || 'Unknown'}</strong></div>
                    </div>
                  )}

                  <div className="client-footer">
                    {isSigned ? (
                      <div className="pending-footer">
                        <button className="mou-btn signed-btn" onClick={() => c.mouLink && window.open(c.mouLink, '_blank')}>
                          <FilePdf size={18} weight="fill" /> Open Signed MOU <ArrowSquareOut size={14} />
                        </button>
                        {canManageClients && <div className="mou-extra-actions">
                          <button type="button" className="mou-btn download-mou-btn" onClick={() => downloadMou(c)} disabled={downloadingMou === String(c.rowNumber)}>
                            {downloadingMou === String(c.rowNumber) ? <CircleNotch className="ph-spin" size={17} /> : <DownloadSimple size={17} />} Download MOU
                          </button>
                          <label className={`mou-btn upload-mou-btn ${uploadingMou === String(c.rowNumber) ? 'disabled' : ''}`}>
                            {uploadingMou === String(c.rowNumber) ? <CircleNotch className="ph-spin" size={17} /> : <UploadSimple size={17} />} Upload Signed
                            <input type="file" accept="application/pdf,.pdf" aria-label={`Upload signed MOU for ${c.companyName}`} disabled={Boolean(uploadingMou)} onChange={event => uploadSignedMou(c, event)} />
                          </label>
                        </div>}
                      </div>
                    ) : (
                      <div className="pending-footer">
                        {canManageClients ? (
                          <>
                          <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                            <button className="mou-btn edit-btn" onClick={() => openEditModal(c)}>
                              <PencilSimple size={18} weight="bold" /> Edit
                            </button>
                            <button type="button" className={`mou-btn request-btn ${c.mailStatus === 'Request Sent' ? 'sent' : ''}`} onClick={() => sendRequest(c)} disabled={sendingRequest === String(c.rowNumber) || c.mailStatus === 'Request Queued'}>
                              {sendingRequest === String(c.rowNumber) ? <><CircleNotch className="ph-spin" size={18} /> Sending…</> : c.mailStatus === 'Request Queued' ? <><Clock size={18} /> Queued</> : <><PaperPlaneRight size={18} weight="fill" /> {c.mailStatus === 'Request Sent' ? 'Resend' : 'Send MOU'}</>}
                            </button>
                          </div>
                          <div className="mou-extra-actions">
                            <button type="button" className="mou-btn download-mou-btn" onClick={() => downloadMou(c)} disabled={downloadingMou === String(c.rowNumber)}>
                              {downloadingMou === String(c.rowNumber) ? <CircleNotch className="ph-spin" size={17} /> : <DownloadSimple size={17} />} Download MOU
                            </button>
                            <label className={`mou-btn upload-mou-btn ${uploadingMou === String(c.rowNumber) ? 'disabled' : ''}`}>
                              {uploadingMou === String(c.rowNumber) ? <CircleNotch className="ph-spin" size={17} /> : <UploadSimple size={17} />} Upload Signed
                              <input type="file" accept="application/pdf,.pdf" aria-label={`Upload signed MOU for ${c.companyName}`} disabled={Boolean(uploadingMou)} onChange={event => uploadSignedMou(c, event)} />
                            </label>
                          </div>
                          </>
                        ) : (
                          <div className="mou-btn pending-btn"><Clock size={18} weight="bold"/> Signature Pending</div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isAddModalOpen && (
        createPortal(
        <div className="clients-modal-backdrop" onClick={(e) => { if(e.target === e.currentTarget) setIsAddModalOpen(false); }}>
          <div className="clients-modal-dialog glass-panel" role="dialog" aria-modal="true" aria-labelledby="add-partner-title" style={{ maxWidth: '550px', padding: '30px' }}>
            <div className="modal-header">
              <div>
                <h2 id="add-partner-title" style={{ fontSize: '1.5rem', color: '#fff' }}>Add New Partner</h2>
                <div className="modal-subtitle">Add a new company to the directory</div>
              </div>
              <button className="close-btn" onClick={() => setIsAddModalOpen(false)}><X size={24} /></button>
            </div>
            
            <div style={{ display: 'grid', gap: '15px', marginBottom: '20px' }}>
              <div><label className="data-label">Company Name *</label><input type="text" className="premium-input" style={{width:'100%'}} placeholder="e.g. Google India" value={addForm.companyName} onChange={e=>setAddForm({...addForm, companyName: e.target.value})} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div><label className="data-label">Contact Person</label><input type="text" className="premium-input" style={{width:'100%'}} placeholder="HR Manager Name" value={addForm.contactPerson} onChange={e=>setAddForm({...addForm, contactPerson: e.target.value})} /></div>
                <div><label className="data-label">Contact Number</label><input type="text" className="premium-input" style={{width:'100%'}} placeholder="+91 XXXXX XXXXX" value={addForm.phone} onChange={e=>setAddForm({...addForm, phone: e.target.value})} /></div>
              </div>
              <div><label className="data-label">Company Email</label><input type="email" className="premium-input" style={{width:'100%'}} placeholder="hr@company.com" value={addForm.email} onChange={e=>setAddForm({...addForm, email: e.target.value})} /></div>
              <div><label className="data-label">Location / State</label><input type="text" className="premium-input" style={{width:'100%'}} placeholder="e.g. Bangalore, Karnataka" value={addForm.location} onChange={e=>setAddForm({...addForm, location: e.target.value})} /></div>
              <div><label className="data-label">Company Website</label><input type="url" className="premium-input" style={{width:'100%'}} placeholder="https://..." value={addForm.website} onChange={e=>setAddForm({...addForm, website: e.target.value})} /></div>
              <div>
                <label className="data-label">Upload Company Logo</label>
                <input type="file" accept="image/*" className="premium-input" style={{width:'100%', padding: '8px'}} onChange={e=>setAddForm({...addForm, logoFile: e.target.files[0]})} />
              </div>
            </div>

            <button className="premium-btn primary" style={{ width: '100%', padding: '14px', fontSize: '1rem' }} onClick={submitAddClient} disabled={savingStatus || !addForm.companyName}>
              {savingStatus ? <CircleNotch size={20} className="ph-spin" /> : <><Buildings size={20} weight="bold"/> Register Partner</>}
            </button>
          </div>
        </div>, document.body)
      )}

      {isEditModalOpen && selectedClient && (
        createPortal(
        <div className="clients-modal-backdrop" onClick={(e) => { if(e.target === e.currentTarget) setIsEditModalOpen(false); }}>
          <div className="clients-modal-dialog glass-panel" role="dialog" aria-modal="true" aria-labelledby="edit-partner-title" style={{ maxWidth: '620px', padding: '30px' }}>
            <div className="modal-header">
              <div>
                <h2 id="edit-partner-title" style={{ fontSize: '1.4rem' }}>Edit Details</h2>
                <div className="modal-subtitle">{selectedClient.companyName}</div>
              </div>
              <button className="close-btn" onClick={() => setIsEditModalOpen(false)}><X size={24} /></button>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '15px', marginBottom: '20px' }}>
              <div><label className="data-label">Company Name</label><input type="text" className="premium-input" style={{width:'100%'}} value={editForm.companyName} onChange={e=>setEditForm({...editForm, companyName: e.target.value})} required /></div>
              <div><label className="data-label">Company Website</label><input type="url" className="premium-input" style={{width:'100%'}} placeholder="https://company.com" value={editForm.website} onChange={e=>setEditForm({...editForm, website: e.target.value})} /></div>
              <div><label className="data-label">Company Location / State</label><input type="text" className="premium-input" style={{width:'100%'}} value={editForm.location} onChange={e=>setEditForm({...editForm, location: e.target.value})} /></div>
              <div><label className="data-label">Company Contact</label><input type="text" className="premium-input" style={{width:'100%'}} value={editForm.phone} onChange={e=>setEditForm({...editForm, phone: e.target.value})} /></div>
              <div><label className="data-label">Company Mail ID</label><input type="email" className="premium-input" style={{width:'100%'}} value={editForm.email} onChange={e=>setEditForm({...editForm, email: e.target.value})} /></div>
              <div><label className="data-label">Company Contact Person</label><input type="text" className="premium-input" style={{width:'100%'}} value={editForm.contactPerson} onChange={e=>setEditForm({...editForm, contactPerson: e.target.value})} /></div>
              <div>
                <label className="data-label">Upload Company Logo</label>
                <input type="file" accept="image/*" className="premium-input" style={{width:'100%', padding: '8px'}} onChange={e=>setEditForm({...editForm, logoFile: e.target.files[0]})} />
              </div>
            </div>

            <button className="premium-btn primary" style={{ width: '100%', padding: '12px' }} onClick={submitEdit} disabled={savingStatus}>
              {savingStatus ? <CircleNotch size={20} className="ph-spin" /> : <><FloppyDisk size={20} weight="bold"/> Save Updates</>}
            </button>
          </div>
        </div>, document.body)
      )}

      {notification && (
        <div style={{ position: 'fixed', bottom: '30px', right: '30px', zIndex: 999999, backgroundColor: notification.type === 'success' ? '#10b981' : '#ef4444', color: '#ffffff', padding: '16px 24px', borderRadius: '10px', boxShadow: '0 10px 25px rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '1rem', fontWeight: 'bold' }}>
          {notification.type === 'success' ? <CheckCircle size={24} weight="fill" /> : <WarningCircle size={24} weight="fill" />}
          {notification.message}
        </div>
      )}

      <style>{`
        .premium-dashboard-wrapper { font-family: 'Inter', sans-serif; color: #f8fafc; }
        .glass-panel { background: rgba(15, 23, 42, 0.7); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border: 1px solid rgba(255, 255, 255, 0.05); }
        .hover-lift { transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1); cursor: pointer; }
        .hover-lift:hover { transform: translateY(-4px); box-shadow: 0 20px 40px -10px rgba(0,0,0,0.7); border-color: rgba(255, 255, 255, 0.1); background: rgba(30, 41, 59, 0.8); }

        .top-hero-section { display: flex; justify-content: space-between; align-items: center; margin-bottom: 25px; flex-wrap: wrap; gap: 20px;}
        .hero-text h1 { font-size: 2.2rem; font-weight: 800; margin: 0 0 5px 0; color: #fff; }
        .hero-text p { color: #94a3b8; margin: 0; font-size: 1rem; }
        
        .premium-btn { border: none; padding: 10px 20px; border-radius: 12px; font-weight: bold; font-size: 0.9rem; display: flex; align-items: center; justify-content: center; gap: 8px; transition: 0.2s; cursor: pointer; }
        .premium-btn.primary { background: #3b82f6; color: #fff; }
        .premium-btn:disabled { opacity: 0.5; cursor: not-allowed; }

        .mini-dash-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 15px; margin-bottom: 25px; }
        .kpi-card { border-radius: 16px; padding: 20px; }
        .kpi-top { display: flex; justify-content: space-between; align-items: flex-start; }
        .kpi-title { font-size: 0.75rem; color: #94a3b8; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 5px; }
        .kpi-val { font-size: 2rem; font-weight: 900; color: #fff; line-height: 1; }
        .kpi-icon { width: 45px; height: 45px; border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: inset 0 2px 10px rgba(255,255,255,0.05); }
        .kpi-icon.blue { background: rgba(59, 130, 246, 0.15); color: #3b82f6; border: 1px solid rgba(59, 130, 246, 0.3); }
        .kpi-icon.green { background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3); }
        .kpi-icon.orange { background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3); }
        .kpi-icon.purple { background: rgba(168, 85, 247, 0.15); color: #a855f7; border: 1px solid rgba(168, 85, 247, 0.3); }

        .control-action-bar { border-radius: 16px; padding: 15px; margin-bottom: 30px; display: flex; gap: 15px; }
        .segmented-tabs { display: flex; background: rgba(0,0,0,0.3); padding: 5px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.05); }
        .seg-tab { background: transparent; border: none; padding: 10px 24px; color: #94a3b8; font-weight: bold; font-size: 0.95rem; border-radius: 8px; cursor: pointer; transition: 0.3s; }
        .seg-tab.active-blue { background: #3b82f6; color: #fff; box-shadow: 0 4px 10px rgba(59,130,246,0.3); }
        .seg-tab.active-green { background: #10b981; color: #fff; box-shadow: 0 4px 10px rgba(16,185,129,0.3); }
        .seg-tab.active-orange { background: #f59e0b; color: #fff; box-shadow: 0 4px 10px rgba(245,158,11,0.3); }
        
        .premium-input { background: rgba(0,0,0,0.2); color: #fff; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 12px 15px; font-size: 0.9rem; outline: none; transition: 0.2s; width: 100%; box-sizing: border-box; }
        .premium-input:focus { border-color: #3b82f6; background: rgba(0,0,0,0.4); }

        .client-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 20px; }
        .client-card { border-radius: 20px; padding: 25px; display: flex; flex-direction: column; justify-content: space-between; }
        
        .client-header { display: flex; flex-direction: column; align-items: center; text-align: center; margin-bottom: 20px; }
        .client-logo-box { width: 80px; height: 80px; border-radius: 20px; background: #0f1523; border: 2px solid #1e293b; margin-bottom: 15px; display: flex; align-items: center; justify-content: center; overflow: hidden; box-shadow: 0 4px 10px rgba(0,0,0,0.3); }
        .client-logo-box img { width: 100%; height: 100%; object-fit: contain; }
        .client-fallback { font-size: 2.2rem; font-weight: 900; color: #fff; background: linear-gradient(135deg, #3b82f6, var(--accent-primary)); width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
        .client-name { margin: 0 0 5px 0; font-size: 1.15rem; color: #fff; font-weight: 800; line-height: 1.3; }
        .client-loc { color: #94a3b8; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; gap: 5px; }

        .admin-client-details { background: rgba(0,0,0,0.2); border: 1px solid rgba(255,255,255,0.02); border-radius: 12px; padding: 12px; margin-bottom: 20px; display: flex; flex-direction: column; gap: 8px; }
        .acd-item { display: flex; align-items: center; gap: 8px; color: #cbd5e1; font-size: 0.8rem; }
        .acd-item svg { color: #64748b; flex-shrink: 0; }
        .acd-tpo { margin-top: 5px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.05); font-size: 0.75rem; color: #94a3b8; text-align: center; }
        .acd-tpo strong { color: #a855f7; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }

        .client-footer { margin-top: auto; }
        .mou-btn { width: 100%; padding: 10px; border-radius: 10px; font-weight: bold; font-size: 0.85rem; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; text-decoration: none; transition: 0.2s; border: none; }
        .signed-btn { background: rgba(16, 185, 129, 0.1); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.3); }
        .signed-btn:hover { background: #10b981; color: #fff; }
        
        .pending-footer { display: flex; flex-direction: column; gap: 10px; width: 100%; }
        .mou-extra-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; width: 100%; }
        .download-mou-btn, .upload-mou-btn { min-width: 0; background: rgba(59, 130, 246, 0.1); color: #bfdbfe; border: 1px solid rgba(96, 165, 250, 0.25); font-size: 0.78rem; padding: 9px 6px; }
        .download-mou-btn:hover, .upload-mou-btn:hover { background: rgba(59, 130, 246, 0.22); }
        .download-mou-btn:disabled, .upload-mou-btn.disabled { opacity: 0.55; cursor: wait; }
        .upload-mou-btn { position: relative; overflow: hidden; }
        .upload-mou-btn input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
        .upload-mou-btn.disabled input { cursor: wait; }
        .edit-btn { background: rgba(255,255,255,0.05); color: #fff; border: 1px solid rgba(255,255,255,0.1); flex: 1; }
        .edit-btn:hover { background: rgba(255,255,255,0.1); }
        .request-btn { background: #3b82f6; color: #fff; flex: 2; }
        .request-btn:hover { background: #2563eb; transform: translateY(-2px); }
        .request-btn.sent { background: #f59e0b; color: #000; }
        .pending-btn { background: rgba(245, 158, 11, 0.1); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3); cursor: default; }

        .data-label { color: #94a3b8; font-size: 0.8rem; font-weight: bold; margin-bottom: 5px; display: block; }
        
        .empty-state-card { background: rgba(15, 23, 42, 0.5); border: 1px dashed rgba(255,255,255,0.1); border-radius: 16px; padding: 50px 20px; text-align: center; color: #94a3b8; font-size: 1.1rem; font-weight: bold; }

        .clients-modal-backdrop { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; padding: 20px; background: rgba(2, 6, 23, .76); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); isolation: isolate; }
        .clients-modal-dialog { position: relative; z-index: 1; display: block; flex: 0 0 auto; width: min(100%, 550px); max-height: calc(100dvh - 40px); min-height: 0; overflow-y: auto; overscroll-behavior: contain; box-sizing: border-box; margin: auto; border-radius: 24px; background: linear-gradient(145deg, rgba(26, 39, 63, .98), rgba(13, 21, 38, .99)); border: 1px solid rgba(196, 218, 255, .2); box-shadow: 0 30px 90px rgba(0,0,0,.65); }
        .modal-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid rgba(255,255,255,0.05); padding-bottom: 15px; margin-bottom: 20px; }
        .modal-header h2 { margin: 0 0 5px 0; font-size: 1.6rem; color: #fff; font-weight: 800; }
        .modal-subtitle { color: var(--accent-primary); font-weight: bold; font-size: 1.1rem; }
        .close-btn { background: none; border: none; color: #64748b; cursor: pointer; transition: 0.2s; display: flex; }
        .close-btn:hover { color: #ef4444; transform: scale(1.1); }
        @media (max-width: 560px) {
          .clients-modal-backdrop { padding: 10px; }
          .clients-modal-dialog { max-height: calc(100dvh - 20px); padding: 20px !important; border-radius: 18px; }
          .clients-modal-dialog .modal-header h2 { font-size: 1.25rem !important; }
        }
      `}</style>
    </Layout>
  );
}
