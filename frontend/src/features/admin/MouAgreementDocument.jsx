import ipcsLogo from '../../assets/brand/ipcs-logo.png';
import ipcsSignature from '../../assets/brand/ipcs-signature.png';

export { ipcsLogo, ipcsSignature };
export const IPCS_WATERMARK_URL = 'https://lh3.googleusercontent.com/d/1dr27VR3Xu8EwDf4dCAO1ucq441VjpfwB';

export function MouPdfPage({ pageNumber, isPreparing, watermarkSrc = IPCS_WATERMARK_URL, children }) {
  return (
    <section
      data-mou-pdf-page
      style={{
        width: isPreparing ? '794px' : 'min(794px, calc(100vw - 40px))',
        minHeight: '1123px',
        boxSizing: 'border-box',
        flex: '0 0 auto',
        padding: '56px 62px 66px',
        background: '#fff',
        color: '#000',
        boxShadow: '0 16px 36px rgba(15, 23, 42, 0.14)',
        position: 'relative',
        fontSize: '15px',
        lineHeight: '1.55',
        fontFamily: 'Georgia, "Times New Roman", serif',
        textAlign: 'left'
      }}
    >
      <img
        src={watermarkSrc}
        crossOrigin={String(watermarkSrc).startsWith('data:') ? undefined : 'anonymous'}
        alt=""
        aria-hidden="true"
        style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '70%', opacity: 0.06, zIndex: 0, pointerEvents: 'none' }}
      />
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
      <div style={{ position: 'absolute', left: 62, right: 62, bottom: 28, borderTop: '1px solid #e2e8f0', paddingTop: 8, color: '#64748b', fontFamily: 'Arial, sans-serif', fontSize: 10, display: 'flex', justifyContent: 'space-between' }}>
        <span>IPCS Global · Hiring Partnership Confirmation</span>
        <span>Page {pageNumber} of 3</span>
      </div>
    </section>
  );
}

export default function MouAgreementDocument({
  client,
  currentDate,
  isPreparing = false,
  downloadMode = false,
  employerName = '',
  setEmployerName,
  employerDesig = '',
  setEmployerDesig,
  companyAddress = '',
  setCompanyAddress,
  gstin = '',
  setGstin,
  logoPreview = '',
  sigPreview = '',
  inputStyle = {},
  handleImageUpload,
  setSigPreview,
  setLogoPreview,
  setLogoFile,
  ipcsLogoSrc = ipcsLogo,
  ipcsSignatureSrc = ipcsSignature,
  watermarkSrc = IPCS_WATERMARK_URL
}) {
  return (
    <div style={{ width: '100%', maxWidth: '794px', overflowX: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
      <MouPdfPage pageNumber={1} isPreparing={isPreparing} watermarkSrc={watermarkSrc}>
        <div style={{ marginBottom: 24 }}>
          <p style={{ margin: '0 0 12px' }}><strong>Date:</strong> {currentDate}</p>
          <p style={{ margin: '0 0 5px' }}><strong>To,</strong></p>
          <p style={{ margin: '0 0 5px', fontWeight: 'bold', fontSize: 18 }}>{client.companyName}</p>
          {downloadMode ? (
            <div style={{ width: 350, marginBottom: 8, whiteSpace: 'pre-wrap', lineHeight: 1.5, padding: '2px 0', minHeight: 62 }} />
          ) : isPreparing ? (
            <div style={{ width: 350, marginBottom: 8, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', lineHeight: 1.5, padding: '2px 0', color: '#000' }}>{companyAddress}</div>
          ) : (
            <textarea placeholder="[Enter Company Address]" value={companyAddress} onChange={event => setCompanyAddress(event.target.value)} style={{ ...inputStyle, width: 350, display: 'block', marginBottom: 8, resize: 'vertical', minHeight: 65 }} />
          )}
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, width: 350 }}><strong>GSTIN:</strong>{downloadMode ? <span style={{ ...inputStyle, marginLeft: 8, borderBottom: '1px solid #64748b' }} /> : <input type="text" placeholder={isPreparing ? '' : '[Enter GSTIN]'} value={gstin} onChange={event => setGstin?.(event.target.value)} style={{ ...inputStyle, marginLeft: 8 }} />}</div>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, width: 350 }}><strong>Kind Attn:</strong>{downloadMode ? <span style={{ ...inputStyle, marginLeft: 8, borderBottom: '1px solid #64748b' }} /> : <input type="text" placeholder={isPreparing ? '' : '[Authorized Person]'} value={employerName} onChange={event => setEmployerName?.(event.target.value)} style={{ ...inputStyle, marginLeft: 8 }} />}</div>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8, width: 350 }}><strong>Designation:</strong>{downloadMode ? <span style={{ ...inputStyle, marginLeft: 8, borderBottom: '1px solid #64748b' }} /> : <input type="text" placeholder={isPreparing ? '' : '[Enter Designation]'} value={employerDesig} onChange={event => setEmployerDesig?.(event.target.value)} style={{ ...inputStyle, marginLeft: 8 }} />}</div>
        </div>

        <h3 style={{ textAlign: 'center', margin: '22px 0', fontSize: 19, fontWeight: 'bold', color: '#000', letterSpacing: '0.5px' }}>Hiring Partnership Confirmation - IPCS Global</h3>
        <p style={{ margin: '0 0 10px' }}>Dear Sir/Madam,</p>
        <p style={{ margin: '0 0 15px' }}>Greetings from IPCS Global.</p>
        <p style={{ margin: '0 0 15px' }}>We are pleased to establish <strong>{client.companyName}</strong> as a Hiring Partner of IPCS Global for sourcing and recruiting skilled and trained candidates from our institution based on your organization's manpower requirements.</p>
        <p style={{ margin: '0 0 22px' }}>As part of this association, IPCS Global will coordinate with your organization and facilitate suitable candidate profiles based on the job roles, eligibility criteria, skills and recruitment requirements communicated by your HR/Recruitment team.</p>
        <h4 style={{ fontSize: 16, margin: '0 0 10px', textDecoration: 'underline', fontWeight: 'bold' }}>Scope of Hiring Partnership</h4>
        <ol style={{ paddingLeft: 25, margin: '0 0 12px' }}>
          <li style={{ marginBottom: 8 }}><strong>Candidate Sourcing:</strong> IPCS Global will share suitable candidate profiles based on the requirements communicated by the employer.</li>
          <li style={{ marginBottom: 8 }}><strong>Recruitment Requirements:</strong> The employer will communicate current and future vacancies, job descriptions, eligibility criteria, salary range and other relevant requirements to IPCS Global.</li>
          <li style={{ marginBottom: 8 }}><strong>Candidate Selection:</strong> Final selection, interview, salary negotiation and appointment of candidates shall remain entirely at the discretion of the employer.</li>
          <li style={{ marginBottom: 8 }}><strong>Placement Assistance:</strong> IPCS Global will provide placement coordination and candidate support; however, placement or employment shall not be considered guaranteed unless specifically confirmed by the employer.</li>
          <li style={{ marginBottom: 8 }}><strong>Candidate Information:</strong> Candidate profiles shared by IPCS Global shall be used solely for recruitment and employment purposes.</li>
        </ol>
      </MouPdfPage>

      <MouPdfPage pageNumber={2} isPreparing={isPreparing} watermarkSrc={watermarkSrc}>
        <h4 style={{ fontSize: 16, margin: '0 0 16px', textDecoration: 'underline', fontWeight: 'bold' }}>Conditions of Hiring Partnership</h4>
        <ol style={{ paddingLeft: 25, margin: 0 }}>
          <li style={{ marginBottom: 10 }}><strong>Direct Communication:</strong> The employer agrees to maintain proper communication with the designated IPCS Global Placement/Corporate Relations representative regarding recruitment requirements and interview schedules.</li>
          <li style={{ marginBottom: 10 }}><strong>Interview &amp; Selection Updates:</strong> The employer is requested to provide timely updates regarding interview results, candidate selection and joining status to enable IPCS Global to maintain accurate placement records.</li>
          <li style={{ marginBottom: 10 }}><strong>Recruitment Information:</strong> The employer shall provide accurate information regarding job role, location, working hours, salary/CTC, eligibility criteria and other relevant employment conditions before commencing recruitment.</li>
          <li style={{ marginBottom: 10 }}><strong>No Candidate Guarantee:</strong> IPCS Global does not guarantee that every recruitment requirement will result in a successful placement. Candidate selection shall be based on the employer's recruitment process and requirements.</li>
          <li style={{ marginBottom: 10 }}><strong>Confidentiality:</strong> Both parties shall maintain confidentiality regarding candidate information, company information and other sensitive recruitment-related information shared during the association.</li>
          <li style={{ marginBottom: 10 }}><strong>Non-Exclusivity:</strong> This hiring partnership is non-exclusive unless otherwise agreed upon in writing by both parties.</li>
          <li style={{ marginBottom: 10 }}><strong>No Charges to Students Without Prior Knowledge of IPCS:</strong> The employer shall not collect any recruitment, hiring, training, or related charges from candidates referred through IPCS Global without the prior knowledge and approval of IPCS Global. Any proposed fee or charge to a student must be communicated to and mutually acknowledged by IPCS Global in advance.</li>
          <li style={{ marginBottom: 10 }}><strong>Offer Acceptance:</strong> After receiving an offer letter, the candidate has the complete freedom to accept or reject the offer. IPCS Global will not be responsible for the candidate's decision.</li>
          <li style={{ marginBottom: 10 }}><strong>Non-Joining:</strong> If a selected candidate does not join the organization after accepting the offer letter, IPCS Global will not be responsible for the same.</li>
          <li style={{ marginBottom: 10 }}><strong>Replacement:</strong> If a candidate joins and leaves the organization after days or months, IPCS Global will not be responsible for providing a replacement. Suitable candidates will be shared if available and interested.</li>
          <li style={{ marginBottom: 10 }}><strong>Mutual Understanding:</strong> This document represents a mutual understanding between IPCS Global and the employer and is not a legal or commercial agreement.</li>
          <li style={{ marginBottom: 10 }}><strong>Future Requirements:</strong> IPCS Global will continue to support the employer's future hiring requirements by sharing suitable candidates whenever available.</li>
        </ol>
      </MouPdfPage>

      <MouPdfPage pageNumber={3} isPreparing={isPreparing} watermarkSrc={watermarkSrc}>
        <h4 style={{ fontSize: 16, margin: '0 0 10px', textDecoration: 'underline', fontWeight: 'bold' }}>Acknowledgement</h4>
        <p style={{ margin: '0 0 36px' }}>We, <strong>{client.companyName}</strong>, hereby acknowledge the above Hiring Partnership terms and express our willingness to collaborate with IPCS Global for our current and future recruitment requirements.</p>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 28, marginTop: 42 }}>
          <div style={{ width: '48%' }}>
            <p style={{ fontWeight: 'bold', margin: '0 0 12px', fontSize: 16 }}>{client.companyName}</p>
            <div style={{ height: 84, marginBottom: 8, display: 'flex', alignItems: 'flex-start' }}>
              {sigPreview ? <img src={sigPreview} style={{ maxHeight: 80, maxWidth: 240, objectFit: 'contain' }} crossOrigin="anonymous" alt="Company signature" /> : downloadMode ? <div style={{ width: 240, height: 70, borderBottom: '1px dashed #94a3b8' }} /> : (
                <label style={{ background: '#f8fafc', color: '#334155', padding: '6px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 12, border: '1px dashed #cbd5e1', display: isPreparing ? 'none' : 'inline-block' }}>
                  Upload Signature<input type="file" accept="image/*" onChange={event => handleImageUpload(event, setSigPreview, null)} style={{ display: 'none' }} />
                </label>
              )}
            </div>
            <p style={{ margin: '0 0 5px' }}><strong>Authorized Signatory:</strong></p>
            <p style={{ margin: '0 0 5px' }}>Name: {employerName || '__________________'}</p>
            <p style={{ margin: '0 0 12px' }}>Designation: {employerDesig || '__________________'}</p>
            <p style={{ margin: '0 0 12px' }}>Email: {client.email}</p>
            <div style={{ height: 78, display: 'flex', alignItems: 'flex-start' }}>
              {logoPreview ? <img src={logoPreview} style={{ maxHeight: 78, maxWidth: 240, objectFit: 'contain' }} crossOrigin="anonymous" alt="Company logo" /> : downloadMode ? <div style={{ width: 180, height: 65, border: '1px dashed #cbd5e1' }} /> : (
                <label style={{ background: '#f8fafc', color: '#334155', padding: '6px 12px', borderRadius: 4, cursor: 'pointer', fontSize: 12, border: '1px dashed #cbd5e1', display: isPreparing ? 'none' : 'inline-block' }}>
                  Upload Company Logo<input type="file" accept="image/*" onChange={event => handleImageUpload(event, setLogoPreview, setLogoFile)} style={{ display: 'none' }} />
                </label>
              )}
            </div>
          </div>

          <div style={{ width: '48%' }}>
            <p style={{ fontWeight: 'bold', margin: '0 0 12px', fontSize: 16 }}>IPCS Global</p>
            <div style={{ height: 84, marginBottom: 8, display: 'flex', alignItems: 'flex-start' }}><img src={ipcsSignatureSrc} alt="IPCS Signature" style={{ maxHeight: 80, maxWidth: 240, objectFit: 'contain' }} /></div>
            <p style={{ margin: '0 0 5px' }}><strong>Authorized Signatory:</strong></p>
            <p style={{ margin: '0 0 5px' }}>Name: Gifty KP</p>
            <p style={{ margin: '0 0 12px' }}>Designation: Zonal Manager - Placements</p>
            <p style={{ margin: '0 0 12px' }}>Email: gifty@ipcsglobal.com</p>
            <div style={{ height: 78, display: 'flex', alignItems: 'flex-start' }}><img src={ipcsLogoSrc} alt="IPCS Logo" style={{ maxHeight: 78, maxWidth: 240, objectFit: 'contain' }} /></div>
          </div>
        </div>
      </MouPdfPage>
    </div>
  );
}
