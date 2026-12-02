# IPCS TPO Portal — Google Sheets integration and operating guide

**Repository baseline:** `283f8b3`, 2 December 2026, 10:27 IST. **Audience:** portal operators, developers and migration reviewers.

## 1. When the portal was connected

The earliest verifiable implementation is **20 August 2026 at 3:01:14 PM IST**, commit `2b2eef3`. Its `backend/server.js` imports `GoogleSpreadsheet`, constructs the workbook client, loads the workbook metadata and reads student, applications, vacancy, event, issues, Talentino schedule and attendance, and company rows. It also looks up individual rows for updates. Sheets was already part of the system in the first surviving commit. This is the earliest repository evidence. Verifying the first successful local or production request requires historical host logs, Google Cloud API records, or audit records tied to the original service account and workbook. A Git author timestamp cannot establish that request date.

| Date (IST) | Evidence | Change |
|---|---|---|
| 20 Aug 2026 | `2b2eef3`, `963aa3a`, `94f4cb0` | Sheets-backed backend is present. Later same-day commits update the frontend's backend URL and Vercel routing. |
| 21 Aug 2026 | `b94e94c`, `18a5faa`, `c3e9761` | Apps Script mail path added alongside SMTP. Event save and calendar mapping improved. |
| 25 Aug 2026 | `5bfa4bd`, `aa97e05` | Staff Contact/User integration and backend controller restructuring. |
| 8–21 Sep 2026 | `4bdded2`, `28be494`, `160d8f5` | Asset, design, and attendance modules enter repository history. |
| 15 Oct 2026 | `f63443b`, `111ada6`, `8408494` | Four-workbook migration guide committed. Cache startup and metadata request volume addressed. |
| 26 Oct–12 Nov 2026 | `989f911`, `ebc6149`, `d07e241` | Database schema and migration work appears. Asset workbook migration and initialization are hardened. MySQL pool enters recorded history. |
| 20–29 Nov 2026 | `0c89891`, `553dd85` | Additional MySQL migration and archive compatibility work. |
| 1–2 Dec 2026 | `6dace90`, `4206914`, `50be4de`, `283f8b3` | Archive-backed staff authentication and sessions, retry of dropped DB reads, and fixed archive columns. |

The initial server was a single Express entry point. It loaded workbook metadata at lines 85 and 131, read the core tabs in parallel at lines 96–98, and handled login from line 128. Student update, application update and issue update fetched a specific row at lines 216, 299 and 400, respectively. Vacancies and events had listing routes at lines 374 and 381. The initial client flow already had company update, MoU request and MoU submission routes at lines 518, 555 and 585. These line references are for commit `2b2eef3`.

The split guide records 48 copied tabs from the Placement Ecosystem and Academic workbooks and a new Hiring Inquiries tab. The copy was performed on Google's side to retain formatting, formulas and values. The original workbooks were retained as rollback copies at that milestone. The seven supplied files and their 94 tabs form the live inventory in Appendix A. Extra workbooks or tabs referenced in code can exist outside those seven.

## 2. How a request flows

1. React/Vite renders a public page or staff workspace. Browser requests go to the Express API. The browser receives JSON and displays loading, success or error states. Google service-account credentials belong on the backend.
2. Express applies request limits, CORS, API middleware and route-specific authentication. Protected requests validate the session, then apply role, assigned branch, assigned course and other endpoint-specific access rules. Public inquiry and signing routes have separate controls.
3. The controller normalizes input, selects the relevant module and reads the cache or fetches the required tab/range. Core tab names resolve to configured workbook groups. Asset and design modules configure their workbooks separately.
4. In Google Sheets mode, the backend authenticates with a service-account JWT and uses the Google Sheets v4 API and the `google-spreadsheet` library. A workbook ID identifies a file, a tab title/ID identifies an individual worksheet and A1 notation identifies the cell range. Column labels map row arrays to business fields.
5. A write may append a row, update an existing row, apply a batch change, or delete a row after its approval checks. Relevant operations update or refresh the cache and may also synchronize a derived view, append an audit record or trigger email. These steps can have different outcomes. A saved business record can coexist with a queued email or a failed audit append.
6. Drive handles uploaded binary files on routes that require uploads. Sheets holds file references and metadata. The email Apps Script template delivers mail and reports quota. The Drive upload bridge and the portal audit bridge are separate Apps Script concerns.

### Startup, cache and consistency

- Backend startup loads environment variables, constructs source adapters and starts cache loading unless `SKIP_INITIAL_SHEET_CACHE_REFRESH=true`. Core lookups use the configured group IDs. Metadata for an unavailable workbook may be skipped while healthy workbooks remain available.
- The earlier split guide describes polling every two minutes. The inspected current core code schedules `refreshCache` every **five minutes**. Current metadata caching defaults to five minutes with a 15-second minimum. Refresh work is shared while in flight. Failed refreshes retain available cached data and use bounded retry backoff from one minute to ten minutes. Direct module reads and writes can follow different timing.
- Workbook splitting improves organization. Batched reads reduce requests. A split across workbooks using the same API project does not increase that project's API quota.
- Row numbers can change after inserts and deletes. Prefer stable business keys for reconciliation and confirm the target row before edits. Preserve existing header spellings, order, and aliases. Two tabs may represent different stages of one workflow. A dashboard or backup can contain derived rows that must be excluded from business totals.

## 3. Set up the Sheets-backed portal from zero

1. Use an organization-controlled Google Cloud project. Enable Google Sheets API. Enable Google Drive API where the configuration uses direct Drive access. Create or select the backend service account and provision the credential using the organization's approved secret process.
2. Create or restore the required workbooks. Share the specific files with the service account at the permission level required by the workflow. Reads need access and writes require edit access. Use copies for testing. Check every workbook individually because access to one file does not imply access to another.
3. In a local checkout install dependencies separately in `backend` and `frontend` with `npm ci`. Use the appropriate Node runtime for the checkout. Inspect `backend/.env.example`, `backend/package.json`, `frontend/package.json`, and the frontend API client before starting.
4. Configure the backend only with the required group IDs and secret variables below. Store production secrets in the host's configuration. The private key parser converts escaped newline sequences to actual newlines. Keep secrets, personal records, session tokens and queued email payloads out of logs, version control and frontend builds.
5. Choose the Sheets mode deliberately. On the current code, disable the archive adapter and ensure normalized MySQL feature flags and any write guard follow the intended staging setup. Verify the effective source before creating records. Use a single worker instance in a Sheets-era deployment to avoid duplicate jobs and unnecessary cache traffic.
6. Start the backend with `npm start` from `backend` and the frontend with `npm run dev` from `frontend`. Set `VITE_API_BASE` to the intended backend API origin using the conventions in `frontend/src/services/apiConfig.js`. For deployment configure the backend allowed origin, port, and worker role. Point both applications at the intended environment before testing.
7. Confirm workbook metadata, required headers, cache readiness and a staff login. Check a scoped read. On staging, create a synthetic record, verify the exact destination tab and identifiers, update it, verify dashboard visibility and audit, exercise queued mail using a controlled recipient, then remove test records. Confirm each test from both the UI and the data source.

| Setting | Purpose |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` | Authenticate the backend as the Google service account. |
| `STUDENT_DATA_SPREADSHEET_ID` | Student directory, diary and leave workbook. |
| `PLACEMENT_SPREADSHEET_ID` | Vacancies, companies, events, registrations, placement trackers and inquiries. |
| `LEARNING_SPREADSHEET_ID` | Courses, study materials, exams, Talentino and academic records. |
| `OPERATIONS_SPREADSHEET_ID` | Staff, issues, session state, queues, audit and requests. |
| `ASSET_SPREADSHEET_ID`, `ASSET_LEGACY_SPREADSHEET_ID` | Asset workbook and legacy asset migration source. |
| `DESIGN_SPREADSHEET_ID` | Design and creative-management workbook. |
| `SPREADSHEET_ID`, `ACADEMIC_SPREADSHEET_ID` | Legacy source configuration used by applicable compatibility paths. |
| `PORTAL_AUDIT_SPREADSHEET_ID` | Separate portal-audit workbook when the Sheets audit path applies. |
| `PORTAL_SERVICE_ROLE` | `all` runs API and jobs, `api` runs API only, `worker` runs jobs and health checks. |
| `MAIL_QUEUE_ENCRYPTION_KEY` | Stable secret for queued mail that must remain decryptable across restarts. |
| `MYSQL_SHEET_ARCHIVE_ENABLED`, `MYSQL_ENABLED`, feature flags | Choose storage paths and gate normalized MySQL features. Review the actual source adapter before changing these. |

## 4. Workflow and data ownership

| User operation | Sheets-era flow and outputs | Main implementation |
|---|---|---|
| Staff login and access | Staff identity and role/scope are resolved through Contact/User and applicable legacy compatibility data. Session validation checks current account state and persisted session version on applicable paths. Security activity is recorded separately. Branch/course assignment limits what staff can view or change. | `server.js`, `config.js`, `rolePolicy.js`, `sessionTokens.js`, `passwords.js` |
| Student directory and approvals | Student identity, course, branch, profile and placement fields are read from Data. Edits requiring approval enter Student_Edit_Requests before approved changes reach the student record. Diary and leave are separate records. | `controllers.js`, `academicControllers.js` |
| Vacancy management | Staff create or update vacancy fields in NewsLetter. Job ID links vacancy to applicants. Controller rules handle vacancy status/expiry and access. Company/logo references support display and downstream reporting. | `controllers.js`, `mysqlVacancyManagement.js` |
| Companies and MoUs | Clients holds company and contact information, document status and signing metadata. The public signing flow checks the token and expiry. Document and resume links/uploads feed mail delivery and company records. | `server.js`, `controllers.js`, `driveUploads.js`, `emailService.js` |
| Events and drive registration | Event stores time, branch, course, event/drive IDs, attendance mode, status and mail result. Drive_Registration holds student registrations and interview details. Create, reschedule and cancellation take separate action paths. Notifications preserve route-generated recipients and CC. Talentino events also interact with learning/attendance workflows. | `controllers.js`, `emailService.js`, `talentinoSessionMatch.js` |
| Job applications and placement outcomes | Opening_Applied is the application view. TPO_Log records TPO updates, history and placement outcome details. Placed_Students is a distinct placed-outcome view maintained from placement data. The rebuild path can back up the prior view. Applicable placed statuses flow back to Data. Outcome eligibility, identity and deduplication follow placement helpers. | `placementRecords.js`, `placementMetrics.js`, `config.js`, `controllers.js` |
| Correction, reconciliation and deletion | Normalize identities and outcomes, inspect mismatches, review authorized requests, write corrected records, update relevant views and record audit. TPO_Delete_Requests stores request and execution details. Placement_Audit_Log captures actions and prior/new statuses. | `placementReconciliation.js`, `placementAudit.js`, `controllers.js` |
| Targets, dashboard and reports | TPO_Stats contains monthly targets and activity reporting. Dashboard and reports combine branch, student, placement and activity inputs under scope/month filters. Target mail applies roster and email/target checks on the relevant path. | `dashboardStats.js`, `placementMetrics.js`, `tpoTargetAssignmentMail.js` |
| Public inquiries | Corporate training and hiring use separate inbox tabs. Forms validate and rate limit requests. Authorized staff assign inquiries to branch/TPO, track status and record notification outcomes. | `server.js`, `controllers.js`, `mysqlInquiryService.js` |
| Support issues | Issues holds reported problem, status and remarks. Staff review and update under portal authorization. The gated shared MySQL path links issues to student profiles. | `controllers.js`, `mysqlSupportIssueService.js` |
| Courses, LMS and exams | Courses provides course titles. Study_Materials holds course/topic/file metadata and links. Tech, Aptitude and Talentino each have question and result tabs. Keep question IDs, correct options, scoring and attempt output tied to the correct exam module. | `controllers.js`, `server.js` |
| Academic delivery and leave | Training links students, courses, batch and trainer. Batches, Topics and Sessions represent academic scheduling. Attendance, Topic_Progress, Diary, Trainer_Remarks, Assignments, Assessments, Assessment_Results, Activities, certificates and corrections represent separate academic entities. Several tabs lacked headers in the earlier inspection. Tab presence alone does not establish implemented entry points. | `academicControllers.js`, `mysqlAcademicLeaveService.js` |
| Talentino | Schedule and attendance reconcile session ID, calendar date and student/branch context. Online submissions are reviewed separately. The current core group map places Talentino_Online_Attendance under Learning, while the supplied workbook inspection found a tab named Talentino_Online_Attendance in Placements. Confirm the active tab in the effective runtime before reconciling records. The daily report log tracks branch delivery. | `controllers.js`, `config.js`, `talentinoSessionMatch.js` |
| Assets and inventory | Category, subcategory and asset type masters establish IDs and taxonomy. Register and Inventory distinguish tracked assets from quantity-based stock. Assignment, transfers, maintenance, transaction history, audits, QR, approvals, disposal, vendors, documents and location tabs capture their respective state and history. | `assetConfig.js`, `assetTaxonomy.js`, `assetControllers.js`, `mysqlAssetManagement.js` |
| Creative management | Design_Tasks tracks assignments and session completion. Design_Files stores versioned Drive links. Categories and settings control classification and folder references. Social Media holds publication status and Activity Log holds actions. | `designControllers.js`, `server.js` |
| GamePal | The supplied workbook contains Stats, Logs, Challenges, Rooms, and Room Members. These represent scores/streaks, play events, head-to-head outcomes, room lifecycle and membership. The supplied TPO repository does not establish all Student Portal/GamePal runtime entry points. | Supplied GamePal workbook |
| Cross-cutting audit and jobs | Security, placement and API audit have different destinations. PortalAuditBridge supports a separate Apps Script integration. Authoritative business state should be checked alongside audit results and mail delivery outcomes. | `portalAuditLog.js`, `PortalAuditBridge.gs`, `server.js` |

## 5. Email from trigger through finish

| Business purpose | Sender key | Config prefix |
|---|---|---|
| Drive notices and reminders | placement | PLACEMENT |
| Company MoUs and resumes | company | COMPANY |
| Interviews and registration | recruitment | INTERVIEW |
| Welcome, Talentino and account mail | portal | PORTAL |
| Shared backup | fallback | FALLBACK |

1. A controller or scheduled job creates the subject, message body, recipients, CC/BCC, attachments and delivery context. Queueing preserves the message fields. Validate the intended recipients using a staging record before sending.
2. Each sender can have an Apps Script web app and Gmail SMTP configured. The account-specific variables follow `<PREFIX>_APPS_SCRIPT_URL`, `<PREFIX>_APPS_SCRIPT_SECRET`, `<PREFIX>_APP_PASSWORD`. Use the backend and script secret stores, with a separate secret for each Apps Script deployment. The script checks recipient quota and supports quota and send actions.
3. The inspected sender code attempts Apps Script, then SMTP over IPv4 and IPv6 as configured, then the shared fallback account. In `sendThroughAccount`, an Apps Script quota rejection is recorded and can fall through to SMTP. An account-level quota gate or SMTP quota rejection can end that account's attempt early. The live dashboard's failover note described a direct fallback on explicit Apps Script quota exhaustion. For the deployment, confirm the running build and inspect provider attempts by delivery ID.
4. The portal counts recipients across To, CC and BCC and tracks quota by sender. Apps Script provides the executing account's live quota. SMTP remaining capacity is a portal estimate based on usage seen by the portal.
5. Temporary failures can queue an encrypted payload. Audit the final result in Mail, individual provider outcomes in MailDeliveryAttempts, recipient usage in EmailQuotaUsage and queue state in EmailQueue. Quota problems can retry on a different schedule from transient network errors. A delivery attempt with an uncertain outcome enters review before any manual resend. Find the delivery ID and confirm Sent-folder or recipient evidence first.
6. Mail_Usage_Dashboard and Mail_Usage_History summarize usage. Delivery recipient counts, message counts and queue events measure different things. Avoid summing them as one total.

### Scheduled operations (IST)

- **08:00 daily** — daily automation calls `runDailyCron`. Read its current feature switches and report behavior before manually invoking it.
- **08:30 daily** — previous-day Talentino branch attendance report, with a branch/date delivery ledger.
- **09:00 on the first of the month** — monthly referral mail when explicitly enabled.
- Mail usage dashboard refresh and queue processing run independently. Scheduled mail reports default to **08:15 daily**, **08:30 on the first day of the month**, and **09:00 on 1 January**. Their cron expressions are configurable. The inspected server gates scheduled report mail on its flag, recipient configuration and MySQL-email condition.
- A manual resume trigger is separate from the company report. The company report has its own once-per-date guard in the Sheets-era operations guide.

## 6. Workbook split, cutover and rollback

### Sheets workbook split

Freeze concurrent writes for a planned cutover. Record source workbook IDs, tab IDs, header positions, formulas, row counts and sample stable keys. Keep access restricted. Review `backend/migrateSheets.js` against a staging copy before use. It copies missing tabs and verifies them. Validate formulas that reference external files, named ranges, and existing Apps Script deployments separately. Configure the four group IDs, restart the backend, warm the cache and verify representative reads and synthetic writes for each group before reopening live workflows. A rollback requires re-pointing the appropriate legacy IDs and reconciling any writes made after the split before restoring write access. See the detailed historical migration guide linked below.

### MySQL transition

The source contains three distinct storage forms. Sheets mode calls Google. The MySQL archive mode adapts spreadsheet-shaped rows and headers to SQL-backed tables so existing controllers can continue to work with familiar worksheet methods. Normalized MySQL feature services use business tables and flag-specific paths. The current feature-flag helpers disable many normalized paths when archive mode is enabled. The Google Sheets write guard is separate. Inspect the flags and table manifests in the specific deployment before attributing a workflow to a database.

The migration notes document local verification and historical reconciliation gaps. At that note's date, the local import recorded eight workbooks, 103 tabs and 246,113 non-header snapshot rows. These figures refer to the archived local dataset and are distinct from the earlier seven-workbook live inventory. The current production storage mode, final cutover time and completeness of the Student Portal migration require deployment evidence and a current reconciliation.

Before a database cutover, compare source/target counts, canonical business keys, unmatched owners, leave and attendance history, queue state and report parity. Back up both stores. Prevent two stores from accepting the same writes during cutover. Reconcile incremental writes and deliver email through one worker. A rollback must address writes and queued messages created after the cutover checkpoint before re-enabling the old source.

## 7. Verification and troubleshooting

| Symptom | Check in order |
|---|---|
| Sheets 403 or workbook missing | Confirm effective source mode and workbook ID, Google API enablement, exact service-account identity, and that account's access to that specific workbook. |
| Tab missing or blank output | Compare exact tab title and workbook group, header row, column aliases and module initialization. Confirm whether the tab is an empty template, hidden backup or archive mapping. |
| Stale dashboard | Check cache age, last successful refresh and flags. Compare the data source directly with the API response. Review scope, reporting dates and derived-view synchronization. |
| 429 or a slow cold start | Inspect cache/metadata retries and concurrent worker count. Preserve the last good cache. Avoid starting multiple processes simply to force refreshes. |
| Edit changed an unexpected row | Stop writes to the affected record type. Match stable business keys and review audit trail, current row order and backup before restoring. |
| Saved event with missing email | Check Event mail status, queue entry, delivery ID, provider attempts and error outcome. Confirm recipient/CC and process role. Use delivery evidence before retrying uncertain mail. |
| Asset or academic records differ after migration | Compare entity IDs, header mapping, duplicate keys, unmatched owners and child records. Verify source mode on both portals and reconcile before switching the feature flag. |
| Need the exact first production date | Retrieve the earliest host deploy/log entry with a successful Sheets read/write, pair it with a commit SHA and a workbook/service-account record, preserve original timezone, and report any retention gaps. |

### Acceptance checklist

- [ ] Each intended workbook resolves under the correct environment, and the API's source status matches the intended storage mode.
- [ ] Staff and restricted users see the correct branch/course records. Invalid or revoked sessions are rejected.
- [ ] Synthetic workflows cover students, vacancies, companies/MoUs, events/registrations, applications/placement, approvals, academics, issues, assets, design and any shared Student Portal paths.
- [ ] For critical edits, verify business state, derived dashboard state, audit and mail separately.
- [ ] Capture queue/retry/review behavior, attachment retrieval and CC in staging with controlled mailboxes.
- [ ] Verify counts by workbook and stable key before and after migration, and document unresolved mismatches.
- [ ] Exercise the rollback plan in staging with a backup and a recorded write checkpoint.

## Primary repository references

- [Initial implementation](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/commit/2b2eef3)
- [Workbook split and rollback guide](google-sheets-migration/README.md)
- [Shared database migration notes](database-migration/README.md)
- [Operations and scheduled jobs](operations-background-jobs.md)
- [Backend environment template](../backend/.env.example)
- [Email setup and provider configuration](../backend/EMAIL_SETUP.md)
- [Portal audit bridge setup](../backend/apps-script/PORTAL_AUDIT_SETUP.md)
- [Backend entry point](../backend/server.js), [workbook resolution and cache](../backend/src/config.js), [archive adapter](../backend/src/mysqlSheetArchiveService.js), [write guard](../backend/src/mysqlSheetsWriteGuard.js), [frontend routes](../frontend/src/app/App.jsx)

## Appendix A. Workbook and column reference

Read-only snapshot from the seven supplied workbooks on 2 December 2026. Counts include each labeled header cell. Blank grid columns are excluded. Row 1 is used except where noted. An unlabelled tab is shown as such rather than assigning speculative field names.

### [IPCS Students](https://docs.google.com/spreadsheets/d/14WvBO50cY66NLQVQXs1OrR-jcOD6AQSKz9Yya60KG3o/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `Data` | 1 | 36 | Timestamp · Name · Phone No. · Mail ID · Password · IPCS Roll Number · Joining Date · Course · Branch · Profile Photo · Your Home Town · Qualification · Stream · Status (Fresher / Experienced) · LinkedIn Profile Link · Instagram ID · Any Specific Requirement For Placement · Name (Friend 1) · Contact Number · Name (Friend 2) · Contact Number 2 · Resume · Parent name · Parent Contact · Course Status · IPCS Course Completed Date · Age · Gender · Certificate · Vacancy Open · Study Material Access · Placement Statsu · Technial Exam · Course Percentage · Placed Status · Placement Status |
| `Student_Diary` | 1 | 15 | Timestamp · Email · Name · Roll No · Branch · Course · Date · Record Type · Status · Topic · Syllabus Completed (%) · Remarks · Latitude · Longitude · Distance (m) |
| `Leave_Applications` | 1 | 11 | Timestamp · Email · Name · Roll No · Branch · Course · Start Date · End Date · Type · Reason · Status |

**3 tabs · 62 headers**

### [IPCS Placements & Recruitment](https://docs.google.com/spreadsheets/d/1eSMP6u8G11ErXOYS1XTU0qR4RvyCNcFQtP19dHkNz5c/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `NewsLetter` | 1 | 24 | Timestamp · Date · Company Name · Company Website · Course · Position · State · Opening AT ( Location ) · Work Mode · No. OF Openings · Qualification · Job Description · Experience · Salary · Gender Preference · Interview Date · Last Date · Placement Officer · Company Contact · JOBID · Company Mail ID · Company Contact Person · Company Logo · Status |
| `Clients` | 1 | 13 | Placement Officer · Company Name · Company Website · Company Location · Company Contact · Company Mail ID · Company Contact Person · Company Logo · Mail Status · Document Status · MOU · MOU Signing Token Hash · MOU Signing Expires At |
| `Event` | 1 | 22 | Date of the Event · TPO · Branch · Event · Title · Descripation · Time of the Event · Event Happening in · Poster Link · Drive ID · Event_ID · Created_At · Created_By · Mail_Status · Mail_Sent_At · Status · Status_Updated_At · Status_Updated_By · Status_Reason · Mail_Error · Course · Attendance Mode |
| `Drive_Registration` | 1 | 19 | Drive ID · Name · Contact · Mail ID · Course · Branch · Resume · Qualification · Status · Registed Date & Time · Student Status · Remarks · Student Remarks · Interview Date · Interview Time · Interview Venue · Status History · International Placement · Joining Status |
| `Opening_Applied` | 1 | 28 | TimeStamp · Student Name · Contact · Mail ID · Roll Number · Course · Branch · Qualification · Resume · Job ID · Company Name · Position · Placement Officer · Status · Remarks · DATE PLACED · PACKAGE (LPA) · Offer Letter · Joining Status · Interview Date · Interview Time · Interview Venue · Status History · Entry Source · Placement Location · International Placement · Dual Placement · Multiple Placement |
| `TPO_Log` | 1 | 32 | TimeStamp · Student Name · Contact · Mail ID · Roll Number · Course · Branch · Qualification · Resume · Job ID · Company Name · Position · Placement Officer · Status · Interview Date · Intervew Time · Interview Venue · Remarks · DATE PLACED · PACKAGE (LPA) · Offer Letter Status · Interview Time · Status History · TPO Action Log · Action Type · Action Details · Entry Source · Joining Status · Placement Location · International Placement · Dual Placement · Multiple Placement |
| `TPO_Stats` | 1 | 13 | TimeStamp · USER · Monthly Target · Companies Visited · Branch Videos · Branch Posters · Report Month · Company Names Visited · Poster Links · Video Links · LinkedIn Links · Instagram Links · Activity Items |
| `Corporate Training Inquiries` | 1 | 18 | Inquiry ID · Submitted At · Name · Company · Email · Phone · Location · Training Area · Team Size · Message · Status · Assigned Branch · Assigned Branch Email · Assigned At · Assigned By · Notification Status · Notification Sent At · Internal Email Status |
| `Hiring Inquiries` | 1 | 27 | Inquiry ID · Submitted At · Company · Website · Contact Person · Email · Phone · Location · Position · Course / Skills · Opening Count · Work Mode · Last Date · Qualification · Experience · Salary · Gender Preference · Job Description · Notes · Status · Assigned TPO · Assigned TPO Email · Assigned At · Assigned By · Notification Status · Notification Sent At · Internal Email Status |
| `Placed_Students` | 1 | 25 | Record Key · Student Name · Contact · Mail ID · Roll Number · Course · Branch · Qualification · Resume · Job ID · Company Name · Position · Placement Officer · Status · Remarks · DATE PLACED · PACKAGE (LPA) · Joining Status · Offer Letter · Source Sheet · Source Row · Updated At · International Placement · Dual Placement · Multiple Placement |
| `Placed_Students_Backup` (hidden) | 1 | 25 | Record Key · Student Name · Contact · Mail ID · Roll Number · Course · Branch · Qualification · Resume · Job ID · Company Name · Position · Placement Officer · Status · Remarks · DATE PLACED · PACKAGE (LPA) · Joining Status · Offer Letter · Source Sheet · Source Row · Updated At · International Placement · Dual Placement · Multiple Placement |
| `Talentino_Online_Attendance` | 1 | 14 | Attendance Request ID · Session ID · Session Title · Session Date · Student Email · Student Name · Roll Number · Branch · Course · Marked At · Status · Reviewed By · Reviewed At · Reviewer Notes |

**12 tabs · 260 headers**

### [IPCS Learning & Academics](https://docs.google.com/spreadsheets/d/18alS1bVj33kZ8wX7VcQiwrPzLSfOyQWkc8fRooTD7Nk/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `Courses` | — | 0 | Course titles in column A with no dedicated header |
| `Study_Materials` | 1 | 7 | Material ID · Course · Module / Topic · Title · File Type · OneDrive Link · Status |
| `Talentino_Schedule` | 1 | 10 | Date of Talentino · Conducted By · Conducted in · Session Status · Session ID · Session Title · Session Time · Session Location · Session Description · Attendance Mode |
| `Talentino_Attendance` | 1 | 14 | Attendance ID · Session ID · Training ID · Student ID · Student Name · Main Course · Sub Course · Branch · Date · Attendance Status · Marking Method · Verified · Verified By · Remarks |
| `Tech_Questions` | 1 | 10 | Question ID · Course · Question · Option A · Option B · Option C · Option D · Correct Option · Explanation · Status |
| `Tech_Results` | 1 | 10 | Timestamp · Roll No · Name · Mail ID · Branch · Course · Score · Total Questions · Percentage · Time Taken |
| `Aptitude_Questions` | 1 | 11 | QID · Category · Question · Option A · Option B · Option C · Option D · Correct Option · Explanation · Status · Level |
| `Aptitude_Results` | 1 | 10 | Timestamp · Roll No · Name · Email · Branch · Score · Total · Percentage · Time Taken · Category Breakdown |
| `Talentino_Questions` | 1 | 10 | Question ID · Test Number · Question · Option A · Option B · Option C · Option D · Correct Option · Explanation · Status |
| `Talentino_Results` | 1 | 10 | Timestamp · Roll No · Name · Mail ID · Branch · Test Number Completed · Score · Total Questions · Percentage · Time Taken |
| `Training` | 1 | 21 | Training ID · Student ID · Student Name · Main Course · Sub Course · Branch · Training Type · Batch ID · Trainer ID · Trainer Name · Training Mode · Start Date · Expected End Date · Planned Hours · Completed Hours · Progress % · Training Status · Remarks · Created By · Created At · Updated At |
| `Batches` | — | 0 | No header found in row 1 |
| `Topics` | — | 0 | No header found in row 1 |
| `Sessions` | — | 0 | No header found in row 1 |
| `Attendance` | 1 | 14 | Attendance ID · Session ID · Training ID · Student ID · Student Name · Main Course · Sub Course · Branch · Date · Attendance Status · Marking Method · Verified · Verified By · Remarks |
| `Topic_Progress` | — | 0 | No header found in row 1 |
| `Diary` | — | 0 | No header found in row 1 |
| `Trainer_Remarks` | — | 0 | No header found in row 1 |
| `Assignments` | — | 0 | No header found in row 1 |
| `Assessments` | — | 0 | No header found in row 1 |
| `Assessment_Results` | — | 0 | No header found in row 1 |
| `Activities` | — | 0 | No header found in row 1 |
| `Certificate_Requests` | — | 0 | No header found in row 1 |
| `Certificates` | — | 0 | No header found in row 1 |
| `Attendance_Corrections` | — | 0 | No header found in row 1 |
| `Audit_Log` | — | 0 | No header found in row 1 |
| `Talentino_Daily_Report_Log` | 1 | 10 | Delivery Key · Report Date · Branch · Recipient · Status · Session Count · Check-in Count · Generated At · Delivery Reference · Last Error |

**27 tabs · 137 headers**

### [IPCS Operations & System Logs](https://docs.google.com/spreadsheets/d/1qLS3e0xJX0IVhNoGFGM8uPtet7mxI6QHzpz-AwfoBnI/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `Contact` | 1 | 15 | TPO Name · Contact Number · Mail ID · Sitting Branch · Assigned Branches · Region · Profile Photo · Password · Target of the Month · Emp ID · Linkedin · BirthDay · Position · Descripation · Status |
| `User` | 1 | 22 | User_ID · Employee_ID · Name · Email · Contact_Number · Profile_Photo_URL · Password · Department · Role · Level · Reports_To_User_ID · Zone · Region · Territory · Sitting_Branch · Assigned_Branches · Assigned_Courses · Access_Type · Status · Mail_Eligible · Created_At · Updated_At |
| `Pass` | 1 | 7 | Name · Email · Password · Role · Sitting_Branch · Assigned_Branches · Assigned_Courses |
| `Branches` | 1 | 5 | No. · Region / State · Branch · Latitude · Longitude |
| `Issues` | 1 | 11 | Timestamp · Name · Contact Number · Roll No · Mail ID · Branch · Course · GPS Location · Issue Details · Status · Remarks |
| `Security_Logs` | 1 | 10 | TimeStamp · UserName · Email · Role · Branch · IPAddress · Device · OS · Browser · Status |
| `Auth_Sessions` | 1 | 3 | Email · Session Version · Updated At |
| `Password_Reset_Tokens` | 1 | 5 | Token Hash · Email · Expires At · Status · Created At |
| `Mail` | 1 | 6 | TimeStamp · Reciver Name · Reciver Mail · Mail Type · Subject · Status |
| `EmailQueue` | 1 | 15 | ID · Category · EmailCategory · Payload · Context · Status · Attempts · NextAttemptAt · CreatedAt · UpdatedAt · LastError · Provider · LogName · LogEmail · MailType |
| `EmailQuotaUsage` | 1 | 9 | ID · SenderKey · EmailCategory · SenderEmail · Provider · RecipientCount · TrackedRemaining · AppsScriptRemaining · SentAt |
| `Trainer/TL_Log` (hidden) | 1 | 12 | TimeStamp · Branch · TrainerName · Course · Student Count · Currently Present in Lab · Absentees · Any Feedbacks · Staff Resignations · Trainer Vacancy · TUV Registration · Mock Test Conducted |
| `Mail_Usage_Dashboard` | 4 | 10 | Sender email · Sender key(s) · Recipients today · Recipients this month · Recipients this year · Live Apps Script remaining · Quota check (IST) · Tracked remaining (rolling 24h) · Portal cap (rolling 24h) · Quota status |
| `Mail_Usage_Dashboard` | 12 | 5 | Metric · Today · This month · This year · All time / current |
| `Mail_Usage_Dashboard` | 29 | 11 | Sender email · Provider · Messages today · Recipients today · Messages this month · Recipients this month · Messages this year · Recipients this year · Messages all time · Recipients all time · Quota blocks today |
| `Mail_Usage_Dashboard` | 32 | 9 | Email category · Messages today · Recipients today · Messages this month · Recipients this month · Messages this year · Recipients this year · Messages all time · Recipients all time |
| `Mail_Usage_Dashboard` | 35 | 13 | Mail type · Sent today · Queued today · Failed today · Review today · Sent this month · Queued this month · Failed this month · Review this month · Sent this year · Queued this year · Failed this year · Review this year |
| `Mail_Usage_History` | 2 | 6 | Period · corporate.ipcs@gmail.com · giftyipcsglobal@gmail.com · interview.ipcs@gmail.com · placementcell.ipcs@gmail.com · portal.ipcs@gmail.com |
| `Mail_Usage_History` | 36 | 6 | Period · corporate.ipcs@gmail.com · giftyipcsglobal@gmail.com · interview.ipcs@gmail.com · placementcell.ipcs@gmail.com · portal.ipcs@gmail.com |
| `Mail_Usage_History` | 52 | 6 | Period · corporate.ipcs@gmail.com · giftyipcsglobal@gmail.com · interview.ipcs@gmail.com · placementcell.ipcs@gmail.com · portal.ipcs@gmail.com |
| `MailDeliveryAttempts` | 1 | 14 | AttemptID · DeliveryID · Category · EmailCategory · SenderKey · SenderEmail · Provider · Outcome · RecipientCount · AppsScriptRemaining · AttemptedAt · Subject · Error · MessageID |
| `Placement_Audit_Log` | 1 | 15 | Event ID · Timestamp · Actor Name · Actor Email · Actor Role · Action · Previous Status · New Status · Student Name · Roll Number · Job ID · Company · Position · Entry Source · Details |
| `TPO_Delete_Requests` | 1 | 17 | Request ID · Status · Record Type · Requested At · Requested By Name · Requested By Email · Requested By Role · Target ID · Target Row Number · Target Summary · Target Snapshot · Reason · Reviewed By Name · Reviewed By Email · Reviewed At · Decision Notes · Execution Message |
| `Student_Edit_Requests` | 1 | 18 | Request ID · Status · Requested At · Requested By Name · Requested By Email · Requested By Role · Student Row Number · Student Roll Number · Student Name · Student Branch · Change Summary · Original Data JSON · Proposed Data JSON · Reviewed By Name · Reviewed By Email · Reviewed At · Decision Notes · Execution Message |

**18 tabs · 250 headers**

### [IPCS Asset Management](https://docs.google.com/spreadsheets/d/1rSinOxDvXjYlkJJUeqdLngP_iUGCa1I0vduOf8DtJFE/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `Asset_Register_V3` | 1 | 34 | Asset_ID · Record_Type · Asset_Name · Category_ID · Category · Subcategory_ID · Subcategory · Asset_Type_ID · Asset_Type · Branch · Location · Tracking_Mode · Quantity · Minimum_Quantity · Status · Condition · Brand · Model · Serial_Number · Purchase_Date · Purchase_Cost · Vendor · Invoice_Number · Warranty_End · Created_By · Timestamp · Updated_By · Updated_At · Legacy_Source · Legacy_Row_Number · Legacy_Category · Legacy_Subcategory · Legacy_Item_Type · Legacy_Data_JSON |
| `Asset_Inventory_V3` | 1 | 21 | Item_ID · Record_Type · Item_Name · Category_ID · Category · Subcategory_ID · Subcategory · Asset_Type_ID · Asset_Type · Branch · Quantity · Minimum_Quantity · Status · Created_By · Updated_At · Legacy_Source · Legacy_Row_Number · Legacy_Category · Legacy_Subcategory · Legacy_Item_Type · Legacy_Data_JSON |
| `Asset_Category_Master_V3` | 1 | 5 | Category_ID · Category_Code · Category_Name · Type · Status |
| `Asset_Subcategory_Master_V3` | 1 | 6 | Subcategory_ID · Category_ID · Category_Name · Subcategory_Name · Type · Status |
| `Asset_Type_Master_V3` | 1 | 8 | Asset_Type_ID · Category_ID · Category_Name · Subcategory_ID · Subcategory_Name · Asset_Type_Name · Type · Status |
| `Asset_Migration_Log` | 1 | 8 | Migration_Key · Source_Sheet · Target_Sheet · Rows_Copied · Rows_Skipped · Completed_At · Status · Details |
| `Asset_Approvals_V3` | 1 | 17 | Approval_ID · Request_ID · Request_Type · Asset_ID · Branch · Requested_By · Requested_At · Decision · Decided_By · Decided_At · Reason · Requested_By_Email · Reviewed_By_Email · Payload_JSON · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Notification_Log_V3` | 1 | 15 | Notification_ID · Event_Type · Recipient · Subject · Delivery_Status · Provider · Queue_ID · Attempt_Count · Created_At · Last_Error · Related_Entity_ID · Branch · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_QR_Registry_V3` | 1 | 10 | QR_ID · Asset_ID · QR_Value · QR_Version · Created_By · Created_At · Status · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Activity_Log_V3` | 1 | 17 | Event_ID · Timestamp · Actor_ID · Actor_Name · Actor_Email · Actor_Role · Branch · Action · Entity_Type · Entity_ID · Before_JSON · After_JSON · Source · Request_ID · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Assignments_V3` | 1 | 16 | Assignment_ID · Asset_ID · Employee_ID · Employee_Name · Branch_ID · Assigned_By · Assigned_Date · Returned_Date · Condition_On_Issue · Condition_On_Return · Accessories · Remarks · Status · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_History_V3` | 1 | 12 | History_ID · Asset_ID · Action · Old_Value · New_Value · Performed_By · Branch · Timestamp · Remarks · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Disposals_V3` | 1 | 12 | Disposal_ID · Asset_ID · Reason · Disposal_Method · Disposal_Value · Requested_By · Approved_By · Disposed_Date · Remarks · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Custom_Data_V3` | 1 | 7 | Field_ID · Asset_ID · Field_Name · Field_Value · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Transfers_V3` | 1 | 18 | Transfer_ID · Asset_ID · From_Branch · To_Branch · Requested_By · Requested_At · Status · Approved_By · Approved_At · Received_By · Received_At · Remarks · Rejected_By · Rejected_At · Rejection_Reason · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Transfer_Items_V3` | 1 | 7 | Transfer_ID · Asset_ID · Item_Name · Quantity · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Maintenance_V3` | 1 | 13 | Maintenance_ID · Asset_ID · Issue · Reported_By · Status · Reported_Date · Previous_Status · Cost · Remarks · Completed_Date · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Inventory_Transactions_V3` | 1 | 11 | Transaction_ID · Item_ID · Type · Quantity · Previous · New · Performed_By · Date · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Vendors_V3` | 1 | 12 | Vendor_ID · Vendor_Name · Contact_Person · Phone · Email · Address · GST_Number · Status · Created_At · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Documents_V3` | 1 | 10 | Document_ID · Asset_ID · Document_Type · File_Name · Drive_URL · Uploaded_By · Uploaded_At · Legacy_Source · Legacy_Row_Number · Legacy_Data_JSON |
| `Asset_Locations_V3` | 1 | 12 | Location_ID · Branch_ID · Branch · Building · Floor · Room · Area · Location_Name · Status · Created_At · Legacy_Source · Legacy_Row_Number |
| `Asset_Audits_V3` | 1 | 8 | Audit_ID · Audit_Name · Branch · Created_By · Created_At · Status · Legacy_Source · Legacy_Row_Number |
| `Asset_Audit_Items_V3` | 1 | 10 | Audit_Item_ID · Audit_ID · Asset_ID · Expected_Status · Counted_Status · Counted_By · Counted_At · Remarks · Legacy_Source · Legacy_Row_Number |

**23 tabs · 289 headers**

### [IPCS GamePal](https://docs.google.com/spreadsheets/d/12RupXBnUo61InzNP9tWApVmDSY-h7QZCj6YAer_9jcs/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `GamePal_Stats` | 1 | 14 | Email · Name · RollNo · Branch · OverallBrainScore · Memory · Attention · Language · ProblemSolving · Math · Flexibility · Speed · CurrentStreak · LastPlayedDate |
| `GamePal_Logs` | 1 | 9 | Timestamp · RollNo · Name · Email · GameName · Category · Score · Accuracy · TimeSeconds |
| `GamePal_Challenges` | 1 | 14 | Challenge ID · Created At · Updated At · Game ID · Game Name · Creator Email · Creator Name · Opponent Email · Opponent Name · Creator Score · Creator Accuracy · Opponent Score · Opponent Accuracy · Status |
| `GamePal_Rooms` | 1 | 11 | Room Code · Created At · Join Deadline · Started At · Finished At · Game ID · Game Name · Creator Email · Creator Name · Status · Max Players |
| `GamePal_Room_Members` | 1 | 6 | Room Code · Student Email · Student Name · Joined At · Score · Accuracy |

**5 tabs · 54 headers**

### [IPCS Design & Creative Management](https://docs.google.com/spreadsheets/d/149BVIP9GDXjPx3QYWE_b_6Wt4-J4Slu0kfYWWubu8sI/edit)

| Tab | Header row | Count | Column headers, left to right |
|---|---:|---:|---|
| `Design_Tasks` | 1 | 27 | Design ID · Created Date · Source · Roll Number · Student Name · Course · Branch · Profile Photo · Job ID · Company · Position · Package · Date Placed · Joining Status · Design Category · Design Type · Assigned To · Status · Due Date · Remarks · Completed Date · Session 1 Status · Session 1 File · Session 1 Date · Session 2 Status · Session 2 File · Session 2 Date |
| `Design_Files` | 1 | 10 | File ID · Design ID · Session · File Name · File Type · Drive Link · Uploaded By · Uploaded Date · Version · Status |
| `Design_Categories` | 1 | 2 | Category · Design Type |
| `Design_Social_Media` | 1 | 10 | Social ID · Design ID · Platform · Post Type · Post Link · Status · Scheduled Date · Published Date · Posted By · Remarks |
| `Design_Activity_Log` | 1 | 6 | Log ID · Date/Time · User · Design ID · Action · Remarks |
| `Design_Settings` | 1 | 7 | Design Drive Folder · Poster Folder · Video Folder · Other Files Folder · Max Upload Size · Auto Create Placement Task · Auto Create Joining Task |

**6 tabs · 62 headers**

**Snapshot total: 94 tabs and 1114 header occurrences.**

## Appendix B. Backend endpoint index

175 literal Express route declarations in backend/server.js at the baseline commit. Line numbers lead to the registration and its middleware. Review the route and controller together for the effective access policy and storage path.

| Method | Route | Handler named on registration line | server.js line |
|---|---|---|---:|
| GET | `/health` | Server handler or middleware | 88 |
| POST | `/api/auth/login` | `controllers.login` | 317 |
| POST | `/api/auth/verify-session` | `controllers.verifySession` | 318 |
| POST | `/api/audit/interactions` | Server handler or middleware | 453 |
| POST | `/api/audit/automation-events` | Server handler or middleware | 498 |
| GET | `/api/career-hub` | `careerHubControllers.getCareerFeed` | 556 |
| GET | `/api/courses` | `controllers.getCourses` | 557 |
| POST | `/api/tpo/dashboard-stats` | `controllers.getDashboardStats` | 588 |
| GET | `/api/tpo/notifications` | `controllers.getNotifications` | 589 |
| POST | `/api/tpo/students` | `controllers.getStudents` | 590 |
| POST | `/api/tpo/students/lookup` | `controllers.lookupTpoStudent` | 591 |
| POST | `/api/tpo/students/edit-requests` | `controllers.submitStudentEditRequest` | 592 |
| POST | `/api/tpo/students/update-student` | `controllers.updateStudent` | 593 |
| POST | `/api/tpo/applications` | `controllers.getApplications` | 594 |
| POST | `/api/tpo/applications/update` | `controllers.updateApplication` | 595 |
| POST | `/api/tpo/applications/update-log` | `controllers.updatePlacementLog` | 596 |
| POST | `/api/tpo/applications/update-placed` | `controllers.updatePlacedStudent` | 597 |
| POST | `/api/tpo/applications/add` | `controllers.addApplication` | 598 |
| POST | `/api/tpo/applications/direct-interview` | `controllers.addDirectInterview` | 599 |
| GET | `/api/tpo/interview-recipients` | `controllers.getInterviewCcOptions` | 600 |
| POST | `/api/tpo/applications/email-student` | `controllers.emailStudent` | 601 |
| GET | `/api/tpo/vacancies` | `controllers.getVacancies` | 602 |
| GET | `/api/tpo/vacancies/form-options` | `controllers.getVacancyFormOptions` | 603 |
| POST | `/api/tpo/vacancies/add` | `controllers.addVacancy` | 604 |
| PUT | `/api/tpo/vacancies/:jobId` | `controllers.updateVacancy` | 605 |
| DELETE | `/api/tpo/vacancies/:jobId` | `controllers.deleteVacancy` | 606 |
| GET | `/api/tpo/events` | `controllers.getEvents` | 607 |
| GET | `/api/tpo/branches` | `controllers.getBranches` | 608 |
| POST | `/api/tpo/events/add` | `controllers.addEvent` | 609 |
| POST | `/api/tpo/events/:eventKey/cancel` | `controllers.cancelEvent` | 610 |
| POST | `/api/tpo/events/:eventKey/reschedule` | `controllers.rescheduleEvent` | 611 |
| POST | `/api/tpo/issues` | `controllers.getIssues` | 612 |
| POST | `/api/tpo/issues/update` | `controllers.updateIssue` | 613 |
| POST | `/api/tpo/reports` | `controllers.getReports` | 614 |
| GET | `/api/tpo/reports/recipients` | `controllers.getMonthlyReportRecipients` | 615 |
| POST | `/api/tpo/reports/send` | `controllers.sendMonthlyTpoReport` | 616 |
| POST | `/api/tpo/reports/send-branch` | `controllers.sendMonthlyBranchReport` | 617 |
| POST | `/api/tpo/placed-students` | `controllers.getPlacedStudents` | 618 |
| POST | `/api/tpo/placed-students/classification-suggestion` | `controllers.getPlacementClassificationSuggestion` | 619 |
| POST | `/api/tpo/placed-students/delete` | `controllers.deletePlacedStudent` | 620 |
| GET | `/api/tpo/delete-requests` | `controllers.getTpoDeleteRequests` | 621 |
| POST | `/api/tpo/delete-requests/:requestId/review` | `controllers.reviewTpoDeleteRequest` | 622 |
| GET | `/api/admin/student-edit-requests` | `controllers.getStudentEditRequests` | 623 |
| POST | `/api/admin/student-edit-requests/:requestId/review` | `controllers.reviewStudentEditRequest` | 624 |
| POST | `/api/tpo/talentino` | `controllers.getTalentino` | 625 |
| POST | `/api/tpo/talentino/online-attendance/:requestId/review` | `controllers.reviewOnlineTalentinoAttendance` | 626 |
| POST | `/api/tpo/clients` | `controllers.getClients` | 627 |
| GET | `/api/public/partners` | `controllers.getPublicPartners` | 628 |
| GET | `/api/public/placement-team` | `controllers.getPublicPlacementTeam` | 629 |
| GET | `/api/public/openings` | `controllers.getPublicOpenings` | 630 |
| POST | `/api/public/corporate-training-inquiries` | `controllers.submitCorporateTrainingInquiry` | 631 |
| POST | `/api/public/hiring-inquiries` | `controllers.submitHiringInquiry` | 632 |
| GET | `/api/placement/hiring-inquiries` | `controllers.getHiringInquiries` | 633 |
| GET | `/api/placement/hiring-inquiries/tpos` | `controllers.getHiringInquiryTpos` | 634 |
| POST | `/api/placement/hiring-inquiries/assign` | `controllers.assignHiringInquiry` | 635 |
| GET | `/api/public/mou/:token` | `controllers.getMouByToken` | 636 |
| GET | `/api/public/placement-posters` | `controllers.getPublicPlacementPosters` | 637 |
| GET | `/api/public/placement-posters/:fileId` | `controllers.streamPublicPlacementPoster` | 638 |
| GET | `/api/public/team-photos` | `controllers.getPublicTeamPhotos` | 639 |
| GET | `/api/public/team-photos/:fileId` | `controllers.streamPublicTeamPhoto` | 640 |
| GET | `/api/public/magazines` | `controllers.getPublicMagazines` | 641 |
| GET | `/api/tpo/clients/:id` | `controllers.getClientById` | 642 |
| POST | `/api/tpo/clients/update` | `controllers.updateClient` | 643 |
| POST | `/api/tpo/clients/request-mou` | `controllers.requestMou` | 644 |
| POST | `/api/tpo/clients/submit-mou` | `controllers.submitMou` | 645 |
| POST | `/api/tpo/clients/add` | `controllers.addClient` | 646 |
| POST | `/api/tpo/profile/update-photo` | `controllers.updatePhoto` | 647 |
| GET | `/api/tpo/drives` | `controllers.getDrives` | 648 |
| POST | `/api/tpo/drives/update` | `controllers.updateDriveStatus` | 649 |
| GET | `/api/tpo/trigger-resumes` | `controllers.triggerDailyCron` | 650 |
| GET | `/api/tpo/test-daily-mail` | `controllers.triggerDailyCron` | 653 |
| GET | `/api/admin/referral-mail/preview` | `controllers.getMonthlyReferralPreview` | 659 |
| POST | `/api/admin/referral-mail/send` | `controllers.sendMonthlyReferralPreviewedBranch` | 660 |
| GET | `/api/admin/users` | `controllers.getAdminUsers` | 661 |
| POST | `/api/admin/users/add` | `controllers.addAdminUser` | 662 |
| POST | `/api/admin/users/update` | `controllers.updateAdminUser` | 663 |
| POST | `/api/admin/users/profile-photo` | `controllers.updateAdminUserPhoto` | 664 |
| POST | `/api/admin/users/delete` | `controllers.deleteAdminUser` | 665 |
| GET | `/api/admin/courses` | `controllers.getCourses` | 666 |
| POST | `/api/admin/courses/add` | `controllers.addCourse` | 667 |
| POST | `/api/admin/courses/delete` | `controllers.deleteCourse` | 668 |
| GET | `/api/admin/security-logs` | `controllers.getSecurityLogs` | 669 |
| GET | `/api/admin/placement-reconciliation` | `controllers.getPlacementReconciliation` | 670 |
| POST | `/api/admin/placement-reconciliation/refresh` | `controllers.refreshPlacementReconciliation` | 671 |
| POST | `/api/admin/placement-reconciliation/repair-manual-saves` | `controllers.repairManualPlacementSaves` | 672 |
| POST | `/api/admin/placement-reconciliation/rebuild` | `controllers.rebuildPlacedStudentProjection` | 673 |
| GET | `/api/admin/placement-audit` | `controllers.getPlacementAudit` | 674 |
| POST | `/api/admin/trigger-resume-delivery` | `controllers.triggerDailyCron` | 675 |
| POST | `/api/admin/company-opening-report` | `controllers.triggerCompanyOpeningReport` | 676 |
| GET | `/api/admin/corporate-training-inquiries` | `controllers.getCorporateTrainingInquiries` | 677 |
| POST | `/api/admin/corporate-training-inquiries/assign` | `controllers.assignCorporateTrainingInquiry` | 678 |
| GET | `/api/admin/branches` | `controllers.getBranches` | 679 |
| POST | `/api/admin/branches/add` | `controllers.addBranch` | 680 |
| POST | `/api/admin/branches/update` | `controllers.updateBranch` | 681 |
| POST | `/api/admin/branches/delete` | `controllers.deleteBranch` | 682 |
| GET | `/api/admin/trainer-logs` | `controllers.getTrainerLogs` | 683 |
| POST | `/api/admin/trainer-logs/add` | `controllers.addTrainerLog` | 684 |
| POST | `/api/admin/trainer-logs/update` | `controllers.updateTrainerLog` | 685 |
| GET | `/api/lms/materials` | `controllers.getMaterials` | 691 |
| GET | `/api/lms/materials/:materialId/view` | `controllers.getMaterialViewLink` | 692 |
| POST | `/api/lms/materials/add` | `controllers.addMaterial` | 693 |
| POST | `/api/lms/materials/update` | `controllers.updateMaterial` | 694 |
| POST | `/api/lms/materials/delete` | `controllers.deleteMaterial` | 695 |
| GET | `/api/exams/questions` | `controllers.getQuestions` | 698 |
| POST | `/api/exams/questions/add` | `controllers.addQuestion` | 699 |
| POST | `/api/exams/questions/update` | `controllers.updateQuestion` | 700 |
| POST | `/api/exams/questions/delete` | `controllers.deleteQuestion` | 701 |
| GET | `/api/exams/results` | `controllers.getResults` | 702 |
| GET | `/api/aptitude/questions` | `controllers.getAptQuestions` | 703 |
| GET | `/api/aptitude/results` | `controllers.getAptResults` | 704 |
| POST | `/api/aptitude/questions/add` | `controllers.addAptQuestion` | 705 |
| POST | `/api/aptitude/questions/update` | `controllers.updateAptQuestion` | 706 |
| POST | `/api/aptitude/questions/delete` | `controllers.deleteAptQuestion` | 707 |
| GET | `/api/talentino-exams/questions` | `controllers.getTalExamQuestions` | 714 |
| GET | `/api/talentino-exams/results` | `controllers.getTalExamResults` | 715 |
| POST | `/api/talentino-exams/questions/add` | `controllers.addTalExamQuestion` | 716 |
| POST | `/api/talentino-exams/questions/update` | `controllers.updateTalExamQuestion` | 717 |
| POST | `/api/talentino-exams/questions/delete` | `controllers.deleteTalExamQuestion` | 718 |
| POST | `/api/tpo/activity` | `controllers.updateTpoActivity` | 719 |
| GET | `/api/v1/assets/form-data` | `mysqlAssetManagement.controllers`, `assetControllers.getRegistrationData` | 724 |
| POST | `/api/v1/assets/add` | `mysqlAssetManagement.controllers`, `assetControllers.addAsset` | 725 |
| PUT | `/api/v1/assets/:assetId` | `mysqlAssetManagement.controllers`, `assetControllers.updateAsset` | 726 |
| POST | `/api/v1/assets/:assetId/damage` | `mysqlAssetManagement.controllers`, `assetControllers.markAssetDamaged` | 727 |
| POST | `/api/v1/assets/:assetId/archive` | `mysqlAssetManagement.controllers`, `assetControllers.archiveAsset` | 728 |
| GET | `/api/v1/assets` | `mysqlAssetManagement.controllers`, `assetControllers.getAssets` | 729 |
| GET | `/api/v1/assets/:assetId/details` | `mysqlAssetManagement.controllers`, `assetControllers.getAssetDetails` | 730 |
| POST | `/api/v1/assets/:assetId/qr-label` | `mysqlAssetManagement.controllers`, `assetControllers.registerAssetQrLabel` | 731 |
| GET | `/api/v1/assets/:assetId/qr-image` | `mysqlAssetManagement.controllers`, `assetControllers.downloadAssetQrImage` | 732 |
| POST | `/api/v1/assets/assign` | `mysqlAssetManagement.controllers`, `assetControllers.assignAsset` | 733 |
| POST | `/api/v1/assets/return` | `mysqlAssetManagement.controllers`, `assetControllers.returnAsset` | 734 |
| GET | `/api/v1/assets/dashboard` | `mysqlAssetManagement.controllers`, `assetControllers.getAssetDashboardStats` | 735 |
| GET | `/api/v1/assets/activity` | `mysqlAssetManagement.controllers`, `assetControllers.getAssetActivity` | 736 |
| GET | `/api/v1/assets/notifications` | `mysqlAssetManagement.controllers`, `assetControllers.getAssetNotifications` | 737 |
| GET | `/api/v1/assets/approvals` | `mysqlAssetManagement.controllers`, `assetControllers.getAssetApprovals` | 738 |
| POST | `/api/v1/assets/approvals/:requestId/decision` | `mysqlAssetManagement.controllers`, `assetControllers.decideAssetApproval` | 739 |
| GET | `/api/v1/assets/inventory` | `mysqlAssetManagement.controllers`, `assetControllers.getInventory` | 742 |
| POST | `/api/v1/assets/inventory/add` | `mysqlAssetManagement.controllers`, `assetControllers.addInventory` | 743 |
| POST | `/api/v1/assets/inventory/stock` | `mysqlAssetManagement.controllers`, `assetControllers.updateStock` | 744 |
| GET | `/api/v1/assets/transfers` | `mysqlAssetManagement.controllers`, `assetControllers.getTransfers` | 746 |
| POST | `/api/v1/assets/transfers/request` | `mysqlAssetManagement.controllers`, `assetControllers.requestTransfer` | 747 |
| POST | `/api/v1/assets/transfers/approve` | `mysqlAssetManagement.controllers`, `assetControllers.approveTransfer` | 748 |
| POST | `/api/v1/assets/transfers/reject` | `mysqlAssetManagement.controllers`, `assetControllers.rejectTransfer` | 749 |
| POST | `/api/v1/assets/transfers/receive` | `mysqlAssetManagement.controllers`, `assetControllers.receiveTransfer` | 750 |
| POST | `/api/v1/assets/notifications/summary` | `mysqlAssetManagement.controllers`, `assetControllers.sendAssetSummaryEmail` | 751 |
| GET | `/api/v1/assets/maintenance` | `mysqlAssetManagement.controllers`, `assetControllers.getMaintenance` | 753 |
| POST | `/api/v1/assets/maintenance/report` | `mysqlAssetManagement.controllers`, `assetControllers.reportMaintenance` | 754 |
| POST | `/api/v1/assets/maintenance/resolve` | `mysqlAssetManagement.controllers`, `assetControllers.resolveMaintenance` | 755 |
| POST | `/api/v1/assets/config/category` | `mysqlAssetManagement.controllers`, `assetControllers.addCategory` | 758 |
| POST | `/api/v1/assets/config/subcategory` | `mysqlAssetManagement.controllers`, `assetControllers.addSubcategory` | 759 |
| POST | `/api/v1/assets/config/asset-type` | `mysqlAssetManagement.controllers`, `assetControllers.addAssetType` | 760 |
| POST | `/api/v1/assets/config/location` | `mysqlAssetManagement.controllers`, `assetControllers.addLocation` | 761 |
| POST | `/api/v1/assets/config/vendor` | `mysqlAssetManagement.controllers`, `assetControllers.addVendor` | 762 |
| POST | `/api/v1/assets/documents/upload` | `mysqlAssetManagement.controllers`, `assetControllers.uploadAssetDocument` | 765 |
| POST | `/api/v1/assets/dispose` | `mysqlAssetManagement.controllers`, `assetControllers.disposeAsset` | 766 |
| GET | `/api/design/tasks` | `designControllers.getDesignDashboardData` | 774 |
| POST | `/api/design/upload` | `designControllers.uploadDesignFile` | 775 |
| POST | `/api/design/social` | `designControllers.trackSocialMedia` | 776 |
| POST | `/api/design/sync-existing` | `designControllers.syncExistingPlacements` | 777 |
| POST | `/api/design/category` | `designControllers.addDesignCategory` | 779 |
| POST | `/api/design/task` | `designControllers.createManualTask` | 780 |
| GET | `/api/academic/training` | `academicControllers.getTrainingData` | 788 |
| GET | `/api/academic/data` | `academicControllers.getAcademicData` | 789 |
| GET | `/api/academic/attendance/register` | `academicControllers.getAttendanceRegister` | 790 |
| POST | `/api/academic/training/add` | `academicControllers.addTraining` | 791 |
| POST | `/api/academic/training/update` | `academicControllers.updateTraining` | 792 |
| POST | `/api/academic/batches/add` | `academicControllers.addBatch` | 793 |
| POST | `/api/academic/batches/update` | `academicControllers.updateBatch` | 794 |
| POST | `/api/academic/sessions/add` | `academicControllers.addSession` | 795 |
| POST | `/api/academic/topics/add` | `academicControllers.addAcademicTopic` | 796 |
| POST | `/api/academic/students/update` | `academicControllers.updateStudentAcademics` | 797 |
| POST | `/api/academic/attendance/update` | `academicControllers.updateAttendance` | 798 |
| POST | `/api/academic/attendance/mark-day` | `academicControllers.markDailyAttendance` | 799 |
| POST | `/api/academic/attendance/import-master` | `academicControllers.importLegacyMasterAttendance` | 800 |
| POST | `/api/academic/leaves/review` | `academicControllers.reviewLeaveRequest` | 801 |
| POST | `/api/academic/diary/add` | `academicControllers.addDiaryEntry` | 802 |


