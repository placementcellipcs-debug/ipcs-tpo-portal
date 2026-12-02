# IPCS TPO Portal — Administrator Guide for the Google Sheets Era

**Baseline:** 6 November 2026, commit b016421. This guide follows the historical code, including the public and student interactions behind the admin screens. Deployment-specific settings, actual account assignments, and delivery of individual emails require live evidence.

## 1. From login to dashboard

1. Enter your official login ID or email and password. The React form sends POST /api/auth/login to the Node/Express backend.
2. The backend resolves the staff account from Sheets-backed sources including Contact and User, verifies the credential and account status, and issues the session and staff profile. The profile carries role and assignment details. Security activity is recorded where applicable. The shell can revalidate through POST /api/auth/verify-session.
3. An administrator lands on Dashboard. See the greeting, profile shortcut, placement metrics, recent placements, calendar, upcoming events and quick actions. Explore Events opens the calendar, View Profile opens Settings, and View All in recent activity opens Placed Students. The international card opens the filtered placement list. Calendar arrows change the month and Retry reloads the dashboard data.
4. Dashboard calls POST /api/tpo/dashboard-stats and POST /api/tpo/reports. The server builds the scoped response from its shared cache. The Admin Command URL redirects to Dashboard in this revision.

| Account | What it sees |
|---|---|
| Super Admin access type, System Admin, General Manager, Zonal Placement Head, Technical Head | Standard administrator navigation. Endpoint and record permissions also apply. |
| Gifty, designated placement owner | Additional links for Hire from us requests, Delete record approvals and Placement reconciliation. These check the designated account. |
| Rakesh, designated asset approver | The Asset Approvals route checks the designated account. Asset workspace permissions govern the other screens. |
| Regular TPO | Job & Drive Tracker and Student Apps appear for the non-admin TPO workflow. Administrator oversight uses Placement Drives, Reports and Placed Students. |
| Academic Trainer | Training & Academics requires a qualifying trainer account. The trainer landing path and workspace have their own guard. |

React decides which menu and controls appear. Express verifies the active session and API policy, and controllers can enforce ownership or branch/course scope. A user who can browse a screen may have fewer available write actions.

## 2. Main administrator navigation

| Tab | Frontend actions | Backend and Sheets-era effect |
|---|---|---|
| **Dashboard** | Review the metrics and upcoming schedule, move through calendar months, open profile, follow recent outcomes and quick actions. | Combines scoped cached placement, student, vacancy, event and report data. |
| **Students Directory** | Select a branch, search/filter and open student details. Review contact, profile, course and placement information and available documents; use the permitted update controls. | Reads Data and related placement information. Writes check the target student and authorization. The separate Student Detail Approvals sidebar route appears in later source, outside this snapshot. |
| **Issue Resolution** | Filter issues, open a student's report and update status or remarks. | Reads and updates Issues. The issue row keeps the student details, report, applicable GPS location, status and remarks. |
| **Reports** | Choose a month. Review TPO Target Reports, Branch Matrices, Placement Tracker and TPO Activities. Report sending checks the TPO role. | Reads Data, Opening_Applied, TPO_Log, TPO_Stats and supporting scope and event data. Counts qualifying Placed rows for target progress. Pending eligibility uses a qualifying pending status and at least 90% course completion. Activity saves to TPO_Stats. |
| **Placed Students** | Filter by month/date range, branch, course, joining status and international classification. Open offer letters. Edit permitted fields, add a manual placement or use the authorized deletion workflow. | Listing reads TPO_Log rows with Status = Placed and excludes action-history rows. Editing can synchronize the derived Placed_Students sheet, Opening_Applied and Data. The audit and file upload have separate outcomes. |
| **Vacancies** | Browse open and expired/closed cards, search by company/position/Job ID, inspect details and available applicant lists. | NewsLetter holds openings; Opening_Applied connects applicants by Job ID. The historical write policy reserves vacancy creation to eligible placement officers. A staff-visible opening is still checked against student eligibility and deadline. |
| **Placement Drives** | Open drives and view registrants, then use the permitted candidate status controls. | Event supplies the schedule and Drive_Registration supplies student responses. Staff Student Status stays separate from the RSVP. Updates can trigger interview mail, audit/history and outcome synchronization. |
| **Clients & Partners** | Search by company or location; switch All MOUs, Signed or Pending; open completed PDFs; edit where enabled. | Clients holds ownership, company details, mail state and document state. Company uploads and signed PDFs are stored in Drive. The standard Send MOU button follows the TPO flow. |
| **Events / All Branch Events** | Browse months and days, open details, add, reschedule or cancel using the displayed controls. The historical UI checks access type or TPO role for these controls. | Reads Event. Writes preserve event identifiers, update status and attempt notifications. Talentino synchronizes with Talentino_Schedule. A saved event and notification delivery have separate outcomes. |
| **Talentino** | Choose month/branch/date, find student feedback, and inspect scheduled sessions, check-ins and ratings. | Combines Talentino_Schedule, Talentino_Attendance and student data. The next-day branch report runs at 08:30 IST and uses a delivery ledger. Online attendance review arrived later. |
| **Study Materials** | Select courses, open material links and use authorized management actions. | LMS routes read and update Study_Materials, with title, topic, course, type, status and file link. |
| **Exams Hub** | Open Technical, Aptitude and Talentino screens. Inspect available results and manage questions according to role. | Each exam uses its own questions and results tabs. Adding or changing a question affects that exam bank. |
| **News & Blog, GamePal, Settings** | Browse Career Hub content, open games, or view profile, crop/upload a photo, adjust appearance and sign out through the shell. | Career Hub fetches its feed over an API. Games follow their own logic. Settings uses the staff profile photo endpoint; appearance is a UI preference. |

## 3. Manage Admin and designated-owner tools

| Screen | What the user does | Where it goes |
|---|---|---|
| **Manage Branches** | Browse, add, edit or delete branches. Review location data exposed by the form. | Admin branch endpoints write Branches. Branch names and coordinates feed downstream scope and location checks. |
| **Manage Courses** | Browse the course catalog, add a course name or remove one. | Admin course routes read/write Courses. |
| **User Management** | Enter a role directory, find staff, add/edit/delete accounts, set roles, placement or course scope, branch assignments, month-specific target and profile photo. | The historical backend creates exact TPO roles in Contact and other roles in User. New or changed passwords are hashed. Targets for the selected month go to TPO_Stats. Staff edits and photo changes can use separate requests. |
| **Security Logs** | Review account/security activity using the available filters. | The admin security API reads Security_Logs. Placement edits and portal audit events have their own logs. |
| **Corporate Training** | Review a public inquiry and assign it to the responsible branch. Check notification outcome. | Corporate Training Inquiries holds the submitted details, branch assignment and mail status. |
| **Hire from us requests** | The designated placement owner reviews company hiring requests, selects a TPO, assigns the request and checks delivery. | Hiring Inquiries records the company details, assigned officer and notification state. |
| **Delete record approvals** | Inspect request, target and reason, then approve or reject. | TPO_Delete_Requests holds requests and decisions. Approval invokes the relevant deletion handler. A placement removal can affect TPO_Log, a matching application and the derived placement projection. An approved vacancy removal preserves linked application history. |
| **Placement Reconciliation** | Refresh counts and inspect missing, stale and duplicate records or recent audit changes. Retry incomplete manual saves, rebuild the placed sheet or send the guarded company-opening report using the displayed confirmations. | Compares TPO_Log and Placed_Students. Repair can complete missing source writes. Rebuild backs up the derived list and recreates it from a healthy log. Placement_Audit_Log holds changes. |
| **Trainer log operations** | Admin list/add/update endpoints exist. The main administrator sidebar in this snapshot has no separate Trainer Log entry. | The API uses the trainer log workflow and its associated sheet. |

## 4. Asset Management

Asset Management has its own sidebar, role/branch checks and /api/v1/assets endpoints. It uses the asset workbook.

| Screen | Controls and effects |
|---|---|
| **Dashboard, Branches, Register** | Review totals, pick the branch, filter the asset list, open an item and inspect its record. |
| **Assignments, Retired, Asset detail** | Browse these register views; inspect ownership or assignment, location, condition, status, history and documents; use authorized item operations. |
| **Add, Categories** | Enter asset identity, tracking and taxonomy. Category, subcategory and asset-type masters supply the selections. |
| **Inventory** | Inspect quantity stock and record permitted adjustments. Inventory transactions track quantity changes. |
| **Transfers, Maintenance** | Create or inspect transfers and maintenance requests. Use available approval, receipt or status operations. The related transfer, transfer item, and maintenance records store progress. |
| **Approvals** | The designated reviewer can open the approval route and decide requests under backend checks. |
| **QR, Mail, Activity** | Generate, print or scan asset labels as provided, review mail state and inspect operational history. |
| **Settings, Setup** | Settings holds workspace preferences. Setup exposes administrative asset configuration under a separate route guard. |

## 5. Media & Design Studio

The studio has its own sidebar, /api/design endpoints and design workbook.

| Screen | Controls and effects |
|---|---|
| **Dashboard / Tasks** | Review design tasks, select a task, update eligible assignments/status/session progress or link output. Qualifying placement workflows can feed this queue. |
| **Preview / Files** | Open a design preview or linked file/version. Binary files are handled through file storage; worksheet rows carry references. |
| **Categories / Social** | Maintain design categories and record social platform, status, link, and scheduled or published date. |
| **Logs / Settings** | Review design activity; authorized settings control folders, uploads and applicable automation. |

## 6. What happens after a control is used

1. React sends an API request with the session. Express verifies the account and route policy, then a controller checks record access.
2. Reads generally use a shared cache. Student, placement, learning and operations data use grouped workbooks. Assets and design have separate configurations. Sources can refresh at different times.
3. Writes apply to the source worksheet. Photos, offer letters, logos and signed PDFs are uploaded to Drive where the workflow requires it. The saved row references the uploaded file.
4. A write can trigger audit, another worksheet update, or email. Check those results individually. For example, a placement can be saved while its derived list needs a rebuild, or an inquiry assigned while its notification is still queued.
5. When investigating an unexpected result, verify the selected filters and scope, then the source row, sync status and any audit or mail record.

### Cross-workspace handoffs

- **Job application** — NewsLetter vacancy and Job ID → Student Portal application → Opening_Applied → TPO follows up → TPO_Log → reports and qualifying placement views.
- **Drive** — Event → student RSVP → Drive_Registration → separate staff interview and outcome updates.
- **MoU** — Clients record → company link → public signing page → Drive PDF and Completed document status → completion email attempt.
- **Company inquiry** — Public form → Corporate Training Inquiries or Hiring Inquiries → branch or officer assignment → delivery result.
- **Wrong placement** — Review the source and audit → authorized edit or deletion review → verify TPO_Log, related application data and Placed_Students.

## Source references

- [Historical routing](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/app/App.jsx)
- [Historical sidebar and access controls](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx)
- [Historical API and middleware](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/server.js)
- [Historical controllers](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/controllers.js)
- [Historical workbook and cache setup](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/config.js)
- [Google Sheets integration guide](IPCS-TPO-Google-Sheets-Integration.md)



## Appendix A. Historical frontend control index

Scope includes the TPO frontend and shared components at the historical commit. Some declarations belong to other roles or public screens. Use the administrator menu and role guide above to identify the controls in an admin session. Inline conditions and handlers are shown as source expressions. One declaration can render several controls.

### app/App.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/app/App.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 101 | Navigate | — | /tracker | isTpo && !isAdmin |
| 107 | Navigate | — | /login | — |
| 110 | Navigate | — | /dashboard | unless isTpo && !isPortalAdminAccount(account) |
| 116 | Navigate | — | /login | — |
| 122 | Navigate | — | /dashboard | — |
| 129 | Navigate | — | /login | — |
| 133 | Navigate | — | /dashboard | unless isPortalAdminAccount(account) \|\| isMediaTeam |
| 139 | Navigate | — | /login | — |
| 142 | Navigate | — | /dashboard | unless String(account.email \|\| '').trim().toLowerCase() === 'gifty@ipcsglobal.com' |
| 148 | Navigate | — | /login | — |
| 151 | Navigate | — | /dashboard | unless String(account.email \|\| '').trim().toLowerCase() === 'gifty@ipcsglobal.com' |
| 157 | Navigate | — | account ? '/dashboard' : '/login' | unless account && isAcademicTrainerAccount(account) |
| 163 | Navigate | — | /academic | account && isAcademicTrainerAccount(account) |
| 163 | Navigate | — | account ? '/dashboard' : '/login' | unless account && isAcademicTrainerAccount(account) |
| 169 | Navigate | — | /academic | account && isAcademicTrainerAccount(account) |
| 178 | Navigate | — | /assets/branches | unless canManage |
| 184 | Navigate | — | /assets/dashboard | unless isPortalAdminAccount(account) |
| 190 | Navigate | — | /login | — |
| 193 | Navigate | — | /assets/dashboard | unless String(account.email \|\| '').trim().toLowerCase() === 'rakesh@ipcsglobal.com' |
| 199 | Navigate | — | account ? '/dashboard' : '/login' | — |
| 225 | button | Reload portal | onClick () =&gt; window.location.reload() | — |
| 244 | Navigate | — | /placements#vacancies | — |
| 250 | Navigate | — | /placements#recruiter-partnerships | — |
| 253 | Navigate | — | /dashboard | — |
| 283 | Navigate | — | /assets/dashboard | — |
| 301 | Navigate | — | /assets/dashboard | — |
| 306 | Navigate | — | /media/dashboard | — |
| 314 | Navigate | — | /media/dashboard | — |
| 329 | Navigate | — | /academic | — |

### components/DataSourceStatus.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/components/DataSourceStatus.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 36 | button | Reload the latest data currently available in the portal cache | onClick onRefresh | onRefresh · Disabled when refreshing |

### components/DateInput.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/components/DateInput.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 62 | input | props['aria-label'] \|\| 'Date (DD/MM/YYYY)' | onChange updateText | Disabled when disabled |
| 79 | input | Choose date | onChange updateFromPicker | Disabled when disabled |

### components/InternationalPlacementPrompt.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/components/InternationalPlacementPrompt.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 7 | div | Your selection is saved with the placement record and synchronized to the placement sheets. | onMouseDown event =&gt; { if (event.target === event.currentTarget && !busy) onCancel?.(); } | — |
| 16 | button | Cancel | onClick onCancel | Disabled when busy |
| 19 | button | Within India Domestic placement | onClick () =&gt; onChoose?.(false) | Disabled when busy |
| 22 | button | Outside India Count as an international placement | onClick () =&gt; onChoose?.(true) | Disabled when busy |

### components/Pagination.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/components/Pagination.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 41 | select | pageSizeOptions.map((opt) =&gt; ( &lt;option key={opt} value={opt}&gt;{opt}&lt;/option&gt; )) | onChange (e) =&gt; onPageSizeChange(Number(e.target.value)) | onPageSizeChange |
| 54 | button | — | onClick () =&gt; onPageChange(currentPage - 1) | Disabled when currentPage === 1 |
| 66 | button | p | onClick () =&gt; onPageChange(p) | unless p === '...' |
| 76 | button | — | onClick () =&gt; onPageChange(currentPage + 1) | Disabled when currentPage === totalPages |

### components/PortalFeedback.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/components/PortalFeedback.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 25 | button | Dismiss notification | onClick onDismiss | — |
| 43 | div | title message children cancelLabel busy ? 'Working…' : confirmLabel | onMouseDown event =&gt; { if (event.target === event.currentTarget && !busy) onCancel?.(); } | — |
| 49 | button | cancelLabel | onClick onCancel | Disabled when busy |
| 50 | button | busy ? 'Working…' : confirmLabel | onClick onConfirm | Disabled when busy |

### components/SafeAvatar.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/components/SafeAvatar.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 10 | img | — | onError () =&gt; setFailed(true) | — |

### features/admin/AdminCommandCenter.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/AdminCommandCenter.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 105 | button | title description | onClick () =&gt; navigate(path) | — |
| 110 | button | label | onClick () =&gt; navigate(route) | — |

### features/admin/CertificateSign.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/CertificateSign.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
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

### features/admin/CorporateTrainingInquiries.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/CorporateTrainingInquiries.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 94 | button | loading ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : 'Refresh' | onClick fetchData | Disabled when loading |
| 104 | input | Search company, contact, location, or training area | onChange event =&gt; setSearch(event.target.value) | — |
| 125 | a | inquiry.email | `mailto:${inquiry.email}` | unless loading · unless filtered.length === 0 |
| 132 | select | `Assign ${inquiry.company} to branch` | onChange event =&gt; setBranchSelections(current =&gt; ({ ...current, [inquiry.inquiryId]: event.target.value })) | unless loading · unless filtered.length === 0 |
| 135 | button | isSending ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={16} /&gt; Sending…&lt;/&gt; : &lt;&gt;&lt;PaperPlaneTilt size={16} /&gt;{emailFailed ? 'Retry / assign' : inquiry.assignedBranch ? 'Update assignmen | onClick () =&gt; assignToBranch(inquiry) | unless loading · unless filtered.length === 0 · Disabled when isSending \|\| !selectedBranch |

### features/admin/HiringInquiries.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/HiringInquiries.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 84 | button | loading ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : 'Refresh' | onClick fetchData | Disabled when loading |
| 86 | input | Search company, contact, role, or TPO | onChange event =&gt; setSearch(event.target.value) | — |
| 98 | a | inquiry.email | `mailto:${inquiry.email}` | unless loading · unless filtered.length === 0 |
| 99 | a | inquiry.phone \|\| 'Not provided' | `tel:${inquiry.phone}` | unless loading · unless filtered.length === 0 |
| 106 | a | inquiry.website | inquiry.website | unless loading · unless filtered.length === 0 · /^https?:\/\//i.test(String(inquiry.website \|\| '')) |
| 109 | select | `Assign ${inquiry.company} to a placement officer` | onChange event =&gt; setSelections(current =&gt; ({ ...current, [inquiry.inquiryId]: event.target.value })) | unless loading · unless filtered.length === 0 |
| 109 | button | sending ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={16} /&gt; Sending…&lt;/&gt; : &lt;&gt;&lt;PaperPlaneTilt size={16} /&gt;{failed ? 'Retry / assign' : inquiry.assignedTpo ? 'Update assignment' : 'Assi | onClick () =&gt; assign(inquiry) | unless loading · unless filtered.length === 0 · Disabled when sending \|\| !selectedTpo |

### features/admin/PlacementReconciliation.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/PlacementReconciliation.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 113 | button | loading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ArrowClockwise /&gt; Refresh source data | onClick () =&gt; void load(true) | Disabled when loading \|\| actionLoading |
| 114 | button | actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;Wrench /&gt; Retry manual saves reconciliation.missingManualLogCount | onClick () =&gt; void runAdminAction('/api/admin/placement-reconciliation/repair-manual-saves', `Retry ${reconciliation.missingManualLogCount} incomplete manual placement save(s)? This will fill missing TPO_Log entries and refresh the derived sheet.`) | reconciliation?.missingManualLogCount &gt; 0 · Disabled when loading \|\| actionLoading |
| 115 | button | actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ArrowCounterClockwise /&gt; Rebuild placed sheet | onClick () =&gt; void runAdminAction('/api/admin/placement-reconciliation/rebuild', 'Rebuild the entire Placed_Students projection from TPO_Log? The current sheet will be backed up before it is cleared and rebuilt.') | Disabled when loading \|\| actionLoading \|\| !meta?.sourceHealthy |
| 116 | button | actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ClipboardText /&gt; Send company report | onClick () =&gt; void runAdminAction('/api/admin/company-opening-report', 'Send yesterday’s company resume delivery report to the configured recipients? The daily guard prevents a second report for the same date.') | Disabled when loading \|\| actionLoading \|\| !meta?.sourceHealthy |

### features/admin/SecurityActivity.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/SecurityActivity.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 132 | input | Search staff, email, branch, or IP... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 133 | select | uniqueRoles.map(r =&gt; &lt;option key={r} value={r}&gt;{r === 'All' ? 'All Roles' : r}&lt;/option&gt;) | onChange (e) =&gt; setRoleFilter(e.target.value) | — |
| 136 | select | All Devices Desktop Only Mobile Only Tablet Only | onChange (e) =&gt; setDeviceFilter(e.target.value) | — |
| 183 | button | Audit User | onClick () =&gt; setSelectedUser(user) | unless loading · unless filteredUsers.length === 0 |
| 199 | div | Close (Array.isArray(selectedUser.history) ? selectedUser.history : []).length ? selectedUser.history.map((item, idx) =&gt; ( &lt;div key={`${item.timestamp \|\| 'login'}-${idx}`} style={{ background: '#111b2b' | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelectedUser(null); } | selectedUser && typeof document !== 'undefined' |
| 206 | button | Close | onClick () =&gt; setSelectedUser(null) | selectedUser && typeof document !== 'undefined' |

### features/admin/Settings.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/Settings.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 113 | div | imageInfo ? &lt;img src={imageInfo.src} alt="Photo crop preview" draggable="false" style={{ position: 'absolute', left: `calc(50% + ${offset.x}px)`, top: `calc(50% + ${offset.y}px)`, width: `${scaledWidth}px`,  | onClick event =&gt; { if (event.target === event.currentTarget && !busy) onCancel(); } | — |
| 118 | button | Close crop tool | onClick onCancel | Disabled when busy |
| 122 | div | Drag image to adjust crop | onPointerDown handlePointerDown · onPointerMove handlePointerMove · onPointerUp handlePointerUp · onPointerCancel handlePointerUp | — |
| 128 | input | Zoom photo | onChange handleZoom | Disabled when !imageInfo \|\| busy |
| 136 | button | Cancel | onClick onCancel | Disabled when busy |
| 137 | button | busy ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={18} /&gt; Uploading…&lt;/&gt; : &lt;&gt;&lt;Crop size={18} weight="bold" /&gt; Crop &amp; upload&lt;/&gt; | onClick applyCrop | Disabled when !imageInfo \|\| busy |
| 245 | button | Account Profile | onClick () =&gt; { setActiveTab('profile'); setMessage({text:'', type:''}); } | — |
| 252 | button | Appearance | onClick () =&gt; { setActiveTab('appearance'); setMessage({ text: '', type: '' }); setAppearanceNotice(''); } | — |
| 284 | input | — | onChange handlePhotoSelection | activeTab === 'profile' |
| 286 | button | isUploading ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;Camera size={18} weight="fill" /&gt; | onClick () =&gt; fileInputRef.current?.click() | activeTab === 'profile' · Disabled when isUploading |
| 303 | input | — | — | activeTab === 'profile' |
| 308 | input | — | — | activeTab === 'profile' |
| 314 | input | — | — | activeTab === 'profile' |
| 318 | input | — | — | activeTab === 'profile' |
| 324 | input | — | — | activeTab === 'profile' |
| 345 | button | option.label appearance.theme === option.id && &lt;CheckCircle size={18} weight="fill" /&gt; | onClick () =&gt; updateAppearance({ theme: option.id }) | activeTab === 'appearance' |
| 356 | button | `${option.label} accent` | onClick () =&gt; updateAppearance({ accent: option.id }) | activeTab === 'appearance' |
| 367 | ProfilePhotoCropModal | — | onCancel () =&gt; !isUploading && setPhotoToCrop(null) · onConfirm handlePhotoUpload | photoToCrop |

### features/admin/UserManagement.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/UserManagement.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 296 | button | Add New User | onClick openAddModal | !selectedRole |
| 310 | div | role roleData[role] Users | onClick () =&gt; setSelectedRole(role) · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.box | !selectedRole · unless loading · unless roleList.length === 0 |
| 332 | button | Back to Roles | onClick () =&gt; setSelectedRole(null) | unless !selectedRole |
| 340 | button | Add New User | onClick openAddModal | unless !selectedRole |
| 347 | input | `Search ${selectedRole}s by name or email...` | onChange (e) =&gt; setSearchQuery(e.target.value) | unless !selectedRole |
| 357 | button | — | onClick () =&gt; setViewType('grid') | unless !selectedRole |
| 358 | button | — | onClick () =&gt; setViewType('list') | unless !selectedRole |
| 396 | button | Edit | onClick () =&gt; openEditModal(user) | unless !selectedRole · unless filteredUsers.length === 0 · viewType === 'grid' |
| 399 | button | Remove | onClick () =&gt; handleDeleteUser(user.sheet, user.rowNumber, user.userName) | unless !selectedRole · unless filteredUsers.length === 0 · viewType === 'grid' |
| 460 | button | Edit User | onClick () =&gt; openEditModal(user) | unless !selectedRole · unless filteredUsers.length === 0 · unless viewType === 'grid' |
| 467 | button | Delete User | onClick () =&gt; handleDeleteUser(user.sheet, user.rowNumber, user.userName) | unless !selectedRole · unless filteredUsers.length === 0 · unless viewType === 'grid' |
| 488 | div | isEditMode ? &lt;PencilSimple color="var(--accent-primary)" /&gt; : &lt;UserPlus color="var(--accent-primary)" /&gt; isEditMode ? 'Edit System User' : 'Add New System User' error && ( &lt;div className="alert a | onMouseDown event =&gt; { if (event.target === event.currentTarget && !isSubmitting) setIsModalOpen(false); } | isModalOpen && typeof document !== 'undefined' |
| 496 | button | Close user editor | onClick () =&gt; setIsModalOpen(false) | isModalOpen && typeof document !== 'undefined' |
| 505 | form | isGifty && ( &lt;div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px', padding: '15px', background: 'rgba(168, 85, 247, 0.05)', border: '1px solid rgba(168, 85, 247, 0 | onSubmit handleSubmit | isModalOpen && typeof document !== 'undefined' |
| 512 | input | e.g. IPCS-EMP-1024 | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' · isGifty |
| 517 | input | Month for this TPO placement target | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' · isGifty · String(formData.role \|\| '').toLowerCase().includes('tpo') \|\| String(formData.role \|\| '').toLowerCase().includes('placement officer') |
| 518 | input | Target for selected month | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' · isGifty · String(formData.role \|\| '').toLowerCase().includes('tpo') \|\| String(formData.role \|\| '').toLowerCase().includes('placement officer') |
| 537 | input | — | onChange event =&gt; setPhotoFile(event.target.files?.[0] \|\| null) | isModalOpen && typeof document !== 'undefined' |
| 539 | button | photoSaving ? 'Saving…' : 'Save photo' | onClick () =&gt; saveProfilePhoto(false) | isModalOpen && typeof document !== 'undefined' · isEditMode && photoFile · Disabled when photoSaving |
| 540 | button | photoSaving ? 'Working…' : 'Remove photo' | onClick () =&gt; saveProfilePhoto(true) | isModalOpen && typeof document !== 'undefined' · formData.profilePhoto · Disabled when photoSaving |
| 548 | input | userName | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' |
| 552 | input | email | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' |
| 559 | input | contact | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' |
| 563 | input | newPassword | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' |
| 571 | select | role | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' · Disabled when formData.sheet === 'Contact' |
| 589 | select | access | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' · Disabled when formData.sheet === 'Contact' |
| 600 | select | course | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' · Disabled when formData.sheet === 'Contact' |
| 611 | select | sittingBranch | onChange handleInputChange | isModalOpen && typeof document !== 'undefined' |
| 620 | div | formData.assignedBranches.length === 0 ? &lt;span style={{ color: 'var(--text-muted)' }}&gt;Select branches...&lt;/span&gt; : formData.assignedBranches.map(b =&gt; ( &lt;span key={b} style={{ background: 'rgba( | onClick () =&gt; setIsBranchDropdownOpen(!isBranchDropdownOpen) | isModalOpen && typeof document !== 'undefined' |
| 634 | input | — | onChange () =&gt; toggleBranchSelection(branch) | isModalOpen && typeof document !== 'undefined' · isBranchDropdownOpen |
| 643 | button | Done | onClick () =&gt; setIsBranchDropdownOpen(false) | isModalOpen && typeof document !== 'undefined' · isBranchDropdownOpen |
| 650 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | isModalOpen && typeof document !== 'undefined' |
| 651 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Create User') | Submit enclosing form | isModalOpen && typeof document !== 'undefined' · Disabled when isSubmitting |
| 660 | PortalConfirmDialog | Remove system user? | onCancel () =&gt; setDeleteTarget(null) · onConfirm confirmDeleteUser | — |
| 661 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/assets/AddAsset.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AddAsset.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 161 | button | Dismiss notification | onClick () =&gt; setNotification(null) | notification |
| 166 | Link | Open asset register ↗ | /assets/register | — |
| 170 | button | Retry | onClick () =&gt; void loadFormData() | unless loading · formLoadError |
| 171 | form | recordType === 'CONSUMABLE' ? &lt;&gt; &lt;section className="asset-register-card"&gt; &lt;div className="asset-card-heading"&gt;&lt;div&gt;&lt;span&gt;01 · STOCK DETAILS&lt;/span&gt;&lt;h2&gt;Describe the stoc | onSubmit handleSubmit | unless loading · unless formLoadError |
| 175 | button | Equipment / asset Furniture, devices, and reusable equipment. recordType === 'ASSET' ? 'Selected' : 'Tracked items' | onClick () =&gt; { setRecordType('ASSET'); setSearchParams({}); } | unless loading · unless formLoadError |
| 176 | button | Consumable stock Paper, stationery, cables, and other counted stock. recordType === 'CONSUMABLE' ? 'Selected' : 'Quantity only' | onClick () =&gt; { setRecordType('CONSUMABLE'); setSearchParams({ type: 'consumable' }); } | unless loading · unless formLoadError |
| 181 | Link | Manage categories ↗ | /assets/categories | unless loading · unless formLoadError · recordType === 'CONSUMABLE' |
| 182 | AssetCategoryFields | — | onCategoryChange (value, record) =&gt; setStock(current =&gt; ({ ...current, category: value, categoryId: record?.categoryid \|\| record?.category_id \|\| '', subcategory: '', subcategoryId: '', assetType: '', assetTypeId: '' })) · onSubcategoryChange (value, record) =&gt; setStock(current | unless loading · unless formLoadError · recordType === 'CONSUMABLE' |
| 187 | input | e.g. A4 paper ream | onChange event =&gt; setStock(current =&gt; ({ ...current, name: event.target.value })) | unless loading · unless formLoadError · recordType === 'CONSUMABLE' |
| 188 | select | Select branch dbData.branches.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;) | onChange event =&gt; setStock(current =&gt; ({ ...current, branch: event.target.value })) | unless loading · unless formLoadError · recordType === 'CONSUMABLE' |
| 189 | input | — | onChange event =&gt; setStock(current =&gt; ({ ...current, quantity: event.target.value })) | unless loading · unless formLoadError · recordType === 'CONSUMABLE' |
| 190 | input | — | onChange event =&gt; setStock(current =&gt; ({ ...current, minQuantity: event.target.value })) | unless loading · unless formLoadError · recordType === 'CONSUMABLE' |
| 193 | button | isSubmitting ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Saving stock…&lt;/&gt; : &lt;&gt;&lt;CheckCircle size={19} /&gt; Register stock&lt;/&gt; | Submit enclosing form | unless loading · unless formLoadError · recordType === 'CONSUMABLE' · Disabled when isSubmitting |
| 198 | button | Track each item Use when pieces have their own identity, such as laptops, projectors, or cameras. !isQuantity ? 'Selected' : 'One ID per item' | onClick () =&gt; setTrackingMode('INDIVIDUAL') | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 201 | button | Track a quantity group Use for identical items managed together, such as 20 chairs or 12 keyboards. isQuantity ? 'Selected' : 'One record + count' | onClick () =&gt; setTrackingMode('QUANTITY') | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 209 | Link | Manage categories ↗ | /assets/categories | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 210 | AssetCategoryFields | — | onCategoryChange (value, record) =&gt; setAsset(current =&gt; ({ ...current, category: value, categoryId: record?.categoryid \|\| record?.category_id \|\| '', subcategory: '', subcategoryId: '', assetType: '', assetTypeId: '' })) · onSubcategoryChange (value, record) =&gt; { setAsset(curre | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 215 | input | e.g. Training room keyboard | onChange event =&gt; setField('name', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 216 | input | — | onChange event =&gt; setField('quantity', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · isQuantity |
| 217 | input | e.g. Logitech | onChange event =&gt; setField('brand', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 218 | input | Model or variant | onChange event =&gt; setField('model', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 220 | button | showSpecifications ? 'Hide item-specific details' : 'Add item-specific details' showSpecifications ? '−' : '+' | onClick () =&gt; setShowSpecifications(value =&gt; !value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · !isQuantity |
| 222 | input | Specification name | onChange event =&gt; setCustomField(index, 'name', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · !isQuantity && showSpecifications |
| 222 | input | Specification value | onChange event =&gt; setCustomField(index, 'value', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · !isQuantity && showSpecifications |
| 222 | button | Remove specification | onClick () =&gt; setCustomFields(current =&gt; current.filter((_, itemIndex) =&gt; itemIndex !== index)) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · !isQuantity && showSpecifications |
| 223 | button | Add a detail | onClick () =&gt; setCustomFields(current =&gt; [...current, { name: '', value: '' }]) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · !isQuantity && showSpecifications |
| 230 | select | Select branch dbData.branches.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;) | onChange event =&gt; { setField('branch', event.target.value); setField('location', ''); setCustomLocation(''); } | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 231 | select | Select a room or area locationOptions.map(location =&gt; &lt;option value={location} key={location}&gt;{location}&lt;/option&gt;) Other location | onChange event =&gt; { setField('location', event.target.value); setCustomLocation(''); } | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 231 | input | Type room or area | onChange event =&gt; setCustomLocation(event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · asset.location === '__other__' |
| 232 | select | New Excellent Good Fair | onChange event =&gt; setField('condition', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 238 | DateInput | — | onChange event =&gt; setField('purchaseDate', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 239 | input | 0.00 | onChange event =&gt; setField('purchaseCost', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 240 | input | Vendor name | onChange event =&gt; setField('vendor', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 241 | input | Invoice reference | onChange event =&gt; setField('invoice', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 242 | DateInput | — | onChange event =&gt; setField('warrantyEnd', event.target.value) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 244 | input | — | onChange event =&gt; setPhoto(event.target.files?.[0] \|\| null) | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' |
| 247 | button | isSubmitting ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Saving record…&lt;/&gt; : &lt;&gt;&lt;CheckCircle size={19} /&gt; {isQuantity ? 'Save quantity group' : 'Register item'}&lt;/&gt; | Submit enclosing form | unless loading · unless formLoadError · unless recordType === 'CONSUMABLE' · Disabled when isSubmitting |

### features/assets/AssetActivity.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetActivity.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 43 | button | Retry | onClick refresh | error |
| 45 | button | Refresh | onClick refresh | — |
| 46 | form | Asset item All permitted items assets.map(asset =&gt; &lt;option key={asset.assetId} value={asset.assetId}&gt;{asset.name \|\| 'Unnamed item'} · {asset.assetId}&lt;/option&gt;) Search Apply filters | onSubmit applyFilters | — |
| 47 | select | All permitted items assets.map(asset =&gt; &lt;option key={asset.assetId} value={asset.assetId}&gt;{asset.name \|\| 'Unnamed item'} · {asset.assetId}&lt;/option&gt;) | onChange event =&gt; setSelectedAsset(event.target.value) | — |
| 48 | input | Item, branch, action, or staff name | onChange event =&gt; setSearch(event.target.value) | — |
| 49 | button | Apply filters | Submit enclosing form | — |

### features/assets/AssetApprovals.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetApprovals.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 73 | form | Reason for rejection Cancel Confirm rejection | onSubmit submitRejection | rejecting?.kind === kind && rejecting.id === id |
| 73 | textarea | Explain what needs to be corrected | onChange event =&gt; setReason(event.target.value) | rejecting?.kind === kind && rejecting.id === id |
| 73 | button | Cancel | onClick () =&gt; setRejecting(null) | rejecting?.kind === kind && rejecting.id === id |
| 73 | button | Confirm rejection | Submit enclosing form | rejecting?.kind === kind && rejecting.id === id · Disabled when !reason.trim() \|\| rowBusy |
| 74 | button | Approve | onClick () =&gt; void decide(kind, id, 'APPROVED') | !rejecting \|\| rejecting.id !== id · Disabled when rowBusy |
| 74 | button | Reject | onClick () =&gt; beginReject(kind, id) | !rejecting \|\| rejecting.id !== id · Disabled when rowBusy |
| 79 | button | Dismiss | onClick () =&gt; setMessage('') | message |
| 80 | button | Retry | onClick () =&gt; void load() | error |
| 81 | button | Refresh | onClick () =&gt; void load() | — |

### features/assets/AssetCategories.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetCategories.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 146 | div | modal === 'category' ? &lt;&gt; &lt;label&gt;Main category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))} placeholder="e.g.  | onMouseDown event =&gt; { if (event.target === event.currentTarget && !saving) setModal(''); } | modal |
| 148 | button | Close dialog | onClick () =&gt; !saving && setModal('') | modal |
| 149 | form | modal === 'category' ? &lt;&gt; &lt;label&gt;Main category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))} placeholder="e.g.  | onSubmit submit | modal |
| 151 | input | e.g. Industrial equipment | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | modal · modal === 'category' |
| 152 | select | Trackable assets Consumable stock | onChange event =&gt; setDraft(current =&gt; ({ ...current, type: event.target.value })) | modal · modal === 'category' |
| 154 | select | Choose a main category uniqueCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;) | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value })) | modal · unless modal === 'category' · modal === 'subcategory' |
| 155 | input | e.g. Controllers & processors | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | modal · unless modal === 'category' · modal === 'subcategory' |
| 157 | select | Trackable assets Consumable stock | onChange event =&gt; setDraft(current =&gt; ({ ...current, type: event.target.value })) | modal · unless modal === 'category' · modal === 'subcategory' · typeOf(uniqueCategories.find(item =&gt; norm(categoryId(item)) === norm(draft.categoryId))) === 'GENERAL' |
| 160 | select | Choose a main category uniqueCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;) | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value, subcategoryId: '' })) | modal · unless modal === 'category' · unless modal === 'subcategory' |
| 161 | select | Choose a subcategory data.subcategories.filter(item =&gt; norm(childParentId(item)) === norm(draft.categoryId) && (filter === 'ALL' \|\| (filter === 'CONSUMABLES' ? isConsumable(item) : !isConsumable(item)))).m | onChange event =&gt; { const selected = data.subcategories.find(item =&gt; norm(childId(item)) === norm(event.target.value)); setDraft(current =&gt; ({ ...current, subcategoryId: event.target.value, type: typeOf(selected) === 'CONSUMABLE' ? 'CONSUMABLE' : 'ASSET' })); } | modal · unless modal === 'category' · unless modal === 'subcategory' |
| 165 | input | e.g. PLC trainer kit | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | modal · unless modal === 'category' · unless modal === 'subcategory' |
| 169 | button | Cancel | onClick () =&gt; !saving && setModal('') | modal |
| 169 | button | saving ? &lt;&gt;&lt;CircleNotch className="asset-categories-spin" size={16} /&gt; Saving…&lt;/&gt; : 'Save classification' | Submit enclosing form | modal · Disabled when saving |
| 179 | button | Refresh | onClick () =&gt; void loadCategories() | Disabled when loading |
| 179 | button | Add main category | onClick () =&gt; openModal('category') | — |
| 191 | button | Add subcategory | onClick () =&gt; openModal('subcategory') | Disabled when !uniqueCategories.length |
| 193 | button | label | onClick () =&gt; setFilter(value) | — |
| 194 | input | Search category, subcategory, or item type | onChange event =&gt; setSearch(event.target.value) | — |
| 199 | button | Try again | onClick () =&gt; void loadCategories() | unless loading · loadError |
| 211 | button | `Add an item type under ${childName(child)}` | onClick () =&gt; openModal('assetType', category, child) | unless loading · unless loadError · visibleCategories.length · children.length |
| 215 | button | Add subcategory under this category | onClick () =&gt; openModal('subcategory', category) | unless loading · unless loadError · visibleCategories.length |

### features/assets/AssetCategoryFields.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetCategoryFields.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 81 | input | label | onFocus openOptions · onClick () =&gt; open ? null : openOptions() · onChange event =&gt; { setQuery(event.target.value); setActiveIndex(0); setOpen(true); } · onKeyDown onKeyDown | Disabled when disabled |
| 86 | button | Clear search | onClick () =&gt; { setQuery(''); setActiveIndex(0); inputRef.current?.focus(); } | open |
| 92 | button | option.label === value ? &lt;Check size={15} weight="bold" /&gt; : &lt;i /&gt; option.label option.meta && &lt;small&gt;{option.meta}&lt;/small&gt; | onMouseEnter () =&gt; setActiveIndex(index) · onClick () =&gt; choose(option) | open · matches.length |
| 244 | PremiumCombobox | loading ? 'Loading categories…' : 'Select main category' | onSelect option =&gt; { onCategoryChange(option.label, option.item); onSubcategoryChange('', null); onAssetTypeChange('', null); } | Disabled when loading |
| 248 | button | Add category | onClick () =&gt; openModal('category') | — |
| 252 | PremiumCombobox | selectedCategory ? 'Select subcategory' : 'Choose a main category first' | onSelect option =&gt; { onSubcategoryChange(option.label, option.item); onAssetTypeChange('', null); } | Disabled when !selectedCategory |
| 256 | button | Add subcategory | onClick () =&gt; openModal('subcategory') | Disabled when !selectedCategory |
| 260 | PremiumCombobox | selectedSubcategory ? 'Choose the item type' : 'Choose a subcategory first' | onSelect option =&gt; onAssetTypeChange(option.label, option.item) | Disabled when !selectedSubcategory |
| 264 | button | Add item type | onClick () =&gt; openModal('assetType') | Disabled when !selectedSubcategory |
| 268 | div | modal === 'category' ? &lt;label&gt;Category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))} placeholder="e.g. Training equip | onMouseDown event =&gt; { if (event.target === event.currentTarget && !saving) setModal(''); } | modal |
| 270 | button | Close | onClick () =&gt; !saving && setModal('') | modal |
| 271 | form | modal === 'category' ? &lt;label&gt;Category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))} placeholder="e.g. Training equip | onSubmit submitClassification | modal |
| 272 | input | e.g. Training equipment | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | modal · modal === 'category' |
| 274 | select | Choose a main category visibleCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;) | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value })) | modal · unless modal === 'category' · modal === 'subcategory' |
| 275 | input | e.g. Laptop computers | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | modal · unless modal === 'category' · modal === 'subcategory' |
| 277 | select | Choose a main category visibleCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;) | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value, subcategoryId: '' })) | modal · unless modal === 'category' · unless modal === 'subcategory' |
| 278 | select | Choose a subcategory siblingSubcategories.map((item, index) =&gt; &lt;option key={subcategoryId(item) \|\| index} value={subcategoryId(item)}&gt;{subcategoryName(item)}&lt;/option&gt;) | onChange event =&gt; setDraft(current =&gt; ({ ...current, subcategoryId: event.target.value })) | modal · unless modal === 'category' · unless modal === 'subcategory' |
| 279 | input | e.g. PLC trainer kit | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | modal · unless modal === 'category' · unless modal === 'subcategory' |
| 282 | button | Cancel | onClick () =&gt; !saving && setModal('') | modal |
| 282 | button | saving ? 'Saving…' : 'Save classification' | Submit enclosing form | modal · Disabled when saving |

### features/assets/AssetDashboard.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetDashboard.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 67 | Link | Explore asset register | /assets/register | — |
| 67 | Link | Create QR labels | /assets/qr | — |
| 70 | button | Refresh asset dashboard | onClick () =&gt; void loadDashboard(true) | — |
| 73 | button | Try again | onClick () =&gt; void loadDashboard(true) | error |
| 75 | Link | `Open ${label}` | to | unless loading · to |
| 77 | Link | title detail | path | unless loading |
| 82 | Link | Open activity history | /assets/activity | unless loading |
| 85 | Link | Explore branches | /assets/branches | unless loading |
| 89 | Link | View all | /assets/activity | unless loading |
| 91 | Link | Asset approvals Transfers and retirement requests Number(stats.pendingApprovals \|\| 0) | /assets/approvals | unless loading · canApprove |
| 91 | Link | Open service tickets Assets awaiting repair Number(stats.activeMaintenance \|\| 0) | /assets/maintenance | unless loading |
| 91 | Link | Low stock alerts Consumables at or below minimum stats.lowStock?.length \|\| 0 | /assets/inventory | unless loading |

### features/assets/AssetItemPage.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetItemPage.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 31 | Link | Back to asset register | /assets/register | — |
| 32 | button | Retry | onClick () =&gt; void load() | error |
| 45 | a | display(document.fileName \|\| document.type) display(document.type) · display(document.date) | document.url | unless loading · data · !!data.documents?.length |

### features/assets/AssetList.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetList.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 29 | input | — | onChange event =&gt; onChange(event.target.files?.[0] \|\| null) | — |
| 36 | div | children | onClick event =&gt; { if (event.target === event.currentTarget) onClose(); } | — |
| 38 | button | Close | onClick onClose | — |
| 265 | button | Dismiss | onClick () =&gt; setMessage('') | message |
| 269 | button | Register an item | onClick () =&gt; navigate('/assets/add') | canManage |
| 286 | button | Branches | onClick () =&gt; { selectedBranchRef.current = ''; setSelectedBranch(''); setSelectedSpace(''); } | assetView === 'branches' |
| 287 | button | selectedBranch | onClick () =&gt; setSelectedSpace('') | assetView === 'branches' · selectedBranch |
| 290 | input | assetView === 'branches' ? 'Search this space' : 'Search asset register' | onChange event =&gt; setSearch(event.target.value) | selectedSpace && assetView === 'branches' \|\| assetView !== 'branches' |
| 299 | button | item.name item.assetId | onClick () =&gt; openDetails(item) | unless loading · assetView !== 'branches' · registryAssets.length |
| 305 | button | Details | onClick () =&gt; openDetails(item) | unless loading · assetView !== 'branches' · registryAssets.length |
| 305 | button | Assign | onClick () =&gt; openAssignment(item) | unless loading · assetView !== 'branches' · registryAssets.length · canManage && !isQuantityGroup(item) && String(item.status \|\| '').toUpperCase() === 'AVAILABLE' |
| 305 | button | Reassign | onClick () =&gt; openAssignment(item) | unless loading · assetView !== 'branches' · registryAssets.length · canManage && !isQuantityGroup(item) && String(item.status \|\| '').toUpperCase() === 'ASSIGNED' |
| 305 | button | Return item | onClick () =&gt; openReturn(item) | unless loading · assetView !== 'branches' · registryAssets.length · canManage && !isQuantityGroup(item) && String(item.status \|\| '').toUpperCase() === 'ASSIGNED' |
| 307 | button | Register an individual item | onClick () =&gt; navigate('/assets/add') | unless loading · assetView !== 'branches' · unless registryAssets.length · unless assetView === 'retired' · assetView === 'assignments' && !search.trim() · canManage |
| 315 | button | BRANCH INVENTORY branch roomCount office spaces · list.reduce((sum, item) =&gt; sum + unitCount(item), 0) units · list.length records Open branch | onClick () =&gt; openBranch(branch) | unless loading · unless assetView !== 'branches' · !selectedBranch |
| 331 | button | OFFICE SPACE space list.reduce((sum, item) =&gt; sum + unitCount(item), 0) units list.length records View items | onClick () =&gt; setSelectedSpace(space) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · !selectedSpace |
| 343 | button | All spaces | onClick () =&gt; setSelectedSpace('') | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace |
| 347 | button | `Open ${item.name} details` | onClick () =&gt; openDetails(item) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace |
| 353 | button | Item history and photos | onClick () =&gt; openDetails(item) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace |
| 354 | button | Print asset QR | onClick () =&gt; void prepareQrLabel(item) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace · !isQuantityGroup(item) |
| 355 | button | Assign | onClick () =&gt; openAssignment(item) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace · canManage && !isQuantityGroup(item) && item.status === 'AVAILABLE' |
| 356 | button | Reassign | onClick () =&gt; openAssignment(item) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace · canManage && !isQuantityGroup(item) && item.status === 'ASSIGNED' |
| 356 | button | Return | onClick () =&gt; openReturn(item) | unless loading · unless assetView !== 'branches' · unless !selectedBranch · unless !selectedSpace · canManage && !isQuantityGroup(item) && item.status === 'ASSIGNED' |
| 369 | Modal | details.name | onClose () =&gt; setDetails(null) | details |
| 372 | button | Overview | onClick () =&gt; setDetailTab('overview') | details |
| 373 | button | History & disposal | onClick () =&gt; setDetailTab('history') | details |
| 401 | a | — | entry.photo.url | details · detailTab === 'overview' · entry.photo?.url |
| 415 | button | Dispose of this asset | onClick () =&gt; { setDisposalForm({ reason: '', method: 'Recycling', value: '', remarks: '' }); setDisposeItem(details); } | details · canManage && details.status === 'AVAILABLE' |
| 420 | Modal | assignItem.status === 'ASSIGNED' ? 'Reassign this item' : 'Assign this item' | onClose () =&gt; setAssignItem(null) | assignItem |
| 420 | form | assignItem.status === 'ASSIGNED' && &lt;&gt; &lt;div className="asset-reassign-current"&gt;&lt;span&gt;CURRENT CUSTODY&lt;/span&gt;&lt;b&gt;{assignItem.assignedTo \|\| assignItem.employeeName \|\| assignItem.cu | onSubmit submitHandover | assignItem |
| 423 | select | EXCELLENT GOOD FAIR DAMAGED | onChange event =&gt; setAssignForm({ ...assignForm, conditionOnReturn: event.target.value }) | assignItem · assignItem.status === 'ASSIGNED' |
| 424 | input | Note wear, damage, or missing accessories | onChange event =&gt; setAssignForm({ ...assignForm, returnRemarks: event.target.value }) | assignItem · assignItem.status === 'ASSIGNED' |
| 425 | PhotoField | — | onChange returnPhoto =&gt; setAssignForm({ ...assignForm, returnPhoto }) | assignItem · assignItem.status === 'ASSIGNED' |
| 428 | input | — | onChange event =&gt; setAssignForm({ ...assignForm, employeeName: event.target.value }) | assignItem |
| 429 | input | — | onChange event =&gt; setAssignForm({ ...assignForm, employeeId: event.target.value }) | assignItem |
| 430 | select | NEW EXCELLENT GOOD FAIR DAMAGED | onChange event =&gt; setAssignForm({ ...assignForm, conditionOnIssue: event.target.value }) | assignItem |
| 431 | input | Charger, bag… | onChange event =&gt; setAssignForm({ ...assignForm, accessories: event.target.value }) | assignItem |
| 432 | input | — | onChange event =&gt; setAssignForm({ ...assignForm, remarks: event.target.value }) | assignItem |
| 433 | PhotoField | — | onChange photo =&gt; setAssignForm({ ...assignForm, photo }) | assignItem |
| 434 | button | busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;UserCheck size={18} /&gt; assignItem.status === 'ASSIGNED' ? 'Record return & reassign' : 'Confirm handover' | Submit enclosing form | assignItem · Disabled when busy \|\| (assignItem.status === 'ASSIGNED' && assignForm.conditionOnReturn === 'DAMAGED') |
| 437 | Modal | Return this item | onClose () =&gt; setReturnItem(null) | returnItem |
| 437 | form | Condition on return NEW EXCELLENT GOOD FAIR DAMAGED Next status Available Maintenance Return notes busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} /&gt; Record return | onSubmit submitReturn | returnItem |
| 437 | select | NEW EXCELLENT GOOD FAIR DAMAGED | onChange event =&gt; setReturnForm({ ...returnForm, conditionOnReturn: event.target.value, returnStatus: event.target.value === 'DAMAGED' ? 'UNDER_MAINTENANCE' : returnForm.returnStatus }) | returnItem |
| 437 | select | Available Maintenance | onChange event =&gt; setReturnForm({ ...returnForm, returnStatus: event.target.value }) | returnItem |
| 437 | input | Note visible damage or missing parts | onChange event =&gt; setReturnForm({ ...returnForm, remarks: event.target.value }) | returnItem |
| 437 | PhotoField | — | onChange photo =&gt; setReturnForm({ ...returnForm, photo }) | returnItem |
| 437 | button | busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} /&gt; Record return | Submit enclosing form | returnItem · Disabled when busy |
| 439 | Modal | Request asset retirement | onClose () =&gt; setDisposeItem(null) | disposeItem |
| 439 | form | This request goes to Rakesh for review. The item stays active unless approved. Reason for retirement Proposed disposal method Recycling Sale Donation Secure destruction Other Estimated recovery value Request no | onSubmit submitDisposal | disposeItem |
| 439 | input | End of useful life, damaged beyond repair… | onChange event =&gt; setDisposalForm({ ...disposalForm, reason: event.target.value }) | disposeItem |
| 439 | select | Recycling Sale Donation Secure destruction Other | onChange event =&gt; setDisposalForm({ ...disposalForm, method: event.target.value }) | disposeItem |
| 439 | input | 0 | onChange event =&gt; setDisposalForm({ ...disposalForm, value: event.target.value }) | disposeItem |
| 439 | textarea | Add a reference number or supporting details | onChange event =&gt; setDisposalForm({ ...disposalForm, remarks: event.target.value }) | disposeItem |
| 439 | button | busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Send request to Rakesh' | Submit enclosing form | disposeItem · Disabled when busy |
| 441 | Modal | Asset label | onClose () =&gt; setQrItem(null) | qrItem |
| 441 | button | Print label | onClick () =&gt; window.print() | qrItem |

### features/assets/AssetMailCenter.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetMailCenter.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 40 | button | sending ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; sending ? 'Sending report…' : 'Send summary to me' | onClick () =&gt; void sendSummary() | Disabled when sending \|\| !user.email |

### features/assets/AssetMaintenance.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetMaintenance.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 111 | button | Mark Resolved | onClick () =&gt; setResolveModal(m) | unless loading · unless maintenance.length === 0 · m.status === 'OPEN' |
| 130 | div | isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset" | onClick (e) =&gt; { if(e.target === e.currentTarget) setResolveModal(null); } | resolveModal |
| 137 | button | — | onClick () =&gt; setResolveModal(null) | resolveModal |
| 140 | form | Total Repair Cost (₹) * Corrective Action / Remarks * isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset" | onSubmit handleResolveSubmit | resolveModal |
| 143 | input | e.g. 1500 | onChange e =&gt; setResolveForm({...resolveForm, cost: e.target.value}) | resolveModal |
| 147 | textarea | e.g. Replaced internal cooling fan and reapplied thermal paste. | onChange e =&gt; setResolveForm({...resolveForm, remarks: e.target.value}) | resolveModal |
| 150 | button | isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset" | Submit enclosing form | resolveModal · Disabled when isSubmitting |

### features/assets/AssetPortalShell.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetPortalShell.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 77 | button | Close navigation | onClick closeNav | mobileNavOpen |
| 82 | button | Close navigation | onClick closeNav | — |
| 86 | img | — | onError () =&gt; setPhotoFailed(true) | profileImage |
| 95 | NavLink | label to === '/assets/add' && &lt;span className="asset-nav-add"&gt;+&lt;/span&gt; | onClick closeNav · to | visibleLinks.length |
| 105 | button | Main portal | onClick () =&gt; navigate('/dashboard') | isAdmin \|\| /(^\|\b)BM\b\|BRANCH MANAGER/.test(role) |
| 107 | button | Sign out | onClick signOut | — |
| 113 | button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |
| 115 | img | — | onError () =&gt; setPhotoFailed(true) | profileImage |

### features/assets/AssetPreferences.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetPreferences.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 121 | button | id === 'profile' ? &lt;Camera size={18} /&gt; : id === 'appearance' ? &lt;PaintBrush size={18} /&gt; : &lt;DownloadSimple size={18} /&gt; label | onClick () =&gt; { setTab(id); setNotice(null); } | — |
| 124 | Link | Asset setup | /assets/setup | isPortalAdminAccount(account) |
| 132 | button | uploading ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;Camera size={17} weight="fill" /&gt; uploading ? 'Saving photo…' : 'Change photo' | onClick () =&gt; fileInput.current?.click() | tab === 'profile' · Disabled when uploading |
| 132 | input | — | onChange handlePhotoSelect | tab === 'profile' |
| 133 | input | — | — | tab === 'profile' |
| 133 | input | — | — | tab === 'profile' |
| 133 | input | — | — | tab === 'profile' |
| 133 | input | — | — | tab === 'profile' |
| 139 | button | option.label appearance.theme === option.id && &lt;CheckCircle size={18} weight="fill" /&gt; | onClick () =&gt; updateAppearance({ theme: option.id }) | tab === 'appearance' |
| 140 | button | option.label appearance.accent === option.id && &lt;CheckCircle size={17} weight="fill" /&gt; | onClick () =&gt; updateAppearance({ accent: option.id }) | tab === 'appearance' |
| 146 | button | busyReport === report.id ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;DownloadSimple size={17} /&gt; busyReport === report.id ? 'Preparing…' : 'Download CSV' | onClick () =&gt; void exportReport(report) | tab === 'reports' · Disabled when Boolean(busyReport) |

### features/assets/AssetQrCenter.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetQrCenter.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 46 | input | Search ID, item, category, branch | onChange event =&gt; setSearch(event.target.value) | — |
| 47 | button | Retry | onClick () =&gt; void load() | error |
| 48 | button | creatingLabel ? 'Preparing…' : 'Create label' | onClick () =&gt; void createLabel(asset) | unless loading · Disabled when creatingLabel |
| 49 | div | IPCS ASSET IDENTIFICATION selected.name selected.assetId selected.branch · selected.location \|\| 'Unassigned space' Print label | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelected(null); } | selected |
| 49 | button | Close QR label | onClick () =&gt; setSelected(null) | selected |
| 49 | button | Print label | onClick () =&gt; window.print() | selected |

### features/assets/AssetSettings.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetSettings.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 114 | button | Categories & Tags | onClick () =&gt; setActiveTab('categories') | — |
| 115 | button | Subcategories | onClick () =&gt; setActiveTab('subcategories') | — |
| 116 | button | Branch Locations | onClick () =&gt; setActiveTab('locations') | — |
| 117 | button | Hardware Vendors | onClick () =&gt; setActiveTab('vendors') | — |
| 131 | button | New Category | onClick () =&gt; openModal('category') | unless loading · activeTab === 'categories' |
| 132 | button | Add Subcategory | onClick () =&gt; openModal('subcategory') | unless loading · activeTab === 'categories' |
| 162 | button | Add Subcategory | onClick () =&gt; openModal('subcategory') | unless loading · activeTab === 'subcategories' · Disabled when !dbData.categories.length |
| 182 | button | Add Lab / Room | onClick () =&gt; openModal('location') | unless loading · activeTab === 'locations' |
| 208 | button | Add Vendor | onClick () =&gt; openModal('vendor') | unless loading · activeTab === 'vendors' |
| 235 | div | modalType === 'category' ? 'Create Category' : modalType === 'subcategory' ? 'Add Subcategory' : modalType === 'location' ? 'Map New Location' : 'Register Vendor' modalType === 'category' && ( &lt;&gt; &lt;div& | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 241 | button | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 244 | form | modalType === 'category' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Category Name *&lt;/label&gt;&lt;input type="text" className="premium-input" style={{ width: '100%' }} value={catForm.catego | onSubmit handleFormSubmit | isModalOpen |
| 248 | input | e.g. Office Furniture | onChange e =&gt; setCatForm({...catForm, categoryName: e.target.value}) | isModalOpen · modalType === 'category' |
| 249 | select | Trackable Asset Consumable Inventory | onChange e =&gt; setCatForm({...catForm, type: e.target.value}) | isModalOpen · modalType === 'category' |
| 255 | select | -- Select Parent -- dbData.categories.map(c =&gt; &lt;option key={c.categoryid} value={c.categoryid}&gt;{c.categoryname}&lt;/option&gt;) | onChange e =&gt; setSubCatForm({...subCatForm, categoryId: e.target.value}) | isModalOpen · modalType === 'subcategory' |
| 256 | input | e.g. Office Chair | onChange e =&gt; setSubCatForm({...subCatForm, subcategoryName: e.target.value}) | isModalOpen · modalType === 'subcategory' |
| 262 | select | -- Select Branch -- dbData.branches.map(b =&gt; &lt;option key={b} value={b}&gt;{b}&lt;/option&gt;) | onChange e =&gt; setLocForm({...locForm, branchName: e.target.value}) | isModalOpen · modalType === 'location' |
| 263 | input | e.g. Automation Lab 2 | onChange e =&gt; setLocForm({...locForm, room: e.target.value}) | isModalOpen · modalType === 'location' |
| 264 | select | Student Lab Staff Office Storage / Store Room | onChange e =&gt; setLocForm({...locForm, area: e.target.value}) | isModalOpen · modalType === 'location' |
| 270 | input | e.g. Dell India Pvt Ltd | onChange e =&gt; setVendorForm({...vendorForm, vendorName: e.target.value}) | isModalOpen · modalType === 'vendor' |
| 271 | input | e.g. Amit Sharma | onChange e =&gt; setVendorForm({...vendorForm, contactPerson: e.target.value}) | isModalOpen · modalType === 'vendor' |
| 273 | input | — | onChange e =&gt; setVendorForm({...vendorForm, phone: e.target.value}) | isModalOpen · modalType === 'vendor' |
| 274 | input | — | onChange e =&gt; setVendorForm({...vendorForm, email: e.target.value}) | isModalOpen · modalType === 'vendor' |
| 279 | button | isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Save Configuration to System" | Submit enclosing form | isModalOpen · Disabled when isSubmitting |

### features/assets/AssetTransfers.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetTransfers.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 154 | button | approvingId === t.transferId ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;&gt;&lt;CheckCircle size={18} weight="bold" /&gt; Approve Transfer&lt;/&gt; | onClick () =&gt; handleApprove(t) | unless loading · unless transfers.length === 0 · isSuperAdmin && t.status === 'PENDING' · Disabled when approvingId === t.transferId |
| 163 | button | Confirm Receipt | onClick () =&gt; setReceivingTransfer(t) | unless loading · unless transfers.length === 0 · unless isSuperAdmin && t.status === 'PENDING' · t.status === 'IN_TRANSIT' && (isSuperAdmin \|\| userBranch.toLowerCase() === String(t.toBranch \|\| '').toLowerCase()) |
| 184 | div | × Condition on arrival Receipt remarks approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt' | onMouseDown event =&gt; { if (event.target === event.currentTarget) setReceivingTransfer(null); } | receivingTransfer |
| 186 | button | × | onClick () =&gt; setReceivingTransfer(null) | receivingTransfer |
| 187 | form | Condition on arrival GOOD FAIR DAMAGED Receipt remarks approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt' | onSubmit handleReceive | receivingTransfer |
| 188 | select | GOOD FAIR DAMAGED | onChange event =&gt; setReceiptForm(current =&gt; ({ ...current, condition: event.target.value })) | receivingTransfer |
| 189 | textarea | Record any damage or discrepancy | onChange event =&gt; setReceiptForm(current =&gt; ({ ...current, remarks: event.target.value })) | receivingTransfer |
| 190 | button | approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt' | Submit enclosing form | receivingTransfer · Disabled when approvingId === receivingTransfer.transferId |

### features/assets/Inventory.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/Inventory.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 66 | Link | Register stock | /assets/add?type=consumable | — |
| 74 | button | Retry inventory | onClick () =&gt; void fetchInventory() | unless loading · inventoryError |
| 84 | button | + Stock In | onClick () =&gt; setStockModal({ item, action: 'IN' }) | unless loading · unless inventoryError |
| 85 | button | - Consume | onClick () =&gt; setStockModal({ item, action: 'OUT' }) | unless loading · unless inventoryError |
| 96 | div | stockModal.action === 'IN' ? 'Add Stock' : 'Consume Item' Confirm Update | onMouseDown event =&gt; { if (event.target === event.currentTarget) setStockModal(null); } | stockModal |
| 98 | button | Close | onClick () =&gt; setStockModal(null) | stockModal |
| 99 | form | stockModal.item.name Current Stock: stockModal.item.quantity Quantity to stockModal.action === 'IN' ? 'Add' : 'Remove' Confirm Update | onSubmit handleStockSubmit | stockModal |
| 104 | input | — | onChange e =&gt; setStockAmount(e.target.value) | stockModal |
| 105 | button | Confirm Update | Submit enclosing form | stockModal |

### features/learning/AcademicAttendanceStudio.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/AcademicAttendanceStudio.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 180 | select | branchOptions.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;) | onChange event =&gt; setBranch(event.target.value) | — |
| 181 | select | courseOptions.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;) | onChange event =&gt; setCourse(event.target.value) | — |
| 187 | select | Month | onChange event =&gt; { setMonth(Number(event.target.value)); setDay(1); } | — |
| 187 | select | Year | onChange event =&gt; { setYear(Number(event.target.value)); setDay(1); } | — |
| 188 | button | Day register | onClick () =&gt; setView('day') | — |
| 188 | button | Month matrix | onClick () =&gt; setView('month') | — |
| 189 | input | Find learner or roll number | onChange event =&gt; setSearch(event.target.value) | — |
| 203 | select | Array.from({ length: daysInMonth }, (_, index) =&gt; index + 1).map(value =&gt; &lt;option key={value}&gt;{value}&lt;/option&gt;) | onChange event =&gt; setDay(Number(event.target.value)) | view === 'day' |
| 204 | button | Mark remaining present | onClick markAllPresent | Disabled when loading \|\| !register?.students?.length |
| 205 | button | saving ? &lt;span className="attendance-loader" /&gt; : &lt;FloppyDisk size={17} /&gt; Save day’s register | onClick saveDay | Disabled when saving \|\| loading \|\| !markedCount |
| 209 | a | Open workbook | register.sourceUrl | register?.sourceUrl |
| 222 | button | initials(student.studentName) student.studentName \|\| 'Unnamed learner' student.studentId · student.courseStatus \|\| student.status \|\| 'Enrolled' | onClick () =&gt; openStudent(student) | unless loading · unless !register?.students?.length · view === 'day' |
| 224 | button | `Open ${student.studentName} progress` | onClick () =&gt; openStudent(student) | unless loading · unless !register?.students?.length · view === 'day' |
| 227 | button | `${option.label}${mark === option.code ? ', selected' : ''}` | onClick () =&gt; selectMark(student, option.code) | unless loading · unless !register?.students?.length · view === 'day' |
| 234 | button | String(value).padStart(2, '0') | onClick () =&gt; { setDay(value); setView('day'); } | unless loading · unless !register?.students?.length · unless view === 'day' |
| 235 | button | initials(student.studentName) student.studentName student.studentId | onClick () =&gt; openStudent(student) | unless loading · unless !register?.students?.length · unless view === 'day' |
| 235 | button | `${student.studentName} · ${value} ${MONTHS[month - 1]} · ${MARKS.find(item =&gt; item.code === code)?.label \|\| 'Not marked'}` | onClick () =&gt; { setDay(value); setView('day'); } | unless loading · unless !register?.students?.length · unless view === 'day' |
| 243 | div | initials(selectedStudent.studentName) ASSIGNED COURSE selectedStudent.mainCourse \|\| course selectedStudent.subCourse \|\| 'General track' · selectedStudent.branch \|\| branch profileFields.map(([label, key, I | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelectedStudentId(''); } | selectedStudent |
| 244 | button | Close student details | onClick () =&gt; setSelectedStudentId('') | selectedStudent |
| 246 | input | Course completion percentage | onChange event =&gt; setProgressDraft(Number(event.target.value)) | selectedStudent |
| 246 | button | savingProgress ? 'Saving…' : 'Save percentage' | onClick saveProgress | selectedStudent · Disabled when savingProgress |
| 247 | a | value | `mailto:${value}` | selectedStudent · key === 'email' && value |
| 247 | a | value | `tel:${value}` | selectedStudent · unless key === 'email' && value · key === 'phone' && value |
| 248 | button | showTopicForm ? 'Close' : 'Add topic' | onClick () =&gt; setShowTopicForm(open =&gt; !open) | selectedStudent |
| 249 | form | COURSE DURATION MODULE TOPIC HOURS savingTopic ? 'Saving…' : 'Add for this duration' | onSubmit addTopic | selectedStudent · showTopicForm |
| 249 | input | e.g. 6 Months | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, courseDuration: event.target.value })) | selectedStudent · showTopicForm |
| 249 | input | Module name | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, module: event.target.value })) | selectedStudent · showTopicForm |
| 249 | input | Topic to add to this plan | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, topic: event.target.value })) | selectedStudent · showTopicForm |
| 249 | input | Optional | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, plannedHours: event.target.value })) | selectedStudent · showTopicForm |
| 249 | button | savingTopic ? 'Saving…' : 'Add for this duration' | Submit enclosing form | selectedStudent · showTopicForm · Disabled when savingTopic |
| 250 | input | `${topic.topic} completed` | onChange event =&gt; toggleTopic(topic, event.target.checked) | selectedStudent · topics.length |

### features/learning/AcademicOverview.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/AcademicOverview.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 126 | input | Search learner, branch, or status | onChange event =&gt; setSearch(event.target.value) | unless loading · isLeavePage |
| 129 | input | `Review note for ${request.studentName \|\| request.studentId}` | onChange event =&gt; setReviewNotes(current =&gt; ({ ...current, [request.leaveId]: event.target.value })) | unless loading · isLeavePage · pending && canReviewLeaves |
| 129 | button | Approve | onClick () =&gt; reviewLeave(request, 'Approved') | unless loading · isLeavePage · pending && canReviewLeaves · Disabled when reviewing === request.leaveId |
| 129 | button | Decline | onClick () =&gt; reviewLeave(request, 'Rejected') | unless loading · isLeavePage · pending && canReviewLeaves · Disabled when reviewing === request.leaveId |
| 133 | button | branch count | onClick () =&gt; navigate(`/academic/branches?branch=${encodeURIComponent(branch)}`) | unless loading · unless isLeavePage · isBranchPage |
| 134 | input | Search name, roll, course, or phone | onChange event =&gt; setSearch(event.target.value) | unless loading · unless isLeavePage · isBranchPage |
| 143 | a | student.phone | `tel:${student.phone}` | unless loading · unless isLeavePage · isBranchPage · student.phone |
| 143 | a | student.email | `mailto:${student.email}` | unless loading · unless isLeavePage · isBranchPage · student.email |
| 148 | button | Explore learner roster | onClick () =&gt; navigate('/academic/branches') | unless loading · unless isLeavePage · unless isBranchPage |
| 151 | button | All sessions | onClick () =&gt; navigate('/academic/sessions') | unless loading · unless isLeavePage · unless isBranchPage |
| 156 | button | branch count learner count === 1 ? '' : 's' | onClick () =&gt; navigate(`/academic/branches?branch=${encodeURIComponent(branch)}`) | unless loading · unless isLeavePage · unless isBranchPage · branchCounts.length |
| 156 | button | View full roster | onClick () =&gt; navigate('/academic/branches') | unless loading · unless isLeavePage · unless isBranchPage |
| 158 | button | Open directory | onClick () =&gt; navigate('/academic/branches') | unless loading · unless isLeavePage · unless isBranchPage |

### features/learning/AcademicWorkspace.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/AcademicWorkspace.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 246 | input | `Search ${module === 'topics' ? 'topics and modules' : 'students, records, and branches'}…` | onChange event =&gt; setSearch(event.target.value) | — |
| 247 | button | createLabel | onClick showModal | module !== 'attendance' |
| 256 | select | `Training status for ${item.trainingId}` | onChange event =&gt; updateTrainingStatus(item, event.target.value) | unless loading · module === 'training' · unless item.profileOnly |
| 295 | select | Present Absent Late Leave Holiday Sunday No Class | onChange event =&gt; setAttendanceDraft(current =&gt; ({ ...current, [item.attendanceId]: { ...draft, status: event.target.value } })) | unless loading · module === 'attendance' |
| 296 | input | — | onChange event =&gt; setAttendanceDraft(current =&gt; ({ ...current, [item.attendanceId]: { ...draft, verified: event.target.checked } })) | unless loading · module === 'attendance' |
| 297 | button | Save attendance | onClick () =&gt; saveAttendance(item) | unless loading · module === 'attendance' |
| 312 | div | module === 'training' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Student *&lt;/span&gt;&lt;select style={inputStyle} required value={form.studentId \|\| ''} onChange={event =&gt; { const student =  | onMouseDown event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 312 | button | Close | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 313 | form | module === 'training' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Student *&lt;/span&gt;&lt;select style={inputStyle} required value={form.studentId \|\| ''} onChange={event =&gt; { const student =  | onSubmit submit | isModalOpen |
| 315 | select | Select an assigned learner students.map(student =&gt; &lt;option key={student.studentId} value={student.studentId}&gt;{student.studentName} · {student.studentId} · {student.branch}&lt;/option&gt;) | onChange event =&gt; { const student = students.find(item =&gt; item.studentId === event.target.value); setForm(current =&gt; ({ ...current, studentId: event.target.value, mainCourse: student?.mainCourse \|\| '', subCourse: student?.subCourse \|\| '', branch: student?.branch \|\| '' })); } | isModalOpen · module === 'training' |
| 316 | input | Select a learner first | — | isModalOpen · module === 'training' |
| 316 | input | From student record | — | isModalOpen · module === 'training' |
| 317 | input | — | — | isModalOpen · module === 'training' |
| 317 | select | Individual Batch | onChange event =&gt; setForm(current =&gt; ({ ...current, trainingType: event.target.value })) | isModalOpen · module === 'training' |
| 318 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, plannedHours: event.target.value })) | isModalOpen · module === 'training' |
| 318 | DateInput | — | onChange event =&gt; setForm(current =&gt; ({ ...current, expectedEndDate: event.target.value })) | isModalOpen · module === 'training' |
| 319 | input | Selected learner branch | — | isModalOpen · module === 'training' |
| 323 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, batchName: event.target.value })) | isModalOpen · module === 'batches' |
| 324 | select | Select course courseOptions.map(course =&gt; &lt;option key={course}&gt;{course}&lt;/option&gt;) | onChange event =&gt; setForm(current =&gt; ({ ...current, mainCourse: event.target.value })) | isModalOpen · module === 'batches' |
| 324 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, subCourse: event.target.value })) | isModalOpen · module === 'batches' |
| 325 | select | Select branch branchOptions.map(branch =&gt; &lt;option key={branch}&gt;{branch}&lt;/option&gt;) | onChange event =&gt; setForm(current =&gt; ({ ...current, branch: event.target.value })) | isModalOpen · module === 'batches' |
| 325 | input | — | — | isModalOpen · module === 'batches' |
| 326 | input | Mon, Wed, Fri | onChange event =&gt; setForm(current =&gt; ({ ...current, schedule: event.target.value })) | isModalOpen · module === 'batches' |
| 326 | input | 10:00 AM–12:00 PM | onChange event =&gt; setForm(current =&gt; ({ ...current, classTiming: event.target.value })) | isModalOpen · module === 'batches' |
| 327 | select | students.filter(student =&gt; (!form.mainCourse \|\| standardizeAcademicCourse(student.mainCourse) === standardizeAcademicCourse(form.mainCourse)) && (!form.branch \|\| normalizeAcademicBranch(student.branch) = | onChange event =&gt; setForm(current =&gt; ({ ...current, studentIds: [...event.target.selectedOptions].map(option =&gt; option.value) })) | isModalOpen · module === 'batches' |
| 331 | select | Individual Batch | onChange event =&gt; setForm(current =&gt; ({ ...current, sessionType: event.target.value, trainingId: '', batchId: '' })) | isModalOpen · module === 'sessions' |
| 331 | DateInput | — | onChange event =&gt; setForm(current =&gt; ({ ...current, date: event.target.value })) | isModalOpen · module === 'sessions' |
| 332 | select | Select batch batches.map(batch =&gt; &lt;option key={batch.batchId} value={batch.batchId}&gt;{batch.batchName} · {batch.batchId}&lt;/option&gt;) | onChange event =&gt; setForm(current =&gt; ({ ...current, batchId: event.target.value })) | isModalOpen · module === 'sessions' · form.sessionType === 'Batch' |
| 332 | select | Select active training training.map(item =&gt; &lt;option key={item.trainingId} value={item.trainingId}&gt;{item.studentName} · {item.studentId} · {item.subCourse}&lt;/option&gt;) | onChange event =&gt; setForm(current =&gt; ({ ...current, trainingId: event.target.value })) | isModalOpen · module === 'sessions' · unless form.sessionType === 'Batch' |
| 333 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, startTime: event.target.value })) | isModalOpen · module === 'sessions' |
| 333 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, endTime: event.target.value })) | isModalOpen · module === 'sessions' |
| 334 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, topic: event.target.value })) | isModalOpen · module === 'sessions' |
| 335 | input | — | — | isModalOpen · module === 'sessions' |
| 335 | select | Not recorded Excellent Good Average Needs Improvement | onChange event =&gt; setForm(current =&gt; ({ ...current, comprehension: event.target.value })) | isModalOpen · module === 'sessions' |
| 336 | select | Present Absent Late Leave | onChange event =&gt; setAttendanceDraft(current =&gt; ({ ...current, [studentId]: event.target.value })) | isModalOpen · module === 'sessions' · sessionStudents.length &gt; 0 |
| 337 | textarea | — | onChange event =&gt; setForm(current =&gt; ({ ...current, remarks: event.target.value })) | isModalOpen · module === 'sessions' |
| 341 | select | Select an assigned learner students.map(student =&gt; &lt;option key={student.studentId} value={student.studentId}&gt;{student.studentName} · {student.studentId} · {student.branch}&lt;/option&gt;) | onChange event =&gt; { const record = training.find(item =&gt; item.studentId === event.target.value); setForm(current =&gt; ({ ...current, studentId: event.target.value, trainingId: record?.trainingId \|\| '' })); } | isModalOpen · module === 'diary' |
| 342 | select | Trainer Note Assignment Assessment Training Activity | onChange event =&gt; setForm(current =&gt; ({ ...current, eventType: event.target.value })) | isModalOpen · module === 'diary' |
| 342 | DateInput | — | onChange event =&gt; setForm(current =&gt; ({ ...current, date: event.target.value })) | isModalOpen · module === 'diary' |
| 343 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, title: event.target.value })) | isModalOpen · module === 'diary' |
| 344 | textarea | — | onChange event =&gt; setForm(current =&gt; ({ ...current, description: event.target.value })) | isModalOpen · module === 'diary' |
| 348 | select | Select course courseOptions.map(course =&gt; &lt;option key={course}&gt;{course}&lt;/option&gt;) | onChange event =&gt; setForm(current =&gt; ({ ...current, mainCourse: event.target.value, subCourse: '', courseDuration: '' })) | isModalOpen · module === 'topics' |
| 348 | select | Select branch branchOptions.map(branch =&gt; &lt;option key={branch}&gt;{branch}&lt;/option&gt;) | onChange event =&gt; setForm(current =&gt; ({ ...current, branch: event.target.value, subCourse: '', courseDuration: '' })) | isModalOpen · module === 'topics' |
| 349 | input | e.g. General track | onChange event =&gt; setForm(current =&gt; ({ ...current, subCourse: event.target.value })) | isModalOpen · module === 'topics' |
| 349 | input | e.g. 6 Months | onChange event =&gt; setForm(current =&gt; ({ ...current, courseDuration: event.target.value })) | isModalOpen · module === 'topics' |
| 350 | input | e.g. Foundations | onChange event =&gt; setForm(current =&gt; ({ ...current, module: event.target.value })) | isModalOpen · module === 'topics' |
| 350 | input | Next in sequence | onChange event =&gt; setForm(current =&gt; ({ ...current, sequence: event.target.value })) | isModalOpen · module === 'topics' |
| 351 | input | What will learners study? | onChange event =&gt; setForm(current =&gt; ({ ...current, topic: event.target.value })) | isModalOpen · module === 'topics' |
| 351 | input | Optional | onChange event =&gt; setForm(current =&gt; ({ ...current, plannedHours: event.target.value })) | isModalOpen · module === 'topics' |
| 354 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 354 | button | submitting ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} weight="bold" /&gt; Save record | Submit enclosing form | isModalOpen · Disabled when submitting |

### features/learning/Aptitude.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/Aptitude.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 136 | button | Back to Exams Hub | onClick () =&gt; window.location.href = '/exams' | — |
| 152 | button | Add Question | onClick openAddModal | activeTab === 'questions' && canManage && !isTrainer |
| 159 | button | Global Leaderboard | onClick () =&gt; setActiveTab('leaderboard') | — |
| 164 | button | Question Bank | onClick () =&gt; setActiveTab('questions') | !isTrainer |
| 171 | input | activeTab === 'questions' && !isTrainer ? "Search questions or categories..." : "Search student or branch..." | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 233 | button | View | onClick () =&gt; setViewQuestionModal(q) | activeTab === 'questions' && !isTrainer · unless loading · unless filteredQuestions.length === 0 |
| 238 | button | Edit | onClick () =&gt; openEditModal(q) | activeTab === 'questions' && !isTrainer · unless loading · unless filteredQuestions.length === 0 · canManage |
| 241 | button | Delete | onClick () =&gt; handleDeleteQuestion(q.id) | activeTab === 'questions' && !isTrainer · unless loading · unless filteredQuestions.length === 0 · canManage |
| 258 | div | Aptitude Details viewQuestionModal.question viewQuestionModal.optA viewQuestionModal.optB viewQuestionModal.optC viewQuestionModal.optD viewQuestionModal.explanation && &lt;div style={{ padding: '15px', backgro | onClick event =&gt; { if (event.target === event.currentTarget) setViewQuestionModal(null); } | viewQuestionModal |
| 262 | X | — | onClick () =&gt; setViewQuestionModal(null) | viewQuestionModal |
| 277 | div | isEditMode ? 'Edit Aptitude Question' : 'Add Aptitude Question' error && &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt;&lt;WarningCircle size={20} /&gt; {error}&lt;/div&gt; | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | isAddModalOpen |
| 281 | X | — | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 284 | form | Question ID Category Difficulty Question Text Option A Option B Option C Option D Correct Answer Explanation Cancel isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Chang | onSubmit handleSubmit | isAddModalOpen |
| 286 | input | id | — | isAddModalOpen |
| 289 | select | category | onChange handleInputChange | isAddModalOpen |
| 295 | select | level | onChange handleInputChange | isAddModalOpen |
| 300 | textarea | question | onChange handleInputChange | isAddModalOpen |
| 302 | input | optA | onChange handleInputChange | isAddModalOpen |
| 303 | input | optB | onChange handleInputChange | isAddModalOpen |
| 304 | input | optC | onChange handleInputChange | isAddModalOpen |
| 305 | input | optD | onChange handleInputChange | isAddModalOpen |
| 310 | select | correct | onChange handleInputChange | isAddModalOpen |
| 314 | input | explanation | onChange handleInputChange | isAddModalOpen |
| 317 | button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 318 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question') | Submit enclosing form | isAddModalOpen · Disabled when isSubmitting |

### features/learning/BrainGym.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/BrainGym.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 184 | GameSession | — | onExit exitGame · onResult recordResult · onNext () =&gt; { if (!circuit) { exitGame(); return; } const next = circuitIndex + 1; if (next &gt;= circuit.length) { setActiveGame(''); setCircuit(null); setNotice('Circuit complete. Your daily streak and XP have been updated.'); return; } setCi | activeGame |
| 191 | button | profile.lastCircuit === todayKey ? 'Circuit complete today' : 'Start today’s circuit' | onClick beginCircuit | unless activeGame · Disabled when profile.lastCircuit === todayKey |
| 201 | button | item.libraryIcon \|\| item.icon LEVEL level item.kind · item.pillar item.title item.description inCircuit ? 'In today’s circuit' : stats ? `${stats.plays} rounds · ${stats.wins} wins` : 'Ready when you are' | onClick () =&gt; playGame(item.id) | unless activeGame |
| 202 | button | News & Blog | onClick () =&gt; navigate('/career-hub') | unless activeGame |
| 219 | button | GamePal | onClick onExit | — |
| 221 | button | circuitTotal && circuitStep &lt; circuitTotal ? 'Next challenge' : 'Back to GamePal' | onClick onNext | result |
| 221 | GameEngine | — | onExit onExit | unless result |
| 241 | AdditionalMiniGame | — | onComplete (name, category, score, accuracy, duration) =&gt; finish({ score, accuracy, duration, won: Number(score) &gt; 0, message: `${name} complete · ${score} points · ${accuracy}% accuracy.`, }) · onExit onExit | — |
| 275 | form | Submit guess | onSubmit submit | — |
| 275 | input | Your category guess | onChange event =&gt; setGuess(event.target.value) | — |
| 275 | button | Submit guess | Submit enclosing form | — |
| 294 | button | word | onClick () =&gt; place(word) | — |
| 319 | button | `Row ${Math.floor(index / 6) + 1}, column ${index % 6 + 1}${mark === 2 ? ', crown' : mark === 1 ? ', excluded' : ''}` | onClick () =&gt; cycle(index) | — |
| 319 | button | Check crowns | onClick check | — |
| 337 | button | `Row ${r + 1}, column ${c + 1}, ${value === null ? 'blank' : value === 0 ? 'sun' : 'moon'}` | onClick () =&gt; cycle(r, c) | — |
| 337 | button | Check grid | onClick check | — |
| 356 | button | `Cell ${index + 1}${checkpoints[index] ? `, checkpoint ${checkpoints[index]}` : ''}` | onClick () =&gt; tap(index) | — |
| 356 | button | Reset path | onClick () =&gt; { setPath([pathOrder[0]]); setFeedback('Path reset. Start again at checkpoint 1.'); } | — |
| 380 | button | `Row ${r + 1}, column ${c + 1}, ${value \|\| 'blank'}` | onClick () =&gt; { if (fixed) return; if (selected?.[0] === r && selected?.[1] === c && value !== null) setValue(null); else setSelected([r, c]); } | — |
| 380 | button | value | onClick () =&gt; setValue(value) | — |
| 380 | button | Check solution | onClick check | — |
| 404 | button | `Board square ${index + 1}${piece !== null ? ', filled' : ', empty'}` | onClick () =&gt; place(index) | — |
| 404 | button | Patch index + 1 · direction === 'h' ? 'Horizontal' : 'Vertical' | onClick () =&gt; !placed[index] && setSelectedPiece(index) | Disabled when Boolean(placed[index]) |
| 404 | button | Undo | onClick () =&gt; remove(index) | placed[index] |
| 404 | button | Reset board | onClick () =&gt; { setPlaced({}); setSelectedPiece(0); setFeedback('Board cleared. Place eight fixed-orientation patches.'); } | — |
| 429 | button | completedWords.includes(word) ? &lt;&gt;{word} &lt;Check size={14} /&gt;&lt;/&gt; : word | onClick () =&gt; { setActiveWord(word); setTrace([]); setFeedback(`Trace ${word} one adjacent letter at a time.`); } | Disabled when completedWords.includes(word) |
| 429 | button | `Letter ${letter}${used.includes(index) ? ', already used' : ''}` | onClick () =&gt; activeWord && tap(index) | — |
| 429 | button | Clear current path | onClick () =&gt; { setTrace([]); setActiveWord(''); setFeedback('Choose an unused word to start a new path.'); } | — |
| 445 | button | `Tile ${index + 1}${pattern.includes(index) && stage === 'show' ? ', highlighted' : ''}` | onClick () =&gt; toggle(index) | Disabled when stage === 'show' |
| 445 | button | Check pattern | onClick check | stage === 'recall' |
| 459 | button | color.name | onClick () =&gt; answer(color.name) | — |
| 473 | button | True | onClick () =&gt; answer(true) | — |
| 473 | button | False | onClick () =&gt; answer(false) | — |
| 485 | button | Start comparisons | onClick () =&gt; setIndex(1) | index === 0 |
| 485 | button | Same | onClick () =&gt; answer(true) | unless index === 0 |
| 485 | button | Different | onClick () =&gt; answer(false) | unless index === 0 |
| 494 | button | choice | onClick () =&gt; answer(choice) | — |

### features/learning/Courses.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/Courses.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 142 | div | course subCount Programs | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform =  | viewLevel === 'main_courses' · unless loading |
| 166 | button | Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | viewLevel === 'sub_courses' |
| 174 | button | Add Program | onClick openAddModal | viewLevel === 'sub_courses' |
| 180 | input | Search programs... | onChange (e) =&gt; setSearchQuery(e.target.value) | viewLevel === 'sub_courses' |
| 219 | button | Delete Course | onClick () =&gt; handleDeleteCourse(sub) | viewLevel === 'sub_courses' · unless activeSubCourses.length === 0 |
| 239 | div | Add New Program error && ( &lt;div className="alert alert-error" style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}&gt; &lt;WarningCircle size={20} /&gt; {error} &lt;/div&gt; ) | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 244 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 253 | form | Select Parent Domain MAIN_COURSES.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;) Program / Sub-Course Title Cancel isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : 'Save Pro | onSubmit handleAddCourse | isModalOpen |
| 256 | select | mainCourse | onChange handleInputChange | isModalOpen |
| 263 | input | e.g. Certified Data Analyst | onChange handleInputChange | isModalOpen |
| 276 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 277 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : 'Save Program' | Submit enclosing form | isModalOpen · Disabled when isSubmitting |

### features/learning/ExamsHub.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/ExamsHub.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 30 | div | Technical Exams isTechnicalLead ? 'View branch technical exam results' : 'Domain specific tests' | onClick () =&gt; navigate(isTechnicalLead ? '/exams/technical?view=results' : '/exams/technical') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.s | — |
| 41 | div | Aptitude Exams Quant, Logical, Verbal | onClick () =&gt; navigate('/exams/aptitude') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.sty | !isTechnicalLead |
| 52 | div | Talentino Assessments Career readiness assessments | onClick () =&gt; navigate('/exams/talentino') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.st | !isTechnicalLead && !isRth |

### features/learning/StudyMaterials.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/StudyMaterials.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 286 | div | course View Programs | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } | !loading && !loadError && viewLevel === 'main_courses' · unless MAIN_COURSES.length === 0 |
| 302 | button | Back to Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | !loading && !loadError && viewLevel === 'sub_courses' · MAIN_COURSES.length &gt; 1 |
| 311 | div | subCourse | onClick () =&gt; { setSelectedSubCourse(subCourse); setViewLevel('materials'); } | !loading && !loadError && viewLevel === 'sub_courses' |
| 324 | button | Programs | onClick () =&gt; { setViewLevel('sub_courses'); setSelectedSubCourse(null); } | !loading && !loadError && viewLevel === 'materials' |
| 329 | button | Upload Material | onClick openAddModal | !loading && !loadError && viewLevel === 'materials' · canManage |
| 333 | input | Search by topic or title... | onChange (e) =&gt; setSearchQuery(e.target.value) | !loading && !loadError && viewLevel === 'materials' |
| 343 | button | View | onClick () =&gt; openMaterialPreview(mat) | !loading && !loadError && viewLevel === 'materials' · unless filteredMaterials.length === 0 |
| 344 | button | Edit | onClick () =&gt; openEditModal(mat) | !loading && !loadError && viewLevel === 'materials' · unless filteredMaterials.length === 0 · canManage |
| 344 | button | Delete | onClick () =&gt; handleDeleteMaterial(mat.id) | !loading && !loadError && viewLevel === 'materials' · unless filteredMaterials.length === 0 · canManage |
| 354 | div | String(selectedMaterial.fileType \|\| '').toLowerCase().includes('ppt') && &lt;span style={{ display: 'block', marginTop: '4px', color: '#94a3b8', fontSize: '.72rem' }}&gt;Use the slide arrows at the bottom of  | onContextMenu event =&gt; event.preventDefault() · onClick event =&gt; { if (event.target === event.currentTarget) closeMaterialPreview(); } | selectedMaterial |
| 356 | a | previewOpenLabel | previewOpenUrl | selectedMaterial · previewOpenUrl |
| 356 | button | Close preview | onClick closeMaterialPreview | selectedMaterial |
| 357 | div | previewLoading && &lt;div style={{ position: 'absolute', inset: 0, zIndex: 1, display: 'grid', placeItems: 'center', color: 'var(--accent-primary)' }}&gt;&lt;div style={{ textAlign: 'center' }}&gt;&lt;CircleNot | onContextMenu event =&gt; event.preventDefault() | selectedMaterial |
| 359 | a | previewOpenLabel | previewOpenUrl | selectedMaterial · previewError \|\| previewFrameFailed · previewOpenUrl |
| 360 | iframe | `${selectedMaterial.title} preview` | onError () =&gt; setPreviewFrameFailed(true) · onContextMenu event =&gt; event.preventDefault() | selectedMaterial · previewUrl && !previewError |
| 368 | div | isEditMode ? 'Edit Study Material' : 'Upload Study Material' error && &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt;&lt;WarningCircle size={20} /&gt; {error}&lt;/div&gt; | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 372 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 375 | form | Material ID Assigned Program Module / Topic Document Title File Type SharePoint / OneDrive Link PowerPoint previews use SharePoint’s embed view. Each viewer still needs Microsoft 365 permission to open the file | onSubmit handleSubmit | isModalOpen |
| 377 | input | id | — | isModalOpen |
| 378 | input | course | — | isModalOpen |
| 381 | input | Module 01 | onChange handleInputChange | isModalOpen |
| 382 | input | Title | onChange handleInputChange | isModalOpen |
| 385 | select | fileType | onChange handleInputChange | isModalOpen |
| 386 | input | https://... | onChange handleInputChange | isModalOpen |
| 389 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 390 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Publish Material') | Submit enclosing form | isModalOpen · Disabled when isSubmitting |

### features/learning/TalentinoExams.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/TalentinoExams.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 210 | button | Back to Exams Hub | onClick () =&gt; window.location.href = '/exams' | — |
| 231 | div | course Manage Exams | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } | viewLevel === 'main_courses' |
| 252 | button | Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | viewLevel === 'sub_courses' · isSuperAdmin \|\| MAIN_COURSES.length &gt; 1 |
| 272 | div | subCourse | onClick () =&gt; { setSelectedSubCourse(subCourse); setViewLevel('exam_dashboard'); } | viewLevel === 'sub_courses' · unless subCoursesList.length === 0 |
| 292 | button | Programs | onClick () =&gt; { setViewLevel('sub_courses'); setSelectedSubCourse(null); } | viewLevel === 'exam_dashboard' |
| 304 | button | Add Question | onClick openAddModal | viewLevel === 'exam_dashboard' · activeTab === 'questions' && canManage && !isTrainer |
| 312 | button | Question Bank | onClick () =&gt; setActiveTab('questions') | viewLevel === 'exam_dashboard' · !isTrainer |
| 319 | button | Student Results | onClick () =&gt; setActiveTab('results') | viewLevel === 'exam_dashboard' |
| 328 | input | activeTab === 'questions' ? "Search questions..." : "Search student name or roll..." | onChange (e) =&gt; setSearchQuery(e.target.value) | viewLevel === 'exam_dashboard' |
| 384 | button | View | onClick () =&gt; setViewQuestionModal(q) | viewLevel === 'exam_dashboard' · activeTab === 'questions' && !isTrainer · unless loading · unless filteredQuestions.length === 0 |
| 393 | button | Edit | onClick () =&gt; openEditModal(q) | viewLevel === 'exam_dashboard' · activeTab === 'questions' && !isTrainer · unless loading · unless filteredQuestions.length === 0 · canManage |
| 400 | button | Delete | onClick () =&gt; handleDeleteQuestion(q.id) | viewLevel === 'exam_dashboard' · activeTab === 'questions' && !isTrainer · unless loading · unless filteredQuestions.length === 0 · canManage |
| 466 | div | Question Details viewQuestionModal.question viewQuestionModal.optA viewQuestionModal.optB viewQuestionModal.optC viewQuestionModal.optD viewQuestionModal.explanation && ( &lt;div style={{ padding: '15px', backg | onClick event =&gt; { if (event.target === event.currentTarget) setViewQuestionModal(null); } | viewQuestionModal |
| 470 | X | — | onClick () =&gt; setViewQuestionModal(null) | viewQuestionModal |
| 494 | div | isEditMode ? 'Edit Exam Question' : 'Add Exam Question' error && ( &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt; &lt;WarningCircle size={20} /&gt; {error} &lt;/div&gt; ) | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | isAddModalOpen |
| 501 | X | — | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 510 | form | Question ID Assigned Program subCoursesList.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;) Question Text Option A Option B Option C Option D Correct Answer Explanation (Optional) Cancel isSubmi | onSubmit handleSubmit | isAddModalOpen |
| 514 | input | id | — | isAddModalOpen |
| 518 | select | course | onChange handleInputChange | isAddModalOpen |
| 526 | textarea | question | onChange handleInputChange | isAddModalOpen |
| 532 | input | optA | onChange handleInputChange | isAddModalOpen |
| 536 | input | optB | onChange handleInputChange | isAddModalOpen |
| 540 | input | optC | onChange handleInputChange | isAddModalOpen |
| 544 | input | optD | onChange handleInputChange | isAddModalOpen |
| 551 | select | correct | onChange handleInputChange | isAddModalOpen |
| 560 | input | explanation | onChange handleInputChange | isAddModalOpen |
| 565 | button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 566 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question') | Submit enclosing form | isAddModalOpen · Disabled when isSubmitting |

### features/learning/TechnicalExams.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/TechnicalExams.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 213 | button | Back to Exams Hub | onClick () =&gt; window.location.href = '/exams' | !isResultsOnly |
| 234 | div | course Manage Exams | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } | viewLevel === 'main_courses' |
| 255 | button | Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | viewLevel === 'sub_courses' · isSuperAdmin \|\| MAIN_COURSES.length &gt; 1 |
| 275 | div | subCourse | onClick () =&gt; { setSelectedSubCourse(subCourse); setViewLevel('exam_dashboard'); } | viewLevel === 'sub_courses' · unless subCoursesList.length === 0 |
| 295 | button | Programs | onClick () =&gt; { setViewLevel('sub_courses'); setSelectedSubCourse(null); } | viewLevel === 'exam_dashboard' |
| 307 | button | Add Question | onClick openAddModal | viewLevel === 'exam_dashboard' · activeTab === 'questions' && canManage && !isTrainer |
| 315 | button | Question Bank | onClick () =&gt; setActiveTab('questions') | viewLevel === 'exam_dashboard' · !isTrainer && !isResultsOnly |
| 322 | button | Student Results | onClick () =&gt; setActiveTab('results') | viewLevel === 'exam_dashboard' |
| 331 | input | activeTab === 'questions' ? "Search questions..." : "Search student name or roll..." | onChange (e) =&gt; setSearchQuery(e.target.value) | viewLevel === 'exam_dashboard' |
| 387 | button | View | onClick () =&gt; setViewQuestionModal(q) | viewLevel === 'exam_dashboard' · activeTab === 'questions' && !isTrainer && !isResultsOnly · unless loading · unless filteredQuestions.length === 0 |
| 396 | button | Edit | onClick () =&gt; openEditModal(q) | viewLevel === 'exam_dashboard' · activeTab === 'questions' && !isTrainer && !isResultsOnly · unless loading · unless filteredQuestions.length === 0 · canManage |
| 403 | button | Delete | onClick () =&gt; handleDeleteQuestion(q.id) | viewLevel === 'exam_dashboard' · activeTab === 'questions' && !isTrainer && !isResultsOnly · unless loading · unless filteredQuestions.length === 0 · canManage |
| 469 | div | Question Details viewQuestionModal.question viewQuestionModal.optA viewQuestionModal.optB viewQuestionModal.optC viewQuestionModal.optD viewQuestionModal.explanation && ( &lt;div style={{ padding: '15px', backg | onClick event =&gt; { if (event.target === event.currentTarget) setViewQuestionModal(null); } | viewQuestionModal |
| 473 | X | — | onClick () =&gt; setViewQuestionModal(null) | viewQuestionModal |
| 497 | div | isEditMode ? 'Edit Exam Question' : 'Add Exam Question' error && ( &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt; &lt;WarningCircle size={20} /&gt; {error} &lt;/div&gt; ) | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | isAddModalOpen |
| 504 | X | — | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 513 | form | Question ID Assigned Program subCoursesList.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;) Question Text Option A Option B Option C Option D Correct Answer Explanation (Optional) Cancel isSubmi | onSubmit handleSubmit | isAddModalOpen |
| 517 | input | id | — | isAddModalOpen |
| 521 | select | course | onChange handleInputChange | isAddModalOpen |
| 529 | textarea | question | onChange handleInputChange | isAddModalOpen |
| 535 | input | optA | onChange handleInputChange | isAddModalOpen |
| 539 | input | optB | onChange handleInputChange | isAddModalOpen |
| 543 | input | optC | onChange handleInputChange | isAddModalOpen |
| 547 | input | optD | onChange handleInputChange | isAddModalOpen |
| 554 | select | correct | onChange handleInputChange | isAddModalOpen |
| 563 | input | explanation | onChange handleInputChange | isAddModalOpen |
| 568 | button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 569 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question') | Submit enclosing form | isAddModalOpen · Disabled when isSubmitting |

### features/learning/TrainerLog.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/TrainerLog.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 106 | button | Submit Daily Log | onClick () =&gt; setIsAddModalOpen(true) | isTrainer |
| 116 | select | uniqueMonths.map(m =&gt; &lt;option key={m} value={m}&gt;{m === 'All' ? 'All Months' : m}&lt;/option&gt;) | onChange e =&gt; setMonthFilter(e.target.value) | isSuperAdmin |
| 119 | select | uniqueCourses.map(c =&gt; &lt;option key={c} value={c}&gt;{c === 'All' ? 'All Courses' : c}&lt;/option&gt;) | onChange e =&gt; setCourseFilter(e.target.value) | isSuperAdmin |
| 199 | button | Update | onClick () =&gt; { setSelectedLog(log); setTlForm({ resignations: log.resignations, vacancy: log.vacancy, tuv: log.tuv, mockTest: log.mockTest }); setIsEditModalOpen(true); } | unless loading · unless filteredLogs.length === 0 · isTL \|\| isSuperAdmin · isTL |
| 218 | div | Submit Daily Log | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | isAddModalOpen |
| 222 | X | — | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 224 | form | Total Students Present in Lab Absentees Any Feedbacks / Remarks Cancel isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Submit Log' | onSubmit handleAddSubmit | isAddModalOpen |
| 226 | input | — | onChange e =&gt; setAddForm({...addForm, studentCount: e.target.value}) | isAddModalOpen |
| 227 | input | — | onChange e =&gt; setAddForm({...addForm, present: e.target.value}) | isAddModalOpen |
| 228 | input | — | onChange e =&gt; setAddForm({...addForm, absentees: e.target.value}) | isAddModalOpen |
| 232 | textarea | — | onChange e =&gt; setAddForm({...addForm, feedbacks: e.target.value}) | isAddModalOpen |
| 235 | button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 236 | button | isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Submit Log' | Submit enclosing form | isAddModalOpen · Disabled when isSubmitting |
| 244 | div | Update TL Records | onClick event =&gt; { if (event.target === event.currentTarget) setIsEditModalOpen(false); } | isEditModalOpen |
| 248 | X | — | onClick () =&gt; setIsEditModalOpen(false) | isEditModalOpen |
| 250 | form | Staff Resignations Trainer Vacancy TUV Registration Mock Test Conducted Cancel isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Save TL Details' | onSubmit handleTlSubmit | isEditModalOpen |
| 252 | input | — | onChange e =&gt; setTlForm({...tlForm, resignations: e.target.value}) | isEditModalOpen |
| 253 | input | — | onChange e =&gt; setTlForm({...tlForm, vacancy: e.target.value}) | isEditModalOpen |
| 256 | input | — | onChange e =&gt; setTlForm({...tlForm, tuv: e.target.value}) | isEditModalOpen |
| 257 | input | — | onChange e =&gt; setTlForm({...tlForm, mockTest: e.target.value}) | isEditModalOpen |
| 260 | button | Cancel | onClick () =&gt; setIsEditModalOpen(false) | isEditModalOpen |
| 261 | button | isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Save TL Details' | Submit enclosing form | isEditModalOpen · Disabled when isSubmitting |

### features/learning/TrainerPortalShell.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/TrainerPortalShell.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 55 | button | Sign out | onClick logout | — |
| 62 | button | Scroll tools left | onClick () =&gt; sliderRef.current?.scrollBy({ left: -360, behavior: 'smooth' }) | — |
| 62 | button | Scroll tools right | onClick () =&gt; sliderRef.current?.scrollBy({ left: 360, behavior: 'smooth' }) | — |
| 69 | button | tab.name String(index + 1).padStart(2, '0') | onClick () =&gt; navigate(tab.path) | — |

### features/learning/extra-games/AdditionalMiniGames.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/extra-games/AdditionalMiniGames.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 9 | button | Exit game | onClick onExit | — |
| 14 | button | children | onClick onClick | Disabled when disabled |
| 39 | Frame | ROUND sequence.length Watch, then repeat. message pads.map((color, index) =&gt; &lt;button key={color} type="button" style={{ '--pad-color': color }} className={lit === index ? 'lit' : ''} aria-label={`Simon pa | onExit onExit | — |
| 39 | button | `Simon pad ${index + 1}` | onClick () =&gt; choose(index) | Disabled when state !== 'input' |
| 39 | ResultButton | Back to GamePal | onClick () =&gt; onExit() | state === 'over' |
| 47 | Frame | Array.from({ length: 9 }, (_, index) =&gt; &lt;button key={index} type="button" className={active === index ? 'mole-active' : ''} onClick={() =&gt; hit(index)} aria-label={active === index ? 'Mole' : 'Empty hol | onExit onExit | — |
| 47 | button | active === index ? 'Mole' : 'Empty hole' | onClick () =&gt; hit(index) | — |
| 55 | Frame | cookies.toLocaleString() cookies Production: producers[0] + producers[1] * 5 per second · perClick per click 🍪 Build the biggest cookie balance before the minute ends. | onExit onExit | — |
| 55 | button | Bake a cookie | onClick () =&gt; setCookies((value) =&gt; value + perClick) | — |
| 55 | button | Grandma · producers[0] · Cost Math.ceil(25 * 1.15 ** producers[0]) | onClick () =&gt; buy(0) | Disabled when cookies &lt; Math.ceil(25 * 1.15 ** producers[0]) |
| 55 | button | Factory · producers[1] · Cost Math.ceil(120 * 1.15 ** producers[1]) | onClick () =&gt; buy(1) | Disabled when cookies &lt; Math.ceil(120 * 1.15 ** producers[1]) |
| 55 | button | Upgrade click · clickCost | onClick () =&gt; {if(cookies&gt;=clickCost){setCookies((value)=&gt;value-clickCost);setPerClick((value)=&gt;value+1);}} | Disabled when cookies &lt; clickCost |
| 62 | Frame | Find the secret number Seven guesses · tries remaining Guess message history.map((item, index) =&gt; &lt;li key={index}&gt;{item.value} · {item.hint}&lt;/li&gt;) | onExit onExit | — |
| 62 | form | Guess | onSubmit submit | — |
| 62 | input | 1–100 | onChange (event) =&gt; setGuess(event.target.value) | Disabled when isDone |
| 70 | Frame | board.map((color, index) =&gt; &lt;span key={index} style={{ background: floodColors[color] }} /&gt;) floodColors.map((color, index) =&gt; &lt;button key={color} style={{ background: color }} onClick={() =&gt;  | onExit onExit | — |
| 70 | button | `Flood with color ${index + 1}` | onClick () =&gt; fill(index) | — |
| 78 | Frame | Find every pair moves turns · matched.length / 2 /8 pairs cards.map((face, index) =&gt; &lt;button type="button" key={index} className={open.includes(index) \|\| matched.includes(index) ? 'revealed' : ''} onCli | onExit onExit | — |
| 78 | button | Memory card | onClick () =&gt; flip(index) | — |
| 88 | Frame | board.map((mark, index) =&gt; &lt;button type="button" key={index} onClick={() =&gt; move(index)} disabled={Boolean(mark) \|\| finished \|\| (mode === 'robot' && turn !== 'X')}&gt;{mark}&lt;/button&gt;) finishe | onExit onExit | — |
| 88 | button | vs Robot | onClick () =&gt; reset('robot') | — |
| 88 | button | 2 Players | onClick () =&gt; reset('friends') | — |
| 88 | button | mark | onClick () =&gt; move(index) | Disabled when Boolean(mark) \|\| finished \|\| (mode === 'robot' && turn !== 'X') |
| 88 | ResultButton | Rematch | onClick () =&gt; reset() | finished |
| 95 | Frame | Rock, Paper, Scissors message · Round Math.min(5, rounds.length + 1) of 5 choice !== null && rounds.length &gt; 0 && &lt;div className="added-versus"&gt;&lt;span&gt;You: {options[rounds[rounds.length - 1].user] | onExit onExit | — |
| 95 | button | item | onClick () =&gt; play(index) | Disabled when rounds.length &gt;= 5 |
| 95 | ResultButton | Play again | onClick () =&gt; { setRounds([]); setMessage('Choose your first hand.'); start.current = Date.now(); } | rounds.length === 5 |
| 101 | Frame | Roll three dice You · hero HP Opponent · enemy HP roll && &lt;p className="arcade-feedback"&gt;Your {roll.playerDice.join(' + ')} = {roll.playerDamage} damage · Opponent {roll.enemyDice.join(' + ')} = {roll.ene | onExit onExit | — |
| 101 | ResultButton | 🎲 Roll Dice | onClick battle | Disabled when finished |
| 109 | Frame | Coin Flipper Tycoon Wallet: wallet · Luck upgrade: level luck · message flip === 'Heads' ? '🙂' : flip === 'Tails' ? '⭐' : '🪙' Wager Call Heads Call Tails Luck upgrade · 100 + luck * 100 | onExit onExit | — |
| 109 | input | — | onChange (event) =&gt; setBet(event.target.value) | — |
| 109 | button | Call Heads | onClick () =&gt; wager('Heads') | — |
| 109 | button | Call Tails | onClick () =&gt; wager('Tails') | — |
| 109 | button | Luck upgrade · 100 + luck * 100 | onClick upgrade | Disabled when wallet &lt; 100 + luck * 100 |
| 115 | Frame | Switch every light off Each tap toggles that tile and its neighbors. board.map((on, index) =&gt; &lt;button key={index} className={on ? 'on' : ''} onClick={() =&gt; click(index)} aria-label={on ? 'Light on' : ' | onExit onExit | — |
| 115 | button | on ? 'Light on' : 'Light off' | onClick () =&gt; click(index) | — |
| 121 | Frame | Move every disc to the right peg Never place a larger disc on a smaller disc. Select a peg, then another. pegs.map((peg, index) =&gt; &lt;button key={index} onClick={() =&gt; move(index)} className={selected == | onExit onExit | — |
| 121 | button | peg.map((disk) =&gt; &lt;i key={disk} style={{ width: `${disk * 28}%` }}&gt;{disk}&lt;/i&gt;) Peg index + 1 | onClick () =&gt; move(index) | — |
| 128 | Frame | Break the four-color code message · tries guesses left row.map((color, index) =&gt; &lt;button key={index} style={{ background: colors[color] }} onClick={() =&gt; setRow((old) =&gt; old.map((value, i) =&gt; i = | onExit onExit | — |
| 128 | button | `Change pin ${index + 1}` | onClick () =&gt; setRow((old) =&gt; old.map((value, i) =&gt; i === index ? (value + 1) % colors.length : value)) | — |
| 128 | ResultButton | Submit code | onClick submit | Disabled when over |
| 135 | Frame | Order the numbered tiles Tap a tile beside the empty square. moves moves. tiles.map((tile, index) =&gt; &lt;button key={index} disabled={!tile} onClick={() =&gt; click(index)}&gt;{tile \|\| ''}&lt;/button&gt;) | onExit onExit | — |
| 135 | button | tile \|\| '' | onClick () =&gt; click(index) | Disabled when !tile |
| 143 | Frame | Type the approaching word target Clear word score words cleared | onExit onExit | — |
| 143 | form | Clear word | onSubmit submit | — |
| 143 | input | Type the word | onChange (event) =&gt; setText(event.target.value) | — |
| 151 | Frame | Find the exit Move with arrows, WASD, or the touch pad. Exit is the green square. layout.flatMap((line,y)=&gt;line.split('').map((wall,x)=&gt;&lt;span key={`${x}-${y}`} className={line[x]==='1'?'wall':''}&gt;{p | onExit onExit | — |
| 151 | button | ↑ | onClick ()=&gt;move(0,-1) | — |
| 151 | button | ← | onClick ()=&gt;move(-1,0) | — |
| 151 | button | ↓ | onClick ()=&gt;move(0,1) | — |
| 151 | button | → | onClick ()=&gt;move(1,0) | — |
| 158 | Frame | game.mode === 'duck-hunt' ? 'Aim at the target' : game.mode === 'fruit-ninja' ? 'Slice the target' : 'Tap the moving target' game.mode === 'fruit-ninja' ? '🍉' : game.mode === 'duck-hunt' ? '🦆' : game.mode === | onExit onExit | — |
| 158 | button | Hit target | onClick hit | — |
| 166 | Frame | game.name game.summary game.mode==='geometry'\|\|game.mode==='platformer'?'Jump over each incoming hazard.':game.mode==='helix'?'Rotate around the tower and find each gap.':game.mode==='hex-dodger'?'Rotate thro | onExit onExit | — |
| 166 | button | position===index?'◆':hazard===index?'✹':'' | onClick ()=&gt;move(index-position) | — |
| 166 | button | ← Move | onClick ()=&gt;move(-1) | — |
| 166 | button | Move → | onClick ()=&gt;move(1) | — |
| 173 | Frame | game.name Jump when a spike reaches the track. Survive and build distance. 🟦 ▲ Distance score · Lives lives Jump · Space / ↑ Touch to jump | onExit onExit | — |
| 173 | button | Jump · Space / ↑ | onClick jump | — |
| 173 | button | Touch to jump | onClick jump | — |
| 181 | Frame | Reach three safe lily pads Hop through traffic and cross the moving logs. Cars reset you; water costs a life. Array.from({length:30},(_,index)=&gt;{const x=index%5,y=Math.floor(index/5);const isFrog=frog.x===x& | onExit onExit | — |
| 181 | button | ↑ Hop | onClick ()=&gt;hop(0,-1) | — |
| 181 | button | ← | onClick ()=&gt;hop(-1,0) | — |
| 181 | button | ↓ | onClick ()=&gt;hop(0,1) | — |
| 181 | button | → | onClick ()=&gt;hop(1,0) | — |
| 188 | Frame | game.name prompt.question prompt.options.map((option,index)=&gt;&lt;button key={`${option}-${index}`} onClick={()=&gt;answer(option)}&gt;{option}&lt;/button&gt;) Correct answers: score · a miss costs two second | onExit onExit | — |
| 188 | button | option | onClick ()=&gt;answer(option) | — |
| 204 | Frame | Find the four hidden words Tap the letters in order across a row. grid.map((letter,index)=&gt;&lt;button key={index} className={selection.includes(index)?'selected':''} onClick={()=&gt;pick(index)}&gt;{letter}& | onExit onExit | — |
| 204 | button | letter | onClick ()=&gt;pick(index) | — |
| 211 | Frame | Return the ball You playerScore · Robot cpuScore Drag your paddle, or use W/S and the arrow keys. First to five points wins. | onExit onExit | — |
| 211 | div | — | onPointerMove (event)=&gt;{const rect=event.currentTarget.getBoundingClientRect();setPaddle((event.clientY-rect.top)/rect.height*100);} | — |
| 218 | Frame | WAIT FOR THE GREEN SIGNAL phase === 'wait' ? 'Wait…' : phase === 'ready' ? 'TAP NOW!' : phase === 'false-start' ? 'Too early!' : `${reaction} ms` phase === 'false-start' ? 'False start recorded. Start another r | onExit onExit | — |
| 218 | button | phase === 'wait' ? 'Wait…' : phase === 'ready' ? 'TAP NOW!' : phase === 'false-start' ? 'Too early!' : `${reaction} ms` | onClick press | — |
| 224 | Frame | cells.map((value,index)=&gt;&lt;span key={index} className={value&lt;0?'empty':''} style={{'--bubble':palette[value]}} /&gt;) Choose a column below to launch Array.from({length:8},(_,column)=&gt;&lt;button key= | onExit onExit | — |
| 224 | button | `Shoot column ${column+1}` | onClick ()=&gt;shoot(column) | Disabled when done |
| 224 | ResultButton | Return to GamePal | onClick onExit | done |
| 230 | Frame | Tap the dark tile message [0,1,2,3].map((index)=&gt;&lt;button key={index} onClick={()=&gt;tap(index)} className={index===lane?'dark-tile':index===(lane+2)%4?'red-tile':''}&gt;{index===lane?'◆':index===(lane+2) | onExit onExit | — |
| 230 | button | index===lane?'◆':index===(lane+2)%4?'×':'' | onClick ()=&gt;tap(index) | — |
| 237 | Frame | Stack the moving slabs Time each drop. A narrow overlap ends the tower. Height · drops slabs · Width · Math.round(width) % Drop slab done&&&lt;ResultButton onClick={onExit}&gt;Save score and exit&lt;/ResultButt | onExit onExit | — |
| 237 | ResultButton | Drop slab | onClick drop | Disabled when done |
| 237 | ResultButton | Save score and exit | onClick onExit | done |
| 245 | Frame | Catch the falling fruit Move the basket under the falling fruit. Three misses end the run. [0,1,2,3,4].map((index)=&gt;&lt;div key={index}&gt;{fruit===index&&&lt;span className="falling-fruit"&gt;🍎&lt;/span&gt | onExit onExit | — |
| 245 | button | ← Left | onClick ()=&gt;move(-1) | — |
| 245 | button | Right → | onClick ()=&gt;move(1) | — |
| 251 | Frame | Hit the range target Target · distance m · message 🎯 Angle · angle ° Power · power m/s Fire shell · 8-shots left Direct hits · hits / 8 | onExit onExit | — |
| 251 | input | — | onChange (event)=&gt;setAngle(Number(event.target.value)) | — |
| 251 | input | — | onChange (event)=&gt;setPower(Number(event.target.value)) | — |
| 251 | ResultButton | Fire shell · 8-shots left | onClick fire | — |
| 257 | Frame | Drop a chip through the pegs Choose your release lane. Center bins are safe; outer bins pay more. Array.from({length:7},(_,row)=&gt;&lt;div key={row}&gt;{Array.from({length:7},(_,col)=&gt;&lt;i key={col} classN | onExit onExit | — |
| 257 | button | `Drop at lane ${lane+1}` | onClick ()=&gt;drop(lane) | Disabled when busy\|\|drops&gt;=5 |
| 264 | Frame | Match the tones Tap two tiles to hear their notes. Find six matching pairs. cards.map((tone,index)=&gt;&lt;button key={index} className={open.includes(index)\|\|matched.includes(index)?'revealed':''} onClick={( | onExit onExit | — |
| 264 | button | open.includes(index)\|\|matched.includes(index)?`${Math.round(tone)} Hz`:'♪' | onClick ()=&gt;reveal(index) | — |
| 271 | Frame | Time the shot message Shoot · 10-shots left made baskets · shots shots | onExit onExit | — |
| 271 | ResultButton | Shoot · 10-shots left | onClick shoot | Disabled when shots&gt;=10 |
| 277 | Frame | Clear the alien fleet message · Lives lives Array.from({length:5},(_,row)=&gt;&lt;div key={row}&gt;{Array.from({length:5},(_,col)=&gt;{const alien=aliens.find((item)=&gt;item.row===row&&item.col===col);return & | onExit onExit | — |
| 277 | button | col===column?'▲':'·' | onClick ()=&gt;setColumn(col) | — |
| 277 | button | ← Move | onClick ()=&gt;setColumn((value)=&gt;Math.max(0,value-1)) | — |
| 277 | button | Fire · Space | onClick fire | — |
| 277 | button | Move → | onClick ()=&gt;setColumn((value)=&gt;Math.min(4,value+1)) | — |
| 284 | Frame | Land gently on the pad Keep speed low, angle near zero, and stay over the pad. 🚀 Vertical speed · Math.max(0,speed).toFixed(1) m/s · Fuel · fuel % ◀ Tilt left ▲ Thrust Tilt right ▶ status==='descend'?'Use shor | onExit onExit | — |
| 284 | button | ◀ Tilt left | onClick ()=&gt;tilt(-10) | — |
| 284 | button | ▲ Thrust | onClick thrust | — |
| 284 | button | Tilt right ▶ | onClick ()=&gt;tilt(10) | — |
| 291 | Frame | Park in the highlighted bay Drive through the lot without bumping parked cars. Array.from({length:36},(_,index)=&gt;&lt;span key={index} className={`${walls.has(index)?'parked':''} ${index===5?'parking-goal':'' | onExit onExit | — |
| 291 | button | ↑ | onClick ()=&gt;move(0,-1) | — |
| 291 | button | ← | onClick ()=&gt;move(-1,0) | — |
| 291 | button | ↓ | onClick ()=&gt;move(0,1) | — |
| 291 | button | → | onClick ()=&gt;move(1,0) | — |
| 298 | Frame | Hold out against the wave Move with the pad. Fire at a nearby zombie. Health · health Array.from({length:25},(_,index)=&gt;&lt;span key={index}&gt;{player===index?'🧍':zombies.includes(index)?'🧟':''}&lt;/span& | onExit onExit | — |
| 298 | button | ↑ | onClick ()=&gt;step(0,-1) | — |
| 298 | button | ← | onClick ()=&gt;step(-1,0) | — |
| 298 | button | ↓ | onClick ()=&gt;step(0,1) | — |
| 298 | button | → | onClick ()=&gt;step(1,0) | — |
| 298 | button | Fire | onClick fire | — |
| 305 | Frame | Place defenses on enemy lanes Select a lane to build a tower (costs one base energy). Towers fire automatically. [0,1,2,3,4].map((lane)=&gt;&lt;button key={lane} onClick={()=&gt;build(lane)} className={towers[l | onExit onExit | — |
| 305 | button | Lane lane+1 towers[lane]?'🏰':'＋' enemies.filter((enemy)=&gt;enemy.lane===lane).map((enemy)=&gt;&lt;b key={enemy.id} style={{left:`${enemy.step*12}%`}}&gt;👾&lt;/b&gt;) | onClick ()=&gt;build(lane) | — |
| 312 | Frame | Keep the ball in play ● ✦ ✦ ✦ message · score targets · lives balls Left flipper · A Right flipper · L | onExit onExit | — |
| 312 | button | Left flipper · A | onClick ()=&gt;flip('left') | — |
| 312 | button | Right flipper · L | onClick ()=&gt;flip('right') | — |
| 321 | Frame | Clear the asteroid field Turn, move, and fire along your ship’s heading. Lives · lives Array.from({length:49},(_,index)=&gt;{const x=index%7,y=Math.floor(index/7);return &lt;span key={index}&gt;{ship.x===x&&shi | onExit onExit | — |
| 321 | button | ↶ Turn | onClick ()=&gt;turn(-1) | — |
| 321 | button | ↑ Thrust | onClick ()=&gt;move(0,-1) | — |
| 321 | button | Fire · Space | onClick fire | — |
| 321 | button | Turn ↷ | onClick ()=&gt;turn(1) | — |
| 337 | Frame | Complete rows to keep the stack low lines rows cleared · use arrows to move and rotate. board.map((filled,index)=&gt;&lt;span key={index} className={filled\|\|occupied.has(index)?'filled':''}/&gt;) ← Rotate ↻ ↓ | onExit onExit | — |
| 337 | button | ← | onClick ()=&gt;act('left') | Disabled when ended |
| 337 | button | Rotate ↻ | onClick ()=&gt;act('rotate') | Disabled when ended |
| 337 | button | ↓ | onClick ()=&gt;act('down') | Disabled when ended |
| 337 | button | → | onClick ()=&gt;act('right') | Disabled when ended |
| 337 | button | Drop | onClick ()=&gt;act('drop') | Disabled when ended |
| 337 | ResultButton | Save result | onClick onExit | ended |
| 406 | Frame | Capture the other side winner ? `${winner} wins!` : `${turn === 'b' ? 'Player 1 · Black' : 'Player 2 · Red'} to move. Capture jumps are required whenever available.` board.map((piece, index) =&gt; &lt;button ty | onExit onExit | — |
| 406 | button | `${piece ? `${piece.toLowerCase() === 'b' ? 'Black' : 'Red'}${piece === piece.toUpperCase() ? ' king' : ''}` : 'Empty'} square ${index + 1}` | onClick () =&gt; play(index) | — |
| 411 | Frame | Draw one loop around the center clue Toggle edges to satisfy the number of edges around each cell. moves moves | onExit onExit | — |
| 411 | LoopPuzzle | — | onComplete onComplete · onMove () =&gt; setMoves((value) =&gt; value + 1) | — |
| 418 | button | Toggle top edge | onClick ()=&gt;toggle('h',row*3+col) | — |
| 418 | button | Toggle right edge | onClick ()=&gt;toggle('v',row*4+col+1) | — |
| 418 | button | Toggle bottom edge | onClick ()=&gt;toggle('h',(row+1)*3+col) | — |
| 418 | button | Toggle left edge | onClick ()=&gt;toggle('v',row*4+col) | — |
| 418 | ResultButton | Check loop | onClick verify | — |
| 424 | Frame | Fill the mini crossword Enter one answer for each clue. Use the crossing letters to check spelling. clues.map((clue,index)=&gt;&lt;label key={clue.answer}&gt;&lt;span&gt;&lt;b&gt;{index+1}.&lt;/b&gt; {clue.hint | onExit onExit | — |
| 424 | form | clues.map((clue,index)=&gt;&lt;label key={clue.answer}&gt;&lt;span&gt;&lt;b&gt;{index+1}.&lt;/b&gt; {clue.hint}&lt;/span&gt;&lt;input value={answers[index]} onChange={(event)=&gt;setAnswers((old)=&gt;old.map((v | onSubmit submit | — |
| 424 | input | — | onChange (event)=&gt;setAnswers((old)=&gt;old.map((value,i)=&gt;i===index?event.target.value:value)) | Disabled when submitted |
| 430 | Frame | Curve a shot into orbit message ⚪ ◎ Launch angle · angle ° Power · power Take shot · 5-shots left | onExit onExit | — |
| 430 | input | — | onChange (event)=&gt;setAngle(Number(event.target.value)) | — |
| 430 | input | — | onChange (event)=&gt;setPower(Number(event.target.value)) | — |
| 430 | ResultButton | Take shot · 5-shots left | onClick launch | — |
| 436 | Frame | Search the letter grid Tap a row containing one of the listed words, forward or backward. grid.map((letter,index)=&gt;&lt;button key={index} onClick={()=&gt;pick(index)}&gt;{letter}&lt;/button&gt;) list.map((it | onExit onExit | — |
| 436 | button | letter | onClick ()=&gt;pick(index) | — |
| 441 | GuessNumber | — | onComplete onComplete · onExit onExit | — |
| 442 | Flood | — | onComplete onComplete · onExit onExit | — |
| 443 | MemoryMatch | — | onComplete onComplete · onExit onExit | — |
| 444 | TicTacToe | — | onComplete onComplete · onExit onExit | — |
| 445 | Rps | — | onComplete onComplete · onExit onExit | — |
| 446 | DiceBattle | — | onComplete onComplete · onExit onExit | — |
| 447 | CoinTycoon | — | onComplete onComplete · onExit onExit | — |
| 448 | LightsOut | — | onComplete onComplete · onExit onExit | — |
| 449 | Hanoi | — | onComplete onComplete · onExit onExit | — |
| 450 | GuessCode | — | onComplete onComplete · onExit onExit | — |
| 451 | SlidingPuzzle | — | onComplete onComplete · onExit onExit | — |
| 452 | WordSearch | — | onComplete onComplete · onExit onExit | — |
| 453 | Maze | — | onComplete onComplete · onExit onExit | — |
| 454 | TypingRace | — | onComplete onComplete · onExit onExit | — |
| 455 | Pong | — | onComplete onComplete · onExit onExit | — |
| 456 | Whack | — | onComplete onComplete · onExit onExit | — |
| 457 | CookieClicker | — | onComplete onComplete · onExit onExit | — |
| 458 | Simon | — | onComplete onComplete · onExit onExit | — |
| 459 | QuickDraw | — | onComplete onComplete · onExit onExit | — |
| 460 | BubbleShooter | — | onComplete onComplete · onExit onExit | — |
| 461 | PianoTiles | — | onComplete onComplete · onExit onExit | — |
| 462 | StackTower | — | onComplete onComplete · onExit onExit | — |
| 463 | FruitCatcher | — | onComplete onComplete · onExit onExit | — |
| 464 | Artillery | — | onComplete onComplete · onExit onExit | — |
| 465 | Asteroids | — | onComplete onComplete · onExit onExit | — |
| 466 | SpaceInvaders | — | onComplete onComplete · onExit onExit | — |
| 467 | LunarLander | — | onComplete onComplete · onExit onExit | — |
| 468 | Parking | — | onComplete onComplete · onExit onExit | — |
| 469 | Tetris | — | onComplete onComplete · onExit onExit | — |
| 470 | Pinball | — | onComplete onComplete · onExit onExit | — |
| 471 | TowerDefense | — | onComplete onComplete · onExit onExit | — |
| 472 | ZombieRun | — | onComplete onComplete · onExit onExit | — |
| 473 | Pong | — | onComplete onComplete · onExit onExit | — |
| 474 | SoundMatcher | — | onComplete onComplete · onExit onExit | — |
| 475 | HoopShot | — | onComplete onComplete · onExit onExit | — |
| 476 | Checkers | — | onComplete onComplete · onExit onExit | — |
| 477 | SmallBoard | — | onComplete onComplete · onExit onExit | — |
| 478 | DailyCrossword | — | onComplete onComplete · onExit onExit | — |
| 479 | OrbitGolf | — | onComplete onComplete · onExit onExit | — |
| 480 | GameScavenger | — | onComplete onComplete · onExit onExit | — |
| 481 | Plinko | — | onComplete onComplete · onExit onExit | — |
| 482 | TimedPrompt | — | onComplete onComplete · onExit onExit | — |
| 483 | TargetChallenge | — | onComplete onComplete · onExit onExit | — |
| 484 | JumpRunner | — | onComplete onComplete · onExit onExit | — |
| 485 | FroggerRun | — | onComplete onComplete · onExit onExit | — |
| 486 | GenericDirectionChallenge | — | onComplete onComplete · onExit onExit | — |
| 487 | TargetChallenge | — | onComplete onComplete · onExit onExit | — |
| 492 | GenericGame | — | onComplete onComplete · onExit onExit | — |

### features/media/MediaCategories.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaCategories.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 62 | button | Add Category | onClick () =&gt; setIsModalOpen(true) | — |
| 72 | button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } | unless loading · error |
| 94 | div | New Design Type submitting ? 'Saving...' : 'Save Category' | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 98 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 100 | form | Master Category Placement Social Media Event Campus Activity Company / Client Other Specific Design Type Name submitting ? 'Saving...' : 'Save Category' | onSubmit handleAddCategory | isModalOpen |
| 103 | select | Placement Social Media Event Campus Activity Company / Client Other | onChange e =&gt; setForm({...form, category: e.target.value}) | isModalOpen |
| 114 | input | e.g., Instagram Reel, Workshop Poster... | onChange e =&gt; setForm({...form, designType: e.target.value}) | isModalOpen |
| 116 | button | submitting ? 'Saving...' : 'Save Category' | Submit enclosing form | isModalOpen · Disabled when submitting |

### features/media/MediaFiles.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaFiles.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 43 | button | Retry | onClick () =&gt; window.location.reload() | unless loading · error |
| 78 | a | Preview File | f.link | unless loading · unless error |

### features/media/MediaLogs.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaLogs.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 38 | button | Retry | onClick () =&gt; window.location.reload() | unless loading · error |

### features/media/MediaPortalShell.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaPortalShell.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 57 | button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | mobileNavOpen |
| 62 | button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | — |
| 76 | NavLink | label | to | — |
| 85 | button | Main portal | onClick () =&gt; navigate(isAdmin ? '/dashboard' : '/career-hub') | — |
| 86 | button | Sign out | onClick signOut | — |
| 92 | button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |

### features/media/MediaPreview.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaPreview.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 54 | button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } | unless loading · error |
| 89 | a | View Original File | t.session2File | unless loading · unless error · unless completedTasks.length === 0 |

### features/media/MediaSettings.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaSettings.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 51 | button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } | unless loading · error |
| 62 | button | syncing ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;ArrowsClockwise size={20} weight="bold" /&gt; syncing ? 'Scanning Placement Database...' : 'Run Full Legacy Sync' | onClick handleSyncExisting | unless loading · unless error · Disabled when syncing |

### features/media/MediaSocial.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaSocial.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 46 | button | Retry | onClick () =&gt; window.location.reload() | unless loading · error |
| 72 | a | View Live Post | s.link | unless loading · unless error · s.link |

### features/media/MediaTasks.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaTasks.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 111 | button | Active Board | onClick () =&gt; setActiveTaskTab('Pending') | — |
| 112 | button | Archived | onClick () =&gt; setActiveTaskTab('Completed') | — |
| 114 | button | Create Custom Task | onClick () =&gt; setIsNewTaskOpen(true) | — |
| 126 | button | Retry | onClick () =&gt; { setLoading(true); fetchTasks(); } | unless loading · loadError |
| 135 | div | task.profilePhoto ? &lt;img src={getDriveImage(task.profilePhoto)} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /&gt; : &lt;div style={{ width: '100%', height: '100%', display: 'f | onClick () =&gt; { setSelectedTask(task); setSessionForm({ sessionLevel: task.session1File ? 'Session 2' : 'Session 1', status: task.session1File ? 'Review' : 'In Progress', file: null }); setNotice(null); setIsWorkspaceOpen(true); } | unless loading · unless loadError · unless displayTasks.length === 0 |
| 162 | div | Create Custom Task uploading ? 'Creating Task...' : 'Push to Queue' | onClick event =&gt; { if (event.target === event.currentTarget) setIsNewTaskOpen(false); } | isNewTaskOpen |
| 166 | X | — | onClick () =&gt; setIsNewTaskOpen(false) | isNewTaskOpen |
| 168 | form | Category Specific Design Type categories.filter(c =&gt; c.category === newTaskForm.designCategory).map((c, i) =&gt; ( &lt;option key={i} value={c.designType}&gt;{c.designType}&lt;/option&gt; )) Subject / Event  | onSubmit handleCreateTask | isNewTaskOpen |
| 172 | select | Social Media Event Campus Activity Company / Client Other | onChange e =&gt; setNewTaskForm({...newTaskForm, designCategory: e.target.value}) | isNewTaskOpen |
| 182 | select | Select Type... categories.filter(c =&gt; c.category === newTaskForm.designCategory).map((c, i) =&gt; ( &lt;option key={i} value={c.designType}&gt;{c.designType}&lt;/option&gt; )) Custom Graphic (Type below) | onChange e =&gt; setNewTaskForm({...newTaskForm, designType: e.target.value}) | isNewTaskOpen |
| 195 | input | e.g., Talentino Workshop | onChange e =&gt; setNewTaskForm({...newTaskForm, studentName: e.target.value}) | isNewTaskOpen |
| 199 | input | e.g., IPCS Bangalore | onChange e =&gt; setNewTaskForm({...newTaskForm, company: e.target.value}) | isNewTaskOpen |
| 205 | textarea | Provide specific instructions for the designer... | onChange e =&gt; setNewTaskForm({...newTaskForm, remarks: e.target.value}) | isNewTaskOpen |
| 208 | button | uploading ? 'Creating Task...' : 'Push to Queue' | Submit enclosing form | isNewTaskOpen · Disabled when uploading |
| 218 | div | — | onClick event =&gt; { if (event.target === event.currentTarget) setIsWorkspaceOpen(false); } | isWorkspaceOpen && selectedTask |
| 226 | button | — | onClick () =&gt; setIsWorkspaceOpen(false) | isWorkspaceOpen && selectedTask |
| 238 | a | Get Raw Photo | selectedTask.profilePhoto | isWorkspaceOpen && selectedTask · selectedTask.profilePhoto |
| 256 | form | [['Session 1', selectedTask.session1Status, selectedTask.session1File], ['Session 2', selectedTask.session2Status, selectedTask.session2File]].map(([name, status, link]) =&gt; ( &lt;div key={name} style={{ flex | onSubmit handleUpload | isWorkspaceOpen && selectedTask |
| 262 | a | Open latest file | link | isWorkspaceOpen && selectedTask · link |
| 268 | select | Session 1 (Draft/Review) Session 2 (Final Version) | onChange (e) =&gt; setSessionForm({...sessionForm, sessionLevel: e.target.value, status: 'Review', file: null}) | isWorkspaceOpen && selectedTask |
| 275 | select | In Progress (Working) Ready for Review sessionForm.sessionLevel === 'Session 2' && &lt;option value="Completed"&gt;Completed (Final approved) ✅&lt;/option&gt; | onChange (e) =&gt; setSessionForm({...sessionForm, status: e.target.value}) | isWorkspaceOpen && selectedTask |
| 282 | input | — | onChange (e) =&gt; setSessionForm({...sessionForm, file: e.target.files[0]}) | isWorkspaceOpen && selectedTask |
| 283 | button | uploading ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : &lt;&gt;&lt;UploadSimple size={22} weight="bold" /&gt; Publish to Drive Repository&lt;/&gt; | Submit enclosing form | isWorkspaceOpen && selectedTask · Disabled when uploading |

### features/placements/Branches.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Branches.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 107 | button | Add New Branch | onClick openAddModal | — |
| 147 | button | Edit | onClick () =&gt; openEditModal(b) | unless loading · unless branches.length === 0 |
| 150 | button | Delete Branch | onClick () =&gt; handleDelete(b.branch) | unless loading · unless branches.length === 0 |
| 164 | div | isEditMode ? 'Edit Branch' : 'Add Official Branch' Changes here will immediately update the Google Sheets database and impact dropdown menus portal-wide. | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 168 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 176 | form | Index Number (Auto-Generated) Region / State * Branch Name * Branch email (used for Corporate Training assignments) Latitude Longitude Cancel isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : | onSubmit handleSubmit | isModalOpen |
| 179 | input | — | onChange e =&gt; setFormData({...formData, no: e.target.value}) | isModalOpen |
| 184 | input | e.g. Kerala, Tamil Nadu | onChange e =&gt; setFormData({...formData, region: e.target.value}) | isModalOpen |
| 189 | input | e.g. Calicut | onChange e =&gt; setFormData({...formData, branch: e.target.value}) | isModalOpen |
| 194 | input | e.g. calicut@ipcsglobal.com | onChange e =&gt; setFormData({...formData, email: e.target.value}) | isModalOpen |
| 198 | input | e.g. 8.5241 | onChange e =&gt; setFormData({ ...formData, latitude: e.target.value }) | isModalOpen |
| 199 | input | e.g. 76.9366 | onChange e =&gt; setFormData({ ...formData, longitude: e.target.value }) | isModalOpen |
| 203 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 204 | button | isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? &lt;&gt;&lt;FloppyDisk size={18} weight="bold"/&gt; Save Updates&lt;/&gt; : 'Register Branch') | Submit enclosing form | isModalOpen · Disabled when isSubmitting |

### features/placements/CareerHub.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/CareerHub.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 76 | input | Search industry updates | onChange event =&gt; setSearch(event.target.value) | — |
| 77 | button | Refresh | onClick loadFeed | Disabled when loading |
| 81 | button | For you | onClick () =&gt; setActiveCategory('all') | — |
| 82 | button | Saved · saved.length | onClick () =&gt; setActiveCategory('saved') | — |
| 83 | button | category.label | onClick () =&gt; setActiveCategory(category.key) | — |
| 86 | button | Try again | onClick loadFeed | error |
| 93 | button | saved.includes(item.id) ? 'Remove saved article' : 'Save article' | onClick () =&gt; toggleSaved(item) | unless loading && !items.length · unless !visibleItems.length |
| 93 | a | Read source | item.link | unless loading && !items.length · unless !visibleItems.length |

### features/placements/Clients.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Clients.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 30 | img | — | onError () =&gt; setImgErr(true) | unless !logoUrl \|\| imgErr |
| 252 | button | Add Partner | onClick () =&gt; setIsAddModalOpen(true) | canManageClients |
| 261 | button | Force App Reset (If stuck) | onClick () =&gt; { localStorage.clear(); window.location.href='/'; } | loading |
| 284 | button | All MOUs ( totalPartners ) | onClick () =&gt; setActiveTab('All') | — |
| 285 | button | Signed ( totalSigned ) | onClick () =&gt; setActiveTab('Signed') | — |
| 286 | button | Pending ( totalPending ) | onClick () =&gt; setActiveTab('Pending') | — |
| 290 | input | Search company name... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 312 | button | Open Signed MOU | onClick () =&gt; c.mouLink && window.open(c.mouLink, '_blank') | unless loading · unless filteredClients.length === 0 · isSigned |
| 344 | button | Open Signed MOU | onClick () =&gt; c.mouLink && window.open(c.mouLink, '_blank') | unless loading · unless filteredClients.length === 0 · isSigned |
| 351 | button | Edit | onClick () =&gt; openEditModal(c) | unless loading · unless filteredClients.length === 0 · unless isSigned · canManageClients |
| 354 | button | sendingRequest === String(c.rowNumber) ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={18} /&gt; Sending…&lt;/&gt; : c.mailStatus === 'Request Queued' ? &lt;&gt;&lt;Clock size={18} /&gt; Queued&lt;/&gt; : & | onClick () =&gt; sendRequest(c) | unless loading · unless filteredClients.length === 0 · unless isSigned · canManageClients · Disabled when sendingRequest === String(c.rowNumber) \|\| c.mailStatus === 'Request Queued' |
| 373 | div | savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;Buildings size={20} weight="bold"/&gt; Register Partner&lt;/&gt; | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsAddModalOpen(false); } | isAddModalOpen |
| 380 | button | — | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen |
| 384 | input | e.g. Google India | onChange e=&gt;setAddForm({...addForm, companyName: e.target.value}) | isAddModalOpen |
| 386 | input | HR Manager Name | onChange e=&gt;setAddForm({...addForm, contactPerson: e.target.value}) | isAddModalOpen |
| 387 | input | +91 XXXXX XXXXX | onChange e=&gt;setAddForm({...addForm, phone: e.target.value}) | isAddModalOpen |
| 389 | input | hr@company.com | onChange e=&gt;setAddForm({...addForm, email: e.target.value}) | isAddModalOpen |
| 390 | input | e.g. Bangalore, Karnataka | onChange e=&gt;setAddForm({...addForm, location: e.target.value}) | isAddModalOpen |
| 391 | input | https://... | onChange e=&gt;setAddForm({...addForm, website: e.target.value}) | isAddModalOpen |
| 394 | input | — | onChange e=&gt;setAddForm({...addForm, logoFile: e.target.files[0]}) | isAddModalOpen |
| 398 | button | savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;Buildings size={20} weight="bold"/&gt; Register Partner&lt;/&gt; | onClick submitAddClient | isAddModalOpen · Disabled when savingStatus \|\| !addForm.companyName |
| 407 | div | savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;FloppyDisk size={20} weight="bold"/&gt; Save Updates&lt;/&gt; | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsEditModalOpen(false); } | isEditModalOpen && selectedClient |
| 414 | button | — | onClick () =&gt; setIsEditModalOpen(false) | isEditModalOpen && selectedClient |
| 418 | input | — | onChange e=&gt;setEditForm({...editForm, companyName: e.target.value}) | isEditModalOpen && selectedClient |
| 419 | input | https://company.com | onChange e=&gt;setEditForm({...editForm, website: e.target.value}) | isEditModalOpen && selectedClient |
| 420 | input | — | onChange e=&gt;setEditForm({...editForm, location: e.target.value}) | isEditModalOpen && selectedClient |
| 421 | input | — | onChange e=&gt;setEditForm({...editForm, phone: e.target.value}) | isEditModalOpen && selectedClient |
| 422 | input | — | onChange e=&gt;setEditForm({...editForm, email: e.target.value}) | isEditModalOpen && selectedClient |
| 423 | input | — | onChange e=&gt;setEditForm({...editForm, contactPerson: e.target.value}) | isEditModalOpen && selectedClient |
| 426 | input | — | onChange e=&gt;setEditForm({...editForm, logoFile: e.target.files[0]}) | isEditModalOpen && selectedClient |
| 430 | button | savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;FloppyDisk size={20} weight="bold"/&gt; Save Updates&lt;/&gt; | onClick submitEdit | isEditModalOpen && selectedClient · Disabled when savingStatus |

### features/placements/Dashboard.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Dashboard.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 280 | button | Explore events → | onClick () =&gt; navigate('/events') | — |
| 281 | button | View profile | onClick () =&gt; navigate('/settings') | — |
| 285 | img | — | onError () =&gt; setAvatarFailed(true) | profilePhoto && !avatarFailed |
| 291 | button | Retry | onClick () =&gt; setDashboardReloadKey(value =&gt; value + 1) | dashboardError · Disabled when loading |
| 312 | div | View placement records with a destination outside India. | onClick () =&gt; navigate('/placed?international=1') · onKeyDown event =&gt; { if (event.key === 'Enter' \|\| event.key === ' ') { event.preventDefault(); navigate('/placed?international=1'); } } | — |
| 350 | button | View All | onClick ()=&gt;navigate('/placed') | — |
| 383 | button | — | onClick prevMonth | — |
| 385 | button | — | onClick nextMonth | — |
| 428 | button | Student Directory | onClick () =&gt; navigate('/students') | — |
| 429 | button | Open Vacancies | onClick () =&gt; navigate('/vacancies') | — |
| 430 | button | Upcoming Events | onClick () =&gt; navigate('/events') | — |
| 431 | button | Exam Centre | onClick () =&gt; navigate('/exams') | canViewExams |
| 432 | button | Study Materials | onClick () =&gt; navigate('/study-materials') | canViewStudyMaterials |
| 433 | button | Hiring Partners | onClick () =&gt; navigate('/clients') | canViewHiringPartners |
| 434 | button | Placement Drives | onClick () =&gt; navigate('/placement-drives') | canViewPlacementDrives |
| 435 | button | Placement Tracker | onClick () =&gt; navigate('/tracker') | showTracker |
| 436 | button | Talentino | onClick () =&gt; navigate('/talentino') | canViewTalentino |
| 437 | button | Reports | onClick () =&gt; navigate('/reports') | showReports |

### features/placements/DashboardCharts.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/DashboardCharts.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 31 | select | availableYears.map(year =&gt; &lt;option key={year} value={year}&gt;{year}&lt;/option&gt;) | onChange event =&gt; setSelectedYear(Number(event.target.value)) | — |

### features/placements/DeleteApprovals.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/DeleteApprovals.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 96 | button | item item === 'Pending' ? ` · ${pendingCount}` : '' | onClick () =&gt; setFilter(item) | — |
| 99 | button | Refresh | onClick loadRequests | Disabled when loading |
| 135 | button | Reject | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'reject' }); } | unless loading · unless visibleRequests.length === 0 · isPending · Disabled when Boolean(workingId) |
| 136 | button | workingId === request.requestId ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;CheckCircle size={17} /&gt; Approve & delete | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'approve' }); } | unless loading · unless visibleRequests.length === 0 · isPending · Disabled when Boolean(workingId) |
| 156 | PortalConfirmDialog | reviewDialog?.decision === 'approve' ? 'Approve record deletion?' : 'Reject deletion request?' | onCancel () =&gt; { setReviewDialog(null); setReviewNotes(''); } · onConfirm review | — |
| 169 | textarea | Explain why the request was rejected | onChange event =&gt; setReviewNotes(event.target.value) | reviewDialog?.decision === 'reject' |
| 171 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/Events.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Events.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 285 | button | `${cellDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${dayEvents.length ? `, ${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}` : ''}` | onClick () =&gt; setSelectedDate(cellDate) | — |
| 297 | button | `View ${e.title}` | onClick () =&gt; setViewEventModal(e) | — |
| 367 | button | Add Event | onClick () =&gt; setIsModalOpen(true) | canManageEvents |
| 381 | select | Month | onChange event =&gt; changeCalendarMonth(event.target.value) | — |
| 388 | select | Year | onChange event =&gt; changeCalendarYear(event.target.value) | — |
| 396 | button | Today | onClick goToToday | — |
| 398 | button | Previous month | onClick prevPeriod | — |
| 399 | button | Next month | onClick nextPeriod | — |
| 431 | button | Close Agenda | onClick () =&gt; setSelectedDate(null) | selectedDate |
| 444 | div | formatPortalTime(e.time, '09:00:00') e.title e.type e.course ? ` • ${e.course}` : '' String(e.status \|\| 'Scheduled').toLowerCase() !== 'scheduled' && &lt;span className={`event-status-pill ${String(e.status). | onClick () =&gt; setViewEventModal(e) | selectedDate · unless selectedDayEvents.length === 0 |
| 477 | div | Add New Event Event Title newEvent.type === 'Placement Drive' && ( &lt;div className="form-group" style={{ marginBottom: '15px' }}&gt; &lt;label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8',  | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 481 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 486 | input | e.g. Wipro Placement Drive | onChange e =&gt; setNewEvent({...newEvent, title: e.target.value}) | isModalOpen |
| 492 | DateInput | — | onChange e =&gt; setNewEvent({...newEvent, date: e.target.value}) | isModalOpen |
| 496 | input | — | onChange e =&gt; setNewEvent({...newEvent, time: e.target.value}) | isModalOpen |
| 503 | select | Placement Drive Talentino | onChange e =&gt; { const type = e.target.value; setNewEvent(current =&gt; ({ ...current, type, course: type === 'Placement Drive' ? current.course : '', branch: type === 'Talentino' && /^all(?:\s+branches)?$/i.test(String(current.branch \|\| '').trim()) ? defaultTalentinoBranch \|\| curren | isModalOpen |
| 520 | input | e.g. Bangalore Branch, Online | onChange e =&gt; setNewEvent({...newEvent, location: e.target.value}) | isModalOpen |
| 527 | select | Select a course MAIN_PLACEMENT_COURSES.map(course =&gt; &lt;option key={course} value={course}&gt;{course}&lt;/option&gt;) | onChange e =&gt; setNewEvent({ ...newEvent, course: e.target.value }) | isModalOpen · newEvent.type === 'Placement Drive' |
| 536 | select | All Branches branchList.map((branchName, idx) =&gt; ( &lt;option key={idx} value={branchName}&gt;{branchName}&lt;/option&gt; )) | onChange e =&gt; setNewEvent({...newEvent, branch: e.target.value}) | isModalOpen |
| 546 | textarea | Add instructions or meeting links... | onChange e =&gt; setNewEvent({...newEvent, description: e.target.value}) | isModalOpen |
| 552 | input | — | onChange e =&gt; setPosterFile(e.target.files[0]) | isModalOpen · newEvent.type === 'Placement Drive' |
| 559 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 560 | button | isSaving ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : "Save Event" | onClick handleSaveEvent | isModalOpen · Disabled when isSaving |
| 571 | div | viewEventModal.eventId && &lt;div style={{ color: 'var(--accent-primary)', fontSize: '0.85rem', fontWeight: 'bold' }}&gt;Event ID: {String(viewEventModal.eventId)}&lt;/div&gt; viewEventModal.course && &lt;div s | onClick (e) =&gt; { if(e.target === e.currentTarget) setViewEventModal(null); } | viewEventModal |
| 583 | button | Close | onClick () =&gt; setViewEventModal(null) | viewEventModal |
| 620 | button | View Full Event Poster | onClick () =&gt; window.open(viewEventModal.poster, '_blank') | viewEventModal · viewEventModal.poster && viewEventModal.poster !== 'N/A' |
| 631 | button | Reschedule Event | onClick () =&gt; startEventAction('reschedule') | viewEventModal · canManageEvents && String(viewEventModal.status \|\| '').toLowerCase() !== 'cancelled' · Disabled when isUpdatingEvent |
| 632 | button | Cancel Event | onClick () =&gt; startEventAction('cancel') | viewEventModal · canManageEvents && String(viewEventModal.status \|\| '').toLowerCase() !== 'cancelled' · Disabled when isUpdatingEvent |
| 640 | div | eventActionForm.action === 'reschedule' && &lt;div className="event-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px', marginBottom: '14px' }}&gt; &lt;label styl | onClick event =&gt; { if (event.target === event.currentTarget && !isUpdatingEvent) setEventActionForm(null); } | eventActionForm && viewEventModal |
| 648 | button | Close | onClick () =&gt; !isUpdatingEvent && setEventActionForm(null) | eventActionForm && viewEventModal |
| 652 | DateInput | — | onChange event =&gt; setEventActionForm(previous =&gt; ({ ...previous, newDate: event.target.value })) | eventActionForm && viewEventModal · eventActionForm.action === 'reschedule' |
| 653 | input | — | onChange event =&gt; setEventActionForm(previous =&gt; ({ ...previous, time: event.target.value })) | eventActionForm && viewEventModal · eventActionForm.action === 'reschedule' |
| 657 | textarea | eventActionForm.action === 'cancel' ? 'Add a short explanation for the cancellation…' : 'Add any instructions or context for the revised schedule…' | onChange event =&gt; setEventActionForm(previous =&gt; ({ ...previous, reason: event.target.value })) | eventActionForm && viewEventModal |
| 661 | button | Back | onClick () =&gt; setEventActionForm(null) | eventActionForm && viewEventModal · Disabled when isUpdatingEvent |
| 662 | button | isUpdatingEvent ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : eventActionForm.action === 'cancel' ? 'Cancel Event & Notify' : 'Save New Schedule & Notify' | onClick submitEventAction | eventActionForm && viewEventModal · Disabled when isUpdatingEvent |

### features/placements/Issues.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Issues.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 137 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 155 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | unless loading · loadError |
| 166 | div | pendingCount &gt; 0 && ( &lt;div className="pending-indicator"&gt; {pendingCount} Pending &lt;/div&gt; ) branch branchData[branch].total Total Issues | onClick () =&gt; setSelectedBranch(branch) | unless loading · unless loadError · unless branchList.length === 0 |
| 274 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | — |
| 285 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 286 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | loadError · Disabled when loading |
| 330 | select | Pending Resolved | onChange (e) =&gt; handleEditChange(issue.rowNumber, 'status', e.target.value) | unless loadError · unless activeIssues.length === 0 |
| 342 | input | Add resolution notes... | onChange (e) =&gt; handleEditChange(issue.rowNumber, 'remarks', e.target.value) | unless loadError · unless activeIssues.length === 0 |
| 353 | button | btnStatus === 'saving' ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : btnStatus === 'success' ? &lt;CheckCircle size={18} weight="bold" /&gt; : btnStatus === 'error' ? &lt;WarningCircle size={18} weigh | onClick () =&gt; saveIssue(issue) | unless loadError · unless activeIssues.length === 0 · Disabled when btnStatus === 'saving' |

### features/placements/JobTracker.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/JobTracker.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 287 | button | Add a manual interview | onClick openDirectInterview | — |
| 301 | button | Refresh placement records | onClick () =&gt; void reloadRecords() | Disabled when refreshing |
| 301 | input | Find student, company, role, or ID | onChange event =&gt; setQuery(event.target.value) | — |
| 301 | input | Filter by month | onChange event =&gt; setMonth(event.target.value) | — |
| 304 | button | item.label count | onClick () =&gt; { setDivision(item.id); setFilter('All records'); } | — |
| 306 | button | label getFilterCount(label) | onClick () =&gt; setFilter(label) | — |
| 307 | button | Dismiss message | onClick () =&gt; setNotice(null) | notice |
| 308 | button | Retry | onClick () =&gt; { setLoading(true); reloadRecords().finally(() =&gt; setLoading(false)); } | loadError |
| 312 | button | `${collapsedGroups[group.key] ? 'Show' : 'Hide'} ${group.company} candidates` | onClick () =&gt; setCollapsedGroups(current =&gt; ({ ...current, [group.key]: !current[group.key] })) | unless loading · unless visibleGroups.length === 0 |
| 320 | a | Open WhatsApp | `https://wa.me/91${String(record.phone).replace(/\D/g, '')}` | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 · record.phone |
| 320 | a | Email student | `mailto:${record.email}` | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 · record.email |
| 320 | a | Open resume | getDrivePdf(record.resume) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 · record.resume |
| 321 | button | record.interviewDate ? prettyDate(record.interviewDate) : 'Interview details missing' record.interviewTime ? ` · ${formatPortalTime(record.interviewTime)}` : '' | onClick () =&gt; setDetailsRecord(record) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 · isInterview(record.status) |
| 322 | select | `Update status for ${record.name}` | onChange event =&gt; { const next = event.target.value; setEdit(record, 'status', next); if (isInterview(next)) openSchedule(record, next); } | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 |
| 322 | button | Timeline | onClick () =&gt; setDetailsRecord(record) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 |
| 322 | textarea | `Remarks for ${record.name}` | onChange event =&gt; setEdit(record, 'remarks', event.target.value) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 |
| 323 | a | `Call ${record.name}` | callHref(record.phone) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 · record.phone |
| 323 | button | isInterview(record.status) ? 'Edit interview schedule' : 'Schedule interview' | onClick () =&gt; openSchedule(record) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 |
| 323 | button | Compose email to student | onClick () =&gt; openEmail(record) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 |
| 323 | button | busy ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;FloppyDisk size={16} /&gt; busy ? 'Saving' : 'Save' | onClick () =&gt; saveRecord(record) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 · Disabled when busy |
| 323 | button | Details | onClick () =&gt; setDetailsRecord(record) | unless loading · unless visibleGroups.length === 0 · !collapsedGroups[group.key] · unless group.records.length === 0 |
| 332 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPrompt(null) · onChoose choice =&gt; { const pending = internationalPrompt; setInternationalPrompt(null); if (pending) void saveRecord(pending.record, { ...pending.extra, isInternationalPlacement: choice }); } | — |
| 344 | motion.div | Interview date Interview time Venue or online meeting link Cancel saving[interviewTarget.record.recordKey] ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; Save & send  | onMouseDown event =&gt; { if (event.currentTarget === event.target) closeSchedule(); } | typeof document !== 'undefined' · interviewTarget |
| 344 | motion.form | INTERVIEW COORDINATION isInterview(interviewTarget.previousStatus) ? 'Update interview' : 'Schedule interview' interviewTarget.record.name · interviewTarget.record.company Interview date Interview time Venue or | onSubmit event =&gt; { event.preventDefault(); if (!interviewTarget.interviewDate \|\| !interviewTarget.interviewTime \|\| !interviewTarget.interviewVenue.trim()) return; saveRecord(interviewTarget.record, { status: 'Interview Scheduled', interviewDate: interviewTarget.interviewDate, inter | typeof document !== 'undefined' · interviewTarget |
| 345 | button | Close | onClick closeSchedule | typeof document !== 'undefined' · interviewTarget |
| 346 | DateInput | — | onChange event =&gt; setInterviewTarget({ ...interviewTarget, interviewDate: event.target.value }) | typeof document !== 'undefined' · interviewTarget |
| 346 | input | — | onChange event =&gt; setInterviewTarget({ ...interviewTarget, interviewTime: event.target.value }) | typeof document !== 'undefined' · interviewTarget |
| 346 | input | Branch address or meeting link | onChange event =&gt; setInterviewTarget({ ...interviewTarget, interviewVenue: event.target.value }) | typeof document !== 'undefined' · interviewTarget |
| 347 | button | Cancel | onClick closeSchedule | typeof document !== 'undefined' · interviewTarget |
| 347 | button | saving[interviewTarget.record.recordKey] ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; Save & send invitation | Submit enclosing form | typeof document !== 'undefined' · interviewTarget · Disabled when Boolean(saving[interviewTarget.record.recordKey]) |
| 350 | motion.div | Candidate name Candidate email Phone Roll number Branch Course Resume link Company Position Interview date Interview time Venue or online meeting link Remarks Cancel directSaving ? &lt;CircleNotch className="ph | onMouseDown event =&gt; { if (event.currentTarget === event.target && !directSaving) setDirectOpen(false); } | typeof document !== 'undefined' · directOpen |
| 350 | motion.form | MANUAL ADD Add a manual interview record This creates a manually entered interview referral. It appears only in the Manual Add section and is saved with a Manual Add source label. Candidate name Candidate email | onSubmit submitDirectInterview | typeof document !== 'undefined' · directOpen |
| 351 | button | Close | onClick () =&gt; !directSaving && setDirectOpen(false) | typeof document !== 'undefined' · directOpen |
| 352 | input | Full name | onChange event =&gt; setDirectForm({ ...directForm, candidateName: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | candidate@example.com | onChange event =&gt; setDirectForm({ ...directForm, candidateEmail: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | Contact number | onChange event =&gt; setDirectForm({ ...directForm, candidatePhone: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | If available | onChange event =&gt; setDirectForm({ ...directForm, candidateRoll: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | Branch | onChange event =&gt; setDirectForm({ ...directForm, candidateBranch: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | Course | onChange event =&gt; setDirectForm({ ...directForm, candidateCourse: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | https://... | onChange event =&gt; setDirectForm({ ...directForm, candidateResume: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | Company name | onChange event =&gt; setDirectForm({ ...directForm, company: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | Job title | onChange event =&gt; setDirectForm({ ...directForm, position: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | DateInput | — | onChange event =&gt; setDirectForm({ ...directForm, interviewDate: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | — | onChange event =&gt; setDirectForm({ ...directForm, interviewTime: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | input | Branch address or meeting link | onChange event =&gt; setDirectForm({ ...directForm, interviewVenue: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 352 | textarea | Optional context for the placement team | onChange event =&gt; setDirectForm({ ...directForm, remarks: event.target.value }) | typeof document !== 'undefined' · directOpen |
| 353 | button | Cancel | onClick () =&gt; setDirectOpen(false) | typeof document !== 'undefined' · directOpen · Disabled when directSaving |
| 353 | button | directSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; Add manual record & send invitation | Submit enclosing form | typeof document !== 'undefined' · directOpen · Disabled when directSaving \|\| !directForm.candidateName.trim() |
| 356 | motion.div | Subject Message The message is sent to the student email on file and logged in the Mail sheet. Cancel emailSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; Send  | onMouseDown event =&gt; { if (event.currentTarget === event.target && !emailSaving) setEmailTarget(null); } | typeof document !== 'undefined' · emailTarget |
| 356 | motion.form | STUDENT COMMUNICATION Compose an email To emailTarget.name · emailTarget.email \|\| 'Email is read from the student register' Subject Message The message is sent to the student email on file and logged in the M | onSubmit submitEmail | typeof document !== 'undefined' · emailTarget |
| 357 | button | Close | onClick () =&gt; setEmailTarget(null) | typeof document !== 'undefined' · emailTarget |
| 358 | input | — | onChange event =&gt; setEmailForm({ ...emailForm, subject: event.target.value }) | typeof document !== 'undefined' · emailTarget |
| 358 | textarea | — | onChange event =&gt; setEmailForm({ ...emailForm, message: event.target.value }) | typeof document !== 'undefined' · emailTarget |
| 359 | button | Cancel | onClick () =&gt; setEmailTarget(null) | typeof document !== 'undefined' · emailTarget · Disabled when emailSaving |
| 359 | button | emailSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; Send email | Submit enclosing form | typeof document !== 'undefined' · emailTarget · Disabled when emailSaving |
| 362 | motion.div | detailsRecord.originType === 'manual' ? 'Manual addition' : detailsRecord.sourceType === 'drive' ? 'Drive registration' : 'Job application' detailsRecord.status [detailsRecord.roll, detailsRecord.branch, detail | onMouseDown event =&gt; { if (event.currentTarget === event.target) setDetailsRecord(null); } | typeof document !== 'undefined' · detailsRecord |
| 363 | button | Close | onClick () =&gt; setDetailsRecord(null) | typeof document !== 'undefined' · detailsRecord |

### features/placements/PlacedStudents.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacedStudents.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 511 | button | Back to month list | onClick () =&gt; { setSelectedMonth(''); setRangeStart(''); setRangeEnd(''); setBranchFilter('All'); setSearchQuery(''); } | showPlacementRecords |
| 519 | button | Add Placement | onClick () =&gt; setIsAddModalOpen(true) | canEditPlacement |
| 525 | DataSourceStatus | — | onRefresh () =&gt; void fetchData() | dataMeta |
| 540 | select | isCourseSpecific ? ( &lt;&gt; &lt;option value="All"&gt;All My Courses&lt;/option&gt; {assignedCoursesArray.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)} &lt;/&gt; ) : ( &lt;&gt; &lt;option v | onChange (e) =&gt; setCourseFilter(e.target.value) | !isCourseSpecific \|\| assignedCoursesArray.length &gt; 1 |
| 562 | select | All Statuses Placed Got Offer Joined Company Not Joined Pending Joining Dual Placement Multiple Placement | onChange (e) =&gt; setStatusFilter(e.target.value) | — |
| 576 | select | Filter domestic or international placements | onChange e =&gt; setPlacementFilter(e.target.value) | — |
| 586 | input | Placed from date | onChange event =&gt; { setSelectedMonth(''); setRangeStart(event.target.value); } | — |
| 589 | input | Placed to date | onChange event =&gt; { setSelectedMonth(''); setRangeEnd(event.target.value); } | — |
| 596 | input | Search student, roll, company, or location... | onChange (e) =&gt; setSearchQuery(e.target.value) | showPlacementRecords |
| 597 | select | All branches branchList.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;) | onChange e =&gt; setBranchFilter(e.target.value) | showPlacementRecords |
| 601 | select | Sort: Date Placed Sort: Student A-Z Sort: Student Z-A | onChange (e) =&gt; setSortOrder(e.target.value) | showPlacementRecords |
| 610 | button | Reset | onClick resetFilters | courseFilter !== 'All' \|\| statusFilter !== 'All' \|\| searchQuery !== '' \|\| branchFilter !== 'All' \|\| placementFilter !== 'All' \|\| dateRangeActive |
| 624 | button | Retry | onClick fetchData | unless loading · loadError |
| 636 | button | Placement month formatMonthKey(monthKey) count count === 1 ? '1 placement' : `${count} placements` · Click to open | onClick () =&gt; { setSelectedMonth(monthKey); setRangeStart(''); setRangeEnd(''); setBranchFilter('All'); setSearchQuery(''); } | unless loading · unless loadError · !showPlacementRecords · unless monthOptions.length === 0 |
| 692 | button | Edit | onClick () =&gt; openEditModal(app) | unless loading · unless loadError · unless !showPlacementRecords · unless filteredApps.length === 0 · canEditPlacement && app.rowNumber |
| 696 | button | `${isTpo ? 'Request deletion of' : 'Delete'} ${app.name \|\| 'student'} placement` | onClick () =&gt; deletePlacement(app) | unless loading · unless loadError · unless !showPlacementRecords · unless filteredApps.length === 0 · canEditPlacement && app.rowNumber · !/^(yes\|true\|1)$/i.test(String(app.tpoActionLog \|\| '').trim()) · Disabled when Boolean(deletingRow) |
| 711 | button | Offer Letter | onClick () =&gt; window.open(getDrivePdf(app.offerLetter) \|\| app.offerLetter, '_blank') | unless loading · unless loadError · unless !showPlacementRecords · unless filteredApps.length === 0 · unless canEditPlacement && app.rowNumber · app.offerLetter && app.offerLetter !== 'N/A' |
| 728 | div | Update selectedApp.name \|\| 'student' 's Placement Remarks savingStatus \|\| editClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Che | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsEditModalOpen(false); } | isEditModalOpen && selectedApp |
| 732 | X | — | onClick () =&gt; setIsEditModalOpen(false) | isEditModalOpen && selectedApp |
| 738 | select | Within India Outside India | onChange e =&gt; setEditForm({ ...editForm, isInternationalPlacement: e.target.value === 'true' }) | isEditModalOpen && selectedApp |
| 744 | input | e.g. Project Engineer | onChange e =&gt; setEditForm({ ...editForm, position: e.target.value }) | isEditModalOpen && selectedApp |
| 748 | DateInput | — | onChange e =&gt; setEditForm({...editForm, datePlaced: e.target.value}) | isEditModalOpen && selectedApp |
| 752 | input | e.g. 4.5 | onChange e =&gt; setEditForm({...editForm, packageLpa: e.target.value}) | isEditModalOpen && selectedApp |
| 759 | select | Joined Not Joined Pending Joining Dual Placement Multiple Placement | onChange e =&gt; setEditForm({...editForm, joiningStatus: e.target.value}) | isEditModalOpen && selectedApp |
| 769 | input | — | onChange e =&gt; setEditForm({...editForm, offerLetterFile: e.target.files[0]}) | isEditModalOpen && selectedApp |
| 776 | input | Add remarks... | onChange e =&gt; setEditForm({...editForm, remarks: e.target.value}) | isEditModalOpen && selectedApp |
| 779 | button | savingStatus \|\| editClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Checking placement history…'}&lt;/&gt; : &lt;&gt;&lt;FloppyDisk | onClick submitEdit | isEditModalOpen && selectedApp · Disabled when savingStatus \|\| Boolean(editClassificationSuggestion?.loading) |
| 787 | div | Add Manual Placement Student Details Placement Details Remarks savingStatus \|\| addClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'C | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsAddModalOpen(false); } | isAddModalOpen && canEditPlacement |
| 791 | X | — | onClick () =&gt; setIsAddModalOpen(false) | isAddModalOpen && canEditPlacement |
| 796 | input | — | onChange e=&gt;setAddForm({...addForm, name: e.target.value}) | isAddModalOpen && canEditPlacement |
| 797 | input | — | onChange e=&gt;setAddForm({...addForm, roll: e.target.value}) | isAddModalOpen && canEditPlacement |
| 798 | input | — | onChange e=&gt;setAddForm({...addForm, phone: e.target.value}) | isAddModalOpen && canEditPlacement |
| 799 | input | — | onChange e=&gt;setAddForm({...addForm, email: e.target.value}) | isAddModalOpen && canEditPlacement |
| 802 | select | Industrial Automation BMS AND CCTV Embedded and IoT Digital Marketing Information technology (IT) | onChange e=&gt;setAddForm({...addForm, course: e.target.value}) | isAddModalOpen && canEditPlacement |
| 810 | input | — | onChange e=&gt;setAddForm({...addForm, branch: e.target.value}) | isAddModalOpen && canEditPlacement |
| 815 | input | — | onChange e=&gt;setAddForm({...addForm, company: e.target.value}) | isAddModalOpen && canEditPlacement |
| 816 | input | — | onChange e=&gt;setAddForm({...addForm, position: e.target.value}) | isAddModalOpen && canEditPlacement |
| 817 | input | e.g. Bengaluru, India or Dubai, UAE | onChange e=&gt;setAddForm({...addForm, placementLocation: e.target.value}) | isAddModalOpen && canEditPlacement |
| 818 | DateInput | — | onChange e=&gt;setAddForm({...addForm, datePlaced: e.target.value}) | isAddModalOpen && canEditPlacement |
| 819 | input | — | onChange e=&gt;setAddForm({...addForm, packageLpa: e.target.value}) | isAddModalOpen && canEditPlacement |
| 822 | select | Joined Not Joined Pending Joining Dual Placement Multiple Placement | onChange e=&gt;setAddForm({...addForm, joiningStatus: e.target.value}) | isAddModalOpen && canEditPlacement |
| 830 | input | — | onChange e=&gt;setAddForm({...addForm, offerLetterFile: e.target.files[0]}) | isAddModalOpen && canEditPlacement |
| 836 | input | — | onChange e=&gt;setAddForm({...addForm, remarks: e.target.value}) | isAddModalOpen && canEditPlacement |
| 839 | button | savingStatus \|\| addClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Checking placement history…'}&lt;/&gt; : &lt;&gt;&lt;FloppyDisk  | onClick () =&gt; void submitAdd() | isAddModalOpen && canEditPlacement · Disabled when savingStatus \|\| Boolean(addClassificationSuggestion?.loading) |
| 845 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPromptOpen(false) · onChoose choice =&gt; { setInternationalPromptOpen(false); void submitAdd(choice); } | — |

### features/placements/PlacementDriveTracker.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacementDriveTracker.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 94 | input | Search drives or students | onChange event =&gt; setSearch(event.target.value) | — |
| 106 | button | PLACEMENT DRIVE drive.driveId drive.driveDate ? formatPortalDate(drive.driveDate) : 'Date not set' drive.driveLocation \|\| 'Location not set' drive.applicants.length students placedCount offer / placed | onClick () =&gt; setOpenDrives(current =&gt; ({ ...current, [drive.driveId]: !current[drive.driveId] })) | unless loading · unless groupedDrives.length === 0 |
| 121 | select | status && !DRIVE_STATUSES.includes(status) && &lt;option value={status}&gt;{status}&lt;/option&gt; DRIVE_STATUSES.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;) | onChange event =&gt; setEdit(student, 'studentStatus', event.target.value) | unless loading · unless groupedDrives.length === 0 · isOpen · unless drive.applicants.length === 0 |
| 122 | textarea | Add an update for this student | onChange event =&gt; setEdit(student, 'remarks', event.target.value) | unless loading · unless groupedDrives.length === 0 · isOpen · unless drive.applicants.length === 0 |
| 123 | button | saveState === 'saving' ? &lt;CircleNotch className="ph-spin" size={18} /&gt; : saveState === 'success' ? &lt;CheckCircle size={18} weight="fill" /&gt; : saveState === 'error' ? &lt;WarningCircle size={18} weigh | onClick () =&gt; saveStudent(student) | unless loading · unless groupedDrives.length === 0 · isOpen · unless drive.applicants.length === 0 · Disabled when saveState === 'saving' |
| 131 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPrompt(null) · onChoose choice =&gt; { const student = internationalPrompt; setInternationalPrompt(null); if (student) void saveStudent(student, choice); } | — |

### features/placements/PlacementDrives.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacementDrives.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 175 | button | Upcoming & Active Drives | onClick () =&gt; setActiveMasterTab('upcoming') | !selectedDrive |
| 185 | button | Expired / Past Drives | onClick () =&gt; setActiveMasterTab('expired') | !selectedDrive · expiredDrives.length &gt; 0 |
| 212 | div | Drive Reference String(drive.driveId \|\| 'N/A') drive.driveTpo ? ( &lt;span&gt;Managed by &lt;strong style={{ color: '#fff' }}&gt;{drive.driveTpo}&lt;/strong&gt;&lt;/span&gt; ) : ( &lt;span style={{ color: '#f | onClick () =&gt; { setSelectedDrive(drive); setActiveInterestTab('interested'); } | !selectedDrive · unless loading · unless displayDrives.length === 0 |
| 268 | button | Back | onClick () =&gt; { setSelectedDrive(null); setSearchQuery(''); } | unless !selectedDrive |
| 297 | button | Interested ( interestedApplicants.length ) | onClick () =&gt; setActiveInterestTab('interested') | unless !selectedDrive |
| 303 | button | Not Interested / Opt-Outs ( notInterestedApplicants.length ) | onClick () =&gt; setActiveInterestTab('not_interested') | unless !selectedDrive |
| 312 | input | Search student, branch, or email... | onChange (e) =&gt; setSearchQuery(e.target.value) | unless !selectedDrive |
| 378 | a | WhatsApp Student | waLink | unless !selectedDrive · unless filteredApplicants.length === 0 · phoneStr |
| 383 | a | Email Student | `mailto:${app.email}` | unless !selectedDrive · unless filteredApplicants.length === 0 · app.email |
| 388 | button | View Resume | onClick () =&gt; handleResumeClick(app.resume) | unless !selectedDrive · unless filteredApplicants.length === 0 · app.resume && app.resume !== 'N/A' |
| 400 | select | Pending / Unknown Interview Attended Interview Not Attended Placed / Got Offer Offer Rejected Not Interested | onChange (e) =&gt; updateStudentStatus(app, e.target.value) | unless !selectedDrive · unless filteredApplicants.length === 0 · unless savingRow === app.rowNumber · Disabled when !canEditDrive(selectedDrive) |
| 424 | button | Retry syncing this already placed drive entry to the placement register | onClick () =&gt; updateStudentStatus(app, currStat) | unless !selectedDrive · unless filteredApplicants.length === 0 · unless savingRow === app.rowNumber · isPlacedDriveStatus(currStat) && canEditDrive(selectedDrive) |
| 453 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPrompt(null) · onChoose choice =&gt; { const pending = internationalPrompt; setInternationalPrompt(null); if (pending) void updateStudentStatus(pending.student, pending.newStatus, choice); } | — |
| 463 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/RecruiterMOU.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/RecruiterMOU.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 16 | Link | IPCS Global home | / | — |
| 18 | Link | Home | / | — |
| 20 | Link | Team login | / | — |
| 26 | Link | Back to IPCS Global | / | — |

### features/placements/Reports.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Reports.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 837 | button | `Choose report month, currently ${monthLabel}` | onClick () =&gt; { if (!showMonthPicker) { const selectedYear = Number(String(monthFilter).slice(0, 4)); setMonthPickerYear(Number.isInteger(selectedYear) && selectedYear &gt; 0 ? selectedYear : today.getFullYear()); } setShowMonthPicker(value =&gt; !value); } | — |
| 851 | button | Close month picker | onClick () =&gt; setShowMonthPicker(false) | showMonthPicker |
| 854 | button | Previous year | onClick () =&gt; setMonthPickerYear(year =&gt; year - 1) | showMonthPicker |
| 856 | button | Next year | onClick () =&gt; setMonthPickerYear(year =&gt; year + 1) | showMonthPicker |
| 863 | button | `${name} ${monthPickerYear}` | onClick () =&gt; { setMonthFilter(value); setShowMonthPicker(false); } | showMonthPicker |
| 868 | button | This month | onClick () =&gt; { setMonthFilter(currentMonthStr); setMonthPickerYear(today.getFullYear()); setShowMonthPicker(false); } | showMonthPicker |
| 872 | select | Filter reports by TPO | onChange event =&gt; setReportTpoFilter(event.target.value) | isSuperAdmin |
| 877 | button | To Gifty · CC the sending account | onClick () =&gt; sendMonthlyReport('gifty') | canSendMonthlyReport · Disabled when reportLoading \|\| Boolean(sendingReport) \|\| !monthFilter |
| 881 | button | Send one branch-only report to each specifically assigned branch. Gifty and Rakesh are copied. | onClick () =&gt; sendMonthlyReport('branch') | canSendMonthlyReport · Disabled when Boolean(sendingReport) \|\| !monthFilter |
| 886 | button | Choose additional people to copy on this report | onClick () =&gt; setShowReportCcPicker(value =&gt; !value) | canSendMonthlyReport · Disabled when reportLoading \|\| Boolean(sendingReport) \|\| !monthFilter |
| 892 | div | × · Gifty · gifty@ipcsglobal.com · tpoData?.name \|\| tpoData?.userName \|\| 'Your account' senderEmail ? ` · ${senderEmail}` : '' Additional recipients filteredReportRecipients.length of selectableReportRecipi | onClick event =&gt; { if (event.target === event.currentTarget) setShowReportCcPicker(false); } | canSendMonthlyReport · showReportCcPicker |
| 893 | div | Choose monthly report CC recipients | onClick event =&gt; event.stopPropagation() | canSendMonthlyReport · showReportCcPicker |
| 899 | button | Close CC recipient list | onClick () =&gt; setShowReportCcPicker(false) | canSendMonthlyReport · showReportCcPicker |
| 905 | input | — | — | canSendMonthlyReport · showReportCcPicker · Disabled when true |
| 914 | button | Retry | onClick () =&gt; setReportRecipientsReloadKey(value =&gt; value + 1) | canSendMonthlyReport · showReportCcPicker · unless reportRecipientsLoading · reportRecipientsError |
| 918 | input | Search portal recipients | onChange event =&gt; setReportRecipientSearch(event.target.value) | canSendMonthlyReport · showReportCcPicker · unless reportRecipientsLoading · unless reportRecipientsError |
| 919 | button | Clear recipient search | onClick () =&gt; setReportRecipientSearch('') | canSendMonthlyReport · showReportCcPicker · unless reportRecipientsLoading · unless reportRecipientsError · reportRecipientSearch |
| 930 | input | `Select ${recipient.name}` | onChange () =&gt; setSelectedReportCcEmails(current =&gt; current.includes(recipient.email) ? current.filter(email =&gt; email !== recipient.email) : [...current, recipient.email]) | canSendMonthlyReport · showReportCcPicker · unless reportRecipientsLoading · unless reportRecipientsError · filteredReportRecipients.length |
| 940 | button | sendingReport === 'gifty_custom_cc' ? &lt;CircleNotch size={16} className="ph-spin" /&gt; : &lt;PaperPlaneTilt size={16} weight="fill" /&gt; sendingReport === 'gifty_custom_cc' ? 'Sending…' : 'Send report' | onClick () =&gt; sendMonthlyReport('gifty_custom_cc') | canSendMonthlyReport · showReportCcPicker · Disabled when reportLoading \|\| Boolean(sendingReport) \|\| !monthFilter \|\| reportRecipientsLoading \|\| Boolean(reportRecipientsError) |
| 960 | button | Retry | onClick () =&gt; setReportReloadKey(value =&gt; value + 1) | reportError |
| 962 | DataSourceStatus | — | onRefresh () =&gt; { reportSourceRefreshRequested.current = true; setReportReloadKey(value =&gt; value + 1); } | dataMeta |
| 976 | button | isSuperAdmin ? 'TPO Target Reports' : 'My Target Report' | onClick () =&gt; setActiveTab(1) | — |
| 979 | button | Branch Matrices | onClick () =&gt; setActiveTab(2) | — |
| 982 | button | Placement Tracker | onClick () =&gt; setActiveTab(3) | — |
| 985 | button | TPO Activities | onClick () =&gt; setActiveTab(4) | — |
| 1007 | button | View international records → | onClick () =&gt; navigate('/placed?international=1') | activeTab === 1 |
| 1333 | button | Add Activity Count | onClick handleAddActivityClick | activeTab === 4 · canSendMonthlyReport |
| 1374 | a | item.title \|\| getActivityTypeLabel(item.type) | item.value | activeTab === 4 · unless tpoActivity.length === 0 · t.posterItems.length · getActivityPostingStatus(item) === 'completed' && item.value |
| 1383 | a | item.title \|\| getActivityTypeLabel(item.type) | item.value | activeTab === 4 · unless tpoActivity.length === 0 · t.videoItems.length · getActivityPostingStatus(item) === 'completed' && item.value |
| 1393 | button | Edit | onClick () =&gt; handleEditActivityClick(t) | activeTab === 4 · unless tpoActivity.length === 0 · (isSuperAdmin \|\| myIdentities.includes(normalizePlacementText(t.tpo))) && t.hasActivitySession |
| 1409 | div | activityForm.mode === 'edit' ? 'Edit activity session' : 'Add activity session' Choose the month, then add company visits and titled social posts or videos. Completed posts are counted; pending posts stay liste | onClick event =&gt; { if (event.target === event.currentTarget) setShowActivityModal(false); } | showActivityModal |
| 1412 | form | Choose the month, then add company visits and titled social posts or videos. Completed posts are counted; pending posts stay listed until they are published. Report month Activity owner activityForm.tpoName \|\ | onSubmit submitActivityStats | showActivityModal |
| 1417 | input | — | onChange event =&gt; { const reportMonth = event.target.value; const ownerKey = normalizePlacementText(activityForm.tpoName); const matchingSession = tpoStatsData.find(stat =&gt; normalizePlacementText(getVal(stat, 'user')) === ownerKey && getTpoActivityMonth(stat) === reportMonth); setAct | showActivityModal |
| 1440 | select | MONTHLY_ACTIVITY_TYPES.map(type =&gt; &lt;option key={type.value} value={type.value}&gt;{type.label}&lt;/option&gt;) | onChange event =&gt; { const type = event.target.value; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...createActivityItem(type), id: item.id } : entry) })); } | showActivityModal |
| 1447 | button | `Remove activity ${itemIndex + 1}` | onClick () =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.filter(entry =&gt; entry.id !== item.id) })) | showActivityModal |
| 1451 | input | `Company name ${companyIndex + 1} for visit ${itemIndex + 1}` | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, companies: Array.from({ length: 10 }, (_, index) =&gt; index === companyIndex ? event.target.value : entry.companies?.[index] \|\| '') } | showActivityModal · item.type === 'company_visit' |
| 1456 | input | `Optional: name this ${item.type.includes('video') ? 'video' : 'poster'}` | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, title: event.target.value } : entry) })) | showActivityModal · unless item.type === 'company_visit' |
| 1459 | input | item.postingStatus === 'pending' ? 'Optional until posted' : 'https://...' | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, value: event.target.value } : entry) })) | showActivityModal · unless item.type === 'company_visit' |
| 1462 | select | Post completed Pending to post | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, postingStatus: event.target.value } : entry) })) | showActivityModal · unless item.type === 'company_visit' |
| 1473 | button | Add activity | onClick () =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: [...current.activityItems, createActivityItem()] })) | showActivityModal · Disabled when activityForm.activityItems.length &gt;= MAX_MONTHLY_ACTIVITY_ITEMS |
| 1477 | button | Cancel | onClick () =&gt; setShowActivityModal(false) | showActivityModal |
| 1478 | button | isSubmitting ? 'Saving...' : activityForm.mode === 'edit' ? 'Save changes' : 'Save activity' | Submit enclosing form | showActivityModal · Disabled when isSubmitting |
| 1487 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/StudentApps.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/StudentApps.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 195 | button | Refresh | onClick () =&gt; void loadRecords(true) | Disabled when refreshing \|\| loading |
| 216 | button | filter.label count | onClick () =&gt; setSourceFilter(filter.id) | — |
| 220 | input | Search student, company, role, roll or TPO | onChange event =&gt; setQuery(event.target.value) | — |
| 221 | select | All branches branches.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;) | onChange event =&gt; setBranchFilter(event.target.value) | — |
| 222 | select | All courses ['Industrial Automation', 'BMS AND CCTV', 'Embedded and IoT', 'Digital Marketing', 'Information technology (IT)'].map(course =&gt; &lt;option key={course} value={course}&gt;{course}&lt;/option&gt;) | onChange event =&gt; setCourseFilter(event.target.value) | !isCourseSpecific |
| 223 | input | Filter by month | onChange event =&gt; setMonthFilter(event.target.value) | — |
| 224 | select | All statuses statusOptions.map(status =&gt; &lt;option key={status} value={status}&gt;{status}&lt;/option&gt;) | onChange event =&gt; setStatusFilter(event.target.value) | — |
| 225 | button | Clear | onClick resetFilters | hasActiveFilters |
| 230 | button | Try again | onClick () =&gt; void loadRecords() | unless loading · loadError |
| 231 | button | Clear filters | onClick resetFilters | unless loading · unless loadError · !visibleRecords.length · hasActiveFilters |
| 240 | button | View details → | onClick () =&gt; setSelectedDetails(record) | unless loading · unless loadError · unless !visibleRecords.length · unless record.isEmptyDrive |
| 248 | motion.div | selectedDetails.tpoName \|\| selectedDetails.driveTpo \|\| 'Placement team' isInterview(selectedDetails.status) && &lt;div className="student-apps-interview-grid"&gt;&lt;div&gt;&lt;small&gt;INTERVIEW DATE&lt;/s | onClick event =&gt; { if (event.target === event.currentTarget) setSelectedDetails(null); } | typeof document !== 'undefined' · selectedDetails |
| 250 | button | Close details | onClick () =&gt; setSelectedDetails(null) | typeof document !== 'undefined' · selectedDetails |

### features/placements/StudentsDirectory.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/StudentsDirectory.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 414 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | selectedBranch && !isDirectBranchRole |
| 428 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 448 | input | Search name, roll, phone, or email... | onChange (e) =&gt; setSearchQuery(e.target.value) | selectedBranch \|\| isSuperAdmin \|\| isTpo |
| 454 | select | isCourseSpecific ? ( &lt;&gt; &lt;option value="All"&gt;All My Courses&lt;/option&gt; {assignedCoursesArray.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)} &lt;/&gt; ) : ( &lt;&gt; &lt;option v | onChange (e) =&gt; setCourseFilter(e.target.value) | !isCourseSpecific \|\| assignedCoursesArray.length &gt; 1 \|\| !selectedBranch |
| 477 | input | — | onChange (e) =&gt; setMonthFilter(e.target.value) | !selectedBranch |
| 483 | select | All Students Pending for Placement (90%+) Placed Resume Attached Not Responding No Placement Needed Currently Studying Course Completed | onChange (e) =&gt; setPlacementStatusFilter(e.target.value) | — |
| 497 | select | Sort: Newest Sort: A-Z Sort: Z-A | onChange (e) =&gt; setSortOrder(e.target.value) | selectedBranch |
| 504 | button | — | onClick () =&gt; setViewType('grid') | selectedBranch |
| 505 | button | — | onClick () =&gt; setViewType('list') | selectedBranch |
| 511 | button | Reset | onClick resetFilters | courseFilter !== 'All' \|\| monthFilter !== '' \|\| placementStatusFilter !== 'All' \|\| searchQuery !== '' |
| 517 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | loadError · Disabled when loading |
| 544 | button | View details | onClick () =&gt; openStudentModal(student) | unless loading · unless loadError · !selectedBranch · unless branchList.length === 0 && !searchQuery.trim() · searchQuery.trim() · directorySearchMatches.length |
| 556 | div | branch branchData[branch] Students | onClick () =&gt; setSelectedBranch(branch) | unless loading · unless loadError · !selectedBranch · unless branchList.length === 0 && !searchQuery.trim() |
| 585 | button | View Profile | onClick () =&gt; openStudentModal(st) | unless loading · unless loadError · unless !selectedBranch · unless filteredAndSorted.length === 0 · viewType === 'grid' |
| 625 | button | View | onClick () =&gt; openStudentModal(st) | unless loading · unless loadError · unless !selectedBranch · unless filteredAndSorted.length === 0 · unless viewType === 'grid' |
| 638 | div | (() =&gt; { const raw = selectedStudent.rawData \|\| {}; const getF = (keys) =&gt; { const fK = Object.keys(raw).find(k =&gt; keys.some(search =&gt; k.toLowerCase().replace(/\s/g, '').includes(search.toLowerCas | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsModalOpen(false); } | isModalOpen && selectedStudent |
| 666 | a | Call | `tel:${selectedStudent.phone}` | isModalOpen && selectedStudent |
| 669 | a | WhatsApp | `https://api.whatsapp.com/send?phone=${selectedStudent.phone ? (selectedStudent.phone.replace(/\D/g, '').length === 10 ? '91' + selectedStudent.phone.replace(/\D/g, '') : selectedStudent.phone.replace(/\D/g, '')) : ''}` | isModalOpen && selectedStudent |
| 672 | a | Mail | `mailto:${selectedStudent.email}` | isModalOpen && selectedStudent |
| 676 | a | LinkedIn | linkedInUrl.startsWith('http') ? linkedInUrl : `https://${linkedInUrl}` | isModalOpen && selectedStudent · linkedInUrl |
| 681 | a | Instagram | instaUrl | isModalOpen && selectedStudent · instaUrl |
| 694 | button | Resume | onClick () =&gt; window.open(getDrivePdf(selectedStudent.resume) \|\| selectedStudent.resume, '_blank') | isModalOpen && selectedStudent · selectedStudent.resume && selectedStudent.resume !== 'N/A' |
| 699 | button | Certificate | onClick () =&gt; window.open(getDrivePdf(selectedStudent.certificate) \|\| selectedStudent.certificate, '_blank') | isModalOpen && selectedStudent · selectedStudent.certificate && selectedStudent.certificate !== 'N/A' |
| 703 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen && selectedStudent |
| 846 | select | 50% completed 80% completed 90% completed 100% completed | onChange handleCoursePercentageChange | isModalOpen && selectedStudent · !isBranchManager · Disabled when !canEditAcademic |
| 856 | select | Currently Studying Completed Course | onChange (e) =&gt; setLocalCourseStatus(e.target.value) | isModalOpen && selectedStudent · !isBranchManager · Disabled when !canEditAcademic |
| 864 | select | Yes (Allowed) No (Restricted) | onChange (e) =&gt; setLocalStudyAccess(e.target.value) | isModalOpen && selectedStudent · !isBranchManager · Disabled when !canEditAcademic |
| 871 | select | Yes (Allowed) No (Restricted) | onChange (e) =&gt; setLocalExamAccess(e.target.value) | isModalOpen && selectedStudent · !isBranchManager · Disabled when !canEditAcademic |
| 878 | select | Yes (Allowed) No (Restricted) | onChange (e) =&gt; setLocalVacState(e.target.value) | isModalOpen && selectedStudent · !isBranchManager · Disabled when !canEditAll |
| 885 | select | Select placement status Placement Needed Pending (existing) Placed Not Responding No Need of Placement | onChange (e) =&gt; setLocalPlacementState(e.target.value) | isModalOpen && selectedStudent · !isBranchManager · Disabled when !canEditAll |
| 893 | button | savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;FloppyDisk size={20} weight="bold"/&gt; {!canSave ? 'Locked' : 'Save Changes'}&lt;/&gt; | onClick () =&gt; void saveStudentUpdates() | isModalOpen && selectedStudent · !isBranchManager · Disabled when savingStatus \|\| !canSave |
| 903 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPromptOpen(false) · onChoose choice =&gt; { setInternationalPromptOpen(false); void saveStudentUpdates(choice); } | — |

### features/placements/Talentino.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Talentino.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 153 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 168 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | unless loading · loadError |
| 172 | select | All Months months.map(month =&gt; &lt;option key={month} value={month}&gt;{monthLabel(month)}&lt;/option&gt;) | onChange event =&gt; setMonthFilter(event.target.value) | unless loading · unless loadError |
| 184 | div | branch branchData[branch].sessions sessions · branchData[branch].attendance attendance | onClick () =&gt; { setSelectedBranch(branch); setDateFilter('All Dates'); setSearchQuery(''); } | unless loading · unless loadError · unless branchList.length === 0 |
| 212 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | — |
| 224 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 235 | select | uniqueDates.map((d, i) =&gt; &lt;option key={i} value={d}&gt;{d}&lt;/option&gt;) | onChange (e) =&gt; setDateFilter(e.target.value) | — |
| 241 | input | Search student or notes... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |

### features/placements/Vacancies.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Vacancies.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 39 | button | Reload Page | onClick () =&gt; window.location.reload() | — |
| 172 | input | — | onChange event =&gt; updateField(name, event.target.value) | — |
| 183 | select | placeholder form[name] && !options.includes(form[name]) && &lt;option value={form[name]}&gt;{form[name]} (current value)&lt;/option&gt; options.map(option =&gt; &lt;option key={option} value={option}&gt;{option | onChange event =&gt; updateField(name, event.target.value) | — |
| 225 | div | field('Date', 'date', &lt;input style={inputStyle} type="text" value={form.date} readOnly aria-readonly="true" /&gt;) field('Company Logo', 'companyLogo', &lt;div&gt; {vacancyToEdit?.companyLogo && !companyLogo | onClick event =&gt; { if (event.target === event.currentTarget) onClose(); } | — |
| 226 | form | vacancyToEdit ? 'Edit Vacancy' : 'Add Vacancy' vacancyToEdit ? `Update ${vacancyToEdit.company \|\| 'this opening'} in the NewsLetter sheet` : 'Create a hiring opening in the NewsLetter sheet' field('Date', 'da | onSubmit handleSubmit | — |
| 232 | button | Close vacancy form | onClick onClose | — |
| 236 | input | — | — | — |
| 239 | input | — | onChange event =&gt; setCompanyLogo(event.target.files?.[0] \|\| null) | — |
| 254 | input | Signed-in placement officer | — | — |
| 262 | input | workMode | onChange () =&gt; updateField('workMode', option) | — |
| 273 | input | experience | onChange () =&gt; updateField('experience', option) | — |
| 277 | input | Specify experience | onChange event =&gt; updateField('experienceOther', event.target.value) | form.experience === 'Other' |
| 280 | textarea | — | onChange event =&gt; updateField('jobDescription', event.target.value) | — |
| 284 | DateInput | — | onChange event =&gt; updateField('interviewDate', event.target.value) | form.interviewPlan === 'Interview Scheduled' |
| 285 | DateInput | — | onChange event =&gt; updateField('lastDate', event.target.value) | — |
| 290 | button | Cancel | onClick onClose | — |
| 291 | button | saving ? &lt;&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Saving…&lt;/&gt; : vacancyToEdit ? 'Save Changes' : 'Submit Opening' | Submit enclosing form | Disabled when saving |
| 568 | button | Add Opening | onClick () =&gt; { setOpeningNotice(''); setOpeningNoticeIsError(false); setVacancyBeingEdited(null); setIsCreateVacancyOpen(true); } | canAddOpening |
| 607 | button | Active Openings ( totalActiveOpenings ) | onClick () =&gt; setActiveTab('Open') | — |
| 608 | button | Expired / Closed ( totalExpiredOpenings ) | onClick () =&gt; setActiveTab('Expired') | — |
| 612 | input | Search ID, Role, Company... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 615 | select | isCourseSpecific ? ( &lt;&gt;&lt;option value="All"&gt;All My Courses&lt;/option&gt;{assignedDomains.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}&lt;/&gt; ) : ( &lt;&gt; &lt;option value="Al | onChange (e) =&gt; setCourseFilter(e.target.value) | !isCourseSpecific \|\| assignedDomains.length &gt; 1 |
| 633 | select | All TPOs uniqueTPOs.map((tpo, i) =&gt; &lt;option key={i} value={tpo}&gt;{tpo}&lt;/option&gt;) | onChange (e) =&gt; setTpoFilter(e.target.value) | isSuperAdmin · !hideTpoFilter |
| 637 | select | All Time uniqueMonths.map((m, i) =&gt; &lt;option key={i} value={m}&gt;{m}&lt;/option&gt;) | onChange (e) =&gt; setMonthYearFilter(e.target.value) | isSuperAdmin |
| 689 | img | — | onError event =&gt; { event.currentTarget.remove(); } | unless loading · unless Object.keys(groupedVacs).length === 0 · companyLogo |
| 711 | div | applicantCount Applied | onClick () =&gt; { setSelectedJob(v); setIsApplicantsModalOpen(true); } | unless loading · unless Object.keys(groupedVacs).length === 0 |
| 718 | button | isExpired ? &lt;Prohibit size={18}/&gt; : &lt;Eye size={18} /&gt; Details | onClick () =&gt; { if(!isExpired) { setSelectedJob(v); setIsJobDetailsModalOpen(true); } } | unless loading · unless Object.keys(groupedVacs).length === 0 · Disabled when isExpired |
| 721 | button | View List | onClick () =&gt; { setSelectedJob(v); setIsApplicantsModalOpen(true); } | unless loading · unless Object.keys(groupedVacs).length === 0 |
| 725 | button | Edit Opening | onClick () =&gt; { setVacancyBeingEdited(v); setIsCreateVacancyOpen(true); } | unless loading · unless Object.keys(groupedVacs).length === 0 · canManageThisVacancy |
| 728 | button | isTpo ? 'Request Deletion' : 'Delete Opening' | onClick () =&gt; deleteVacancy(v) | unless loading · unless Object.keys(groupedVacs).length === 0 · canManageThisVacancy |
| 743 | VacancyCreateModal | — | onClose () =&gt; { setIsCreateVacancyOpen(false); setVacancyBeingEdited(null); } · onCreated (vacancy, result, wasEdited) =&gt; { if (wasEdited) { const originalId = vacancyBeingEdited?.id; setVacancies(previous =&gt; previous.map(item =&gt; String(item.id) === String(originalId) ? { ...it | isCreateVacancyOpen |
| 765 | div | selectedJob.description && ( &lt;div className="modal-desc-box"&gt; &lt;div className="desc-title"&gt;Job Description&lt;/div&gt; &lt;div className="desc-content"&gt;{String(selectedJob.description)}&lt;/div&gt | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsJobDetailsModalOpen(false); } | isJobDetailsModalOpen && selectedJob |
| 772 | button | — | onClick () =&gt; setIsJobDetailsModalOpen(false) | isJobDetailsModalOpen && selectedJob |
| 797 | div | applicantsLoading ? ( &lt;div className="empty-state-card" role="status" style={{ background: 'transparent', border: 'none' }}&gt; &lt;CircleNotch size={38} className="ph-spin" style={{ marginBottom: '12px' }}  | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsApplicantsModalOpen(false); } | isApplicantsModalOpen && selectedJob |
| 804 | button | — | onClick () =&gt; setIsApplicantsModalOpen(false) | isApplicantsModalOpen && selectedJob |
| 830 | a | Call | `tel:${app.phone}` | isApplicantsModalOpen && selectedJob · unless applicantsLoading · unless applicantsError · appsMap[String(selectedJob.id \|\| '').trim()] && appsMap[String(selectedJob.id \|\| '').trim()].length &gt; 0 · app.phone |
| 835 | a | Email | `mailto:${app.email}` | isApplicantsModalOpen && selectedJob · unless applicantsLoading · unless applicantsError · appsMap[String(selectedJob.id \|\| '').trim()] && appsMap[String(selectedJob.id \|\| '').trim()].length &gt; 0 · app.email |

### features/public/Login.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/Login.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 87 | video | IPCS Global introduction | onTimeUpdate (event) =&gt; { if (event.target.duration - event.target.currentTime &lt;= 1) setVideoOpacity(0); } · onEnded navigateToLanding · onError navigateToLanding | — |
| 125 | img | — | onError () =&gt; setTalenzoLogoError(true) | !isLoginPage · unless talenzoLogoError |
| 130 | Link | Explore placements | /placements | !isLoginPage |
| 131 | Link | Hire from IPCS | /placements#hire-from-us | !isLoginPage |
| 155 | Link | Back to home | / | unless !isLoginPage |
| 165 | form | Official email Password error && &lt;div className="portal-login-error" role="alert"&gt;{error}&lt;/div&gt; loading ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Signing in…&lt;/&gt; : &lt;&gt;S | onSubmit handleLogin | unless !isLoginPage |
| 167 | input | name@ipcsglobal.com | onChange (event) =&gt; setLoginId(event.target.value) | unless !isLoginPage |
| 169 | input | Enter your password | onChange (event) =&gt; setPassword(event.target.value) | unless !isLoginPage |
| 171 | button | loading ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Signing in…&lt;/&gt; : &lt;&gt;Sign in &lt;ArrowRight size={18} weight="bold" /&gt;&lt;/&gt; | Submit enclosing form | unless !isLoginPage · Disabled when loading |

### features/public/PublicSiteHeader.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/PublicSiteHeader.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 26 | Link | IPCS Global home | onClick () =&gt; setMenuOpen(false) · / | — |
| 29 | button | menuOpen ? 'Close navigation' : 'Open navigation' | onClick () =&gt; setMenuOpen(value =&gt; !value) | — |
| 36 | Link | link.label | onClick () =&gt; setMenuOpen(false) · link.to | — |
| 38 | Link | Hire from us | onClick () =&gt; setMenuOpen(false) · /placements#hire-from-us | — |
| 41 | Link | Employee Login | onClick () =&gt; setMenuOpen(false) · /login | — |

### features/public/PublicSiteSections.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/PublicSiteSections.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 247 | div | submitted ? &lt;div className="public-corporate-inquiry-success" role="status"&gt;&lt;span&gt;&lt;CheckCircle size={28} weight="fill" /&gt;&lt;/span&gt;&lt;h3&gt;Thank you for reaching out.&lt;/h3&gt;&lt;p&gt;Y | onMouseDown event =&gt; { if (event.target === event.currentTarget && !submitting) onClose(); } | — |
| 249 | button | Close inquiry form | onClick onClose | Disabled when submitting |
| 250 | button | Done | onClick onClose | submitted |
| 250 | form | Full name * Company / organization * Work email * Phone / WhatsApp Location Training area * ['Industrial Automation', 'PLC & SCADA', 'Robotics', 'Building Management Systems', 'Embedded Systems & IoT', 'Digital | onSubmit submitInquiry | unless submitted |
| 252 | input | name | onChange updateField | unless submitted |
| 253 | input | company | onChange updateField | unless submitted |
| 254 | input | email | onChange updateField | unless submitted |
| 255 | input | phone | onChange updateField | unless submitted |
| 256 | input | location | onChange updateField | unless submitted |
| 257 | select | trainingArea | onChange updateField | unless submitted |
| 258 | input | e.g. 15 participants | onChange updateField | unless submitted |
| 259 | textarea | Share your goals, preferred format, or timeframe. | onChange updateField | unless submitted |
| 261 | input | website | onChange updateField | unless submitted |
| 263 | button | submitting ? 'Sending…' : 'Send inquiry' | Submit enclosing form | unless submitted · Disabled when submitting |
| 301 | button | Submit another request | onClick () =&gt; setSubmitted(false) | submitted |
| 301 | form | Company name * Company website Contact person * Work email * Phone / WhatsApp * Job location Position / role * Course or skills needed * Number of openings * Work mode ['Work at Office', 'Hybrid', 'Remote', 'Fi | onSubmit submitInquiry | unless submitted |
| 303 | input | company | onChange updateField | unless submitted |
| 304 | input | https:// | onChange updateField | unless submitted |
| 305 | input | contactPerson | onChange updateField | unless submitted |
| 306 | input | email | onChange updateField | unless submitted |
| 307 | input | phone | onChange updateField | unless submitted |
| 308 | input | location | onChange updateField | unless submitted |
| 309 | input | position | onChange updateField | unless submitted |
| 310 | input | e.g. Industrial Automation, PLC, SCADA | onChange updateField | unless submitted |
| 311 | input | openingCount | onChange updateField | unless submitted |
| 312 | select | workMode | onChange updateField | unless submitted |
| 313 | input | lastDate | onChange updateField | unless submitted |
| 314 | input | qualification | onChange updateField | unless submitted |
| 315 | input | e.g. Fresher or 1–2 years | onChange updateField | unless submitted |
| 316 | input | salary | onChange updateField | unless submitted |
| 317 | input | genderPreference | onChange updateField | unless submitted |
| 318 | textarea | Describe the work, required skills, and selection process. | onChange updateField | unless submitted |
| 319 | textarea | Preferred interview dates, joining timeline, or anything else we should know. | onChange updateField | unless submitted |
| 321 | input | websiteTrap | onChange updateField | unless submitted |
| 323 | button | submitting ? 'Sending…' : 'Send hiring request' | Submit enclosing form | unless submitted · Disabled when submitting |
| 352 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | profilePhotoUrl |
| 361 | a | Connect | person.linkedin.startsWith('http') ? person.linkedin : `https://${person.linkedin}` | person.linkedin |
| 362 | a | Call | teamPhoneHref(person.phone) | person.phone |
| 363 | a | Email | `mailto:${person.email}` | person.email |
| 364 | a | WhatsApp | teamWhatsappHref(person.phone) | person.phone |
| 415 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | logo |
| 433 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | logo |
| 710 | button | Talk with our team | onClick () =&gt; setCorporateInquiryOpen(true) | page === 'corporate-training' |
| 710 | a | Explore programs | #training-programs | page === 'corporate-training' |
| 740 | Link | Discover IPCS Global | /about | page === 'corporate-training' |
| 753 | button | `Play corporate training video ${index + 1}` | onClick () =&gt; setActiveCorporateVideoKey(video.key) | page === 'corporate-training' · unless activeCorporateVideoKey === video.key |
| 754 | a | Open video | embedUrl | page === 'corporate-training' |
| 766 | button | `View ${photo.group} training photo ${photo.index + 1}` | onClick () =&gt; { setActiveCorporateVideoKey(null); setActiveCorporatePhotoIndex(corporateTrainingPhotos.indexOf(photo)); setCorporatePhotoGalleryOpen(true); } | page === 'corporate-training' |
| 767 | img | — | onError event =&gt; { event.currentTarget.closest('.public-corporate-photo-card')?.classList.add('is-unavailable'); } | page === 'corporate-training' |
| 773 | button | See all photos | onClick () =&gt; { setActiveCorporateVideoKey(null); setActiveCorporatePhotoIndex(null); setCorporatePhotoGalleryOpen(true); } | page === 'corporate-training' |
| 785 | button | Connect with our team | onClick () =&gt; setCorporateInquiryOpen(true) | page === 'corporate-training' |
| 805 | a | Learn more about our Team | #team | ['about', 'all'].includes(page) |
| 891 | Link | Meet our hiring partners | #partners | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page === 'placement' |
| 901 | Link | Explore Talentino media | /placements/media?category=talentino | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) |
| 910 | Link | Explore | target | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) |
| 916 | Link | ← Back to placements | /placements | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · posterGalleryPage |
| 927 | a | poster.name | `${API_BASE}${poster.imageUrl}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · unless postersLoading · unless postersError · unless posters.length === 0 · page === 'placement' |
| 936 | a | poster.name | `${API_BASE}${poster.imageUrl}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · unless postersLoading · unless postersError · unless posters.length === 0 · unless page === 'placement' |
| 942 | Link | See all posters | /placements/posters | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · !postersLoading && !postersError && posterTotal &gt; 6 && page === 'placement' |
| 943 | button | Load more posters | onClick () =&gt; loadMore('posters') | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · page !== 'placement-media' · !postersLoading && posterGalleryPage && posterNextOffset !== null |
| 949 | Link | label | `${mediaBasePath}?category=${key}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · mediaPage |
| 950 | button | label | onClick () =&gt; { setMediaTab(key); setMediaOpen(true); setMediaItems([]); setMediaLoaded(false); setMediaLoading(true); setMediaError(false); } | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaPage |
| 961 | img | — | onError event =&gt; { const fallback = `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.id)}&sz=w640`; if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; else event.currentTarget.style.display = 'none'; } | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · page = |
| 970 | button | `Play ${item.name}` | onClick () =&gt; !duplicate && openVideo(item) | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · page = |
| 971 | Link | preview | `${mediaBasePath}?category=${placementCategory}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · page = |
| 974 | button | `Play ${item.name}` | onClick () =&gt; openVideo(item) | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · unless |
| 974 | a | — | `${API_BASE}${item.imageUrl}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · unless mediaError · unless !mediaLoaded && !mediaPage · unless mediaLoaded && !mediaItems.length · unless |
| 977 | Link | See all mediaItems.some(item =&gt; item.mediaType === 'video') ? 'videos' : 'media' | `${mediaBasePath}?category=${placementCategory}` | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · mediaLoaded && mediaItems.length &gt; 0 && !mediaPage |
| 978 | button | Load more | onClick () =&gt; loadMore('media') | ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · mediaPage && mediaLoaded && mediaItems.length &gt; 0 · mediaNextOffset !== null |
| 989 | Link | Client stories | /partners/media?category=clients | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerPreviewPage |
| 989 | Link | Become a partner | /placements#recruiter-partnerships | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerPreviewPage |
| 991 | Link | ← Back to partners | /partners | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · partnerListPage |
| 1016 | Link | See all hiring partners | /partners/all | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerDirectoryPage && partnerCarouselPage && !partnersLoading && !partnersError && partnerTotal &gt; 0 |
| 1017 | Link | See all hiring partners | /partners/all | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · !partnerDirectoryPage && !partnerCarouselPage && partnerTotal &gt; partners.length |
| 1018 | Link | View more companies | /partners/all | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · partnerPreviewPage && !partnersLoading && !partnersError |
| 1019 | button | Load more partners | onClick () =&gt; loadMore('partners') | ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · partnerDirectoryPage && partnerNextOffset !== null |
| 1027 | Link | ← Back to hiring partners | /partners | partnerMediaPage |
| 1029 | Link | label | `/partners/media?category=${key}` | partnerMediaPage |
| 1035 | button | `Play ${item.name}` | onClick () =&gt; setSelectedVideo(item) | partnerMediaPage · unless mediaLoading \|\| !mediaLoaded · unless mediaError · unless !mediaItems.length · item.mediaType === 'video' |
| 1035 | a | — | `${API_BASE}${item.imageUrl}` | partnerMediaPage · unless mediaLoading \|\| !mediaLoaded · unless mediaError · unless !mediaItems.length · unless item.mediaType === 'video' |
| 1038 | button | Load more | onClick () =&gt; loadMore('media') | partnerMediaPage · mediaLoaded && mediaItems.length &gt; 0 · mediaNextOffset !== null |
| 1058 | a | `Open IZIAR e-magazine ${magazineEditionTitle(magazine.name)}` | magazine.webViewUrl \|\| `https://drive.google.com/file/d/${encodeURIComponent(magazine.id)}/view?usp=sharing` | ['updates', 'all'].includes(page) · unless magazinesLoading · unless magazinesError · magazines.length |
| 1059 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | ['updates', 'all'].includes(page) · unless magazinesLoading · unless magazinesError · magazines.length |
| 1063 | a | Browse all IZIAR editions in Drive | magazineFolderUrl | ['updates', 'all'].includes(page) |
| 1070 | Link | Explore placements | /placements | ['updates', 'all'].includes(page) |
| 1077 | Link | ← Back to placements | /placements#vacancies | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · openingsPage |
| 1078 | input | Search opportunities | onChange event =&gt; setVacancySearch(event.target.value) | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · openingsPage && !vacanciesLoading && !vacanciesError |
| 1097 | Link | See all career opportunities | /openings | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · openingCarouselPage |
| 1098 | Link | Browse all opportunities | /openings | ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · placementLandingPage && allOpenings.length &gt; visibleVacancyCount |
| 1102 | CorporateTrainingInquiryModal | — | onClose () =&gt; setCorporateInquiryOpen(false) | corporateInquiryOpen |
| 1103 | div | videoPlaybackError ? &lt;iframe src={`https://drive.google.com/file/d/${encodeURIComponent(selectedVideo.id)}/preview`} title={selectedVideo.name} allow="autoplay; encrypted-media; fullscreen; picture-in-pictur | onClick event =&gt; { if (event.target === event.currentTarget) setSelectedVideo(null); } | selectedVideo |
| 1105 | button | Close video | onClick () =&gt; setSelectedVideo(null) | selectedVideo |
| 1106 | video | selectedVideo.name | onError () =&gt; setVideoPlaybackError(true) | selectedVideo · unless videoPlaybackError |
| 1109 | div | activeCorporatePhotoIndex === null ? &lt;div className="public-corporate-gallery-grid"&gt;{corporateTrainingPhotos.map((photo, index) =&gt; &lt;button type="button" className="public-corporate-gallery-thumb" on | onMouseDown event =&gt; { if (event.target === event.currentTarget) setCorporatePhotoGalleryOpen(false); } | corporatePhotoGalleryOpen |
| 1111 | button | Close photo gallery | onClick () =&gt; setCorporatePhotoGalleryOpen(false) | corporatePhotoGalleryOpen |
| 1113 | button | `Open ${photo.group} photo ${photo.index + 1}` | onClick () =&gt; setActiveCorporatePhotoIndex(index) | corporatePhotoGalleryOpen · activeCorporatePhotoIndex === null |
| 1113 | img | — | onError event =&gt; { event.currentTarget.closest('.public-corporate-gallery-thumb')?.classList.add('is-unavailable'); } | corporatePhotoGalleryOpen · activeCorporatePhotoIndex === null |
| 1114 | button | Previous photo | onClick () =&gt; setActiveCorporatePhotoIndex((activeCorporatePhotoIndex + corporateTrainingPhotos.length - 1) % corporateTrainingPhotos.length) | corporatePhotoGalleryOpen · unless activeCorporatePhotoIndex === null |
| 1114 | button | Next photo | onClick () =&gt; setActiveCorporatePhotoIndex((activeCorporatePhotoIndex + 1) % corporateTrainingPhotos.length) | corporatePhotoGalleryOpen · unless activeCorporatePhotoIndex === null |
| 1114 | button | All photos | onClick () =&gt; setActiveCorporatePhotoIndex(null) | corporatePhotoGalleryOpen · unless activeCorporatePhotoIndex === null |

### layouts/Layout.jsx

[Historical component](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx)

| Line | Control | Label or field | Handler or destination | Condition |
|---:|---|---|---|---|
| 174 | button | label | onClick () =&gt; toggleAdminSection(key) | canCollapseAdminNav |
| 180 | img | — | onError () =&gt; setImgError(true) | — |
| 188 | Navigate | — | /career-hub | — |
| 189 | Navigate | — | /assets/dashboard | — |
| 190 | Navigate | — | /dashboard | — |
| 191 | Navigate | — | /students | — |
| 192 | Navigate | — | /dashboard | — |
| 193 | Navigate | — | /exams/technical?view=results | — |
| 194 | Navigate | — | /exams | — |
| 197 | Navigate | — | /academic | — |
| 210 | img | — | onError () =&gt; setTalenzoLogoError(true) | unless talenzoLogoError |
| 215 | button | notifications.length &gt; 0 && &lt;span style={{ position: 'absolute', top: '-2px', right: '-2px', width: '10px', height: '10px', background: '#ef4444', borderRadius: '50%', border: '2px solid var(--bg-dark)' } | onClick () =&gt; setIsNotifOpen(!isNotifOpen) | — |
| 246 | div | renderAvatar() | onClick () =&gt; setIsDrawerOpen(true) | — |
| 252 | div | !location.pathname.startsWith('/assets') && !['/dashboard', '/trainer', '/academic'].includes(location.pathname) && location.pathname !== '/media/dashboard' && !location.pathname.includes('/academic/') && ( &lt | onClick () =&gt; setIsNotifOpen(false) | — |
| 255 | button | Back to Dashboard | onClick () =&gt; navigate(defaultBackPath) | !location.pathname.startsWith('/assets') && !['/dashboard', '/trainer', '/academic'].includes(location.pathname) && location.pathname !== '/media/dashboard' && !location.pathname.includes('/academic/') |
| 264 | div | !isDesignerWorkspace && !isAssetWorkspace && &lt;div className={`pd-nav-item ${location.pathname === dashboardPath \|\| location.pathname === '/dashboard' ? 'active' : ''}`} onClick={() =&gt; handleNav(dashboar | onClick (e) =&gt; { if(e.target.classList.contains('premium-drawer-overlay')) setIsDrawerOpen(false); } | — |
| 268 | div | — | onClick () =&gt; setIsDrawerOpen(false) | — |
| 282 | div | Dashboard | onClick () =&gt; handleNav(dashboardPath) | !isDesignerWorkspace && !isAssetWorkspace |
| 285 | div | All Branch Events | onClick () =&gt; handleNav('/events') | isDesignerWorkspace |
| 293 | div | Students Directory | onClick () =&gt; handleNav('/students') | showPlacementAndAcademic && !isAssetWorkspace |
| 294 | div | Issue Resolution | onClick () =&gt; handleNav('/issues') | showPlacementAndAcademic && !isAssetWorkspace · showIssues |
| 295 | div | Job & Drive Tracker | onClick () =&gt; handleNav('/tracker') | showPlacementAndAcademic && !isAssetWorkspace · showTracker |
| 296 | div | Reports | onClick () =&gt; handleNav('/reports') | showPlacementAndAcademic && !isAssetWorkspace · showReports |
| 297 | div | Placed Students | onClick () =&gt; handleNav('/placed') | showPlacementAndAcademic && !isAssetWorkspace |
| 298 | div | Student Apps | onClick () =&gt; handleNav('/applications') | showPlacementAndAcademic && !isAssetWorkspace · showStudentApps |
| 299 | div | Hire from us requests | onClick () =&gt; handleNav('/hiring-inquiries') | showPlacementAndAcademic && !isAssetWorkspace · isHiringInboxOwner |
| 300 | div | Delete record approvals | onClick () =&gt; handleNav('/delete-approvals') | showPlacementAndAcademic && !isAssetWorkspace · isHiringInboxOwner |
| 301 | div | Vacancies | onClick () =&gt; handleNav('/vacancies') | showPlacementAndAcademic && !isAssetWorkspace |
| 302 | div | Placement Drives | onClick () =&gt; handleNav('/placement-drives') | showPlacementAndAcademic && !isAssetWorkspace · canViewPlacementDrives && (!isTpo \|\| isSuperAdmin) |
| 303 | div | Clients & Partners | onClick () =&gt; handleNav('/clients') | showPlacementAndAcademic && !isAssetWorkspace · canViewClients |
| 309 | div | Events | onClick () =&gt; handleNav('/events') | showPlacementAndAcademic && !isAssetWorkspace |
| 310 | div | Talentino | onClick () =&gt; handleNav('/talentino') | showPlacementAndAcademic && !isAssetWorkspace |
| 311 | div | Training & Academics | onClick () =&gt; handleNav('/academic') | showPlacementAndAcademic && !isAssetWorkspace · isAcademicTrainer |
| 312 | div | Study Materials | onClick () =&gt; handleNav('/study-materials') | showPlacementAndAcademic && !isAssetWorkspace · showStudyMaterials |
| 313 | div | Exams Hub | onClick () =&gt; handleNav('/exams') | showPlacementAndAcademic && !isAssetWorkspace · showExams |
| 321 | div | Media & Design Studio | onClick () =&gt; handleNav('/media/dashboard') | isSuperAdmin \|\| isDesigner |
| 327 | div | Asset Management | onClick () =&gt; handleNav('/assets/dashboard') | (isSuperAdmin \|\| isBranchManager \|\| isAssetManager) && !isDesigner && !isTerritoryManager |
| 336 | div | Manage Branches | onClick () =&gt; handleNav('/branches') | showManageAdmin |
| 339 | div | Corporate Training | onClick () =&gt; handleNav('/admin/corporate-training') | showManageAdmin |
| 342 | div | Manage Courses | onClick () =&gt; handleNav('/courses') | showManageAdmin |
| 345 | div | User Management | onClick () =&gt; handleNav('/users') | showManageAdmin |
| 348 | div | Security Logs | onClick () =&gt; handleNav('/security-logs') | showManageAdmin |
| 355 | div | Placement Reconciliation | onClick () =&gt; handleNav('/placement-reconciliation') | isHiringInboxOwner |
| 360 | div | News & Blog | onClick () =&gt; handleNav('/career-hub') | !isAssetWorkspace |
| 361 | div | GamePal | onClick () =&gt; handleNav('/game-pal') | !isAssetWorkspace |
| 366 | div | Settings | onClick () =&gt; handleNav('/settings') | !isDesignerWorkspace && !isAssetWorkspace |
| 375 | button | Logout | onClick handleLogout | — |

**1438 control declarations across 74 components.**

## Appendix B. Historical backend endpoint index

Includes shared, administrator, staff and public routes. The registration line shows the immediate handler or middleware. Group middleware and controller-level access checks apply as well.

| Method | Endpoint | Registration line | Handler or route middleware |
|---|---|---:|---|
| GET | /health | 75 | (_req, res) =&gt; res.json({ success: true, service: 'worker' })); |
| POST | /api/auth/login | 296 | captureLoginAttempt, loginAddressRateLimit, loginRateLimit, controllers.login); |
| POST | /api/auth/verify-session | 297 | controllers.verifySession); |
| POST | /api/audit/interactions | 381 | (req, res, next) =&gt; { |
| POST | /api/audit/automation-events | 419 | automationAuditRateLimit, (req, res) =&gt; { |
| GET | /api/career-hub | 471 | requireSession('portal'), careerHubControllers.getCareerFeed); |
| GET | /api/courses | 472 | requireSession('portal'), controllers.getCourses); |
| POST | /api/tpo/dashboard-stats | 493 | controllers.getDashboardStats); |
| GET | /api/tpo/notifications | 494 | requireSession('portal'), controllers.getNotifications); |
| POST | /api/tpo/students | 495 | controllers.getStudents); |
| POST | /api/tpo/students/update-student | 496 | controllers.updateStudent); |
| POST | /api/tpo/applications | 497 | controllers.getApplications); |
| POST | /api/tpo/applications/update | 498 | upload.single('offerLetterFile'), controllers.updateApplication); |
| POST | /api/tpo/applications/update-log | 499 | upload.single('offerLetterFile'), controllers.updatePlacementLog); |
| POST | /api/tpo/applications/update-placed | 500 | upload.single('offerLetterFile'), controllers.updatePlacedStudent); |
| POST | /api/tpo/applications/add | 501 | upload.single('offerLetterFile'), controllers.addApplication); |
| POST | /api/tpo/applications/direct-interview | 502 | controllers.addDirectInterview); |
| POST | /api/tpo/applications/email-student | 503 | controllers.emailStudent); |
| GET | /api/tpo/vacancies | 504 | controllers.getVacancies); |
| GET | /api/tpo/vacancies/form-options | 505 | requireSession('vacancies-write'), controllers.getVacancyFormOptions); |
| POST | /api/tpo/vacancies/add | 506 | requireSession('vacancies-write'), parseVacancyLogo, controllers.addVacancy); |
| PUT | /api/tpo/vacancies/:jobId | 507 | requireSession('vacancies-write'), parseVacancyLogo, controllers.updateVacancy); |
| DELETE | /api/tpo/vacancies/:jobId | 508 | requireSession('vacancies-write'), controllers.deleteVacancy); |
| GET | /api/tpo/events | 509 | requireSession('portal'), controllers.getEvents); |
| GET | /api/tpo/branches | 510 | requireSession('events-write'), controllers.getBranches); |
| POST | /api/tpo/events/add | 511 | requireSession('events-write'), upload.single('posterFile'), controllers.addEvent); |
| POST | /api/tpo/events/:eventKey/cancel | 512 | requireSession('events-write'), controllers.cancelEvent); |
| POST | /api/tpo/events/:eventKey/reschedule | 513 | requireSession('events-write'), controllers.rescheduleEvent); |
| POST | /api/tpo/issues | 514 | controllers.getIssues); |
| POST | /api/tpo/issues/update | 515 | controllers.updateIssue); |
| POST | /api/tpo/reports | 516 | controllers.getReports); |
| GET | /api/tpo/reports/recipients | 517 | controllers.getMonthlyReportRecipients); |
| POST | /api/tpo/reports/send | 518 | controllers.sendMonthlyTpoReport); |
| POST | /api/tpo/reports/send-branch | 519 | controllers.sendMonthlyBranchReport); |
| POST | /api/tpo/placed-students | 520 | controllers.getPlacedStudents); |
| POST | /api/tpo/placed-students/classification-suggestion | 521 | controllers.getPlacementClassificationSuggestion); |
| POST | /api/tpo/placed-students/delete | 522 | requireSession('portal'), controllers.deletePlacedStudent); |
| GET | /api/tpo/delete-requests | 523 | requireSession('portal'), controllers.getTpoDeleteRequests); |
| POST | /api/tpo/delete-requests/:requestId/review | 524 | requireSession('portal'), controllers.reviewTpoDeleteRequest); |
| POST | /api/tpo/talentino | 525 | controllers.getTalentino); |
| POST | /api/tpo/clients | 526 | controllers.getClients); |
| GET | /api/public/partners | 527 | controllers.getPublicPartners); |
| GET | /api/public/placement-team | 528 | controllers.getPublicPlacementTeam); |
| GET | /api/public/openings | 529 | controllers.getPublicOpenings); |
| POST | /api/public/corporate-training-inquiries | 530 | publicInquiryRateLimit, controllers.submitCorporateTrainingInquiry); |
| POST | /api/public/hiring-inquiries | 531 | publicInquiryRateLimit, controllers.submitHiringInquiry); |
| GET | /api/placement/hiring-inquiries | 532 | requireSession('hiring-inquiries'), controllers.getHiringInquiries); |
| GET | /api/placement/hiring-inquiries/tpos | 533 | requireSession('hiring-inquiries'), controllers.getHiringInquiryTpos); |
| POST | /api/placement/hiring-inquiries/assign | 534 | requireSession('hiring-inquiries'), controllers.assignHiringInquiry); |
| GET | /api/public/mou/:token | 535 | controllers.getMouByToken); |
| GET | /api/public/placement-posters | 536 | controllers.getPublicPlacementPosters); |
| GET | /api/public/placement-posters/:fileId | 537 | controllers.streamPublicPlacementPoster); |
| GET | /api/public/team-photos | 538 | controllers.getPublicTeamPhotos); |
| GET | /api/public/team-photos/:fileId | 539 | controllers.streamPublicTeamPhoto); |
| GET | /api/public/magazines | 540 | controllers.getPublicMagazines); |
| GET | /api/tpo/clients/:id | 541 | controllers.getClientById); |
| POST | /api/tpo/clients/update | 542 | upload.single('logoFile'), controllers.updateClient); |
| POST | /api/tpo/clients/request-mou | 543 | controllers.requestMou); |
| POST | /api/tpo/clients/submit-mou | 544 | mouSubmitRateLimit, parseMouUploads, controllers.submitMou); |
| POST | /api/tpo/clients/add | 545 | upload.single('logoFile'), controllers.addClient); |
| POST | /api/tpo/profile/update-photo | 546 | requireSession('portal'), upload.single('photo'), controllers.updatePhoto); |
| GET | /api/tpo/drives | 547 | requireSession('placement-drive'), controllers.getDrives); |
| POST | /api/tpo/drives/update | 548 | requireSession('placement-drive'), controllers.updateDriveStatus); |
| GET | /api/tpo/trigger-resumes | 549 | requireSession('portal-admin'), controllers.triggerDailyCron); |
| GET | /api/tpo/test-daily-mail | 552 | requireSession('portal-admin'), controllers.triggerDailyCron); |
| GET | /api/admin/users | 558 | controllers.getAdminUsers); |
| POST | /api/admin/users/add | 559 | controllers.addAdminUser); |
| POST | /api/admin/users/update | 560 | controllers.updateAdminUser); |
| POST | /api/admin/users/profile-photo | 561 | upload.single('photo'), controllers.updateAdminUserPhoto); |
| POST | /api/admin/users/delete | 562 | controllers.deleteAdminUser); |
| GET | /api/admin/courses | 563 | controllers.getCourses); |
| POST | /api/admin/courses/add | 564 | controllers.addCourse); |
| POST | /api/admin/courses/delete | 565 | controllers.deleteCourse); |
| GET | /api/admin/security-logs | 566 | controllers.getSecurityLogs); |
| GET | /api/admin/placement-reconciliation | 567 | requirePlacementReconciliationOwner, controllers.getPlacementReconciliation); |
| POST | /api/admin/placement-reconciliation/refresh | 568 | requirePlacementReconciliationOwner, controllers.refreshPlacementReconciliation); |
| POST | /api/admin/placement-reconciliation/repair-manual-saves | 569 | requirePlacementReconciliationOwner, controllers.repairManualPlacementSaves); |
| POST | /api/admin/placement-reconciliation/rebuild | 570 | requirePlacementReconciliationOwner, controllers.rebuildPlacedStudentProjection); |
| GET | /api/admin/placement-audit | 571 | requirePlacementReconciliationOwner, controllers.getPlacementAudit); |
| POST | /api/admin/trigger-resume-delivery | 572 | controllers.triggerDailyCron); |
| POST | /api/admin/company-opening-report | 573 | requirePlacementReconciliationOwner, controllers.triggerCompanyOpeningReport); |
| GET | /api/admin/corporate-training-inquiries | 574 | controllers.getCorporateTrainingInquiries); |
| POST | /api/admin/corporate-training-inquiries/assign | 575 | controllers.assignCorporateTrainingInquiry); |
| GET | /api/admin/branches | 576 | controllers.getBranches); |
| POST | /api/admin/branches/add | 577 | controllers.addBranch); |
| POST | /api/admin/branches/update | 578 | controllers.updateBranch); |
| POST | /api/admin/branches/delete | 579 | controllers.deleteBranch); |
| GET | /api/admin/trainer-logs | 580 | controllers.getTrainerLogs); |
| POST | /api/admin/trainer-logs/add | 581 | controllers.addTrainerLog); |
| POST | /api/admin/trainer-logs/update | 582 | controllers.updateTrainerLog); |
| GET | /api/lms/materials | 588 | controllers.getMaterials); |
| GET | /api/lms/materials/:materialId/view | 589 | controllers.getMaterialViewLink); |
| POST | /api/lms/materials/add | 590 | requireSession('learning-write'), controllers.addMaterial); |
| POST | /api/lms/materials/update | 591 | requireSession('learning-write'), controllers.updateMaterial); |
| POST | /api/lms/materials/delete | 592 | requireSession('learning-write'), controllers.deleteMaterial); |
| GET | /api/exams/questions | 595 | controllers.getQuestions); |
| POST | /api/exams/questions/add | 596 | requireSession('exam-manager'), controllers.addQuestion); |
| POST | /api/exams/questions/update | 597 | requireSession('exam-manager'), controllers.updateQuestion); |
| POST | /api/exams/questions/delete | 598 | requireSession('exam-manager'), controllers.deleteQuestion); |
| GET | /api/exams/results | 599 | controllers.getResults); |
| GET | /api/aptitude/questions | 600 | controllers.getAptQuestions); |
| GET | /api/aptitude/results | 601 | controllers.getAptResults); |
| POST | /api/aptitude/questions/add | 602 | requireSession('portal-admin'), controllers.addAptQuestion); |
| POST | /api/aptitude/questions/update | 603 | requireSession('portal-admin'), controllers.updateAptQuestion); |
| POST | /api/aptitude/questions/delete | 604 | requireSession('portal-admin'), controllers.deleteAptQuestion); |
| GET | /api/talentino-exams/questions | 611 | controllers.getTalExamQuestions); |
| GET | /api/talentino-exams/results | 612 | controllers.getTalExamResults); |
| POST | /api/talentino-exams/questions/add | 613 | requireSession('portal-admin'), controllers.addTalExamQuestion); |
| POST | /api/talentino-exams/questions/update | 614 | requireSession('portal-admin'), controllers.updateTalExamQuestion); |
| POST | /api/talentino-exams/questions/delete | 615 | requireSession('portal-admin'), controllers.deleteTalExamQuestion); |
| POST | /api/tpo/activity | 616 | requireSession('portal'), controllers.updateTpoActivity); |
| GET | /api/v1/assets/form-data | 621 | assetControllers.getRegistrationData); |
| POST | /api/v1/assets/add | 622 | requireSession('asset-operations'), upload.single('photo'), assetControllers.addAsset); |
| GET | /api/v1/assets | 623 | assetControllers.getAssets); |
| GET | /api/v1/assets/:assetId/details | 624 | assetControllers.getAssetDetails); |
| POST | /api/v1/assets/:assetId/qr-label | 625 | assetControllers.registerAssetQrLabel); |
| POST | /api/v1/assets/assign | 626 | requireSession('asset-operations'), upload.fields([{ name: 'photo', maxCount: 1 }, { name: 'returnPhoto', maxCount: 1 }]), assetControllers.assignAsset); |
| POST | /api/v1/assets/return | 627 | requireSession('asset-operations'), upload.single('photo'), assetControllers.returnAsset); |
| GET | /api/v1/assets/dashboard | 628 | assetControllers.getAssetDashboardStats); |
| GET | /api/v1/assets/activity | 629 | assetControllers.getAssetActivity); |
| GET | /api/v1/assets/notifications | 630 | assetControllers.getAssetNotifications); |
| GET | /api/v1/assets/approvals | 631 | assetControllers.getAssetApprovals); |
| POST | /api/v1/assets/approvals/:requestId/decision | 632 | requireSession('asset-operations'), assetControllers.decideAssetApproval); |
| GET | /api/v1/assets/inventory | 635 | assetControllers.getInventory); |
| POST | /api/v1/assets/inventory/add | 636 | requireSession('asset-operations'), assetControllers.addInventory); |
| POST | /api/v1/assets/inventory/stock | 637 | requireSession('asset-operations'), assetControllers.updateStock); |
| GET | /api/v1/assets/transfers | 639 | assetControllers.getTransfers); |
| POST | /api/v1/assets/transfers/request | 640 | requireSession('asset-operations'), assetControllers.requestTransfer); |
| POST | /api/v1/assets/transfers/approve | 641 | requireSession('asset-operations'), assetControllers.approveTransfer); |
| POST | /api/v1/assets/transfers/reject | 642 | requireSession('asset-operations'), assetControllers.rejectTransfer); |
| POST | /api/v1/assets/transfers/receive | 643 | requireSession('asset-operations'), assetControllers.receiveTransfer); |
| POST | /api/v1/assets/notifications/summary | 644 | assetControllers.sendAssetSummaryEmail); |
| GET | /api/v1/assets/maintenance | 646 | assetControllers.getMaintenance); |
| POST | /api/v1/assets/maintenance/report | 647 | assetControllers.reportMaintenance); |
| POST | /api/v1/assets/maintenance/resolve | 648 | assetControllers.resolveMaintenance); |
| POST | /api/v1/assets/config/category | 651 | requireSession('asset-admin'), assetControllers.addCategory); |
| POST | /api/v1/assets/config/subcategory | 652 | requireSession('asset-admin'), assetControllers.addSubcategory); |
| POST | /api/v1/assets/config/asset-type | 653 | requireSession('asset-admin'), assetControllers.addAssetType); |
| POST | /api/v1/assets/config/location | 654 | requireSession('asset-admin'), assetControllers.addLocation); |
| POST | /api/v1/assets/config/vendor | 655 | requireSession('asset-admin'), assetControllers.addVendor); |
| POST | /api/v1/assets/documents/upload | 658 | upload.single('file'), assetControllers.uploadAssetDocument); |
| POST | /api/v1/assets/dispose | 659 | requireSession('asset-operations'), assetControllers.disposeAsset); |
| GET | /api/design/tasks | 667 | designControllers.getDesignDashboardData); |
| POST | /api/design/upload | 668 | upload.single('file'), designControllers.uploadDesignFile); |
| POST | /api/design/social | 669 | designControllers.trackSocialMedia); |
| POST | /api/design/sync-existing | 670 | designControllers.syncExistingPlacements); |
| POST | /api/design/category | 672 | designControllers.addDesignCategory); |
| POST | /api/design/task | 673 | designControllers.createManualTask); |
| GET | /api/academic/training | 681 | academicControllers.getTrainingData); |
| GET | /api/academic/data | 682 | academicControllers.getAcademicData); |
| GET | /api/academic/attendance/register | 683 | academicControllers.getAttendanceRegister); |
| POST | /api/academic/training/add | 684 | academicControllers.addTraining); |
| POST | /api/academic/training/update | 685 | academicControllers.updateTraining); |
| POST | /api/academic/batches/add | 686 | academicControllers.addBatch); |
| POST | /api/academic/batches/update | 687 | academicControllers.updateBatch); |
| POST | /api/academic/sessions/add | 688 | academicControllers.addSession); |
| POST | /api/academic/topics/add | 689 | academicControllers.addAcademicTopic); |
| POST | /api/academic/students/update | 690 | academicControllers.updateStudentAcademics); |
| POST | /api/academic/attendance/update | 691 | academicControllers.updateAttendance); |
| POST | /api/academic/attendance/mark-day | 692 | academicControllers.markDailyAttendance); |
| POST | /api/academic/attendance/import-master | 693 | academicControllers.importLegacyMasterAttendance); |
| POST | /api/academic/leaves/review | 694 | academicControllers.reviewLeaveRequest); |
| POST | /api/academic/diary/add | 695 | academicControllers.addDiaryEntry); |

**163 historical backend route declarations.**
