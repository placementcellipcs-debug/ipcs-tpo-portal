# IPCS Portal — Company MoU signer

**Starting point:** Review & Sign link in email.

Public routes refer to the TPO Portal’s 6 November 2026 source snapshot, commit b016421.

## Screens and actions

| Screen | Route | What you do | Backend or staff handoff |
|---|---|---|---|
| Review agreement | /sign-certificate/:id | Open the company-specific link and verify the displayed company details. | GET /api/public/mou/:token validates the signing link and loads the agreement details. The historical signing link was valid for 14 days. |
| Preview and submit | Same signing page | Enter address, signer name, designation, company logo and signature. Generate the three-page PDF preview, review it and submit. | POST /api/tpo/clients/submit-mou validates the link and uploads the PDF to Drive. Clients receives the PDF link and Completed document status. |
| Completion | Confirmation state | Check the submission result and completion email. | Mail delivery is attempted separately. The company, zonal manager and responsible TPO can receive the signed PDF when addresses resolve. |

## Follow-up

- Use the supplied link for the specific company. If it expires or the agreement has already been submitted, contact the TPO rather than creating a new public inquiry.

[All role guides](README.md) · [Portal user and technical reference](../IPCS-Portal-User-and-Function-Guide.md) · [Historical API routes](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/server.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

### admin/CertificateSign.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 304 | button | Try again | onClick () =&gt; { setError(null); setLoading(true); setCanRetry(false); setLoadAttempt(attempt =&gt; attempt + 1); } | canRetry |
| 340 | textarea | [Enter Company Address] | onChange event =&gt; setCompanyAddress(event.target.value) | unless isSubmitting |
| 342 | input | isSubmitting ? '' : '[Enter GSTIN]' | onChange event =&gt; setGstin(event.target.value) | — |
| 343 | input | isSubmitting ? '' : '[Authorized Person]' | onChange event =&gt; setEmployerName(event.target.value) | — |
| 344 | input | isSubmitting ? '' : '[Enter Designation]' | onChange event =&gt; setEmployerDesig(event.target.value) | — |
| 390 | input | — | onChange event =&gt; handleImageUpload(event, setSigPreview, null) | unless sigPreview |
| 399 | img | — | onError event =&gt; { event.target.style.display = 'none'; setLogoPreview(''); } | logoPreview |
| 401 | input | — | onChange event =&gt; handleImageUpload(event, setLogoPreview, setLogoFile) | unless logoPreview |
| 425 | button | Close preview | onClick () =&gt; { setPreviewPdfUrl(''); setPreviewPdfBlob(null); } | previewPdfUrl · Disabled when isSubmitting |
| 429 | button | Back to edit | onClick () =&gt; { setPreviewPdfUrl(''); setPreviewPdfBlob(null); } | previewPdfUrl · Disabled when isSubmitting |
| 430 | button | isSubmitting ? &lt;&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Submitting…&lt;/&gt; : 'Confirm & submit signed agreement' | onClick submitPreviewedPDF | previewPdfUrl · Disabled when isSubmitting |
| 437 | button | isSubmitting ? &lt;&gt;&lt;CircleNotch size={22} className="ph-spin" /&gt; Preparing PDF…&lt;/&gt; : 'Preview signed agreement' | onClick generatePdfPreview | unless previewPdfUrl · Disabled when isSubmitting |
