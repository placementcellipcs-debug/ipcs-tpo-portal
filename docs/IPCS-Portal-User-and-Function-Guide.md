# IPCS Portal — User and Function Guide

**Baseline:** TPO repository `283f8b3`. The companion Student Portal is described from its local source and operation report. This guide records configured user types and screens. Live account assignments, deployment flags, and account-specific UI rendering require verification in the deployed environment.

**Contents:** [Users and permissions](#2-users-permissions-and-what-each-one-does) · [Public and recruiter](#3-public-and-recruiter-flows) · [Placement and administration](#4-placement-staff-and-administrator-screens) · [Training and exams](#5-training-learning-and-exams) · [Assets](#6-asset-management) · [Media](#7-media--design-studio) · [Students](#8-student-portal-and-staff-handoffs) · [Screen controls](#appendix-a-screen-controls-and-handlers) · [Backend actions](#appendix-b-backend-action-and-middleware-index)

## 1. Start here

- **Staff** sign in to the TPO Portal. Their role and assigned branches/courses determine the landing screen, menus, records and actions.
- **Students** sign up or sign in to the separate Student Portal. Their profile, course, branch and eligibility determine available jobs, learning, attendance and exams.
- **Visitors, recruiters and company signers** use the public pages and approved public submission or signing flows. Staff review submitted requests inside the TPO Portal.
- **Every screen control** is indexed by its component and source line in Appendix A. Look up the screen path in the route tables, then find the component to see buttons, fields, links, form actions and conditional controls.
- The [Google Sheets Integration Guide](IPCS-TPO-Google-Sheets-Integration.md) covers storage, data destinations, mail, deployment and migration.

## 2. Users, permissions and what each one does

| User type | Typical starting screen | What they do and what controls access |
|---|---|---|
| Public visitor | Sign-in or public pages | Browse About, placements, openings, updates, partners, posters and media. Public company forms and signing links have their own entry points. |
| Recruiter or company representative | Public placements or corporate-training page | Submit hiring/training details, see form confirmation, and receive follow-up as configured. With a valid MoU link, review and submit the requested details/documents. The internal inbox and assignment controls belong to staff. |
| Student | Student Portal dashboard | Maintain own profile, check jobs, apply, track status, register for events, submit attendance/leave/issues, use authorized study resources and assessments, and play GamePal. Each feature checks applicable eligibility and ownership. |
| Placement Officer / TPO | Dashboard and Job & Drive Tracker | View assigned records, follow applications and placements, add vacancies, manage allowed events, track interviews, review and follow up, maintain company records and work with reports. A non-admin TPO opening Placement Drives is redirected to the combined tracker. |
| System Admin, General Manager, Zonal Placement Head, Technical Head, or Super Admin access type | Dashboard | Admin dashboard and management functions such as staff, courses, branch views, logs and workspace entry. Specific controls have their own rules. Vacancy creation policy expressly reserves the add action to placement officers and rejects the admin path. Academic workspace still requires an academic trainer account. |
| Branch Manager / BM | Dashboard | Use permitted branch views, events/issues and placement drive views. Enter Asset Management and perform permitted asset operations. Branch scope and each controller's rules apply. |
| Territory Manager / TM | Dashboard | Use scope-driven portal views. Main layout prevents territory managers entering the assets workspace through its normal path. |
| Regional Technical Head / RTH | Dashboard | Use assigned study materials and manage permitted materials, and manage technical questions where authorized. View relevant exam, branch/course and issue information. Clients & Partners is restricted. |
| Territory Technical Head / TTH | Dashboard | Access scoped technical and learning views. Can manage assigned study materials. Technical question management follows the RTH/admin rule. |
| Technical Lead / TL | Dashboard | Access assigned study materials. Exam API restricts TL access to technical results. Clients & Partners is restricted. |
| Academic Trainer | Training & Academics | Trainer role with Academic or blank department qualifies for the trainer workspace. Work with assigned students, training, batches, sessions, attendance, topics, diary and leave review as exposed by those screens. |
| Asset Manager / Branch Asset Manager | Asset dashboard for the exact Branch Asset Manager role | Manage assigned operational asset workflows under role, access type and branch rules. Categories/add/setup/approval screens apply separate frontend and backend conditions. |
| Design, Media or Creative team | Career Hub, then Media & Design Studio | Work through design tasks, files, categories, social publication and activity. The regular placement menu is suppressed for the non-admin designer workspace. |
| Designated placement owner | Dashboard with owner links | Gifty's configured account has named entry points for hiring inquiries, deletion and student-detail review, and placement reconciliation. Individual routes/controllers apply their authorization rules. |
| Designated asset approver | Asset Management approvals | The frontend approvals route explicitly selects the configured Rakesh account. The decision APIs also require session/asset operations checks. |

### How access is decided

1. The login form sends the credentials to the backend. Successful sign-in returns the profile/session and chooses the starting workspace. The UI can restore the last local account snapshot and revalidate the session.
2. React shows or hides menu items, redirects a mismatched role, and can disable controls while saving or when selection is incomplete.
3. The API applies session verification and route policy, then the controller applies record scope and workflow checks. On a denied request, the user can be redirected or see an authorization error. A visible route does not confer write permission.
4. Role labels are interpreted by the frontend and backend. The frontend uses some broad checks for routing or navigation. The server policy and controller determine whether a requested operation succeeds.
5. Profile Settings and logout affect the active account/session. Account status, role and assignment edits affect authorization and can require session revalidation.

## 3. Public and recruiter flows

| Screen / action | What the control does | Expected result |
|---|---|---|
| Public navigation, logos and menus | Open the public page or scroll to the advertised section. Mobile menu renders a separate set of controls. | Browse content without a staff account. |
| Openings, placement posters, partner listings and media | Open details, filters or media previews where offered. Links can go to a public resource. | Read published content. |
| Corporate training inquiry | Enter contact/company, training need and other requested fields. Submit sends the inquiry to the public endpoint. | Valid submission enters the corporate inbox. Staff can assign it to a branch and track notification status. |
| Hire from us | Enter company and position details, requested skills/openings and contact information. Submit sends the inquiry to the hiring endpoint. | The hiring owner can review and assign a TPO. |
| MoU signing link | Open the provided link, complete fields, attach allowed material, and submit. | Token and expiry are checked on the server. Valid submission updates company document workflow. |
| Sign-in | Enter account details, submit, and wait for verification. | Staff proceed to their role landing page. Error and loading states are handled in the form. |

## 4. Placement staff and administrator screens

| Screen | Actions and their effects |
|---|---|
| Dashboard | Review scoped summary metrics and charts. Filters change the period or scope used for display. Navigation cards and links open the underlying workspace. |
| Students Directory | Choose a branch/course or search for a student. Open the profile for contact, resume, course and placement details. Contact shortcuts open phone, mail, WhatsApp or profile links where available. Edit controls collect proposed data and can submit an approval request. |
| Job & Drive Tracker | Switch job/drive views and select a record. Inspect applications and registration details. Save status, remarks and interview information using the record's workflow. Direct Interview opens the relevant form. Mail controls build a message from the selected records and attachments. A delete request enters the approval flow where required. |
| Placement Drives | Select a drive and review registrations and linked interview status. This standalone view is used by eligible admins/branch managers; the TPO route uses the combined tracker. |
| Vacancies | Search or filter openings and inspect position, company, dates, course, applicant counts and status. Eligible TPO controls open the vacancy form and save it. Logo upload or company selection provides a company reference. |
| Student Apps | Select an application or student and inspect current state. Use the applicable status/remark/interview controls and save. Tracker and placement reports can reflect the outcome after their refresh. |
| Placed Students | Open placement outcomes, search and filter them, and use available record details or export actions. Outcome counts represent the placed-student view. Look at the tracker and audit when an outcome must be corrected. |
| Events / All Branch Events | Change the date/calendar view, open an event for details, or use eligible create/reschedule/cancel controls. Fill the event form and confirm changes. The event saves separately from notification delivery. The email retains applicable recipient and CC logic. |
| Clients & Partners | Search company records and open add/edit forms. Save contact information, view document state, request an MoU, or use document and company email actions. The public signing flow can update the company record. |
| Reports | Choose period/filters and view placement, branch and TPO activity. Review numbers using the selected scope. Exports and message/report actions follow their own controls. |
| Talentino | Review schedule/session and attendance information. Choose filters/date and inspect the applicable list. Attendance and reports can reflect online review and branch/session matching. |
| Issue Resolution | Filter by branch/status, select an issue, enter or update remarks and status, then save. The support record remains linked to its student/scope on the applicable storage path. |
| Branches, Courses and Users | Review organizational data and manage authorized records. User forms control role/status, assigned branches and courses, profile and access fields. Saved assignment changes affect what that account can see. |
| Security Activity and Settings | Inspect available security events and filters. Settings exposes available profile and preference controls. Use the session menu to sign out. |
| Corporate Training Inquiries | Open the inbox, choose an inquiry, select the responsible branch and assign. Review recorded assignment and mail result. |
| Hiring Inquiries | The designated owner opens the hiring inbox, chooses a TPO and assigns the inquiry. Status and notification feedback indicate the result. |
| Delete Record Approvals | Inspect the request, requested record and reason. Approve or reject with appropriate notes. Approval runs the controlled delete path and records its result. |
| Student Detail Approvals | Compare original and proposed details. Approve to apply the authorized change, or reject to record the decision. |
| Placement Reconciliation | Review inconsistencies, refresh the comparison, inspect audits, and use repair/rebuild or company-report controls as appropriate. Rebuild affects the derived placed-student view. A preview/refresh and a repair/write are distinct operations. |

### Follow a placement from beginning to end

1. A TPO creates a vacancy or event and checks the intended course, branch and date. A student who qualifies sees it in the companion portal.
2. The student applies or registers. Staff find the record in the tracker or drive registration view and add follow-up notes, interview details or status.
3. The notification path handles mail independently. A queued or review result can coexist with a successful record save.
4. On an eligible placement outcome, verify the tracker and the placed view. If a derived record differs, use the designated reconciliation view and audit before deciding whether to repair.
5. If a staff change needs approval, follow the request through review and resulting record update. Check the decision on the approval screen.

## 5. Training, learning and exams

| Screen | How users work |
|---|---|
| Academic overview / branches / leaves | Review academic summary and branch records. Open leave items and use available approval/rejection controls. Decisions are recorded and visible on the student side when both apps use the shared data path. |
| Training | Search/filter and inspect student training. Create or update the available training fields, linking student, course, trainer and batch where supported. |
| Batches and Sessions | Open the relevant list, select the batch/session, enter scheduling information and use the provided save actions. Sessions supply the context for attendance. |
| Attendance and Attendance Studio | Select date, branch, batch or session; inspect the student roster and marks; submit available marking or correction actions. Check the result before resubmitting. |
| Topics and Diary | Open the topics or diary workspace, choose a scoped student/record and work with the available forms and filters. |
| Study Materials | Choose a course, open material links and filter the list. Eligible technical heads/admins use management actions to save material details. |
| Exams Hub | Select Technical, Aptitude or Talentino. Results, question maintenance and export actions depend on the screen and the role. Technical Lead has a restricted technical-results path. |
| GamePal / Brain Gym | Use the available game launcher and play controls. The companion Student Portal also provides the student GamePal route and its own game and multiplayer controls. |

## 6. Asset Management

| Screen | Controls and results |
|---|---|
| Asset Dashboard | Choose the branch/scope, review counts and open the relevant asset module. |
| Branch Assets, Register, Assignments and Retired | Search/filter records and open asset details. The views reuse the asset list but apply different record filters. |
| Add Asset and Asset Detail | Select category, subcategory and type. Fill tracking, location, quantity or identity fields as applicable. Save, edit or perform record operations where enabled. Asset detail provides the context for history, documents and operational actions. |
| Categories | Work with the category tree and asset types. Management controls store taxonomy changes referenced by the register and inventory. |
| Inventory | Review quantity-based stock and use permitted quantity adjustments/transactions. Inspect minimum quantity, branch and status. |
| Transfers | Pick the relevant assets and origin/destination, submit a transfer, and use available review/receipt actions. Check transfer status before changing inventory separately. |
| Maintenance | Open an issue record, submit or update the maintenance action and review status/history. |
| Approvals | The designated reviewer opens the approvals screen and records a decision on pending requests. |
| QR | Search or select the asset, generate/view a QR label, print/download as offered, or scan to find the associated item. Scanning may require camera permission. |
| Mail, Activity and Settings | Inspect operational mail status and activity history. Preferences are separate from administrator-only setup. |

## 7. Media & Design Studio

| Screen | Controls and results |
|---|---|
| Tasks | Review or create a task and select status, category, due date or assignment. Open student/placement context where linked. Update session status and attach the associated output when available. |
| Preview | Open selected design content and use the available preview/navigation controls. |
| Files | Search/open uploaded versions and inspect linked tasks. Upload actions update file references and version metadata. |
| Categories | Maintain category/design type entries used by the task form where the account is permitted to save. |
| Social | Create or update a platform/post record, scheduled date, published date, status and post link. |
| Logs and Settings | Review activity and manage the provided storage/folder and automation preferences where authorized. |

## 8. Student Portal and staff handoffs

| Student screen | Student actions | Staff-side connection |
|---|---|---|
| Signup, Login and Reset Password | Register, upload requested profile data, verify sign-in, or request and complete account recovery. | Student identity and profile become available through authorized student directory paths. |
| Dashboard and Guide | See profile and activity summaries, choose shortcuts, browse instructions and resources. | Results depend on student-specific records and permissions. |
| Profile and Settings | Edit supported fields, upload documents or profile files, change supported preferences and sign out. | Shared student record or file links can be used in staff workflows. |
| Vacancies and Application Status | Review matching openings, apply when eligible, and open the student's own status records. | TPO follows the application and changes its interview/placement state. |
| Events and Drives | View allowed events and register where offered. | TPO views registration and event workflow. |
| Talentino Attendance | View sessions and submit attendance/check-in when eligible, subject to applicable attendance mode, session and verification rules. | Staff review and report attendance. |
| Study Materials and Assessment Center | Open assigned course materials, choose an enabled assessment, select answers, submit and view result. | Eligible staff maintain materials/questions and view results. |
| Diary and Leave | Review diary records, submit leave dates/type/reason, and track the request. | Trainer/academic workflow reviews eligible leave items. |
| Help Center | Submit a support issue and use available help actions. | Staff follow up in Issue Resolution. |
| Industry Feed and GamePal | Open linked content or choose games and available challenge/room controls. | These features have their own runtime. Placement filters and approval rules do not define game sessions. |

## 9. Reading a button's result

- **Open, View, Search or Filter** typically changes the current view, selected record or query. Consult the route/control inventory for the specific behavior.
- **Save or Submit** sends the form or queues a workflow. Read the success/error state and confirm the destination record.
- **Approve, Reject, Cancel or Reschedule** changes workflow state after the relevant checks. Record the reason when requested and confirm the resulting status.
- **Send Email** can finish as delivered, queued, failed or review. Use delivery history to decide whether a further send is needed.
- **Export, Print, Download or Copy** produces a file, print view or clipboard output using the active screen selection. Check the filter and scope first.
- **Refresh or Retry** can reload source data. It does not imply an email was delivered or a prior save was repeated.

### Validation scope

This documentation was produced by inspecting the React routes, components, control declarations, server route policies and relevant workflow code. Buttons behind data-dependent conditions, dynamic lists, or runtime role states are described from their declarations. A live walkthrough with every role and a current roster were outside the available evidence. The Student Portal section uses its checked-out files without asserting its deployed database mode.



## Appendix A. Screen controls and handlers

The inventory lists JSX control declarations by source component and line. It includes controls rendered repeatedly for rows, modal actions, menus, inputs, keyboard actions, custom clickable elements and conditional controls. A declaration can produce multiple instances at runtime. Entries with dynamic labels show their source expression. Conditions and event expressions describe the UI. Access to records and writes is still enforced by the API.

### TPO Portal

79 components with 1554 control declarations.

#### Route declarations

| Path (parent → child) | Element | Source |
|---|---|---|
| / → / | &lt;Login /&gt; | app/App.jsx:248 |
| /login → /login | &lt;Login /&gt; | app/App.jsx:249 |
| /about → /about | &lt;PublicSitePage page="about" /&gt; | app/App.jsx:250 |
| /corporate-training → /corporate-training | &lt;PublicSitePage page="corporate-training" /&gt; | app/App.jsx:251 |
| /placements → /placements | &lt;PublicSitePage page="placement" /&gt; | app/App.jsx:252 |
| /placements/posters → /placements/posters | &lt;PublicSitePage page="placement-gallery" /&gt; | app/App.jsx:253 |
| /placements/media → /placements/media | &lt;PublicSitePage page="placement-media" /&gt; | app/App.jsx:254 |
| /hiring → /hiring | &lt;Navigate to="/placements#vacancies" replace /&gt; | app/App.jsx:255 |
| /partners → /partners | &lt;PublicSitePage page="partners" /&gt; | app/App.jsx:256 |
| /partners/all → /partners/all | &lt;PublicSitePage page="partners-all" /&gt; | app/App.jsx:257 |
| /partners/media → /partners/media | &lt;PublicSitePage page="partners-media" /&gt; | app/App.jsx:258 |
| /updates → /updates | &lt;PublicSitePage page="updates" /&gt; | app/App.jsx:259 |
| /openings → /openings | &lt;PublicSitePage page="openings" /&gt; | app/App.jsx:260 |
| /recruiter → /recruiter | &lt;Navigate to="/placements#recruiter-partnerships" replace /&gt; | app/App.jsx:261 |
| /dashboard → /dashboard | &lt;TrainerDashboardRoute /&gt; | app/App.jsx:262 |
| /career-hub → /career-hub | &lt;CareerHub /&gt; | app/App.jsx:263 |
| /admin-command → /admin-command | &lt;Navigate to="/dashboard" replace /&gt; | app/App.jsx:264 |
| /students → /students | &lt;StudentsDirectory /&gt; | app/App.jsx:265 |
| /tracker → /tracker | &lt;PlacementTrackerRoute /&gt; | app/App.jsx:266 |
| /placed → /placed | &lt;PlacedStudents /&gt; | app/App.jsx:267 |
| /applications → /applications | &lt;StudentApps /&gt; | app/App.jsx:268 |
| /vacancies → /vacancies | &lt;Vacancies /&gt; | app/App.jsx:269 |
| /events → /events | &lt;Events /&gt; | app/App.jsx:270 |
| /issues → /issues | &lt;Issues /&gt; | app/App.jsx:271 |
| /reports → /reports | &lt;Reports /&gt; | app/App.jsx:272 |
| /talentino → /talentino | &lt;Talentino /&gt; | app/App.jsx:273 |
| /settings → /settings | &lt;Settings /&gt; | app/App.jsx:274 |
| /clients → /clients | &lt;Clients /&gt; | app/App.jsx:275 |
| /sign-certificate/:id → /sign-certificate/:id | &lt;CertificateSign /&gt; | app/App.jsx:276 |
| /users → /users | &lt;UserManagement /&gt; | app/App.jsx:277 |
| /study-materials → /study-materials | &lt;StudyMaterials /&gt; | app/App.jsx:278 |
| /courses → /courses | &lt;Courses /&gt; | app/App.jsx:279 |
| /placement-drives → /placement-drives | &lt;PlacementDrivesRoute /&gt; | app/App.jsx:280 |
| /branches → /branches | &lt;Branches /&gt; | app/App.jsx:281 |
| /exams → /exams | &lt;ExamsHub /&gt; | app/App.jsx:282 |
| /exams/technical → /exams/technical | &lt;TechnicalExams /&gt; | app/App.jsx:283 |
| /exams/aptitude → /exams/aptitude | &lt;Aptitude /&gt; | app/App.jsx:284 |
| /exams/talentino → /exams/talentino | &lt;TalentinoExams /&gt; | app/App.jsx:285 |
| /security-logs → /security-logs | &lt;SecurityActivity /&gt; | app/App.jsx:286 |
| /placement-reconciliation → /placement-reconciliation | &lt;PlacementReconciliationRoute /&gt; | app/App.jsx:287 |
| /delete-approvals → /delete-approvals | &lt;DeleteApprovalsRoute /&gt; | app/App.jsx:288 |
| /student-edit-approvals → /student-edit-approvals | &lt;StudentEditApprovalsRoute /&gt; | app/App.jsx:289 |
| /admin/corporate-training → /admin/corporate-training | &lt;CorporateTrainingInquiries /&gt; | app/App.jsx:290 |
| /hiring-inquiries → /hiring-inquiries | &lt;HiringInquiries /&gt; | app/App.jsx:291 |
| /assets → /assets | &lt;AssetManagementAccessRoute /&gt; | app/App.jsx:294 |
| /assets → (index) | &lt;Navigate to="/assets/dashboard" replace /&gt; | app/App.jsx:295 |
| /assets → dashboard → dashboard | &lt;AssetDashboard /&gt; | app/App.jsx:296 |
| /assets → branches → branches | &lt;AssetList /&gt; | app/App.jsx:297 |
| /assets → register → register | &lt;AssetList /&gt; | app/App.jsx:298 |
| /assets → assignments → assignments | &lt;AssetList /&gt; | app/App.jsx:299 |
| /assets → retired → retired | &lt;AssetList /&gt; | app/App.jsx:300 |
| /assets → item/:assetId → item/:assetId | &lt;AssetItemPage /&gt; | app/App.jsx:301 |
| /assets → add → add | &lt;AssetManagerAccessRoute&gt;&lt;AddAsset /&gt;&lt;/AssetManagerAccessRoute&gt; | app/App.jsx:302 |
| /assets → categories → categories | &lt;AssetManagerAccessRoute&gt;&lt;AssetCategories /&gt;&lt;/AssetManagerAccessRoute&gt; | app/App.jsx:303 |
| /assets → inventory → inventory | &lt;Inventory /&gt; | app/App.jsx:304 |
| /assets → transfers → transfers | &lt;AssetTransfers /&gt; | app/App.jsx:305 |
| /assets → maintenance → maintenance | &lt;AssetMaintenance /&gt; | app/App.jsx:306 |
| /assets → approvals → approvals | &lt;AssetApprovalAccessRoute&gt;&lt;AssetApprovals /&gt;&lt;/AssetApprovalAccessRoute&gt; | app/App.jsx:307 |
| /assets → qr → qr | &lt;AssetQrCenter /&gt; | app/App.jsx:308 |
| /assets → mail → mail | &lt;AssetMailCenter /&gt; | app/App.jsx:309 |
| /assets → activity → activity | &lt;AssetActivity /&gt; | app/App.jsx:310 |
| /assets → settings → settings | &lt;AssetPreferences /&gt; | app/App.jsx:311 |
| /assets → setup → setup | &lt;AssetSystemSettingsAccessRoute&gt;&lt;AssetSettings /&gt;&lt;/AssetSystemSettingsAccessRoute&gt; | app/App.jsx:312 |
| /assets → * → * | &lt;Navigate to="/assets/dashboard" replace /&gt; | app/App.jsx:313 |
| /media → /media | &lt;MediaStudioAccessRoute /&gt; | app/App.jsx:317 |
| /media → (index) | &lt;Navigate to="/media/dashboard" replace /&gt; | app/App.jsx:318 |
| /media → dashboard → dashboard | &lt;MediaTasks /&gt; | app/App.jsx:319 |
| /media → preview → preview | &lt;MediaPreview /&gt; | app/App.jsx:320 |
| /media → files → files | &lt;MediaFiles /&gt; | app/App.jsx:321 |
| /media → categories → categories | &lt;MediaCategories /&gt; | app/App.jsx:322 |
| /media → social → social | &lt;MediaSocial /&gt; | app/App.jsx:323 |
| /media → logs → logs | &lt;MediaLogs /&gt; | app/App.jsx:324 |
| /media → settings → settings | &lt;MediaSettings /&gt; | app/App.jsx:325 |
| /media → * → * | &lt;Navigate to="/media/dashboard" replace /&gt; | app/App.jsx:326 |
| /trainer → /trainer | &lt;TrainerWorkspaceRoute /&gt; | app/App.jsx:329 |
| /academic → /academic | &lt;TrainerAcademicAccessRoute /&gt; | app/App.jsx:330 |
| /academic → (index) | &lt;AcademicOverview trainerMode /&gt; | app/App.jsx:331 |
| /academic → brain-gym → brain-gym | &lt;BrainGym academicMode /&gt; | app/App.jsx:332 |
| /academic → branches → branches | &lt;AcademicOverview trainerMode /&gt; | app/App.jsx:333 |
| /academic → leaves → leaves | &lt;AcademicOverview trainerMode /&gt; | app/App.jsx:334 |
| /academic → training → training | &lt;AcademicTraining /&gt; | app/App.jsx:335 |
| /academic → batches → batches | &lt;AcademicBatches /&gt; | app/App.jsx:336 |
| /academic → sessions → sessions | &lt;AcademicSessions /&gt; | app/App.jsx:337 |
| /academic → attendance → attendance | &lt;AcademicAttendance /&gt; | app/App.jsx:338 |
| /academic → topics → topics | &lt;AcademicWorkspace module="topics" /&gt; | app/App.jsx:339 |
| /academic → diary → diary | &lt;AcademicDiary /&gt; | app/App.jsx:340 |
| /academic → * → * | &lt;Navigate to="/academic" replace /&gt; | app/App.jsx:341 |
| /game-pal → /game-pal | &lt;BrainGym /&gt; | app/App.jsx:343 |
| * → * | &lt;UnknownRoute /&gt; | app/App.jsx:344 |

### app/App.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 103 | Navigate | — | Open /tracker | Shown when isTpo && !isAdmin |
| 109 | Navigate | — | Open /login | — |
| 112 | Navigate | — | Open /dashboard | Shown unless isTpo && !isPortalAdminAccount(account) |
| 118 | Navigate | — | Open /login | — |
| 124 | Navigate | — | Open /dashboard | — |
| 131 | Navigate | — | Open /login | — |
| 135 | Navigate | — | Open /dashboard | Shown unless isPortalAdminAccount(account) \|\| isMediaTeam |
| 141 | Navigate | — | Open /login | — |
| 144 | Navigate | — | Open /dashboard | Shown unless String(account.email \|\| '').trim().toLowerCase() === 'gifty@ipcsglobal.com' |
| 150 | Navigate | — | Open /login | — |
| 153 | Navigate | — | Open /dashboard | Shown unless String(account.email \|\| '').trim().toLowerCase() === 'gifty@ipcsglobal.com' |
| 159 | Navigate | — | Open /login | — |
| 162 | Navigate | — | Open /dashboard | Shown unless String(account.email \|\| '').trim().toLowerCase() === 'gifty@ipcsglobal.com' |
| 168 | Navigate | — | Open account ? '/dashboard' : '/login' | Shown unless account && isAcademicTrainerAccount(account) |
| 174 | Navigate | — | Open /academic | Shown when account && isAcademicTrainerAccount(account) |
| 174 | Navigate | — | Open account ? '/dashboard' : '/login' | Shown unless account && isAcademicTrainerAccount(account) |
| 180 | Navigate | — | Open /academic | Shown when account && isAcademicTrainerAccount(account) |
| 189 | Navigate | — | Open /assets/branches | Shown unless canManage |
| 195 | Navigate | — | Open /assets/dashboard | Shown unless isPortalAdminAccount(account) |
| 201 | Navigate | — | Open /login | — |
| 204 | Navigate | — | Open /assets/dashboard | Shown unless String(account.email \|\| '').trim().toLowerCase() === 'rakesh@ipcsglobal.com' |
| 210 | Navigate | — | Open account ? '/dashboard' : '/login' | — |
| 236 | button / button | Reload portal | onClick () =&gt; window.location.reload() | — |
| 255 | Navigate | — | Open /placements#vacancies | — |
| 261 | Navigate | — | Open /placements#recruiter-partnerships | — |
| 264 | Navigate | — | Open /dashboard | — |
| 295 | Navigate | — | Open /assets/dashboard | — |
| 313 | Navigate | — | Open /assets/dashboard | — |
| 318 | Navigate | — | Open /media/dashboard | — |
| 326 | Navigate | — | Open /media/dashboard | — |
| 341 | Navigate | — | Open /academic | — |

### components/DataSourceStatus.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 36 | button / button | {{refreshing ? &lt;CircleNotch className="ph-spin" size={15} /&gt; : &lt;ArrowClockwise size={15} /&gt;}} {{refreshing ? 'Loading' : 'Reload'}} | onClick onRefresh | Disabled when refreshing · Shown when onRefresh |

### components/DateInput.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 62 | input / text | props['aria-label'] \|\| 'Date (DD/MM/YYYY)' | onChange updateText [updateText@36] | Disabled when disabled |
| 79 | input / date | Choose date | onChange updateFromPicker [updateFromPicker@53] | Disabled when disabled |

### components/InAppDialogs.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 75 | div | {{isPrompt && ( &lt;input ref={inputRef} type="text" aria-label="Reason" placeholder="Enter a reason" onKeyDown={event =&gt; { if (event.key === 'Enter') finish(event.currentTarg}} {{(isPrompt \|\| isConfirm) && &lt;button type="button" onClick={() =&gt; finish(isConfirm ? false : null)} style={{ padding: '10px 16px', border: '1px solid #3a4a60', borderRadius}} {{isConfirm ? 'Continue' : isPrompt ? 'Submit' : 'Got it'}} | onMouseDown event =&gt; { if (event.target === event.currentTarget) finish(isConfirm ? false : null); } | — |
| 96 | button / button | Close | onClick () =&gt; finish(isConfirm ? false : null) | — |
| 100 | input / text | Reason | onKeyDown event =&gt; { if (event.key === 'Enter') finish(event.currentTarget.value); } | Shown when isPrompt |
| 111 | button / button | Cancel | onClick () =&gt; finish(isConfirm ? false : null) | Shown when isPrompt \|\| isConfirm |
| 112 | button / button | {{isConfirm ? 'Continue' : isPrompt ? 'Submit' : 'Got it'}} | onClick () =&gt; finish(isConfirm ? true : isPrompt ? inputRef.current?.value ?? '' : true) | — |

### components/InternationalPlacementPrompt.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 7 | div | Your selection is saved with the placement record and synchronized to the placement sheets. | onMouseDown event =&gt; { if (event.target === event.currentTarget && !busy) onCancel?.(); } | — |
| 16 | button / button | Cancel | onClick onCancel | Disabled when busy |
| 19 | button / button | Within India Domestic placement | onClick () =&gt; onChoose?.(false) | Disabled when busy |
| 22 | button / button | Outside India Count as an international placement | onClick () =&gt; onChoose?.(true) | Disabled when busy |

### components/Pagination.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 41 | select | {{pageSizeOptions.map((opt) =&gt; ( &lt;option key={opt} value={opt}&gt;{opt}&lt;/option&gt; ))}} | onChange (e) =&gt; onPageSizeChange(Number(e.target.value)) | Shown when onPageSizeChange |
| 54 | button | — | onClick () =&gt; onPageChange(currentPage - 1) | Disabled when currentPage === 1 |
| 66 | button | {{p}} | onClick () =&gt; onPageChange(p) | Shown unless p === '...' |
| 76 | button | — | onClick () =&gt; onPageChange(currentPage + 1) | Disabled when currentPage === totalPages |

### components/PortalFeedback.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 25 | button / button | Dismiss notification | onClick onDismiss | — |
| 43 | div | {{title}} {{message}} {{children}} {{cancelLabel}} {{busy ? 'Working…' : confirmLabel}} | onMouseDown event =&gt; { if (event.target === event.currentTarget && !busy) onCancel?.(); } | — |
| 49 | button / button | {{cancelLabel}} | onClick onCancel | Disabled when busy |
| 50 | button / button | {{busy ? 'Working…' : confirmLabel}} | onClick onConfirm | Disabled when busy |

### components/SafeAvatar.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 10 | img | alt | onError () =&gt; setFailed(true) | — |

### features/admin/AdminCommandCenter.jsx

API paths referenced in this component: `/api/tpo/dashboard-stats`, `/api/v1/assets/dashboard`, `/api/academic/data`, `/api/design/tasks`, `/api/admin/users`, `/api/admin/branches`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 105 | button / button | {{title}} {{description}} | onClick () =&gt; navigate(path) | — |
| 110 | button / button | {{label}} | onClick () =&gt; navigate(route) | — |

### features/admin/CertificateSign.jsx

API paths referenced in this component: `/api/public/mou/`, `/api/tpo/clients/submit-mou`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 304 | button / button | Try again | onClick () =&gt; { setError(null); setLoading(true); setCanRetry(false); setLoadAttempt(attempt =&gt; attempt + 1); } | Shown when canRetry |
| 340 | textarea | [Enter Company Address] | onChange event =&gt; setCompanyAddress(event.target.value) | Shown unless isSubmitting |
| 342 | input / text | isSubmitting ? '' : '[Enter GSTIN]' | onChange event =&gt; setGstin(event.target.value) | — |
| 343 | input / text | isSubmitting ? '' : '[Authorized Person]' | onChange event =&gt; setEmployerName(event.target.value) | — |
| 344 | input / text | isSubmitting ? '' : '[Enter Designation]' | onChange event =&gt; setEmployerDesig(event.target.value) | — |
| 390 | input / file | — | onChange event =&gt; handleImageUpload(event, setSigPreview, null) [handleImageUpload@185] | Shown unless sigPreview |
| 399 | img | Company logo | onError event =&gt; { event.target.style.display = 'none'; setLogoPreview(''); } | Shown when logoPreview |
| 401 | input / file | — | onChange event =&gt; handleImageUpload(event, setLogoPreview, setLogoFile) [handleImageUpload@185] | Shown unless logoPreview |
| 425 | button / button | Close preview | onClick () =&gt; { setPreviewPdfUrl(''); setPreviewPdfBlob(null); } | Disabled when isSubmitting · Shown when previewPdfUrl |
| 429 | button / button | Back to edit | onClick () =&gt; { setPreviewPdfUrl(''); setPreviewPdfBlob(null); } | Disabled when isSubmitting · Shown when previewPdfUrl |
| 430 | button / button | {{isSubmitting ? &lt;&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Submitting…&lt;/&gt; : 'Confirm & submit signed agreement'}} | onClick submitPreviewedPDF [submitPreviewedPDF@252] → /api/tpo/clients/submit-mou | Disabled when isSubmitting · Shown when previewPdfUrl |
| 437 | button | {{isSubmitting ? &lt;&gt;&lt;CircleNotch size={22} className="ph-spin" /&gt; Preparing PDF…&lt;/&gt; : 'Preview signed agreement'}} | onClick generatePdfPreview [generatePdfPreview@195] | Disabled when isSubmitting · Shown unless previewPdfUrl |

### features/admin/CorporateTrainingInquiries.jsx

API paths referenced in this component: `/api/admin/corporate-training-inquiries`, `/api/admin/branches`, `/api/admin/corporate-training-inquiries/assign`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 112 | button / button | {{loading ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : 'Refresh'}} | onClick fetchData | Disabled when loading |
| 122 | input | Search company, contact, location, or training area | onChange event =&gt; { setSearch(event.target.value); setPage(1); } | — |
| 143 | a | {{inquiry.email}} | Open `mailto:${inquiry.email}` | Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 150 | select | `Assign ${inquiry.company} to branch` | onChange event =&gt; setBranchSelections(current =&gt; ({ ...current, [inquiry.inquiryId]: event.target.value })) | Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 153 | button / button | {{isSending ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={16} /&gt; Sending…&lt;/&gt; : &lt;&gt;&lt;PaperPlaneTilt size={16} /&gt;{emailFailed ? 'Retry / assign' : inquiry.assignedBranch ? 'Update}} | onClick () =&gt; assignToBranch(inquiry) [assignToBranch@83] → /api/admin/corporate-training-inquiries/assign | Disabled when isSending \|\| !selectedBranch · Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 161 | button / button | Previous | onClick () =&gt; setPage(value =&gt; Math.max(1, value - 1)) | Disabled when page &lt;= 1 · Shown when filtered.length &gt; pageSize |
| 161 | button / button | Next | onClick () =&gt; setPage(value =&gt; Math.min(pageCount, value + 1)) | Disabled when page &gt;= pageCount · Shown when filtered.length &gt; pageSize |

### features/admin/HiringInquiries.jsx

API paths referenced in this component: `/api/placement/hiring-inquiries`, `/api/placement/hiring-inquiries/tpos`, `/api/placement/hiring-inquiries/assign`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 102 | button / button | {{loading ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : 'Refresh'}} | onClick fetchData | Disabled when loading |
| 104 | input | Search company, contact, role, or TPO | onChange event =&gt; { setSearch(event.target.value); setPage(1); } | — |
| 116 | a | {{inquiry.email}} | Open `mailto:${inquiry.email}` | Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 117 | a | {{inquiry.phone \|\| 'Not provided'}} | Open `tel:${inquiry.phone}` | Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 124 | a | {{inquiry.website}} | Open inquiry.website | Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 · Shown when /^https?:\/\//i.test(String(inquiry.website \|\| '')) |
| 127 | select | `Assign ${inquiry.company} to a placement officer` | onChange event =&gt; setSelections(current =&gt; ({ ...current, [inquiry.inquiryId]: event.target.value })) | Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 127 | button / button | {{sending ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={16} /&gt; Sending…&lt;/&gt; : &lt;&gt;&lt;PaperPlaneTilt size={16} /&gt;{failed ? 'Retry / assign' : inquiry.assignedTpo ? 'Update assignmen}} | onClick () =&gt; assign(inquiry) [assign@81] → /api/placement/hiring-inquiries/assign | Disabled when sending \|\| !selectedTpo · Shown unless loading && !hasLoaded · Shown unless filtered.length === 0 |
| 132 | button / button | Previous | onClick () =&gt; setPage(value =&gt; Math.max(1, value - 1)) | Disabled when page &lt;= 1 · Shown when filtered.length &gt; pageSize |
| 132 | button / button | Next | onClick () =&gt; setPage(value =&gt; Math.min(pageCount, value + 1)) | Disabled when page &gt;= pageCount · Shown when filtered.length &gt; pageSize |

### features/admin/PlacementReconciliation.jsx

API paths referenced in this component: `/api/admin/placement-reconciliation/refresh`, `/api/admin/placement-reconciliation`, `/api/admin/placement-audit`, `/api/admin/placement-reconciliation/repair-manual-saves`, `/api/admin/placement-reconciliation/rebuild`, `/api/admin/company-opening-report`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 114 | button / button | {{loading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ArrowClockwise /&gt;}} Refresh source data | onClick () =&gt; void load(true) | Disabled when loading \|\| actionLoading |
| 115 | button / button | {{actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;Wrench /&gt;}} Retry manual saves {{reconciliation.missingManualLogCount}} | onClick () =&gt; void runAdminAction('/api/admin/placement-reconciliation/repair-manual-saves', `Retry ${reconciliation.missingManualLogCount} incomplete manual placement save(s)? This will fill missing TPO_Log entries and refresh the derived sheet.`) [runAdminAction@77] → /api/admin/placement-reconciliation/repair-manual-saves | Disabled when loading \|\| actionLoading · Shown when reconciliation?.missingManualLogCount &gt; 0 |
| 116 | button / button | {{actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ArrowCounterClockwise /&gt;}} Rebuild placed sheet | onClick () =&gt; void runAdminAction('/api/admin/placement-reconciliation/rebuild', 'Rebuild the entire Placed_Students projection from TPO_Log? The current sheet will be backed up before it is cleared and rebuilt.') [runAdminAction@77] → /api/admin/placement-reconciliation/rebuild | Disabled when loading \|\| actionLoading \|\| !meta?.sourceHealthy |
| 117 | button / button | {{actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ClipboardText /&gt;}} Send company report | onClick () =&gt; void runAdminAction('/api/admin/company-opening-report', 'Send yesterday’s company resume delivery report to the configured recipients? The daily guard prevents a second report for the same date.') [runAdminAction@77] → /api/admin/company-opening-report | Disabled when loading \|\| actionLoading \|\| !meta?.sourceHealthy |

### features/admin/SecurityActivity.jsx

API paths referenced in this component: `/api/admin/security-logs`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 150 | input / text | Search staff, email, branch, or IP... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 151 | select | {{uniqueRoles.map(r =&gt; &lt;option key={r} value={r}&gt;{r === 'All' ? 'All Roles' : r}&lt;/option&gt;)}} | onChange (e) =&gt; setRoleFilter(e.target.value) | — |
| 154 | select | All Devices Desktop Only Mobile Only Tablet Only | onChange (e) =&gt; setDeviceFilter(e.target.value) | — |
| 208 | button | Audit User | onClick () =&gt; setSelectedUser(user) | Shown unless loading · Shown unless filteredUsers.length === 0 |
| 224 | div | Close {{(Array.isArray(selectedUser.history) ? selectedUser.history : []).length ? selectedUser.history.map((item, idx) =&gt; ( &lt;div key={`${item.timestamp \|\| 'login'}-${idx}`} styl}} | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelectedUser(null); } | Shown when selectedUser && typeof document !== 'undefined' |
| 231 | button / button | Close | onClick () =&gt; setSelectedUser(null) | Shown when selectedUser && typeof document !== 'undefined' |

### features/admin/Settings.jsx

API paths referenced in this component: `/api/tpo/profile/update-photo`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 113 | div | {{imageInfo ? &lt;img src={imageInfo.src} alt="Photo crop preview" draggable="false" style={{ position: 'absolute', left: `calc(50% + ${offset.x}px)`, top: `calc(50% + ${offse}} {{error && &lt;div className="profile-crop-error" role="alert"&gt;{error}&lt;/div&gt;}} Cancel {{busy ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={18} /&gt; Uploading…&lt;/&gt; : &lt;&gt;&lt;Crop size={18} weight="bold" /&gt; Crop &amp; upload&lt;/&gt;}} {{` .profile-crop-backdrop{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;padding:20px;background:rgba(3,7,18,.82);backdrop-filter:blur(14px);-webkit}} | onClick event =&gt; { if (event.target === event.currentTarget && !busy) onCancel(); } | — |
| 118 | button / button | Close crop tool | onClick onCancel | Disabled when busy |
| 122 | div | Drag image to adjust crop | onPointerDown handlePointerDown [handlePointerDown@67] · onPointerMove handlePointerMove [handlePointerMove@72] · onPointerUp handlePointerUp [handlePointerUp@79] · onPointerCancel handlePointerUp [handlePointerUp@79] | — |
| 128 | input / range | Zoom photo | onChange handleZoom [handleZoom@83] | Disabled when !imageInfo \|\| busy |
| 136 | button / button | Cancel | onClick onCancel | Disabled when busy |
| 137 | button / button | {{busy ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={18} /&gt; Uploading…&lt;/&gt; : &lt;&gt;&lt;Crop size={18} weight="bold" /&gt; Crop &amp; upload&lt;/&gt;}} | onClick applyCrop [applyCrop@89] | Disabled when !imageInfo \|\| busy |
| 245 | button | Account Profile | onClick () =&gt; { setActiveTab('profile'); setMessage({text:'', type:''}); } | — |
| 252 | button | Appearance | onClick () =&gt; { setActiveTab('appearance'); setMessage({ text: '', type: '' }); setAppearanceNotice(''); } | — |
| 284 | input / file | — | onChange handlePhotoSelection [handlePhotoSelection@193] | Shown when activeTab === 'profile' |
| 286 | button | {{isUploading ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;Camera size={18} weight="fill" /&gt;}} | onClick () =&gt; fileInputRef.current?.click() | Disabled when isUploading · Shown when activeTab === 'profile' |
| 303 | input / text | — | Form field | Shown when activeTab === 'profile' |
| 308 | input / text | — | Form field | Shown when activeTab === 'profile' |
| 314 | input / text | — | Form field | Shown when activeTab === 'profile' |
| 318 | input / text | — | Form field | Shown when activeTab === 'profile' |
| 324 | input / text | — | Form field | Shown when activeTab === 'profile' |
| 345 | button / button | {{option.label}} {{appearance.theme === option.id && &lt;CheckCircle size={18} weight="fill" /&gt;}} | onClick () =&gt; updateAppearance({ theme: option.id }) [updateAppearance@177] | Shown when activeTab === 'appearance' |
| 356 | button / button | `${option.label} accent` | onClick () =&gt; updateAppearance({ accent: option.id }) [updateAppearance@177] | Shown when activeTab === 'appearance' |
| 367 | ProfilePhotoCropModal | — | onCancel () =&gt; !isUploading && setPhotoToCrop(null) · onConfirm handlePhotoUpload [handlePhotoUpload@202] → /api/tpo/profile/update-photo | Shown when photoToCrop |

### features/admin/UserManagement.jsx

API paths referenced in this component: `/api/admin/users`, `/api/admin/users/update`, `/api/admin/users/add`, `/api/admin/users/profile-photo`, `/api/admin/users/delete`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 73 | a | Open profile photo ↗ | Open cleanValue | Shown when isProfilePhoto |
| 452 | button | Add New User | onClick openAddModal [openAddModal@213] | Shown when !selectedRole |
| 460 | button / button | Retry | onClick () =&gt; void fetchUsers(targetDisplayMonth) [fetchUsers@124] → /api/admin/users | Disabled when loading · Shown when !selectedRole · Shown unless loading && users.length === 0 · Shown when loadError && users.length === 0 |
| 468 | div | {{role}} {{roleData[role]}} Users | onClick () =&gt; { setSelectedRole(role); setPage(1); } · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)'; } | Shown when !selectedRole · Shown unless loading && users.length === 0 · Shown unless loadError && users.length === 0 · Shown unless roleList.length === 0 |
| 490 | button | Back to Roles | onClick () =&gt; { setSelectedRole(null); setPage(1); } | Shown unless !selectedRole |
| 498 | button | Add New User | onClick openAddModal [openAddModal@213] | Shown unless !selectedRole |
| 503 | button / button | Retry | onClick () =&gt; void fetchUsers(targetDisplayMonth) [fetchUsers@124] → /api/admin/users | Disabled when loading · Shown unless !selectedRole · Shown when loadError |
| 507 | input / text | `Search ${selectedRole}s by name or email...` | onChange (e) =&gt; { setSearchQuery(e.target.value); setPage(1); } | Shown unless !selectedRole |
| 517 | input / checkbox | — | onChange event =&gt; { setShowInactive(event.target.checked); setPage(1); } | Shown unless !selectedRole |
| 520 | button | — | onClick () =&gt; setViewType('grid') | Shown unless !selectedRole |
| 521 | button | — | onClick () =&gt; setViewType('list') | Shown unless !selectedRole |
| 560 | button | Edit | onClick () =&gt; openEditModal(user) [openEditModal@223] | Shown unless !selectedRole · Shown unless filteredUsers.length === 0 · Shown when viewType === 'grid' |
| 563 | button | Remove | onClick () =&gt; handleDeleteUser(user) [handleDeleteUser@338] | Shown unless !selectedRole · Shown unless filteredUsers.length === 0 · Shown when viewType === 'grid' |
| 626 | button | Edit User | onClick () =&gt; openEditModal(user) [openEditModal@223] | Shown unless !selectedRole · Shown unless filteredUsers.length === 0 · Shown unless viewType === 'grid' |
| 633 | button | Delete User | onClick () =&gt; handleDeleteUser(user) [handleDeleteUser@338] | Shown unless !selectedRole · Shown unless filteredUsers.length === 0 · Shown unless viewType === 'grid' |
| 649 | button / button | Previous | onClick () =&gt; setPage(value =&gt; Math.max(1, value - 1)) | Disabled when currentPage &lt;= 1 · Shown unless !selectedRole · Shown when filteredUsers.length &gt; pageSize |
| 649 | button / button | Next | onClick () =&gt; setPage(value =&gt; Math.min(pageCount, value + 1)) | Disabled when currentPage &gt;= pageCount · Shown unless !selectedRole · Shown when filteredUsers.length &gt; pageSize |
| 655 | div | {{isEditMode ? &lt;PencilSimple color="var(--accent-primary)" /&gt; : &lt;UserPlus color="var(--accent-primary)" /&gt;}} {{isEditMode ? 'Edit System User' : 'Add New System User'}} {{error && ( &lt;div className="alert alert-error" style={{ margin: '14px 24px 0', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}&gt; &lt;WarningCircle size={20}} {{(!isTpoRole(formData.role) \|\| isGifty) && ( &lt;div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px', padding: '15px', background:}} {{isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) && ( &lt;section style={{ marginBottom: 18, padding: 15, borderRadius: 12, border: '1px sol}} {{!isTpoRole(formData.role) && ( &lt;div className="form-group" style={{ maxWidth: 300, marginBottom: 18 }}&gt; &lt;label&gt;Account status&lt;/label&gt; &lt;select name="status" value={formDat}} {{&lt;section style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 18, padding: 14, borderRadius: 12, border: '1px solid rgba(56,189,248,.2}} {{!isTpoRole(formData.role) && formData.sheet !== 'Contact' && ( &lt;section style={{ margin: '0 0 18px', padding: 15, borderRadius: 12, border: '1px solid rgba(168,85,247,.28}} | onMouseDown event =&gt; { if (event.target === event.currentTarget && !isSubmitting) setIsModalOpen(false); } | Shown when isModalOpen && typeof document !== 'undefined' |
| 663 | button / button | Close user editor | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen && typeof document !== 'undefined' |
| 672 | form | {{(!isTpoRole(formData.role) \|\| isGifty) && ( &lt;div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '20px', padding: '15px', background:}} {{isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) && ( &lt;section style={{ marginBottom: 18, padding: 15, borderRadius: 12, border: '1px sol}} {{!isTpoRole(formData.role) && ( &lt;div className="form-group" style={{ maxWidth: 300, marginBottom: 18 }}&gt; &lt;label&gt;Account status&lt;/label&gt; &lt;select name="status" value={formDat}} {{&lt;section style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 18, padding: 14, borderRadius: 12, border: '1px solid rgba(56,189,248,.2}} {{(!isEditMode \|\| isSuperAdmin) ? &lt;div className="form-group"&gt; &lt;label&gt;{isEditMode ? 'Reset portal password (optional)' : 'Initial password'}&lt;/label&gt; &lt;div style={{ display: }} Assigned Branches {{formData.assignedBranches.length === 0 ? &lt;span style={{ color: 'var(--text-muted)' }}&gt;Select branches...&lt;/span&gt; : formData.assignedBranches.map(b =&gt; ( &lt;span key={b} style}} {{isBranchDropdownOpen && ( &lt;div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--card-bg)', border: '1px solid var(--card-border)', border}} {{!isTpoRole(formData.role) && formData.sheet !== 'Contact' && ( &lt;section style={{ margin: '0 0 18px', padding: 15, borderRadius: 12, border: '1px solid rgba(168,85,247,.28}} Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Create User')}} | onSubmit handleSubmit [handleSubmit@265] → /api/admin/users/update, /api/admin/users/add, /api/admin/users, /api/admin/users/profile-photo | Shown when isModalOpen && typeof document !== 'undefined' |
| 679 | input / text | e.g. IPCS-EMP-1024 | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) \|\| isGifty · Shown when !isTpoRole(formData.role) |
| 684 | input / month | Month for this TPO placement target | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) \|\| isGifty · Shown when String(formData.role \|\| '').toLowerCase().includes('tpo') \|\| String(formData.role \|\| '').toLowerCase().includes('placement officer') |
| 685 | input / number | Target for selected month | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) \|\| isGifty · Shown when String(formData.role \|\| '').toLowerCase().includes('tpo') \|\| String(formData.role \|\| '').toLowerCase().includes('placement officer') |
| 698 | input / text | linkedin.com/in/... | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) |
| 702 | input / date | birthday | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) |
| 706 | input / text | Corporate Relations Officer | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) |
| 710 | select | Active Inactive | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) |
| 717 | textarea | Add a short professional profile... | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isGifty && (isEditMode ? formData.sheet === 'Contact' : isTpoRole(formData.role)) |
| 727 | select | Active Inactive | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) |
| 746 | input / file | — | onChange event =&gt; setPhotoFile(event.target.files?.[0] \|\| null) | Shown when isModalOpen && typeof document !== 'undefined' |
| 748 | button / button | {{photoSaving ? 'Saving…' : 'Save photo'}} | onClick () =&gt; saveProfilePhoto(false) [saveProfilePhoto@372] → /api/admin/users/profile-photo | Disabled when photoSaving · Shown when isModalOpen && typeof document !== 'undefined' · Shown when isEditMode && photoFile |
| 749 | button / button | {{photoSaving ? 'Working…' : 'Remove photo'}} | onClick () =&gt; saveProfilePhoto(true) [saveProfilePhoto@372] → /api/admin/users/profile-photo | Disabled when photoSaving · Shown when isModalOpen && typeof document !== 'undefined' · Shown when formData.profilePhoto |
| 757 | input / text | userName | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' |
| 761 | input / email | email | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' |
| 768 | input / text | contact | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' |
| 773 | input / showNewPassword ? 'text' : 'password' | newPassword | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isEditMode \|\| isSuperAdmin |
| 774 | button / button | showNewPassword ? 'Hide entered password' : 'Show entered password' | onClick () =&gt; setShowNewPassword(value =&gt; !value) | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isEditMode \|\| isSuperAdmin |
| 787 | select | {{formData.role && !ROLE_CHOICES.some(role =&gt; role.toLowerCase() === formData.role.toLowerCase()) && &lt;option value={formData.role}&gt;{formData.role} · current role&lt;/option&gt;}} Placement Officer (TPO) {{isEditMode && formData.sheet === 'User' ? ' · managed in the TPO directory' : ''}} Branch Asset Manager (BAM) Regional Technical Head (RTH) Territory Technical Head (TTH) Regional Manager (RM) Territory Manager (TM) Branch Manager (BM) Technical Lead (TL) Trainer General Manager (Admin) Technical Head (Admin) Zonal Placement Head (Admin) | onChange handleInputChange [handleInputChange@185] | Disabled when formData.sheet === 'Contact' · Shown when isModalOpen && typeof document !== 'undefined' |
| 806 | select | {{formData.access && !ACCESS_CHOICES.some(access =&gt; access.toLowerCase().replace(/[^a-z0-9]/g, '') === formData.access.toLowerCase().replace(/[^a-z0-9]/g, '')) && &lt;option v}} View Only View & Edit SUPER ADMIN | onChange handleInputChange [handleInputChange@185] | Disabled when formData.sheet === 'Contact' · Shown when isModalOpen && typeof document !== 'undefined' |
| 820 | button / button | Select all | onClick selectAllCourses [selectAllCourses@436] | Disabled when formData.sheet === 'Contact' · Shown when isModalOpen && typeof document !== 'undefined' |
| 821 | button / button | Clear | onClick clearCourseSelection [clearCourseSelection@437] | Disabled when formData.sheet === 'Contact' · Shown when isModalOpen && typeof document !== 'undefined' |
| 827 | input / checkbox | — | onChange () =&gt; toggleCourseSelection(course) [toggleCourseSelection@202] | Disabled when formData.sheet === 'Contact' · Shown when isModalOpen && typeof document !== 'undefined' |
| 844 | select | -- Select Sitting Branch -- {{!ALL_BRANCHES.some(branch =&gt; branch.toLowerCase() === formData.sittingBranch.toLowerCase()) && formData.sittingBranch && &lt;option value={formData.sittingBranch}&gt;{formData.}} {{ALL_BRANCHES.map(b =&gt; &lt;option key={b} value={b}&gt;{b}&lt;/option&gt;)}} | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' |
| 854 | div | {{formData.assignedBranches.length === 0 ? &lt;span style={{ color: 'var(--text-muted)' }}&gt;Select branches...&lt;/span&gt; : formData.assignedBranches.map(b =&gt; ( &lt;span key={b} style}} | onClick () =&gt; setIsBranchDropdownOpen(!isBranchDropdownOpen) | Shown when isModalOpen && typeof document !== 'undefined' |
| 868 | input / checkbox | — | onChange () =&gt; toggleBranchSelection(branch) [toggleBranchSelection@191] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isBranchDropdownOpen |
| 877 | button / button | Done | onClick () =&gt; setIsBranchDropdownOpen(false) | Shown when isModalOpen && typeof document !== 'undefined' · Shown when isBranchDropdownOpen |
| 886 | input | Generated automatically when blank | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 887 | input | Technical, Academic, Placement… | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 888 | input | e.g. 1, 2, 3 | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 889 | input | Manager's User ID | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 890 | input | zone | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 891 | input | region | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 892 | input | territory | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 893 | select | Yes No | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 894 | input | linkedin.com/in/… | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 895 | input / date | birthday | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 896 | input | Team Lead, Trainer… | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 897 | textarea | Professional profile or role description | onChange handleInputChange [handleInputChange@185] | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 898 | input | Set when the account is created | Form field | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 899 | input | Set when the account is saved | Form field | Shown when isModalOpen && typeof document !== 'undefined' · Shown when !isTpoRole(formData.role) && formData.sheet !== 'Contact' |
| 907 | button / button | Cancel | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen && typeof document !== 'undefined' |
| 908 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Create User')}} | form submit handleSubmit [handleSubmit@265] → /api/admin/users/update, /api/admin/users/add, /api/admin/users, /api/admin/users/profile-photo | Disabled when isSubmitting · Shown when isModalOpen && typeof document !== 'undefined' |
| 917 | PortalConfirmDialog | Deactivate system user? | onCancel () =&gt; setDeleteTarget(null) · onConfirm confirmDeleteUser [confirmDeleteUser@351] → /api/admin/users/delete | — |
| 918 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/assets/AddAsset.jsx

API paths referenced in this component: `/api/v1/assets/form-data`, `/api/v1/assets/`, `/api/v1/assets/inventory/add`, `/api/v1/assets/add`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 245 | button / button | Dismiss notification | onClick () =&gt; setNotification(null) | Shown when notification |
| 250 | Link | Open asset register ↗ | Open /assets/register | — |
| 254 | button / button | Retry | onClick () =&gt; void loadFormData() | Shown unless loading \|\| editLoading · Shown when formLoadError |
| 255 | form | {{recordType === 'CONSUMABLE' ? &lt;&gt; &lt;section className="asset-register-card"&gt; &lt;div className="asset-card-heading"&gt;&lt;div&gt;&lt;span&gt;01 · STOCK DETAILS&lt;/span&gt;&lt;h2&gt;Describe the stock&lt;}} | onSubmit handleSubmit [handleSubmit@127] → /api/v1/assets/inventory/add, /api/v1/assets/, /api/v1/assets/add | Shown unless loading \|\| editLoading · Shown unless formLoadError |
| 259 | button / button | Equipment / asset Furniture, devices, and reusable equipment. | onClick () =&gt; { setRecordType('ASSET'); setSearchParams({}); } | Disabled when Boolean(editAssetId) · Shown unless loading \|\| editLoading · Shown unless formLoadError |
| 260 | button / button | Consumable stock Paper, stationery, cables, and other counted stock. | onClick () =&gt; { setRecordType('CONSUMABLE'); setSearchParams({ type: 'consumable' }); } | Disabled when Boolean(editAssetId) · Shown unless loading \|\| editLoading · Shown unless formLoadError |
| 265 | Link | Manage categories ↗ | Open /assets/categories | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 266 | AssetCategoryFields / CONSUMABLE | — | onCategoryChange (value, record) =&gt; setStock(current =&gt; ({ ...current, category: value, categoryId: record?.categoryid \|\| record?.category_id \|\| '', subcategory: '', subcategoryId: '', assetType: '', assetTypeId: '' })) · onSubcategoryChange (value, record) =&gt; setStock(current =&gt; ({ ...current, subcategory: value, subcategoryId: record?.subcategoryid \|\| record?.subcategory_id \|\| '' })) · onAssetTypeChange (value, record) =&gt; setStock(current =&gt; ({ ...current, assetType: value, assetTypeId: record?.assettypeid \|\| record?.asset_type_id \|\| '' })) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 271 | input | e.g. A4 paper ream | onChange event =&gt; setStock(current =&gt; ({ ...current, name: event.target.value })) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 272 | select | Select branch {{dbData.branches.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;)}} | onChange event =&gt; setStock(current =&gt; ({ ...current, branch: event.target.value })) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 273 | input / number | — | onChange event =&gt; setStock(current =&gt; ({ ...current, quantity: event.target.value })) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 274 | input / number | — | onChange event =&gt; setStock(current =&gt; ({ ...current, minQuantity: event.target.value })) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 277 | button / submit | {{isSubmitting ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Saving stock…&lt;/&gt; : &lt;&gt;&lt;CheckCircle size={19} /&gt; Register stock&lt;/&gt;}} | form submit handleSubmit [handleSubmit@127] → /api/v1/assets/inventory/add, /api/v1/assets/, /api/v1/assets/add | Disabled when isSubmitting · Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown when recordType === 'CONSUMABLE' |
| 282 | button / button | Track each item Use when pieces have their own identity, such as laptops, projectors, or cameras. | onClick () =&gt; setTrackingMode('INDIVIDUAL') [setTrackingMode@121] | Disabled when Boolean(editAssetId) · Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 285 | button / button | Track a quantity group Use for identical items managed together, such as 20 chairs or 12 keyboards. | onClick () =&gt; setTrackingMode('QUANTITY') [setTrackingMode@121] | Disabled when Boolean(editAssetId) · Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 293 | Link | Manage categories ↗ | Open /assets/categories | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 294 | AssetCategoryFields / ASSET | — | onCategoryChange (value, record) =&gt; setAsset(current =&gt; ({ ...current, category: value, categoryId: record?.categoryid \|\| record?.category_id \|\| '', subcategory: '', subcategoryId: '', assetType: '', assetTypeId: '' })) · onSubcategoryChange (value, record) =&gt; { setAsset(current =&gt; ({ ...current, subcategory: value, subcategoryId: record?.subcategoryid \|\| record?.subcategory_id \|\| '' })); setCustomFields([]); } · onAssetTypeChange (value, record) =&gt; setAsset(current =&gt; ({ ...current, assetType: value, assetTypeId: record?.assettypeid \|\| record?.asset_type_id \|\| '' })) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 299 | input | e.g. Training room keyboard | onChange event =&gt; setField('name', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 300 | input / number | — | onChange event =&gt; setField('quantity', event.target.value) [setField@113] | Disabled when Boolean(editAssetId) · Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when isQuantity |
| 301 | input | e.g. Logitech | onChange event =&gt; setField('brand', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 302 | input | Model or variant | onChange event =&gt; setField('model', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 304 | button / button | {{showSpecifications ? 'Hide item-specific details' : 'Add item-specific details'}} {{showSpecifications ? '−' : '+'}} | onClick () =&gt; setShowSpecifications(value =&gt; !value) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when !isQuantity |
| 306 | input | Specification name | onChange event =&gt; setCustomField(index, 'name', event.target.value) [setCustomField@125] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when !isQuantity && showSpecifications |
| 306 | input | Specification value | onChange event =&gt; setCustomField(index, 'value', event.target.value) [setCustomField@125] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when !isQuantity && showSpecifications |
| 306 | button / button | Remove specification | onClick () =&gt; setCustomFields(current =&gt; current.filter((_, itemIndex) =&gt; itemIndex !== index)) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when !isQuantity && showSpecifications |
| 307 | button / button | Add a detail | onClick () =&gt; setCustomFields(current =&gt; [...current, { name: '', value: '' }]) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when !isQuantity && showSpecifications |
| 314 | select | Select branch {{dbData.branches.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;)}} | onChange event =&gt; { setField('branch', event.target.value); setField('location', ''); setCustomLocation(''); } [setField@113] | Disabled when Boolean(editAssetId) · Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 315 | select | Select a room or area {{[...new Set([...locationOptions, ...(asset.location && asset.location !== '__other__' ? [asset.location] : [])])].map(location =&gt; &lt;option value={location} key={location}&gt;}} Add a new room or space | onChange event =&gt; { setField('location', event.target.value); setCustomLocation(''); } [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 315 | input | New room or space name | onChange event =&gt; setCustomLocation(event.target.value) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when asset.location === '__other__' |
| 315 | select | New location type | onChange event =&gt; setCustomLocationArea(event.target.value) | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when asset.location === '__other__' |
| 316 | select | New Excellent Good Fair {{!editAssetId && &lt;option value="DAMAGED"&gt;Damaged&lt;/option&gt;}} | onChange event =&gt; setField('condition', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 316 | textarea | Damage description | onChange event =&gt; setField('damageIssue', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' · Shown when !editAssetId && asset.condition === 'DAMAGED' |
| 322 | DateInput | — | onChange event =&gt; setField('purchaseDate', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 323 | input / number | 0.00 | onChange event =&gt; setField('purchaseCost', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 324 | input | Vendor name | onChange event =&gt; setField('vendor', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 325 | input | Invoice reference | onChange event =&gt; setField('invoice', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 326 | DateInput | — | onChange event =&gt; setField('warrantyEnd', event.target.value) [setField@113] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 328 | input / file | — | onChange event =&gt; setPhoto(event.target.files?.[0] \|\| null) [setPhoto@114] | Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |
| 331 | button / submit | {{isSubmitting ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Saving record…&lt;/&gt; : &lt;&gt;&lt;CheckCircle size={19} /&gt; {editAssetId ? 'Save changes' : isQuantity ? 'Save quantity}} | form submit handleSubmit [handleSubmit@127] → /api/v1/assets/inventory/add, /api/v1/assets/, /api/v1/assets/add | Disabled when isSubmitting · Shown unless loading \|\| editLoading · Shown unless formLoadError · Shown unless recordType === 'CONSUMABLE' |

### features/assets/AssetActivity.jsx

API paths referenced in this component: `/api/v1/assets/activity`, `/api/v1/assets`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 43 | button | Retry | onClick refresh [refresh@40] | Shown when error |
| 45 | button | Refresh | onClick refresh [refresh@40] | — |
| 46 | form | Asset item All permitted items {{assets.map(asset =&gt; &lt;option key={asset.assetId} value={asset.assetId}&gt;{asset.name \|\| 'Unnamed item'} · {asset.assetId}&lt;/option&gt;)}} Search Apply filters | onSubmit applyFilters [applyFilters@39] | — |
| 47 | select | All permitted items {{assets.map(asset =&gt; &lt;option key={asset.assetId} value={asset.assetId}&gt;{asset.name \|\| 'Unnamed item'} · {asset.assetId}&lt;/option&gt;)}} | onChange event =&gt; setSelectedAsset(event.target.value) | — |
| 48 | input | Item, branch, action, or staff name | onChange event =&gt; setSearch(event.target.value) | — |
| 49 | button / submit | Apply filters | form submit applyFilters [applyFilters@39] | — |

### features/assets/AssetApprovals.jsx

API paths referenced in this component: `/api/v1/assets/approvals`, `/api/v1/assets/transfers`, `/api/v1/assets`, `/api/v1/assets/approvals/`, `/api/v1/assets/transfers/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 73 | form | Reason for rejection Cancel Confirm rejection | onSubmit submitRejection [submitRejection@63] → /api/v1/assets/approvals/, /api/v1/assets/transfers/ | Shown when rejecting?.kind === kind && rejecting.id === id |
| 73 | textarea | Explain what needs to be corrected | onChange event =&gt; setReason(event.target.value) | Shown when rejecting?.kind === kind && rejecting.id === id |
| 73 | button / button | Cancel | onClick () =&gt; setRejecting(null) | Shown when rejecting?.kind === kind && rejecting.id === id |
| 73 | button / submit | Confirm rejection | form submit submitRejection [submitRejection@63] → /api/v1/assets/approvals/, /api/v1/assets/transfers/ | Disabled when !reason.trim() \|\| rowBusy · Shown when rejecting?.kind === kind && rejecting.id === id |
| 74 | button / button | Approve | onClick () =&gt; void decide(kind, id, 'APPROVED') [decide@48] → /api/v1/assets/approvals/, /api/v1/assets/transfers/ | Disabled when rowBusy · Shown when !rejecting \|\| rejecting.id !== id |
| 74 | button / button | Reject | onClick () =&gt; beginReject(kind, id) [beginReject@62] | Disabled when rowBusy · Shown when !rejecting \|\| rejecting.id !== id |
| 79 | button | Dismiss | onClick () =&gt; setMessage('') | Shown when message |
| 80 | button | Retry | onClick () =&gt; void load() | Shown when error |
| 81 | button | Refresh | onClick () =&gt; void load() | — |

### features/assets/AssetCategories.jsx

API paths referenced in this component: `/api/v1/assets/form-data`, `/api/v1/assets/config/category`, `/api/v1/assets/config/subcategory`, `/api/v1/assets/config/asset-type`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 154 | div | {{modal === 'category' ? &lt;&gt; &lt;label&gt;Main category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))}}} {{notice?.type === 'error' && &lt;p className="asset-categories-modal-error" role="alert"&gt;{notice.text}&lt;/p&gt;}} | onMouseDown event =&gt; { if (event.target === event.currentTarget && !saving) setModal(''); } | Shown when modal |
| 156 | button / button | Close dialog | onClick () =&gt; !saving && setModal('') | Shown when modal |
| 157 | form | {{modal === 'category' ? &lt;&gt; &lt;label&gt;Main category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))}}} {{notice?.type === 'error' && &lt;p className="asset-categories-modal-error" role="alert"&gt;{notice.text}&lt;/p&gt;}} Cancel {{saving ? &lt;&gt;&lt;CircleNotch className="asset-categories-spin" size={16} /&gt; Saving…&lt;/&gt; : 'Save classification'}} | onSubmit submit [submit@113] → /api/v1/assets/config/category, /api/v1/assets/config/subcategory, /api/v1/assets/config/asset-type | Shown when modal |
| 159 | input | e.g. Industrial equipment | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | Shown when modal · Shown when modal === 'category' |
| 160 | select | Trackable assets Consumable stock | onChange event =&gt; setDraft(current =&gt; ({ ...current, type: event.target.value })) | Shown when modal · Shown when modal === 'category' |
| 162 | select | Choose a main category {{uniqueCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;)}} | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value })) [categoryId@13] | Shown when modal · Shown unless modal === 'category' · Shown when modal === 'subcategory' |
| 163 | input | e.g. Controllers & processors | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | Shown when modal · Shown unless modal === 'category' · Shown when modal === 'subcategory' |
| 165 | select | Trackable assets Consumable stock | onChange event =&gt; setDraft(current =&gt; ({ ...current, type: event.target.value })) | Shown when modal · Shown unless modal === 'category' · Shown when modal === 'subcategory' · Shown when typeOf(uniqueCategories.find(item =&gt; norm(categoryId(item)) === norm(draft.categoryId))) === 'GENERAL' |
| 168 | select | Choose a main category {{uniqueCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;)}} | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value, subcategoryId: '' })) [categoryId@13] | Shown when modal · Shown unless modal === 'category' · Shown unless modal === 'subcategory' |
| 169 | select | Choose a subcategory {{data.subcategories.filter(item =&gt; norm(childParentId(item)) === norm(draft.categoryId) && (filter === 'ALL' \|\| (filter === 'CONSUMABLES' ? isConsumable(item) : !isConsuma}} | onChange event =&gt; { const selected = data.subcategories.find(item =&gt; norm(childId(item)) === norm(event.target.value)); setDraft(current =&gt; ({ ...current, subcategoryId: event.target.value, type: typeOf(selected) === 'CONSUMABLE' ? 'CONSUMABLE' : 'ASSET' })); } [norm@10, childId@15, typeOf@27] | Shown when modal · Shown unless modal === 'category' · Shown unless modal === 'subcategory' |
| 173 | input | e.g. PLC trainer kit | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | Shown when modal · Shown unless modal === 'category' · Shown unless modal === 'subcategory' |
| 177 | button / button | Cancel | onClick () =&gt; !saving && setModal('') | Shown when modal |
| 177 | button / submit | {{saving ? &lt;&gt;&lt;CircleNotch className="asset-categories-spin" size={16} /&gt; Saving…&lt;/&gt; : 'Save classification'}} | form submit submit [submit@113] → /api/v1/assets/config/category, /api/v1/assets/config/subcategory, /api/v1/assets/config/asset-type | Disabled when saving · Shown when modal |
| 187 | button / button | Refresh | onClick () =&gt; void loadCategories() | Disabled when loading |
| 187 | button / button | Add main category | onClick () =&gt; openModal('category') [openModal@104] | — |
| 199 | button / button | Add subcategory | onClick () =&gt; openModal('subcategory') [openModal@104] | Disabled when !uniqueCategories.length |
| 201 | button / button | {{label}} | onClick () =&gt; setFilter(value) | — |
| 202 | input | Search category, subcategory, or item type | onChange event =&gt; setSearch(event.target.value) | — |
| 207 | button / button | Try again | onClick () =&gt; void loadCategories() | Shown unless loading · Shown when loadError |
| 219 | button / button | Type | onClick () =&gt; openModal('assetType', category, child) [openModal@104] | Shown unless loading · Shown unless loadError · Shown when visibleCategories.length · Shown when children.length |
| 223 | button / button | Add subcategory under this category | onClick () =&gt; openModal('subcategory', category) [openModal@104] | Shown unless loading · Shown unless loadError · Shown when visibleCategories.length |

### features/assets/AssetCategoryFields.jsx

API paths referenced in this component: `/api/v1/assets/config/category`, `/api/v1/assets/config/subcategory`, `/api/v1/assets/config/asset-type`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 89 | input / text | label | onFocus openOptions [openOptions@57] · onClick () =&gt; open ? null : openOptions() [openOptions@57] · onChange event =&gt; { setQuery(event.target.value); setActiveIndex(0); setOpen(true); } · onKeyDown onKeyDown [onKeyDown@68] | Disabled when disabled |
| 94 | button / button | Clear search | onClick () =&gt; { setQuery(''); setActiveIndex(0); inputRef.current?.focus(); } | Shown when open |
| 100 | button / button | {{option.label === value ? &lt;Check size={15} weight="bold" /&gt; : &lt;i /&gt;}} {{option.label}} {{option.meta && &lt;small&gt;{option.meta}&lt;/small&gt;}} | onMouseEnter () =&gt; setActiveIndex(index) · onClick () =&gt; choose(option) [choose@63] | Shown when open · Shown when matches.length |
| 252 | PremiumCombobox | type === 'CONSUMABLE' ? 'Stock category' : 'Main category' | onSelect option =&gt; { onCategoryChange(option.label, option.item); onSubcategoryChange('', null); onAssetTypeChange('', null); } | Disabled when loading |
| 256 | button / button | Add category | onClick () =&gt; openModal('category') [openModal@190] | — |
| 260 | PremiumCombobox | Subcategory | onSelect option =&gt; { onSubcategoryChange(option.label, option.item); onAssetTypeChange('', null); } | Disabled when !selectedCategory |
| 264 | button / button | Add subcategory | onClick () =&gt; openModal('subcategory') [openModal@190] | Disabled when !selectedCategory |
| 268 | PremiumCombobox | Item or asset type | onSelect option =&gt; onAssetTypeChange(option.label, option.item) | Disabled when !selectedSubcategory |
| 272 | button / button | Add item type | onClick () =&gt; openModal('assetType') [openModal@190] | Disabled when !selectedSubcategory |
| 276 | div | {{modal === 'category' ? &lt;label&gt;Category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))} placeho}} {{notice?.kind === 'error' && &lt;p className="asset-classification-modal-error" role="alert"&gt;{notice.text}&lt;/p&gt;}} | onMouseDown event =&gt; { if (event.target === event.currentTarget && !saving) setModal(''); } | Shown when modal |
| 278 | button / button | Close | onClick () =&gt; !saving && setModal('') | Shown when modal |
| 279 | form | {{modal === 'category' ? &lt;label&gt;Category name&lt;input autoFocus value={draft.name} onChange={event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value }))} placeho}} {{notice?.kind === 'error' && &lt;p className="asset-classification-modal-error" role="alert"&gt;{notice.text}&lt;/p&gt;}} Cancel {{saving ? 'Saving…' : 'Save classification'}} | onSubmit submitClassification [submitClassification@196] → /api/v1/assets/config/category, /api/v1/assets/config/subcategory, /api/v1/assets/config/asset-type | Shown when modal |
| 280 | input | e.g. Training equipment | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | Shown when modal · Shown when modal === 'category' |
| 282 | select | Choose a main category {{visibleCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;)}} | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value })) [categoryId@11] | Shown when modal · Shown unless modal === 'category' · Shown when modal === 'subcategory' |
| 283 | input | e.g. Laptop computers | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | Shown when modal · Shown unless modal === 'category' · Shown when modal === 'subcategory' |
| 285 | select | Choose a main category {{visibleCategories.map((item, index) =&gt; &lt;option key={categoryId(item) \|\| index} value={categoryId(item)}&gt;{categoryName(item)}&lt;/option&gt;)}} | onChange event =&gt; setDraft(current =&gt; ({ ...current, categoryId: event.target.value, subcategoryId: '' })) [categoryId@11, subcategoryId@13] | Shown when modal · Shown unless modal === 'category' · Shown unless modal === 'subcategory' |
| 286 | select | Choose a subcategory {{siblingSubcategories.map((item, index) =&gt; &lt;option key={subcategoryId(item) \|\| index} value={subcategoryId(item)}&gt;{subcategoryName(item)}&lt;/option&gt;)}} | onChange event =&gt; setDraft(current =&gt; ({ ...current, subcategoryId: event.target.value })) [subcategoryId@13] | Shown when modal · Shown unless modal === 'category' · Shown unless modal === 'subcategory' |
| 287 | input | e.g. PLC trainer kit | onChange event =&gt; setDraft(current =&gt; ({ ...current, name: event.target.value })) | Shown when modal · Shown unless modal === 'category' · Shown unless modal === 'subcategory' |
| 290 | button / button | Cancel | onClick () =&gt; !saving && setModal('') | Shown when modal |
| 290 | button / submit | {{saving ? 'Saving…' : 'Save classification'}} | form submit submitClassification [submitClassification@196] → /api/v1/assets/config/category, /api/v1/assets/config/subcategory, /api/v1/assets/config/asset-type | Disabled when saving · Shown when modal |

### features/assets/AssetDashboard.jsx

API paths referenced in this component: `/api/v1/assets/dashboard`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 67 | Link | Explore asset register | Open /assets/register | — |
| 67 | Link | Create QR labels | Open /assets/qr | — |
| 70 | button | Refresh asset dashboard | onClick () =&gt; void loadDashboard(true) | — |
| 73 | button / button | Try again | onClick () =&gt; void loadDashboard(true) | Shown when error |
| 75 | Link | `Open ${label}` | Open to | Shown unless loading · Shown when to |
| 77 | Link | {{title}} {{detail}} | Open path | Shown unless loading |
| 82 | Link | Open activity history | Open /assets/activity | Shown unless loading |
| 85 | Link | Explore branches | Open /assets/branches | Shown unless loading |
| 89 | Link | View all | Open /assets/activity | Shown unless loading |
| 91 | Link | Asset approvals Transfers and retirement requests {{Number(stats.pendingApprovals \|\| 0)}} | Open /assets/approvals | Shown unless loading · Shown when canApprove |
| 91 | Link | Open service tickets Assets awaiting repair {{Number(stats.activeMaintenance \|\| 0)}} | Open /assets/maintenance | Shown unless loading |
| 91 | Link | Low stock alerts Consumables at or below minimum {{stats.lowStock?.length \|\| 0}} | Open /assets/inventory | Shown unless loading |

### features/assets/AssetItemPage.jsx

API paths referenced in this component: `/api/v1/assets/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 52 | Link | Back to asset register | Open /assets/register | — |
| 53 | button | Retry | onClick () =&gt; void load() | Shown when error |
| 58 | a | {{display(photo.fileName \|\| photo.type)}} · {{formatPortalDate(photo.date, String(photo.date \|\| ''))}} | Open photo.url | Shown unless loading · Shown when data · Shown when photos.length |
| 58 | img | photo.fileName \|\| `${asset.name} asset photo ${index + 1}` | onError event =&gt; { event.currentTarget.style.display = 'none'; } [display@10] | Shown unless loading · Shown when data · Shown when photos.length |
| 73 | a | {{display(model.fileName \|\| model.type)}} Open model file · {{display(model.date)}} | Open model.url | Shown unless loading · Shown when data · Shown when !!models.length |
| 74 | a | {{display(document.fileName \|\| document.type)}} {{display(document.type)}} · {{display(document.date)}} · {{display(document.uploadedBy)}} | Open document.url | Shown unless loading · Shown when data · Shown when !!documents.length |

### features/assets/AssetList.jsx

API paths referenced in this component: `/api/v1/assets`, `/api/v1/assets/form-data`, `/api/v1/assets/`, `/api/v1/assets/assign`, `/api/v1/assets/return`, `/api/v1/assets/dispose`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 33 | input / file | — | onChange event =&gt; onChange(event.target.files?.[0] \|\| null) | — |
| 40 | div | {{children}} | onClick event =&gt; { if (event.target === event.currentTarget) onClose(); } | — |
| 42 | button / button | Close | onClick onClose | — |
| 309 | button / button | Dismiss | onClick () =&gt; setMessage('') | Shown when message |
| 313 | button / button | Register an item | onClick () =&gt; navigate('/assets/add') | Shown when canManage |
| 314 | button / button | Service tickets | onClick () =&gt; navigate('/assets/maintenance') | — |
| 314 | button / button | Activity history | onClick () =&gt; navigate('/assets/activity') | — |
| 331 | button / button | Branches | onClick () =&gt; { selectedBranchRef.current = ''; setSelectedBranch(''); setSelectedSpace(''); } | Shown when assetView === 'branches' |
| 332 | button / button | {{selectedBranch}} | onClick () =&gt; setSelectedSpace('') | Shown when assetView === 'branches' · Shown when selectedBranch |
| 335 | input | assetView === 'branches' ? 'Search this space' : 'Search asset register' | onChange event =&gt; setSearch(event.target.value) | Shown when selectedSpace && assetView === 'branches' \|\| assetView !== 'branches' |
| 344 | button / button | {{item.name}} {{item.assetId}} | onClick () =&gt; openDetails(item) [openDetails@158] → /api/v1/assets/ | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length |
| 350 | button / button | Details | onClick () =&gt; openDetails(item) [openDetails@158] → /api/v1/assets/ | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length |
| 350 | button / button | Edit | onClick () =&gt; openEdit(item) [openEdit@301] | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length · Shown when canManage && assetStatus(item) === 'AVAILABLE' |
| 350 | button / button | Mark damaged | onClick () =&gt; { setDamageIssue(''); setDamageItem(item); } | Disabled when isQuantityGroup(item) · Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length · Shown when canManage && assetStatus(item) === 'AVAILABLE' |
| 350 | button / button | Delete | onClick () =&gt; { setArchiveReason(''); setArchiveItem(item); } | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length · Shown when canManage && assetStatus(item) === 'AVAILABLE' |
| 350 | button / button | Assign | onClick () =&gt; openAssignment(item) [openAssignment@85] | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length · Shown when canManage && !isQuantityGroup(item) && assetStatus(item) === 'AVAILABLE' |
| 350 | button / button | Reassign | onClick () =&gt; openAssignment(item) [openAssignment@85] | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length · Shown when canManage && !isQuantityGroup(item) && assetStatus(item) === 'ASSIGNED' |
| 350 | button / button | Return item | onClick () =&gt; openReturn(item) [openReturn@89] | Shown unless loading · Shown when assetView !== 'branches' · Shown when registryAssets.length · Shown when canManage && !isQuantityGroup(item) && assetStatus(item) === 'ASSIGNED' |
| 352 | button / button | Register an individual item | onClick () =&gt; navigate('/assets/add') | Shown unless loading · Shown when assetView !== 'branches' · Shown unless registryAssets.length · Shown unless assetView === 'retired' · Shown when assetView === 'assignments' && !search.trim() · Shown when canManage |
| 360 | button / button | BRANCH INVENTORY {{branch}} {{roomCount}} office spaces · {{list.reduce((sum, item) =&gt; sum + unitCount(item), 0)}} units · {{list.length}} records Open branch | onClick () =&gt; openBranch(branch) [openBranch@303] | Shown unless loading · Shown unless assetView !== 'branches' · Shown when !selectedBranch |
| 376 | button / button | OFFICE SPACE {{space}} {{list.reduce((sum, item) =&gt; sum + unitCount(item), 0)}} units {{list.length}} records View items | onClick () =&gt; setSelectedSpace(space) | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown when !selectedSpace |
| 388 | button / button | All spaces | onClick () =&gt; setSelectedSpace('') | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace |
| 392 | button / button | `Open ${item.name} details` | onClick () =&gt; openDetails(item) [openDetails@158] → /api/v1/assets/ | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace |
| 398 | button / button | Item history and photos | onClick () =&gt; openDetails(item) [openDetails@158] → /api/v1/assets/ | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace |
| 399 | button / button | Create, print, or download asset QR | onClick () =&gt; void prepareQrLabel(item) [prepareQrLabel@171] → /api/v1/assets/ | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace |
| 400 | button / button | Edit | onClick () =&gt; openEdit(item) [openEdit@301] | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace · Shown when canManage && assetStatus(item) === 'AVAILABLE' |
| 400 | button / button | Mark damaged | onClick () =&gt; { setDamageIssue(''); setDamageItem(item); } | Disabled when isQuantityGroup(item) · Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace · Shown when canManage && assetStatus(item) === 'AVAILABLE' |
| 400 | button / button | Delete | onClick () =&gt; { setArchiveReason(''); setArchiveItem(item); } | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace · Shown when canManage && assetStatus(item) === 'AVAILABLE' |
| 401 | button / button | Assign | onClick () =&gt; openAssignment(item) [openAssignment@85] | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace · Shown when canManage && !isQuantityGroup(item) && assetStatus(item) === 'AVAILABLE' |
| 402 | button / button | Reassign | onClick () =&gt; openAssignment(item) [openAssignment@85] | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace · Shown when canManage && !isQuantityGroup(item) && assetStatus(item) === 'ASSIGNED' |
| 402 | button / button | Return | onClick () =&gt; openReturn(item) [openReturn@89] | Shown unless loading · Shown unless assetView !== 'branches' · Shown unless !selectedBranch · Shown unless !selectedSpace · Shown when canManage && !isQuantityGroup(item) && assetStatus(item) === 'ASSIGNED' |
| 415 | Modal | Overview History & disposal {{detailTab === 'overview' && &lt;&gt; &lt;div className="asset-detail-overview"&gt;&lt;div&gt;&lt;span&gt;Tracking&lt;/span&gt;&lt;b&gt;{isQuantityGroup(details) ? 'Quantity group' : 'Individual item'}&lt;/b&gt;&lt;/}} {{detailTab === 'history' && &lt;&gt; &lt;h3&gt;Complete item history&lt;/h3&gt; {detailData.loading ? &lt;span className="asset-detail-loading"&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Lo}} {{canManage && assetStatus(details) === 'AVAILABLE' && &lt;div className="asset-detail-actions"&gt;&lt;button type="button" className="asset-register-open" onClick={() =&gt; openEdit(d}} {{canManage && assetStatus(details) === 'ASSIGNED' && &lt;div className="asset-detail-actions"&gt;&lt;button type="button" className="asset-register-open asset-return-inline" onClic}} | onClose () =&gt; setDetails(null) | Shown when details |
| 418 | button / button | Overview | onClick () =&gt; setDetailTab('overview') | Shown when details |
| 419 | button / button | History & disposal | onClick () =&gt; setDetailTab('history') | Shown when details |
| 447 | a | — | Open entry.photo.url | Shown when details · Shown when detailTab === 'overview' · Shown when entry.photo?.url |
| 461 | button / button | Edit details | onClick () =&gt; openEdit(details) [openEdit@301] | Shown when details · Shown when canManage && assetStatus(details) === 'AVAILABLE' |
| 461 | button / button | Report damage | onClick () =&gt; { setDamageIssue(''); setDamageItem(details); } | Shown when details · Shown when canManage && assetStatus(details) === 'AVAILABLE' · Shown when !isQuantityGroup(details) |
| 461 | button / button | Delete from active register | onClick () =&gt; { setArchiveReason(''); setArchiveItem(details); } | Shown when details · Shown when canManage && assetStatus(details) === 'AVAILABLE' |
| 461 | button / button | Request retirement | onClick () =&gt; { setDisposalForm({ reason: '', method: 'Recycling', value: '', remarks: '' }); setDisposeItem(details); } | Shown when details · Shown when canManage && assetStatus(details) === 'AVAILABLE' |
| 462 | button / button | Return item · choose Damaged to create a service ticket | onClick () =&gt; openReturn(details) [openReturn@89] | Shown when details · Shown when canManage && assetStatus(details) === 'ASSIGNED' |
| 467 | Modal | {{assetStatus(assignItem) === 'ASSIGNED' && &lt;&gt; &lt;div className="asset-reassign-current"&gt;&lt;span&gt;CURRENT CUSTODY&lt;/span&gt;&lt;b&gt;{assignItem.assignedTo \|\| assignItem.employeeName \|\| a}} New employee name New employee ID Condition at handover Accessories Handover notes {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;UserCheck size={18} /&gt;}} {{assetStatus(assignItem) === 'ASSIGNED' ? 'Record return & reassign' : 'Confirm handover'}} | onClose () =&gt; setAssignItem(null) | Shown when assignItem |
| 467 | form | {{assetStatus(assignItem) === 'ASSIGNED' && &lt;&gt; &lt;div className="asset-reassign-current"&gt;&lt;span&gt;CURRENT CUSTODY&lt;/span&gt;&lt;b&gt;{assignItem.assignedTo \|\| assignItem.employeeName \|\| a}} New employee name New employee ID Condition at handover NEW EXCELLENT GOOD FAIR DAMAGED Accessories Handover notes {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;UserCheck size={18} /&gt;}} {{assetStatus(assignItem) === 'ASSIGNED' ? 'Record return & reassign' : 'Confirm handover'}} | onSubmit submitHandover [submitHandover@192] → /api/v1/assets/assign | Shown when assignItem |
| 470 | select | EXCELLENT GOOD FAIR DAMAGED | onChange event =&gt; setAssignForm({ ...assignForm, conditionOnReturn: event.target.value }) | Shown when assignItem · Shown when assetStatus(assignItem) === 'ASSIGNED' |
| 471 | input | Note wear, damage, or missing accessories | onChange event =&gt; setAssignForm({ ...assignForm, returnRemarks: event.target.value }) | Shown when assignItem · Shown when assetStatus(assignItem) === 'ASSIGNED' |
| 472 | PhotoField | Photo at return from current employee | onChange returnPhoto =&gt; setAssignForm({ ...assignForm, returnPhoto }) | Shown when assignItem · Shown when assetStatus(assignItem) === 'ASSIGNED' |
| 475 | input | — | onChange event =&gt; setAssignForm({ ...assignForm, employeeName: event.target.value }) | Shown when assignItem |
| 476 | input | — | onChange event =&gt; setAssignForm({ ...assignForm, employeeId: event.target.value }) | Shown when assignItem |
| 477 | select | NEW EXCELLENT GOOD FAIR DAMAGED | onChange event =&gt; setAssignForm({ ...assignForm, conditionOnIssue: event.target.value }) | Shown when assignItem |
| 478 | input | Charger, bag… | onChange event =&gt; setAssignForm({ ...assignForm, accessories: event.target.value }) | Shown when assignItem |
| 479 | input | — | onChange event =&gt; setAssignForm({ ...assignForm, remarks: event.target.value }) | Shown when assignItem |
| 480 | PhotoField | Photo at handover to new employee | onChange photo =&gt; setAssignForm({ ...assignForm, photo }) | Shown when assignItem |
| 481 | button / submit | {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;UserCheck size={18} /&gt;}} {{assetStatus(assignItem) === 'ASSIGNED' ? 'Record return & reassign' : 'Confirm handover'}} | form submit submitHandover [submitHandover@192] → /api/v1/assets/assign | Disabled when busy \|\| (assetStatus(assignItem) === 'ASSIGNED' && assignForm.conditionOnReturn === 'DAMAGED') · Shown when assignItem |
| 484 | Modal | Condition on return Next status {{returnForm.conditionOnReturn === 'DAMAGED' && &lt;small&gt;The item must go to maintenance while damaged.&lt;/small&gt;}} Return notes {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} /&gt;}} Record return | onClose () =&gt; setReturnItem(null) | Shown when returnItem |
| 484 | form | Condition on return NEW EXCELLENT GOOD FAIR DAMAGED Next status Available Maintenance {{returnForm.conditionOnReturn === 'DAMAGED' && &lt;small&gt;The item must go to maintenance while damaged.&lt;/small&gt;}} Return notes {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} /&gt;}} Record return | onSubmit submitReturn [submitReturn@222] → /api/v1/assets/return | Shown when returnItem |
| 484 | select | NEW EXCELLENT GOOD FAIR DAMAGED | onChange event =&gt; setReturnForm({ ...returnForm, conditionOnReturn: event.target.value, returnStatus: event.target.value === 'DAMAGED' ? 'UNDER_MAINTENANCE' : returnForm.returnStatus }) | Shown when returnItem |
| 484 | select | Available Maintenance | onChange event =&gt; setReturnForm({ ...returnForm, returnStatus: event.target.value }) | Disabled when returnForm.conditionOnReturn === 'DAMAGED' · Shown when returnItem |
| 484 | input | Note visible damage or missing parts | onChange event =&gt; setReturnForm({ ...returnForm, remarks: event.target.value }) | Shown when returnItem |
| 484 | PhotoField | Add current return photo | onChange photo =&gt; setReturnForm({ ...returnForm, photo }) | Shown when returnItem |
| 484 | button / submit | {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} /&gt;}} Record return | form submit submitReturn [submitReturn@222] → /api/v1/assets/return | Disabled when busy · Shown when returnItem |
| 486 | Modal | This request goes to Rakesh for review. The item stays active unless approved. Reason for retirement Proposed disposal method Estimated recovery value Request notes {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Send request to Rakesh'}} | onClose () =&gt; setDisposeItem(null) | Shown when disposeItem |
| 486 | form | This request goes to Rakesh for review. The item stays active unless approved. Reason for retirement Proposed disposal method Recycling Sale Donation Secure destruction Other Estimated recovery value Request notes {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Send request to Rakesh'}} | onSubmit submitDisposal [submitDisposal@248] → /api/v1/assets/dispose | Shown when disposeItem |
| 486 | input | End of useful life, damaged beyond repair… | onChange event =&gt; setDisposalForm({ ...disposalForm, reason: event.target.value }) | Shown when disposeItem |
| 486 | select | Recycling Sale Donation Secure destruction Other | onChange event =&gt; setDisposalForm({ ...disposalForm, method: event.target.value }) | Shown when disposeItem |
| 486 | input / number | 0 | onChange event =&gt; setDisposalForm({ ...disposalForm, value: event.target.value }) | Shown when disposeItem |
| 486 | textarea | Add a reference number or supporting details | onChange event =&gt; setDisposalForm({ ...disposalForm, remarks: event.target.value }) | Shown when disposeItem |
| 486 | button / submit | {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Send request to Rakesh'}} | form submit submitDisposal [submitDisposal@248] → /api/v1/assets/dispose | Disabled when busy · Shown when disposeItem |
| 487 | Modal | This marks the item as damaged, creates a maintenance ticket, and keeps the full history. Describe the damage {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Mark damaged & send to maintenance'}} | onClose () =&gt; setDamageItem(null) | Shown when damageItem |
| 487 | form | This marks the item as damaged, creates a maintenance ticket, and keeps the full history. Describe the damage {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Mark damaged & send to maintenance'}} | onSubmit submitDamageReport [submitDamageReport@269] → /api/v1/assets/ | Shown when damageItem |
| 487 | textarea | Describe the damaged part and what needs repair | onChange event =&gt; setDamageIssue(event.target.value) | Shown when damageItem |
| 487 | button / submit | {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Mark damaged & send to maintenance'}} | form submit submitDamageReport [submitDamageReport@269] → /api/v1/assets/ | Disabled when busy \|\| damageIssue.trim().length &lt; 3 · Shown when damageItem |
| 488 | Modal | This archives the item so it disappears from the active register. Its record, QR reference, and complete audit history remain available. For permanent retirement, use Request retirement and its approval workflow. Reason for deletion {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Delete from active register'}} | onClose () =&gt; setArchiveItem(null) | Shown when archiveItem |
| 488 | form | This archives the item so it disappears from the active register. Its record, QR reference, and complete audit history remain available. For permanent retirement, use Request retirement and its approval workflow. Reason for deletion {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Delete from active register'}} | onSubmit submitArchive [submitArchive@285] → /api/v1/assets/ | Shown when archiveItem |
| 488 | textarea | Duplicate record, entered in error, transferred out… | onChange event =&gt; setArchiveReason(event.target.value) | Shown when archiveItem |
| 488 | button / submit | {{busy ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : 'Delete from active register'}} | form submit submitArchive [submitArchive@285] → /api/v1/assets/ | Disabled when busy \|\| archiveReason.trim().length &lt; 3 · Shown when archiveItem |
| 490 | AssetQrLabelModal | — | onClose () =&gt; setQrItem(null) | Shown when qrItem |

### features/assets/AssetMailCenter.jsx

API paths referenced in this component: `/api/v1/assets/notifications`, `/api/v1/assets/notifications/summary`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 40 | button | {{sending ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} {{sending ? 'Sending report…' : 'Send summary to me'}} | onClick () =&gt; void sendSummary() [sendSummary@25] → /api/v1/assets/notifications/summary | Disabled when sending \|\| !user.email |

### features/assets/AssetMaintenance.jsx

API paths referenced in this component: `/api/v1/assets/maintenance`, `/api/v1/assets/maintenance/resolve`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 111 | button | Mark Resolved | onClick () =&gt; setResolveModal(m) | Shown unless loading · Shown unless maintenance.length === 0 · Shown when m.status === 'OPEN' |
| 130 | div | {{isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset"}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setResolveModal(null); } | Shown when resolveModal |
| 137 | button | — | onClick () =&gt; setResolveModal(null) | Shown when resolveModal |
| 140 | form | Total Repair Cost (₹) * Corrective Action / Remarks * {{isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset"}} | onSubmit handleResolveSubmit [handleResolveSubmit@40] → /api/v1/assets/maintenance/resolve, /api/v1/assets/maintenance | Shown when resolveModal |
| 143 | input / number | e.g. 1500 | onChange e =&gt; setResolveForm({...resolveForm, cost: e.target.value}) | Shown when resolveModal |
| 147 | textarea | e.g. Replaced internal cooling fan and reapplied thermal paste. | onChange e =&gt; setResolveForm({...resolveForm, remarks: e.target.value}) | Shown when resolveModal |
| 150 | button / submit | {{isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset"}} | form submit handleResolveSubmit [handleResolveSubmit@40] → /api/v1/assets/maintenance/resolve, /api/v1/assets/maintenance | Disabled when isSubmitting · Shown when resolveModal |

### features/assets/AssetPortalShell.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 77 | button | Close navigation | onClick closeNav [closeNav@69] | Shown when mobileNavOpen |
| 82 | button | Close navigation | onClick closeNav [closeNav@69] | — |
| 86 | img | — | onError () =&gt; setPhotoFailed(true) | Shown when profileImage |
| 95 | NavLink | {{label}} {{to === '/assets/add' && &lt;span className="asset-nav-add"&gt;+&lt;/span&gt;}} | onClick closeNav [closeNav@69] · Open to | Shown when visibleLinks.length |
| 105 | button / button | Main portal | onClick () =&gt; navigate('/dashboard') | Shown when isAdmin \|\| /(^\|\b)BM\b\|BRANCH MANAGER/.test(role) |
| 107 | button / button | Sign out | onClick signOut [signOut@70] | — |
| 113 | button / button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |
| 115 | img | — | onError () =&gt; setPhotoFailed(true) | Shown when profileImage |

### features/assets/AssetPreferences.jsx

API paths referenced in this component: `/api/v1/assets`, `/api/v1/assets/inventory`, `/api/v1/assets/transfers`, `/api/v1/assets/maintenance`, `/api/v1/assets/activity`, `/api/tpo/profile/update-photo`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 121 | button / button | {{id === 'profile' ? &lt;Camera size={18} /&gt; : id === 'appearance' ? &lt;PaintBrush size={18} /&gt; : &lt;DownloadSimple size={18} /&gt;}} {{label}} | onClick () =&gt; { setTab(id); setNotice(null); } | — |
| 124 | Link | Asset setup | Open /assets/setup | Shown when isPortalAdminAccount(account) |
| 132 | button / button | {{uploading ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;Camera size={17} weight="fill" /&gt;}} {{uploading ? 'Saving photo…' : 'Change photo'}} | onClick () =&gt; fileInput.current?.click() | Disabled when uploading · Shown when tab === 'profile' |
| 132 | input / file | — | onChange handlePhotoSelect [handlePhotoSelect@74] → /api/tpo/profile/update-photo | Shown when tab === 'profile' |
| 133 | input | — | Form field | Shown when tab === 'profile' |
| 133 | input | — | Form field | Shown when tab === 'profile' |
| 133 | input | — | Form field | Shown when tab === 'profile' |
| 133 | input | — | Form field | Shown when tab === 'profile' |
| 139 | button / button | {{option.label}} {{appearance.theme === option.id && &lt;CheckCircle size={18} weight="fill" /&gt;}} | onClick () =&gt; updateAppearance({ theme: option.id }) [updateAppearance@66] | Shown when tab === 'appearance' |
| 140 | button / button | {{option.label}} {{appearance.accent === option.id && &lt;CheckCircle size={17} weight="fill" /&gt;}} | onClick () =&gt; updateAppearance({ accent: option.id }) [updateAppearance@66] | Shown when tab === 'appearance' |
| 146 | button / button | {{busyReport === report.id ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;DownloadSimple size={17} /&gt;}} {{busyReport === report.id ? 'Preparing…' : 'Download CSV'}} | onClick () =&gt; void exportReport(report) [exportReport@99] | Disabled when Boolean(busyReport) · Shown when tab === 'reports' |

### features/assets/AssetQrCenter.jsx

API paths referenced in this component: `/api/v1/assets`, `/api/v1/assets/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 50 | input | Search ID, item, category, branch | onChange event =&gt; setSearch(event.target.value) | — |
| 50 | button / button | Scan a label | onClick () =&gt; setScanning(true) | — |
| 51 | button | Retry | onClick () =&gt; void load() | Shown when error |
| 54 | button | {{creatingId === asset.assetId ? 'Preparing…' : 'Create label'}} | onClick () =&gt; void createLabel(asset) [createLabel@34] → /api/v1/assets/ | Disabled when Boolean(creatingId) · Shown unless loading |
| 56 | AssetQrLabelModal | — | onClose () =&gt; setSelected(null) | Shown when selected |
| 57 | AssetQrScanner | — | onClose () =&gt; setScanning(false) · onScan openScannedAsset | Shown when scanning |

### features/assets/AssetQrLabelModal.jsx

API paths referenced in this component: `/api/v1/assets/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 52 | div | {{asset.trackingMode === 'QUANTITY' && &lt;div className="asset-qr-size-note group"&gt;&lt;b&gt;Quantity group · {asset.quantity \|\| 1} units&lt;/b&gt;&lt;span&gt;This code opens the group record. }} {{error && &lt;p className="asset-qr-label-error" role="alert"&gt;{error}&lt;/p&gt;}} | onMouseDown event =&gt; { if (event.target === event.currentTarget) onClose(); } | — |
| 54 | button / button | Close | onClick onClose | — |
| 65 | select | Choose the label size… {{QR_LABEL_SIZES.map(option =&gt; &lt;option key={option.value} value={option.value}&gt;{option.title} · {option.range}&lt;/option&gt;)}} | onChange event =&gt; setSizeCm(event.target.value) | — |
| 68 | button / button | Print label | onClick () =&gt; window.print() | Disabled when !imageUrl |
| 68 | button / button | {{busyFormat === 'svg' ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;ArrowDown size={17} /&gt;}} Download SVG | onClick () =&gt; void download('svg') [download@36] → /api/v1/assets/ | Disabled when !sizeCm \|\| Boolean(busyFormat) |
| 68 | button / button | {{busyFormat === 'png' ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;ArrowDown size={17} /&gt;}} Download PNG | onClick () =&gt; void download('png') [download@36] → /api/v1/assets/ | Disabled when !sizeCm \|\| Boolean(busyFormat) |

### features/assets/AssetQrScanner.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 74 | div | ASSET SCANNER {{status === 'starting' && &lt;div className="asset-qr-camera-status"&gt;&lt;CircleNotch size={26} className="ph-spin" /&gt;{message}&lt;/div&gt;}} {{status === 'scanning' && &lt;span className="asset-qr-scan-frame" aria-hidden="true" /&gt;}} {{status === 'manual' && &lt;div className="asset-qr-camera-status"&gt;&lt;Camera size={25} /&gt;{message}&lt;/div&gt;}} {{status === 'scanning' && &lt;p className="asset-qr-scanner-message"&gt;{message}&lt;/p&gt;}} Enter asset ID manually | onMouseDown event =&gt; { if (event.target === event.currentTarget) onClose(); } | — |
| 76 | button / button | Close scanner | onClick onClose | — |
| 84 | form | Enter asset ID manually Open item | onSubmit submitManual [submitManual@68] | — |
| 84 | input | e.g. AST-2026-0001 | onChange event =&gt; setManualId(event.target.value) | — |
| 84 | button / submit | Open item | form submit submitManual [submitManual@68] | Disabled when !manualId.trim() |

### features/assets/AssetSettings.jsx

API paths referenced in this component: `/api/v1/assets/form-data`, `/api/v1/assets/config/category`, `/api/v1/assets/config/subcategory`, `/api/v1/assets/config/location`, `/api/v1/assets/config/vendor`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 114 | button | Categories & Tags | onClick () =&gt; setActiveTab('categories') | — |
| 115 | button | Subcategories | onClick () =&gt; setActiveTab('subcategories') | — |
| 116 | button | Branch Locations | onClick () =&gt; setActiveTab('locations') | — |
| 117 | button | Hardware Vendors | onClick () =&gt; setActiveTab('vendors') | — |
| 131 | button | New Category | onClick () =&gt; openModal('category') [openModal@52] | Shown unless loading · Shown when activeTab === 'categories' |
| 132 | button | Add Subcategory | onClick () =&gt; openModal('subcategory') [openModal@52] | Shown unless loading · Shown when activeTab === 'categories' |
| 162 | button | Add Subcategory | onClick () =&gt; openModal('subcategory') [openModal@52] | Disabled when !dbData.categories.length · Shown unless loading · Shown when activeTab === 'subcategories' |
| 182 | button | Add Lab / Room | onClick () =&gt; openModal('location') [openModal@52] | Shown unless loading · Shown when activeTab === 'locations' |
| 208 | button | Add Vendor | onClick () =&gt; openModal('vendor') [openModal@52] | Shown unless loading · Shown when activeTab === 'vendors' |
| 235 | div | {{modalType === 'category' ? 'Create Category' : modalType === 'subcategory' ? 'Add Subcategory' : modalType === 'location' ? 'Map New Location' : 'Register Vendor'}} {{modalType === 'category' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Category Name *&lt;/label&gt;&lt;input type="text" className="premium-input" style={{ width: '100%' }} value={c}} {{modalType === 'subcategory' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Parent Category *&lt;/label&gt;&lt;select className="premium-select" style={{ width: '100%' }} value={subCat}} {{modalType === 'location' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Select Branch *&lt;/label&gt;&lt;select className="premium-select" style={{ width: '100%' }} value={locForm.bra}} {{modalType === 'vendor' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Company / Vendor Name *&lt;/label&gt;&lt;input type="text" className="premium-input" style={{ width: '100%' }} va}} {{isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Save Configuration to System"}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 241 | button | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 244 | form | {{modalType === 'category' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Category Name *&lt;/label&gt;&lt;input type="text" className="premium-input" style={{ width: '100%' }} value={c}} {{modalType === 'subcategory' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Parent Category *&lt;/label&gt;&lt;select className="premium-select" style={{ width: '100%' }} value={subCat}} {{modalType === 'location' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Select Branch *&lt;/label&gt;&lt;select className="premium-select" style={{ width: '100%' }} value={locForm.bra}} {{modalType === 'vendor' && ( &lt;&gt; &lt;div&gt;&lt;label className="data-label"&gt;Company / Vendor Name *&lt;/label&gt;&lt;input type="text" className="premium-input" style={{ width: '100%' }} va}} {{isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Save Configuration to System"}} | onSubmit handleFormSubmit [handleFormSubmit@57] → /api/v1/assets/config/category, /api/v1/assets/config/subcategory, /api/v1/assets/config/location, /api/v1/assets/config/vendor, /api/v1/assets/form-data | Shown when isModalOpen |
| 248 | input / text | e.g. Office Furniture | onChange e =&gt; setCatForm({...catForm, categoryName: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'category' |
| 249 | select | Trackable Asset Consumable Inventory | onChange e =&gt; setCatForm({...catForm, type: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'category' |
| 255 | select | -- Select Parent -- {{dbData.categories.map(c =&gt; &lt;option key={c.categoryid} value={c.categoryid}&gt;{c.categoryname}&lt;/option&gt;)}} | onChange e =&gt; setSubCatForm({...subCatForm, categoryId: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'subcategory' |
| 256 | input / text | e.g. Office Chair | onChange e =&gt; setSubCatForm({...subCatForm, subcategoryName: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'subcategory' |
| 262 | select | -- Select Branch -- {{dbData.branches.map(b =&gt; &lt;option key={b} value={b}&gt;{b}&lt;/option&gt;)}} | onChange e =&gt; setLocForm({...locForm, branchName: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'location' |
| 263 | input / text | e.g. Automation Lab 2 | onChange e =&gt; setLocForm({...locForm, room: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'location' |
| 264 | select | Student Lab Staff Office Storage / Store Room | onChange e =&gt; setLocForm({...locForm, area: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'location' |
| 270 | input / text | e.g. Dell India Pvt Ltd | onChange e =&gt; setVendorForm({...vendorForm, vendorName: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'vendor' |
| 271 | input / text | e.g. Amit Sharma | onChange e =&gt; setVendorForm({...vendorForm, contactPerson: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'vendor' |
| 273 | input / text | — | onChange e =&gt; setVendorForm({...vendorForm, phone: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'vendor' |
| 274 | input / email | — | onChange e =&gt; setVendorForm({...vendorForm, email: e.target.value}) | Shown when isModalOpen · Shown when modalType === 'vendor' |
| 279 | button / submit | {{isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Save Configuration to System"}} | form submit handleFormSubmit [handleFormSubmit@57] → /api/v1/assets/config/category, /api/v1/assets/config/subcategory, /api/v1/assets/config/location, /api/v1/assets/config/vendor, /api/v1/assets/form-data | Disabled when isSubmitting · Shown when isModalOpen |

### features/assets/AssetTransfers.jsx

API paths referenced in this component: `/api/v1/assets/transfers`, `/api/v1/assets/transfers/approve`, `/api/v1/assets/transfers/receive`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 155 | button | {{approvingId === t.transferId ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;&gt;&lt;CheckCircle size={18} weight="bold" /&gt; Approve Transfer&lt;/&gt;}} | onClick () =&gt; handleApprove(t) [handleApprove@54] → /api/v1/assets/transfers/approve, /api/v1/assets/transfers | Disabled when approvingId === t.transferId · Shown unless loading · Shown unless transfers.length === 0 · Shown when isSuperAdmin && t.status === 'PENDING' |
| 164 | button | Confirm Receipt | onClick () =&gt; setReceivingTransfer(t) | Shown unless loading · Shown unless transfers.length === 0 · Shown unless isSuperAdmin && t.status === 'PENDING' · Shown when t.status === 'IN_TRANSIT' && (isSuperAdmin \|\| userBranch.toLowerCase() === String(t.toBranch \|\| '').toLowerCase()) |
| 185 | div | × Condition on arrival Receipt remarks {{approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt'}} | onMouseDown event =&gt; { if (event.target === event.currentTarget) setReceivingTransfer(null); } | Shown when receivingTransfer |
| 187 | button | × | onClick () =&gt; setReceivingTransfer(null) | Shown when receivingTransfer |
| 188 | form | Condition on arrival GOOD FAIR DAMAGED Receipt remarks {{approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt'}} | onSubmit handleReceive [handleReceive@76] → /api/v1/assets/transfers/receive, /api/v1/assets/transfers | Shown when receivingTransfer |
| 189 | select | GOOD FAIR DAMAGED | onChange event =&gt; setReceiptForm(current =&gt; ({ ...current, condition: event.target.value })) | Shown when receivingTransfer |
| 190 | textarea | Record any damage or discrepancy | onChange event =&gt; setReceiptForm(current =&gt; ({ ...current, remarks: event.target.value })) | Shown when receivingTransfer |
| 191 | button / submit | {{approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt'}} | form submit handleReceive [handleReceive@76] → /api/v1/assets/transfers/receive, /api/v1/assets/transfers | Disabled when approvingId === receivingTransfer.transferId · Shown when receivingTransfer |

### features/assets/Inventory.jsx

API paths referenced in this component: `/api/v1/assets/inventory`, `/api/v1/assets/inventory/stock`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 66 | Link | Register stock | Open /assets/add?type=consumable | — |
| 74 | button / button | Retry inventory | onClick () =&gt; void fetchInventory() | Shown unless loading · Shown when inventoryError |
| 84 | button | + Stock In | onClick () =&gt; setStockModal({ item, action: 'IN' }) | Shown unless loading · Shown unless inventoryError |
| 85 | button | - Consume | onClick () =&gt; setStockModal({ item, action: 'OUT' }) | Shown unless loading · Shown unless inventoryError |
| 96 | div | {{stockModal.action === 'IN' ? 'Add Stock' : 'Consume Item'}} Confirm Update | onMouseDown event =&gt; { if (event.target === event.currentTarget) setStockModal(null); } | Shown when stockModal |
| 98 | button / button | Close | onClick () =&gt; setStockModal(null) | Shown when stockModal |
| 99 | form | {{stockModal.item.name}} Current Stock: {{stockModal.item.quantity}} Quantity to {{stockModal.action === 'IN' ? 'Add' : 'Remove'}} Confirm Update | onSubmit handleStockSubmit [handleStockSubmit@50] → /api/v1/assets/inventory/stock | Shown when stockModal |
| 104 | input / number | — | onChange e =&gt; setStockAmount(e.target.value) | Shown when stockModal |
| 105 | button / submit | Confirm Update | form submit handleStockSubmit [handleStockSubmit@50] → /api/v1/assets/inventory/stock | Shown when stockModal |

### features/learning/AcademicAttendanceStudio.jsx

API paths referenced in this component: `/api/academic/attendance/register`, `/api/academic/attendance/mark-day`, `/api/academic/students/update`, `/api/academic/topics/add`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 180 | select | {{branchOptions.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;)}} | onChange event =&gt; setBranch(event.target.value) | — |
| 181 | select | {{courseOptions.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;)}} | onChange event =&gt; setCourse(event.target.value) | — |
| 187 | select | Month | onChange event =&gt; { setMonth(Number(event.target.value)); setDay(1); } | — |
| 187 | select | Year | onChange event =&gt; { setYear(Number(event.target.value)); setDay(1); } | — |
| 188 | button / button | Day register | onClick () =&gt; setView('day') | — |
| 188 | button / button | Month matrix | onClick () =&gt; setView('month') | — |
| 189 | input | Find learner or roll number | onChange event =&gt; setSearch(event.target.value) | — |
| 203 | select | {{Array.from({ length: daysInMonth }, (_, index) =&gt; index + 1).map(value =&gt; &lt;option key={value}&gt;{value}&lt;/option&gt;)}} | onChange event =&gt; setDay(Number(event.target.value)) | Shown when view === 'day' |
| 204 | button / button | Mark remaining present | onClick markAllPresent [markAllPresent@125] | Disabled when loading \|\| !register?.students?.length |
| 205 | button / button | {{saving ? &lt;span className="attendance-loader" /&gt; : &lt;FloppyDisk size={17} /&gt;}} Save day’s register | onClick saveDay [saveDay@113] → /api/academic/attendance/mark-day, /api/academic/attendance/register | Disabled when saving \|\| loading \|\| !markedCount |
| 209 | a | Open workbook | Open register.sourceUrl | Shown when register?.sourceUrl |
| 222 | button / button | {{initials(student.studentName)}} | onClick () =&gt; openStudent(student) [openStudent@127] | Shown unless loading · Shown unless !register?.students?.length · Shown when view === 'day' |
| 224 | button / button | `Open ${student.studentName} progress` | onClick () =&gt; openStudent(student) [openStudent@127] | Shown unless loading · Shown unless !register?.students?.length · Shown when view === 'day' |
| 227 | button / button | `${option.label}${mark === option.code ? ', selected' : ''}` | onClick () =&gt; selectMark(student, option.code) [selectMark@170] | Shown unless loading · Shown unless !register?.students?.length · Shown when view === 'day' |
| 234 | button / button | {{String(value).padStart(2, '0')}} | onClick () =&gt; { setDay(value); setView('day'); } | Shown unless loading · Shown unless !register?.students?.length · Shown unless view === 'day' |
| 235 | button / button | {{initials(student.studentName)}} | onClick () =&gt; openStudent(student) [openStudent@127] | Shown unless loading · Shown unless !register?.students?.length · Shown unless view === 'day' |
| 235 | button / button | {{code \|\| '·'}} | onClick () =&gt; { setDay(value); setView('day'); } | Shown unless loading · Shown unless !register?.students?.length · Shown unless view === 'day' |
| 243 | div | {{initials(selectedStudent.studentName)}} ASSIGNED COURSE {{selectedStudent.mainCourse \|\| course}} {{selectedStudent.subCourse \|\| 'General track'}} · {{selectedStudent.branch \|\| branch}} {{profileFields.map(([label, key, Icon, extra]) =&gt; { const value = selectedStudent[key]; const tail = extra ? selectedStudent[extra] : ''; if (!value && !tail) return null;}} {{showTopicForm && &lt;form className="attendance-topic-form" onSubmit={addTopic}&gt;&lt;label className="topic-duration-field"&gt;&lt;span&gt;COURSE DURATION&lt;/span&gt;&lt;input value={topicDraft.}} {{topics.length ? &lt;div className="attendance-topic-checklist"&gt;{topics.map((topic, index) =&gt; { const completed = selectedStudent.topicProgress?.some(progress =&gt; progress.top}} {{selectedStudent.branch \|\| branch}} {{selectedStudent.attendedDays \|\| selectedStudent.monthlyAttendance?.present \|\| 0}} attended days | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelectedStudentId(''); } | Shown when selectedStudent |
| 244 | button / button | Close student details | onClick () =&gt; setSelectedStudentId('') | Shown when selectedStudent |
| 246 | input / range | Course completion percentage | onChange event =&gt; setProgressDraft(Number(event.target.value)) | Shown when selectedStudent |
| 246 | button / button | {{savingProgress ? 'Saving…' : 'Save percentage'}} | onClick saveProgress [saveProgress@133] → /api/academic/students/update, /api/academic/attendance/register | Disabled when savingProgress · Shown when selectedStudent |
| 247 | a | {{value}} | Open `mailto:${value}` | Shown when selectedStudent · Shown when key === 'email' && value |
| 247 | a | {{value}} | Open `tel:${value}` | Shown when selectedStudent · Shown unless key === 'email' && value · Shown when key === 'phone' && value |
| 248 | button / button | {{showTopicForm ? 'Close' : 'Add topic'}} | onClick () =&gt; setShowTopicForm(open =&gt; !open) | Shown when selectedStudent |
| 249 | form | COURSE DURATION MODULE TOPIC HOURS {{savingTopic ? 'Saving…' : 'Add for this duration'}} | onSubmit addTopic [addTopic@154] → /api/academic/topics/add, /api/academic/attendance/register | Shown when selectedStudent · Shown when showTopicForm |
| 249 | input | e.g. 6 Months | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, courseDuration: event.target.value })) | Shown when selectedStudent · Shown when showTopicForm |
| 249 | input | Module name | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, module: event.target.value })) | Shown when selectedStudent · Shown when showTopicForm |
| 249 | input | Topic to add to this plan | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, topic: event.target.value })) | Shown when selectedStudent · Shown when showTopicForm |
| 249 | input / number | Optional | onChange event =&gt; setTopicDraft(current =&gt; ({ ...current, plannedHours: event.target.value })) | Shown when selectedStudent · Shown when showTopicForm |
| 249 | button / submit | {{savingTopic ? 'Saving…' : 'Add for this duration'}} | form submit addTopic [addTopic@154] → /api/academic/topics/add, /api/academic/attendance/register | Disabled when savingTopic · Shown when selectedStudent · Shown when showTopicForm |
| 250 | input / checkbox | `${topic.topic} completed` | onChange event =&gt; toggleTopic(topic, event.target.checked) [toggleTopic@144] → /api/academic/students/update, /api/academic/attendance/register | Shown when selectedStudent · Shown when topics.length |

### features/learning/AcademicOverview.jsx

API paths referenced in this component: `/api/academic/data`, `/api/academic/leaves/review`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 126 | input | Search learner, branch, or status | onChange event =&gt; setSearch(event.target.value) | Shown unless loading · Shown when isLeavePage |
| 129 | input | `Review note for ${request.studentName \|\| request.studentId}` | onChange event =&gt; setReviewNotes(current =&gt; ({ ...current, [request.leaveId]: event.target.value })) | Shown unless loading · Shown when isLeavePage · Shown when pending && canReviewLeaves |
| 129 | button / button | Approve | onClick () =&gt; reviewLeave(request, 'Approved') [reviewLeave@103] → /api/academic/leaves/review | Disabled when reviewing === request.leaveId · Shown unless loading · Shown when isLeavePage · Shown when pending && canReviewLeaves |
| 129 | button / button | Decline | onClick () =&gt; reviewLeave(request, 'Rejected') [reviewLeave@103] → /api/academic/leaves/review | Disabled when reviewing === request.leaveId · Shown unless loading · Shown when isLeavePage · Shown when pending && canReviewLeaves |
| 133 | button / button | {{branch}} {{count}} | onClick () =&gt; navigate(`/academic/branches?branch=${encodeURIComponent(branch)}`) | Shown unless loading · Shown unless isLeavePage · Shown when isBranchPage |
| 134 | input | Search name, roll, course, or phone | onChange event =&gt; setSearch(event.target.value) | Shown unless loading · Shown unless isLeavePage · Shown when isBranchPage |
| 143 | a | {{student.phone}} | Open `tel:${student.phone}` | Shown unless loading · Shown unless isLeavePage · Shown when isBranchPage · Shown when student.phone |
| 143 | a | {{student.email}} | Open `mailto:${student.email}` | Shown unless loading · Shown unless isLeavePage · Shown when isBranchPage · Shown when student.email |
| 148 | button / button | Explore learner roster | onClick () =&gt; navigate('/academic/branches') | Shown unless loading · Shown unless isLeavePage · Shown unless isBranchPage |
| 151 | button / button | All sessions | onClick () =&gt; navigate('/academic/sessions') | Shown unless loading · Shown unless isLeavePage · Shown unless isBranchPage |
| 156 | button / button | {{branch}} {{count}} learner {{count === 1 ? '' : 's'}} | onClick () =&gt; navigate(`/academic/branches?branch=${encodeURIComponent(branch)}`) | Shown unless loading · Shown unless isLeavePage · Shown unless isBranchPage · Shown when branchCounts.length |
| 156 | button / button | View full roster | onClick () =&gt; navigate('/academic/branches') | Shown unless loading · Shown unless isLeavePage · Shown unless isBranchPage |
| 158 | button / button | Open directory | onClick () =&gt; navigate('/academic/branches') | Shown unless loading · Shown unless isLeavePage · Shown unless isBranchPage |

### features/learning/AcademicWorkspace.jsx

API paths referenced in this component: `/api/academic/data`, `/api/academic/`, `/api/academic/training/update`, `/api/academic/attendance/update`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 246 | input | `Search ${module === 'topics' ? 'topics and modules' : 'students, records, and branches'}…` | onChange event =&gt; setSearch(event.target.value) | — |
| 247 | button / button | {{createLabel}} | onClick showModal [showModal@105] | Shown when module !== 'attendance' |
| 256 | select | `Training status for ${item.trainingId}` | onChange event =&gt; updateTrainingStatus(item, event.target.value) [updateTrainingStatus@157] → /api/academic/training/update | Shown unless loading · Shown when module === 'training' · Shown unless item.profileOnly |
| 295 | select | Present Absent Late Leave Holiday Sunday No Class | onChange event =&gt; setAttendanceDraft(current =&gt; ({ ...current, [item.attendanceId]: { ...draft, status: event.target.value } })) | Shown unless loading · Shown when module === 'attendance' |
| 296 | input / checkbox | — | onChange event =&gt; setAttendanceDraft(current =&gt; ({ ...current, [item.attendanceId]: { ...draft, verified: event.target.checked } })) | Shown unless loading · Shown when module === 'attendance' |
| 297 | button / button | Save attendance | onClick () =&gt; saveAttendance(item) [saveAttendance@164] → /api/academic/attendance/update | Shown unless loading · Shown when module === 'attendance' |
| 312 | div | {{module === 'training' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Student *&lt;/span&gt;&lt;select style={inputStyle} required value={form.studentId \|\| ''} onChange={event =&gt; { const st}} {{module === 'batches' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Batch name *&lt;/span&gt;&lt;input style={inputStyle} required value={form.batchName \|\| ''} onChange={event =&gt; setForm(c}} {{module === 'sessions' && &lt;&gt; &lt;div className="academic-form-grid"&gt;&lt;label&gt;&lt;span style={labelStyle}&gt;Session type&lt;/span&gt;&lt;select style={inputStyle} value={form.sessionType} onC}} {{module === 'diary' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Student *&lt;/span&gt;&lt;select style={inputStyle} required value={form.studentId \|\| ''} onChange={event =&gt; { const recor}} {{module === 'topics' && &lt;&gt; &lt;p className="academic-form-hint"&gt;Topics are saved as a course plan for this branch, specialization, and course duration. Learners with a matchi}} {{error && &lt;div className="academic-message error" role="alert"&gt;{error}&lt;/div&gt;}} | onMouseDown event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 312 | button / button | Close | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 313 | form | {{module === 'training' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Student *&lt;/span&gt;&lt;select style={inputStyle} required value={form.studentId \|\| ''} onChange={event =&gt; { const st}} {{module === 'batches' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Batch name *&lt;/span&gt;&lt;input style={inputStyle} required value={form.batchName \|\| ''} onChange={event =&gt; setForm(c}} {{module === 'sessions' && &lt;&gt; &lt;div className="academic-form-grid"&gt;&lt;label&gt;&lt;span style={labelStyle}&gt;Session type&lt;/span&gt;&lt;select style={inputStyle} value={form.sessionType} onC}} {{module === 'diary' && &lt;&gt; &lt;label&gt;&lt;span style={labelStyle}&gt;Student *&lt;/span&gt;&lt;select style={inputStyle} required value={form.studentId \|\| ''} onChange={event =&gt; { const recor}} {{module === 'topics' && &lt;&gt; &lt;p className="academic-form-hint"&gt;Topics are saved as a course plan for this branch, specialization, and course duration. Learners with a matchi}} {{error && &lt;div className="academic-message error" role="alert"&gt;{error}&lt;/div&gt;}} Cancel {{submitting ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} weight="bold" /&gt;}} Save record | onSubmit submit [submit@125] → /api/academic/ | Shown when isModalOpen |
| 315 | select | Select an assigned learner {{students.map(student =&gt; &lt;option key={student.studentId} value={student.studentId}&gt;{student.studentName} · {student.studentId} · {student.branch}&lt;/option&gt;)}} | onChange event =&gt; { const student = students.find(item =&gt; item.studentId === event.target.value); setForm(current =&gt; ({ ...current, studentId: event.target.value, mainCourse: student?.mainCourse \|\| '', subCourse: student?.subCourse \|\| '', branch: student?.branch \|\| '' })); } | Shown when isModalOpen · Shown when module === 'training' |
| 316 | input | Select a learner first | Form field | Shown when isModalOpen · Shown when module === 'training' |
| 316 | input | From student record | Form field | Shown when isModalOpen · Shown when module === 'training' |
| 317 | input | — | Form field | Shown when isModalOpen · Shown when module === 'training' |
| 317 | select | Individual Batch | onChange event =&gt; setForm(current =&gt; ({ ...current, trainingType: event.target.value })) | Shown when isModalOpen · Shown when module === 'training' |
| 318 | input / number | — | onChange event =&gt; setForm(current =&gt; ({ ...current, plannedHours: event.target.value })) | Shown when isModalOpen · Shown when module === 'training' |
| 318 | DateInput | — | onChange event =&gt; setForm(current =&gt; ({ ...current, expectedEndDate: event.target.value })) | Shown when isModalOpen · Shown when module === 'training' |
| 319 | input | Selected learner branch | Form field | Shown when isModalOpen · Shown when module === 'training' |
| 323 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, batchName: event.target.value })) | Shown when isModalOpen · Shown when module === 'batches' |
| 324 | select | Select course {{courseOptions.map(course =&gt; &lt;option key={course}&gt;{course}&lt;/option&gt;)}} | onChange event =&gt; setForm(current =&gt; ({ ...current, mainCourse: event.target.value })) | Shown when isModalOpen · Shown when module === 'batches' |
| 324 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, subCourse: event.target.value })) | Shown when isModalOpen · Shown when module === 'batches' |
| 325 | select | Select branch {{branchOptions.map(branch =&gt; &lt;option key={branch}&gt;{branch}&lt;/option&gt;)}} | onChange event =&gt; setForm(current =&gt; ({ ...current, branch: event.target.value })) | Shown when isModalOpen · Shown when module === 'batches' |
| 325 | input | — | Form field | Shown when isModalOpen · Shown when module === 'batches' |
| 326 | input | Mon, Wed, Fri | onChange event =&gt; setForm(current =&gt; ({ ...current, schedule: event.target.value })) | Shown when isModalOpen · Shown when module === 'batches' |
| 326 | input | 10:00 AM–12:00 PM | onChange event =&gt; setForm(current =&gt; ({ ...current, classTiming: event.target.value })) | Shown when isModalOpen · Shown when module === 'batches' |
| 327 | select | {{students.filter(student =&gt; (!form.mainCourse \|\| standardizeAcademicCourse(student.mainCourse) === standardizeAcademicCourse(form.mainCourse)) && (!form.branch \|\| normaliz}} | onChange event =&gt; setForm(current =&gt; ({ ...current, studentIds: [...event.target.selectedOptions].map(option =&gt; option.value) })) | Shown when isModalOpen · Shown when module === 'batches' |
| 331 | select | Individual Batch | onChange event =&gt; setForm(current =&gt; ({ ...current, sessionType: event.target.value, trainingId: '', batchId: '' })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 331 | DateInput | — | onChange event =&gt; setForm(current =&gt; ({ ...current, date: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 332 | select | Select batch {{batches.map(batch =&gt; &lt;option key={batch.batchId} value={batch.batchId}&gt;{batch.batchName} · {batch.batchId}&lt;/option&gt;)}} | onChange event =&gt; setForm(current =&gt; ({ ...current, batchId: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' · Shown when form.sessionType === 'Batch' |
| 332 | select | Select active training {{training.map(item =&gt; &lt;option key={item.trainingId} value={item.trainingId}&gt;{item.studentName} · {item.studentId} · {item.subCourse}&lt;/option&gt;)}} | onChange event =&gt; setForm(current =&gt; ({ ...current, trainingId: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' · Shown unless form.sessionType === 'Batch' |
| 333 | input / time | — | onChange event =&gt; setForm(current =&gt; ({ ...current, startTime: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 333 | input / time | — | onChange event =&gt; setForm(current =&gt; ({ ...current, endTime: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 334 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, topic: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 335 | input | — | Form field | Shown when isModalOpen · Shown when module === 'sessions' |
| 335 | select | Not recorded Excellent Good Average Needs Improvement | onChange event =&gt; setForm(current =&gt; ({ ...current, comprehension: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 336 | select | Present Absent Late Leave | onChange event =&gt; setAttendanceDraft(current =&gt; ({ ...current, [studentId]: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' · Shown when sessionStudents.length &gt; 0 |
| 337 | textarea | — | onChange event =&gt; setForm(current =&gt; ({ ...current, remarks: event.target.value })) | Shown when isModalOpen · Shown when module === 'sessions' |
| 341 | select | Select an assigned learner {{students.map(student =&gt; &lt;option key={student.studentId} value={student.studentId}&gt;{student.studentName} · {student.studentId} · {student.branch}&lt;/option&gt;)}} | onChange event =&gt; { const record = training.find(item =&gt; item.studentId === event.target.value); setForm(current =&gt; ({ ...current, studentId: event.target.value, trainingId: record?.trainingId \|\| '' })); } | Shown when isModalOpen · Shown when module === 'diary' |
| 342 | select | Trainer Note Assignment Assessment Training Activity | onChange event =&gt; setForm(current =&gt; ({ ...current, eventType: event.target.value })) | Shown when isModalOpen · Shown when module === 'diary' |
| 342 | DateInput | — | onChange event =&gt; setForm(current =&gt; ({ ...current, date: event.target.value })) | Shown when isModalOpen · Shown when module === 'diary' |
| 343 | input | — | onChange event =&gt; setForm(current =&gt; ({ ...current, title: event.target.value })) | Shown when isModalOpen · Shown when module === 'diary' |
| 344 | textarea | — | onChange event =&gt; setForm(current =&gt; ({ ...current, description: event.target.value })) | Shown when isModalOpen · Shown when module === 'diary' |
| 348 | select | Select course {{courseOptions.map(course =&gt; &lt;option key={course}&gt;{course}&lt;/option&gt;)}} | onChange event =&gt; setForm(current =&gt; ({ ...current, mainCourse: event.target.value, subCourse: '', courseDuration: '' })) | Shown when isModalOpen · Shown when module === 'topics' |
| 348 | select | Select branch {{branchOptions.map(branch =&gt; &lt;option key={branch}&gt;{branch}&lt;/option&gt;)}} | onChange event =&gt; setForm(current =&gt; ({ ...current, branch: event.target.value, subCourse: '', courseDuration: '' })) | Shown when isModalOpen · Shown when module === 'topics' |
| 349 | input | e.g. General track | onChange event =&gt; setForm(current =&gt; ({ ...current, subCourse: event.target.value })) | Shown when isModalOpen · Shown when module === 'topics' |
| 349 | input | e.g. 6 Months | onChange event =&gt; setForm(current =&gt; ({ ...current, courseDuration: event.target.value })) | Shown when isModalOpen · Shown when module === 'topics' |
| 350 | input | e.g. Foundations | onChange event =&gt; setForm(current =&gt; ({ ...current, module: event.target.value })) | Shown when isModalOpen · Shown when module === 'topics' |
| 350 | input / number | Next in sequence | onChange event =&gt; setForm(current =&gt; ({ ...current, sequence: event.target.value })) | Shown when isModalOpen · Shown when module === 'topics' |
| 351 | input | What will learners study? | onChange event =&gt; setForm(current =&gt; ({ ...current, topic: event.target.value })) | Shown when isModalOpen · Shown when module === 'topics' |
| 351 | input / number | Optional | onChange event =&gt; setForm(current =&gt; ({ ...current, plannedHours: event.target.value })) | Shown when isModalOpen · Shown when module === 'topics' |
| 354 | button / button | Cancel | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 354 | button / submit | {{submitting ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;CheckCircle size={18} weight="bold" /&gt;}} Save record | form submit submit [submit@125] → /api/academic/ | Disabled when submitting · Shown when isModalOpen |

### features/learning/Aptitude.jsx

API paths referenced in this component: `/api/aptitude/questions`, `/api/aptitude/results`, `/api/aptitude/questions/update`, `/api/aptitude/questions/add`, `/api/aptitude/questions/delete`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 137 | button | Back to Exams Hub | onClick () =&gt; window.location.href = '/exams' | — |
| 153 | button | Add Question | onClick openAddModal [openAddModal@63] | Shown when activeTab === 'questions' && canManage && !isTrainer |
| 160 | button | Global Leaderboard | onClick () =&gt; setActiveTab('leaderboard') | — |
| 165 | button | Question Bank | onClick () =&gt; setActiveTab('questions') | Shown when !isTrainer |
| 172 | input / text | activeTab === 'questions' && !isTrainer ? "Search questions or categories..." : "Search student or branch..." | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 234 | button | View | onClick () =&gt; setViewQuestionModal(q) | Shown when activeTab === 'questions' && !isTrainer · Shown unless loading · Shown unless filteredQuestions.length === 0 |
| 239 | button | Edit | onClick () =&gt; openEditModal(q) [openEditModal@73] | Shown when activeTab === 'questions' && !isTrainer · Shown unless loading · Shown unless filteredQuestions.length === 0 · Shown when canManage |
| 242 | button | Delete | onClick () =&gt; handleDeleteQuestion(q.id) [handleDeleteQuestion@107] → /api/aptitude/questions/delete | Shown when activeTab === 'questions' && !isTrainer · Shown unless loading · Shown unless filteredQuestions.length === 0 · Shown when canManage |
| 259 | div | Aptitude Details {{viewQuestionModal.question}} {{viewQuestionModal.optA}} {{viewQuestionModal.optB}} {{viewQuestionModal.optC}} {{viewQuestionModal.optD}} {{viewQuestionModal.explanation && &lt;div style={{ padding: '15px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #0284c7', borderRadius: '8px', color: 'var(--acc}} | onClick event =&gt; { if (event.target === event.currentTarget) setViewQuestionModal(null); } | Shown when viewQuestionModal |
| 263 | X | — | onClick () =&gt; setViewQuestionModal(null) | Shown when viewQuestionModal |
| 278 | div | {{isEditMode ? 'Edit Aptitude Question' : 'Add Aptitude Question'}} {{error && &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt;&lt;WarningCircle size={20} /&gt; {error}&lt;/div&gt;}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | Shown when isAddModalOpen |
| 282 | X | — | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 285 | form | Question ID Category Difficulty Question Text Option A Option B Option C Option D Correct Answer Explanation Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question')}} | onSubmit handleSubmit [handleSubmit@84] → /api/aptitude/questions/update, /api/aptitude/questions/add, /api/aptitude/questions, /api/aptitude/results | Shown when isAddModalOpen |
| 287 | input / text | id | Form field | Shown when isAddModalOpen |
| 290 | select | Quantitative Logical Verbal | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 296 | select | Easy Medium Hard | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 301 | textarea | question | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 303 | input / text | optA | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 304 | input / text | optB | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 305 | input / text | optC | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 306 | input / text | optD | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 311 | select | Option A Option B Option C Option D | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 315 | input / text | explanation | onChange handleInputChange [handleInputChange@59] | Shown when isAddModalOpen |
| 318 | button / button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 319 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question')}} | form submit handleSubmit [handleSubmit@84] → /api/aptitude/questions/update, /api/aptitude/questions/add, /api/aptitude/questions, /api/aptitude/results | Disabled when isSubmitting · Shown when isAddModalOpen |

### features/learning/BrainGym.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 184 | GameSession | — | onExit exitGame [exitGame@138] · onResult recordResult [recordResult@140] · onNext () =&gt; { if (!circuit) { exitGame(); return; } const next = circuitIndex + 1; if (next &gt;= circuit.length) { setActiveGame(''); setCircuit(null); setNotice('Circuit complete. Your daily streak and XP have been updated.'); return; } setCircuitIndex(next); setActiveGame(circuit[ [exitGame@138] | Shown when activeGame |
| 191 | button | {{profile.lastCircuit === todayKey ? 'Circuit complete today' : 'Start today’s circuit'}} | onClick beginCircuit [beginCircuit@129] | Disabled when profile.lastCircuit === todayKey · Shown unless activeGame |
| 201 | button | {{item.libraryIcon \|\| item.icon}} LEVEL {{level}} {{item.kind}} · {{item.pillar}} {{item.title}} {{item.description}} {{inCircuit ? 'In today’s circuit' : stats ? `${stats.plays} rounds · ${stats.wins} wins` : 'Ready when you are'}} | onClick () =&gt; playGame(item.id) [playGame@137] | Shown unless activeGame |
| 202 | button | News & Blog | onClick () =&gt; navigate('/career-hub') | Shown unless activeGame |
| 219 | button | GamePal | onClick onExit | — |
| 221 | button | {{circuitTotal && circuitStep &lt; circuitTotal ? 'Next challenge' : 'Back to GamePal'}} | onClick onNext | Shown when result |
| 221 | GameEngine | — | onExit onExit | Shown unless result |
| 241 | AdditionalMiniGame | — | onComplete (name, category, score, accuracy, duration) =&gt; finish({ score, accuracy, duration, won: Number(score) &gt; 0, message: `${name} complete · ${score} points · ${accuracy}% accuracy.`, }) [finish@211] · onExit onExit | — |
| 275 | form | Submit guess | onSubmit submit [submit@261] | — |
| 275 | input | Your category guess | onChange event =&gt; setGuess(event.target.value) | — |
| 275 | button / submit | Submit guess | form submit submit [submit@261] | — |
| 294 | button | {{word}} | onClick () =&gt; place(word) [place@394] | — |
| 319 | button | `Row ${Math.floor(index / 6) + 1}, column ${index % 6 + 1}${mark === 2 ? ', crown' : mark === 1 ? ', excluded' : ''}` | onClick () =&gt; cycle(index) [cycle@327] | — |
| 319 | button | Check crowns | onClick check [check@441] | — |
| 337 | button | `Row ${r + 1}, column ${c + 1}, ${value === null ? 'blank' : value === 0 ? 'sun' : 'moon'}` | onClick () =&gt; cycle(r, c) [cycle@327] | — |
| 337 | button | Check grid | onClick check [check@441] | — |
| 356 | button | `Cell ${index + 1}${checkpoints[index] ? `, checkpoint ${checkpoints[index]}` : ''}` | onClick () =&gt; tap(index) [tap@416] | — |
| 356 | button | Reset path | onClick () =&gt; { setPath([pathOrder[0]]); setFeedback('Path reset. Start again at checkpoint 1.'); } | — |
| 380 | button | `Row ${r + 1}, column ${c + 1}, ${value \|\| 'blank'}` | onClick () =&gt; { if (fixed) return; if (selected?.[0] === r && selected?.[1] === c && value !== null) setValue(null); else setSelected([r, c]); } [setValue@365] | — |
| 380 | button | {{value}} | onClick () =&gt; setValue(value) [setValue@365] | — |
| 380 | button | Check solution | onClick check [check@441] | — |
| 404 | button | `Board square ${index + 1}${piece !== null ? ', filled' : ', empty'}` | onClick () =&gt; place(index) [place@394] | — |
| 404 | button | Patch {{index + 1}} · {{direction === 'h' ? 'Horizontal' : 'Vertical'}} | onClick () =&gt; !placed[index] && setSelectedPiece(index) | Disabled when Boolean(placed[index]) |
| 404 | button | Undo | onClick () =&gt; remove(index) [remove@403] | Shown when placed[index] |
| 404 | button | Reset board | onClick () =&gt; { setPlaced({}); setSelectedPiece(0); setFeedback('Board cleared. Place eight fixed-orientation patches.'); } | — |
| 429 | button | {{completedWords.includes(word) ? &lt;&gt;{word} &lt;Check size={14} /&gt;&lt;/&gt; : word}} | onClick () =&gt; { setActiveWord(word); setTrace([]); setFeedback(`Trace ${word} one adjacent letter at a time.`); } | Disabled when completedWords.includes(word) |
| 429 | button | `Letter ${letter}${used.includes(index) ? ', already used' : ''}` | onClick () =&gt; activeWord && tap(index) [tap@416] | — |
| 429 | button | Clear current path | onClick () =&gt; { setTrace([]); setActiveWord(''); setFeedback('Choose an unused word to start a new path.'); } | — |
| 445 | button | `Tile ${index + 1}${pattern.includes(index) && stage === 'show' ? ', highlighted' : ''}` | onClick () =&gt; toggle(index) [toggle@440] | Disabled when stage === 'show' |
| 445 | button | Check pattern | onClick check [check@441] | Shown when stage === 'recall' |
| 459 | button | {{color.name}} | onClick () =&gt; answer(color.name) [answer@492] | — |
| 473 | button | True | onClick () =&gt; answer(true) [answer@492] | — |
| 473 | button | False | onClick () =&gt; answer(false) [answer@492] | — |
| 485 | button | Start comparisons | onClick () =&gt; setIndex(1) | Shown when index === 0 |
| 485 | button | Same | onClick () =&gt; answer(true) [answer@492] | Shown unless index === 0 |
| 485 | button | Different | onClick () =&gt; answer(false) [answer@492] | Shown unless index === 0 |
| 494 | button | {{choice}} | onClick () =&gt; answer(choice) [answer@492] | — |

### features/learning/Courses.jsx

API paths referenced in this component: `/api/admin/courses`, `/api/admin/courses/add`, `/api/admin/courses/delete`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 143 | div | {{course}} {{subCount}} Programs | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)'; } | Shown when viewLevel === 'main_courses' · Shown unless loading |
| 167 | button | Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | Shown when viewLevel === 'sub_courses' |
| 175 | button | Add Program | onClick openAddModal [openAddModal@66] | Shown when viewLevel === 'sub_courses' |
| 181 | input / text | Search programs... | onChange (e) =&gt; setSearchQuery(e.target.value) | Shown when viewLevel === 'sub_courses' |
| 220 | button | Delete | onClick () =&gt; handleDeleteCourse(sub) [handleDeleteCourse@91] → /api/admin/courses/delete, /api/admin/courses | Shown when viewLevel === 'sub_courses' · Shown unless activeSubCourses.length === 0 |
| 240 | div | Add New Program {{error && ( &lt;div className="alert alert-error" style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}&gt; &lt;WarningCircle size={20} /&gt; {error} &lt;/d}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 245 | X | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 254 | form | Select Parent Domain {{MAIN_COURSES.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}} Program / Sub-Course Title Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : 'Save Program'}} | onSubmit handleAddCourse [handleAddCourse@72] → /api/admin/courses/add, /api/admin/courses | Shown when isModalOpen |
| 257 | select | {{MAIN_COURSES.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}} | onChange handleInputChange [handleInputChange@62] | Shown when isModalOpen |
| 264 | input / text | e.g. Certified Data Analyst | onChange handleInputChange [handleInputChange@62] | Shown when isModalOpen |
| 277 | button / button | Cancel | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 278 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : 'Save Program'}} | form submit handleAddCourse [handleAddCourse@72] → /api/admin/courses/add, /api/admin/courses | Disabled when isSubmitting · Shown when isModalOpen |

### features/learning/ExamsHub.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 30 | div | Technical Exams {{isTechnicalLead ? 'View branch technical exam results' : 'Domain specific tests'}} | onClick () =&gt; navigate(isTechnicalLead ? '/exams/technical?view=results' : '/exams/technical') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)'; } | — |
| 41 | div | Aptitude Exams Quant, Logical, Verbal | onClick () =&gt; navigate('/exams/aptitude') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)'; } | Shown when !isTechnicalLead |
| 52 | div | Talentino Assessments Career readiness assessments | onClick () =&gt; navigate('/exams/talentino') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 10px 25px rgba(0,0,0,0.2)'; } | Shown when !isTechnicalLead && !isRth |

### features/learning/extra-games/AdditionalMiniGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 9 | button / button | Exit game | onClick onExit | — |
| 14 | button / type | {{children}} | onClick onClick | Disabled when disabled |
| 39 | Frame | ROUND {{sequence.length}} Watch, then repeat. {{message}} {{pads.map((color, index) =&gt; &lt;button key={color} type="button" style={{ '--pad-color': color }} className={lit === index ? 'lit' : ''} aria-label={`Simon pad ${index + 1}`}}} {{state === 'over' && &lt;ResultButton onClick={() =&gt; onExit()}&gt;Back to GamePal&lt;/ResultButton&gt;}} | onExit onExit | — |
| 39 | button / button | `Simon pad ${index + 1}` | onClick () =&gt; choose(index) [choose@33] | Disabled when state !== 'input' |
| 39 | ResultButton | Back to GamePal | onClick () =&gt; onExit() | Shown when state === 'over' |
| 47 | Frame | {{Array.from({ length: 9 }, (_, index) =&gt; &lt;button key={index} type="button" className={active === index ? 'mole-active' : ''} onClick={() =&gt; hit(index)} aria-label={active }} {{message}} | onExit onExit | — |
| 47 | button / button | active === index ? 'Mole' : 'Empty hole' | onClick () =&gt; hit(index) [hit@157] | — |
| 55 | Frame | {{cookies.toLocaleString()}} cookies Production: {{producers[0] + producers[1] * 5}} per second · {{perClick}} per click 🍪 Build the biggest cookie balance before the minute ends. | onExit onExit | — |
| 55 | button / button | Bake a cookie | onClick () =&gt; setCookies((value) =&gt; value + perClick) | — |
| 55 | button / button | Grandma · {{producers[0]}} · Cost {{Math.ceil(25 * 1.15 ** producers[0])}} | onClick () =&gt; buy(0) [buy@53] | Disabled when cookies &lt; Math.ceil(25 * 1.15 ** producers[0]) |
| 55 | button / button | Factory · {{producers[1]}} · Cost {{Math.ceil(120 * 1.15 ** producers[1])}} | onClick () =&gt; buy(1) [buy@53] | Disabled when cookies &lt; Math.ceil(120 * 1.15 ** producers[1]) |
| 55 | button / button | Upgrade click · {{clickCost}} | onClick () =&gt; {if(cookies&gt;=clickCost){setCookies((value)=&gt;value-clickCost);setPerClick((value)=&gt;value+1);}} | Disabled when cookies &lt; clickCost |
| 62 | Frame | Find the secret number Seven guesses · {{tries}} remaining Guess {{message}} {{history.map((item, index) =&gt; &lt;li key={index}&gt;{item.value} · {item.hint}&lt;/li&gt;)}} | onExit onExit | — |
| 62 | form | Guess | onSubmit submit [submit@423] | — |
| 62 | input / number | 1–100 | onChange (event) =&gt; setGuess(event.target.value) [target@415] | Disabled when isDone |
| 70 | Frame | {{board.map((color, index) =&gt; &lt;span key={index} style={{ background: floodColors[color] }} /&gt;)}} {{floodColors.map((color, index) =&gt; &lt;button key={color} style={{ background: color }} onClick={() =&gt; fill(index)} aria-label={`Flood with color ${index + 1}`} /&gt;)}} {{message}} | onExit onExit | — |
| 70 | button | `Flood with color ${index + 1}` | onClick () =&gt; fill(index) [fill@69] | — |
| 78 | Frame | Find every pair {{moves}} turns · {{matched.length / 2}} /8 pairs {{cards.map((face, index) =&gt; &lt;button type="button" key={index} className={open.includes(index) \|\| matched.includes(index) ? 'revealed' : ''} onClick={() =&gt; flip(index)} ari}} | onExit onExit | — |
| 78 | button / button | Memory card | onClick () =&gt; flip(index) [flip@311] | — |
| 88 | Frame | {{board.map((mark, index) =&gt; &lt;button type="button" key={index} onClick={() =&gt; move(index)} disabled={Boolean(mark) \|\| finished \|\| (mode === 'robot' && turn !== 'X')}&gt;{mark}}} {{finished && &lt;ResultButton onClick={() =&gt; reset()}&gt;Rematch&lt;/ResultButton&gt;}} | onExit onExit | — |
| 88 | button / button | vs Robot | onClick () =&gt; reset('robot') [reset@87] | — |
| 88 | button / button | 2 Players | onClick () =&gt; reset('friends') [reset@87] | — |
| 88 | button / button | {{mark}} | onClick () =&gt; move(index) [move@317] | Disabled when Boolean(mark) \|\| finished \|\| (mode === 'robot' && turn !== 'X') |
| 88 | ResultButton | Rematch | onClick () =&gt; reset() [reset@87] | Shown when finished |
| 95 | Frame | Rock, Paper, Scissors {{message}} · Round {{Math.min(5, rounds.length + 1)}} of 5 {{choice !== null && rounds.length &gt; 0 && &lt;div className="added-versus"&gt;&lt;span&gt;You: {options[rounds[rounds.length - 1].user]}&lt;/span&gt;&lt;b&gt;VS&lt;/b&gt;&lt;span&gt;Robot: {options[rounds[rou}} {{options.map((item, index) =&gt; &lt;button key={item} onClick={() =&gt; play(index)} disabled={rounds.length &gt;= 5}&gt;{item}&lt;/button&gt;)}} {{rounds.length === 5 && &lt;ResultButton onClick={() =&gt; { setRounds([]); setMessage('Choose your first hand.'); start.current = Date.now(); }}&gt;Play again&lt;/ResultButton&gt;}} | onExit onExit | — |
| 95 | button | {{item}} | onClick () =&gt; play(index) [play@376] | Disabled when rounds.length &gt;= 5 |
| 95 | ResultButton | Play again | onClick () =&gt; { setRounds([]); setMessage('Choose your first hand.'); start.current = Date.now(); } | Shown when rounds.length === 5 |
| 101 | Frame | Roll three dice You · {{hero}} HP Opponent · {{enemy}} HP {{roll && &lt;p className="arcade-feedback"&gt;Your {roll.playerDice.join(' + ')} = {roll.playerDamage} damage · Opponent {roll.enemyDice.join(' + ')} = {roll.enemyDamage}&lt;/p&gt;}} 🎲 Roll Dice {{finished && &lt;h2&gt;{enemy === 0 ? 'Victory!' : 'Battle over'}&lt;/h2&gt;}} | onExit onExit | — |
| 101 | ResultButton | 🎲 Roll Dice | onClick battle [battle@100] | Disabled when finished |
| 109 | Frame | Coin Flipper Tycoon Wallet: {{wallet}} · Luck upgrade: level {{luck}} · {{message}} {{flip === 'Heads' ? '🙂' : flip === 'Tails' ? '⭐' : '🪙'}} Wager Call Heads Call Tails Luck upgrade · {{100 + luck * 100}} | onExit onExit | — |
| 109 | input / number | — | onChange (event) =&gt; setBet(event.target.value) [target@415] | — |
| 109 | button | Call Heads | onClick () =&gt; wager('Heads') [wager@107] | — |
| 109 | button | Call Tails | onClick () =&gt; wager('Tails') [wager@107] | — |
| 109 | button | Luck upgrade · {{100 + luck * 100}} | onClick upgrade [upgrade@108] | Disabled when wallet &lt; 100 + luck * 100 |
| 115 | Frame | Switch every light off Each tap toggles that tile and its neighbors. {{board.map((on, index) =&gt; &lt;button key={index} className={on ? 'on' : ''} onClick={() =&gt; click(index)} aria-label={on ? 'Light on' : 'Light off'} /&gt;)}} {{moves}} moves | onExit onExit | — |
| 115 | button | on ? 'Light on' : 'Light off' | onClick () =&gt; click(index) [click@134] | — |
| 121 | Frame | Move every disc to the right peg Never place a larger disc on a smaller disc. Select a peg, then another. {{pegs.map((peg, index) =&gt; &lt;button key={index} onClick={() =&gt; move(index)} className={selected === index ? 'selected' : ''}&gt;&lt;span className="added-peg-pole" /&gt;{peg.map((dis}} {{moves}} moves · minimum for three discs: 7 | onExit onExit | — |
| 121 | button | {{peg.map((disk) =&gt; &lt;i key={disk} style={{ width: `${disk * 28}%` }}&gt;{disk}&lt;/i&gt;)}} Peg {{index + 1}} | onClick () =&gt; move(index) [move@317] | — |
| 128 | Frame | Break the four-color code {{message}} · {{tries}} guesses left {{row.map((color, index) =&gt; &lt;button key={index} style={{ background: colors[color] }} onClick={() =&gt; setRow((old) =&gt; old.map((value, i) =&gt; i === index ? (value + 1) % color}} Submit code {{history.map((item, index) =&gt; &lt;p key={index}&gt;{item.row.map((value) =&gt; &lt;i style={{ background: colors[value] }} key={index} /&gt;)} · {item.exact} exact, {item.present} mispla}} | onExit onExit | — |
| 128 | button | `Change pin ${index + 1}` | onClick () =&gt; setRow((old) =&gt; old.map((value, i) =&gt; i === index ? (value + 1) % colors.length : value)) | — |
| 128 | ResultButton | Submit code | onClick submit [submit@423] | Disabled when over |
| 135 | Frame | Order the numbered tiles Tap a tile beside the empty square. {{moves}} moves. {{tiles.map((tile, index) =&gt; &lt;button key={index} disabled={!tile} onClick={() =&gt; click(index)}&gt;{tile \|\| ''}&lt;/button&gt;)}} | onExit onExit | — |
| 135 | button | {{tile \|\| ''}} | onClick () =&gt; click(index) [click@134] | Disabled when !tile |
| 143 | Frame | Type the approaching word {{target}} Clear word {{score}} words cleared | onExit onExit | — |
| 143 | form | Clear word | onSubmit submit [submit@423] | — |
| 143 | input | Type the word | onChange (event) =&gt; setText(event.target.value) [target@415] | — |
| 151 | Frame | Find the exit Move with arrows, WASD, or the touch pad. Exit is the green square. {{layout.flatMap((line,y)=&gt;line.split('').map((wall,x)=&gt;&lt;span key={`${x}-${y}`} className={line[x]==='1'?'wall':''}&gt;{pos[0]===x&&pos[1]===y?'🙂':x===8&&y===8?'🚪':''}&lt;/span}} ↑ ← ↓ → {{moves}} steps | onExit onExit | — |
| 151 | button / button | ↑ | onClick ()=&gt;move(0,-1) [move@317] | — |
| 151 | button / button | ← | onClick ()=&gt;move(-1,0) [move@317] | — |
| 151 | button / button | ↓ | onClick ()=&gt;move(0,1) [move@317] | — |
| 151 | button / button | → | onClick ()=&gt;move(1,0) [move@317] | — |
| 158 | Frame | {{game.mode === 'duck-hunt' ? 'Aim at the target' : game.mode === 'fruit-ninja' ? 'Slice the target' : 'Tap the moving target'}} {{game.mode === 'fruit-ninja' ? '🍉' : game.mode === 'duck-hunt' ? '🦆' : game.mode === 'fruit-catcher' ? '🍎' : game.mode === 'missile' ? '🚀' : '✦'}} Hit targets to score. The round saves automatically when time expires. | onExit onExit | — |
| 158 | button / button | Hit target | onClick hit [hit@157] | — |
| 166 | Frame | {{game.name}} {{game.summary}} {{game.mode==='geometry'\|\|game.mode==='platformer'?'Jump over each incoming hazard.':game.mode==='helix'?'Rotate around the tower and find each gap.':game.mode==='hex-dodge}} {{Array.from({length:lanes},(_,index)=&gt;&lt;button key={index} className={`${position===index?'player':''} ${hazard===index?'hazard':''}`} onClick={()=&gt;move(index-position)}&gt;{p}} ← Move Move → Safe moves: {{score}} · {{seconds}} s remaining | onExit onExit | — |
| 166 | button | {{position===index?'◆':hazard===index?'✹':''}} | onClick ()=&gt;move(index-position) [move@317] | — |
| 166 | button | ← Move | onClick ()=&gt;move(-1) [move@317] | — |
| 166 | button | Move → | onClick ()=&gt;move(1) [move@317] | — |
| 173 | Frame | {{game.name}} Jump when a spike reaches the track. Survive and build distance. 🟦 ▲ Distance {{score}} · Lives {{lives}} Jump · Space / ↑ Touch to jump | onExit onExit | — |
| 173 | button | Jump · Space / ↑ | onClick jump [jump@172] | — |
| 173 | button | Touch to jump | onClick jump [jump@172] | — |
| 181 | Frame | Reach three safe lily pads Hop through traffic and cross the moving logs. Cars reset you; water costs a life. {{Array.from({length:30},(_,index)=&gt;{const x=index%5,y=Math.floor(index/5);const isFrog=frog.x===x&&frog.y===y;const car=[1,2,4].includes(y)&&cars[(y===1?0:y===2?1:2)]===x;}} ↑ Hop ← ↓ → Homes {{homes.length}} /3 · Lives {{lives}} | onExit onExit | — |
| 181 | button | ↑ Hop | onClick ()=&gt;hop(0,-1) [hop@179] | — |
| 181 | button | ← | onClick ()=&gt;hop(-1,0) [hop@179] | — |
| 181 | button | ↓ | onClick ()=&gt;hop(0,1) [hop@179] | — |
| 181 | button | → | onClick ()=&gt;hop(1,0) [hop@179] | — |
| 188 | Frame | {{game.name}} {{prompt.question}} {{prompt.options.map((option,index)=&gt;&lt;button key={`${option}-${index}`} onClick={()=&gt;answer(option)}&gt;{option}&lt;/button&gt;)}} Correct answers: {{score}} · a miss costs two seconds. | onExit onExit | — |
| 188 | button | {{option}} | onClick ()=&gt;answer(option) [answer@187] | — |
| 204 | Frame | Find the four hidden words Tap the letters in order across a row. {{grid.map((letter,index)=&gt;&lt;button key={index} className={selection.includes(index)?'selected':''} onClick={()=&gt;pick(index)}&gt;{letter}&lt;/button&gt;)}} {{words.map((word)=&gt;&lt;span className={found.includes(word)?'found':''} key={word}&gt;{found.includes(word)?`✓ ${word}`:word}&lt;/span&gt;)}} | onExit onExit | — |
| 204 | button | {{letter}} | onClick ()=&gt;pick(index) [pick@435] | — |
| 211 | Frame | Return the ball You {{playerScore}} · Robot {{cpuScore}} Drag your paddle, or use W/S and the arrow keys. First to five points wins. | onExit onExit | — |
| 211 | div | — | onPointerMove (event)=&gt;{const rect=event.currentTarget.getBoundingClientRect();setPaddle((event.clientY-rect.top)/rect.height*100);} [setPaddle@209] | — |
| 218 | Frame | WAIT FOR THE GREEN SIGNAL {{phase === 'wait' ? 'Wait…' : phase === 'ready' ? 'TAP NOW!' : phase === 'false-start' ? 'Too early!' : `${reaction} ms`}} {{phase === 'false-start' ? 'False start recorded. Start another round from GamePal.' : phase === 'done' ? 'Reaction saved to your GamePal score.' : 'Tap only after the sig}} | onExit onExit | — |
| 218 | button / button | {{phase === 'wait' ? 'Wait…' : phase === 'ready' ? 'TAP NOW!' : phase === 'false-start' ? 'Too early!' : `${reaction} ms`}} | onClick press [press@217] | — |
| 224 | Frame | {{cells.map((value,index)=&gt;&lt;span key={index} className={value&lt;0?'empty':''} style={{'--bubble':palette[value]}} /&gt;)}} Choose a column below to launch {{Array.from({length:8},(_,column)=&gt;&lt;button key={column} onClick={()=&gt;shoot(column)} disabled={done} aria-label={`Shoot column ${column+1}`}&gt;↓&lt;/button&gt;)}} {{done&&&lt;ResultButton onClick={onExit}&gt;Return to GamePal&lt;/ResultButton&gt;}} | onExit onExit | — |
| 224 | button | `Shoot column ${column+1}` | onClick ()=&gt;shoot(column) [shoot@270] | Disabled when done |
| 224 | ResultButton | Return to GamePal | onClick onExit | Shown when done |
| 230 | Frame | Tap the dark tile {{message}} {{[0,1,2,3].map((index)=&gt;&lt;button key={index} onClick={()=&gt;tap(index)} className={index===lane?'dark-tile':index===(lane+2)%4?'red-tile':''}&gt;{index===lane?'◆':index===(lane+}} {{score}} /25 clean taps | onExit onExit | — |
| 230 | button | {{index===lane?'◆':index===(lane+2)%4?'×':''}} | onClick ()=&gt;tap(index) [tap@229] | — |
| 237 | Frame | Stack the moving slabs Time each drop. A narrow overlap ends the tower. Height · {{drops}} slabs · Width · {{Math.round(width)}} % Drop slab {{done&&&lt;ResultButton onClick={onExit}&gt;Save score and exit&lt;/ResultButton&gt;}} | onExit onExit | — |
| 237 | ResultButton | Drop slab | onClick drop [drop@256] | Disabled when done |
| 237 | ResultButton | Save score and exit | onClick onExit | Shown when done |
| 245 | Frame | Catch the falling fruit Move the basket under the falling fruit. Three misses end the run. {{[0,1,2,3,4].map((index)=&gt;&lt;div key={index}&gt;{fruit===index&&&lt;span className="falling-fruit"&gt;🍎&lt;/span&gt;}{lane===index&&&lt;span className="fruit-basket"&gt;🧺&lt;/span&gt;}&lt;/div&gt;)}} ← Left Right → Fruit caught · {{score/10}} · Lives · {{lives}} | onExit onExit | — |
| 245 | button | ← Left | onClick ()=&gt;move(-1) [move@317] | — |
| 245 | button | Right → | onClick ()=&gt;move(1) [move@317] | — |
| 251 | Frame | Hit the range target Target · {{distance}} m · {{message}} 🎯 Angle · {{angle}} ° Power · {{power}} m/s Fire shell · {{8-shots}} left Direct hits · {{hits}} / 8 | onExit onExit | — |
| 251 | input / range | — | onChange (event)=&gt;setAngle(Number(event.target.value)) [target@415] | — |
| 251 | input / range | — | onChange (event)=&gt;setPower(Number(event.target.value)) [target@415] | — |
| 251 | ResultButton | Fire shell · {{8-shots}} left | onClick fire [fire@319] | — |
| 257 | Frame | Drop a chip through the pegs Choose your release lane. Center bins are safe; outer bins pay more. {{Array.from({length:7},(_,row)=&gt;&lt;div key={row}&gt;{Array.from({length:7},(_,col)=&gt;&lt;i key={col} className={path.some((item)=&gt;item.row===row&&item.lane===col)?'chip-path':''}&gt;•}} ×4 · ×2 · ×1 · ×0 · ×1 · ×2 · ×4 {{[0,1,2,3,4,5,6].map((lane)=&gt;&lt;button type="button" key={lane} onClick={()=&gt;drop(lane)} disabled={busy\|\|drops&gt;=5} aria-label={`Drop at lane ${lane+1}`}&gt;↓&lt;/button&gt;)}} {{drops}} /5 drops · {{total}} credits | onExit onExit | — |
| 257 | button / button | `Drop at lane ${lane+1}` | onClick ()=&gt;drop(lane) [drop@256] | Disabled when busy\|\|drops&gt;=5 |
| 264 | Frame | Match the tones Tap two tiles to hear their notes. Find six matching pairs. {{cards.map((tone,index)=&gt;&lt;button key={index} className={open.includes(index)\|\|matched.includes(index)?'revealed':''} onClick={()=&gt;reveal(index)}&gt;{open.includes(index)\|\|mat}} {{matched.length/2}} /6 pairs · {{turns}} turns | onExit onExit | — |
| 264 | button | {{open.includes(index)\|\|matched.includes(index)?`${Math.round(tone)} Hz`:'♪'}} | onClick ()=&gt;reveal(index) [reveal@263] | — |
| 271 | Frame | Time the shot {{message}} Shoot · {{10-shots}} left {{made}} baskets · {{shots}} shots | onExit onExit | — |
| 271 | ResultButton | Shoot · {{10-shots}} left | onClick shoot [shoot@270] | Disabled when shots&gt;=10 |
| 277 | Frame | Clear the alien fleet {{message}} · Lives {{lives}} {{Array.from({length:5},(_,row)=&gt;&lt;div key={row}&gt;{Array.from({length:5},(_,col)=&gt;{const alien=aliens.find((item)=&gt;item.row===row&&item.col===col);return &lt;span key={col}&gt;{ali}} {{[0,1,2,3,4].map((col)=&gt;&lt;button key={col} className={col===column?'current':''} onClick={()=&gt;setColumn(col)}&gt;{col===column?'▲':'·'}&lt;/button&gt;)}} ← Move Fire · Space Move → | onExit onExit | — |
| 277 | button | {{col===column?'▲':'·'}} | onClick ()=&gt;setColumn(col) | — |
| 277 | button | ← Move | onClick ()=&gt;setColumn((value)=&gt;Math.max(0,value-1)) | — |
| 277 | button | Fire · Space | onClick fire [fire@319] | — |
| 277 | button | Move → | onClick ()=&gt;setColumn((value)=&gt;Math.min(4,value+1)) | — |
| 284 | Frame | Land gently on the pad Keep speed low, angle near zero, and stay over the pad. 🚀 Vertical speed · {{Math.max(0,speed).toFixed(1)}} m/s · Fuel · {{fuel}} % ◀ Tilt left ▲ Thrust Tilt right ▶ {{status==='descend'?'Use short thrust bursts; gravity keeps pulling down.':status}} | onExit onExit | — |
| 284 | button | ◀ Tilt left | onClick ()=&gt;tilt(-10) [tilt@283] | — |
| 284 | button | ▲ Thrust | onClick thrust [thrust@283] | — |
| 284 | button | Tilt right ▶ | onClick ()=&gt;tilt(10) [tilt@283] | — |
| 291 | Frame | Park in the highlighted bay Drive through the lot without bumping parked cars. {{Array.from({length:36},(_,index)=&gt;&lt;span key={index} className={`${walls.has(index)?'parked':''} ${index===5?'parking-goal':''} ${index===pos?'parking-player':''}`}&gt;{index}} ↑ ← ↓ → {{moves}} moves · {{bumps}} bumps | onExit onExit | — |
| 291 | button | ↑ | onClick ()=&gt;move(0,-1) [move@317] | — |
| 291 | button | ← | onClick ()=&gt;move(-1,0) [move@317] | — |
| 291 | button | ↓ | onClick ()=&gt;move(0,1) [move@317] | — |
| 291 | button | → | onClick ()=&gt;move(1,0) [move@317] | — |
| 298 | Frame | Hold out against the wave Move with the pad. Fire at a nearby zombie. Health · {{health}} {{Array.from({length:25},(_,index)=&gt;&lt;span key={index}&gt;{player===index?'🧍':zombies.includes(index)?'🧟':''}&lt;/span&gt;)}} ↑ ← ↓ → Fire {{score}} zombies defeated | onExit onExit | — |
| 298 | button | ↑ | onClick ()=&gt;step(0,-1) [step@297] | — |
| 298 | button | ← | onClick ()=&gt;step(-1,0) [step@297] | — |
| 298 | button | ↓ | onClick ()=&gt;step(0,1) [step@297] | — |
| 298 | button | → | onClick ()=&gt;step(1,0) [step@297] | — |
| 298 | button | Fire | onClick fire [fire@319] | — |
| 305 | Frame | Place defenses on enemy lanes Select a lane to build a tower (costs one base energy). Towers fire automatically. {{[0,1,2,3,4].map((lane)=&gt;&lt;button key={lane} onClick={()=&gt;build(lane)} className={towers[lane]?'tower-built':''}&gt;&lt;small&gt;Lane {lane+1}&lt;/small&gt;&lt;span&gt;{towers[lane]?'🏰':'＋'}&lt;/}} Base · {{base}} · Enemies stopped · {{kills}} · Wave · {{wave}} | onExit onExit | — |
| 305 | button | Lane {{lane+1}} {{towers[lane]?'🏰':'＋'}} | onClick ()=&gt;build(lane) [build@304] | — |
| 312 | Frame | Keep the ball in play ● {{message}} · {{score}} targets · {{lives}} balls Left flipper · A Right flipper · L | onExit onExit | — |
| 312 | button | Left flipper · A | onClick ()=&gt;flip('left') [flip@311] | — |
| 312 | button | Right flipper · L | onClick ()=&gt;flip('right') [flip@311] | — |
| 321 | Frame | Clear the asteroid field Turn, move, and fire along your ship’s heading. Lives · {{lives}} {{Array.from({length:49},(_,index)=&gt;{const x=index%7,y=Math.floor(index/7);return &lt;span key={index}&gt;{ship.x===x&&ship.y===y?'🚀':rocks.some((rock)=&gt;rock.x===x&&rock.y===y)?}} ↶ Turn ↑ Thrust Fire · Space Turn ↷ {{score}} /12 asteroids destroyed | onExit onExit | — |
| 321 | button | ↶ Turn | onClick ()=&gt;turn(-1) [turn@318] | — |
| 321 | button | ↑ Thrust | onClick ()=&gt;move(0,-1) [move@317] | — |
| 321 | button | Fire · Space | onClick fire [fire@319] | — |
| 321 | button | Turn ↷ | onClick ()=&gt;turn(1) [turn@318] | — |
| 337 | Frame | Complete rows to keep the stack low {{lines}} rows cleared · use arrows to move and rotate. {{board.map((filled,index)=&gt;&lt;span key={index} className={filled\|\|occupied.has(index)?'filled':''}/&gt;)}} ← Rotate ↻ ↓ → Drop {{ended&&&lt;ResultButton onClick={onExit}&gt;Save result&lt;/ResultButton&gt;}} | onExit onExit | — |
| 337 | button / button | ← | onClick ()=&gt;act('left') [act@333] | Disabled when ended |
| 337 | button / button | Rotate ↻ | onClick ()=&gt;act('rotate') [act@333] | Disabled when ended |
| 337 | button / button | ↓ | onClick ()=&gt;act('down') [act@333] | Disabled when ended |
| 337 | button / button | → | onClick ()=&gt;act('right') [act@333] | Disabled when ended |
| 337 | button / button | Drop | onClick ()=&gt;act('drop') [act@333, drop@256] | Disabled when ended |
| 337 | ResultButton | Save result | onClick onExit | Shown when ended |
| 406 | Frame | Capture the other side {{winner ? `${winner} wins!` : `${turn === 'b' ? 'Player 1 · Black' : 'Player 2 · Red'} to move. Capture jumps are required whenever available.`}} {{board.map((piece, index) =&gt; &lt;button type="button" key={index} className={`${(Math.floor(index / size) + index % size) % 2 ? 'dark' : ''} ${selected === index ? 'selected'}} {{moves}} moves · select a highlighted square to move. | onExit onExit | — |
| 406 | button / button | `${piece ? `${piece.toLowerCase() === 'b' ? 'Black' : 'Red'}${piece === piece.toUpperCase() ? ' king' : ''}` : 'Empty'} square ${index + 1}` | onClick () =&gt; play(index) [play@376] | — |
| 411 | Frame | Draw one loop around the center clue Toggle edges to satisfy the number of edges around each cell. {{moves}} moves | onExit onExit | — |
| 411 | LoopPuzzle | — | onComplete onComplete · onMove () =&gt; setMoves((value) =&gt; value + 1) | — |
| 418 | button | Toggle top edge | onClick ()=&gt;toggle('h',row*3+col) [toggle@416] | — |
| 418 | button | Toggle right edge | onClick ()=&gt;toggle('v',row*4+col+1) [toggle@416] | — |
| 418 | button | Toggle bottom edge | onClick ()=&gt;toggle('h',(row+1)*3+col) [toggle@416] | — |
| 418 | button | Toggle left edge | onClick ()=&gt;toggle('v',row*4+col) [toggle@416] | — |
| 418 | ResultButton | Check loop | onClick verify [verify@417] | — |
| 424 | Frame | Fill the mini crossword Enter one answer for each clue. Use the crossing letters to check spelling. {{clues.map((clue,index)=&gt;&lt;label key={clue.answer}&gt;&lt;span&gt;&lt;b&gt;{index+1}.&lt;/b&gt; {clue.hint}&lt;/span&gt;&lt;input value={answers[index]} onChange={(event)=&gt;setAnswers((old)=&gt;old.map((val}} Check answers {{submitted&&&lt;p className="arcade-feedback"&gt;Answers: GRID · CODE · GAME&lt;/p&gt;}} | onExit onExit | — |
| 424 | form | {{clues.map((clue,index)=&gt;&lt;label key={clue.answer}&gt;&lt;span&gt;&lt;b&gt;{index+1}.&lt;/b&gt; {clue.hint}&lt;/span&gt;&lt;input value={answers[index]} onChange={(event)=&gt;setAnswers((old)=&gt;old.map((val}} Check answers | onSubmit submit [submit@423] | — |
| 424 | input | — | onChange (event)=&gt;setAnswers((old)=&gt;old.map((value,i)=&gt;i===index?event.target.value:value)) [target@415] | Disabled when submitted |
| 430 | Frame | Curve a shot into orbit {{message}} ⚪ ◎ Launch angle · {{angle}} ° Power · {{power}} Take shot · {{5-shots}} left | onExit onExit | — |
| 430 | input / range | — | onChange (event)=&gt;setAngle(Number(event.target.value)) [target@415] | — |
| 430 | input / range | — | onChange (event)=&gt;setPower(Number(event.target.value)) [target@415] | — |
| 430 | ResultButton | Take shot · {{5-shots}} left | onClick launch [launch@429] | — |
| 436 | Frame | Search the letter grid Tap a row containing one of the listed words, forward or backward. {{grid.map((letter,index)=&gt;&lt;button key={index} onClick={()=&gt;pick(index)}&gt;{letter}&lt;/button&gt;)}} {{list.map((item)=&gt;&lt;span key={item} className={found.includes(item)?'found':''}&gt;{found.includes(item)?`✓ ${item}`:item}&lt;/span&gt;)}} {{word}} | onExit onExit | — |
| 436 | button | {{letter}} | onClick ()=&gt;pick(index) [pick@435] | — |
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

### features/learning/StudyMaterials.jsx

API paths referenced in this component: `/api/lms/materials`, `/api/courses`, `/api/lms/materials/update`, `/api/lms/materials/add`, `/api/lms/materials/delete`, `/api/lms/materials/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 287 | div | {{course}} View Programs | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } | Shown when !loading && !loadError && viewLevel === 'main_courses' · Shown unless MAIN_COURSES.length === 0 |
| 303 | button | Back to Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | Shown when !loading && !loadError && viewLevel === 'sub_courses' · Shown when MAIN_COURSES.length &gt; 1 |
| 312 | div | {{subCourse}} | onClick () =&gt; { setSelectedSubCourse(subCourse); setViewLevel('materials'); } | Shown when !loading && !loadError && viewLevel === 'sub_courses' |
| 325 | button | Programs | onClick () =&gt; { setViewLevel('sub_courses'); setSelectedSubCourse(null); } | Shown when !loading && !loadError && viewLevel === 'materials' |
| 330 | button | Upload Material | onClick openAddModal [openAddModal@169] | Shown when !loading && !loadError && viewLevel === 'materials' · Shown when canManage |
| 334 | input / text | Search by topic or title... | onChange (e) =&gt; setSearchQuery(e.target.value) | Shown when !loading && !loadError && viewLevel === 'materials' |
| 344 | button / button | View | onClick () =&gt; openMaterialPreview(mat) [openMaterialPreview@233] → /api/lms/materials/ | Shown when !loading && !loadError && viewLevel === 'materials' · Shown unless filteredMaterials.length === 0 |
| 345 | button | Edit | onClick () =&gt; openEditModal(mat) [openEditModal@181] | Shown when !loading && !loadError && viewLevel === 'materials' · Shown unless filteredMaterials.length === 0 · Shown when canManage |
| 345 | button | Delete | onClick () =&gt; handleDeleteMaterial(mat.id) [handleDeleteMaterial@213] → /api/lms/materials/delete, /api/lms/materials, /api/courses | Shown when !loading && !loadError && viewLevel === 'materials' · Shown unless filteredMaterials.length === 0 · Shown when canManage |
| 355 | div | {{String(selectedMaterial.fileType \|\| '').toLowerCase().includes('ppt') && &lt;span style={{ display: 'block', marginTop: '4px', color: '#94a3b8', fontSize: '.72rem' }}&gt;Use th}} {{previewOpenUrl && &lt;a href={previewOpenUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '9px 12px}} {{previewLoading && &lt;div style={{ position: 'absolute', inset: 0, zIndex: 1, display: 'grid', placeItems: 'center', color: 'var(--accent-primary)' }}&gt;&lt;div style={{ textAlig}} {{(previewError \|\| previewFrameFailed) && &lt;div role="alert" style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'grid', placeItems: 'center', alignContent: 'center}} {{previewUrl && !previewError && &lt;iframe key={`${selectedMaterial.id}:${previewUrl}`} src={previewUrl} title={`${selectedMaterial.title} preview`} allowFullScreen allow="fu}} {{previewTakingLong && !previewError && !previewFrameFailed && &lt;div role="status" style={{ position: 'absolute', zIndex: 3, right: '12px', bottom: '12px', maxWidth: 'min(46}} | onContextMenu event =&gt; event.preventDefault() · onClick event =&gt; { if (event.target === event.currentTarget) closeMaterialPreview(); } [closeMaterialPreview@253] | Shown when selectedMaterial |
| 357 | a | {{previewOpenLabel}} | Open previewOpenUrl | Shown when selectedMaterial · Shown when previewOpenUrl |
| 357 | button / button | Close preview | onClick closeMaterialPreview [closeMaterialPreview@253] | Shown when selectedMaterial |
| 358 | div | {{previewLoading && &lt;div style={{ position: 'absolute', inset: 0, zIndex: 1, display: 'grid', placeItems: 'center', color: 'var(--accent-primary)' }}&gt;&lt;div style={{ textAlig}} {{(previewError \|\| previewFrameFailed) && &lt;div role="alert" style={{ position: 'absolute', inset: 0, zIndex: 2, display: 'grid', placeItems: 'center', alignContent: 'center}} {{previewUrl && !previewError && &lt;iframe key={`${selectedMaterial.id}:${previewUrl}`} src={previewUrl} title={`${selectedMaterial.title} preview`} allowFullScreen allow="fu}} {{previewTakingLong && !previewError && !previewFrameFailed && &lt;div role="status" style={{ position: 'absolute', zIndex: 3, right: '12px', bottom: '12px', maxWidth: 'min(46}} | onContextMenu event =&gt; event.preventDefault() | Shown when selectedMaterial |
| 360 | a | {{previewOpenLabel}} | Open previewOpenUrl | Shown when selectedMaterial · Shown when previewError \|\| previewFrameFailed · Shown when previewOpenUrl |
| 361 | iframe | `${selectedMaterial.title} preview` | onError () =&gt; setPreviewFrameFailed(true) · onContextMenu event =&gt; event.preventDefault() | Shown when selectedMaterial · Shown when previewUrl && !previewError |
| 369 | div | {{isEditMode ? 'Edit Study Material' : 'Upload Study Material'}} {{error && &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt;&lt;WarningCircle size={20} /&gt; {error}&lt;/div&gt;}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 373 | X | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 376 | form | Material ID Assigned Program Module / Topic Document Title File Type SharePoint / OneDrive Link PowerPoint previews use SharePoint’s embed view. Each viewer still needs Microsoft 365 permission to open the file. Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Publish Material')}} | onSubmit handleSubmit [handleSubmit@191] → /api/lms/materials/update, /api/lms/materials/add, /api/lms/materials, /api/courses | Shown when isModalOpen |
| 378 | input / text | id | Form field | Shown when isModalOpen |
| 379 | input / text | course | Form field | Shown when isModalOpen |
| 382 | input / text | Module 01 | onChange handleInputChange [handleInputChange@165] | Shown when isModalOpen |
| 383 | input / text | Title | onChange handleInputChange [handleInputChange@165] | Shown when isModalOpen |
| 386 | select | PDF PowerPoint (PPTX) Word (DOCX) Video (MP4) External Link | onChange handleInputChange [handleInputChange@165] | Shown when isModalOpen |
| 387 | input / url | https://... | onChange handleInputChange [handleInputChange@165] | Shown when isModalOpen |
| 390 | button / button | Cancel | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 391 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Publish Material')}} | form submit handleSubmit [handleSubmit@191] → /api/lms/materials/update, /api/lms/materials/add, /api/lms/materials, /api/courses | Disabled when isSubmitting · Shown when isModalOpen |

### features/learning/TalentinoExams.jsx

API paths referenced in this component: `/api/exams/questions`, `/api/exams/results`, `/api/courses`, `/api/exams/questions/update`, `/api/exams/questions/add`, `/api/exams/questions/delete`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 211 | button | Back to Exams Hub | onClick () =&gt; window.location.href = '/exams' | — |
| 232 | div | {{course}} Manage Exams | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } | Shown when viewLevel === 'main_courses' |
| 253 | button | Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | Shown when viewLevel === 'sub_courses' · Shown when isSuperAdmin \|\| MAIN_COURSES.length &gt; 1 |
| 273 | div | {{subCourse}} | onClick () =&gt; { setSelectedSubCourse(subCourse); setViewLevel('exam_dashboard'); } | Shown when viewLevel === 'sub_courses' · Shown unless subCoursesList.length === 0 |
| 293 | button | Programs | onClick () =&gt; { setViewLevel('sub_courses'); setSelectedSubCourse(null); } | Shown when viewLevel === 'exam_dashboard' |
| 305 | button | Add Question | onClick openAddModal [openAddModal@133] | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && canManage && !isTrainer |
| 313 | button | Question Bank | onClick () =&gt; setActiveTab('questions') | Shown when viewLevel === 'exam_dashboard' · Shown when !isTrainer |
| 320 | button | Student Results | onClick () =&gt; setActiveTab('results') | Shown when viewLevel === 'exam_dashboard' |
| 329 | input / text | activeTab === 'questions' ? "Search questions..." : "Search student name or roll..." | onChange (e) =&gt; setSearchQuery(e.target.value) | Shown when viewLevel === 'exam_dashboard' |
| 385 | button | View | onClick () =&gt; setViewQuestionModal(q) | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && !isTrainer · Shown unless loading · Shown unless filteredQuestions.length === 0 |
| 394 | button | Edit | onClick () =&gt; openEditModal(q) [openEditModal@145] | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && !isTrainer · Shown unless loading · Shown unless filteredQuestions.length === 0 · Shown when canManage |
| 401 | button | Delete | onClick () =&gt; handleDeleteQuestion(q.id) [handleDeleteQuestion@179] → /api/exams/questions/delete | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && !isTrainer · Shown unless loading · Shown unless filteredQuestions.length === 0 · Shown when canManage |
| 467 | div | Question Details {{viewQuestionModal.question}} {{viewQuestionModal.optA}} {{viewQuestionModal.optB}} {{viewQuestionModal.optC}} {{viewQuestionModal.optD}} {{viewQuestionModal.explanation && ( &lt;div style={{ padding: '15px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #0284c7', borderRadius: '8px', color: 'var(--a}} | onClick event =&gt; { if (event.target === event.currentTarget) setViewQuestionModal(null); } | Shown when viewQuestionModal |
| 471 | X | — | onClick () =&gt; setViewQuestionModal(null) | Shown when viewQuestionModal |
| 495 | div | {{isEditMode ? 'Edit Exam Question' : 'Add Exam Question'}} {{error && ( &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt; &lt;WarningCircle size={20} /&gt; {error} &lt;/div&gt; )}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | Shown when isAddModalOpen |
| 502 | X | — | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 511 | form | Question ID Assigned Program {{subCoursesList.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}} Question Text Option A Option B Option C Option D Correct Answer Explanation (Optional) Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question')}} | onSubmit handleSubmit [handleSubmit@156] → /api/exams/questions/update, /api/exams/questions/add, /api/exams/questions, /api/exams/results, /api/courses | Shown when isAddModalOpen |
| 515 | input / text | id | Form field | Shown when isAddModalOpen |
| 519 | select | {{subCoursesList.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}} | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 527 | textarea | question | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 533 | input / text | optA | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 537 | input / text | optB | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 541 | input / text | optC | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 545 | input / text | optD | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 552 | select | Option A Option B Option C Option D | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 561 | input / text | explanation | onChange handleInputChange [handleInputChange@129] | Shown when isAddModalOpen |
| 566 | button / button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 567 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question')}} | form submit handleSubmit [handleSubmit@156] → /api/exams/questions/update, /api/exams/questions/add, /api/exams/questions, /api/exams/results, /api/courses | Disabled when isSubmitting · Shown when isAddModalOpen |

### features/learning/TechnicalExams.jsx

API paths referenced in this component: `/api/exams/questions`, `/api/exams/results`, `/api/courses`, `/api/exams/questions/update`, `/api/exams/questions/add`, `/api/exams/questions/delete`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 214 | button | Back to Exams Hub | onClick () =&gt; window.location.href = '/exams' | Shown when !isResultsOnly |
| 235 | div | {{course}} Manage Exams | onClick () =&gt; { setSelectedMainCourse(course); setViewLevel('sub_courses'); } | Shown when viewLevel === 'main_courses' |
| 256 | button | Domains | onClick () =&gt; { setViewLevel('main_courses'); setSelectedMainCourse(null); } | Shown when viewLevel === 'sub_courses' · Shown when isSuperAdmin \|\| MAIN_COURSES.length &gt; 1 |
| 276 | div | {{subCourse}} | onClick () =&gt; { setSelectedSubCourse(subCourse); setViewLevel('exam_dashboard'); } | Shown when viewLevel === 'sub_courses' · Shown unless subCoursesList.length === 0 |
| 296 | button | Programs | onClick () =&gt; { setViewLevel('sub_courses'); setSelectedSubCourse(null); } | Shown when viewLevel === 'exam_dashboard' |
| 308 | button | Add Question | onClick openAddModal [openAddModal@136] | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && canManage && !isTrainer |
| 316 | button | Question Bank | onClick () =&gt; setActiveTab('questions') | Shown when viewLevel === 'exam_dashboard' · Shown when !isTrainer && !isResultsOnly |
| 323 | button | Student Results | onClick () =&gt; setActiveTab('results') | Shown when viewLevel === 'exam_dashboard' |
| 332 | input / text | activeTab === 'questions' ? "Search questions..." : "Search student name or roll..." | onChange (e) =&gt; setSearchQuery(e.target.value) | Shown when viewLevel === 'exam_dashboard' |
| 388 | button | View | onClick () =&gt; setViewQuestionModal(q) | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && !isTrainer && !isResultsOnly · Shown unless loading · Shown unless filteredQuestions.length === 0 |
| 397 | button | Edit | onClick () =&gt; openEditModal(q) [openEditModal@148] | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && !isTrainer && !isResultsOnly · Shown unless loading · Shown unless filteredQuestions.length === 0 · Shown when canManage |
| 404 | button | Delete | onClick () =&gt; handleDeleteQuestion(q.id) [handleDeleteQuestion@182] → /api/exams/questions/delete | Shown when viewLevel === 'exam_dashboard' · Shown when activeTab === 'questions' && !isTrainer && !isResultsOnly · Shown unless loading · Shown unless filteredQuestions.length === 0 · Shown when canManage |
| 470 | div | Question Details {{viewQuestionModal.question}} {{viewQuestionModal.optA}} {{viewQuestionModal.optB}} {{viewQuestionModal.optC}} {{viewQuestionModal.optD}} {{viewQuestionModal.explanation && ( &lt;div style={{ padding: '15px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid #0284c7', borderRadius: '8px', color: 'var(--a}} | onClick event =&gt; { if (event.target === event.currentTarget) setViewQuestionModal(null); } | Shown when viewQuestionModal |
| 474 | X | — | onClick () =&gt; setViewQuestionModal(null) | Shown when viewQuestionModal |
| 498 | div | {{isEditMode ? 'Edit Exam Question' : 'Add Exam Question'}} {{error && ( &lt;div className="alert alert-error" style={{ marginBottom: '1rem' }}&gt; &lt;WarningCircle size={20} /&gt; {error} &lt;/div&gt; )}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | Shown when isAddModalOpen |
| 505 | X | — | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 514 | form | Question ID Assigned Program {{subCoursesList.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}} Question Text Option A Option B Option C Option D Correct Answer Explanation (Optional) Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question')}} | onSubmit handleSubmit [handleSubmit@159] → /api/exams/questions/update, /api/exams/questions/add, /api/exams/questions, /api/exams/results, /api/courses | Shown when isAddModalOpen |
| 518 | input / text | id | Form field | Shown when isAddModalOpen |
| 522 | select | {{subCoursesList.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}} | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 530 | textarea | question | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 536 | input / text | optA | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 540 | input / text | optB | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 544 | input / text | optC | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 548 | input / text | optD | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 555 | select | Option A Option B Option C Option D | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 564 | input / text | explanation | onChange handleInputChange [handleInputChange@132] | Shown when isAddModalOpen |
| 569 | button / button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 570 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? 'Save Changes' : 'Save Question')}} | form submit handleSubmit [handleSubmit@159] → /api/exams/questions/update, /api/exams/questions/add, /api/exams/questions, /api/exams/results, /api/courses | Disabled when isSubmitting · Shown when isAddModalOpen |

### features/learning/TrainerLog.jsx

API paths referenced in this component: `/api/admin/trainer-logs`, `/api/admin/trainer-logs/add`, `/api/admin/trainer-logs/update`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 106 | button | Submit Daily Log | onClick () =&gt; setIsAddModalOpen(true) | Shown when isTrainer |
| 116 | select | {{uniqueMonths.map(m =&gt; &lt;option key={m} value={m}&gt;{m === 'All' ? 'All Months' : m}&lt;/option&gt;)}} | onChange e =&gt; setMonthFilter(e.target.value) | Shown when isSuperAdmin |
| 119 | select | {{uniqueCourses.map(c =&gt; &lt;option key={c} value={c}&gt;{c === 'All' ? 'All Courses' : c}&lt;/option&gt;)}} | onChange e =&gt; setCourseFilter(e.target.value) | Shown when isSuperAdmin |
| 199 | button | Update | onClick () =&gt; { setSelectedLog(log); setTlForm({ resignations: log.resignations, vacancy: log.vacancy, tuv: log.tuv, mockTest: log.mockTest }); setIsEditModalOpen(true); } | Shown unless loading · Shown unless filteredLogs.length === 0 · Shown when isTL \|\| isSuperAdmin · Shown when isTL |
| 218 | div | Submit Daily Log | onClick event =&gt; { if (event.target === event.currentTarget) setIsAddModalOpen(false); } | Shown when isAddModalOpen |
| 222 | X | — | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 224 | form | Total Students Present in Lab Absentees Any Feedbacks / Remarks Cancel {{isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Submit Log'}} | onSubmit handleAddSubmit [handleAddSubmit@47] → /api/admin/trainer-logs/add, /api/admin/trainer-logs | Shown when isAddModalOpen |
| 226 | input / number | — | onChange e =&gt; setAddForm({...addForm, studentCount: e.target.value}) | Shown when isAddModalOpen |
| 227 | input / number | — | onChange e =&gt; setAddForm({...addForm, present: e.target.value}) | Shown when isAddModalOpen |
| 228 | input / number | — | onChange e =&gt; setAddForm({...addForm, absentees: e.target.value}) | Shown when isAddModalOpen |
| 232 | textarea | — | onChange e =&gt; setAddForm({...addForm, feedbacks: e.target.value}) | Shown when isAddModalOpen |
| 235 | button / button | Cancel | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 236 | button / submit | {{isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Submit Log'}} | form submit handleAddSubmit [handleAddSubmit@47] → /api/admin/trainer-logs/add, /api/admin/trainer-logs | Disabled when isSubmitting · Shown when isAddModalOpen |
| 244 | div | Update TL Records | onClick event =&gt; { if (event.target === event.currentTarget) setIsEditModalOpen(false); } | Shown when isEditModalOpen |
| 248 | X | — | onClick () =&gt; setIsEditModalOpen(false) | Shown when isEditModalOpen |
| 250 | form | Staff Resignations Trainer Vacancy TUV Registration Mock Test Conducted Cancel {{isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Save TL Details'}} | onSubmit handleTlSubmit [handleTlSubmit@63] → /api/admin/trainer-logs/update, /api/admin/trainer-logs | Shown when isEditModalOpen |
| 252 | input / text | — | onChange e =&gt; setTlForm({...tlForm, resignations: e.target.value}) | Shown when isEditModalOpen |
| 253 | input / text | — | onChange e =&gt; setTlForm({...tlForm, vacancy: e.target.value}) | Shown when isEditModalOpen |
| 256 | input / text | — | onChange e =&gt; setTlForm({...tlForm, tuv: e.target.value}) | Shown when isEditModalOpen |
| 257 | input / text | — | onChange e =&gt; setTlForm({...tlForm, mockTest: e.target.value}) | Shown when isEditModalOpen |
| 260 | button / button | Cancel | onClick () =&gt; setIsEditModalOpen(false) | Shown when isEditModalOpen |
| 261 | button / submit | {{isSubmitting ? &lt;CircleNotch className="ph-spin"/&gt; : 'Save TL Details'}} | form submit handleTlSubmit [handleTlSubmit@63] → /api/admin/trainer-logs/update, /api/admin/trainer-logs | Disabled when isSubmitting · Shown when isEditModalOpen |

### features/learning/TrainerPortalShell.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 55 | button / button | Sign out | onClick logout [logout@38] | — |
| 62 | button / button | Scroll tools left | onClick () =&gt; sliderRef.current?.scrollBy({ left: -360, behavior: 'smooth' }) | — |
| 62 | button / button | Scroll tools right | onClick () =&gt; sliderRef.current?.scrollBy({ left: 360, behavior: 'smooth' }) | — |
| 69 | button / button | {{tab.name}} {{String(index + 1).padStart(2, '0')}} | onClick () =&gt; navigate(tab.path) | — |

### features/media/MediaCategories.jsx

API paths referenced in this component: `/api/design/tasks`, `/api/design/category`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 62 | button | Add Category | onClick () =&gt; setIsModalOpen(true) | — |
| 72 | button / button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } [fetchData@19] → /api/design/tasks | Shown unless loading · Shown when error |
| 94 | div | New Design Type {{submitting ? 'Saving...' : 'Save Category'}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 98 | X | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 100 | form | Master Category Placement Social Media Event Campus Activity Company / Client Other Specific Design Type Name {{submitting ? 'Saving...' : 'Save Category'}} | onSubmit handleAddCategory [handleAddCategory@36] → /api/design/category, /api/design/tasks | Shown when isModalOpen |
| 103 | select | Placement Social Media Event Campus Activity Company / Client Other | onChange e =&gt; setForm({...form, category: e.target.value}) | Shown when isModalOpen |
| 114 | input / text | e.g., Instagram Reel, Workshop Poster... | onChange e =&gt; setForm({...form, designType: e.target.value}) | Shown when isModalOpen |
| 116 | button / submit | {{submitting ? 'Saving...' : 'Save Category'}} | form submit handleAddCategory [handleAddCategory@36] → /api/design/category, /api/design/tasks | Disabled when submitting · Shown when isModalOpen |

### features/media/MediaFiles.jsx

API paths referenced in this component: `/api/design/tasks`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 43 | button / button | Retry | onClick () =&gt; window.location.reload() | Shown unless loading · Shown when error |
| 78 | a | Preview File | Open f.link | Shown unless loading · Shown unless error |

### features/media/MediaLogs.jsx

API paths referenced in this component: `/api/design/tasks`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 38 | button / button | Retry | onClick () =&gt; window.location.reload() | Shown unless loading · Shown when error |

### features/media/MediaPortalShell.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 57 | button / button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | Shown when mobileNavOpen |
| 62 | button / button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | — |
| 76 | NavLink | {{label}} | Open to | — |
| 85 | button / button | Main portal | onClick () =&gt; navigate(isAdmin ? '/dashboard' : '/career-hub') | — |
| 86 | button / button | Sign out | onClick signOut [signOut@51] | — |
| 92 | button / button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |

### features/media/MediaPreview.jsx

API paths referenced in this component: `/api/design/tasks`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 54 | button / button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } [fetchData@15] → /api/design/tasks | Shown unless loading · Shown when error |
| 89 | a | View Original File | Open t.session2File | Shown unless loading · Shown unless error · Shown unless completedTasks.length === 0 |

### features/media/MediaSettings.jsx

API paths referenced in this component: `/api/design/tasks`, `/api/design/sync-existing`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 52 | button / button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } [fetchData@17] → /api/design/tasks | Shown unless loading · Shown when error |
| 63 | button | {{syncing ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;ArrowsClockwise size={20} weight="bold" /&gt;}} {{syncing ? 'Scanning Placement Database...' : 'Run Full Legacy Sync'}} | onClick handleSyncExisting [handleSyncExisting@34] → /api/design/sync-existing, /api/design/tasks | Disabled when syncing · Shown unless loading · Shown unless error |

### features/media/MediaSocial.jsx

API paths referenced in this component: `/api/design/tasks`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 46 | button / button | Retry | onClick () =&gt; window.location.reload() | Shown unless loading · Shown when error |
| 72 | a | View Live Post | Open s.link | Shown unless loading · Shown unless error · Shown when s.link |

### features/media/MediaTasks.jsx

API paths referenced in this component: `/api/design/tasks`, `/api/design/upload`, `/api/design/task`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 111 | button | Active Board | onClick () =&gt; setActiveTaskTab('Pending') | — |
| 112 | button | Archived | onClick () =&gt; setActiveTaskTab('Completed') | — |
| 114 | button | Create Custom Task | onClick () =&gt; setIsNewTaskOpen(true) | — |
| 126 | button / button | Retry | onClick () =&gt; { setLoading(true); fetchTasks(); } [fetchTasks@31] → /api/design/tasks | Shown unless loading · Shown when loadError |
| 135 | div | {{task.profilePhoto ? &lt;img src={getDriveImage(task.profilePhoto)} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /&gt; : &lt;div style={{ width: '100}} {{task.studentName \|\| 'General Event'}} {{task.designType}} {{task.company \|\| 'N/A'}} {{task.position && &lt;div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px', color: 'var(--text-muted)', fontSize: '0.85rem' }}&gt;&lt;User size={16}} {{task.branch && &lt;div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)', fontSize: '0.85rem' }}&gt;&lt;MapPin size={16} /&gt; &lt;span style={{ co}} {{String(task.status \|\| 'Pending').toUpperCase()}} Workspace | onClick () =&gt; { setSelectedTask(task); setSessionForm({ sessionLevel: task.session1File ? 'Session 2' : 'Session 1', status: task.session1File ? 'Review' : 'In Progress', file: null }); setNotice(null); setIsWorkspaceOpen(true); } | Shown unless loading · Shown unless loadError · Shown unless displayTasks.length === 0 |
| 162 | div | Create Custom Task {{uploading ? 'Creating Task...' : 'Push to Queue'}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsNewTaskOpen(false); } | Shown when isNewTaskOpen |
| 166 | X | — | onClick () =&gt; setIsNewTaskOpen(false) | Shown when isNewTaskOpen |
| 168 | form | Category Specific Design Type {{categories.filter(c =&gt; c.category === newTaskForm.designCategory).map((c, i) =&gt; ( &lt;option key={i} value={c.designType}&gt;{c.designType}&lt;/option&gt; ))}} Subject / Event Name Company / Branch (Optional) Design Brief / Remarks {{uploading ? 'Creating Task...' : 'Push to Queue'}} | onSubmit handleCreateTask [handleCreateTask@77] → /api/design/task, /api/design/tasks | Shown when isNewTaskOpen |
| 172 | select | Social Media Event Campus Activity Company / Client Other | onChange e =&gt; setNewTaskForm({...newTaskForm, designCategory: e.target.value}) | Shown when isNewTaskOpen |
| 182 | select | Select Type... {{categories.filter(c =&gt; c.category === newTaskForm.designCategory).map((c, i) =&gt; ( &lt;option key={i} value={c.designType}&gt;{c.designType}&lt;/option&gt; ))}} Custom Graphic (Type below) | onChange e =&gt; setNewTaskForm({...newTaskForm, designType: e.target.value}) | Shown when isNewTaskOpen |
| 195 | input / text | e.g., Talentino Workshop | onChange e =&gt; setNewTaskForm({...newTaskForm, studentName: e.target.value}) | Shown when isNewTaskOpen |
| 199 | input / text | e.g., IPCS Bangalore | onChange e =&gt; setNewTaskForm({...newTaskForm, company: e.target.value}) | Shown when isNewTaskOpen |
| 205 | textarea | Provide specific instructions for the designer... | onChange e =&gt; setNewTaskForm({...newTaskForm, remarks: e.target.value}) | Shown when isNewTaskOpen |
| 208 | button / submit | {{uploading ? 'Creating Task...' : 'Push to Queue'}} | form submit handleCreateTask [handleCreateTask@77] → /api/design/task, /api/design/tasks | Disabled when uploading · Shown when isNewTaskOpen |
| 218 | div | — | onClick event =&gt; { if (event.target === event.currentTarget) setIsWorkspaceOpen(false); } | Shown when isWorkspaceOpen && selectedTask |
| 226 | button | — | onClick () =&gt; setIsWorkspaceOpen(false) | Shown when isWorkspaceOpen && selectedTask |
| 238 | a | Get Raw Photo | Open selectedTask.profilePhoto | Shown when isWorkspaceOpen && selectedTask · Shown when selectedTask.profilePhoto |
| 256 | form | {{[['Session 1', selectedTask.session1Status, selectedTask.session1File], ['Session 2', selectedTask.session2Status, selectedTask.session2File]].map(([name, status, link]) }} Update Target Task Status {{sessionForm.sessionLevel === 'Session 2' && &lt;option value="Completed"&gt;Completed (Final approved) ✅&lt;/option&gt;}} Images, video, or PDF · maximum 50 MB {{uploading ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : &lt;&gt;&lt;UploadSimple size={22} weight="bold" /&gt; Publish to Drive Repository&lt;/&gt;}} | onSubmit handleUpload [handleUpload@48] → /api/design/upload, /api/design/tasks | Shown when isWorkspaceOpen && selectedTask |
| 262 | a | Open latest file | Open link | Shown when isWorkspaceOpen && selectedTask · Shown when link |
| 268 | select | Session 1 (Draft/Review) Session 2 (Final Version) | onChange (e) =&gt; setSessionForm({...sessionForm, sessionLevel: e.target.value, status: 'Review', file: null}) | Shown when isWorkspaceOpen && selectedTask |
| 275 | select | In Progress (Working) Ready for Review {{sessionForm.sessionLevel === 'Session 2' && &lt;option value="Completed"&gt;Completed (Final approved) ✅&lt;/option&gt;}} | onChange (e) =&gt; setSessionForm({...sessionForm, status: e.target.value}) | Shown when isWorkspaceOpen && selectedTask |
| 282 | input / file | — | onChange (e) =&gt; setSessionForm({...sessionForm, file: e.target.files[0]}) | Shown when isWorkspaceOpen && selectedTask |
| 283 | button / submit | {{uploading ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : &lt;&gt;&lt;UploadSimple size={22} weight="bold" /&gt; Publish to Drive Repository&lt;/&gt;}} | form submit handleUpload [handleUpload@48] → /api/design/upload, /api/design/tasks | Disabled when uploading · Shown when isWorkspaceOpen && selectedTask |

### features/placements/Branches.jsx

API paths referenced in this component: `/api/admin/branches`, `/api/admin/branches/update`, `/api/admin/branches/add`, `/api/admin/branches/delete`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 108 | button | Add New Branch | onClick openAddModal [openAddModal@48] | — |
| 148 | button | Edit | onClick () =&gt; openEditModal(b) [openEditModal@55] | Shown unless loading · Shown unless branches.length === 0 |
| 151 | button | Delete Branch | onClick () =&gt; handleDelete(b.branch) [handleDelete@83] → /api/admin/branches/delete | Shown unless loading · Shown unless branches.length === 0 |
| 165 | div | {{isEditMode ? 'Edit Branch' : 'Add Official Branch'}} Changes here will immediately update the Google Sheets database and impact dropdown menus portal-wide. | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 169 | X | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 177 | form | Index Number (Auto-Generated) Region / State * Branch Name * Branch email (used for Corporate Training assignments) Latitude Longitude Cancel {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? &lt;&gt;&lt;FloppyDisk size={18} weight="bold"/&gt; Save Updates&lt;/&gt; : 'Register Branch')}} | onSubmit handleSubmit [handleSubmit@61] → /api/admin/branches/update, /api/admin/branches/add, /api/admin/branches | Shown when isModalOpen |
| 180 | input / text | — | onChange e =&gt; setFormData({...formData, no: e.target.value}) | Shown when isModalOpen |
| 185 | input / text | e.g. Kerala, Tamil Nadu | onChange e =&gt; setFormData({...formData, region: e.target.value}) | Shown when isModalOpen |
| 190 | input / text | e.g. Calicut | onChange e =&gt; setFormData({...formData, branch: e.target.value}) | Shown when isModalOpen |
| 195 | input / email | e.g. calicut@ipcsglobal.com | onChange e =&gt; setFormData({...formData, email: e.target.value}) | Shown when isModalOpen |
| 199 | input / number | e.g. 8.5241 | onChange e =&gt; setFormData({ ...formData, latitude: e.target.value }) | Shown when isModalOpen |
| 200 | input / number | e.g. 76.9366 | onChange e =&gt; setFormData({ ...formData, longitude: e.target.value }) | Shown when isModalOpen |
| 204 | button / button | Cancel | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 205 | button / submit | {{isSubmitting ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : (isEditMode ? &lt;&gt;&lt;FloppyDisk size={18} weight="bold"/&gt; Save Updates&lt;/&gt; : 'Register Branch')}} | form submit handleSubmit [handleSubmit@61] → /api/admin/branches/update, /api/admin/branches/add, /api/admin/branches | Disabled when isSubmitting · Shown when isModalOpen |

### features/placements/CareerHub.jsx

API paths referenced in this component: `/api/career-hub`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 76 | input | Search industry updates | onChange event =&gt; setSearch(event.target.value) | — |
| 77 | button / button | Refresh | onClick loadFeed | Disabled when loading |
| 81 | button / button | For you | onClick () =&gt; setActiveCategory('all') | — |
| 82 | button / button | Saved · {{saved.length}} | onClick () =&gt; setActiveCategory('saved') | — |
| 83 | button / button | {{category.label}} | onClick () =&gt; setActiveCategory(category.key) | — |
| 86 | button / button | Try again | onClick loadFeed | Shown when error |
| 93 | button / button | saved.includes(item.id) ? 'Remove saved article' : 'Save article' | onClick () =&gt; toggleSaved(item) [toggleSaved@52] | Shown unless loading && !items.length · Shown unless !visibleItems.length |
| 93 | a | Read source | Open item.link | Shown unless loading && !items.length · Shown unless !visibleItems.length |

### features/placements/Clients.jsx

API paths referenced in this component: `/api/tpo/clients`, `/api/tpo/clients/add`, `/api/tpo/clients/update`, `/api/tpo/clients/request-mou`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 30 | img | Logo | onError () =&gt; setImgErr(true) | Shown unless !logoUrl \|\| imgErr |
| 258 | button | Add Partner | onClick () =&gt; setIsAddModalOpen(true) | Shown when canManageClients |
| 267 | button | Force App Reset (If stuck) | onClick () =&gt; { localStorage.clear(); window.location.href='/'; } | Shown when loading |
| 290 | button | All MOUs ( {{totalPartners}} ) | onClick () =&gt; setActiveTab('All') | — |
| 291 | button | Signed ( {{totalSigned}} ) | onClick () =&gt; setActiveTab('Signed') | — |
| 292 | button | Pending ( {{totalPending}} ) | onClick () =&gt; setActiveTab('Pending') | — |
| 296 | input / text | Search company name... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 300 | select | Filter clients by course | onChange event =&gt; setCourseFilter(event.target.value) | Shown when isSuperAdmin |
| 303 | select | Filter clients by department | onChange event =&gt; setDepartmentFilter(event.target.value) | Shown when isSuperAdmin |
| 326 | button | Open Signed MOU | onClick () =&gt; c.mouLink && window.open(c.mouLink, '_blank') | Shown unless loading · Shown unless filteredClients.length === 0 · Shown when isSigned |
| 358 | button | Open Signed MOU | onClick () =&gt; c.mouLink && window.open(c.mouLink, '_blank') | Shown unless loading · Shown unless filteredClients.length === 0 · Shown when isSigned |
| 365 | button | Edit | onClick () =&gt; openEditModal(c) [openEditModal@158] | Shown unless loading · Shown unless filteredClients.length === 0 · Shown unless isSigned · Shown when canManageClients |
| 368 | button / button | {{sendingRequest === String(c.rowNumber) ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={18} /&gt; Sending…&lt;/&gt; : c.mailStatus === 'Request Queued' ? &lt;&gt;&lt;Clock size={18} /&gt; Queued&lt;/&gt;}} | onClick () =&gt; sendRequest(c) [sendRequest@189] → /api/tpo/clients/request-mou | Disabled when sendingRequest === String(c.rowNumber) \|\| c.mailStatus === 'Request Queued' · Shown unless loading · Shown unless filteredClients.length === 0 · Shown unless isSigned · Shown when canManageClients |
| 387 | div | {{savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;Buildings size={20} weight="bold"/&gt; Register Partner&lt;/&gt;}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsAddModalOpen(false); } | Shown when isAddModalOpen |
| 394 | button | — | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen |
| 398 | input / text | e.g. Google India | onChange e=&gt;setAddForm({...addForm, companyName: e.target.value}) | Shown when isAddModalOpen |
| 400 | input / text | HR Manager Name | onChange e=&gt;setAddForm({...addForm, contactPerson: e.target.value}) | Shown when isAddModalOpen |
| 401 | input / text | +91 XXXXX XXXXX | onChange e=&gt;setAddForm({...addForm, phone: e.target.value}) | Shown when isAddModalOpen |
| 403 | input / email | hr@company.com | onChange e=&gt;setAddForm({...addForm, email: e.target.value}) | Shown when isAddModalOpen |
| 404 | input / text | e.g. Bangalore, Karnataka | onChange e=&gt;setAddForm({...addForm, location: e.target.value}) | Shown when isAddModalOpen |
| 405 | input / url | https://... | onChange e=&gt;setAddForm({...addForm, website: e.target.value}) | Shown when isAddModalOpen |
| 408 | input / file | — | onChange e=&gt;setAddForm({...addForm, logoFile: e.target.files[0]}) | Shown when isAddModalOpen |
| 412 | button | {{savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;Buildings size={20} weight="bold"/&gt; Register Partner&lt;/&gt;}} | onClick submitAddClient [submitAddClient@130] → /api/tpo/clients/add | Disabled when savingStatus \|\| !addForm.companyName · Shown when isAddModalOpen |
| 421 | div | {{savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;FloppyDisk size={20} weight="bold"/&gt; Save Updates&lt;/&gt;}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsEditModalOpen(false); } | Shown when isEditModalOpen && selectedClient |
| 428 | button | — | onClick () =&gt; setIsEditModalOpen(false) | Shown when isEditModalOpen && selectedClient |
| 432 | input / text | — | onChange e=&gt;setEditForm({...editForm, companyName: e.target.value}) | Shown when isEditModalOpen && selectedClient |
| 433 | input / url | https://company.com | onChange e=&gt;setEditForm({...editForm, website: e.target.value}) | Shown when isEditModalOpen && selectedClient |
| 434 | input / text | — | onChange e=&gt;setEditForm({...editForm, location: e.target.value}) | Shown when isEditModalOpen && selectedClient |
| 435 | input / text | — | onChange e=&gt;setEditForm({...editForm, phone: e.target.value}) | Shown when isEditModalOpen && selectedClient |
| 436 | input / email | — | onChange e=&gt;setEditForm({...editForm, email: e.target.value}) | Shown when isEditModalOpen && selectedClient |
| 437 | input / text | — | onChange e=&gt;setEditForm({...editForm, contactPerson: e.target.value}) | Shown when isEditModalOpen && selectedClient |
| 440 | input / file | — | onChange e=&gt;setEditForm({...editForm, logoFile: e.target.files[0]}) | Shown when isEditModalOpen && selectedClient |
| 444 | button | {{savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;FloppyDisk size={20} weight="bold"/&gt; Save Updates&lt;/&gt;}} | onClick submitEdit [submitEdit@164] → /api/tpo/clients/update | Disabled when savingStatus · Shown when isEditModalOpen && selectedClient |

### features/placements/Dashboard.jsx

API paths referenced in this component: `/api/tpo/dashboard-stats`, `/api/tpo/reports`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 309 | button / button | Explore events → | onClick () =&gt; navigate('/events') | — |
| 310 | button / button | View profile | onClick () =&gt; navigate('/settings') | — |
| 314 | img | — | onError () =&gt; setAvatarFailed(true) | Shown when profilePhoto && !avatarFailed |
| 320 | button / button | Retry | onClick () =&gt; setDashboardReloadKey(value =&gt; value + 1) | Disabled when loading · Shown when dashboardError |
| 341 | div | International Placements {{loading ? &lt;CircleNotch className="ph-spin"/&gt; : stats.internationalPlacements}} Outside India · View records → | onClick () =&gt; navigate('/placed?international=1') · onKeyDown event =&gt; { if (event.key === 'Enter' \|\| event.key === ' ') { event.preventDefault(); navigate('/placed?international=1'); } } | — |
| 379 | button | View All | onClick ()=&gt;navigate('/placed') | — |
| 412 | button | — | onClick prevMonth [prevMonth@284] | — |
| 414 | button | — | onClick nextMonth [nextMonth@285] | — |
| 457 | button / button | Student Directory | onClick () =&gt; navigate('/students') | — |
| 458 | button / button | Open Vacancies | onClick () =&gt; navigate('/vacancies') | — |
| 459 | button / button | Upcoming Events | onClick () =&gt; navigate('/events') | — |
| 460 | button / button | Exam Centre | onClick () =&gt; navigate('/exams') | Shown when canViewExams |
| 461 | button / button | Study Materials | onClick () =&gt; navigate('/study-materials') | Shown when canViewStudyMaterials |
| 462 | button / button | Hiring Partners | onClick () =&gt; navigate('/clients') | Shown when canViewHiringPartners |
| 463 | button / button | Placement Drives | onClick () =&gt; navigate('/placement-drives') | Shown when canViewPlacementDrives |
| 464 | button / button | Placement Tracker | onClick () =&gt; navigate('/tracker') | Shown when showTracker |
| 465 | button / button | Talentino | onClick () =&gt; navigate('/talentino') | Shown when canViewTalentino |
| 466 | button / button | Reports | onClick () =&gt; navigate('/reports') | Shown when showReports |

### features/placements/DashboardCharts.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 31 | select | {{availableYears.map(year =&gt; &lt;option key={year} value={year}&gt;{year}&lt;/option&gt;)}} | onChange event =&gt; setSelectedYear(Number(event.target.value)) | — |

### features/placements/DeleteApprovals.jsx

API paths referenced in this component: `/api/tpo/delete-requests`, `/api/tpo/delete-requests/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 96 | button / button | {{item}} {{item === 'Pending' ? ` · ${pendingCount}` : ''}} | onClick () =&gt; setFilter(item) | — |
| 99 | button / button | Refresh | onClick loadRequests | Disabled when loading |
| 135 | button / button | Reject | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'reject' }); } | Disabled when Boolean(workingId) · Shown unless loading · Shown unless visibleRequests.length === 0 · Shown when isPending |
| 136 | button / button | {{workingId === request.requestId ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;CheckCircle size={17} /&gt;}} Approve & delete | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'approve' }); } | Disabled when Boolean(workingId) · Shown unless loading · Shown unless visibleRequests.length === 0 · Shown when isPending |
| 156 | PortalConfirmDialog | {{reviewDialog?.decision === 'approve' && &lt;div style={{ padding: 12, borderRadius: 10, border: '1px solid rgba(248,113,113,.3)', background: 'rgba(127,29,29,.18)', color: '}} {{reviewDialog?.decision === 'reject' && &lt;label style={{ display: 'grid', gap: 7, color: '#cbd5e1', fontSize: 13, fontWeight: 700 }}&gt;Reason for rejection&lt;textarea value={re}} | onCancel () =&gt; { setReviewDialog(null); setReviewNotes(''); } · onConfirm review [review@49] → /api/tpo/delete-requests/ | — |
| 169 | textarea | Explain why the request was rejected | onChange event =&gt; setReviewNotes(event.target.value) | Shown when reviewDialog?.decision === 'reject' |
| 171 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/Events.jsx

API paths referenced in this component: `/api/tpo/events`, `/api/tpo/branches`, `/api/tpo/events/add`, `/api/tpo/events/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 292 | button / button | `${cellDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}${dayEvents.length ? `, ${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}` : ''}` | onClick () =&gt; setSelectedDate(cellDate) | — |
| 304 | button / button | `View ${e.title}` | onClick () =&gt; setViewEventModal(e) | — |
| 374 | button | Add Event | onClick () =&gt; setIsModalOpen(true) | Shown when canManageEvents |
| 388 | select | Month | onChange event =&gt; changeCalendarMonth(event.target.value) [changeCalendarMonth@345] | — |
| 395 | select | Year | onChange event =&gt; changeCalendarYear(event.target.value) [changeCalendarYear@349] | — |
| 403 | button / button | Today | onClick goToToday [goToToday@353] | — |
| 405 | button / button | Previous month | onClick prevPeriod [prevPeriod@236] | — |
| 406 | button / button | Next month | onClick nextPeriod [nextPeriod@229] | — |
| 438 | button | Close Agenda | onClick () =&gt; setSelectedDate(null) | Shown when selectedDate |
| 451 | div | {{formatPortalTime(e.time, '09:00:00')}} {{e.title}} {{e.type}} {{e.course ? ` • ${e.course}` : ''}} {{String(e.status \|\| 'Scheduled').toLowerCase() !== 'scheduled' && &lt;span className={`event-status-pill ${String(e.status).toLowerCase() === 'cancelled' ? 'cancelled' : 'res}} {{e.time ? formatPortalTime(e.time) : 'All Day'}} {{e.location \|\| 'Online'}} {{e.tpo \|\| 'System'}} • {{e.branch === 'All Branches' ? 'Global' : e.branch}} | onClick () =&gt; setViewEventModal(e) | Shown when selectedDate · Shown unless selectedDayEvents.length === 0 |
| 484 | div | Add New Event Event Title {{newEvent.type === 'Talentino' && ( &lt;div className="form-group" style={{ marginBottom: '15px' }}&gt; &lt;label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3b8', m}} {{newEvent.type === 'Placement Drive' && ( &lt;div className="form-group" style={{ marginBottom: '15px' }}&gt; &lt;label style={{ display: 'block', fontSize: '0.8rem', color: '#94a3}} Eligible Branch {{!(newEvent.type === 'Talentino' && newEvent.attendanceMode === 'Online') && &lt;option value="All Branches"&gt;All Branches&lt;/option&gt;}} {{branchList.map((branchName, idx) =&gt; ( &lt;option key={idx} value={branchName}&gt;{branchName}&lt;/option&gt; ))}} Description {{newEvent.type === 'Placement Drive' && ( &lt;div className="form-group" style={{ marginBottom: '25px', background: 'rgba(56, 189, 248, 0.05)', padding: '15px', borderRadius:}} {{eventActionNotice?.type === 'error' && &lt;div role="alert" style={{ marginBottom: '16px', padding: '12px 14px', borderRadius: '10px', border: '1px solid rgba(248,113,113,.3}} Cancel {{isSaving ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : "Save Event"}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen |
| 488 | X | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 493 | input / text | e.g. Wipro Placement Drive | onChange e =&gt; setNewEvent({...newEvent, title: e.target.value}) | Shown when isModalOpen |
| 499 | DateInput | — | onChange e =&gt; setNewEvent({...newEvent, date: e.target.value}) | Shown when isModalOpen |
| 503 | input / time | — | onChange e =&gt; setNewEvent({...newEvent, time: e.target.value}) | Shown when isModalOpen |
| 510 | select | Placement Drive Talentino | onChange e =&gt; { const type = e.target.value; setNewEvent(current =&gt; ({ ...current, type, attendanceMode: 'Offline', course: type === 'Placement Drive' ? current.course : '', branch: type === 'Talentino' && /^all(?:\s+branches)?$/i.test(String(current.branch \|\| '').trim()) ? defaultTa | Shown when isModalOpen |
| 528 | input / text | newEvent.type === 'Talentino' && newEvent.attendanceMode === 'Online' ? 'Meeting link or online platform' : 'e.g. Bangalore Branch' | onChange e =&gt; setNewEvent({...newEvent, location: e.target.value}) | Shown when isModalOpen |
| 535 | select | Offline · existing branch attendance Online · student check-in for TPO review | onChange e =&gt; setNewEvent(current =&gt; ({ ...current, attendanceMode: e.target.value })) | Shown when isModalOpen · Shown when newEvent.type === 'Talentino' |
| 545 | select | Select a course {{MAIN_PLACEMENT_COURSES.map(course =&gt; &lt;option key={course} value={course}&gt;{course}&lt;/option&gt;)}} | onChange e =&gt; setNewEvent({ ...newEvent, course: e.target.value }) | Shown when isModalOpen · Shown when newEvent.type === 'Placement Drive' |
| 554 | select | {{!(newEvent.type === 'Talentino' && newEvent.attendanceMode === 'Online') && &lt;option value="All Branches"&gt;All Branches&lt;/option&gt;}} {{branchList.map((branchName, idx) =&gt; ( &lt;option key={idx} value={branchName}&gt;{branchName}&lt;/option&gt; ))}} | onChange e =&gt; setNewEvent({...newEvent, branch: e.target.value}) | Shown when isModalOpen |
| 564 | textarea | Add instructions or meeting links... | onChange e =&gt; setNewEvent({...newEvent, description: e.target.value}) | Shown when isModalOpen |
| 570 | input / file | — | onChange e =&gt; setPosterFile(e.target.files[0]) | Shown when isModalOpen · Shown when newEvent.type === 'Placement Drive' |
| 577 | button | Cancel | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen |
| 578 | button | {{isSaving ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : "Save Event"}} | onClick handleSaveEvent [handleSaveEvent@134] → /api/tpo/events/add, /api/tpo/events | Disabled when isSaving · Shown when isModalOpen |
| 589 | div | {{viewEventModal.eventId && &lt;div style={{ color: 'var(--accent-primary)', fontSize: '0.85rem', fontWeight: 'bold' }}&gt;Event ID: {String(viewEventModal.eventId)}&lt;/div&gt;}} {{viewEventModal.course && &lt;div style={{ background: '#1e293b', padding: '15px', borderRadius: '12px' }}&gt; &lt;div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform:}} {{viewEventModal.description && ( &lt;div style={{ background: 'rgba(255,255,255,0.02)', padding: '20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)', mar}} {{viewEventModal.poster && viewEventModal.poster !== 'N/A' && ( &lt;div style={{ marginTop: '20px' }}&gt; &lt;div style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'upp}} {{viewEventModal.statusReason && &lt;div style={{ marginTop: '16px', padding: '12px 14px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(148,163,184,.15)', bor}} {{eventActionNotice && &lt;div role={eventActionNotice.type === 'error' ? 'alert' : 'status'} style={{ marginTop: '16px', padding: '12px 14px', borderRadius: '10px', border: `}} {{canManageEvents && String(viewEventModal.status \|\| '').toLowerCase() !== 'cancelled' && &lt;div className="event-action-row"&gt; &lt;button type="button" onClick={() =&gt; startEvent}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setViewEventModal(null); } | Shown when viewEventModal |
| 601 | button | Close | onClick () =&gt; setViewEventModal(null) | Shown when viewEventModal |
| 638 | button | View Full Event Poster | onClick () =&gt; window.open(viewEventModal.poster, '_blank') | Shown when viewEventModal · Shown when viewEventModal.poster && viewEventModal.poster !== 'N/A' |
| 649 | button / button | Reschedule Event | onClick () =&gt; startEventAction('reschedule') [startEventAction@176] | Disabled when isUpdatingEvent · Shown when viewEventModal · Shown when canManageEvents && String(viewEventModal.status \|\| '').toLowerCase() !== 'cancelled' |
| 650 | button / button | Cancel Event | onClick () =&gt; startEventAction('cancel') [startEventAction@176] | Disabled when isUpdatingEvent · Shown when viewEventModal · Shown when canManageEvents && String(viewEventModal.status \|\| '').toLowerCase() !== 'cancelled' |
| 658 | div | {{eventActionForm.action === 'reschedule' && &lt;div className="event-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px', margi}} {{eventActionForm.action === 'cancel' ? 'Reason for cancellation (optional)' : 'Message for recipients (optional)'}} The notice will be sent to the recipients assigned to this event type and branch. {{eventActionNotice && &lt;div role={eventActionNotice.type === 'error' ? 'alert' : 'status'} style={{ marginTop: '12px', padding: '11px 12px', borderRadius: '9px', border: `1}} Back {{isUpdatingEvent ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : eventActionForm.action === 'cancel' ? 'Cancel Event & Notify' : 'Save New Schedule & Notify'}} | onClick event =&gt; { if (event.target === event.currentTarget && !isUpdatingEvent) setEventActionForm(null); } | Shown when eventActionForm && viewEventModal |
| 666 | button / button | Close | onClick () =&gt; !isUpdatingEvent && setEventActionForm(null) | Shown when eventActionForm && viewEventModal |
| 670 | DateInput | — | onChange event =&gt; setEventActionForm(previous =&gt; ({ ...previous, newDate: event.target.value })) | Shown when eventActionForm && viewEventModal · Shown when eventActionForm.action === 'reschedule' |
| 671 | input / time | — | onChange event =&gt; setEventActionForm(previous =&gt; ({ ...previous, time: event.target.value })) | Shown when eventActionForm && viewEventModal · Shown when eventActionForm.action === 'reschedule' |
| 675 | textarea | eventActionForm.action === 'cancel' ? 'Add a short explanation for the cancellation…' : 'Add any instructions or context for the revised schedule…' | onChange event =&gt; setEventActionForm(previous =&gt; ({ ...previous, reason: event.target.value })) | Shown when eventActionForm && viewEventModal |
| 679 | button / button | Back | onClick () =&gt; setEventActionForm(null) | Disabled when isUpdatingEvent · Shown when eventActionForm && viewEventModal |
| 680 | button / button | {{isUpdatingEvent ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : eventActionForm.action === 'cancel' ? 'Cancel Event & Notify' : 'Save New Schedule & Notify'}} | onClick submitEventAction [submitEventAction@191] → /api/tpo/events/ | Disabled when isUpdatingEvent · Shown when eventActionForm && viewEventModal |

### features/placements/Issues.jsx

API paths referenced in this component: `/api/tpo/issues`, `/api/tpo/issues/update`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 138 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | Shown when dataMeta |
| 156 | button / button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | Shown unless loading · Shown when loadError |
| 167 | div | {{pendingCount &gt; 0 && ( &lt;div className="pending-indicator"&gt; {pendingCount} Pending &lt;/div&gt; )}} {{branch}} {{branchData[branch].total}} Total Issues | onClick () =&gt; setSelectedBranch(branch) | Shown unless loading · Shown unless loadError · Shown unless branchList.length === 0 |
| 275 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | — |
| 286 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | Shown when dataMeta |
| 287 | button / button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | Disabled when loading · Shown when loadError |
| 331 | select | Pending Resolved | onChange (e) =&gt; handleEditChange(issue.rowNumber, 'status', e.target.value) [handleEditChange@63] | Shown unless loadError · Shown unless activeIssues.length === 0 |
| 343 | input / text | Add resolution notes... | onChange (e) =&gt; handleEditChange(issue.rowNumber, 'remarks', e.target.value) [handleEditChange@63] | Shown unless loadError · Shown unless activeIssues.length === 0 |
| 354 | button | {{btnStatus === 'saving' ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : btnStatus === 'success' ? &lt;CheckCircle size={18} weight="bold" /&gt; : btnStatus === 'error' ? &lt;Warn}} | onClick () =&gt; saveIssue(issue) [saveIssue@70] → /api/tpo/issues/update | Disabled when btnStatus === 'saving' · Shown unless loadError · Shown unless activeIssues.length === 0 |

### features/placements/JobTracker.jsx

API paths referenced in this component: `/api/tpo/applications`, `/api/tpo/drives`, `/api/tpo/interview-recipients`, `/api/tpo/applications/update`, `/api/tpo/drives/update`, `/api/tpo/applications/direct-interview`, `/api/tpo/applications/email-student`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 321 | button / button | Add a manual interview | onClick openDirectInterview [openDirectInterview@283] | — |
| 335 | button / button | Refresh placement records | onClick () =&gt; void reloadRecords() | Disabled when refreshing |
| 335 | input | Find student, company, role, or ID | onChange event =&gt; setQuery(event.target.value) | — |
| 335 | input / month | Filter by month | onChange event =&gt; setMonth(event.target.value) | — |
| 338 | button / button | {{item.label}} {{count}} | onClick () =&gt; { setDivision(item.id); setFilter('All records'); } | — |
| 340 | button / button | {{label}} {{getFilterCount(label)}} | onClick () =&gt; setFilter(label) | — |
| 341 | button / button | Dismiss message | onClick () =&gt; setNotice(null) | Shown when notice |
| 342 | button / button | Retry | onClick () =&gt; { setLoading(true); reloadRecords().finally(() =&gt; setLoading(false)); } | Shown when loadError |
| 346 | button / button | `${collapsedGroups[group.key] ? 'Show' : 'Hide'} ${group.company} candidates` | onClick () =&gt; setCollapsedGroups(current =&gt; ({ ...current, [group.key]: !current[group.key] })) | Shown unless loading · Shown unless visibleGroups.length === 0 |
| 354 | a | Chat | Open `https://wa.me/91${String(record.phone).replace(/\D/g, '')}` | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 · Shown when record.phone |
| 354 | a | Email | Open `mailto:${record.email}` | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 · Shown when record.email |
| 354 | a | Resume | Open getDrivePdf(record.resume) | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 · Shown when record.resume |
| 355 | button / button | {{record.interviewDate ? prettyDate(record.interviewDate) : 'Interview details missing'}} {{record.interviewTime ? ` · ${formatPortalTime(record.interviewTime)}` : ''}} | onClick () =&gt; setDetailsRecord(record) | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 · Shown when isInterview(record.status) |
| 356 | select | `Update status for ${record.name}` | onChange event =&gt; { const next = event.target.value; setEdit(record, 'status', next); if (isInterview(next)) openSchedule(record, next); } [setEdit@218, isInterview@47, openSchedule@268] → /api/tpo/interview-recipients | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 356 | button / button | Timeline | onClick () =&gt; setDetailsRecord(record) | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 356 | textarea | `Remarks for ${record.name}` | onChange event =&gt; setEdit(record, 'remarks', event.target.value) [setEdit@218] | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 357 | a | Call | Open callHref(record.phone) | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 · Shown when record.phone |
| 357 | button / button | {{isInterview(record.status) ? 'Reschedule' : 'Schedule'}} | onClick () =&gt; openSchedule(record) [openSchedule@268] → /api/tpo/interview-recipients | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 357 | button / button | Email | onClick () =&gt; openEmail(record) [openEmail@298] | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 357 | button / button | {{busy ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;FloppyDisk size={16} /&gt;}} {{busy ? 'Saving' : 'Save'}} | onClick () =&gt; saveRecord(record) [saveRecord@232] → /api/tpo/applications/update, /api/tpo/drives/update | Disabled when busy · Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 357 | button / button | Details | onClick () =&gt; setDetailsRecord(record) | Shown unless loading · Shown unless visibleGroups.length === 0 · Shown when !collapsedGroups[group.key] · Shown unless group.records.length === 0 |
| 366 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPrompt(null) · onChoose choice =&gt; { const pending = internationalPrompt; setInternationalPrompt(null); if (pending) void saveRecord(pending.record, { ...pending.extra, isInternationalPlacement: choice }); } [saveRecord@232] → /api/tpo/applications/update, /api/tpo/drives/update | — |
| 378 | motion.div | Interview date Interview time Venue or online meeting link CC recipients Choose the branch staff and administrators who should receive the interview invitation. {{interviewCcLoading ? &lt;small&gt;Loading branch contacts…&lt;/small&gt; : interviewCcOptions.length ? &lt;div&gt;{interviewCcOptions.map(option =&gt; &lt;label key={option.email}&gt;&lt;input type="c}} Cancel {{saving[interviewTarget.record.recordKey] ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Save & send invitation | onMouseDown event =&gt; { if (event.currentTarget === event.target) closeSchedule(); } [closeSchedule@279] | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 378 | motion.form | INTERVIEW COORDINATION {{isInterview(interviewTarget.previousStatus) ? 'Update interview' : 'Schedule interview'}} {{interviewTarget.record.name}} · {{interviewTarget.record.company}} Interview date Interview time Venue or online meeting link CC recipients Choose the branch staff and administrators who should receive the interview invitation. {{interviewCcLoading ? &lt;small&gt;Loading branch contacts…&lt;/small&gt; : interviewCcOptions.length ? &lt;div&gt;{interviewCcOptions.map(option =&gt; &lt;label key={option.email}&gt;&lt;input type="c}} Cancel {{saving[interviewTarget.record.recordKey] ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Save & send invitation | onSubmit event =&gt; { event.preventDefault(); if (!interviewTarget.interviewDate \|\| !interviewTarget.interviewTime \|\| !interviewTarget.interviewVenue.trim()) return; saveRecord(interviewTarget.record, { status: 'Interview Scheduled', interviewDate: interviewTarget.interviewDate, interv [saveRecord@232] → /api/tpo/applications/update, /api/tpo/drives/update | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 379 | button / button | Close | onClick closeSchedule [closeSchedule@279] | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 380 | DateInput | — | onChange event =&gt; setInterviewTarget({ ...interviewTarget, interviewDate: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 380 | input / time | — | onChange event =&gt; setInterviewTarget({ ...interviewTarget, interviewTime: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 380 | input | Branch address or meeting link | onChange event =&gt; setInterviewTarget({ ...interviewTarget, interviewVenue: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 381 | input / checkbox | — | onChange event =&gt; setInterviewTarget(current =&gt; ({ ...current, selectedCcEmails: event.target.checked ? [...current.selectedCcEmails, option.email] : current.selectedCcEmails.filter(email =&gt; email !== option.email) })) | Shown when typeof document !== 'undefined' · Shown when interviewTarget · Shown unless interviewCcLoading · Shown when interviewCcOptions.length |
| 382 | button / button | Cancel | onClick closeSchedule [closeSchedule@279] | Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 382 | button / submit | {{saving[interviewTarget.record.recordKey] ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Save & send invitation | Submit enclosing form | Disabled when Boolean(saving[interviewTarget.record.recordKey]) · Shown when typeof document !== 'undefined' · Shown when interviewTarget |
| 385 | motion.div | Candidate name Candidate email Phone Roll number Branch Course Resume link Company Position Interview date Interview time Venue or online meeting link {{directCcLoading ? &lt;small&gt;Loading branch contacts…&lt;/small&gt; : directCcOptions.length ? &lt;div&gt;{directCcOptions.map(option =&gt; &lt;label key={option.email}&gt;&lt;input type="checkbox" }} Remarks Cancel {{directSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Add manual record & send invitation | onMouseDown event =&gt; { if (event.currentTarget === event.target && !directSaving) setDirectOpen(false); } | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 385 | motion.form | MANUAL ADD Add a manual interview record This creates a manually entered interview referral. It appears only in the Manual Add section and is saved with a Manual Add source label. Candidate name Candidate email Used for interview invitation Phone Optional Roll number Optional Branch Enter the student's branch to see its CC options Course Optional Resume link Optional Company Position Interview date Interview time Venue or online meeting link CC recipients Select who should receive this interview invitation. {{directCcLoading ? &lt;small&gt;Loading branch contacts…&lt;/small&gt; : directCcOptions.length ? &lt;div&gt;{directCcOptions.map(option =&gt; &lt;label key={option.email}&gt;&lt;input type="checkbox" }} Remarks Cancel {{directSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Add manual record & send invitation | onSubmit submitDirectInterview [submitDirectInterview@284] → /api/tpo/applications/direct-interview | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 386 | button / button | Close | onClick () =&gt; !directSaving && setDirectOpen(false) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 388 | input | Full name | onChange event =&gt; setDirectForm({ ...directForm, candidateName: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 389 | input / email | candidate@example.com | onChange event =&gt; directStudentLookup.onEmailChange(event.target.value) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 390 | input / tel | Contact number | onChange event =&gt; directStudentLookup.onPhoneChange(event.target.value) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 391 | input | If available | onChange event =&gt; setDirectForm({ ...directForm, candidateRoll: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 392 | input | Branch | onChange event =&gt; setDirectForm(current =&gt; ({ ...current, candidateBranch: event.target.value, selectedCcEmails: [] })) · onBlur event =&gt; { const branch = event.target.value.trim(); if (!branch) return; setDirectCcLoading(true); fetchInterviewCcOptions(branch).then(options =&gt; { setDirectCcOptions(options); setDirectForm(current =&gt; ({ ...current, selectedCcEmails: options.filter(option =&gt; /branch manag [fetchInterviewCcOptions@224] → /api/tpo/interview-recipients | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 393 | input | Course | onChange event =&gt; setDirectForm({ ...directForm, candidateCourse: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 394 | input / url | https://... | onChange event =&gt; setDirectForm({ ...directForm, candidateResume: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 395 | input | Company name | onChange event =&gt; setDirectForm({ ...directForm, company: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 396 | input | Job title | onChange event =&gt; setDirectForm({ ...directForm, position: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 397 | DateInput | — | onChange event =&gt; setDirectForm({ ...directForm, interviewDate: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 398 | input / time | — | onChange event =&gt; setDirectForm({ ...directForm, interviewTime: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 399 | input | Branch address or meeting link | onChange event =&gt; setDirectForm({ ...directForm, interviewVenue: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 400 | input / checkbox | — | onChange event =&gt; setDirectForm(current =&gt; ({ ...current, selectedCcEmails: event.target.checked ? [...current.selectedCcEmails, option.email] : current.selectedCcEmails.filter(email =&gt; email !== option.email) })) | Shown when typeof document !== 'undefined' · Shown when directOpen · Shown unless directCcLoading · Shown when directCcOptions.length |
| 401 | textarea | Optional context for the placement team | onChange event =&gt; setDirectForm({ ...directForm, remarks: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 403 | StudentLookupStatus | — | onSelect directStudentLookup.selectStudent | Shown when typeof document !== 'undefined' · Shown when directOpen |
| 404 | button / button | Cancel | onClick () =&gt; setDirectOpen(false) | Disabled when directSaving · Shown when typeof document !== 'undefined' · Shown when directOpen |
| 404 | button / submit | {{directSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Add manual record & send invitation | Submit enclosing form | Disabled when directSaving \|\| !directForm.candidateName.trim() · Shown when typeof document !== 'undefined' · Shown when directOpen |
| 407 | motion.div | Subject Message The message is sent to the student email on file and logged in the Mail sheet. Cancel {{emailSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Send email | onMouseDown event =&gt; { if (event.currentTarget === event.target && !emailSaving) setEmailTarget(null); } | Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 407 | motion.form | STUDENT COMMUNICATION Compose an email To {{emailTarget.name}} · {{emailTarget.email \|\| 'Email is read from the student register'}} Subject Message The message is sent to the student email on file and logged in the Mail sheet. Cancel {{emailSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Send email | onSubmit submitEmail [submitEmail@302] → /api/tpo/applications/email-student | Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 408 | button / button | Close | onClick () =&gt; setEmailTarget(null) | Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 409 | input | — | onChange event =&gt; setEmailForm({ ...emailForm, subject: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 409 | textarea | — | onChange event =&gt; setEmailForm({ ...emailForm, message: event.target.value }) | Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 410 | button / button | Cancel | onClick () =&gt; setEmailTarget(null) | Disabled when emailSaving · Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 410 | button / submit | {{emailSaving ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt;}} Send email | Submit enclosing form | Disabled when emailSaving · Shown when typeof document !== 'undefined' · Shown when emailTarget |
| 413 | motion.div | {{detailsRecord.originType === 'manual' ? 'Manual addition' : detailsRecord.sourceType === 'drive' ? 'Drive registration' : 'Job application'}} {{detailsRecord.status}} {{[detailsRecord.roll, detailsRecord.branch, detailsRecord.course].filter(Boolean).join(' · ')}} {{isInterview(detailsRecord.status) && &lt;div className="tracker-interview-grid"&gt;&lt;div&gt;&lt;span&gt;&lt;CalendarBlank size={15} /&gt; DATE&lt;/span&gt;&lt;strong&gt;{detailsRecord.interviewDate ? pret}} Current remarks {{detailsRecord.remarks \|\| 'No remarks have been added.'}} Status timeline {{(detailsRecord.statusHistory \|\| []).length ? &lt;ol&gt;{[...detailsRecord.statusHistory].reverse().map((item, index) =&gt; &lt;li key={`${item.changedAt \|\| 'step'}-${index}`}&gt;&lt;i /&gt;&lt;d}} | onMouseDown event =&gt; { if (event.currentTarget === event.target) setDetailsRecord(null); } | Shown when typeof document !== 'undefined' · Shown when detailsRecord |
| 414 | button / button | Close | onClick () =&gt; setDetailsRecord(null) | Shown when typeof document !== 'undefined' · Shown when detailsRecord |

### features/placements/PlacedStudents.jsx

API paths referenced in this component: `/api/tpo/placed-students/classification-suggestion`, `/api/tpo/placed-students`, `/api/tpo/applications/`, `/api/tpo/placed-students/delete`, `/api/tpo/applications/add`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 567 | button / button | Back to month list | onClick () =&gt; { setSelectedMonth(''); setRangeStart(''); setRangeEnd(''); setBranchFilter('All'); setSearchQuery(''); } | Shown when showPlacementRecords |
| 575 | button | Add Placement | onClick () =&gt; setIsAddModalOpen(true) | Shown when canEditPlacement |
| 579 | button / button | Download CSV for Excel | onClick exportPlacedData [exportPlacedData@421] | Disabled when loading \|\| !applications.length · Shown when isSuperAdmin |
| 584 | DataSourceStatus | — | onRefresh () =&gt; void fetchData() [fetchData@242] → /api/tpo/placed-students | Shown when dataMeta |
| 593 | button / button | Retry | onClick () =&gt; void fetchData() [fetchData@242] → /api/tpo/placed-students | Disabled when loading · Shown when loadError && applications.length &gt; 0 |
| 600 | select | {{isCourseSpecific ? ( &lt;&gt; &lt;option value="All"&gt;All My Courses&lt;/option&gt; {assignedCoursesArray.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)} &lt;/&gt; ) : ( &lt;&gt; &lt;option value="Al}} | onChange (e) =&gt; setCourseFilter(e.target.value) | Shown when !isCourseSpecific \|\| assignedCoursesArray.length &gt; 1 |
| 622 | select | All Statuses Placed Got Offer Joined Company Not Joined Pending Joining Dual Placement Multiple Placement | onChange (e) =&gt; setStatusFilter(e.target.value) | — |
| 636 | select | Filter domestic or international placements | onChange e =&gt; setPlacementFilter(e.target.value) | — |
| 646 | select | Filter placed students by branch | onChange event =&gt; setBranchFilter(event.target.value) | Shown when isAdmin \|\| isTpo |
| 656 | input / date | Placed from date | onChange event =&gt; { setSelectedMonth(''); setRangeStart(event.target.value); } | — |
| 659 | input / date | Placed to date | onChange event =&gt; { setSelectedMonth(''); setRangeEnd(event.target.value); } | — |
| 664 | input / search | Search placed students | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 667 | select | Sort: Date Placed Sort: Student A-Z Sort: Student Z-A | onChange (e) =&gt; setSortOrder(e.target.value) | Shown when showPlacementRecords |
| 676 | button | Reset | onClick resetFilters [resetFilters@319] | Shown when courseFilter !== 'All' \|\| statusFilter !== 'All' \|\| searchQuery !== '' \|\| branchFilter !== 'All' \|\| placementFilter !== 'All' \|\| dateRangeActive |
| 689 | button / button | All courses {{summaryPeriodApps.filter(matchesPlacedSearch).length}} | onClick () =&gt; setCourseFilter('All') | Shown when !loading && !loadError |
| 697 | button / button | {{course}} {{count}} | onClick () =&gt; setCourseFilter(active ? 'All' : course) | Shown when !loading && !loadError |
| 714 | button / button | Retry | onClick fetchData [fetchData@242] → /api/tpo/placed-students | Shown unless loading && applications.length === 0 · Shown when loadError && applications.length === 0 |
| 726 | button / button | Placement month {{formatMonthKey(monthKey)}} {{count}} {{count === 1 ? '1 placement' : `${count} placements`}} · Click to open | onClick () =&gt; { setSelectedMonth(monthKey); setRangeStart(''); setRangeEnd(''); } | Shown unless loading && applications.length === 0 · Shown unless loadError && applications.length === 0 · Shown when !showPlacementRecords · Shown unless monthOptions.length === 0 |
| 782 | button | Edit | onClick () =&gt; openEditModal(app) [openEditModal@435] | Shown unless loading && applications.length === 0 · Shown unless loadError && applications.length === 0 · Shown unless !showPlacementRecords · Shown unless filteredApps.length === 0 · Shown when canEditPlacement && (app.rowNumber \|\| app.recordId) |
| 786 | button | `${isTpo ? 'Request deletion of' : 'Delete'} ${app.name \|\| 'student'} placement` | onClick () =&gt; deletePlacement(app) [deletePlacement@474] → /api/tpo/placed-students/delete, /api/tpo/placed-students | Disabled when Boolean(deletingRow) · Shown unless loading && applications.length === 0 · Shown unless loadError && applications.length === 0 · Shown unless !showPlacementRecords · Shown unless filteredApps.length === 0 · Shown when canEditPlacement && (app.rowNumber \|\| app.recordId) · Shown when !/^(yes\|true\|1)$/i.test(String(app.tpoActionLog \|\| '').trim()) |
| 801 | button | Offer Letter | onClick () =&gt; window.open(getDrivePdf(app.offerLetter) \|\| app.offerLetter, '_blank') [getDrivePdf@50] | Shown unless loading && applications.length === 0 · Shown unless loadError && applications.length === 0 · Shown unless !showPlacementRecords · Shown unless filteredApps.length === 0 · Shown unless canEditPlacement && (app.rowNumber \|\| app.recordId) · Shown when app.offerLetter && app.offerLetter !== 'N/A' |
| 813 | button / button | Previous | onClick () =&gt; setPage(value =&gt; Math.max(1, value - 1)) | Disabled when currentPage &lt;= 1 · Shown unless loading && applications.length === 0 · Shown unless loadError && applications.length === 0 · Shown unless !showPlacementRecords · Shown unless filteredApps.length === 0 · Shown when filteredApps.length &gt; pageSize |
| 813 | button / button | Next | onClick () =&gt; setPage(value =&gt; Math.min(pageCount, value + 1)) | Disabled when currentPage &gt;= pageCount · Shown unless loading && applications.length === 0 · Shown unless loadError && applications.length === 0 · Shown unless !showPlacementRecords · Shown unless filteredApps.length === 0 · Shown when filteredApps.length &gt; pageSize |
| 822 | div | Update {{selectedApp.name \|\| 'student'}} 's Placement Remarks {{savingStatus \|\| editClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Checking placement history…'}&lt;/&gt; : &lt;&gt;}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsEditModalOpen(false); } | Shown when isEditModalOpen && selectedApp |
| 826 | X | — | onClick () =&gt; setIsEditModalOpen(false) | Shown when isEditModalOpen && selectedApp |
| 832 | select | Within India Outside India | onChange e =&gt; setEditForm({ ...editForm, isInternationalPlacement: e.target.value === 'true' }) | Shown when isEditModalOpen && selectedApp |
| 838 | input / text | e.g. Project Engineer | onChange e =&gt; setEditForm({ ...editForm, position: e.target.value }) | Shown when isEditModalOpen && selectedApp |
| 842 | DateInput | — | onChange e =&gt; setEditForm({...editForm, datePlaced: e.target.value}) | Shown when isEditModalOpen && selectedApp |
| 846 | input / number | e.g. 4.5 | onChange e =&gt; setEditForm({...editForm, packageLpa: e.target.value}) | Shown when isEditModalOpen && selectedApp |
| 853 | select | Joined Not Joined Pending Joining Dual Placement Multiple Placement | onChange e =&gt; setEditForm({...editForm, joiningStatus: e.target.value}) | Shown when isEditModalOpen && selectedApp |
| 863 | input / file | — | onChange e =&gt; setEditForm({...editForm, offerLetterFile: e.target.files[0]}) | Shown when isEditModalOpen && selectedApp |
| 870 | input / text | Add remarks... | onChange e =&gt; setEditForm({...editForm, remarks: e.target.value}) | Shown when isEditModalOpen && selectedApp |
| 873 | button | {{savingStatus \|\| editClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Checking placement history…'}&lt;/&gt; : &lt;&gt;}} | onClick submitEdit [submitEdit@445] → /api/tpo/applications/, /api/tpo/placed-students | Disabled when savingStatus \|\| Boolean(editClassificationSuggestion?.loading) · Shown when isEditModalOpen && selectedApp |
| 881 | div | Add Manual Placement Student Details Placement Details Remarks {{savingStatus \|\| addClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Checking placement history…'}&lt;/&gt; : &lt;&gt;&lt;}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsAddModalOpen(false); } | Shown when isAddModalOpen && canEditPlacement |
| 885 | X | — | onClick () =&gt; setIsAddModalOpen(false) | Shown when isAddModalOpen && canEditPlacement |
| 890 | input / text | — | onChange e=&gt;setAddForm({...addForm, name: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 891 | input / text | — | onChange e=&gt;setAddForm({...addForm, roll: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 892 | input / text | — | onChange e=&gt;studentLookup.onPhoneChange(e.target.value) | Shown when isAddModalOpen && canEditPlacement |
| 893 | input / text | — | onChange e=&gt;studentLookup.onEmailChange(e.target.value) | Shown when isAddModalOpen && canEditPlacement |
| 896 | select | Industrial Automation BMS AND CCTV Embedded and IoT Digital Marketing Information technology (IT) | onChange e=&gt;setAddForm({...addForm, course: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 904 | input / text | — | onChange e=&gt;setAddForm({...addForm, branch: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 906 | StudentLookupStatus | — | onSelect studentLookup.selectStudent | Shown when isAddModalOpen && canEditPlacement |
| 910 | input / text | — | onChange e=&gt;setAddForm({...addForm, company: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 911 | input / text | — | onChange e=&gt;setAddForm({...addForm, position: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 912 | input / text | e.g. Bengaluru, India or Dubai, UAE | onChange e=&gt;setAddForm({...addForm, placementLocation: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 913 | DateInput | — | onChange e=&gt;setAddForm({...addForm, datePlaced: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 914 | input / number | — | onChange e=&gt;setAddForm({...addForm, packageLpa: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 917 | select | Joined Not Joined Pending Joining Dual Placement Multiple Placement | onChange e=&gt;setAddForm({...addForm, joiningStatus: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 925 | input / file | — | onChange e=&gt;setAddForm({...addForm, offerLetterFile: e.target.files[0]}) | Shown when isAddModalOpen && canEditPlacement |
| 931 | input / text | — | onChange e=&gt;setAddForm({...addForm, remarks: e.target.value}) | Shown when isAddModalOpen && canEditPlacement |
| 934 | button | {{savingStatus \|\| addClassificationSuggestion?.loading ? &lt;&gt;&lt;CircleNotch size={20} className="ph-spin" /&gt; {savingStatus ? 'Saving…' : 'Checking placement history…'}&lt;/&gt; : &lt;&gt;&lt;}} | onClick () =&gt; void submitAdd() [submitAdd@512] → /api/tpo/applications/add, /api/tpo/placed-students | Disabled when savingStatus \|\| Boolean(addClassificationSuggestion?.loading) · Shown when isAddModalOpen && canEditPlacement |
| 940 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPromptOpen(false) · onChoose choice =&gt; { setInternationalPromptOpen(false); void submitAdd(choice); } [submitAdd@512] → /api/tpo/applications/add, /api/tpo/placed-students | — |

### features/placements/PlacementDrives.jsx

API paths referenced in this component: `/api/tpo/drives`, `/api/tpo/drives/update`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 175 | button | Upcoming & Active Drives | onClick () =&gt; setActiveMasterTab('upcoming') | Shown when !selectedDrive |
| 185 | button | Expired / Past Drives | onClick () =&gt; setActiveMasterTab('expired') | Shown when !selectedDrive · Shown when expiredDrives.length &gt; 0 |
| 212 | div | Drive Reference {{String(drive.driveId \|\| 'N/A')}} {{drive.driveTpo ? ( &lt;span&gt;Managed by &lt;strong style={{ color: '#fff' }}&gt;{drive.driveTpo}&lt;/strong&gt;&lt;/span&gt; ) : ( &lt;span style={{ color: '#f59e0b', display: 'flex', alignItems:}} {{drive.driveDate ? formatPortalDate(drive.driveDate) : &lt;span style={{ color: '#f59e0b' }}&gt;Date Missing in Sheet&lt;/span&gt;}} {{drive.driveLocation \|\| &lt;span style={{ color: '#f59e0b' }}&gt;Location Missing in Sheet&lt;/span&gt;}} {{drive.applicants.length}} Total Reg. {{placedCount}} Placed | onClick () =&gt; { setSelectedDrive(drive); setActiveInterestTab('interested'); } | Shown when !selectedDrive · Shown unless loading · Shown unless displayDrives.length === 0 |
| 268 | button | Back | onClick () =&gt; { setSelectedDrive(null); setSearchQuery(''); } | Shown unless !selectedDrive |
| 297 | button | Interested ( {{interestedApplicants.length}} ) | onClick () =&gt; setActiveInterestTab('interested') | Shown unless !selectedDrive |
| 303 | button | Not Interested / Opt-Outs ( {{notInterestedApplicants.length}} ) | onClick () =&gt; setActiveInterestTab('not_interested') | Shown unless !selectedDrive |
| 312 | input / text | Search student, branch, or email... | onChange (e) =&gt; setSearchQuery(e.target.value) | Shown unless !selectedDrive |
| 378 | a | WhatsApp Student | Open waLink | Shown unless !selectedDrive · Shown unless filteredApplicants.length === 0 · Shown when phoneStr |
| 383 | a | Email Student | Open `mailto:${app.email}` | Shown unless !selectedDrive · Shown unless filteredApplicants.length === 0 · Shown when app.email |
| 388 | button | View Resume | onClick () =&gt; handleResumeClick(app.resume) [handleResumeClick@152] | Shown unless !selectedDrive · Shown unless filteredApplicants.length === 0 · Shown when app.resume && app.resume !== 'N/A' |
| 400 | select | Pending / Unknown Interview Attended Interview Not Attended Placed / Got Offer Offer Rejected Not Interested | onChange (e) =&gt; updateStudentStatus(app, e.target.value) [updateStudentStatus@60] → /api/tpo/drives/update | Disabled when !canEditDrive(selectedDrive) · Shown unless !selectedDrive · Shown unless filteredApplicants.length === 0 · Shown unless savingRow === app.rowNumber |
| 424 | button / button | Sync placement record | onClick () =&gt; updateStudentStatus(app, currStat) [updateStudentStatus@60] → /api/tpo/drives/update | Shown unless !selectedDrive · Shown unless filteredApplicants.length === 0 · Shown unless savingRow === app.rowNumber · Shown when isPlacedDriveStatus(currStat) && canEditDrive(selectedDrive) |
| 453 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPrompt(null) · onChoose choice =&gt; { const pending = internationalPrompt; setInternationalPrompt(null); if (pending) void updateStudentStatus(pending.student, pending.newStatus, choice); } [updateStudentStatus@60] → /api/tpo/drives/update | — |
| 463 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/PlacementDriveTracker.jsx

API paths referenced in this component: `/api/tpo/drives`, `/api/tpo/drives/update`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 94 | input | Search drives or students | onChange event =&gt; setSearch(event.target.value) | — |
| 106 | button / button | PLACEMENT DRIVE {{drive.driveId}} {{drive.driveDate ? formatPortalDate(drive.driveDate) : 'Date not set'}} {{drive.driveLocation \|\| 'Location not set'}} {{drive.applicants.length}} students {{placedCount}} offer / placed | onClick () =&gt; setOpenDrives(current =&gt; ({ ...current, [drive.driveId]: !current[drive.driveId] })) | Shown unless loading · Shown unless groupedDrives.length === 0 |
| 121 | select | {{status && !DRIVE_STATUSES.includes(status) && &lt;option value={status}&gt;{status}&lt;/option&gt;}} {{DRIVE_STATUSES.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;)}} | onChange event =&gt; setEdit(student, 'studentStatus', event.target.value) [setEdit@55] | Shown unless loading · Shown unless groupedDrives.length === 0 · Shown when isOpen · Shown unless drive.applicants.length === 0 |
| 122 | textarea | Add an update for this student | onChange event =&gt; setEdit(student, 'remarks', event.target.value) [setEdit@55] | Shown unless loading · Shown unless groupedDrives.length === 0 · Shown when isOpen · Shown unless drive.applicants.length === 0 |
| 123 | button / button | {{saveState === 'saving' ? &lt;CircleNotch className="ph-spin" size={18} /&gt; : saveState === 'success' ? &lt;CheckCircle size={18} weight="fill" /&gt; : saveState === 'error' ? &lt;Warn}} {{saveState === 'success' ? 'Saved' : saveState === 'error' ? 'Retry' : 'Save'}} | onClick () =&gt; saveStudent(student) [saveStudent@60] → /api/tpo/drives/update | Disabled when saveState === 'saving' · Shown unless loading · Shown unless groupedDrives.length === 0 · Shown when isOpen · Shown unless drive.applicants.length === 0 |
| 131 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPrompt(null) · onChoose choice =&gt; { const student = internationalPrompt; setInternationalPrompt(null); if (student) void saveStudent(student, choice); } [saveStudent@60] → /api/tpo/drives/update | — |

### features/placements/RecruiterMOU.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 16 | Link | IPCS Global home | Open / | — |
| 18 | Link | Home | Open / | — |
| 20 | Link | Team login | Open / | — |
| 26 | Link | Back to IPCS Global | Open / | — |

### features/placements/Reports.jsx

API paths referenced in this component: `/api/tpo/reports/recipients`, `/api/tpo/reports`, `/api/admin/users`, `/api/admin/branches`, `/api/tpo/activity`, `/api/tpo/reports/send-branch`, `/api/tpo/reports/send`, `/api/admin/referral-mail/preview`, `/api/admin/referral-mail/send`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 881 | button / button | `Choose report month, currently ${monthLabel}` | onClick () =&gt; { if (!showMonthPicker) { const selectedYear = Number(String(monthFilter).slice(0, 4)); setMonthPickerYear(Number.isInteger(selectedYear) && selectedYear &gt; 0 ? selectedYear : today.getFullYear()); } setShowMonthPicker(value =&gt; !value); } | — |
| 895 | button / button | Close month picker | onClick () =&gt; setShowMonthPicker(false) | Shown when showMonthPicker |
| 898 | button / button | Previous year | onClick () =&gt; setMonthPickerYear(year =&gt; year - 1) | Shown when showMonthPicker |
| 900 | button / button | Next year | onClick () =&gt; setMonthPickerYear(year =&gt; year + 1) | Shown when showMonthPicker |
| 907 | button / button | `${name} ${monthPickerYear}` | onClick () =&gt; { setMonthFilter(value); setShowMonthPicker(false); } | Shown when showMonthPicker |
| 912 | button / button | This month | onClick () =&gt; { setMonthFilter(currentMonthStr); setMonthPickerYear(today.getFullYear()); setShowMonthPicker(false); } | Shown when showMonthPicker |
| 916 | select | Filter reports by TPO | onChange event =&gt; setReportTpoFilter(event.target.value) | Shown when isSuperAdmin |
| 921 | button / button | {{sendingReport === 'gifty' ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;PaperPlaneTilt size={17} weight="fill" /&gt;}} {{sendingReport === 'gifty' ? 'Sending…' : 'Send monthly report'}} | onClick () =&gt; sendMonthlyReport('gifty') [sendMonthlyReport@701] → /api/tpo/reports/send-branch, /api/tpo/reports/send | Disabled when reportLoading \|\| Boolean(sendingReport) \|\| !monthFilter · Shown when canSendMonthlyReport |
| 925 | button / button | {{sendingReport === 'branch' ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;Buildings size={17} weight="fill" /&gt;}} {{sendingReport === 'branch' ? 'Sending branch report…' : 'Send branch report'}} | onClick () =&gt; sendMonthlyReport('branch') [sendMonthlyReport@701] → /api/tpo/reports/send-branch, /api/tpo/reports/send | Disabled when Boolean(sendingReport) \|\| !monthFilter · Shown when canSendMonthlyReport |
| 930 | button / button | {{selectedReportCcEmails.length ? `Choose CC (${selectedReportCcEmails.length + 1})` : 'Choose CC recipients'}} ▾ | onClick () =&gt; setShowReportCcPicker(value =&gt; !value) | Disabled when reportLoading \|\| Boolean(sendingReport) \|\| !monthFilter · Shown when canSendMonthlyReport |
| 936 | div | × · Gifty · gifty@ipcsglobal.com · {{tpoData?.name \|\| tpoData?.userName \|\| 'Your account'}} {{senderEmail ? ` · ${senderEmail}` : ''}} Additional recipients {{filteredReportRecipients.length}} of {{selectableReportRecipients.length}} people {{reportRecipientsLoading ? &lt;div style={{ padding: '16px 8px', color: '#94a3b8', fontSize: '.85rem' }}&gt;&lt;CircleNotch size={15} className="ph-spin" /&gt; Loading portal users…&lt;/}} {{selectedReportCcEmails.length}} additional selected {{sendingReport === 'gifty_custom_cc' ? &lt;CircleNotch size={16} className="ph-spin" /&gt; : &lt;PaperPlaneTilt size={16} weight="fill" /&gt;}} {{sendingReport === 'gifty_custom_cc' ? 'Sending…' : 'Send report'}} | onClick event =&gt; { if (event.target === event.currentTarget) setShowReportCcPicker(false); } | Shown when canSendMonthlyReport · Shown when showReportCcPicker |
| 937 | div | Choose monthly report CC recipients | onClick event =&gt; event.stopPropagation() | Shown when canSendMonthlyReport · Shown when showReportCcPicker |
| 943 | button / button | Close CC recipient list | onClick () =&gt; setShowReportCcPicker(false) | Shown when canSendMonthlyReport · Shown when showReportCcPicker |
| 949 | input / checkbox | — | Form field | Disabled when true · Shown when canSendMonthlyReport · Shown when showReportCcPicker |
| 958 | button / button | Retry | onClick () =&gt; setReportRecipientsReloadKey(value =&gt; value + 1) | Shown when canSendMonthlyReport · Shown when showReportCcPicker · Shown unless reportRecipientsLoading · Shown when reportRecipientsError |
| 962 | input / search | Search portal recipients | onChange event =&gt; setReportRecipientSearch(event.target.value) | Shown when canSendMonthlyReport · Shown when showReportCcPicker · Shown unless reportRecipientsLoading · Shown unless reportRecipientsError |
| 963 | button / button | Clear recipient search | onClick () =&gt; setReportRecipientSearch('') | Shown when canSendMonthlyReport · Shown when showReportCcPicker · Shown unless reportRecipientsLoading · Shown unless reportRecipientsError · Shown when reportRecipientSearch |
| 974 | input / checkbox | `Select ${recipient.name}` | onChange () =&gt; setSelectedReportCcEmails(current =&gt; current.includes(recipient.email) ? current.filter(email =&gt; email !== recipient.email) : [...current, recipient.email]) | Shown when canSendMonthlyReport · Shown when showReportCcPicker · Shown unless reportRecipientsLoading · Shown unless reportRecipientsError · Shown when filteredReportRecipients.length |
| 984 | button / button | {{sendingReport === 'gifty_custom_cc' ? &lt;CircleNotch size={16} className="ph-spin" /&gt; : &lt;PaperPlaneTilt size={16} weight="fill" /&gt;}} {{sendingReport === 'gifty_custom_cc' ? 'Sending…' : 'Send report'}} | onClick () =&gt; sendMonthlyReport('gifty_custom_cc') [sendMonthlyReport@701] → /api/tpo/reports/send-branch, /api/tpo/reports/send | Disabled when reportLoading \|\| Boolean(sendingReport) \|\| !monthFilter \|\| reportRecipientsLoading \|\| Boolean(reportRecipientsError) · Shown when canSendMonthlyReport · Shown when showReportCcPicker |
| 1007 | input / month | Referral report month | onChange event =&gt; { setReferralMonth(event.target.value); setReferralPreview(null); setSelectedReferralBranch(''); } | Shown when isSuperAdmin |
| 1009 | button / button | {{loadingReferralPreview ? &lt;CircleNotch size={16} className="ph-spin" /&gt; : &lt;MagnifyingGlass size={16} /&gt;}} {{loadingReferralPreview ? 'Preparing…' : 'Build preview'}} | onClick loadReferralPreview [loadReferralPreview@737] → /api/admin/referral-mail/preview | Disabled when loadingReferralPreview \|\| sendingReferral \|\| !referralMonth · Shown when isSuperAdmin |
| 1025 | select | Choose branch referral report | onChange event =&gt; setSelectedReferralBranch(event.target.value) | Shown when isSuperAdmin · Shown when referralPreview · Shown unless !referralPreview.reports.length |
| 1038 | button / button | {{sendingReferral ? &lt;CircleNotch size={16} className="ph-spin" /&gt; : &lt;PaperPlaneTilt size={16} weight="fill" /&gt;}} {{sendingReferral ? 'Sending…' : selectedReferralReport.sendBlocked ? 'Already sent or queued' : 'Send this reviewed branch'}} | onClick sendReviewedReferral [sendReviewedReferral@755] → /api/admin/referral-mail/send, /api/admin/referral-mail/preview | Disabled when sendingReferral \|\| !selectedReferralReport.recipient \|\| selectedReferralReport.sendBlocked · Shown when isSuperAdmin · Shown when referralPreview · Shown unless !referralPreview.reports.length · Shown when selectedReferralReport |
| 1057 | button / button | Retry | onClick () =&gt; setReportReloadKey(value =&gt; value + 1) | Shown when reportError |
| 1059 | DataSourceStatus | — | onRefresh () =&gt; { reportSourceRefreshRequested.current = true; setReportReloadKey(value =&gt; value + 1); } | Shown when dataMeta |
| 1073 | button | {{isSuperAdmin ? 'TPO Target Reports' : 'My Target Report'}} | onClick () =&gt; setActiveTab(1) | — |
| 1076 | button | Branch Matrices | onClick () =&gt; setActiveTab(2) | — |
| 1079 | button | Placement Tracker | onClick () =&gt; setActiveTab(3) | — |
| 1082 | button | TPO Activities | onClick () =&gt; setActiveTab(4) | — |
| 1104 | button / button | View international records → | onClick () =&gt; navigate('/placed?international=1') | Shown when activeTab === 1 |
| 1430 | button | Add Activity Count | onClick handleAddActivityClick [handleAddActivityClick@679] | Shown when activeTab === 4 · Shown when canSendMonthlyReport |
| 1471 | a | {{item.title \|\| getActivityTypeLabel(item.type)}} | Open item.value | Shown when activeTab === 4 · Shown unless tpoActivity.length === 0 · Shown when t.posterItems.length · Shown when getActivityPostingStatus(item) === 'completed' && item.value |
| 1480 | a | {{item.title \|\| getActivityTypeLabel(item.type)}} | Open item.value | Shown when activeTab === 4 · Shown unless tpoActivity.length === 0 · Shown when t.videoItems.length · Shown when getActivityPostingStatus(item) === 'completed' && item.value |
| 1490 | button / button | Edit | onClick () =&gt; handleEditActivityClick(t) [handleEditActivityClick@691] | Shown when activeTab === 4 · Shown unless tpoActivity.length === 0 · Shown when (isSuperAdmin \|\| myIdentities.includes(normalizePlacementText(t.tpo))) && t.hasActivitySession |
| 1506 | div | {{activityForm.mode === 'edit' ? 'Edit activity session' : 'Add activity session'}} Choose the month, then add company visits and titled social posts or videos. Completed posts are counted; pending posts stay listed until they are published. {{activityForm.activityItems.map((item, itemIndex) =&gt; ( &lt;section key={item.id} style={{ padding: '15px', border: '1px solid #29384f', borderRadius: '10px', background: '#12}} | onClick event =&gt; { if (event.target === event.currentTarget) setShowActivityModal(false); } | Shown when showActivityModal |
| 1509 | form | Choose the month, then add company visits and titled social posts or videos. Completed posts are counted; pending posts stay listed until they are published. Report month Activity owner {{activityForm.tpoName \|\| tpoData?.name \|\| 'Trainer'}} {{activityForm.activityItems.map((item, itemIndex) =&gt; ( &lt;section key={item.id} style={{ padding: '15px', border: '1px solid #29384f', borderRadius: '10px', background: '#12}} Add activity {{activityForm.activityItems.length}} of {{MAX_MONTHLY_ACTIVITY_ITEMS}} entries Cancel {{isSubmitting ? 'Saving...' : activityForm.mode === 'edit' ? 'Save changes' : 'Save activity'}} | onSubmit submitActivityStats [submitActivityStats@603] → /api/tpo/activity | Shown when showActivityModal |
| 1514 | input / month | — | onChange event =&gt; { const reportMonth = event.target.value; const ownerKey = normalizePlacementText(activityForm.tpoName); const matchingSession = tpoStatsData.find(stat =&gt; normalizePlacementText(getVal(stat, 'user')) === ownerKey && getTpoActivityMonth(stat) === reportMonth); setAct [getVal@18, getTpoActivityMonth@115, activityItemsFromStats@123] | Shown when showActivityModal |
| 1537 | select | {{MONTHLY_ACTIVITY_TYPES.map(type =&gt; &lt;option key={type.value} value={type.value}&gt;{type.label}&lt;/option&gt;)}} | onChange event =&gt; { const type = event.target.value; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...createActivityItem(type), id: item.id } : entry) })); } [createActivityItem@66] | Shown when showActivityModal |
| 1544 | button / button | `Remove activity ${itemIndex + 1}` | onClick () =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.filter(entry =&gt; entry.id !== item.id) })) | Shown when showActivityModal |
| 1548 | input | `Company name ${companyIndex + 1} for visit ${itemIndex + 1}` | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, companies: Array.from({ length: 10 }, (_, index) =&gt; index === companyIndex ? event.target.value : entry.companies?.[index] \|\| '') } : entry | Shown when showActivityModal · Shown when item.type === 'company_visit' |
| 1553 | input / text | `Optional: name this ${item.type.includes('video') ? 'video' : 'poster'}` | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, title: event.target.value } : entry) })) | Shown when showActivityModal · Shown unless item.type === 'company_visit' |
| 1556 | input / url | item.postingStatus === 'pending' ? 'Optional until posted' : 'https://...' | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, value: event.target.value } : entry) })) | Shown when showActivityModal · Shown unless item.type === 'company_visit' |
| 1559 | select | Post completed Pending to post | onChange event =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: current.activityItems.map(entry =&gt; entry.id === item.id ? { ...entry, postingStatus: event.target.value } : entry) })) | Shown when showActivityModal · Shown unless item.type === 'company_visit' |
| 1570 | button / button | Add activity | onClick () =&gt; setActivityForm(current =&gt; ({ ...current, activityItems: [...current.activityItems, createActivityItem()] })) [createActivityItem@66] | Disabled when activityForm.activityItems.length &gt;= MAX_MONTHLY_ACTIVITY_ITEMS · Shown when showActivityModal |
| 1574 | button / button | Cancel | onClick () =&gt; setShowActivityModal(false) | Shown when showActivityModal |
| 1575 | button / submit | {{isSubmitting ? 'Saving...' : activityForm.mode === 'edit' ? 'Save changes' : 'Save activity'}} | form submit submitActivityStats [submitActivityStats@603] → /api/tpo/activity | Disabled when isSubmitting · Shown when showActivityModal |
| 1584 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/StudentApps.jsx

API paths referenced in this component: `/api/tpo/applications`, `/api/tpo/drives`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 197 | button / button | Refresh | onClick () =&gt; void loadRecords(true) | Disabled when refreshing \|\| loading |
| 218 | button / button | {{filter.label}} {{count}} | onClick () =&gt; setSourceFilter(filter.id) | — |
| 222 | input | Search student, company, role, roll or TPO | onChange event =&gt; setQuery(event.target.value) | — |
| 223 | select | All branches {{branches.map(branch =&gt; &lt;option key={branch} value={branch}&gt;{branch}&lt;/option&gt;)}} | onChange event =&gt; setBranchFilter(event.target.value) | — |
| 224 | select | All courses {{['Industrial Automation', 'BMS AND CCTV', 'Embedded and IoT', 'Digital Marketing', 'Information technology (IT)'].map(course =&gt; &lt;option key={course} value={course}&gt;{cours}} | onChange event =&gt; setCourseFilter(event.target.value) | Shown when !isCourseSpecific |
| 225 | input / month | Filter by month | onChange event =&gt; setMonthFilter(event.target.value) | — |
| 226 | select | All statuses {{statusOptions.map(status =&gt; &lt;option key={status} value={status}&gt;{status}&lt;/option&gt;)}} | onChange event =&gt; setStatusFilter(event.target.value) | — |
| 227 | button / button | Clear | onClick resetFilters [resetFilters@186] | Shown when hasActiveFilters |
| 232 | button / button | Try again | onClick () =&gt; void loadRecords() | Shown unless loading · Shown when loadError |
| 233 | button / button | Clear filters | onClick resetFilters [resetFilters@186] | Shown unless loading · Shown unless loadError · Shown when !visibleRecords.length · Shown when hasActiveFilters |
| 242 | button / button | View details → | onClick () =&gt; setSelectedDetails(record) | Shown unless loading · Shown unless loadError · Shown unless !visibleRecords.length · Shown unless record.isEmptyDrive |
| 250 | motion.div | {{selectedDetails.tpoName \|\| selectedDetails.driveTpo \|\| 'Placement team'}} {{isInterview(selectedDetails.status) && &lt;div className="student-apps-interview-grid"&gt;&lt;div&gt;&lt;small&gt;INTERVIEW DATE&lt;/small&gt;&lt;strong&gt;{displayDate(selectedDetails.interviewDate)}}} Latest remarks {{selectedDetails.remarks \|\| 'No remarks have been added.'}} Status history {{(selectedDetails.statusHistory \|\| []).length ? &lt;ol&gt;{[...selectedDetails.statusHistory].reverse().map((entry, index) =&gt; &lt;li key={`${entry.changedAt \|\| 'history'}-${index}`}} | onClick event =&gt; { if (event.target === event.currentTarget) setSelectedDetails(null); } | Shown when typeof document !== 'undefined' · Shown when selectedDetails |
| 252 | button / button | Close details | onClick () =&gt; setSelectedDetails(null) | Shown when typeof document !== 'undefined' · Shown when selectedDetails |

### features/placements/StudentEditApprovals.jsx

API paths referenced in this component: `/api/admin/student-edit-requests`, `/api/admin/student-edit-requests/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 102 | button / button | {{item}} {{item === 'Pending' ? ` · ${pendingCount}` : ''}} | onClick () =&gt; setFilter(item) | — |
| 105 | button / button | Refresh | onClick () =&gt; void loadRequests() | Disabled when loading |
| 140 | button / button | Reject | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'reject' }); } | Disabled when Boolean(workingId) · Shown unless loading · Shown unless visibleRequests.length === 0 · Shown when isPending |
| 141 | button / button | {{workingId === request.requestId ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;CheckCircle size={17} /&gt;}} Approve & apply | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'approve' }); } | Disabled when Boolean(workingId) · Shown unless loading · Shown unless visibleRequests.length === 0 · Shown when isPending |
| 162 | PortalConfirmDialog | {{reviewDialog?.decision === 'reject' && &lt;label style={{ display: 'grid', gap: 7, color: '#cbd5e1', fontSize: 13, fontWeight: 700 }}&gt;Reason for rejection&lt;textarea value={re}} | onCancel () =&gt; { setReviewDialog(null); setReviewNotes(''); } · onConfirm review [review@55] → /api/admin/student-edit-requests/ | — |
| 174 | textarea | Explain why the request was rejected | onChange event =&gt; setReviewNotes(event.target.value) | Shown when reviewDialog?.decision === 'reject' |
| 176 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### features/placements/StudentLookup.jsx

API paths referenced in this component: `/api/tpo/students/lookup`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 120 | button / button | {{student.name \|\| 'Student name unavailable'}} {{[student.roll, student.course, student.branch].filter(Boolean).join(' · ')}} | onClick () =&gt; onSelect(student) | — |

### features/placements/StudentsDirectory.jsx

API paths referenced in this component: `/api/tpo/students`, `/api/tpo/dashboard-stats`, `/api/tpo/students/edit-requests`, `/api/tpo/students/update-student`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 485 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | Shown when selectedBranch && !isDirectBranchRole |
| 499 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | Shown when dataMeta |
| 520 | input / text | Search name, roll, phone, or email... | onChange (e) =&gt; setSearchQuery(e.target.value) | Shown when selectedBranch \|\| isSuperAdmin \|\| isTpo |
| 526 | select | {{isCourseSpecific ? ( &lt;&gt; &lt;option value="All"&gt;All My Courses&lt;/option&gt; {assignedCoursesArray.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)} &lt;/&gt; ) : ( &lt;&gt; &lt;option value="Al}} | onChange (e) =&gt; setCourseFilter(e.target.value) | Shown when !isCourseSpecific \|\| assignedCoursesArray.length &gt; 1 \|\| !selectedBranch |
| 549 | input / month | — | onChange (e) =&gt; setMonthFilter(e.target.value) | Shown when !selectedBranch |
| 555 | select | All Students Pending for Placement (90%+) Placed Resume Attached Not Responding No Placement Needed Currently Studying Course Completed | onChange (e) =&gt; setPlacementStatusFilter(e.target.value) | — |
| 569 | select | Sort: Newest Sort: A-Z Sort: Z-A | onChange (e) =&gt; setSortOrder(e.target.value) | Shown when selectedBranch |
| 576 | button | — | onClick () =&gt; setViewType('grid') | Shown when selectedBranch |
| 577 | button | — | onClick () =&gt; setViewType('list') | Shown when selectedBranch |
| 583 | button | Reset | onClick resetFilters [resetFilters@235] | Shown when courseFilter !== 'All' \|\| monthFilter !== '' \|\| placementStatusFilter !== 'All' \|\| searchQuery !== '' |
| 589 | button / button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | Disabled when loading · Shown when loadError |
| 616 | button / button | View details | onClick () =&gt; openStudentModal(student) [openStudentModal@271] | Shown unless loading && rawStudents.length === 0 · Shown unless loadError && rawStudents.length === 0 · Shown when !selectedBranch · Shown unless branchList.length === 0 && !searchQuery.trim() · Shown when searchQuery.trim() · Shown when directorySearchMatches.length |
| 628 | div | {{branch}} {{branchData[branch]}} Students | onClick () =&gt; setSelectedBranch(branch) | Shown unless loading && rawStudents.length === 0 · Shown unless loadError && rawStudents.length === 0 · Shown when !selectedBranch · Shown unless branchList.length === 0 && !searchQuery.trim() |
| 657 | button | View Profile | onClick () =&gt; openStudentModal(st) [openStudentModal@271] | Shown unless loading && rawStudents.length === 0 · Shown unless loadError && rawStudents.length === 0 · Shown unless !selectedBranch · Shown unless filteredAndSorted.length === 0 · Shown when viewType === 'grid' |
| 697 | button | View | onClick () =&gt; openStudentModal(st) [openStudentModal@271] | Shown unless loading && rawStudents.length === 0 · Shown unless loadError && rawStudents.length === 0 · Shown unless !selectedBranch · Shown unless filteredAndSorted.length === 0 · Shown unless viewType === 'grid' |
| 709 | button / button | Previous | onClick () =&gt; setPage(value =&gt; Math.max(1, value - 1)) | Disabled when currentPage &lt;= 1 · Shown when selectedBranch && filteredAndSorted.length &gt; pageSize |
| 709 | button / button | Next | onClick () =&gt; setPage(value =&gt; Math.min(pageCount, value + 1)) | Disabled when currentPage &gt;= pageCount · Shown when selectedBranch && filteredAndSorted.length &gt; pageSize |
| 714 | div | {{(() =&gt; { const raw = selectedStudent.rawData \|\| {}; const getF = (keys) =&gt; { const fK = Object.keys(raw).find(k =&gt; keys.some(search =&gt; k.toLowerCase().replace(/\s/g, '').}} {{canViewStudentDirectoryDetails && ( &lt;div style={{ marginTop: '18px' }}&gt; &lt;h4 style={{ margin: '0 0 10px', color: '#e2e8f0', fontSize: '.9rem' }}&gt;Placement history&lt;/h4&gt; &lt;di}} {{isBranchManager && ( &lt;div style={{ marginTop: '20px', paddingTop: '20px', borderTop: '1px solid #1e293b' }}&gt; &lt;h3 style={{ margin: '0 0 15px 0', color: 'var(--accent-prima}} {{!isBranchManager && ( &lt;div style={{ background: 'rgba(15, 23, 42, 0.5)', border: '1px solid #1e293b', borderRadius: '16px', padding: '1.5rem', marginTop: '2.5rem' }}&gt; &lt;h3}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsModalOpen(false); } | Shown when isModalOpen && selectedStudent |
| 742 | a | Call | Open `tel:${selectedStudent.phone}` | Shown when isModalOpen && selectedStudent |
| 745 | a | WhatsApp | Open `https://api.whatsapp.com/send?phone=${selectedStudent.phone ? (selectedStudent.phone.replace(/\D/g, '').length === 10 ? '91' + selectedStudent.phone.replace(/\D/g, '') : selectedStudent.phone.replace(/\D/g, '')) : ''}` | Shown when isModalOpen && selectedStudent |
| 748 | a | Mail | Open `mailto:${selectedStudent.email}` | Shown when isModalOpen && selectedStudent |
| 752 | a | LinkedIn | Open linkedInUrl.startsWith('http') ? linkedInUrl : `https://${linkedInUrl}` | Shown when isModalOpen && selectedStudent · Shown when linkedInUrl |
| 757 | a | Instagram | Open instaUrl | Shown when isModalOpen && selectedStudent · Shown when instaUrl |
| 770 | a | Download photo | Open getPhotoDownloadUrl(selectedStudent.photo) | Shown when isModalOpen && selectedStudent · Shown when canViewStudentDirectoryDetails && selectedStudent.photo && selectedStudent.photo !== 'N/A' |
| 775 | button | Resume | onClick () =&gt; window.open(getDrivePdf(selectedStudent.resume) \|\| selectedStudent.resume, '_blank') [getDrivePdf@251] | Shown when isModalOpen && selectedStudent · Shown when selectedStudent.resume && selectedStudent.resume !== 'N/A' |
| 780 | button | Certificate | onClick () =&gt; window.open(getDrivePdf(selectedStudent.certificate) \|\| selectedStudent.certificate, '_blank') [getDrivePdf@251] | Shown when isModalOpen && selectedStudent · Shown when selectedStudent.certificate && selectedStudent.certificate !== 'N/A' |
| 784 | button / button | Request full detail edit | onClick openFullEditRequest [openFullEditRequest@288] | Shown when isModalOpen && selectedStudent · Shown when isTpo |
| 785 | X | — | onClick () =&gt; setIsModalOpen(false) | Shown when isModalOpen && selectedStudent |
| 953 | select | {{Array.from({ length: 100 }, (_, index) =&gt; index + 1).map(percentage =&gt; ( &lt;option key={percentage} value={`${percentage}% completed`}&gt;{percentage}% completed&lt;/option&gt; ))}} | onChange handleCoursePercentageChange [handleCoursePercentageChange@313] | Disabled when !canEditAcademic · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 962 | select | Currently Studying Completed Course | onChange (e) =&gt; setLocalCourseStatus(e.target.value) | Disabled when !canEditAcademic · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 970 | select | Yes (Allowed) No (Restricted) | onChange (e) =&gt; setLocalStudyAccess(e.target.value) | Disabled when !canEditAcademic · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 977 | select | Yes (Allowed) No (Restricted) | onChange (e) =&gt; setLocalExamAccess(e.target.value) | Disabled when !canEditAcademic · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 984 | select | Yes (Allowed) No (Restricted) | onChange (e) =&gt; setLocalVacState(e.target.value) | Disabled when !canEditAll · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 991 | select | Select placement status Placement Needed Pending (existing) Placed Not Responding No Need of Placement | onChange (e) =&gt; setLocalPlacementState(e.target.value) | Disabled when !canEditAll · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 999 | button | {{savingStatus ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;&gt;&lt;FloppyDisk size={20} weight="bold"/&gt; {!canSave ? 'Locked' : 'Save Changes'}&lt;/&gt;}} | onClick () =&gt; void saveStudentUpdates() [saveStudentUpdates@321] → /api/tpo/students/update-student | Disabled when savingStatus \|\| !canSave · Shown when isModalOpen && selectedStudent · Shown when !isBranchManager |
| 1010 | div | × {{fullEditRequestResult?.success ? ( &lt;div style={{ padding: 24 }}&gt; &lt;div style={{ border: '1px solid rgba(52,211,153,.35)', background: 'rgba(6,95,70,.2)', color: '#a7f3d0',}} | onClick event =&gt; { if (event.target === event.currentTarget) setIsFullEditRequestOpen(false); } · onKeyDown event =&gt; { if (event.key === 'Escape') { event.stopPropagation(); setIsFullEditRequestOpen(false); } } | Shown when isFullEditRequestOpen && selectedStudent |
| 1018 | button / button | Close edit request | onClick () =&gt; setIsFullEditRequestOpen(false) | Shown when isFullEditRequestOpen && selectedStudent |
| 1026 | button / button | Done | onClick () =&gt; setIsFullEditRequestOpen(false) | Shown when isFullEditRequestOpen && selectedStudent · Shown when fullEditRequestResult?.success |
| 1041 | textarea | — | onChange event =&gt; setFullEditValues(current =&gt; ({ ...current, [header]: event.target.value })) | Shown when isFullEditRequestOpen && selectedStudent · Shown unless fullEditRequestResult?.success · Shown when longText |
| 1042 | input | — | onChange event =&gt; setFullEditValues(current =&gt; ({ ...current, [header]: event.target.value })) | Shown when isFullEditRequestOpen && selectedStudent · Shown unless fullEditRequestResult?.success · Shown unless longText |
| 1047 | button / button | Cancel | onClick () =&gt; setIsFullEditRequestOpen(false) | Shown when isFullEditRequestOpen && selectedStudent · Shown unless fullEditRequestResult?.success |
| 1048 | button / button | {{submittingFullEditRequest ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;FloppyDisk size={17} weight="bold" /&gt;}} Send request to Gifty | onClick () =&gt; void submitFullEditRequest() [submitFullEditRequest@295] → /api/tpo/students/edit-requests | Disabled when submittingFullEditRequest \|\| !fullEditHasChanges · Shown when isFullEditRequestOpen && selectedStudent · Shown unless fullEditRequestResult?.success |
| 1057 | InternationalPlacementPrompt | — | onCancel () =&gt; setInternationalPromptOpen(false) · onChoose choice =&gt; { setInternationalPromptOpen(false); void saveStudentUpdates(choice); } [saveStudentUpdates@321] → /api/tpo/students/update-student | — |

### features/placements/Talentino.jsx

API paths referenced in this component: `/api/tpo/talentino`, `/api/tpo/talentino/online-attendance/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 176 | button / button | {{reviewingRequestId === request.requestId ? 'Saving…' : 'Present'}} | onClick () =&gt; reviewOnlineAttendance(request.requestId, 'Present') [reviewOnlineAttendance@150] → /api/tpo/talentino/online-attendance/ | Disabled when Boolean(reviewingRequestId) · Shown when visibleOnlineRequests.length &gt; 0 |
| 177 | button / button | Absent | onClick () =&gt; reviewOnlineAttendance(request.requestId, 'Absent') [reviewOnlineAttendance@150] → /api/tpo/talentino/online-attendance/ | Disabled when Boolean(reviewingRequestId) · Shown when visibleOnlineRequests.length &gt; 0 |
| 190 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | Shown when dataMeta |
| 206 | button / button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | Shown unless loading · Shown when loadError |
| 210 | select | All Months {{months.map(month =&gt; &lt;option key={month} value={month}&gt;{monthLabel(month)}&lt;/option&gt;)}} | onChange event =&gt; setMonthFilter(event.target.value) | Shown unless loading · Shown unless loadError |
| 222 | div | {{branch}} {{branchData[branch].sessions}} sessions · {{branchData[branch].attendance}} attendance | onClick () =&gt; { setSelectedBranch(branch); setDateFilter('All Dates'); setSearchQuery(''); } | Shown unless loading · Shown unless loadError · Shown unless branchList.length === 0 |
| 250 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | — |
| 262 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | Shown when dataMeta |
| 274 | select | {{uniqueDates.map((d, i) =&gt; &lt;option key={i} value={d}&gt;{d}&lt;/option&gt;)}} | onChange (e) =&gt; setDateFilter(e.target.value) | — |
| 280 | input / text | Search student or notes... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |

### features/placements/Vacancies.jsx

API paths referenced in this component: `/api/tpo/vacancies/`, `/api/tpo/vacancies/add`, `/api/tpo/vacancies`, `/api/tpo/applications`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 40 | button | Reload Page | onClick () =&gt; window.location.reload() | — |
| 173 | input / type | — | onChange event =&gt; updateField(name, event.target.value) [updateField@163] | — |
| 184 | select | {{placeholder}} {{form[name] && !options.includes(form[name]) && &lt;option value={form[name]}&gt;{form[name]} (current value)&lt;/option&gt;}} {{options.map(option =&gt; &lt;option key={option} value={option}&gt;{option}&lt;/option&gt;)}} | onChange event =&gt; updateField(name, event.target.value) [updateField@163] | — |
| 226 | div | {{field('Date', 'date', &lt;input style={inputStyle} type="text" value={form.date} readOnly aria-readonly="true" /&gt;)}} {{field('Company Logo', 'companyLogo', &lt;div&gt; {vacancyToEdit?.companyLogo && !companyLogo && &lt;div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: }} {{field('Company Name', 'companyName', textInput('companyName'))}} {{field('Company Contact', 'companyContact', textInput('companyContact', 'tel'))}} {{field('Company Mail ID', 'companyMailId', textInput('companyMailId', 'email'))}} {{field('Company Contact Person', 'companyContactPerson', textInput('companyContactPerson'))}} {{field('Company Website', 'companyWebsite', textInput('companyWebsite', vacancyToEdit ? 'text' : 'url', { placeholder: 'https://www.example.com' }))}} {{field('Course', 'course', selectInput('course', 'Select course', courses))}} {{field('Position', 'position', textInput('position'))}} {{field('State', 'state', selectInput('state', 'Select state', states))}} {{field('Opening At (Location)', 'location', textInput('location'))}} {{field('No. of Openings', 'openings', selectInput('openings', 'Select number of openings', ['01', '01 - 02', '01 - 05', '05 +']))}} {{field('Qualification', 'qualification', textInput('qualification'))}} {{field('Salary', 'salary', textInput('salary'))}} {{field('Gender Preference', 'genderPreference', selectInput('genderPreference', 'Select preference', ['Preferred both Male & female candidates', 'Preferred Male candidates}} {{field('Placement Officer', 'placementOfficer', &lt;input style={inputStyle} value={currentOfficer \|\| ''} readOnly aria-readonly="true" placeholder="Signed-in placement offic}} Work Mode * {{[...new Set(['Work at Office', 'Work from Home', 'Hybrid', ...(form.workMode && !['Work at Office', 'Work from Home', 'Hybrid'].includes(form.workMode) ? [form.workMode] }} Experience * {{['Fresher', 'Experienced', 'Other'].map(option =&gt; ( &lt;label key={option} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e2e8f0' }}&gt; &lt;input type="radi}} {{form.experience === 'Other' && &lt;input className="premium-input" style={{ ...inputStyle, marginTop: '12px' }} value={form.experienceOther} onChange={event =&gt; updateField('}} {{field('Job Description', 'jobDescription', &lt;textarea className="premium-input" style={{ ...inputStyle, minHeight: '130px', resize: 'vertical' }} value={form.jobDescriptio}} {{field('Interview Date', 'interviewPlan', selectInput('interviewPlan', 'Choose interview status', ['Will Inform Once Scheduled', 'Interview Scheduled']))}} {{form.interviewPlan === 'Interview Scheduled' && field('Scheduled Interview Date', 'interviewDate', &lt;DateInput className="premium-input" style={inputStyle} value={form.int}} {{field('Last Date', 'lastDate', &lt;DateInput className="premium-input" style={inputStyle} value={form.lastDate} onChange={event =&gt; updateField('lastDate', event.target.value}} {{errorMessage && &lt;div role="alert" style={{ marginTop: '16px', padding: '12px 14px', color: '#fecaca', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,6}} Cancel {{saving ? &lt;&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Saving…&lt;/&gt; : vacancyToEdit ? 'Save Changes' : 'Submit Opening'}} {{`.vacancy-modal-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 16px}.vacancy-radio-row{display:flex;flex-wrap:wrap;gap:18px}@media(max-width:680}} | onClick event =&gt; { if (event.target === event.currentTarget) onClose(); } | — |
| 227 | form | {{vacancyToEdit ? 'Edit Vacancy' : 'Add Vacancy'}} {{vacancyToEdit ? `Update ${vacancyToEdit.company \|\| 'this opening'} in the placement portal` : 'Create a hiring opening in the placement portal'}} {{field('Date', 'date', &lt;input style={inputStyle} type="text" value={form.date} readOnly aria-readonly="true" /&gt;)}} {{field('Company Logo', 'companyLogo', &lt;div&gt; {vacancyToEdit?.companyLogo && !companyLogo && &lt;div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: }} {{field('Company Name', 'companyName', textInput('companyName'))}} {{field('Company Contact', 'companyContact', textInput('companyContact', 'tel'))}} {{field('Company Mail ID', 'companyMailId', textInput('companyMailId', 'email'))}} {{field('Company Contact Person', 'companyContactPerson', textInput('companyContactPerson'))}} {{field('Company Website', 'companyWebsite', textInput('companyWebsite', vacancyToEdit ? 'text' : 'url', { placeholder: 'https://www.example.com' }))}} {{field('Course', 'course', selectInput('course', 'Select course', courses))}} {{field('Position', 'position', textInput('position'))}} {{field('State', 'state', selectInput('state', 'Select state', states))}} {{field('Opening At (Location)', 'location', textInput('location'))}} {{field('No. of Openings', 'openings', selectInput('openings', 'Select number of openings', ['01', '01 - 02', '01 - 05', '05 +']))}} {{field('Qualification', 'qualification', textInput('qualification'))}} {{field('Salary', 'salary', textInput('salary'))}} {{field('Gender Preference', 'genderPreference', selectInput('genderPreference', 'Select preference', ['Preferred both Male & female candidates', 'Preferred Male candidates}} {{field('Placement Officer', 'placementOfficer', &lt;input style={inputStyle} value={currentOfficer \|\| ''} readOnly aria-readonly="true" placeholder="Signed-in placement offic}} Work Mode * {{[...new Set(['Work at Office', 'Work from Home', 'Hybrid', ...(form.workMode && !['Work at Office', 'Work from Home', 'Hybrid'].includes(form.workMode) ? [form.workMode] }} Experience * {{['Fresher', 'Experienced', 'Other'].map(option =&gt; ( &lt;label key={option} style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#e2e8f0' }}&gt; &lt;input type="radi}} {{form.experience === 'Other' && &lt;input className="premium-input" style={{ ...inputStyle, marginTop: '12px' }} value={form.experienceOther} onChange={event =&gt; updateField('}} {{field('Job Description', 'jobDescription', &lt;textarea className="premium-input" style={{ ...inputStyle, minHeight: '130px', resize: 'vertical' }} value={form.jobDescriptio}} {{field('Interview Date', 'interviewPlan', selectInput('interviewPlan', 'Choose interview status', ['Will Inform Once Scheduled', 'Interview Scheduled']))}} {{form.interviewPlan === 'Interview Scheduled' && field('Scheduled Interview Date', 'interviewDate', &lt;DateInput className="premium-input" style={inputStyle} value={form.int}} {{field('Last Date', 'lastDate', &lt;DateInput className="premium-input" style={inputStyle} value={form.lastDate} onChange={event =&gt; updateField('lastDate', event.target.value}} {{errorMessage && &lt;div role="alert" style={{ marginTop: '16px', padding: '12px 14px', color: '#fecaca', background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,6}} Cancel {{saving ? &lt;&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Saving…&lt;/&gt; : vacancyToEdit ? 'Save Changes' : 'Submit Opening'}} | onSubmit handleSubmit [handleSubmit@190] → /api/tpo/vacancies/, /api/tpo/vacancies/add | — |
| 233 | button / button | Close vacancy form | onClick onClose | — |
| 237 | input / text | — | Form field | — |
| 240 | input / file | — | onChange event =&gt; setCompanyLogo(event.target.files?.[0] \|\| null) | — |
| 255 | input | Signed-in placement officer | Form field | — |
| 263 | input / radio | workMode | onChange () =&gt; updateField('workMode', option) [updateField@163] | — |
| 274 | input / radio | experience | onChange () =&gt; updateField('experience', option) [updateField@163] | — |
| 278 | input | Specify experience | onChange event =&gt; updateField('experienceOther', event.target.value) [updateField@163] | Shown when form.experience === 'Other' |
| 281 | textarea | — | onChange event =&gt; updateField('jobDescription', event.target.value) [updateField@163] | — |
| 285 | DateInput | — | onChange event =&gt; updateField('interviewDate', event.target.value) [updateField@163] | Shown when form.interviewPlan === 'Interview Scheduled' |
| 286 | DateInput | — | onChange event =&gt; updateField('lastDate', event.target.value) [updateField@163] | — |
| 291 | button / button | Cancel | onClick onClose | — |
| 292 | button / submit | {{saving ? &lt;&gt;&lt;CircleNotch size={18} className="ph-spin" /&gt; Saving…&lt;/&gt; : vacancyToEdit ? 'Save Changes' : 'Submit Opening'}} | form submit handleSubmit [handleSubmit@190] → /api/tpo/vacancies/, /api/tpo/vacancies/add | Disabled when saving |
| 569 | button | Add Opening | onClick () =&gt; { setOpeningNotice(''); setOpeningNoticeIsError(false); setVacancyBeingEdited(null); setIsCreateVacancyOpen(true); } | Shown when canAddOpening |
| 608 | button | Active Openings ( {{totalActiveOpenings}} ) | onClick () =&gt; setActiveTab('Open') | — |
| 609 | button | Expired / Closed ( {{totalExpiredOpenings}} ) | onClick () =&gt; setActiveTab('Expired') | — |
| 613 | input / text | Search ID, Role, Company... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 616 | select | {{isCourseSpecific ? ( &lt;&gt;&lt;option value="All"&gt;All My Courses&lt;/option&gt;{assignedDomains.map(c =&gt; &lt;option key={c} value={c}&gt;{c}&lt;/option&gt;)}&lt;/&gt; ) : ( &lt;&gt; &lt;option value="All"&gt;All M}} | onChange (e) =&gt; setCourseFilter(e.target.value) | Shown when !isCourseSpecific \|\| assignedDomains.length &gt; 1 |
| 634 | select | All TPOs {{uniqueTPOs.map((tpo, i) =&gt; &lt;option key={i} value={tpo}&gt;{tpo}&lt;/option&gt;)}} | onChange (e) =&gt; setTpoFilter(e.target.value) | Shown when isSuperAdmin · Shown when !hideTpoFilter |
| 638 | select | All Time {{uniqueMonths.map((m, i) =&gt; &lt;option key={i} value={m}&gt;{m}&lt;/option&gt;)}} | onChange (e) =&gt; setMonthYearFilter(e.target.value) | Shown when isSuperAdmin |
| 690 | img | `${String(v.company \|\| 'Company')} logo` | onError event =&gt; { event.currentTarget.remove(); } | Shown unless loading · Shown unless Object.keys(groupedVacs).length === 0 · Shown when companyLogo |
| 712 | div | {{applicantCount}} Applied | onClick () =&gt; { setSelectedJob(v); setIsApplicantsModalOpen(true); } | Shown unless loading · Shown unless Object.keys(groupedVacs).length === 0 |
| 719 | button | {{isExpired ? &lt;Prohibit size={18}/&gt; : &lt;Eye size={18} /&gt;}} Details | onClick () =&gt; { if(!isExpired) { setSelectedJob(v); setIsJobDetailsModalOpen(true); } } | Disabled when isExpired · Shown unless loading · Shown unless Object.keys(groupedVacs).length === 0 |
| 722 | button | View List | onClick () =&gt; { setSelectedJob(v); setIsApplicantsModalOpen(true); } | Shown unless loading · Shown unless Object.keys(groupedVacs).length === 0 |
| 726 | button | Edit Opening | onClick () =&gt; { setVacancyBeingEdited(v); setIsCreateVacancyOpen(true); } | Shown unless loading · Shown unless Object.keys(groupedVacs).length === 0 · Shown when canManageThisVacancy |
| 729 | button | {{isTpo ? 'Request Deletion' : 'Delete Opening'}} | onClick () =&gt; deleteVacancy(v) [deleteVacancy@352] → /api/tpo/vacancies/ | Shown unless loading · Shown unless Object.keys(groupedVacs).length === 0 · Shown when canManageThisVacancy |
| 744 | VacancyCreateModal | — | onClose () =&gt; { setIsCreateVacancyOpen(false); setVacancyBeingEdited(null); } · onCreated (vacancy, result, wasEdited) =&gt; { if (wasEdited) { const originalId = vacancyBeingEdited?.id; setVacancies(previous =&gt; previous.map(item =&gt; String(item.id) === String(originalId) ? { ...item, ...vacancy, hasJobId: true } : item)); setOpeningNoticeIsError(false); setOpeningNo | Shown when isCreateVacancyOpen |
| 766 | div | {{selectedJob.description && ( &lt;div className="modal-desc-box"&gt; &lt;div className="desc-title"&gt;Job Description&lt;/div&gt; &lt;div className="desc-content"&gt;{String(selectedJob.descript}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsJobDetailsModalOpen(false); } | Shown when isJobDetailsModalOpen && selectedJob |
| 773 | button | — | onClick () =&gt; setIsJobDetailsModalOpen(false) | Shown when isJobDetailsModalOpen && selectedJob |
| 798 | div | {{applicantsLoading ? ( &lt;div className="empty-state-card" role="status" style={{ background: 'transparent', border: 'none' }}&gt; &lt;CircleNotch size={38} className="ph-spin" st}} | onClick (e) =&gt; { if(e.target === e.currentTarget) setIsApplicantsModalOpen(false); } | Shown when isApplicantsModalOpen && selectedJob |
| 805 | button / button | — | onClick () =&gt; setIsApplicantsModalOpen(false) | Shown when isApplicantsModalOpen && selectedJob |
| 831 | a | Call | Open `tel:${app.phone}` | Shown when isApplicantsModalOpen && selectedJob · Shown unless applicantsLoading · Shown unless applicantsError · Shown when appsMap[String(selectedJob.id \|\| '').trim()] && appsMap[String(selectedJob.id \|\| '').trim()].length &gt; 0 · Shown when app.phone |
| 836 | a | Email | Open `mailto:${app.email}` | Shown when isApplicantsModalOpen && selectedJob · Shown unless applicantsLoading · Shown unless applicantsError · Shown when appsMap[String(selectedJob.id \|\| '').trim()] && appsMap[String(selectedJob.id \|\| '').trim()].length &gt; 0 · Shown when app.email |

### features/public/Login.jsx

API paths referenced in this component: `/api/auth/login`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 91 | video | IPCS Global introduction | onTimeUpdate (event) =&gt; { if (event.target.duration - event.target.currentTime &lt;= 1) setVideoOpacity(0); } · onEnded navigateToLanding [navigateToLanding@31] · onError navigateToLanding [navigateToLanding@31] | — |
| 129 | img | Talenzo | onError () =&gt; setTalenzoLogoError(true) | Shown when !isLoginPage · Shown unless talenzoLogoError |
| 134 | Link | Explore placements | Open /placements | Shown when !isLoginPage |
| 135 | Link | Hire from IPCS | Open /placements#hire-from-us | Shown when !isLoginPage |
| 159 | Link | Back to home | Open / | Shown unless !isLoginPage |
| 169 | form | Official email Password {{error && &lt;div className="portal-login-error" role="alert"&gt;{error}&lt;/div&gt;}} {{loading ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Signing in…&lt;/&gt; : &lt;&gt;Sign in &lt;ArrowRight size={18} weight="bold" /&gt;&lt;/&gt;}} | onSubmit handleLogin [handleLogin@52] → /api/auth/login | Shown unless !isLoginPage |
| 171 | input / text | name@ipcsglobal.com | onChange (event) =&gt; setLoginId(event.target.value) | Shown unless !isLoginPage |
| 173 | input / password | Enter your password | onChange (event) =&gt; setPassword(event.target.value) | Shown unless !isLoginPage |
| 175 | button / submit | {{loading ? &lt;&gt;&lt;CircleNotch size={19} className="ph-spin" /&gt; Signing in…&lt;/&gt; : &lt;&gt;Sign in &lt;ArrowRight size={18} weight="bold" /&gt;&lt;/&gt;}} | form submit handleLogin [handleLogin@52] → /api/auth/login | Disabled when loading · Shown unless !isLoginPage |

### features/public/PublicSiteHeader.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 26 | Link | IPCS Global home | onClick () =&gt; setMenuOpen(false) · Open / | — |
| 29 | button / button | menuOpen ? 'Close navigation' : 'Open navigation' | onClick () =&gt; setMenuOpen(value =&gt; !value) | — |
| 36 | Link | {{link.label}} | onClick () =&gt; setMenuOpen(false) · Open link.to | — |
| 38 | Link | Hire from us | onClick () =&gt; setMenuOpen(false) · Open /placements#hire-from-us | — |
| 41 | Link | Employee Login | onClick () =&gt; setMenuOpen(false) · Open /login | — |

### features/public/PublicSiteSections.jsx

API paths referenced in this component: `/api/public/corporate-training-inquiries`, `/api/public/hiring-inquiries`, `/api/public/partners`, `/api/public/placement-team`, `/api/public/openings`, `/api/public/magazines`, `/api/public/placement-posters`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 247 | div | {{submitted ? &lt;div className="public-corporate-inquiry-success" role="status"&gt;&lt;span&gt;&lt;CheckCircle size={28} weight="fill" /&gt;&lt;/span&gt;&lt;h3&gt;Thank you for reaching out.&lt;/h3&gt;&lt;p&gt;You}} | onMouseDown event =&gt; { if (event.target === event.currentTarget && !submitting) onClose(); } | — |
| 249 | button / button | Close inquiry form | onClick onClose | Disabled when submitting |
| 250 | button / button | Done | onClick onClose | Shown when submitted |
| 250 | form | Full name * Company / organization * Work email * Phone / WhatsApp Location Training area * {{['Industrial Automation', 'PLC & SCADA', 'Robotics', 'Building Management Systems', 'Embedded Systems & IoT', 'Digital Marketing with AI', 'Customized programme', 'Other'}} Approximate team size What would you like your team to learn? Website {{error && &lt;p className="public-corporate-inquiry-error" role="alert"&gt;{error}&lt;/p&gt;}} We’ll use these details only to respond to your training inquiry. {{submitting ? 'Sending…' : 'Send inquiry'}} | onSubmit submitInquiry [submitInquiry@281] → /api/public/hiring-inquiries | Shown unless submitted |
| 252 | input | name | onChange updateField [updateField@280] | Shown unless submitted |
| 253 | input | company | onChange updateField [updateField@280] | Shown unless submitted |
| 254 | input / email | email | onChange updateField [updateField@280] | Shown unless submitted |
| 255 | input / tel | phone | onChange updateField [updateField@280] | Shown unless submitted |
| 256 | input | location | onChange updateField [updateField@280] | Shown unless submitted |
| 257 | select | Choose a topic {{['Industrial Automation', 'PLC & SCADA', 'Robotics', 'Building Management Systems', 'Embedded Systems & IoT', 'Digital Marketing with AI', 'Customized programme', 'Other'}} | onChange updateField [updateField@280] | Shown unless submitted |
| 258 | input | e.g. 15 participants | onChange updateField [updateField@280] | Shown unless submitted |
| 259 | textarea | Share your goals, preferred format, or timeframe. | onChange updateField [updateField@280] | Shown unless submitted |
| 261 | input | website | onChange updateField [updateField@280] | Shown unless submitted |
| 263 | button / submit | {{submitting ? 'Sending…' : 'Send inquiry'}} | form submit submitInquiry [submitInquiry@281] → /api/public/hiring-inquiries | Disabled when submitting · Shown unless submitted |
| 301 | button / button | Submit another request | onClick () =&gt; setSubmitted(false) | Shown when submitted |
| 301 | form | Company name * Company website Contact person * Work email * Phone / WhatsApp * Job location Position / role * Course or skills needed * Number of openings * Work mode {{['Work at Office', 'Hybrid', 'Remote', 'Field / Site'].map(mode =&gt; &lt;option key={mode} value={mode}&gt;{mode}&lt;/option&gt;)}} Application deadline Qualification Experience needed Salary / range Gender preference, if any Job description / responsibilities Additional notes Website {{error && &lt;p className="public-corporate-inquiry-error" role="alert"&gt;{error}&lt;/p&gt;}} We’ll use this information to respond to your hiring request and coordinate with the assigned placement officer. {{submitting ? 'Sending…' : 'Send hiring request'}} | onSubmit submitInquiry [submitInquiry@281] → /api/public/hiring-inquiries | Shown unless submitted |
| 303 | input | company | onChange updateField [updateField@280] | Shown unless submitted |
| 304 | input / url | https:// | onChange updateField [updateField@280] | Shown unless submitted |
| 305 | input | contactPerson | onChange updateField [updateField@280] | Shown unless submitted |
| 306 | input / email | email | onChange updateField [updateField@280] | Shown unless submitted |
| 307 | input / tel | phone | onChange updateField [updateField@280] | Shown unless submitted |
| 308 | input | location | onChange updateField [updateField@280] | Shown unless submitted |
| 309 | input | position | onChange updateField [updateField@280] | Shown unless submitted |
| 310 | input | e.g. Industrial Automation, PLC, SCADA | onChange updateField [updateField@280] | Shown unless submitted |
| 311 | input / number | openingCount | onChange updateField [updateField@280] | Shown unless submitted |
| 312 | select | Choose work mode {{['Work at Office', 'Hybrid', 'Remote', 'Field / Site'].map(mode =&gt; &lt;option key={mode} value={mode}&gt;{mode}&lt;/option&gt;)}} | onChange updateField [updateField@280] | Shown unless submitted |
| 313 | input / date | lastDate | onChange updateField [updateField@280] | Shown unless submitted |
| 314 | input | qualification | onChange updateField [updateField@280] | Shown unless submitted |
| 315 | input | e.g. Fresher or 1–2 years | onChange updateField [updateField@280] | Shown unless submitted |
| 316 | input | salary | onChange updateField [updateField@280] | Shown unless submitted |
| 317 | input | genderPreference | onChange updateField [updateField@280] | Shown unless submitted |
| 318 | textarea | Describe the work, required skills, and selection process. | onChange updateField [updateField@280] | Shown unless submitted |
| 319 | textarea | Preferred interview dates, joining timeline, or anything else we should know. | onChange updateField [updateField@280] | Shown unless submitted |
| 321 | input | websiteTrap | onChange updateField [updateField@280] | Shown unless submitted |
| 323 | button / submit | {{submitting ? 'Sending…' : 'Send hiring request'}} | form submit submitInquiry [submitInquiry@281] → /api/public/hiring-inquiries | Disabled when submitting · Shown unless submitted |
| 352 | img | `${person.name} profile` | onError event =&gt; { event.currentTarget.style.display = 'none'; } | Shown when profilePhotoUrl |
| 361 | a | Connect | Open person.linkedin.startsWith('http') ? person.linkedin : `https://${person.linkedin}` | Shown when person.linkedin |
| 362 | a | Call | Open teamPhoneHref(person.phone) | Shown when person.phone |
| 363 | a | Email | Open `mailto:${person.email}` | Shown when person.email |
| 364 | a | WhatsApp | Open teamWhatsappHref(person.phone) | Shown when person.phone |
| 415 | img | `${vacancy.company} logo` | onError event =&gt; { event.currentTarget.style.display = 'none'; } | Shown when logo |
| 433 | img | `${partner.companyName} logo` | onError event =&gt; { event.currentTarget.style.display = 'none'; } | Shown when logo |
| 708 | button / button | Talk with our team | onClick () =&gt; setCorporateInquiryOpen(true) | Shown when page === 'corporate-training' |
| 708 | a | Explore programs | Open #training-programs | Shown when page === 'corporate-training' |
| 738 | Link | Discover IPCS Global | Open /about | Shown when page === 'corporate-training' |
| 751 | button / button | `Play corporate training video ${index + 1}` | onClick () =&gt; setActiveCorporateVideoKey(video.key) | Shown when page === 'corporate-training' · Shown unless activeCorporateVideoKey === video.key |
| 752 | a | Open video | Open embedUrl | Shown when page === 'corporate-training' |
| 764 | button / button | `View ${photo.group} training photo ${photo.index + 1}` | onClick () =&gt; { setActiveCorporateVideoKey(null); setActiveCorporatePhotoIndex(corporateTrainingPhotos.indexOf(photo)); setCorporatePhotoGalleryOpen(true); } | Shown when page === 'corporate-training' |
| 765 | img | `IPCS Global ${photo.group} BMS training event, photo ${photo.index + 1}` | onError event =&gt; { event.currentTarget.closest('.public-corporate-photo-card')?.classList.add('is-unavailable'); } | Shown when page === 'corporate-training' |
| 771 | button / button | See all photos | onClick () =&gt; { setActiveCorporateVideoKey(null); setActiveCorporatePhotoIndex(null); setCorporatePhotoGalleryOpen(true); } | Shown when page === 'corporate-training' |
| 783 | button / button | Connect with our team | onClick () =&gt; setCorporateInquiryOpen(true) | Shown when page === 'corporate-training' |
| 803 | a | Learn more about our Team | Open #team | Shown when ['about', 'all'].includes(page) |
| 889 | Link | Meet our hiring partners | Open #partners | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when page === 'placement' |
| 899 | Link | Explore Talentino media | Open /placements/media?category=talentino | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) |
| 908 | Link | Explore | Open target | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) |
| 914 | Link | ← Back to placements | Open /placements | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when page !== 'placement-media' · Shown when posterGalleryPage |
| 925 | a | poster.name | Open `${API_BASE}${poster.imageUrl}` | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when page !== 'placement-media' · Shown unless postersLoading · Shown unless postersError · Shown unless posters.length === 0 · Shown when page === 'placement' |
| 934 | a | poster.name | Open `${API_BASE}${poster.imageUrl}` | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when page !== 'placement-media' · Shown unless postersLoading · Shown unless postersError · Shown unless posters.length === 0 · Shown unless page === 'placement' |
| 940 | Link | See all posters | Open /placements/posters | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when page !== 'placement-media' · Shown when !postersLoading && !postersError && posterTotal &gt; 6 && page === 'placement' |
| 941 | button / button | Load more posters | onClick () =&gt; loadMore('posters') [loadMore@669] → /api/public/partners, /api/public/placement-posters | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when page !== 'placement-media' · Shown when !postersLoading && posterGalleryPage && posterNextOffset !== null |
| 947 | Link | {{label}} | Open `${mediaBasePath}?category=${key}` | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when mediaPage |
| 948 | button / button | {{label}} | onClick () =&gt; { setMediaTab(key); setMediaOpen(true); setMediaItems([]); setMediaLoaded(false); setMediaLoading(true); setMediaError(false); } | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown unless mediaPage |
| 959 | img | — | onError event =&gt; { const fallback = `https://drive.google.com/thumbnail?id=${encodeURIComponent(item.id)}&sz=w640`; if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback; else event.currentTarget.style.display = 'none'; } | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · Shown unless mediaError · Shown unless !mediaLoaded && !mediaPage · Shown unless mediaLoaded && !mediaItems.length · Shown when page === 'placement' · Shown when item.mediaType === 'video' |
| 968 | button / button | `Play ${item.name}` | onClick () =&gt; !duplicate && openVideo(item) [openVideo@487] | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · Shown unless mediaError · Shown unless !mediaLoaded && !mediaPage · Shown unless mediaLoaded && !mediaItems.length · Shown when page === 'placement' · Shown when item.mediaType === 'video' |
| 969 | Link | {{preview}} | Open `${mediaBasePath}?category=${placementCategory}` | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · Shown unless mediaError · Shown unless !mediaLoaded && !mediaPage · Shown unless mediaLoaded && !mediaItems.length · Shown when page === 'placement' · Shown unless item.mediaType === 'video' |
| 972 | button / button | `Play ${item.name}` | onClick () =&gt; openVideo(item) [openVideo@487] | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · Shown unless mediaError · Shown unless !mediaLoaded && !mediaPage · Shown unless mediaLoaded && !mediaItems.length · Shown unless page === 'placement' · Shown when item.mediaType === 'video' |
| 972 | a | — | Open `${API_BASE}${item.imageUrl}` | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown unless mediaLoading \|\| ((mediaPage \|\| mediaOpen) && !mediaLoaded) · Shown unless mediaError · Shown unless !mediaLoaded && !mediaPage · Shown unless mediaLoaded && !mediaItems.length · Shown unless page === 'placement' · Shown unless item.mediaType === 'video' |
| 975 | Link | See all {{mediaItems.some(item =&gt; item.mediaType === 'video') ? 'videos' : 'media'}} | Open `${mediaBasePath}?category=${placementCategory}` | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when mediaLoaded && mediaItems.length &gt; 0 && !mediaPage |
| 976 | button / button | Load more | onClick () =&gt; loadMore('media') [loadMore@669] → /api/public/partners, /api/public/placement-posters | Shown when ['placement', 'placement-gallery', 'placement-media', 'all'].includes(page) · Shown when mediaPage && mediaLoaded && mediaItems.length &gt; 0 · Shown when mediaNextOffset !== null |
| 987 | Link | Client stories | Open /partners/media?category=clients | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when !partnerPreviewPage |
| 987 | Link | Become a partner | Open /placements#recruiter-partnerships | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when !partnerPreviewPage |
| 989 | Link | ← Back to partners | Open /partners | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when partnerListPage |
| 1014 | Link | See all hiring partners | Open /partners/all | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when !partnerDirectoryPage && partnerCarouselPage && !partnersLoading && !partnersError && partnerTotal &gt; 0 |
| 1015 | Link | See all hiring partners | Open /partners/all | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when !partnerDirectoryPage && !partnerCarouselPage && partnerTotal &gt; partners.length |
| 1016 | Link | View more companies | Open /partners/all | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when partnerPreviewPage && !partnersLoading && !partnersError |
| 1017 | button / button | Load more partners | onClick () =&gt; loadMore('partners') [loadMore@669] → /api/public/partners, /api/public/placement-posters | Shown when ['partners', 'partners-all', 'hiring', 'placement', 'all'].includes(page) · Shown when partnerDirectoryPage && partnerNextOffset !== null |
| 1025 | Link | ← Back to hiring partners | Open /partners | Shown when partnerMediaPage |
| 1027 | Link | {{label}} | Open `/partners/media?category=${key}` | Shown when partnerMediaPage |
| 1033 | button / button | `Play ${item.name}` | onClick () =&gt; setSelectedVideo(item) | Shown when partnerMediaPage · Shown unless mediaLoading \|\| !mediaLoaded · Shown unless mediaError · Shown unless !mediaItems.length · Shown when item.mediaType === 'video' |
| 1033 | a | — | Open `${API_BASE}${item.imageUrl}` | Shown when partnerMediaPage · Shown unless mediaLoading \|\| !mediaLoaded · Shown unless mediaError · Shown unless !mediaItems.length · Shown unless item.mediaType === 'video' |
| 1036 | button / button | Load more | onClick () =&gt; loadMore('media') [loadMore@669] → /api/public/partners, /api/public/placement-posters | Shown when partnerMediaPage · Shown when mediaLoaded && mediaItems.length &gt; 0 · Shown when mediaNextOffset !== null |
| 1056 | a | `Open IZIAR e-magazine ${magazineEditionTitle(magazine.name)}` | Open magazine.webViewUrl \|\| `https://drive.google.com/file/d/${encodeURIComponent(magazine.id)}/view?usp=sharing` | Shown when ['updates', 'all'].includes(page) · Shown unless magazinesLoading · Shown unless magazinesError · Shown when magazines.length |
| 1057 | img | — | onError event =&gt; { event.currentTarget.style.display = 'none'; } | Shown when ['updates', 'all'].includes(page) · Shown unless magazinesLoading · Shown unless magazinesError · Shown when magazines.length |
| 1061 | a | Browse all IZIAR editions in Drive | Open magazineFolderUrl | Shown when ['updates', 'all'].includes(page) |
| 1068 | Link | Explore placements | Open /placements | Shown when ['updates', 'all'].includes(page) |
| 1075 | Link | ← Back to placements | Open /placements#vacancies | Shown when ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · Shown when openingsPage |
| 1076 | input | Search opportunities | onChange event =&gt; setVacancySearch(event.target.value) | Shown when ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · Shown when openingsPage && !vacanciesLoading && !vacanciesError |
| 1095 | Link | See all career opportunities | Open /openings | Shown when ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · Shown when openingCarouselPage |
| 1096 | Link | Browse all opportunities | Open /openings | Shown when ['vacancies', 'hiring', 'placement', 'openings'].includes(page) · Shown when placementLandingPage && allOpenings.length &gt; visibleVacancyCount |
| 1100 | CorporateTrainingInquiryModal | — | onClose () =&gt; setCorporateInquiryOpen(false) | Shown when corporateInquiryOpen |
| 1101 | div | {{videoPlaybackError ? &lt;iframe src={`https://drive.google.com/file/d/${encodeURIComponent(selectedVideo.id)}/preview`} title={selectedVideo.name} allow="autoplay; encrypted}} | onClick event =&gt; { if (event.target === event.currentTarget) setSelectedVideo(null); } | Shown when selectedVideo |
| 1103 | button / button | Close video | onClick () =&gt; setSelectedVideo(null) | Shown when selectedVideo |
| 1104 | video | selectedVideo.name | onError () =&gt; setVideoPlaybackError(true) | Shown when selectedVideo · Shown unless videoPlaybackError |
| 1107 | div | {{activeCorporatePhotoIndex === null ? &lt;div className="public-corporate-gallery-grid"&gt;{corporateTrainingPhotos.map((photo, index) =&gt; &lt;button type="button" className="public}} | onMouseDown event =&gt; { if (event.target === event.currentTarget) setCorporatePhotoGalleryOpen(false); } | Shown when corporatePhotoGalleryOpen |
| 1109 | button / button | Close photo gallery | onClick () =&gt; setCorporatePhotoGalleryOpen(false) | Shown when corporatePhotoGalleryOpen |
| 1111 | button / button | `Open ${photo.group} photo ${photo.index + 1}` | onClick () =&gt; setActiveCorporatePhotoIndex(index) | Shown when corporatePhotoGalleryOpen · Shown when activeCorporatePhotoIndex === null |
| 1111 | img | `IPCS Global ${photo.group} BMS training event` | onError event =&gt; { event.currentTarget.closest('.public-corporate-gallery-thumb')?.classList.add('is-unavailable'); } | Shown when corporatePhotoGalleryOpen · Shown when activeCorporatePhotoIndex === null |
| 1112 | button / button | Previous photo | onClick () =&gt; setActiveCorporatePhotoIndex((activeCorporatePhotoIndex + corporateTrainingPhotos.length - 1) % corporateTrainingPhotos.length) | Shown when corporatePhotoGalleryOpen · Shown unless activeCorporatePhotoIndex === null |
| 1112 | button / button | Next photo | onClick () =&gt; setActiveCorporatePhotoIndex((activeCorporatePhotoIndex + 1) % corporateTrainingPhotos.length) | Shown when corporatePhotoGalleryOpen · Shown unless activeCorporatePhotoIndex === null |
| 1112 | button / button | All photos | onClick () =&gt; setActiveCorporatePhotoIndex(null) | Shown when corporatePhotoGalleryOpen · Shown unless activeCorporatePhotoIndex === null |

### layouts/Layout.jsx

API paths referenced in this component: `/api/auth/verify-session`, `/api/tpo/notifications`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 249 | button / button | {{label}} | onClick () =&gt; toggleAdminSection(key) [toggleAdminSection@243] | Shown when canCollapseAdminNav |
| 255 | img | Profile | onError () =&gt; setImgError(true) | — |
| 263 | Navigate | — | Open /career-hub | — |
| 264 | Navigate | — | Open /assets/dashboard | — |
| 265 | Navigate | — | Open /dashboard | — |
| 266 | Navigate | — | Open /students | — |
| 267 | Navigate | — | Open /dashboard | — |
| 268 | Navigate | — | Open /exams/technical?view=results | — |
| 269 | Navigate | — | Open /exams | — |
| 272 | Navigate | — | Open /academic | — |
| 285 | img | Talenzo Logo | onError () =&gt; setTalenzoLogoError(true) | Shown unless talenzoLogoError |
| 290 | button | {{notifications.length &gt; 0 && &lt;span style={{ position: 'absolute', top: '-2px', right: '-2px', width: '10px', height: '10px', background: '#ef4444', borderRadius: '50%', bo}} | onClick () =&gt; setIsNotifOpen(!isNotifOpen) | — |
| 321 | div | {{renderAvatar()}} | onClick () =&gt; setIsDrawerOpen(true) | — |
| 335 | button / button | Dismiss notification | onClick () =&gt; setApprovalToast(null) | Shown when approvalToast |
| 339 | div | {{!location.pathname.startsWith('/assets') && !['/dashboard', '/trainer', '/academic'].includes(location.pathname) && location.pathname !== '/media/dashboard' && !location.}} {{children}} | onClick () =&gt; setIsNotifOpen(false) | — |
| 342 | button | Back to Dashboard | onClick () =&gt; navigate(defaultBackPath) | Shown when !location.pathname.startsWith('/assets') && !['/dashboard', '/trainer', '/academic'].includes(location.pathname) && location.pathname !== '/media/dashboard' && |
| 351 | div | {{!isDesignerWorkspace && !isAssetWorkspace && &lt;div className={`pd-nav-item ${location.pathname === dashboardPath \|\| location.pathname === '/dashboard' ? 'active' : ''}`} o}} {{isDesignerWorkspace && &lt;&gt; {navSectionHeading('designer-events', 'Events', { marginTop: '15px' })} &lt;div className={`pd-nav-item ${isActive('/events') === 'var(--accent-pri}} {{showPlacementAndAcademic && !isAssetWorkspace && ( &lt;&gt; {/* 🚨 PLACEMENT MENU */} {navSectionHeading('placement', 'Main Menu')} &lt;div className="pd-nav-section-content" hidd}} {{(isSuperAdmin \|\| isDesigner) && ( &lt;div className={`pd-nav-item ${location.pathname.startsWith('/media') ? 'active' : ''}`} onClick={() =&gt; handleNav('/media/dashboard')}&gt; }} {{(isSuperAdmin \|\| isBranchManager \|\| isAssetManager) && !isDesigner && !isTerritoryManager && ( &lt;div className={`pd-nav-item ${location.pathname.startsWith('/assets') ? 'a}} {{showManageAdmin && ( &lt;&gt; {navSectionHeading('system', 'System Admin', { marginTop: '15px' })} &lt;div className="pd-nav-section-content" hidden={!isAdminSectionOpen('system')}} {{isHiringInboxOwner && &lt;div className={`pd-nav-item ${isActive('/placement-reconciliation') === 'var(--accent-primary)' ? 'active' : ''}`} onClick={() =&gt; handleNav('/place}} {{!isAssetWorkspace && navSectionHeading('career', 'News & Games', { marginTop: '15px' })}} {{!isAssetWorkspace && &lt;div className="pd-nav-section-content" hidden={!isAdminSectionOpen('career')}&gt; &lt;div className={`pd-nav-item ${location.pathname.startsWith('/career-}} {{!isDesignerWorkspace && !isAssetWorkspace && &lt;&gt; {navSectionHeading('preferences', 'Preferences', { marginTop: '15px' })} &lt;div className="pd-nav-section-content" hidden={!}} Logout | onClick (e) =&gt; { if(e.target.classList.contains('premium-drawer-overlay')) setIsDrawerOpen(false); } | — |
| 355 | div | — | onClick () =&gt; setIsDrawerOpen(false) | — |
| 369 | div | Dashboard | onClick () =&gt; handleNav(dashboardPath) [handleNav@241] | Shown when !isDesignerWorkspace && !isAssetWorkspace |
| 372 | div | All Branch Events | onClick () =&gt; handleNav('/events') [handleNav@241] | Shown when isDesignerWorkspace |
| 380 | div | Students Directory | onClick () =&gt; handleNav('/students') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace |
| 381 | div | Issue Resolution | onClick () =&gt; handleNav('/issues') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when showIssues |
| 382 | div | Job & Drive Tracker | onClick () =&gt; handleNav('/tracker') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when showTracker |
| 383 | div | Reports | onClick () =&gt; handleNav('/reports') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when showReports |
| 384 | div | Placed Students | onClick () =&gt; handleNav('/placed') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace |
| 385 | div | Student Apps | onClick () =&gt; handleNav('/applications') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when showStudentApps |
| 386 | div | Hire from us requests | onClick () =&gt; handleNav('/hiring-inquiries') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when isHiringInboxOwner |
| 387 | div | Delete record approvals | onClick () =&gt; handleNav('/delete-approvals') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when isHiringInboxOwner |
| 388 | div | Student detail approvals | onClick () =&gt; handleNav('/student-edit-approvals') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when isHiringInboxOwner |
| 389 | div | Vacancies | onClick () =&gt; handleNav('/vacancies') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace |
| 390 | div | Placement Drives | onClick () =&gt; handleNav('/placement-drives') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when canViewPlacementDrives && (!isTpo \|\| isSuperAdmin) |
| 391 | div | Clients & Partners | onClick () =&gt; handleNav('/clients') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when canViewClients |
| 397 | div | Events | onClick () =&gt; handleNav('/events') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when !isSuperAdmin |
| 398 | div | Talentino | onClick () =&gt; handleNav('/talentino') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace |
| 399 | div | Training & Academics | onClick () =&gt; handleNav('/academic') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when isAcademicTrainer |
| 400 | div | Study Materials | onClick () =&gt; handleNav('/study-materials') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when showStudyMaterials |
| 401 | div | Exams Hub | onClick () =&gt; handleNav('/exams') [handleNav@241] | Shown when showPlacementAndAcademic && !isAssetWorkspace · Shown when showExams |
| 409 | div | Media & Design Studio | onClick () =&gt; handleNav('/media/dashboard') [handleNav@241] | Shown when isSuperAdmin \|\| isDesigner |
| 415 | div | Asset Management | onClick () =&gt; handleNav('/assets/dashboard') [handleNav@241] | Shown when (isSuperAdmin \|\| isBranchManager \|\| isAssetManager) && !isDesigner && !isTerritoryManager |
| 424 | div | Manage Branches | onClick () =&gt; handleNav('/branches') [handleNav@241] | Shown when showManageAdmin |
| 427 | div | Corporate Training | onClick () =&gt; handleNav('/admin/corporate-training') [handleNav@241] | Shown when showManageAdmin |
| 430 | div | Events | onClick () =&gt; handleNav('/events') [handleNav@241] | Shown when showManageAdmin |
| 433 | div | Manage Courses | onClick () =&gt; handleNav('/courses') [handleNav@241] | Shown when showManageAdmin |
| 436 | div | User Management | onClick () =&gt; handleNav('/users') [handleNav@241] | Shown when showManageAdmin |
| 439 | div | Security Logs | onClick () =&gt; handleNav('/security-logs') [handleNav@241] | Shown when showManageAdmin |
| 446 | div | Placement Reconciliation | onClick () =&gt; handleNav('/placement-reconciliation') [handleNav@241] | Shown when isHiringInboxOwner |
| 451 | div | News & Blog | onClick () =&gt; handleNav('/career-hub') [handleNav@241] | Shown when !isAssetWorkspace |
| 452 | div | GamePal | onClick () =&gt; handleNav('/game-pal') [handleNav@241] | Shown when !isAssetWorkspace |
| 457 | div | Settings | onClick () =&gt; handleNav('/settings') [handleNav@241] | Shown when !isDesignerWorkspace && !isAssetWorkspace |
| 466 | button | Logout | onClick handleLogout [handleLogout@240] | — |

### Student Portal

27 components with 604 control declarations.

#### Route declarations

| Path (parent → child) | Element | Source |
|---|---|---|
| / → / | &lt;Login /&gt; | App.jsx:45 |
| /signup → /signup | &lt;Signup /&gt; | App.jsx:46 |
| /reset-password → /reset-password | &lt;ResetPassword /&gt; | App.jsx:47 |
| /dashboard → /dashboard | &lt;DashboardLayout /&gt; | App.jsx:50 |
| /dashboard → (index) | &lt;DashboardHome /&gt; | App.jsx:51 |
| /dashboard → gamepal → gamepal | &lt;GamePalHub /&gt; | App.jsx:52 |
| /dashboard → industry-feed → industry-feed | &lt;IndustryFeed /&gt; | App.jsx:53 |
| /dashboard → materials → materials | &lt;StudyMaterials /&gt; | App.jsx:54 |
| /dashboard → vacancies → vacancies | &lt;JobVacancies /&gt; | App.jsx:55 |
| /dashboard → status → status | &lt;ApplicationStatus /&gt; | App.jsx:56 |
| /dashboard → talentino → talentino | &lt;TalentinoAttendance /&gt; | App.jsx:57 |
| /dashboard → events → events | &lt;EventsAndDrives /&gt; | App.jsx:58 |
| /dashboard → aptitude → aptitude | &lt;AssessmentCenter /&gt; | App.jsx:59 |
| /dashboard → profile → profile | &lt;StudentProfile /&gt; | App.jsx:60 |
| /dashboard → student-diary → student-diary | &lt;StudentDiary /&gt; | App.jsx:61 |
| /dashboard → leave → leave | &lt;LeaveApplications /&gt; | App.jsx:62 |
| /dashboard → guide → guide | &lt;GuideResources /&gt; | App.jsx:63 |
| /dashboard → settings → settings | &lt;Settings /&gt; | App.jsx:64 |
| /dashboard → help → help | &lt;HelpCenter /&gt; | App.jsx:65 |
| /dashboard → * → * | &lt;div className="portal-empty-state"&gt;&lt;h2&gt;Page not found&lt;/h2&gt;&lt;p&gt;Choose a section from the menu to continue.&lt;/p&gt;&lt;/div&gt; | App.jsx:66 |
| * → * | &lt;div className="portal-empty-state"&gt;&lt;h2&gt;Page not found&lt;/h2&gt;&lt;p&gt;This portal address is not available.&lt;/p&gt;&lt;/div&gt; | App.jsx:68 |

### components/layout/DashboardLayout.jsx

API paths referenced in this component: `/api/dashboard/data`, `/api/dashboard/drive-alerts`, `/api/dashboard/drive-response`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 459 | button | `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme` | onClick toggleTheme [toggleTheme@356] | — |
| 463 | button | `Notifications${unreadCount ? `, ${unreadCount} unread` : ''}` | onClick () =&gt; setNotificationsOpen((open) =&gt; !open) | — |
| 476 | button / button | Mark all read | onClick markNotificationsRead [markNotificationsRead@371] | Shown when notificationsOpen · Shown when notifications.length &gt; 0 |
| 481 | button / button | {{notification.title}} {{notification.description \|\| `${notification.type}${notification.date ? ` · ${notification.date}` : ''}`}} | onClick () =&gt; { setReadNotifications((previous) =&gt; [...new Set([...previous, notification.id])]); navigateTo(notification.path); } [navigateTo@362] | Shown when notificationsOpen · Shown when notifications.length |
| 497 | button / button | Enable browser alerts | onClick enableBrowserNotifications [enableBrowserNotifications@374] | Shown when notificationsOpen · Shown when notificationPermission === 'default' |
| 501 | button / button | View events | onClick () =&gt; navigateTo('/dashboard/events') [navigateTo@362] | Shown when notificationsOpen |
| 506 | button / button | Open profile and navigation | onClick () =&gt; setDrawerOpen(true) | — |
| 517 | Link | Back to dashboard | Open /dashboard | Shown when location.pathname !== '/dashboard' |
| 531 | button / button | {{tab.label}} | onClick () =&gt; navigateTo(tab.path) [navigateTo@362] | Shown when isNativeApp |
| 543 | button / button | Open all sections | onClick () =&gt; setDrawerOpen(true) | Shown when isNativeApp |
| 568 | button / button | Remind me later | onClick snoozeDrive [snoozeDrive@394] | Shown when drivePopup |
| 569 | button / button | Not interested | onClick () =&gt; respondToDrive('Not Interested') [respondToDrive@409] → /api/dashboard/drive-response | Shown when drivePopup |
| 571 | button / button | Upload resume | onClick () =&gt; navigateTo('/dashboard/profile') [navigateTo@362] | Shown when drivePopup · Shown when !user.resume \|\| user.resume === 'N/A' |
| 573 | button / button | Register | onClick () =&gt; respondToDrive('Registered') [respondToDrive@409] → /api/dashboard/drive-response | Shown when drivePopup · Shown unless !user.resume \|\| user.resume === 'N/A' |
| 581 | div | {{NAV_GROUPS.map((group) =&gt; ( &lt;div className="drawer-menu-group" key={group.label}&gt; &lt;div className="drawer-section-label"&gt;{group.label}&lt;/div&gt; {group.items.map((item) =&gt; { c}} Log Out Copyright © 2026 IPCS Global Talenzo | onClick (event) =&gt; { if (event.target === event.currentTarget) setDrawerOpen(false); } | — |
| 584 | button / button | Close navigation menu | onClick () =&gt; setDrawerOpen(false) | — |
| 602 | button / button | {{item.label}} › | onClick () =&gt; navigateTo(hash ? `${path}#${hash}` : path) [navigateTo@362] | — |
| 616 | button / button | Log Out | onClick handleLogout [handleLogout@357] | — |

### components/ui/DriveImage.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 10 | img | alt \|\| '' | onLoad (event) =&gt; { // Drive sometimes returns a tiny placeholder image with a successful HTTP response. if (event.currentTarget.naturalWidth &lt; 16 \|\| event.currentTarget.naturalHeight &lt; 16) nextCandidate(); } [nextCandidate@9] · onError nextCandidate [nextCandidate@9] | — |

### pages/auth/Login.jsx

API paths referenced in this component: `/api/auth/login`, `/api/auth/forgot-password`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 162 | video | — | onLoadedData () =&gt; setIsVideoReady(true) · onCanPlay () =&gt; setIsVideoReady(true) · onEnded finishLoginTransition [finishLoginTransition@83] · onError () =&gt; { setIsVideoReady(true); finishLoginTransition(); } [finishLoginTransition@83] | — |
| 206 | button | Login / Signup | onClick () =&gt; setShowAuthForm(true) | — |
| 274 | a | ipcstalenzo.com | Open https://ipcstalenzo.com | Shown unless !showAuthForm · Shown when isTestingPortal |
| 279 | form | Email ID Password Forgot password? {{isAuthenticating && &lt;span className="login-status-spinner" aria-hidden="true"&gt;&lt;/span&gt;}} {{isAuthenticating ? 'Signing in…' : 'Sign in →'}} {{status && &lt;div className={`login-auth-status ${status.type}`} role={status.type === 'error' ? 'alert' : 'status'} aria-live="polite"&gt; &lt;i className={`ph ${status.type === }} | onSubmit handleLogin [handleLogin@96] → /api/auth/login | Shown unless !showAuthForm · Shown when !isForgotPassword |
| 280 | input / email | student@ipcsglobal.com | onChange (e) =&gt; setEmail(e.target.value) | Shown unless !showAuthForm · Shown when !isForgotPassword |
| 283 | input / showPassword ? "text" : "password" | Enter password | onChange (e) =&gt; setPassword(e.target.value) | Shown unless !showAuthForm · Shown when !isForgotPassword |
| 284 | button / button | showPassword ? 'Hide password' : 'Show password' | onClick () =&gt; setShowPassword(!showPassword) | Shown unless !showAuthForm · Shown when !isForgotPassword |
| 287 | button / button | Forgot password? | onClick () =&gt; { setIsForgotPassword(true); setResetStatus(null); setStatus(null); } | Shown unless !showAuthForm · Shown when !isForgotPassword |
| 288 | button / submit | {{isAuthenticating && &lt;span className="login-status-spinner" aria-hidden="true"&gt;&lt;/span&gt;}} {{isAuthenticating ? 'Signing in…' : 'Sign in →'}} | form submit handleLogin [handleLogin@96] → /api/auth/login | Disabled when isAuthenticating · Shown unless !showAuthForm · Shown when !isForgotPassword |
| 297 | span | Create account | onClick () =&gt; navigate('/signup') | Shown unless !showAuthForm · Shown when !isForgotPassword |
| 303 | form | Student email ID {{isRequestingReset && &lt;span className="login-status-spinner" aria-hidden="true"&gt;&lt;/span&gt;}} {{isRequestingReset ? 'Sending secure link…' : 'Email reset link'}} {{resetStatus && &lt;div className={`login-auth-status ${resetStatus.type}`} role={resetStatus.type === 'error' ? 'alert' : 'status'} aria-live="polite"&gt; &lt;i className={`ph ${r}} | onSubmit handleForgotPassword [handleForgotPassword@133] → /api/auth/forgot-password | Shown unless !showAuthForm · Shown unless !isForgotPassword |
| 304 | input / email | student@ipcsglobal.com | onChange (e) =&gt; setEmail(e.target.value) | Shown unless !showAuthForm · Shown unless !isForgotPassword |
| 305 | button / submit | {{isRequestingReset && &lt;span className="login-status-spinner" aria-hidden="true"&gt;&lt;/span&gt;}} {{isRequestingReset ? 'Sending secure link…' : 'Email reset link'}} | form submit handleForgotPassword [handleForgotPassword@133] → /api/auth/forgot-password | Disabled when isRequestingReset · Shown unless !showAuthForm · Shown unless !isForgotPassword |
| 314 | button / button | Back to sign in | onClick () =&gt; { setIsForgotPassword(false); setResetStatus(null); } | Shown unless !showAuthForm · Shown unless !isForgotPassword |

### pages/auth/ResetPassword.jsx

API paths referenced in this component: `/api/auth/reset-password`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 50 | form | New password Confirm new password {{saving ? 'Updating password…' : status?.type === 'success' ? 'Password updated' : 'Update password'}} {{status && &lt;div className={`login-auth-status ${status.type}`} role={status.type === 'error' ? 'alert' : 'status'} aria-live="polite"&gt;&lt;i className={`ph ${status.type === '}} {{status?.type === 'success' && &lt;div className="switch-mode"&gt;&lt;Link to="/"&gt;Return to sign in&lt;/Link&gt;&lt;/div&gt;}} | onSubmit submitNewPassword [submitNewPassword@14] → /api/auth/reset-password | Shown when token |
| 53 | input / password | new-password | onChange (event) =&gt; setPassword(event.target.value) | Shown when token |
| 57 | input / password | confirm-new-password | onChange (event) =&gt; setConfirmPassword(event.target.value) | Shown when token |
| 59 | button / submit | {{saving ? 'Updating password…' : status?.type === 'success' ? 'Password updated' : 'Update password'}} | form submit submitNewPassword [submitNewPassword@14] → /api/auth/reset-password | Disabled when saving \|\| status?.type === 'success' · Shown when token |
| 61 | Link | Return to sign in | Open / | Shown when token · Shown when status?.type === 'success' |
| 66 | Link | Back to sign in | Open / | Shown when !status?.type \|\| status.type !== 'success' |

### pages/auth/Signup.jsx

API paths referenced in this component: `/api/auth/courses`, `/api/auth/branches`, `/api/auth/register`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 190 | a | ipcstalenzo.com | Open https://ipcstalenzo.com | Shown when isTestingPortal |
| 203 | button / button | Try again | onClick () =&gt; setLookupReloadKey((key) =&gt; key + 1) | Shown when lookupError |
| 206 | form | PRIMARY DETAILS {{finalPhotoBase64 ? &lt;img src={finalPhotoBase64} alt="Profile" /&gt; : (formData.name ? formData.name.charAt(0).toUpperCase() : 'U')}} Tap to Upload Age Gender Branch Campus * {{branchList?.map((group, idx) =&gt; ( &lt;optgroup key={idx} label={group?.region \|\| "Region"}&gt; {group?.branches?.map((bName, bIdx) =&gt; ( &lt;option key={bIdx} value={bName}&gt;{bName}}} Parent/Guardian Name Parent Contact No. ACADEMIC & COURSE DETAILS Course Category * {{courseList?.map((group, idx) =&gt; ( &lt;optgroup key={idx} label={group?.category \|\| "Category"}&gt; {group?.courses?.map((cName, cIdx) =&gt; (&lt;option key={cIdx} value={cName}&gt;{cNam}} Joining Date * Qualification * {{formData.qualification === 'Other' && (&lt;input type="text" name="customQualification" placeholder="Specify Qualification" onChange={handleChange} required style={{ marginT}} Stream / Branch * {{formData.stream === 'Other' && (&lt;input type="text" name="customStream" placeholder="Specify Stream / Branch" onChange={handleChange} required style={{ marginTop: '0.6rem'}} Experience Status * Home Town * LinkedIn Link Instagram Handle Placement Requirements REFERRALS & SECURITY CREDENTIALS FRIEND 1 REFERRAL * FRIEND 2 REFERRAL * Password * Confirm Password * I have read and accepted the Terms & Conditions {{!tncScrolled && &lt;span style={{display: 'block', fontSize: '0.75rem', color: '#f59e0b', marginTop: '2px'}}&gt;(Please open and read the terms to enable this checkbox)&lt;/span&gt;}} {{status && &lt;div className={`alert alert-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}&gt;{status.message}&lt;/div&gt;}} Cancel {{isFetchingData ? 'Loading course options…' : (status && status.type === 'info') ? 'Creating...' : 'Create Account \u2192'}} | onSubmit handleSignup [handleSignup@136] → /api/auth/register | — |
| 210 | input / file | Upload profile photo | onChange onFileChange [onFileChange@88] | — |
| 223 | input / text | XXXXXX | onChange handleChange [handleChange@84] | — |
| 228 | input / text | e.g. Vishnu Kumar | onChange handleChange [handleChange@84] | — |
| 234 | input / tel | 10 Digit Number | onChange handleChange [handleChange@84] | — |
| 238 | input / email | student@ipcsglobal.com | onChange handleChange [handleChange@84] | — |
| 247 | input / number | e.g. 22 | onChange handleChange [handleChange@84] | — |
| 251 | select | Select Male Female | onChange handleChange [handleChange@84] | — |
| 259 | select | {{isFetchingData ? "Loading Branches..." : "Select Branch"}} {{branchList?.map((group, idx) =&gt; ( &lt;optgroup key={idx} label={group?.region \|\| "Region"}&gt; {group?.branches?.map((bName, bIdx) =&gt; ( &lt;option key={bIdx} value={bName}&gt;{bName}}} | onChange handleChange [handleChange@84] | — |
| 275 | input / text | Full Name | onChange handleChange [handleChange@84] | — |
| 279 | input / tel | 10 Digit Number | onChange handleChange [handleChange@84] | — |
| 287 | select | {{isFetchingData ? "Loading Courses..." : "Select Course Category"}} {{courseList?.map((group, idx) =&gt; ( &lt;optgroup key={idx} label={group?.category \|\| "Category"}&gt; {group?.courses?.map((cName, cIdx) =&gt; (&lt;option key={cIdx} value={cName}&gt;{cNam}} | onChange handleChange [handleChange@84] | — |
| 298 | input / date | joiningDate | onChange handleChange [handleChange@84] | — |
| 302 | select | Select Qualification SSLC HSE ITI Diploma B.Tech Bsc PG Other | onChange handleChange [handleChange@84] | — |
| 308 | input / text | Specify Qualification | onChange handleChange [handleChange@84] | Shown when formData.qualification === 'Other' |
| 315 | select | Select Stream IT EEE EC Mechanical Science Other | onChange handleChange [handleChange@84] | — |
| 320 | input / text | Specify Stream / Branch | onChange handleChange [handleChange@84] | Shown when formData.stream === 'Other' |
| 324 | select | Select Status Fresher Experienced | onChange handleChange [handleChange@84] | — |
| 332 | input / text | e.g. Kozhikode | onChange handleChange [handleChange@84] | — |
| 339 | input / text | www.linkedin.com/in/... | onChange handleChange [handleChange@84] | — |
| 343 | input / text | @username | onChange handleChange [handleChange@84] | — |
| 348 | textarea | Preferred location, salary expectation... | onChange handleChange [handleChange@84] | — |
| 355 | input / text | Full Name | onChange handleChange [handleChange@84] | — |
| 356 | input / tel | 10 Digit Contact Number | onChange handleChange [handleChange@84] | — |
| 360 | input / text | Full Name | onChange handleChange [handleChange@84] | — |
| 361 | input / tel | 10 Digit Contact Number | onChange handleChange [handleChange@84] | — |
| 368 | input / showPassword ? "text" : "password" | Create account password | onChange handleChange [handleChange@84] | — |
| 369 | button / button | showPassword ? 'Hide password' : 'Show password' | onClick () =&gt; setShowPassword(!showPassword) | — |
| 374 | input / showPassword ? "text" : "password" | Re-enter password | onChange handleChange [handleChange@84] | — |
| 380 | input / checkbox | tncAccepted | onChange (e) =&gt; setTncAccepted(e.target.checked) | Disabled when !tncScrolled |
| 382 | button / button | Terms & Conditions | onClick () =&gt; setShowTncModal(true) | — |
| 390 | button / button | Cancel | onClick () =&gt; navigate('/') | — |
| 391 | button / submit | {{isFetchingData ? 'Loading course options…' : (status && status.type === 'info') ? 'Creating...' : 'Create Account \u2192'}} | form submit handleSignup [handleSignup@136] → /api/auth/register | Disabled when isFetchingData \|\| Boolean(lookupError) \|\| (status && status.type === 'info') |
| 404 | i | — | onClick () =&gt; setShowCropModal(false) | Shown when showCropModal |
| 407 | Cropper | — | onCropChange setCrop · onZoomChange setZoom · onCropComplete onCropComplete [onCropComplete@100] | Shown when showCropModal |
| 418 | input / range | — | onChange (e) =&gt; setZoom(e.target.value) | Shown when showCropModal |
| 420 | button / button | Confirm Photo | onClick generateCroppedImage [generateCroppedImage@104] | Shown when showCropModal |
| 433 | i | — | onClick () =&gt; setShowTncModal(false) | Shown when showTncModal |
| 436 | div | ELIGIBILITY CRITERIA FOR ATTENDING THE INTERVIEWS Students who have completed at least 90% of the course. Students who have paid the full fees. Students who have passion for working & take their career seriously. Candidates should be ready for any location. DOS & DON’TS FOR THE CANDIDATES During Job applications & Interview: Check all criteria mentioned in the employment news, if everything suits to you then only APPLY. Students should attend the interview on the date and time as allotted. It is mandatory for Students to update the placement coordinator of their attendance. Students not attending 3 interviews will be barred from Placement Support. Students not applying for more than 15 days with a valid reason will be removed. During Joining: Students after being selected & given a date to join should adhere to that. 2 times after accepting the offer and not joining will be considered a Black Mark. 1 year commitment to the company getting recruited is mandatory. DECLARATION I hereby declare that I have read & understood the terms & conditions of IPCS Placement Cell. I adhere to follow the rules & incase of any failure to do so; I understand that I won’t be eligible for Placement Support. | onScroll handleTncScroll [handleTncScroll@131] | Shown when showTncModal |
| 446 | button / button | Accept & Enable Checkbox | onClick () =&gt; { setTncScrolled(true); setTncAccepted(true); setShowTncModal(false); } | Shown when showTncModal · Shown unless !tncScrolled |

### pages/dashboard/ApplicationStatus.jsx

API paths referenced in this component: `/api/dashboard/data`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 107 | button / button | {{tab.label}} {{loading \|\| error ? '—' : tab.count}} | onClick () =&gt; setFilter(tab.key) | — |
| 118 | button / button | Try again | onClick () =&gt; { setLoading(true); setReloadKey((key) =&gt; key + 1); } | Shown unless loading · Shown when error |

### pages/dashboard/AssessmentCenter.jsx

API paths referenced in this component: `/api/dashboard/aptitude/leaderboard`, `/api/dashboard/aptitude/history`, `/api/dashboard/aptitude/submit`, `/api/dashboard/exam/submit`, `/api/dashboard/aptitude/start`, `/api/dashboard/exam/start`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 179 | button / button | Try again | onClick () =&gt; { setHubLoading(true); setHubReloadKey((key) =&gt; key + 1); } | Shown when view === 'hub' · Shown when hubError |
| 189 | button | Easy Mode | onClick () =&gt; handleStartExam('aptitude', 1) [handleStartExam@116] → /api/dashboard/aptitude/start, /api/dashboard/exam/start | Shown when view === 'hub' |
| 190 | button | Medium Mode | onClick () =&gt; handleStartExam('aptitude', 2) [handleStartExam@116] → /api/dashboard/aptitude/start, /api/dashboard/exam/start | Shown when view === 'hub' |
| 191 | button | Hard Mode | onClick () =&gt; handleStartExam('aptitude', 3) [handleStartExam@116] → /api/dashboard/aptitude/start, /api/dashboard/exam/start | Shown when view === 'hub' |
| 206 | button | Test {{num}} ✅ View Result | onClick () =&gt; setViewingResult(result) | Shown when view === 'hub' |
| 208 | button | Test {{num}} Start → | onClick () =&gt; handleStartExam('talentino', num) [handleStartExam@116] → /api/dashboard/aptitude/start, /api/dashboard/exam/start | Shown when view === 'hub' |
| 225 | button | ✅ Completed: View Result | onClick () =&gt; setViewingResult(techHistory[0]) | Shown when view === 'hub' · Shown unless !user?.techExamAccess \|\| !/^(yes\|true\|1)$/i.test(user.techExamAccess.toString().trim()) · Shown when techHistory.length &gt; 0 |
| 227 | button | Launch Exam | onClick () =&gt; handleStartExam('technical', 1) [handleStartExam@116] → /api/dashboard/aptitude/start, /api/dashboard/exam/start | Shown when view === 'hub' · Shown unless !user?.techExamAccess \|\| !/^(yes\|true\|1)$/i.test(user.techExamAccess.toString().trim()) · Shown unless techHistory.length &gt; 0 |
| 289 | div | {{optKey}} {{optText}} | onClick () =&gt; handleOptionSelect(levelData[currentLevel][currentQIndex].id, optKey) [handleOptionSelect@148] | Shown when view === 'live' && levelData[currentLevel] |
| 298 | button | ← Previous | onClick () =&gt; setCurrentQIndex(prev =&gt; prev - 1) | Disabled when currentQIndex === 0 · Shown when view === 'live' && levelData[currentLevel] |
| 300 | button | Next Question → | onClick () =&gt; setCurrentQIndex(prev =&gt; prev + 1) | Shown when view === 'live' && levelData[currentLevel] · Shown when currentQIndex &lt; levelData[currentLevel].length - 1 |
| 302 | button | Submit Exam 🚀 | onClick () =&gt; submitFinalScore(currentLevel, false) | Shown when view === 'live' && levelData[currentLevel] · Shown unless currentQIndex &lt; levelData[currentLevel].length - 1 |
| 312 | div | {{idx + 1}} | onClick () =&gt; setCurrentQIndex(idx) | Shown when view === 'live' && levelData[currentLevel] |
| 315 | button | Abort / End Test | onClick () =&gt; submitFinalScore(currentLevel, true) | Shown when view === 'live' && levelData[currentLevel] |
| 339 | button | Return to Hub | onClick () =&gt; setView('hub') | Shown when view === 'result' |
| 348 | i | — | onClick () =&gt; setViewingResult(null) | Shown when viewingResult |
| 361 | button | Review Answer Key | onClick () =&gt; { const tNum = viewingResult.levelReached.includes('Test') ? parseInt(viewingResult.levelReached.replace('Test ', '')) : 1; handleStartExam(viewingResult.type, tNum, true); } [handleStartExam@116] → /api/dashboard/aptitude/start, /api/dashboard/exam/start | Shown when viewingResult · Shown when viewingResult.type === 'talentino' \|\| viewingResult.type === 'technical' |
| 369 | button | Dismiss | onClick () =&gt; setViewingResult(null) | Shown when viewingResult |
| 383 | button | Exit Review | onClick () =&gt; setView('hub') | Shown when view === 'review' |

### pages/dashboard/DashboardHome.jsx

API paths referenced in this component: `/api/gamepal/dashboard`, `/api/dashboard/support/issues`, `/api/dashboard/study-materials`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 139 | Link | Explore events | Open /dashboard/events | — |
| 140 | Link | View profile | Open /dashboard/profile | — |
| 151 | button / button | Try again | onClick retryDashboardData | Shown when dashboardDataError |
| 155 | Link | Latest placement openings {{vacancyAccess ? dashboardData ? `${activeVacancyCount} active openings matched to your course` : dashboardDataError ? 'Opening information is temporarily unavailable. Try}} View openings | Open /dashboard/vacancies | — |
| 175 | Link | Open Talentino attendance | Open /dashboard/talentino | — |
| 186 | button / button | Retry | onClick () =&gt; setSupportReloadKey((key) =&gt; key + 1) | Shown when supportState.error && !supportState.items.length |
| 187 | Link | View | Open /dashboard/help#request-history | Shown unless supportState.error && !supportState.items.length |
| 199 | button / button | Retry | onClick () =&gt; setMaterialsReloadKey((key) =&gt; key + 1) | Shown when materialsState.error && !materialsState.items.length |
| 200 | Link | Browse | Open /dashboard/materials | Shown unless materialsState.error && !materialsState.items.length |
| 209 | Link | {{item.label}} {{item.detail}} | Open item.path | — |
| 221 | Link | All events | Open /dashboard/events | — |
| 226 | button / button | Try again | onClick retryDashboardData | Shown unless dashboardDataLoading && !dashboardData · Shown when dashboardDataError && !dashboardData |
| 230 | Link | {{showDate(event)}} {{event.title \|\| event.Title \|\| 'IPCS event'}} {{event.type \|\| event.Event \|\| 'General event'}} {{(event.time \|\| event['Time of the Event']) ? ` · ${formatPortalTime(event.time \|\| event['Time of the Event']) \|\| 'Time TBA'}` : ''}} | Open /dashboard/events | Shown unless dashboardDataLoading && !dashboardData · Shown unless dashboardDataError && !dashboardData · Shown when upcomingEvents.length |
| 244 | Link | Attendance | Open /dashboard/talentino | — |
| 251 | Link | {{formatPortalDate(session.date) \|\| 'Date to be announced'}} {{session.title \|\| 'Talentino session'}} {{session.mode \|\| 'Online'}} {{session.time ? ` · ${formatPortalTime(session.time) \|\| 'Time TBA'}` : ''}} {{session.status ? ` · ${session.status}` : ''}} | Open /dashboard/talentino | Shown unless !dashboardData && dashboardDataLoading · Shown when upcomingSessions.length |
| 259 | button / button | Try again | onClick retryDashboardData | Shown unless !dashboardData && dashboardDataLoading · Shown unless upcomingSessions.length · Shown when dashboardDataError && !dashboardData |
| 283 | Link | View application history | Open /dashboard/status | — |
| 291 | Link | {{workoutCompleted ? 'Pick up today’s challenge' : 'Start a quick workout'}} | Open /dashboard/gamepal | — |
| 302 | button / button | Try again | onClick () =&gt; { setGamepalState((current) =&gt; ({ ...current, loading: true, error: '' })); setGamepalReloadKey((key) =&gt; key + 1); } | Shown when gamepalState.error |

### pages/dashboard/EventsAndDrives.jsx

API paths referenced in this component: `/api/dashboard/data`, `/api/dashboard/drive-response`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 106 | button / button | Try again | onClick () =&gt; setReloadKey((key) =&gt; key + 1) | — |
| 118 | button / button | Calendar | onClick () =&gt; setView('calendar') | — |
| 119 | button / button | Upcoming events {{upcomingEvents.length}} | onClick () =&gt; setView('upcoming') | — |
| 151 | button | — | onClick prevMonth [prevMonth@90] | Shown when view === 'calendar' |
| 152 | button | — | onClick nextMonth [nextMonth@91] | Shown when view === 'calendar' |
| 178 | button / button | `${ev.title \|\| ev.Title}, ${formatPortalDate(ev.date) \|\| 'date to be announced'}` | onClick () =&gt; {setEventModal(ev); setRsvpStatus(null);} | Shown when view === 'calendar' |
| 192 | button / button | {{formatPortalDate(event.date \|\| event['Date of the Event']) \|\| 'Date to be announced'}} {{event.title \|\| event.Title \|\| 'IPCS event'}} {{event.type \|\| event.Event \|\| 'General event'}} {{(event.time \|\| event['Time of the Event']) ? ` · ${formatPortalTime(event.time \|\| event['Time of the Event']) \|\| 'Time TBA'}` : ''}} {{event.location \|\| event['Event Hapening in'] \|\| 'Location to be announced'}} | onClick () =&gt; { setEventModal(event); setRsvpStatus(null); } | Shown unless view === 'calendar' · Shown when upcomingEvents.length |
| 204 | div | {{eventModal.type \|\| eventModal.Event}} {{!eventModalIsPast && (eventModal.posterLink \|\| eventModal['Poster Link']) && &lt;DriveImage className="event-modal-poster" src={eventModal.posterLink \|\| eventModal['Poster L}} {{(eventModal.description \|\| eventModal.Description) && ( &lt;div style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '2rem', whiteSpace: 'pre-wra}} {{(() =&gt; { const isPast = eventModalIsPast; const driveId = normalizeDriveId(eventModal.id \|\| eventModal['Drive ID'] \|\| eventModal.driveId) \|\| eventModal.title; const userR}} {{rsvpStatus && &lt;div className={`alert alert-${rsvpStatus.type}`} role={rsvpStatus.type === 'error' ? 'alert' : 'status'} style={{marginTop: '20px'}}&gt;{rsvpStatus.message}&lt;/}} | onClick () =&gt; setEventModal(null) | Shown when eventModal |
| 205 | div | {{eventModal.title \|\| eventModal.Title}} {{eventModal.type \|\| eventModal.Event}} {{!eventModalIsPast && (eventModal.posterLink \|\| eventModal['Poster Link']) && &lt;DriveImage className="event-modal-poster" src={eventModal.posterLink \|\| eventModal['Poster L}} {{(eventModal.description \|\| eventModal.Description) && ( &lt;div style={{ color: '#cbd5e1', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '2rem', whiteSpace: 'pre-wra}} {{(() =&gt; { const isPast = eventModalIsPast; const driveId = normalizeDriveId(eventModal.id \|\| eventModal['Drive ID'] \|\| eventModal.driveId) \|\| eventModal.title; const userR}} {{rsvpStatus && &lt;div className={`alert alert-${rsvpStatus.type}`} role={rsvpStatus.type === 'error' ? 'alert' : 'status'} style={{marginTop: '20px'}}&gt;{rsvpStatus.message}&lt;/}} | onClick (event) =&gt; event.stopPropagation() | Shown when eventModal |
| 209 | button / button | Close event details | onClick () =&gt; setEventModal(null) | Shown when eventModal |
| 261 | button / button | Decline | onClick () =&gt; handleEventRSVP('Not Interested') [handleEventRSVP@55] → /api/dashboard/drive-response | Disabled when rsvpStatus?.type === 'info' · Shown when eventModal |
| 262 | button / button | Secure RSVP Slot | onClick () =&gt; handleEventRSVP('Registered') [handleEventRSVP@55] → /api/dashboard/drive-response | Disabled when rsvpStatus?.type === 'info' · Shown when eventModal |

### pages/dashboard/GuideResources.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 27 | a | {{resource.title}} {{resource.detail}} | Open resource.url | — |

### pages/dashboard/HelpCenter.jsx

API paths referenced in this component: `/api/dashboard/support/issues`, `/api/dashboard/support/issue`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 94 | a | {{tpoEmail}} | Open `mailto:${tpoEmail}` | — |
| 99 | a | Call | Open `tel:${phoneDigits}` | Shown when phoneDigits |
| 100 | a | WhatsApp | Open `https://wa.me/${phoneDigits}` | Shown when phoneDigits |
| 101 | a | Email | Open `mailto:${tpoEmail}?cc=placementcell.ipcs@gmail.com&subject=${encodeURIComponent(`Student inquiry: ${user?.name \|\| 'IPCS student'} (${user?.rollNo \|\| ''})`)}` | — |
| 104 | button / button | Try again | onClick retryDashboardData | Shown when !dashboardData && dashboardDataError |
| 113 | form | Describe your issue or inquiry {{issueDetails.length}} /2000 {{submitting ? 'Sending…' : 'Submit request'}} {{issueStatus && &lt;div role={issueStatus.type === 'error' ? 'alert' : 'status'} className={`alert alert-${issueStatus.type}`} style={{ marginTop: '1rem' }}&gt;{issueStatus.mess}} | onSubmit submitIssue [submitIssue@46] → /api/dashboard/support/issue | — |
| 116 | textarea | Tell us what happened and how we can help… | onChange (event) =&gt; setIssueDetails(event.target.value) | — |
| 119 | button / submit | {{submitting ? 'Sending…' : 'Submit request'}} | form submit submitIssue [submitIssue@46] → /api/dashboard/support/issue | Disabled when submitting |
| 128 | button / button | {{history.loading ? 'Refreshing…' : 'Refresh'}} | onClick () =&gt; void loadIssues() | Disabled when history.loading |
| 131 | button / button | Try again | onClick () =&gt; void loadIssues() | Shown when !history.loading && history.error && history.items.length === 0 |
| 132 | button / button | Retry | onClick () =&gt; void loadIssues() | Shown when !history.loading && history.error && history.items.length &gt; 0 |

### pages/dashboard/IndustryFeed.jsx

API paths referenced in this component: `/api/career-hub`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 122 | button / button | {{item.label}} | onClick () =&gt; selectTopic(item.id) [selectTopic@76] | — |
| 124 | button / button | Saved {{savedIds.length}} | onClick () =&gt; selectTopic('saved') [selectTopic@76] | — |
| 127 | input | Search the feed | onChange (event) =&gt; setQuery(event.target.value) | — |
| 128 | button / button | Refresh stories | onClick refreshFeed [refreshFeed@84] | Disabled when loading |
| 137 | button / button | Try again | onClick refreshFeed [refreshFeed@84] | Shown when !loading && error |
| 139 | button / button | Browse the feed | onClick () =&gt; selectTopic('all') [selectTopic@76] | Shown when !loading && !error && topic === 'saved' && !savedIds.length |
| 140 | button / button | Refresh stories | onClick refreshFeed [refreshFeed@84] | Shown when !loading && !error && topic !== 'saved' && !articles.length |
| 141 | button / button | Show all topics | onClick () =&gt; { setQuery(''); selectTopic('all'); } [selectTopic@76] | Shown when !loading && !error && articles.length &gt; 0 && visibleArticles.length === 0 |
| 149 | button / button | saved ? 'Remove saved story' : 'Save story' | onClick () =&gt; toggleSaved(article) [toggleSaved@88] | Shown when !loading && visibleArticles.length &gt; 0 |
| 150 | button / button | {{article.title}} {{article.summary}} | onClick () =&gt; setSelectedArticle(article) | Shown when !loading && visibleArticles.length &gt; 0 |
| 155 | button / button | Read in Career Hub | onClick () =&gt; setSelectedArticle(article) | Shown when !loading && visibleArticles.length &gt; 0 |
| 166 | div | {{selectedArticle.topicLabel}} {{selectedArticle.title}} {{selectedArticle.publisher}} {{formatDate(selectedArticle.publishedAt)}} {{selectedArticle.summary}} Publisher: {{selectedArticle.publisher}} | onMouseDown (event) =&gt; { if (event.target === event.currentTarget) setSelectedArticle(null); } | Shown when selectedArticle |
| 168 | button / button | Close story | onClick () =&gt; setSelectedArticle(null) | Shown when selectedArticle |
| 173 | button / button | {{savedIds.includes(selectedArticle.id) ? 'Saved' : 'Save for later'}} | onClick () =&gt; toggleSaved(selectedArticle) [toggleSaved@88] | Shown when selectedArticle |
| 173 | a | Read full story | Open selectedArticle.url | Shown when selectedArticle |

### pages/dashboard/JobVacancies.jsx

API paths referenced in this component: `/api/dashboard/vacancies`, `/api/dashboard/apply`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 211 | button / button | Active openings {{loading \|\| loadError ? '—' : activeVacancies.length}} | onClick () =&gt; setActiveTab('active') | Shown unless accessRestricted |
| 214 | button / button | Expired {{loading \|\| loadError ? '—' : expiredVacancies.length}} | onClick () =&gt; setActiveTab('expired') | Shown unless accessRestricted |
| 219 | select | All states {{stateOptions.map((state) =&gt; &lt;option value={state.toLocaleLowerCase()} key={state}&gt;{state}&lt;/option&gt;)}} | onChange (event) =&gt; setStateFilter(event.target.value) | Shown unless accessRestricted |
| 220 | input / search | Search role, company, location | onChange (event) =&gt; setSearchQuery(event.target.value) | Shown unless accessRestricted |
| 227 | button / button | Try again | onClick retryLoad [retryLoad@100] | Shown unless accessRestricted · Shown unless loading && vacancies.length === 0 · Shown when loadError && vacancies.length === 0 |
| 229 | button / button | Retry | onClick retryLoad [retryLoad@100] | Shown unless accessRestricted · Shown unless loading && vacancies.length === 0 · Shown unless loadError && vacancies.length === 0 · Shown when loadError |
| 260 | button / button | View details | onClick () =&gt; { setJobModal(vacancy); setActionStatus(null); setShowConsent(false); setQ1(false); setQ2(false); } | Shown unless accessRestricted · Shown unless loading && vacancies.length === 0 · Shown unless loadError && vacancies.length === 0 · Shown unless loadError · Shown unless vacancies.length === 0 · Shown unless visibleVacancies.length === 0 |
| 275 | div | {{showConfetti && ( &lt;div className="celebration-overlay"&gt; &lt;div className="celebration-content"&gt; &lt;span className="party-emoji"&gt;🎉&lt;/span&gt; &lt;h2&gt;Application successful!&lt;/h2&gt; &lt;p&gt;}} {{jobModal.description && ( &lt;section className="vacancy-modal-section"&gt; &lt;h3&gt;Job description&lt;/h3&gt; &lt;div className="vacancy-modal-description"&gt;{jobModal.description}&lt;/div&gt; &lt;/s}} {{modalJobApplied ? ( &lt;div className="vacancy-modal-notice applied"&gt;&lt;i className="ph-fill ph-check-circle" aria-hidden="true"&gt;&lt;/i&gt;&lt;span&gt;You’ve applied for this opening. You}} {{modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) ? ( &lt;button type="button" className="btn-cancel" onClick={closeJobModal}&gt;Close&lt;/b}} | onMouseDown (event) =&gt; { if (event.target === event.currentTarget) closeJobModal(); } [closeJobModal@185] | Shown when jobModal |
| 295 | button / button | Close opening details | onClick closeJobModal [closeJobModal@185] | Shown when jobModal |
| 330 | input / checkbox | — | onChange (event) =&gt; setQ1(event.target.checked) | Shown when jobModal · Shown unless modalJobApplied · Shown unless modalJobExpired · Shown unless requiresExperience(jobModal) && studentIsFresher · Shown when showConsent · Shown unless actionStatus?.type === 'error' && actionStatus.message.includes('Resume') |
| 331 | input / checkbox | — | onChange (event) =&gt; setQ2(event.target.checked) | Shown when jobModal · Shown unless modalJobApplied · Shown unless modalJobExpired · Shown unless requiresExperience(jobModal) && studentIsFresher · Shown when showConsent · Shown unless actionStatus?.type === 'error' && actionStatus.message.includes('Resume') |
| 340 | button / button | Close | onClick closeJobModal [closeJobModal@185] | Shown when jobModal · Shown when modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) |
| 342 | Link | Go to profile | onClick closeJobModal [closeJobModal@185] · Open /dashboard/profile | Shown when jobModal · Shown unless modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) · Shown when showConsent · Shown when actionStatus?.type === 'error' && actionStatus.message.includes('Resume') |
| 342 | button / button | Close | onClick closeJobModal [closeJobModal@185] | Shown when jobModal · Shown unless modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) · Shown when showConsent · Shown when actionStatus?.type === 'error' && actionStatus.message.includes('Resume') |
| 344 | button / button | {{actionStatus?.type === 'info' ? 'Submitting…' : 'Confirm & submit application'}} | onClick handleApply [handleApply@106] → /api/dashboard/apply | Disabled when !q1 \|\| !q2 \|\| actionStatus?.type === 'info' · Shown when jobModal · Shown unless modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) · Shown when showConsent · Shown unless actionStatus?.type === 'error' && actionStatus.message.includes('Resume') |
| 344 | button / button | Cancel | onClick closeJobModal [closeJobModal@185] | Shown when jobModal · Shown unless modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) · Shown when showConsent · Shown unless actionStatus?.type === 'error' && actionStatus.message.includes('Resume') |
| 346 | button / button | Apply now | onClick openApplyConfirm [openApplyConfirm@86] | Shown when jobModal · Shown unless modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) · Shown unless showConsent |
| 346 | button / button | Close | onClick closeJobModal [closeJobModal@185] | Shown when jobModal · Shown unless modalJobApplied \|\| modalJobExpired \|\| (requiresExperience(jobModal) && studentIsFresher) · Shown unless showConsent |

### pages/dashboard/LeaveApplications.jsx

API paths referenced in this component: `/api/dashboard/leave`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 73 | form | Request type Leave Request Absence Notice Leave requests are marked Pending. An absence notice is recorded as Notified. From Through Reason {{form.reason.length}} /1000 characters {{saving ? 'Submitting…' : form.type === 'Absence Notice' ? 'Record absence' : 'Request leave'}} | onSubmit submit [submit@46] → /api/dashboard/leave | — |
| 74 | select | Leave Request Absence Notice | onChange (event) =&gt; setForm((previous) =&gt; ({ ...previous, type: event.target.value })) | — |
| 75 | input / date | leave-start | onChange (event) =&gt; setForm((previous) =&gt; ({ ...previous, startDate: event.target.value })) | — |
| 75 | input / date | leave-end | onChange (event) =&gt; setForm((previous) =&gt; ({ ...previous, endDate: event.target.value })) | — |
| 76 | textarea | Share the reason for your absence or leave request. | onChange (event) =&gt; setForm((previous) =&gt; ({ ...previous, reason: event.target.value })) | — |
| 77 | button / submit | {{saving ? 'Submitting…' : form.type === 'Absence Notice' ? 'Record absence' : 'Request leave'}} | form submit submit [submit@46] → /api/dashboard/leave | Disabled when saving |
| 84 | button / button | Try again | onClick () =&gt; setReloadKey((key) =&gt; key + 1) | Shown unless loading · Shown when loadError |

### pages/dashboard/Settings.jsx

API paths referenced in this component: `/api/dashboard/app-downloads`, `/api/dashboard/profile/password`, `/api/dashboard/app-downloads/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 123 | form | Current password New password Confirm new password Show password fields Use at least 8 characters. A mix of letters, numbers, and symbols is recommended. {{savingPassword ? 'Updating…' : 'Update password'}} {{passwordStatus && &lt;div role="status" className={`alert alert-${passwordStatus.type}`}&gt;{passwordStatus.message}&lt;/div&gt;}} | onSubmit updatePassword [updatePassword@52] → /api/dashboard/profile/password | — |
| 126 | input / showPasswords ? 'text' : 'password' | current-password | onChange (event) =&gt; setPasswords((previous) =&gt; ({ ...previous, currentPassword: event.target.value })) | — |
| 130 | input / showPasswords ? 'text' : 'password' | new-password | onChange (event) =&gt; setPasswords((previous) =&gt; ({ ...previous, newPassword: event.target.value })) | — |
| 134 | input / showPasswords ? 'text' : 'password' | confirm-password | onChange (event) =&gt; setPasswords((previous) =&gt; ({ ...previous, confirmPassword: event.target.value })) | — |
| 137 | input / checkbox | — | onChange (event) =&gt; setShowPasswords(event.target.checked) | — |
| 141 | button / submit | {{savingPassword ? 'Updating…' : 'Update password'}} | form submit updatePassword [updatePassword@52] → /api/dashboard/profile/password | Disabled when savingPassword |
| 153 | button / button | {{option === 'light' ? 'Light' : 'Dark'}} {{theme === option && &lt;small&gt;Current theme&lt;/small&gt;}} | onClick () =&gt; { if (theme !== option) toggleTheme(); } | — |
| 171 | button / button | `${label} accent` | onClick () =&gt; setAccent(value) | — |
| 193 | button / button | {{label}} {{file.versionLabel \|\| 'Latest version'}} {{appDownloads.newVersions[type] && &lt;strong style={{ color: '#34d399', fontSize: '.66rem' }}&gt;New version available&lt;/strong&gt;}} | onClick () =&gt; { setSelectedDownload({ type, file }); setDownloadError(''); } | Shown when file |
| 198 | button / button | {{appDownloads.loading ? `Checking ${type.toUpperCase()}…` : `${type.toUpperCase()} not found`}} | — | Disabled when true · Shown unless file |
| 211 | button / button | Try again | onClick () =&gt; { setAppDownloads((current) =&gt; ({ ...current, loading: true, error: '' })); setDownloadReloadKey((key) =&gt; key + 1); } | Shown when appDownloads.error |
| 220 | button / button | Install via Browser | onClick installApp | Shown unless isAppInstalled · Shown when canInstallApp |
| 234 | div | Secure installer download Download Talenzo for {{selectedDownload.type === 'apk' ? 'Android' : 'Windows'}} ? The latest installer will be downloaded from the shared Applications folder and saved by your browser to its usual Downloads location. {{downloadError && &lt;p className="alert alert-error" role="alert"&gt;{downloadError}&lt;/p&gt;}} Cancel {{startingDownload ? 'Preparing download…' : 'Download installer'}} | onMouseDown (event) =&gt; { if (event.target === event.currentTarget && !startingDownload) setSelectedDownload(null); } | Shown when selectedDownload |
| 246 | button / button | Cancel | onClick () =&gt; setSelectedDownload(null) | Disabled when startingDownload · Shown when selectedDownload |
| 247 | button / button | {{startingDownload ? 'Preparing download…' : 'Download installer'}} | onClick startAppDownload [startAppDownload@86] → /api/dashboard/app-downloads/ | Disabled when startingDownload · Shown when selectedDownload |

### pages/dashboard/StudentDiary.jsx

API paths referenced in this component: `/api/dashboard/student-diary`, `/api/dashboard/student-diary/attendance`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 94 | button / button | Try again | onClick () =&gt; setReloadKey((key) =&gt; key + 1) | — |
| 133 | form | {{gpsLoading ? 'Checking location…' : gps ? 'Location captured' : 'Verify branch location'}} {{gpsMessage}} {{saving ? 'Saving attendance…' : 'Mark present'}} Your location is checked against the branch coordinates and stored with this attendance entry. | onSubmit markAttendance [markAttendance@69] → /api/dashboard/student-diary/attendance | Shown unless diary?.hasMarkedToday |
| 134 | button / button | {{gpsLoading ? 'Checking location…' : gps ? 'Location captured' : 'Verify branch location'}} | onClick captureLocation [captureLocation@51] | Disabled when gpsLoading \|\| saving · Shown unless diary?.hasMarkedToday |
| 136 | button / submit | {{saving ? 'Saving attendance…' : 'Mark present'}} | form submit markAttendance [markAttendance@69] → /api/dashboard/student-diary/attendance | Disabled when !gps \|\| saving · Shown unless diary?.hasMarkedToday |

### pages/dashboard/StudentProfile.jsx

API paths referenced in this component: `/api/dashboard/profile/update`, `/api/dashboard/profile/document`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 161 | button | Edit Profile | onClick openEditModal [openEditModal@49] | — |
| 176 | div | — | onClick () =&gt; document.getElementById('photoUploadInput').click() | — |
| 179 | input / file | photoUploadInput | onChange handlePhotoSelect [handlePhotoSelect@108] | — |
| 220 | a | View profile | Open user.linkedin.startsWith('http') ? user.linkedin : `https://${user.linkedin}` | Shown when user?.linkedin && user.linkedin !== 'N/A' |
| 221 | a | {{user.instagram.startsWith('@') ? user.instagram : `@${user.instagram}`}} | Open `https://instagram.com/${user.instagram.replace(/^@/, '')}` | Shown when user?.instagram && user.instagram !== 'N/A' |
| 241 | input / file | resumeUploadInput | onChange (e) =&gt; handleDocumentUpload(e, 'Resume') [handleDocumentUpload@77] → /api/dashboard/profile/document | — |
| 242 | button | Upload | onClick () =&gt; document.getElementById('resumeUploadInput').click() | — |
| 243 | a | View | Open user.resume | Shown when user?.resume && user.resume !== 'N/A' && user.resume.includes('http') |
| 256 | input / file | certUploadInput | onChange (e) =&gt; handleDocumentUpload(e, 'Certificate') [handleDocumentUpload@77] → /api/dashboard/profile/document | — |
| 257 | button | Upload | onClick () =&gt; document.getElementById('certUploadInput').click() | — |
| 258 | a | View | Open user.certificate | Shown when user?.certificate && user.certificate !== 'N/A' && user.certificate.includes('http') |
| 274 | i | — | onClick () =&gt; setEditModal(false) | Shown when editModal |
| 282 | input / number | — | onChange (e) =&gt; setEpData({...epData, age: e.target.value}) | Shown when editModal |
| 283 | select | Male Female Other | onChange (e) =&gt; setEpData({...epData, gender: e.target.value}) | Shown when editModal |
| 284 | input / text | — | onChange (e) =&gt; setEpData({...epData, parentName: e.target.value}) | Shown when editModal |
| 285 | input / tel | — | onChange (e) =&gt; setEpData({...epData, parentContact: e.target.value}) | Shown when editModal |
| 286 | select | Currently Studying Completed Course | onChange (e) =&gt; setEpData({...epData, studyStatus: e.target.value}) | Shown when editModal |
| 287 | input / date | — | onChange (e) =&gt; setEpData({...epData, completedDate: e.target.value}) | Shown when editModal |
| 288 | input / text | — | onChange (e) =&gt; setEpData({...epData, stream: e.target.value}) | Shown when editModal |
| 289 | input / text | — | onChange (e) =&gt; setEpData({...epData, homeTown: e.target.value}) | Shown when editModal |
| 290 | select | Fresher Experienced | onChange (e) =&gt; setEpData({...epData, fresherStatus: e.target.value}) | Shown when editModal |
| 291 | input / text | — | onChange (e) =&gt; setEpData({...epData, qualification: e.target.value}) | Shown when editModal |
| 292 | input / text | — | onChange (e) =&gt; setEpData({...epData, linkedin: e.target.value}) | Shown when editModal |
| 293 | input / text | — | onChange (e) =&gt; setEpData({...epData, instagram: e.target.value}) | Shown when editModal |
| 298 | textarea | — | onChange (e) =&gt; setEpData({...epData, placementReq: e.target.value}) | Shown when editModal |
| 302 | button | Cancel | onClick () =&gt; setEditModal(false) | Shown when editModal |
| 303 | button | Save Changes | onClick handleProfileUpdate [handleProfileUpdate@61] → /api/dashboard/profile/update | Shown when editModal |
| 322 | Cropper | — | onCropChange setCropPosition · onZoomChange setCropZoom · onCropComplete (_, pixels) =&gt; setCroppedAreaPixels(pixels) | Shown when photoCrop |
| 327 | input / range | Zoom profile photo | onChange (event) =&gt; setCropZoom(Number(event.target.value)) | Shown when photoCrop |
| 330 | button / button | Cancel | onClick () =&gt; setPhotoCrop(null) | Disabled when photoUploading · Shown when photoCrop |
| 331 | button / button | {{photoUploading ? 'Uploading…' : 'Crop & upload'}} | onClick saveCroppedPhoto [saveCroppedPhoto@130] → /api/dashboard/profile/document | Disabled when photoUploading \|\| !croppedAreaPixels · Shown when photoCrop |

### pages/dashboard/StudyMaterials.jsx

API paths referenced in this component: `/api/dashboard/study-materials`, `/api/dashboard/study-materials/stream`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 132 | input / search | Search title, module, or course | onChange (event) =&gt; setQuery(event.target.value) | — |
| 133 | select | All modules {{topics.map((topic) =&gt; &lt;option key={topic} value={topic}&gt;{topic}&lt;/option&gt;)}} | onChange (event) =&gt; setTopicFilter(event.target.value) | — |
| 134 | select | All types {{fileTypes.map((type) =&gt; &lt;option key={type} value={type.toLocaleLowerCase()}&gt;{type}&lt;/option&gt;)}} | onChange (event) =&gt; setTypeFilter(event.target.value) | — |
| 135 | button / button | Saved ( {{bookmarks.size}} ) | onClick () =&gt; setSavedOnly((value) =&gt; !value) | — |
| 141 | button / button | Try again | onClick () =&gt; setReloadKey((key) =&gt; key + 1) | Shown unless loading && materials.length === 0 · Shown when status?.type === 'error' && materials.length === 0 |
| 143 | button / button | Retry | onClick () =&gt; setReloadKey((key) =&gt; key + 1) | Shown unless loading && materials.length === 0 · Shown unless status?.type === 'error' && materials.length === 0 · Shown when status?.type === 'error' |
| 147 | button / button | Clear filters | onClick () =&gt; { setQuery(''); setTopicFilter('all'); setTypeFilter('all'); setSavedOnly(false); } | Shown unless loading && materials.length === 0 · Shown unless status?.type === 'error' && materials.length === 0 · Shown unless status?.type === 'error' · Shown unless materials.length === 0 · Shown when visibleMaterials.length === 0 |
| 164 | button / button | {{material.sourceConflict ? 'Review needed' : 'Open material'}} | onClick () =&gt; handleViewMaterial(material) [handleViewMaterial@92] → /api/dashboard/study-materials/stream | Disabled when material.sourceConflict · Shown unless loading && materials.length === 0 · Shown unless status?.type === 'error' && materials.length === 0 · Shown unless status?.type === 'error' · Shown unless materials.length === 0 · Shown unless visibleMaterials.length === 0 |
| 165 | button / button | `${isSaved ? 'Remove saved bookmark for' : 'Save'} ${material.title \|\| 'study material'}` | onClick () =&gt; toggleBookmark(material.id) [toggleBookmark@83] | Shown unless loading && materials.length === 0 · Shown unless status?.type === 'error' && materials.length === 0 · Shown unless status?.type === 'error' · Shown unless materials.length === 0 · Shown unless visibleMaterials.length === 0 |
| 166 | Link | Report broken link | Open getMaterialReportUrl(material) | Shown unless loading && materials.length === 0 · Shown unless status?.type === 'error' && materials.length === 0 · Shown unless status?.type === 'error' · Shown unless materials.length === 0 · Shown unless visibleMaterials.length === 0 |
| 176 | div | {{materialModal.sourceConflict && !materialModal.error && &lt;div className="alert alert-warning" role="status"&gt;This file is assigned to more than one module. If it does not m}} {{isPdfLoading && &lt;div className="material-viewer-state" role="status"&gt;&lt;i className="ph ph-spinner animate-spin" aria-hidden="true"&gt;&lt;/i&gt;&lt;span&gt;Opening material securely…&lt;/sp}} {{materialModal.error && &lt;div className="material-viewer-error" role="alert"&gt;&lt;i className="ph ph-warning-circle" aria-hidden="true"&gt;&lt;/i&gt;&lt;p&gt;{materialModal.error}&lt;/p&gt;&lt;Link cl}} {{pdfBlobUrl && !isPdfLoading && &lt;iframe key={`${materialModal.id}:${pdfBlobUrl}`} src={pdfBlobUrl} title={materialModal.title \|\| 'Study material'} sandbox="allow-scripts a}} | onMouseDown (event) =&gt; { if (event.target === event.currentTarget) closeMaterialModal(); } [closeMaterialModal@116] | Shown when materialModal |
| 177 | section | {{materialModal.topic}} {{materialModal.title}} {{materialModal.sourceConflict && !materialModal.error && &lt;div className="alert alert-warning" role="status"&gt;This file is assigned to more than one module. If it does not m}} {{isPdfLoading && &lt;div className="material-viewer-state" role="status"&gt;&lt;i className="ph ph-spinner animate-spin" aria-hidden="true"&gt;&lt;/i&gt;&lt;span&gt;Opening material securely…&lt;/sp}} {{materialModal.error && &lt;div className="material-viewer-error" role="alert"&gt;&lt;i className="ph ph-warning-circle" aria-hidden="true"&gt;&lt;/i&gt;&lt;p&gt;{materialModal.error}&lt;/p&gt;&lt;Link cl}} {{pdfBlobUrl && !isPdfLoading && &lt;iframe key={`${materialModal.id}:${pdfBlobUrl}`} src={pdfBlobUrl} title={materialModal.title \|\| 'Study material'} sandbox="allow-scripts a}} | onContextMenu (event) =&gt; event.preventDefault() | Shown when materialModal |
| 181 | button / button | Close study material | onClick closeMaterialModal [closeMaterialModal@116] | Shown when materialModal |
| 187 | Link | Report this link | onClick closeMaterialModal [closeMaterialModal@116] · Open getMaterialReportUrl(materialModal) | Shown when materialModal · Shown when materialModal.error |

### pages/dashboard/TalentinoAttendance.jsx

API paths referenced in this component: `/api/dashboard/data`, `/api/dashboard/attendance`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 112 | button / button | Try again | onClick retryLoad [retryLoad@47] | — |
| 173 | a | Open online meeting | Open session.location | Shown when (data.onlineSessions \|\| []).length &gt; 0 · Shown when session.location · Shown when /^https:\/\//i.test(session.location) |
| 176 | button / button | {{onlineSubmitting === session.sessionId ? 'Submitting…' : session.status ? 'Awaiting TPO review' : 'Mark attendance for review'}} | onClick () =&gt; submitOnlineAttendance(session.sessionId) [submitOnlineAttendance@71] → /api/dashboard/attendance | Disabled when Boolean(session.status) \|\| Boolean(onlineSubmitting) · Shown when (data.onlineSessions \|\| []).length &gt; 0 · Shown when !isReviewed |
| 206 | button / button | {{locStatus}} | onClick captureGPS [captureGPS@53] | Disabled when !data.isScheduledToday \|\| data.hasMarkedToday \|\| gpsLoading · Shown unless data.hasMarkedToday |
| 219 | button / button | `${s} out of 5 stars` | onClick () =&gt; setRating(s) | Shown unless data.hasMarkedToday |
| 226 | textarea | Submit any technical issues or feedback here... | onChange e =&gt; setFeedback(e.target.value) | Shown unless data.hasMarkedToday |
| 229 | button | {{attendanceSubmitting ? 'Submitting attendance…' : 'Confirm & Sync Attendance →'}} | onClick submitAttendance [submitAttendance@86] → /api/dashboard/attendance | Disabled when !(data.isScheduledToday && gpsCoords && rating &gt; 0) \|\| attendanceSubmitting · Shown unless data.hasMarkedToday |

### pages/gamepal/AdditionalMiniGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 21 | button / button | Exit game | onClick onExit | — |
| 26 | button / type | {{children}} | onClick onClick | Disabled when disabled |
| 50 | Frame | ROUND {{sequence.length}} Watch, then repeat. {{message}} {{pads.map((color, index) =&gt; &lt;button key={color} type="button" style={{ '--pad-color': color }} className={lit === index ? 'lit' : ''} aria-label={`Simon pad ${index + 1}`}}} {{state === 'over' && &lt;ResultButton onClick={() =&gt; onExit()}&gt;Back to GamePal&lt;/ResultButton&gt;}} | onExit onExit | — |
| 50 | button / button | `Simon pad ${index + 1}` | onClick () =&gt; choose(index) [choose@44] | Disabled when state !== 'input' |
| 50 | ResultButton | Back to GamePal | onClick () =&gt; onExit() | Shown when state === 'over' |
| 58 | Frame | {{Array.from({ length: 9 }, (_, index) =&gt; &lt;button key={index} type="button" className={active === index ? 'mole-active' : ''} onClick={() =&gt; hit(index)} aria-label={active }} {{message}} | onExit onExit | — |
| 58 | button / button | active === index ? 'Mole' : 'Empty hole' | onClick () =&gt; hit(index) [hit@164] | — |
| 66 | Frame | {{cookies.toLocaleString()}} cookies Production: {{producers[0] + producers[1] * 5}} per second · {{perClick}} per click 🍪 Build the biggest cookie balance before the minute ends. | onExit onExit | — |
| 66 | button / button | Bake a cookie | onClick () =&gt; setCookies((value) =&gt; value + perClick) | — |
| 66 | button / button | Grandma · {{producers[0]}} · Cost {{Math.ceil(25 * 1.15 ** producers[0])}} | onClick () =&gt; buy(0) [buy@64] | Disabled when cookies &lt; Math.ceil(25 * 1.15 ** producers[0]) |
| 66 | button / button | Factory · {{producers[1]}} · Cost {{Math.ceil(120 * 1.15 ** producers[1])}} | onClick () =&gt; buy(1) [buy@64] | Disabled when cookies &lt; Math.ceil(120 * 1.15 ** producers[1]) |
| 66 | button / button | Upgrade click · {{clickCost}} | onClick () =&gt; {if(cookies&gt;=clickCost){setCookies((value)=&gt;value-clickCost);setPerClick((value)=&gt;value+1);}} | Disabled when cookies &lt; clickCost |
| 72 | Frame | Find the secret number Seven guesses · {{tries}} remaining Guess {{message}} {{history.map((item, index) =&gt; &lt;li key={index}&gt;{item.value} · {item.hint}&lt;/li&gt;)}} | onExit onExit | — |
| 72 | form | Guess | onSubmit submit [submit@430] | — |
| 72 | input / number | 1–100 | onChange (event) =&gt; setGuess(event.target.value) [target@422] | Disabled when done |
| 79 | Frame | {{board.map((color, index) =&gt; &lt;span key={index} style={{ background: floodColors[color] }} /&gt;)}} {{floodColors.map((color, index) =&gt; &lt;button key={color} style={{ background: color }} onClick={() =&gt; fill(index)} aria-label={`Flood with color ${index + 1}`} /&gt;)}} {{message}} | onExit onExit | — |
| 79 | button | `Flood with color ${index + 1}` | onClick () =&gt; fill(index) [fill@78] | — |
| 86 | Frame | Find every pair {{moves}} turns · {{matched.length / 2}} /8 pairs {{cards.map((face, index) =&gt; &lt;button type="button" key={index} className={open.includes(index) \|\| matched.includes(index) ? 'revealed' : ''} onClick={() =&gt; flip(index)} ari}} | onExit onExit | — |
| 86 | button / button | Memory card | onClick () =&gt; flip(index) [flip@318] | — |
| 96 | Frame | {{board.map((mark, index) =&gt; &lt;button type="button" key={index} onClick={() =&gt; move(index)} disabled={Boolean(mark) \|\| done \|\| (mode === 'robot' && turn !== 'X')}&gt;{mark}&lt;/bu}} {{done && &lt;ResultButton onClick={() =&gt; reset()}&gt;Rematch&lt;/ResultButton&gt;}} | onExit onExit | — |
| 96 | button / button | vs Robot | onClick () =&gt; reset('robot') [reset@95] | — |
| 96 | button / button | 2 Players | onClick () =&gt; reset('friends') [reset@95] | — |
| 96 | button / button | {{mark}} | onClick () =&gt; move(index) [move@324] | Disabled when Boolean(mark) \|\| done \|\| (mode === 'robot' && turn !== 'X') |
| 96 | ResultButton | Rematch | onClick () =&gt; reset() [reset@95] | Shown when done |
| 103 | Frame | Rock, Paper, Scissors {{message}} · Round {{Math.min(5, rounds.length + 1)}} of 5 {{choice !== null && rounds.length &gt; 0 && &lt;div className="added-versus"&gt;&lt;span&gt;You: {options[rounds[rounds.length - 1].user]}&lt;/span&gt;&lt;b&gt;VS&lt;/b&gt;&lt;span&gt;Robot: {options[rounds[rou}} {{options.map((item, index) =&gt; &lt;button key={item} onClick={() =&gt; play(index)} disabled={rounds.length &gt;= 5}&gt;{item}&lt;/button&gt;)}} {{rounds.length === 5 && &lt;ResultButton onClick={() =&gt; { setRounds([]); setMessage('Choose your first hand.'); startRef.current = Date.now(); }}&gt;Play again&lt;/ResultButton&gt;}} | onExit onExit | — |
| 103 | button | {{item}} | onClick () =&gt; play(index) [play@383] | Disabled when rounds.length &gt;= 5 |
| 103 | ResultButton | Play again | onClick () =&gt; { setRounds([]); setMessage('Choose your first hand.'); startRef.current = Date.now(); } | Shown when rounds.length === 5 |
| 109 | Frame | Roll three dice You · {{hero}} HP Opponent · {{enemy}} HP {{roll && &lt;p className="arcade-feedback"&gt;Your {roll.playerDice.join(' + ')} = {roll.playerDamage} damage · Opponent {roll.enemyDice.join(' + ')} = {roll.enemyDamage}&lt;/p&gt;}} 🎲 Roll Dice {{finished && &lt;h2&gt;{enemy === 0 ? 'Victory!' : 'Battle over'}&lt;/h2&gt;}} | onExit onExit | — |
| 109 | ResultButton | 🎲 Roll Dice | onClick battle [battle@108] | Disabled when finished |
| 117 | Frame | Coin Flipper Tycoon Wallet: {{wallet}} · Luck upgrade: level {{luck}} · {{message}} {{flip === 'Heads' ? '🙂' : flip === 'Tails' ? '⭐' : '🪙'}} Wager Call Heads Call Tails Luck upgrade · {{100 + luck * 100}} | onExit onExit | — |
| 117 | input / number | — | onChange (event) =&gt; setBet(event.target.value) [target@422] | — |
| 117 | button | Call Heads | onClick () =&gt; wager('Heads') [wager@115] | — |
| 117 | button | Call Tails | onClick () =&gt; wager('Tails') [wager@115] | — |
| 117 | button | Luck upgrade · {{100 + luck * 100}} | onClick upgrade [upgrade@116] | Disabled when wallet &lt; 100 + luck * 100 |
| 123 | Frame | Switch every light off Each tap toggles that tile and its neighbors. {{board.map((on, index) =&gt; &lt;button key={index} className={on ? 'on' : ''} onClick={() =&gt; click(index)} aria-label={on ? 'Light on' : 'Light off'} /&gt;)}} {{moves}} moves | onExit onExit | — |
| 123 | button | on ? 'Light on' : 'Light off' | onClick () =&gt; click(index) [click@142] | — |
| 129 | Frame | Move every disc to the right peg Never place a larger disc on a smaller disc. Select a peg, then another. {{pegs.map((peg, index) =&gt; &lt;button key={index} onClick={() =&gt; move(index)} className={selected === index ? 'selected' : ''}&gt;&lt;span className="added-peg-pole" /&gt;{peg.map((dis}} {{moves}} moves · minimum for three discs: 7 | onExit onExit | — |
| 129 | button | {{peg.map((disk) =&gt; &lt;i key={disk} style={{ width: `${disk * 28}%` }}&gt;{disk}&lt;/i&gt;)}} Peg {{index + 1}} | onClick () =&gt; move(index) [move@324] | — |
| 136 | Frame | Break the four-color code {{message}} · {{tries}} guesses left {{row.map((color, index) =&gt; &lt;button key={index} style={{ background: colors[color] }} onClick={() =&gt; setRow((old) =&gt; old.map((value, i) =&gt; i === index ? (value + 1) % color}} Submit code {{history.map((item, index) =&gt; &lt;p key={index}&gt;{item.row.map((value) =&gt; &lt;i style={{ background: colors[value] }} key={`${index}-${value}`} /&gt;)} · {item.exact} exact, {item.p}} | onExit onExit | — |
| 136 | button | `Change pin ${index + 1}` | onClick () =&gt; setRow((old) =&gt; old.map((value, i) =&gt; i === index ? (value + 1) % colors.length : value)) | — |
| 136 | ResultButton | Submit code | onClick submit [submit@430] | Disabled when over |
| 143 | Frame | Order the numbered tiles Tap a tile beside the empty square. {{moves}} moves. {{tiles.map((tile, index) =&gt; &lt;button key={index} disabled={!tile} onClick={() =&gt; click(index)}&gt;{tile \|\| ''}&lt;/button&gt;)}} | onExit onExit | — |
| 143 | button | {{tile \|\| ''}} | onClick () =&gt; click(index) [click@142] | Disabled when !tile |
| 150 | Frame | Type the approaching word {{target}} Clear word {{score}} words cleared | onExit onExit | — |
| 150 | form | Clear word | onSubmit submit [submit@430] | — |
| 150 | input | Type the word | onChange (event) =&gt; setText(event.target.value) [target@422] | — |
| 158 | Frame | Find the exit Move with arrows, WASD, or the touch pad. Exit is the green square. {{layout.flatMap((line,y)=&gt;line.split('').map((wall,x)=&gt;&lt;span key={`${x}-${y}`} className={line[x]==='1'?'wall':''}&gt;{pos[0]===x&&pos[1]===y?'🙂':x===8&&y===8?'🚪':''}&lt;/span}} ↑ ← ↓ → {{moves}} steps | onExit onExit | — |
| 158 | button / button | ↑ | onClick ()=&gt;move(0,-1) [move@324] | — |
| 158 | button / button | ← | onClick ()=&gt;move(-1,0) [move@324] | — |
| 158 | button / button | ↓ | onClick ()=&gt;move(0,1) [move@324] | — |
| 158 | button / button | → | onClick ()=&gt;move(1,0) [move@324] | — |
| 165 | Frame | {{game.mode === 'duck-hunt' ? 'Aim at the target' : game.mode === 'fruit-ninja' ? 'Slice the target' : 'Tap the moving target'}} {{game.mode === 'fruit-ninja' ? '🍉' : game.mode === 'duck-hunt' ? '🦆' : game.mode === 'fruit-catcher' ? '🍎' : game.mode === 'missile' ? '🚀' : '✦'}} Hit targets to score. The round saves automatically when time expires. | onExit onExit | — |
| 165 | button / button | Hit target | onClick hit [hit@164] | — |
| 173 | Frame | {{game.name}} {{game.summary}} {{game.mode==='geometry'\|\|game.mode==='platformer'?'Jump over each incoming hazard.':game.mode==='helix'?'Rotate around the tower and find each gap.':game.mode==='hex-dodge}} {{Array.from({length:lanes},(_,index)=&gt;&lt;button key={index} className={`${position===index?'player':''} ${hazard===index?'hazard':''}`} onClick={()=&gt;move(index-position)}&gt;{p}} ← Move Move → Safe moves: {{score}} · {{seconds}} s remaining | onExit onExit | — |
| 173 | button | {{position===index?'◆':hazard===index?'✹':''}} | onClick ()=&gt;move(index-position) [move@324] | — |
| 173 | button | ← Move | onClick ()=&gt;move(-1) [move@324] | — |
| 173 | button | Move → | onClick ()=&gt;move(1) [move@324] | — |
| 180 | Frame | {{game.name}} Jump when a spike reaches the track. Survive and build distance. 🟦 ▲ Distance {{score}} · Lives {{lives}} Jump · Space / ↑ Touch to jump | onExit onExit | — |
| 180 | button | Jump · Space / ↑ | onClick jump [jump@179] | — |
| 180 | button | Touch to jump | onClick jump [jump@179] | — |
| 188 | Frame | Reach three safe lily pads Hop through traffic and cross the moving logs. Cars reset you; water costs a life. {{Array.from({length:30},(_,index)=&gt;{const x=index%5,y=Math.floor(index/5);const isFrog=frog.x===x&&frog.y===y;const car=[1,2,4].includes(y)&&cars[(y===1?0:y===2?1:2)]===x;}} ↑ Hop ← ↓ → Homes {{homes.length}} /3 · Lives {{lives}} | onExit onExit | — |
| 188 | button | ↑ Hop | onClick ()=&gt;hop(0,-1) [hop@186] | — |
| 188 | button | ← | onClick ()=&gt;hop(-1,0) [hop@186] | — |
| 188 | button | ↓ | onClick ()=&gt;hop(0,1) [hop@186] | — |
| 188 | button | → | onClick ()=&gt;hop(1,0) [hop@186] | — |
| 195 | Frame | {{game.name}} {{prompt.question}} {{prompt.options.map((option,index)=&gt;&lt;button key={`${option}-${index}`} onClick={()=&gt;answer(option)}&gt;{option}&lt;/button&gt;)}} Correct answers: {{score}} · a miss costs two seconds. | onExit onExit | — |
| 195 | button | {{option}} | onClick ()=&gt;answer(option) [answer@194] | — |
| 211 | Frame | Find the four hidden words Tap the letters in order across a row. {{grid.map((letter,index)=&gt;&lt;button key={index} className={selection.includes(index)?'selected':''} onClick={()=&gt;pick(index)}&gt;{letter}&lt;/button&gt;)}} {{words.map((word)=&gt;&lt;span className={found.includes(word)?'found':''} key={word}&gt;{found.includes(word)?`✓ ${word}`:word}&lt;/span&gt;)}} | onExit onExit | — |
| 211 | button | {{letter}} | onClick ()=&gt;pick(index) [pick@442] | — |
| 218 | Frame | Return the ball You {{playerScore}} · Robot {{cpuScore}} Drag your paddle, or use W/S and the arrow keys. First to five points wins. | onExit onExit | — |
| 218 | div | — | onPointerMove (event)=&gt;{const rect=event.currentTarget.getBoundingClientRect();setPaddle((event.clientY-rect.top)/rect.height*100);} [setPaddle@216] | — |
| 225 | Frame | WAIT FOR THE GREEN SIGNAL {{phase === 'wait' ? 'Wait…' : phase === 'ready' ? 'TAP NOW!' : phase === 'false-start' ? 'Too early!' : `${reaction} ms`}} {{phase === 'false-start' ? 'False start recorded. Start another round from GamePal.' : phase === 'done' ? 'Reaction saved to your GamePal score.' : 'Tap only after the sig}} | onExit onExit | — |
| 225 | button / button | {{phase === 'wait' ? 'Wait…' : phase === 'ready' ? 'TAP NOW!' : phase === 'false-start' ? 'Too early!' : `${reaction} ms`}} | onClick press [press@224] | — |
| 231 | Frame | {{cells.map((value,index)=&gt;&lt;span key={index} className={value&lt;0?'empty':''} style={{'--bubble':palette[value]}} /&gt;)}} Choose a column below to launch {{Array.from({length:8},(_,column)=&gt;&lt;button key={column} onClick={()=&gt;shoot(column)} disabled={done} aria-label={`Shoot column ${column+1}`}&gt;↓&lt;/button&gt;)}} {{done&&&lt;ResultButton onClick={onExit}&gt;Return to GamePal&lt;/ResultButton&gt;}} | onExit onExit | — |
| 231 | button | `Shoot column ${column+1}` | onClick ()=&gt;shoot(column) [shoot@277] | Disabled when done |
| 231 | ResultButton | Return to GamePal | onClick onExit | Shown when done |
| 237 | Frame | Tap the dark tile {{message}} {{[0,1,2,3].map((index)=&gt;&lt;button key={index} onClick={()=&gt;tap(index)} className={index===lane?'dark-tile':index===(lane+2)%4?'red-tile':''}&gt;{index===lane?'◆':index===(lane+}} {{score}} /25 clean taps | onExit onExit | — |
| 237 | button | {{index===lane?'◆':index===(lane+2)%4?'×':''}} | onClick ()=&gt;tap(index) [tap@236] | — |
| 244 | Frame | Stack the moving slabs Time each drop. A narrow overlap ends the tower. Height · {{drops}} slabs · Width · {{Math.round(width)}} % Drop slab {{done&&&lt;ResultButton onClick={onExit}&gt;Save score and exit&lt;/ResultButton&gt;}} | onExit onExit | — |
| 244 | ResultButton | Drop slab | onClick drop [drop@263] | Disabled when done |
| 244 | ResultButton | Save score and exit | onClick onExit | Shown when done |
| 252 | Frame | Catch the falling fruit Move the basket under the falling fruit. Three misses end the run. {{[0,1,2,3,4].map((index)=&gt;&lt;div key={index}&gt;{fruit===index&&&lt;span className="falling-fruit"&gt;🍎&lt;/span&gt;}{lane===index&&&lt;span className="fruit-basket"&gt;🧺&lt;/span&gt;}&lt;/div&gt;)}} ← Left Right → Fruit caught · {{score/10}} · Lives · {{lives}} | onExit onExit | — |
| 252 | button | ← Left | onClick ()=&gt;move(-1) [move@324] | — |
| 252 | button | Right → | onClick ()=&gt;move(1) [move@324] | — |
| 258 | Frame | Hit the range target Target · {{distance}} m · {{message}} 🎯 Angle · {{angle}} ° Power · {{power}} m/s Fire shell · {{8-shots}} left Direct hits · {{hits}} / 8 | onExit onExit | — |
| 258 | input / range | — | onChange (event)=&gt;setAngle(Number(event.target.value)) [target@422] | — |
| 258 | input / range | — | onChange (event)=&gt;setPower(Number(event.target.value)) [target@422] | — |
| 258 | ResultButton | Fire shell · {{8-shots}} left | onClick fire [fire@326] | — |
| 264 | Frame | Drop a chip through the pegs Choose your release lane. Center bins are safe; outer bins pay more. {{Array.from({length:7},(_,row)=&gt;&lt;div key={row}&gt;{Array.from({length:7},(_,col)=&gt;&lt;i key={col} className={path.some((item)=&gt;item.row===row&&item.lane===col)?'chip-path':''}&gt;•}} ×4 · ×2 · ×1 · ×0 · ×1 · ×2 · ×4 {{[0,1,2,3,4,5,6].map((lane)=&gt;&lt;button type="button" key={lane} onClick={()=&gt;drop(lane)} disabled={busy\|\|drops&gt;=5} aria-label={`Drop at lane ${lane+1}`}&gt;↓&lt;/button&gt;)}} {{drops}} /5 drops · {{total}} credits | onExit onExit | — |
| 264 | button / button | `Drop at lane ${lane+1}` | onClick ()=&gt;drop(lane) [drop@263] | Disabled when busy\|\|drops&gt;=5 |
| 271 | Frame | Match the tones Tap two tiles to hear their notes. Find six matching pairs. {{cards.map((tone,index)=&gt;&lt;button key={index} className={open.includes(index)\|\|matched.includes(index)?'revealed':''} onClick={()=&gt;reveal(index)}&gt;{open.includes(index)\|\|mat}} {{matched.length/2}} /6 pairs · {{turns}} turns | onExit onExit | — |
| 271 | button | {{open.includes(index)\|\|matched.includes(index)?`${Math.round(tone)} Hz`:'♪'}} | onClick ()=&gt;reveal(index) [reveal@270] | — |
| 278 | Frame | Time the shot {{message}} Shoot · {{10-shots}} left {{made}} baskets · {{shots}} shots | onExit onExit | — |
| 278 | ResultButton | Shoot · {{10-shots}} left | onClick shoot [shoot@277] | Disabled when shots&gt;=10 |
| 284 | Frame | Clear the alien fleet {{message}} · Lives {{lives}} {{Array.from({length:5},(_,row)=&gt;&lt;div key={row}&gt;{Array.from({length:5},(_,col)=&gt;{const alien=aliens.find((item)=&gt;item.row===row&&item.col===col);return &lt;span key={col}&gt;{ali}} {{[0,1,2,3,4].map((col)=&gt;&lt;button key={col} className={col===column?'current':''} onClick={()=&gt;setColumn(col)}&gt;{col===column?'▲':'·'}&lt;/button&gt;)}} ← Move Fire · Space Move → | onExit onExit | — |
| 284 | button | {{col===column?'▲':'·'}} | onClick ()=&gt;setColumn(col) | — |
| 284 | button | ← Move | onClick ()=&gt;setColumn((value)=&gt;Math.max(0,value-1)) | — |
| 284 | button | Fire · Space | onClick fire [fire@326] | — |
| 284 | button | Move → | onClick ()=&gt;setColumn((value)=&gt;Math.min(4,value+1)) | — |
| 291 | Frame | Land gently on the pad Keep speed low, angle near zero, and stay over the pad. 🚀 Vertical speed · {{Math.max(0,speed).toFixed(1)}} m/s · Fuel · {{fuel}} % ◀ Tilt left ▲ Thrust Tilt right ▶ {{status==='descend'?'Use short thrust bursts; gravity keeps pulling down.':status}} | onExit onExit | — |
| 291 | button | ◀ Tilt left | onClick ()=&gt;tilt(-10) [tilt@290] | — |
| 291 | button | ▲ Thrust | onClick thrust [thrust@290] | — |
| 291 | button | Tilt right ▶ | onClick ()=&gt;tilt(10) [tilt@290] | — |
| 298 | Frame | Park in the highlighted bay Drive through the lot without bumping parked cars. {{Array.from({length:36},(_,index)=&gt;&lt;span key={index} className={`${walls.has(index)?'parked':''} ${index===5?'parking-goal':''} ${index===pos?'parking-player':''}`}&gt;{index}} ↑ ← ↓ → {{moves}} moves · {{bumps}} bumps | onExit onExit | — |
| 298 | button | ↑ | onClick ()=&gt;move(0,-1) [move@324] | — |
| 298 | button | ← | onClick ()=&gt;move(-1,0) [move@324] | — |
| 298 | button | ↓ | onClick ()=&gt;move(0,1) [move@324] | — |
| 298 | button | → | onClick ()=&gt;move(1,0) [move@324] | — |
| 305 | Frame | Hold out against the wave Move with the pad. Fire at a nearby zombie. Health · {{health}} {{Array.from({length:25},(_,index)=&gt;&lt;span key={index}&gt;{player===index?'🧍':zombies.includes(index)?'🧟':''}&lt;/span&gt;)}} ↑ ← ↓ → Fire {{score}} zombies defeated | onExit onExit | — |
| 305 | button | ↑ | onClick ()=&gt;step(0,-1) [step@304] | — |
| 305 | button | ← | onClick ()=&gt;step(-1,0) [step@304] | — |
| 305 | button | ↓ | onClick ()=&gt;step(0,1) [step@304] | — |
| 305 | button | → | onClick ()=&gt;step(1,0) [step@304] | — |
| 305 | button | Fire | onClick fire [fire@326] | — |
| 312 | Frame | Place defenses on enemy lanes Select a lane to build a tower (costs one base energy). Towers fire automatically. {{[0,1,2,3,4].map((lane)=&gt;&lt;button key={lane} onClick={()=&gt;build(lane)} className={towers[lane]?'tower-built':''}&gt;&lt;small&gt;Lane {lane+1}&lt;/small&gt;&lt;span&gt;{towers[lane]?'🏰':'＋'}&lt;/}} Base · {{base}} · Enemies stopped · {{kills}} · Wave · {{wave}} | onExit onExit | — |
| 312 | button | Lane {{lane+1}} {{towers[lane]?'🏰':'＋'}} | onClick ()=&gt;build(lane) [build@311] | — |
| 319 | Frame | Keep the ball in play ● {{message}} · {{score}} targets · {{lives}} balls Left flipper · A Right flipper · L | onExit onExit | — |
| 319 | button | Left flipper · A | onClick ()=&gt;flip('left') [flip@318] | — |
| 319 | button | Right flipper · L | onClick ()=&gt;flip('right') [flip@318] | — |
| 328 | Frame | Clear the asteroid field Turn, move, and fire along your ship’s heading. Lives · {{lives}} {{Array.from({length:49},(_,index)=&gt;{const x=index%7,y=Math.floor(index/7);return &lt;span key={index}&gt;{ship.x===x&&ship.y===y?'🚀':rocks.some((rock)=&gt;rock.x===x&&rock.y===y)?}} ↶ Turn ↑ Thrust Fire · Space Turn ↷ {{score}} /12 asteroids destroyed | onExit onExit | — |
| 328 | button | ↶ Turn | onClick ()=&gt;turn(-1) [turn@325] | — |
| 328 | button | ↑ Thrust | onClick ()=&gt;move(0,-1) [move@324] | — |
| 328 | button | Fire · Space | onClick fire [fire@326] | — |
| 328 | button | Turn ↷ | onClick ()=&gt;turn(1) [turn@325] | — |
| 344 | Frame | Complete rows to keep the stack low {{lines}} rows cleared · use arrows to move and rotate. {{board.map((filled,index)=&gt;&lt;span key={index} className={filled\|\|occupied.has(index)?'filled':''}/&gt;)}} ← Rotate ↻ ↓ → Drop {{ended&&&lt;ResultButton onClick={onExit}&gt;Save result&lt;/ResultButton&gt;}} | onExit onExit | — |
| 344 | button / button | ← | onClick ()=&gt;act('left') [act@340] | Disabled when ended |
| 344 | button / button | Rotate ↻ | onClick ()=&gt;act('rotate') [act@340] | Disabled when ended |
| 344 | button / button | ↓ | onClick ()=&gt;act('down') [act@340] | Disabled when ended |
| 344 | button / button | → | onClick ()=&gt;act('right') [act@340] | Disabled when ended |
| 344 | button / button | Drop | onClick ()=&gt;act('drop') [act@340, drop@263] | Disabled when ended |
| 344 | ResultButton | Save result | onClick onExit | Shown when ended |
| 413 | Frame | Capture the other side {{winner ? `${winner} wins!` : `${turn === 'b' ? 'Player 1 · Black' : 'Player 2 · Red'} to move. Capture jumps are required whenever available.`}} {{board.map((piece, index) =&gt; &lt;button type="button" key={index} className={`${(Math.floor(index / size) + index % size) % 2 ? 'dark' : ''} ${selected === index ? 'selected'}} {{moves}} moves · select a highlighted square to move. | onExit onExit | — |
| 413 | button / button | `${piece ? `${piece.toLowerCase() === 'b' ? 'Black' : 'Red'}${piece === piece.toUpperCase() ? ' king' : ''}` : 'Empty'} square ${index + 1}` | onClick () =&gt; play(index) [play@383] | — |
| 418 | Frame | Draw one loop around the center clue Toggle edges to satisfy the number of edges around each cell. {{moves}} moves | onExit onExit | — |
| 418 | LoopPuzzle | — | onComplete onComplete · onMove () =&gt; setMoves((value) =&gt; value + 1) | — |
| 425 | button | Toggle top edge | onClick ()=&gt;toggle('h',row*3+col) [toggle@423] | — |
| 425 | button | Toggle right edge | onClick ()=&gt;toggle('v',row*4+col+1) [toggle@423] | — |
| 425 | button | Toggle bottom edge | onClick ()=&gt;toggle('h',(row+1)*3+col) [toggle@423] | — |
| 425 | button | Toggle left edge | onClick ()=&gt;toggle('v',row*4+col) [toggle@423] | — |
| 425 | ResultButton | Check loop | onClick verify [verify@424] | — |
| 431 | Frame | Fill the mini crossword Enter one answer for each clue. Use the crossing letters to check spelling. {{clues.map((clue,index)=&gt;&lt;label key={clue.answer}&gt;&lt;span&gt;&lt;b&gt;{index+1}.&lt;/b&gt; {clue.hint}&lt;/span&gt;&lt;input value={answers[index]} onChange={(event)=&gt;setAnswers((old)=&gt;old.map((val}} Check answers {{submitted&&&lt;p className="arcade-feedback"&gt;Answers: GRID · CODE · GAME&lt;/p&gt;}} | onExit onExit | — |
| 431 | form | {{clues.map((clue,index)=&gt;&lt;label key={clue.answer}&gt;&lt;span&gt;&lt;b&gt;{index+1}.&lt;/b&gt; {clue.hint}&lt;/span&gt;&lt;input value={answers[index]} onChange={(event)=&gt;setAnswers((old)=&gt;old.map((val}} Check answers | onSubmit submit [submit@430] | — |
| 431 | input | — | onChange (event)=&gt;setAnswers((old)=&gt;old.map((value,i)=&gt;i===index?event.target.value:value)) [target@422] | Disabled when submitted |
| 437 | Frame | Curve a shot into orbit {{message}} ⚪ ◎ Launch angle · {{angle}} ° Power · {{power}} Take shot · {{5-shots}} left | onExit onExit | — |
| 437 | input / range | — | onChange (event)=&gt;setAngle(Number(event.target.value)) [target@422] | — |
| 437 | input / range | — | onChange (event)=&gt;setPower(Number(event.target.value)) [target@422] | — |
| 437 | ResultButton | Take shot · {{5-shots}} left | onClick launch [launch@436] | — |
| 443 | Frame | Search the letter grid Tap a row containing one of the listed words, forward or backward. {{grid.map((letter,index)=&gt;&lt;button key={index} onClick={()=&gt;pick(index)}&gt;{letter}&lt;/button&gt;)}} {{list.map((item)=&gt;&lt;span key={item} className={found.includes(item)?'found':''}&gt;{found.includes(item)?`✓ ${item}`:item}&lt;/span&gt;)}} {{word}} | onExit onExit | — |
| 443 | button | {{letter}} | onClick ()=&gt;pick(index) [pick@442] | — |
| 448 | GuessNumber | — | onComplete onComplete · onExit onExit | — |
| 449 | Flood | — | onComplete onComplete · onExit onExit | — |
| 450 | MemoryMatch | — | onComplete onComplete · onExit onExit | — |
| 451 | TicTacToe | — | onComplete onComplete · onExit onExit | — |
| 452 | Rps | — | onComplete onComplete · onExit onExit | — |
| 453 | DiceBattle | — | onComplete onComplete · onExit onExit | — |
| 454 | CoinTycoon | — | onComplete onComplete · onExit onExit | — |
| 455 | LightsOut | — | onComplete onComplete · onExit onExit | — |
| 456 | Hanoi | — | onComplete onComplete · onExit onExit | — |
| 457 | GuessCode | — | onComplete onComplete · onExit onExit | — |
| 458 | SlidingPuzzle | — | onComplete onComplete · onExit onExit | — |
| 459 | WordSearch | — | onComplete onComplete · onExit onExit | — |
| 460 | Maze | — | onComplete onComplete · onExit onExit | — |
| 461 | TypingRace | — | onComplete onComplete · onExit onExit | — |
| 462 | Pong | — | onComplete onComplete · onExit onExit | — |
| 463 | Whack | — | onComplete onComplete · onExit onExit | — |
| 464 | CookieClicker | — | onComplete onComplete · onExit onExit | — |
| 465 | Simon | — | onComplete onComplete · onExit onExit | — |
| 466 | QuickDraw | — | onComplete onComplete · onExit onExit | — |
| 467 | BubbleShooter | — | onComplete onComplete · onExit onExit | — |
| 468 | PianoTiles | — | onComplete onComplete · onExit onExit | — |
| 469 | StackTower | — | onComplete onComplete · onExit onExit | — |
| 470 | FruitCatcher | — | onComplete onComplete · onExit onExit | — |
| 471 | Artillery | — | onComplete onComplete · onExit onExit | — |
| 472 | Asteroids | — | onComplete onComplete · onExit onExit | — |
| 473 | SpaceInvaders | — | onComplete onComplete · onExit onExit | — |
| 474 | LunarLander | — | onComplete onComplete · onExit onExit | — |
| 475 | Parking | — | onComplete onComplete · onExit onExit | — |
| 476 | Tetris | — | onComplete onComplete · onExit onExit | — |
| 477 | Pinball | — | onComplete onComplete · onExit onExit | — |
| 478 | TowerDefense | — | onComplete onComplete · onExit onExit | — |
| 479 | ZombieRun | — | onComplete onComplete · onExit onExit | — |
| 480 | Pong | — | onComplete onComplete · onExit onExit | — |
| 481 | SoundMatcher | — | onComplete onComplete · onExit onExit | — |
| 482 | HoopShot | — | onComplete onComplete · onExit onExit | — |
| 483 | Checkers | — | onComplete onComplete · onExit onExit | — |
| 484 | SmallBoard | — | onComplete onComplete · onExit onExit | — |
| 485 | DailyCrossword | — | onComplete onComplete · onExit onExit | — |
| 486 | OrbitGolf | — | onComplete onComplete · onExit onExit | — |
| 487 | GameScavenger | — | onComplete onComplete · onExit onExit | — |
| 488 | Plinko | — | onComplete onComplete · onExit onExit | — |
| 489 | TimedPrompt | — | onComplete onComplete · onExit onExit | — |
| 490 | TargetChallenge | — | onComplete onComplete · onExit onExit | — |
| 491 | JumpRunner | — | onComplete onComplete · onExit onExit | — |
| 492 | FroggerRun | — | onComplete onComplete · onExit onExit | — |
| 493 | GenericDirectionChallenge | — | onComplete onComplete · onExit onExit | — |
| 494 | TargetChallenge | — | onComplete onComplete · onExit onExit | — |
| 499 | GenericGame | — | onComplete onComplete · onExit onExit | — |

### pages/gamepal/ArcadeMiniGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 7 | button / button | Exit game | onClick onExit | — |
| 70 | ArcadeShell | {{board.flatMap((row, r) =&gt; row.map((value, c) =&gt; &lt;div role="gridcell" key={`${r}-${c}`} className={`tile2048-cell value-${value \|\| 0}`} aria-label={value ? String(value) :}} ↑ {{status !== 'playing' && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;{status === 'won' ? '2048 reached!' : 'Board locked'}&lt;/strong&gt;&lt;button type="button" onClick={reset}&gt;Pla}} | onExit onExit | — |
| 73 | button | Move up | onClick () =&gt; turn('up') | — |
| 73 | button | Move left | onClick () =&gt; turn('left') | — |
| 73 | button | Move down | onClick () =&gt; turn('down') | — |
| 73 | button | Move right | onClick () =&gt; turn('right') | — |
| 74 | button / button | Play again | onClick reset [reset@213] | Shown when status !== 'playing' |
| 122 | ArcadeShell | {{Array.from({ length: size * size }, (_, index) =&gt; { const cell = cells[index]; const flagged = cell?.flag \|\| pendingFlags.has(index); return &lt;button type="button" role="g}} {{message}} · {{flagCount}} / {{mineCount}} flags {{status !== 'playing' && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;{status === 'won' ? 'Field cleared!' : 'Mine found'}&lt;/strong&gt;&lt;button type="button" onClick={newField}&gt;N}} | onExit onExit | — |
| 123 | button / button | flagged ? 'Flagged mine' : cell?.open ? cell.mine ? 'Mine' : `${cell.count \|\| 'empty'} adjacent mines` : 'Hidden tile' | onClick () =&gt; open(index) [open@106] · onContextMenu (event) =&gt; { event.preventDefault(); toggleFlag(index); } [toggleFlag@119] · onTouchStart (event) =&gt; { const tile = event.currentTarget; tile.longPressTimer = window.setTimeout(() =&gt; toggleFlag(index), 520); } [toggleFlag@119] · onTouchEnd (event) =&gt; window.clearTimeout(event.currentTarget.longPressTimer) | — |
| 123 | button / button | New field | onClick newField [newField@120] | Shown when status !== 'playing' |
| 150 | ArcadeShell | {{message}} {{board.map((row, r) =&gt; row.map((value, c) =&gt; &lt;button key={`${r}-${c}`} role="gridcell" type="button" onClick={() =&gt; turn === 1 \|\| mode === 'friends' ? drop(c, turn) : unde}} {{status !== 'playing' && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;{message}&lt;/strong&gt;&lt;button type="button" onClick={reset}&gt;Rematch&lt;/button&gt;&lt;/div&gt;}} | onExit onExit | — |
| 150 | button | vs Robot | onClick () =&gt; { setMode('robot'); reset(); } [reset@213] | — |
| 150 | button | 2 Players | onClick () =&gt; { setMode('friends'); reset(); } [reset@213] | — |
| 151 | button / button | `Row ${r + 1} column ${c + 1}${value ? ` player ${value}` : ''}` | onClick () =&gt; turn === 1 \|\| mode === 'friends' ? drop(c, turn) : undefined | Disabled when Boolean(value) \|\| status !== 'playing' \|\| (mode === 'robot' && turn === 2) |
| 151 | button / button | Rematch | onClick reset [reset@213] | Shown when status !== 'playing' |
| 166 | ArcadeShell | {{Array.from({ length: 6 }, (_, r) =&gt; { const word = guesses[r] \|\| (r === guesses.length ? current : ''); const colors = guesses[r] ? wordColors(guesses[r], answer) : []; r}} {{keyboard.map((key) =&gt; &lt;button type="button" key={key} className={keyState(key)} onClick={() =&gt; enter(key)}&gt;{key}&lt;/button&gt;)}} ⌫ ENTER {{message}} {{status !== 'playing' && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;{status === 'won' ? 'Word solved!' : 'Good practice!'}&lt;/strong&gt;&lt;button type="button" onClick={reset}&gt;Ne}} | onExit onExit | — |
| 167 | button / button | {{key}} | onClick () =&gt; enter(key) [key@193] | — |
| 167 | button / button | ⌫ | onClick () =&gt; enter('BACKSPACE') | — |
| 167 | button / button | ENTER | onClick () =&gt; enter('ENTER') | — |
| 167 | button / button | New puzzle | onClick reset [reset@213] | Shown when status !== 'playing' |
| 182 | ArcadeShell | ↑ {{!running && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;Run over · {score} orbs&lt;/strong&gt;&lt;button type="button" onClick={reset}&gt;Run again&lt;/button&gt;&lt;/div&gt;}} | onExit onExit | — |
| 182 | button | ↑ | onClick () =&gt; { state.current.queued = { x: 0, y: -1 }; } | — |
| 182 | button | ← | onClick () =&gt; { state.current.queued = { x: -1, y: 0 }; } | — |
| 182 | button | ↓ | onClick () =&gt; { state.current.queued = { x: 0, y: 1 }; } | — |
| 182 | button | → | onClick () =&gt; { state.current.queued = { x: 1, y: 0 }; } | — |
| 182 | button / button | Run again | onClick reset [reset@213] | Shown when !running |
| 196 | ArcadeShell | {{playing ? 'Tap or press Space to flap.' : `Flight ended after ${score} pipes.`}} {{!playing && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;Flight complete · {score} pipes&lt;/strong&gt;&lt;button type="button" onClick={reset}&gt;Fly again&lt;/button&gt;&lt;/div&gt;}} | onExit onExit | — |
| 196 | canvas | Flappy Bird flight course | onPointerDown flap | — |
| 196 | button / button | Fly again | onClick reset [reset@213] | Shown when !playing |
| 214 | ArcadeShell | {{playing ? 'Move the paddle under the ball.' : `Round complete · ${score} points.`}} {{!playing && &lt;div className="arcade-end-banner"&gt;&lt;strong&gt;{won ? 'Wall cleared!' : 'Ball lost'}&lt;/strong&gt;&lt;button type="button" onClick={reset}&gt;New round&lt;/button&gt;&lt;/div&gt;}} | onExit onExit | — |
| 214 | button / button | New round | onClick reset [reset@213] | Shown when !playing |
| 220 | Game | — | onComplete onComplete · onExit onExit | Shown when Game |

### pages/gamepal/BoardMiniGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 32 | button / button | Exit game | onClick onExit | — |
| 39 | button / button | {{value}} | onClick () =&gt; setCount(value) | Disabled when locked |
| 149 | BoardShell | {{mode === 'friends' ? &lt;PlayerCountPicker count={playerCount} setCount={(count) =&gt; { setPlayerCount(count); setTokens(Array.from({ length: 4 }, () =&gt; Array(4).fill(-1))); s}} {{[0, 1, 2, 3].map((player) =&gt; &lt;div key={`base-${player}`} className={`ludo-base ${['base-ruby', 'base-azure', 'base-amber', 'base-jade'][player]}`}&gt;&lt;strong&gt;{COLORS[player]}} {{TRACK.map(([row, column], index) =&gt; { const starter = COLORS.find((color) =&gt; color.start === index); return &lt;span key={`track-${index}`} className={`ludo-track-tile ${SAF}} {{HOME_STRETCHES.flatMap((lane, player) =&gt; lane.map(([row, column], index) =&gt; &lt;span key={`home-${player}-${index}`} className={`ludo-home-tile ${index === lane.length - 1 ?}} {{tokens.slice(0, activePlayerCount).flatMap((pieces, player) =&gt; pieces.map((step, token) =&gt; { if (step &lt; 0 \|\| step === 56) return null; const [row, column] = locationFor(p}} {{notice}} {{players.map((player, index) =&gt; &lt;div key={player.name} className={turn === index ? 'active' : ''} style={{ '--player': player.hex }}&gt;&lt;span&gt;&lt;/span&gt;&lt;strong&gt;{player.name}&lt;/st}} | onExit onExit | — |
| 151 | button / button | 🤖 Play with robot | onClick () =&gt; { setMode('robot'); setPlayerCount(2); setTokens(Array.from({ length: 4 }, () =&gt; Array(4).fill(-1))); setTurn(0); setDie(null); setFinished(false); } | Disabled when hasStarted |
| 151 | button / button | 👥 Play with friends | onClick () =&gt; { setMode('friends'); setPlayerCount(2); setTokens(Array.from({ length: 4 }, () =&gt; Array(4).fill(-1))); setTurn(0); setDie(null); setFinished(false); } | Disabled when hasStarted |
| 153 | button / button | `${players[player]?.name \|\| COLORS[player].name} token ${index + 1}, in yard` | onClick () =&gt; player === turn && moveToken(index) | Disabled when player !== turn \|\| !canMove(step) \|\| finished · Shown when step &lt; 0 |
| 160 | button / button | `${players[player].name} token ${token + 1}` | onClick () =&gt; player === turn && moveToken(token) | Disabled when player !== turn \|\| !canMove(step) \|\| finished |
| 163 | button / button | {{rolling ? '🎲' : die ?? '🎲'}} {{die === null ? 'ROLL DICE' : 'SELECT A TOKEN'}} | onClick rollDie | Disabled when finished \|\| rolling \|\| die !== null \|\| (mode === 'robot' && turn !== 0) |
| 217 | BoardShell | {{boardNumbers.map(({ number, gridRow, gridColumn }) =&gt; &lt;div role="gridcell" key={number} className={`snakes-square ${number % 2 ? 'odd' : 'even'} ${SNAKES[number] ? 'snake}} {{notice}} {{players.map((player, index) =&gt; &lt;div key={player.name} className={turn === index ? 'active' : ''} style={{ '--player': player.hex }}&gt;&lt;span&gt;&lt;/span&gt;&lt;strong&gt;{player.name}&lt;/st}} | onExit onExit | — |
| 223 | button / button | {{rolling ? '🎲' : die ?? '🎲'}} {{finished ? 'FINISHED' : 'ROLL DICE'}} | onClick roll [roll@186] | Disabled when finished \|\| rolling |
| 230 | LudoKing | — | onComplete onComplete · onExit onExit | — |
| 231 | SnakeLadders | — | onComplete onComplete · onExit onExit | — |

### pages/gamepal/CanvasSpecialGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 6 | button / button | Exit game | onClick onExit | — |
| 23 | CanvasShell | Throw blade Tap arena or press Space {{ended && &lt;p className="arcade-feedback"&gt;{hits &gt;= 12 ? 'Target cleared. Clean work.' : `Run over · ${hits} clean hits.`}&lt;/p&gt;}} | onExit onExit | — |
| 23 | canvas | Knife Show rotating target | onPointerDown () =&gt; fireRef.current?.() | — |
| 23 | button / button | Throw blade | onClick () =&gt; fireRef.current?.() | Disabled when ended |
| 41 | CanvasShell | ↑ Jump ↓ Hold to duck {{ended && &lt;p className="arcade-feedback"&gt;Run ended at {distance}. Start another round from the results panel.&lt;/p&gt;}} | onExit onExit | — |
| 41 | canvas | Pixel dinosaur runner | onPointerDown () =&gt; jumpRef.current?.() | — |
| 41 | button / button | ↑ Jump | onClick () =&gt; jumpRef.current?.() | Disabled when ended |
| 41 | button / button | ↓ Hold to duck | onPointerDown () =&gt; { duckRef.current = true; } · onPointerUp () =&gt; { duckRef.current = false; } · onPointerLeave () =&gt; { duckRef.current = false; } | Disabled when ended |
| 60 | CanvasShell | ← Left ↑ Jump Right → {{ended && &lt;p className="arcade-feedback"&gt;Descent complete · {distance} m · {gifts} gifts collected.&lt;/p&gt;}} | onExit onExit | — |
| 60 | button / button | ← Left | onClick () =&gt; moveRef.current?.(-1) | — |
| 60 | button / button | ↑ Jump | onClick () =&gt; jumpRef.current?.() | — |
| 60 | button / button | Right → | onClick () =&gt; moveRef.current?.(1) | — |
| 66 | Game | — | onComplete onComplete · onExit onExit | Shown when Game |

### pages/gamepal/CognitiveMiniGame.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 129 | button / button | Exit workout | onClick onExit | — |
| 150 | button / button | {{option}} | onClick (event) =&gt; chooseAnswer(option, event.nativeEvent.timeStamp) [chooseAnswer@96] | Disabled when Boolean(selected) \|\| (game.id === 'memory' && showSequence) |

### pages/gamepal/GamePalHub.jsx

API paths referenced in this component: `/api/gamepal/dashboard`, `/api/gamepal/history`, `/api/gamepal/friends`, `/api/gamepal/rooms`, `/api/gamepal/rooms/`, `/api/gamepal/session`, `/api/gamepal/friends/`.

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 538 | AdditionalMiniGame | — | onComplete handleGameComplete [handleGameComplete@453] → /api/gamepal/session, /api/gamepal/friends/, /api/gamepal/rooms/, /api/gamepal/dashboard, /api/gamepal/history · onExit () =&gt; { window.clearTimeout(completionTransitionRef.current); completionTransitionRef.current = null; completionHandled.current = false; setActiveChallenge(null); setActiveRoom(null); setActiveGame(null); } | — |
| 542 | Game | — | onComplete handleGameComplete [handleGameComplete@453] → /api/gamepal/session, /api/gamepal/friends/, /api/gamepal/rooms/, /api/gamepal/dashboard, /api/gamepal/history · onExit () =&gt; { window.clearTimeout(completionTransitionRef.current); completionTransitionRef.current = null; completionHandled.current = false; setActiveChallenge(null); setActiveRoom(null); setActiveGame(null); } | — |
| 546 | button / button | Try again | onClick () =&gt; { setLoading(true); setMessage(''); setDashboardReloadKey((key) =&gt; key + 1); } | — |
| 568 | button / button | {{tab === 'Today' ? &lt;i className="ph ph-sun"&gt;&lt;/i&gt; : tab === 'Game library' ? &lt;i className="ph ph-game-controller"&gt;&lt;/i&gt; : tab === 'Play with friends' ? &lt;i className="ph ph-u}} {{tab}} | onClick () =&gt; { if (tab === 'Play with friends') { setGroupRoomsLoading(true); setFriendChallengesLoading(true); } setActiveTab(tab); } | — |
| 571 | button / button | Dismiss message | onClick () =&gt; setMessage('') | Shown when message |
| 576 | button / button | {{routineDone ? 'Daily routine complete' : &lt;&gt;&lt;i className="ph-fill ph-play"&gt;&lt;/i&gt; {completedToday.length ? 'Continue today’s workout' : 'Start today’s workout'}&lt;/&gt;}} | onClick () =&gt; openGameRules(dailyGames.find((game) =&gt; !completedToday.includes(game.name)) \|\| dailyGames[0]) | Disabled when !dailyGames.length \|\| routineDone · Shown when activeTab === 'Today' |
| 583 | button / button | {{category}} | onClick () =&gt; saveGoals(category) [saveGoals@435] | Shown when activeTab === 'Today' |
| 588 | button / button | Explore all games | onClick () =&gt; setActiveTab('Game library') | Shown when activeTab === 'Today' |
| 592 | button / button | 0 {{index + 1}} {{game.category}} {{game.name}} {{game.summary}} {{done ? &lt;&gt;&lt;i className="ph-fill ph-check-circle"&gt;&lt;/i&gt; Complete today&lt;/&gt; : &lt;&gt;Play this game &lt;i className="ph ph-arrow-up-right"&gt;&lt;/i&gt;&lt;/&gt;}} | onClick () =&gt; openGameRules(game) | Shown when activeTab === 'Today' |
| 602 | input | Find a game | onChange (event) =&gt; setLibrarySearch(event.target.value) | Shown when activeTab === 'Game library' |
| 602 | button / button | {{category}} | onClick () =&gt; setLibraryCategory(category) | Shown when activeTab === 'Game library' |
| 604 | button / button | {{game.category}} {{game.name}} {{game.summary}} Play game | onClick () =&gt; openGameRules(game) | Shown when activeTab === 'Game library' |
| 611 | button / button | Refresh | onClick () =&gt; Promise.all([refreshFriendChallenges(), refreshGroupRooms()]).catch((error) =&gt; setMessage(error.response?.data?.message \|\| 'Could not refresh GamePal rooms.')) | Shown when activeTab === 'Play with friends' |
| 613 | form | HOST A ROOM Start a group game Anyone with your code can join for five minutes. The creator starts when the group is ready. Choose a game {{GAMES.map((game) =&gt; &lt;option value={game.id} key={game.id}&gt;{game.name} · {game.category}&lt;/option&gt;)}} Create room code | onSubmit createGroupRoom [createGroupRoom@300] → /api/gamepal/rooms | Shown when activeTab === 'Play with friends' |
| 616 | select | {{GAMES.map((game) =&gt; &lt;option value={game.id} key={game.id}&gt;{game.name} · {game.category}&lt;/option&gt;)}} | onChange (event) =&gt; setRoomGameId(event.target.value) | Shown when activeTab === 'Play with friends' |
| 617 | button / submit | Create room code | form submit createGroupRoom [createGroupRoom@300] → /api/gamepal/rooms | Shown when activeTab === 'Play with friends' |
| 619 | form | ONE-TO-ONE DUEL Invite one student Challenge a friend by their IPCS student email. You each play a round and compare scores. Choose a game {{GAMES.map((game) =&gt; &lt;option value={game.id} key={game.id}&gt;{game.name} · {game.category}&lt;/option&gt;)}} Friend’s student email Invite & play | onSubmit createFriendChallenge [createFriendChallenge@316] → /api/gamepal/friends | Shown when activeTab === 'Play with friends' |
| 622 | select | {{GAMES.map((game) =&gt; &lt;option value={game.id} key={game.id}&gt;{game.name} · {game.category}&lt;/option&gt;)}} | onChange (event) =&gt; setFriendGameId(event.target.value) | Shown when activeTab === 'Play with friends' |
| 623 | input / email | friend@example.com | onChange (event) =&gt; setFriendEmail(event.target.value) | Shown when activeTab === 'Play with friends' |
| 624 | button / submit | Invite & play | form submit createFriendChallenge [createFriendChallenge@316] → /api/gamepal/friends | Shown when activeTab === 'Play with friends' |
| 626 | form | JOIN YOUR GROUP Have a room code? Enter the six-character code from your host before the joining timer ends. Room code Join room Once the host starts, the room closes. A finished room code cannot be reused. | onSubmit joinGroupRoom [joinGroupRoom@333] → /api/gamepal/rooms/ | Shown when activeTab === 'Play with friends' |
| 630 | input | e.g. 7KQ4MX | onChange (event) =&gt; setRoomCodeInput(event.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 6)) | Shown when activeTab === 'Play with friends' |
| 630 | button / submit | Join room | form submit joinGroupRoom [joinGroupRoom@333] → /api/gamepal/rooms/ | Disabled when roomCodeInput.length !== 6 · Shown when activeTab === 'Play with friends' |
| 637 | button / button | Try again | onClick () =&gt; { refreshGroupRooms().catch(() =&gt; {}); } | Shown when activeTab === 'Play with friends' · Shown unless groupRoomsLoading · Shown when groupRoomsError |
| 650 | button / button | Copy code | onClick () =&gt; copyRoomCode(room.code) [copyRoomCode@366] | Shown when activeTab === 'Play with friends' · Shown unless groupRoomsLoading · Shown unless groupRoomsError · Shown when groupRooms.length · Shown when room.status === 'Waiting' && isCreator |
| 652 | button / button | Play now | onClick () =&gt; openGameRules(game, { room }) | Shown when activeTab === 'Play with friends' · Shown unless groupRoomsLoading · Shown unless groupRoomsError · Shown when groupRooms.length · Shown when room.status === 'In progress' · Shown when mine?.score == null |
| 656 | button / button | {{canStart ? &lt;&gt;&lt;i className="ph-fill ph-play"&gt;&lt;/i&gt; Start game&lt;/&gt; : &lt;&gt;&lt;i className="ph ph-hourglass"&gt;&lt;/i&gt; Need 2+ players&lt;/&gt;}} | onClick () =&gt; startGroupRoom(room) [startGroupRoom@349] → /api/gamepal/rooms/ | Disabled when !canStart · Shown when activeTab === 'Play with friends' · Shown unless groupRoomsLoading · Shown unless groupRoomsError · Shown when groupRooms.length · Shown when room.status === 'Waiting' && isCreator |
| 664 | button / button | Try again | onClick () =&gt; { refreshFriendChallenges().catch(() =&gt; {}); } | Shown when activeTab === 'Play with friends' · Shown unless friendChallengesLoading · Shown when friendChallengesError |
| 675 | button / button | Play now | onClick () =&gt; openGameRules(game, { challenge }) | Shown when activeTab === 'Play with friends' · Shown unless friendChallengesLoading · Shown unless friendChallengesError · Shown when friendChallenges.length · Shown when !played && game |
| 692 | button / button | Try again | onClick () =&gt; { setHistoryLoading(true); setHistoryReloadKey((key) =&gt; key + 1); } | Shown when activeTab === 'Progress' · Shown when !historyLoading && historyError |
| 713 | button / button | Back to GamePal | onClick () =&gt; { setLastGameResult(null); setGroupCelebration(null); setChallengeCelebration(null); } | Shown when lastGameResult |
| 721 | div | {{Array.from({ length: 18 }, (_, index) =&gt; &lt;i key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${(index % 7) * -0.31}s`, '--particle-drift': `${((index}} {{challengeCelebration.outcome === 'win' ? '🏆' : challengeCelebration.outcome === 'loss' ? '🎮' : '🤝'}} {{challengeCelebration.gameName}} · head-to-head {{challengeCelebration.outcome === 'win' ? 'Victory!' : challengeCelebration.outcome === 'loss' ? 'Good game!' : 'It’s a tie!'}} {{challengeCelebration.outcome === 'win' ? `You beat ${challengeCelebration.friendName \|\| 'your friend'}—that was a brilliant round.` : challengeCelebration.outcome === 'lo}} Back to challenges | onMouseDown (event) =&gt; { if (event.target === event.currentTarget) setChallengeCelebration(null); } | Shown when challengeCelebration && !lastGameResult |
| 729 | button / button | Back to challenges | onClick () =&gt; setChallengeCelebration(null) | Shown when challengeCelebration && !lastGameResult |
| 745 | button / button | Close & start game | onClick startGameAfterRules [startGameAfterRules@144] | Shown when pendingGame |
| 761 | button / button | Back to GamePal | onClick () =&gt; setGroupCelebration(null) | Shown when groupCelebration && !lastGameResult |

### pages/gamepal/ReferenceMiniGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 29 | button / button | Exit game | onClick onExit | — |
| 87 | GameFrame | {{Math.min(wrong + 1, clues.length)}} of {{clues.length}} clues {{Math.max(0, maxGuesses - wrong)}} {{maxGuesses - wrong === 1 ? 'guess' : 'guesses'}} left {{clues.slice(0, Math.min(wrong + 1, clues.length)).map((clue, index) =&gt; &lt;div className="pinpoint-clue" key={clue}&gt;&lt;span&gt;0{index + 1}&lt;/span&gt;&lt;p&gt;{clue}&lt;/p&gt;&lt;/div&gt;)}} Your answer Guess {{message && &lt;p className={`reference-game-feedback ${done ? 'success' : ''}`} role="status"&gt;&lt;i className={`ph-fill ${done ? 'ph-check-circle' : 'ph-lightbulb'}`}&gt;&lt;/i&gt;{mess}} | onExit onExit | — |
| 90 | form | Your answer Guess | onSubmit submit [submit@68] | — |
| 90 | input | Type a word… | onChange (event) =&gt; setGuess(event.target.value) | Disabled when done |
| 90 | button / submit | Guess | form submit submit [submit@68] | Disabled when done \|\| !guess.trim() |
| 128 | GameFrame | START {{puzzle.start}} {{puzzle.startHint}} FINISH {{puzzle.finish}} {{puzzle.finishHint}} {{puzzle.start}} START {{slots.map((word, index) =&gt; &lt;button type="button" className={`crossclimb-slot ${picked ? 'ready' : ''}`} key={index} onClick={() =&gt; placeInSlot(index)} aria-label={`Word l}} {{puzzle.finish}} FINISH {{available.map((word) =&gt; &lt;button type="button" key={word} className={picked === word ? 'selected' : ''} onClick={() =&gt; setPicked(picked === word ? '' : word)}&gt;{word}&lt;/butt}} Check ladder {{message && &lt;p className={`reference-game-feedback ${message.includes('complete') ? 'success' : ''}`} role="status"&gt;{message}&lt;/p&gt;}} | onExit onExit | — |
| 130 | button / button | `Word ladder space ${index + 1}${word ? `: ${word}` : ''}` | onClick () =&gt; placeInSlot(index) [placeInSlot@119] | — |
| 131 | button / button | {{word}} | onClick () =&gt; setPicked(picked === word ? '' : word) | — |
| 132 | button / button | Check ladder | onClick check [check@298] | — |
| 172 | GameFrame | Place queen Add note {{queens.length}} / 6 queens {{regions.flatMap((row, rowIndex) =&gt; row.map((region, column) =&gt; { const key = `${rowIndex},${column}`; const queen = queens.some((item) =&gt; item.key === key); return &lt;butto}} Check queens {{message}} | onExit onExit | — |
| 173 | button / button | Place queen | onClick () =&gt; setTool('queen') | — |
| 173 | button / button | Add note | onClick () =&gt; setTool('note') | — |
| 174 | button / button | `Row ${rowIndex + 1}, column ${column + 1}, region ${region + 1}${queen ? ', queen' : ''}` | onClick () =&gt; place(rowIndex, column) [place@154] | — |
| 175 | button / button | Check queens | onClick check [check@298] | — |
| 224 | GameFrame | Sun Moon Tap a tile to cycle blank → sun → moon. {{cells.flatMap((row, rowIndex) =&gt; row.map((cell, column) =&gt; { const fixed = givens.has(`${rowIndex},${column}`); return &lt;button type="button" key={`${rowIndex}-${column}`}}} Relations {{relations.map(({ a, b, kind }, index) =&gt; &lt;span key={index}&gt;R{a[0] + 1}C{a[1] + 1} &lt;b&gt;{kind}&lt;/b&gt; R{b[0] + 1}C{b[1] + 1}&lt;/span&gt;)}} Check grid {{message}} | onExit onExit | — |
| 226 | button / button | `Row ${rowIndex + 1}, column ${column + 1}, ${cell === null ? 'blank' : cell === 0 ? 'sun' : 'moon'}${fixed ? ', clue' : ''}` | onClick () =&gt; toggle(rowIndex, column) [toggle@206] | Disabled when fixed |
| 228 | button / button | Check grid | onClick check [check@298] | — |
| 263 | GameFrame | Route {{path.length}} / 25 tiles Reset {{Array.from({ length: 25 }, (_, index) =&gt; { const pathIndex = path.indexOf(index); return &lt;button type="button" key={index} className={`${pathIndex &gt;= 0 ? 'in-path' : ''} }} {{message}} | onExit onExit | — |
| 264 | button / button | Reset | onClick () =&gt; { setPath([]); setMessage('Route cleared. Start at number 1 in the top-left corner.'); } | — |
| 265 | button / button | `Row ${Math.floor(index / 5) + 1}, column ${(index % 5) + 1}${checkpoints.has(index) ? `, checkpoint ${checkpoints.get(index)}` : ''}` | onClick () =&gt; select(index) [select@246] | — |
| 311 | GameFrame | {{givensCount}} clues Clear entries {{board.flatMap((row, rowIndex) =&gt; row.map((value, column) =&gt; { const blank = blanks.has(`${rowIndex},${column}`); const isSelected = selected?.row === rowIndex && selected}} {{Array.from({ length: SUDOKU_SIZE }, (_, index) =&gt; &lt;button type="button" key={index + 1} onClick={() =&gt; enterNumber(index + 1)} disabled={!selected} aria-pressed={selected}} Check puzzle {{message}} | onExit onExit | — |
| 312 | button / button | Clear entries | onClick () =&gt; setEntries({}) | — |
| 313 | button / button | `Row ${rowIndex + 1}, column ${column + 1}${value ? `, ${value}` : ', empty'}` | onClick () =&gt; blank && setSelected({ row: rowIndex, column }) | — |
| 314 | button / button | {{index + 1}} | onClick () =&gt; enterNumber(index + 1) [enterNumber@293] | Disabled when !selected |
| 314 | button / button | — | onClick () =&gt; { if (selected) setEntries((current) =&gt; ({ ...current, [`${selected.row},${selected.column}`]: 0 })); } | Disabled when !selected |
| 315 | button / button | Check puzzle | onClick check [check@298] | — |
| 370 | GameFrame | {{Array.from({ length: 16 }, (_, index) =&gt; { const row = Math.floor(index / 4); const column = index % 4; const key = `${row},${column}`; const pieceIndex = occupied.get(ke}} {{pieceShapes.map((shape, index) =&gt; &lt;button type="button" key={index} className={piece === index ? 'active' : ''} disabled={placed.some((placement) =&gt; placement.piece === i}} Rotate Undo {{occupied.size}} / 16 {{message}} | onExit onExit | — |
| 371 | button / button | `Row ${row + 1}, column ${column + 1}${pieceIndex === undefined ? ', empty' : ', covered'}` | onClick () =&gt; placeAt(row, column) [placeAt@349] | — |
| 372 | button / button | Patch {{index + 1}} | onClick () =&gt; setPiece(index) | Disabled when placed.some((placement) =&gt; placement.piece === index) |
| 372 | button / button | Rotate | onClick rotate [rotate@364] | — |
| 372 | button / button | Undo | onClick undo [undo@365] | Disabled when !placed.length |
| 416 | GameFrame | {{words.map((word, index) =&gt; &lt;button type="button" key={word} className={`${wordIndex === index ? 'active' : ''} ${used.includes(index) ? 'complete' : ''}`} disabled={used.}} {{grid.map((letter, index) =&gt; { const pathIndex = wordPath.indexOf(index); return &lt;button type="button" key={index} className={`${used.some((word) =&gt; WEND_PATHS[word].inclu}} {{used.reduce((total, index) =&gt; total + words[index].length, 0)}} / 16 letters connected Clear current path {{message}} | onExit onExit | — |
| 417 | button / button | {{used.includes(index) ? &lt;i className="ph-fill ph-check-circle"&gt;&lt;/i&gt; : `0${index + 1}`}} {{word}} | onClick () =&gt; chooseWord(index) [chooseWord@394] | Disabled when used.includes(index) |
| 418 | button / button | `Tile ${letter}${used.some((word) =&gt; WEND_PATHS[word].includes(index)) ? ', already used' : ''}` | onClick () =&gt; selectTile(index) [selectTile@395] | — |
| 419 | button / button | Clear current path | onClick () =&gt; setWordPath([]) | — |
| 429 | Game | — | onComplete onComplete · onExit onExit | — |

### pages/gamepal/SpecialMiniGames.jsx

| Line | Control | Label or field | Action / destination | Display or disabled condition |
|---:|---|---|---|---|
| 7 | button / button | Exit game | onClick onExit | — |
| 63 | GameShell | PRECISION ARENA · {{Math.floor(hits / 4) + 1}} Find the opening. Tap when the target’s lower edge is clear. Three collisions end the run. {{knives.map((angle, index) =&gt; &lt;i key={index} className="knife-stuck-blade" style={{ transform: `rotate(${angle}deg) translateY(-95px)` }}&gt;➤&lt;/i&gt;)}} ➤ {{lastResult}} Throw knife | onExit onExit | — |
| 79 | button / button | Throw knife | onClick throwKnife [throwKnife@38] | Disabled when ended |
| 168 | GameShell | 🎁 {{gifts}} {{[0, 1, 2].map((column) =&gt; &lt;span key={column} className="snow-lane-line" style={{ left: `${((column + 1) / 3) * 100}%` }}&gt;&lt;/span&gt;)}} {{items.map((item) =&gt; &lt;span key={item.id} className={`snow-course-item ${item.type}`} style={{ left: `${(item.lane + .5) * 33.333}%`, top: prefersReducedMotion ? `${item.y}}} 🛷 {{lastResult}} Jump Keyboard: ← / → or A / D to steer · Space / ↑ to jump | onExit onExit | — |
| 178 | button / button | Move left | onClick () =&gt; move(-1) [move@109] | — |
| 178 | button / button | Jump | onClick jump [jump@206] | — |
| 178 | button / button | Move right | onClick () =&gt; move(1) [move@109] | — |
| 249 | GameShell | {{Math.floor(ticks / 2).toString().padStart(4, '0')}} ☁ ☁ {{obstacles.map((item) =&gt; &lt;span key={item.id} className={`dino-obstacle ${item.kind}`} style={{ left: `${item.x}%`, '--travel-duration': `${(110 / item.speed / 20).toFixed(}} 🦖 {{lastResult}} Jump Hold to duck Keyboard: Space / ↑ to jump · Hold ↓ to duck | onExit onExit | — |
| 259 | button / button | Jump | onClick jump [jump@206] | — |
| 259 | button / button | Hold to duck | onPointerDown () =&gt; duck(true) [duck@211] · onPointerUp () =&gt; duck(false) [duck@211] · onPointerLeave () =&gt; duck(false) [duck@211] | — |
| 343 | GameShell | WORD CONNECTIONS · ROUND {{solved.length + 1}} Find the common thread. Choose four tiles, then lock in your connection. The board changes every time you play. {{solved.map((group) =&gt; &lt;div className="association-solved" key={group.name}&gt;&lt;strong&gt;{group.name}&lt;/strong&gt;&lt;span&gt;{group.words.join(' · ')}&lt;/span&gt;&lt;/div&gt;)}} {{tiles.map((tile) =&gt; { const isSolved = solved.some((group) =&gt; group.words.includes(tile.word)); return &lt;button type="button" key={tile.word} disabled={isSolved} className}} {{feedback}} Check group {{mistakes}} incorrect {{mistakes === 1 ? 'guess' : 'guesses'}} · {{4 - solved.length}} groups left | onExit onExit | — |
| 351 | button / button | {{tile.word}} | onClick () =&gt; choose(tile.word) [choose@322] | Disabled when isSolved |
| 354 | button / button | Check group | onClick submit [submit@326] | Disabled when selected.length !== 4 |
| 518 | GameShell | Resign {{position.board.map((row, rowIndex) =&gt; row.map((piece, colIndex) =&gt; { const isLight = (rowIndex + colIndex) % 2 === 0; const isSelected = selected?.[0] === rowIndex && sel}} {{outcome && &lt;div className={`chess-outcome ${outcome}`}&gt;&lt;strong&gt;{outcome === 'win' ? 'Checkmate — you win!' : outcome === 'loss' ? 'Game over' : 'Draw game'}&lt;/strong&gt;&lt;span}} Tap a white piece to view legal moves. Captures, castling, en passant, and queen promotion are supported. | onExit onExit | — |
| 520 | button / button | Resign | onClick resign [resign@517] | Disabled when Boolean(outcome) |
| 526 | button / button | `${String.fromCharCode(97 + colIndex)}${8 - rowIndex}${piece ? ` ${pieceColor(piece) === 'w' ? 'white' : 'black'} ${piece.toLowerCase()}` : ''}` | onClick () =&gt; clickSquare(rowIndex, colIndex) [clickSquare@502] | — |
| 539 | KnifeShow | — | onComplete onComplete · onExit onExit | — |
| 540 | SnowRider | — | onComplete onComplete · onExit onExit | — |
| 541 | DinoRunner | — | onComplete onComplete · onExit onExit | — |
| 542 | ChessTactics | — | onComplete onComplete · onExit onExit | — |
| 543 | WordAssociation | — | onComplete onComplete · onExit onExit | — |

## Appendix B. Backend action and middleware index

Literal route declarations from both backends. Inline checks appear in the final column when present on the declaration line. Router- or app-level middleware applies in addition to this column. The source line is the anchor for reading any multiline handler, further server-side checks, and storage effects.

| Portal | Method | Endpoint | Source | Handler or middleware on declaration line |
|---|---|---|---|---|
| TPO Portal | GET | /health | backend/server.js:88 | (_req, res) =&gt; res.json({ success: true, service: 'worker' }) |
| TPO Portal | POST | /api/auth/login | backend/server.js:317 | captureLoginAttempt, loginAddressRateLimit, loginRateLimit, controllers.login |
| TPO Portal | POST | /api/auth/verify-session | backend/server.js:318 | controllers.verifySession |
| TPO Portal | POST | /api/audit/interactions | backend/server.js:453 | async (req, res, next) =&gt; { |
| TPO Portal | POST | /api/audit/automation-events | backend/server.js:498 | automationAuditRateLimit, (req, res) =&gt; { |
| TPO Portal | GET | /api/career-hub | backend/server.js:556 | requireSession('portal'), careerHubControllers.getCareerFeed |
| TPO Portal | GET | /api/courses | backend/server.js:557 | requireSession('portal'), controllers.getCourses |
| TPO Portal | POST | /api/tpo/dashboard-stats | backend/server.js:588 | controllers.getDashboardStats |
| TPO Portal | GET | /api/tpo/notifications | backend/server.js:589 | requireSession('portal'), controllers.getNotifications |
| TPO Portal | POST | /api/tpo/students | backend/server.js:590 | controllers.getStudents |
| TPO Portal | POST | /api/tpo/students/lookup | backend/server.js:591 | controllers.lookupTpoStudent |
| TPO Portal | POST | /api/tpo/students/edit-requests | backend/server.js:592 | controllers.submitStudentEditRequest |
| TPO Portal | POST | /api/tpo/students/update-student | backend/server.js:593 | controllers.updateStudent |
| TPO Portal | POST | /api/tpo/applications | backend/server.js:594 | controllers.getApplications |
| TPO Portal | POST | /api/tpo/applications/update | backend/server.js:595 | upload.single('offerLetterFile'), controllers.updateApplication |
| TPO Portal | POST | /api/tpo/applications/update-log | backend/server.js:596 | upload.single('offerLetterFile'), controllers.updatePlacementLog |
| TPO Portal | POST | /api/tpo/applications/update-placed | backend/server.js:597 | upload.single('offerLetterFile'), controllers.updatePlacedStudent |
| TPO Portal | POST | /api/tpo/applications/add | backend/server.js:598 | upload.single('offerLetterFile'), controllers.addApplication |
| TPO Portal | POST | /api/tpo/applications/direct-interview | backend/server.js:599 | controllers.addDirectInterview |
| TPO Portal | GET | /api/tpo/interview-recipients | backend/server.js:600 | requireSession('portal'), controllers.getInterviewCcOptions |
| TPO Portal | POST | /api/tpo/applications/email-student | backend/server.js:601 | controllers.emailStudent |
| TPO Portal | GET | /api/tpo/vacancies | backend/server.js:602 | controllers.getVacancies |
| TPO Portal | GET | /api/tpo/vacancies/form-options | backend/server.js:603 | requireSession('vacancies-write'), controllers.getVacancyFormOptions |
| TPO Portal | POST | /api/tpo/vacancies/add | backend/server.js:604 | requireSession('vacancies-write'), parseVacancyLogo, controllers.addVacancy |
| TPO Portal | PUT | /api/tpo/vacancies/:jobId | backend/server.js:605 | requireSession('vacancies-write'), parseVacancyLogo, controllers.updateVacancy |
| TPO Portal | DELETE | /api/tpo/vacancies/:jobId | backend/server.js:606 | requireSession('vacancies-write'), controllers.deleteVacancy |
| TPO Portal | GET | /api/tpo/events | backend/server.js:607 | requireSession('portal'), controllers.getEvents |
| TPO Portal | GET | /api/tpo/branches | backend/server.js:608 | requireSession('events-write'), controllers.getBranches |
| TPO Portal | POST | /api/tpo/events/add | backend/server.js:609 | requireSession('events-write'), upload.single('posterFile'), controllers.addEvent |
| TPO Portal | POST | /api/tpo/events/:eventKey/cancel | backend/server.js:610 | requireSession('events-write'), controllers.cancelEvent |
| TPO Portal | POST | /api/tpo/events/:eventKey/reschedule | backend/server.js:611 | requireSession('events-write'), controllers.rescheduleEvent |
| TPO Portal | POST | /api/tpo/issues | backend/server.js:612 | controllers.getIssues |
| TPO Portal | POST | /api/tpo/issues/update | backend/server.js:613 | controllers.updateIssue |
| TPO Portal | POST | /api/tpo/reports | backend/server.js:614 | controllers.getReports |
| TPO Portal | GET | /api/tpo/reports/recipients | backend/server.js:615 | controllers.getMonthlyReportRecipients |
| TPO Portal | POST | /api/tpo/reports/send | backend/server.js:616 | controllers.sendMonthlyTpoReport |
| TPO Portal | POST | /api/tpo/reports/send-branch | backend/server.js:617 | controllers.sendMonthlyBranchReport |
| TPO Portal | POST | /api/tpo/placed-students | backend/server.js:618 | controllers.getPlacedStudents |
| TPO Portal | POST | /api/tpo/placed-students/classification-suggestion | backend/server.js:619 | controllers.getPlacementClassificationSuggestion |
| TPO Portal | POST | /api/tpo/placed-students/delete | backend/server.js:620 | requireSession('portal'), controllers.deletePlacedStudent |
| TPO Portal | GET | /api/tpo/delete-requests | backend/server.js:621 | requireSession('portal'), controllers.getTpoDeleteRequests |
| TPO Portal | POST | /api/tpo/delete-requests/:requestId/review | backend/server.js:622 | requireSession('portal'), controllers.reviewTpoDeleteRequest |
| TPO Portal | GET | /api/admin/student-edit-requests | backend/server.js:623 | requireSession('portal'), controllers.getStudentEditRequests |
| TPO Portal | POST | /api/admin/student-edit-requests/:requestId/review | backend/server.js:624 | requireSession('portal'), controllers.reviewStudentEditRequest |
| TPO Portal | POST | /api/tpo/talentino | backend/server.js:625 | controllers.getTalentino |
| TPO Portal | POST | /api/tpo/talentino/online-attendance/:requestId/review | backend/server.js:626 | requireSession('portal'), controllers.reviewOnlineTalentinoAttendance |
| TPO Portal | POST | /api/tpo/clients | backend/server.js:627 | controllers.getClients |
| TPO Portal | GET | /api/public/partners | backend/server.js:628 | controllers.getPublicPartners |
| TPO Portal | GET | /api/public/placement-team | backend/server.js:629 | controllers.getPublicPlacementTeam |
| TPO Portal | GET | /api/public/openings | backend/server.js:630 | controllers.getPublicOpenings |
| TPO Portal | POST | /api/public/corporate-training-inquiries | backend/server.js:631 | publicInquiryRateLimit, controllers.submitCorporateTrainingInquiry |
| TPO Portal | POST | /api/public/hiring-inquiries | backend/server.js:632 | publicInquiryRateLimit, controllers.submitHiringInquiry |
| TPO Portal | GET | /api/placement/hiring-inquiries | backend/server.js:633 | requireSession('hiring-inquiries'), controllers.getHiringInquiries |
| TPO Portal | GET | /api/placement/hiring-inquiries/tpos | backend/server.js:634 | requireSession('hiring-inquiries'), controllers.getHiringInquiryTpos |
| TPO Portal | POST | /api/placement/hiring-inquiries/assign | backend/server.js:635 | requireSession('hiring-inquiries'), controllers.assignHiringInquiry |
| TPO Portal | GET | /api/public/mou/:token | backend/server.js:636 | controllers.getMouByToken |
| TPO Portal | GET | /api/public/placement-posters | backend/server.js:637 | controllers.getPublicPlacementPosters |
| TPO Portal | GET | /api/public/placement-posters/:fileId | backend/server.js:638 | controllers.streamPublicPlacementPoster |
| TPO Portal | GET | /api/public/team-photos | backend/server.js:639 | controllers.getPublicTeamPhotos |
| TPO Portal | GET | /api/public/team-photos/:fileId | backend/server.js:640 | controllers.streamPublicTeamPhoto |
| TPO Portal | GET | /api/public/magazines | backend/server.js:641 | controllers.getPublicMagazines |
| TPO Portal | GET | /api/tpo/clients/:id | backend/server.js:642 | controllers.getClientById |
| TPO Portal | POST | /api/tpo/clients/update | backend/server.js:643 | upload.single('logoFile'), controllers.updateClient |
| TPO Portal | POST | /api/tpo/clients/request-mou | backend/server.js:644 | controllers.requestMou |
| TPO Portal | POST | /api/tpo/clients/submit-mou | backend/server.js:645 | mouSubmitRateLimit, parseMouUploads, controllers.submitMou |
| TPO Portal | POST | /api/tpo/clients/add | backend/server.js:646 | upload.single('logoFile'), controllers.addClient |
| TPO Portal | POST | /api/tpo/profile/update-photo | backend/server.js:647 | requireSession('portal'), upload.single('photo'), controllers.updatePhoto |
| TPO Portal | GET | /api/tpo/drives | backend/server.js:648 | requireSession('placement-drive'), controllers.getDrives |
| TPO Portal | POST | /api/tpo/drives/update | backend/server.js:649 | requireSession('placement-drive'), controllers.updateDriveStatus |
| TPO Portal | GET | /api/tpo/trigger-resumes | backend/server.js:650 | requireSession('portal-admin'), controllers.triggerDailyCron |
| TPO Portal | GET | /api/tpo/test-daily-mail | backend/server.js:653 | requireSession('portal-admin'), controllers.triggerDailyCron |
| TPO Portal | GET | /api/admin/referral-mail/preview | backend/server.js:659 | controllers.getMonthlyReferralPreview |
| TPO Portal | POST | /api/admin/referral-mail/send | backend/server.js:660 | controllers.sendMonthlyReferralPreviewedBranch |
| TPO Portal | GET | /api/admin/users | backend/server.js:661 | controllers.getAdminUsers |
| TPO Portal | POST | /api/admin/users/add | backend/server.js:662 | controllers.addAdminUser |
| TPO Portal | POST | /api/admin/users/update | backend/server.js:663 | controllers.updateAdminUser |
| TPO Portal | POST | /api/admin/users/profile-photo | backend/server.js:664 | upload.single('photo'), controllers.updateAdminUserPhoto |
| TPO Portal | POST | /api/admin/users/delete | backend/server.js:665 | controllers.deleteAdminUser |
| TPO Portal | GET | /api/admin/courses | backend/server.js:666 | controllers.getCourses |
| TPO Portal | POST | /api/admin/courses/add | backend/server.js:667 | controllers.addCourse |
| TPO Portal | POST | /api/admin/courses/delete | backend/server.js:668 | controllers.deleteCourse |
| TPO Portal | GET | /api/admin/security-logs | backend/server.js:669 | controllers.getSecurityLogs |
| TPO Portal | GET | /api/admin/placement-reconciliation | backend/server.js:670 | requirePlacementReconciliationOwner, controllers.getPlacementReconciliation |
| TPO Portal | POST | /api/admin/placement-reconciliation/refresh | backend/server.js:671 | requirePlacementReconciliationOwner, controllers.refreshPlacementReconciliation |
| TPO Portal | POST | /api/admin/placement-reconciliation/repair-manual-saves | backend/server.js:672 | requirePlacementReconciliationOwner, controllers.repairManualPlacementSaves |
| TPO Portal | POST | /api/admin/placement-reconciliation/rebuild | backend/server.js:673 | requirePlacementReconciliationOwner, controllers.rebuildPlacedStudentProjection |
| TPO Portal | GET | /api/admin/placement-audit | backend/server.js:674 | requirePlacementReconciliationOwner, controllers.getPlacementAudit |
| TPO Portal | POST | /api/admin/trigger-resume-delivery | backend/server.js:675 | controllers.triggerDailyCron |
| TPO Portal | POST | /api/admin/company-opening-report | backend/server.js:676 | requirePlacementReconciliationOwner, controllers.triggerCompanyOpeningReport |
| TPO Portal | GET | /api/admin/corporate-training-inquiries | backend/server.js:677 | controllers.getCorporateTrainingInquiries |
| TPO Portal | POST | /api/admin/corporate-training-inquiries/assign | backend/server.js:678 | controllers.assignCorporateTrainingInquiry |
| TPO Portal | GET | /api/admin/branches | backend/server.js:679 | controllers.getBranches |
| TPO Portal | POST | /api/admin/branches/add | backend/server.js:680 | controllers.addBranch |
| TPO Portal | POST | /api/admin/branches/update | backend/server.js:681 | controllers.updateBranch |
| TPO Portal | POST | /api/admin/branches/delete | backend/server.js:682 | controllers.deleteBranch |
| TPO Portal | GET | /api/admin/trainer-logs | backend/server.js:683 | controllers.getTrainerLogs |
| TPO Portal | POST | /api/admin/trainer-logs/add | backend/server.js:684 | controllers.addTrainerLog |
| TPO Portal | POST | /api/admin/trainer-logs/update | backend/server.js:685 | controllers.updateTrainerLog |
| TPO Portal | GET | /api/lms/materials | backend/server.js:691 | controllers.getMaterials |
| TPO Portal | GET | /api/lms/materials/:materialId/view | backend/server.js:692 | controllers.getMaterialViewLink |
| TPO Portal | POST | /api/lms/materials/add | backend/server.js:693 | requireSession('learning-write'), controllers.addMaterial |
| TPO Portal | POST | /api/lms/materials/update | backend/server.js:694 | requireSession('learning-write'), controllers.updateMaterial |
| TPO Portal | POST | /api/lms/materials/delete | backend/server.js:695 | requireSession('learning-write'), controllers.deleteMaterial |
| TPO Portal | GET | /api/exams/questions | backend/server.js:698 | controllers.getQuestions |
| TPO Portal | POST | /api/exams/questions/add | backend/server.js:699 | requireSession('exam-manager'), controllers.addQuestion |
| TPO Portal | POST | /api/exams/questions/update | backend/server.js:700 | requireSession('exam-manager'), controllers.updateQuestion |
| TPO Portal | POST | /api/exams/questions/delete | backend/server.js:701 | requireSession('exam-manager'), controllers.deleteQuestion |
| TPO Portal | GET | /api/exams/results | backend/server.js:702 | controllers.getResults |
| TPO Portal | GET | /api/aptitude/questions | backend/server.js:703 | controllers.getAptQuestions |
| TPO Portal | GET | /api/aptitude/results | backend/server.js:704 | controllers.getAptResults |
| TPO Portal | POST | /api/aptitude/questions/add | backend/server.js:705 | requireSession('portal-admin'), controllers.addAptQuestion |
| TPO Portal | POST | /api/aptitude/questions/update | backend/server.js:706 | requireSession('portal-admin'), controllers.updateAptQuestion |
| TPO Portal | POST | /api/aptitude/questions/delete | backend/server.js:707 | requireSession('portal-admin'), controllers.deleteAptQuestion |
| TPO Portal | GET | /api/talentino-exams/questions | backend/server.js:714 | controllers.getTalExamQuestions |
| TPO Portal | GET | /api/talentino-exams/results | backend/server.js:715 | controllers.getTalExamResults |
| TPO Portal | POST | /api/talentino-exams/questions/add | backend/server.js:716 | requireSession('portal-admin'), controllers.addTalExamQuestion |
| TPO Portal | POST | /api/talentino-exams/questions/update | backend/server.js:717 | requireSession('portal-admin'), controllers.updateTalExamQuestion |
| TPO Portal | POST | /api/talentino-exams/questions/delete | backend/server.js:718 | requireSession('portal-admin'), controllers.deleteTalExamQuestion |
| TPO Portal | POST | /api/tpo/activity | backend/server.js:719 | requireSession('portal'), controllers.updateTpoActivity |
| TPO Portal | GET | /api/v1/assets/form-data | backend/server.js:724 | assetController(mysqlAssetManagement.controllers.getRegistrationData, assetControllers.getRegistrationData) |
| TPO Portal | POST | /api/v1/assets/add | backend/server.js:725 | requireSession('asset-operations'), upload.single('photo'), assetController(mysqlAssetManagement.controllers.addAsset, assetControllers.addAsset) |
| TPO Portal | PUT | /api/v1/assets/:assetId | backend/server.js:726 | requireSession('asset-operations'), upload.single('photo'), assetController(mysqlAssetManagement.controllers.updateAsset, assetControllers.updateAsset) |
| TPO Portal | POST | /api/v1/assets/:assetId/damage | backend/server.js:727 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.markAssetDamaged, assetControllers.markAssetDamaged) |
| TPO Portal | POST | /api/v1/assets/:assetId/archive | backend/server.js:728 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.archiveAsset, assetControllers.archiveAsset) |
| TPO Portal | GET | /api/v1/assets | backend/server.js:729 | assetController(mysqlAssetManagement.controllers.getAssets, assetControllers.getAssets) |
| TPO Portal | GET | /api/v1/assets/:assetId/details | backend/server.js:730 | assetController(mysqlAssetManagement.controllers.getAssetDetails, assetControllers.getAssetDetails) |
| TPO Portal | POST | /api/v1/assets/:assetId/qr-label | backend/server.js:731 | assetController(mysqlAssetManagement.controllers.registerAssetQrLabel, assetControllers.registerAssetQrLabel) |
| TPO Portal | GET | /api/v1/assets/:assetId/qr-image | backend/server.js:732 | assetController(mysqlAssetManagement.controllers.downloadAssetQrImage, assetControllers.downloadAssetQrImage) |
| TPO Portal | POST | /api/v1/assets/assign | backend/server.js:733 | requireSession('asset-operations'), upload.fields([{ name: 'photo', maxCount: 1 }, { name: 'returnPhoto', maxCount: 1 }]), assetController(mysqlAssetManagement.controllers.assignAsset, assetControllers.assignAsset) |
| TPO Portal | POST | /api/v1/assets/return | backend/server.js:734 | requireSession('asset-operations'), upload.single('photo'), assetController(mysqlAssetManagement.controllers.returnAsset, assetControllers.returnAsset) |
| TPO Portal | GET | /api/v1/assets/dashboard | backend/server.js:735 | assetController(mysqlAssetManagement.controllers.getAssetDashboardStats, assetControllers.getAssetDashboardStats) |
| TPO Portal | GET | /api/v1/assets/activity | backend/server.js:736 | assetController(mysqlAssetManagement.controllers.getAssetActivity, assetControllers.getAssetActivity) |
| TPO Portal | GET | /api/v1/assets/notifications | backend/server.js:737 | assetController(mysqlAssetManagement.controllers.getAssetNotifications, assetControllers.getAssetNotifications) |
| TPO Portal | GET | /api/v1/assets/approvals | backend/server.js:738 | assetController(mysqlAssetManagement.controllers.getAssetApprovals, assetControllers.getAssetApprovals) |
| TPO Portal | POST | /api/v1/assets/approvals/:requestId/decision | backend/server.js:739 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.decideAssetApproval, assetControllers.decideAssetApproval) |
| TPO Portal | GET | /api/v1/assets/inventory | backend/server.js:742 | assetController(mysqlAssetManagement.controllers.getInventory, assetControllers.getInventory) |
| TPO Portal | POST | /api/v1/assets/inventory/add | backend/server.js:743 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.addInventory, assetControllers.addInventory) |
| TPO Portal | POST | /api/v1/assets/inventory/stock | backend/server.js:744 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.updateStock, assetControllers.updateStock) |
| TPO Portal | GET | /api/v1/assets/transfers | backend/server.js:746 | assetController(mysqlAssetManagement.controllers.getTransfers, assetControllers.getTransfers) |
| TPO Portal | POST | /api/v1/assets/transfers/request | backend/server.js:747 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.requestTransfer, assetControllers.requestTransfer) |
| TPO Portal | POST | /api/v1/assets/transfers/approve | backend/server.js:748 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.approveTransfer, assetControllers.approveTransfer) |
| TPO Portal | POST | /api/v1/assets/transfers/reject | backend/server.js:749 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.rejectTransfer, assetControllers.rejectTransfer) |
| TPO Portal | POST | /api/v1/assets/transfers/receive | backend/server.js:750 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.receiveTransfer, assetControllers.receiveTransfer) |
| TPO Portal | POST | /api/v1/assets/notifications/summary | backend/server.js:751 | assetController(mysqlAssetManagement.controllers.sendAssetSummaryEmail, assetControllers.sendAssetSummaryEmail) |
| TPO Portal | GET | /api/v1/assets/maintenance | backend/server.js:753 | assetController(mysqlAssetManagement.controllers.getMaintenance, assetControllers.getMaintenance) |
| TPO Portal | POST | /api/v1/assets/maintenance/report | backend/server.js:754 | assetController(mysqlAssetManagement.controllers.reportMaintenance, assetControllers.reportMaintenance) |
| TPO Portal | POST | /api/v1/assets/maintenance/resolve | backend/server.js:755 | assetController(mysqlAssetManagement.controllers.resolveMaintenance, assetControllers.resolveMaintenance) |
| TPO Portal | POST | /api/v1/assets/config/category | backend/server.js:758 | requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addCategory, assetControllers.addCategory) |
| TPO Portal | POST | /api/v1/assets/config/subcategory | backend/server.js:759 | requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addSubcategory, assetControllers.addSubcategory) |
| TPO Portal | POST | /api/v1/assets/config/asset-type | backend/server.js:760 | requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addAssetType, assetControllers.addAssetType) |
| TPO Portal | POST | /api/v1/assets/config/location | backend/server.js:761 | requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addLocation, assetControllers.addLocation) |
| TPO Portal | POST | /api/v1/assets/config/vendor | backend/server.js:762 | requireSession('asset-admin'), assetController(mysqlAssetManagement.controllers.addVendor, assetControllers.addVendor) |
| TPO Portal | POST | /api/v1/assets/documents/upload | backend/server.js:765 | upload.single('file'), assetController(mysqlAssetManagement.controllers.uploadAssetDocument, assetControllers.uploadAssetDocument) |
| TPO Portal | POST | /api/v1/assets/dispose | backend/server.js:766 | requireSession('asset-operations'), assetController(mysqlAssetManagement.controllers.disposeAsset, assetControllers.disposeAsset) |
| TPO Portal | GET | /api/design/tasks | backend/server.js:774 | designControllers.getDesignDashboardData |
| TPO Portal | POST | /api/design/upload | backend/server.js:775 | upload.single('file'), designControllers.uploadDesignFile |
| TPO Portal | POST | /api/design/social | backend/server.js:776 | designControllers.trackSocialMedia |
| TPO Portal | POST | /api/design/sync-existing | backend/server.js:777 | designControllers.syncExistingPlacements |
| TPO Portal | POST | /api/design/category | backend/server.js:779 | designControllers.addDesignCategory |
| TPO Portal | POST | /api/design/task | backend/server.js:780 | designControllers.createManualTask |
| TPO Portal | GET | /api/academic/training | backend/server.js:788 | academicControllers.getTrainingData |
| TPO Portal | GET | /api/academic/data | backend/server.js:789 | academicControllers.getAcademicData |
| TPO Portal | GET | /api/academic/attendance/register | backend/server.js:790 | academicControllers.getAttendanceRegister |
| TPO Portal | POST | /api/academic/training/add | backend/server.js:791 | academicControllers.addTraining |
| TPO Portal | POST | /api/academic/training/update | backend/server.js:792 | academicControllers.updateTraining |
| TPO Portal | POST | /api/academic/batches/add | backend/server.js:793 | academicControllers.addBatch |
| TPO Portal | POST | /api/academic/batches/update | backend/server.js:794 | academicControllers.updateBatch |
| TPO Portal | POST | /api/academic/sessions/add | backend/server.js:795 | academicControllers.addSession |
| TPO Portal | POST | /api/academic/topics/add | backend/server.js:796 | academicControllers.addAcademicTopic |
| TPO Portal | POST | /api/academic/students/update | backend/server.js:797 | academicControllers.updateStudentAcademics |
| TPO Portal | POST | /api/academic/attendance/update | backend/server.js:798 | academicControllers.updateAttendance |
| TPO Portal | POST | /api/academic/attendance/mark-day | backend/server.js:799 | academicControllers.markDailyAttendance |
| TPO Portal | POST | /api/academic/attendance/import-master | backend/server.js:800 | academicControllers.importLegacyMasterAttendance |
| TPO Portal | POST | /api/academic/leaves/review | backend/server.js:801 | academicControllers.reviewLeaveRequest |
| TPO Portal | POST | /api/academic/diary/add | backend/server.js:802 | academicControllers.addDiaryEntry |
| Student Portal | POST | /api/auth/register | backend/routes/authRoutes.js:6 | registerUser |
| Student Portal | POST | /api/auth/login | backend/routes/authRoutes.js:7 | loginUser |
| Student Portal | POST | /api/auth/forgot-password | backend/routes/authRoutes.js:8 | forgotPasswordRateLimit, requestPasswordReset |
| Student Portal | POST | /api/auth/reset-password | backend/routes/authRoutes.js:9 | resetPassword |
| Student Portal | GET | /api/auth/courses | backend/routes/authRoutes.js:10 | getCourses |
| Student Portal | GET | /api/auth/branches | backend/routes/authRoutes.js:11 | getBranches |
| Student Portal | POST | /api/dashboard/data | backend/routes/dashboardRoutes.js:9 | authenticateToken, dashboardController.getDashboardData |
| Student Portal | GET | /api/dashboard/vacancies | backend/routes/dashboardRoutes.js:10 | authenticateToken, dashboardController.getVacancyData |
| Student Portal | GET | /api/dashboard/drive-alerts | backend/routes/dashboardRoutes.js:11 | authenticateToken, dashboardController.getDriveAlerts |
| Student Portal | GET | /api/dashboard/app-downloads | backend/routes/dashboardRoutes.js:12 | authenticateToken, dashboardController.getAppDownloads |
| Student Portal | POST | /api/dashboard/app-downloads/:type/download-link | backend/routes/dashboardRoutes.js:13 | authenticateToken, dashboardController.createAppDownloadLink |
| Student Portal | GET | /api/dashboard/app-downloads/file | backend/routes/dashboardRoutes.js:14 | dashboardController.streamAppDownload |
| Student Portal | POST | /api/dashboard/attendance | backend/routes/dashboardRoutes.js:15 | authenticateToken, dashboardController.markAttendance |
| Student Portal | GET | /api/dashboard/student-diary | backend/routes/dashboardRoutes.js:16 | authenticateToken, studentDiaryController.getStudentDiary |
| Student Portal | POST | /api/dashboard/student-diary/attendance | backend/routes/dashboardRoutes.js:17 | authenticateToken, studentDiaryController.markStudentAttendance |
| Student Portal | GET | /api/dashboard/leave | backend/routes/dashboardRoutes.js:18 | authenticateToken, leaveController.getLeaveRecords |
| Student Portal | POST | /api/dashboard/leave | backend/routes/dashboardRoutes.js:19 | authenticateToken, leaveController.submitLeaveRequest |
| Student Portal | POST | /api/dashboard/apply | backend/routes/dashboardRoutes.js:20 | authenticateToken, dashboardController.applyForJob |
| Student Portal | POST | /api/dashboard/drive-response | backend/routes/dashboardRoutes.js:23 | authenticateToken, dashboardController.submitDriveResponse |
| Student Portal | POST | /api/dashboard/profile/update | backend/routes/dashboardRoutes.js:26 | authenticateToken, dashboardController.updateProfile |
| Student Portal | POST | /api/dashboard/profile/document | backend/routes/dashboardRoutes.js:27 | authenticateToken, dashboardController.uploadDocument |
| Student Portal | POST | /api/dashboard/profile/password | backend/routes/dashboardRoutes.js:28 | authenticateToken, dashboardController.updatePassword |
| Student Portal | POST | /api/dashboard/support/issue | backend/routes/dashboardRoutes.js:31 | authenticateToken, dashboardController.submitIssue |
| Student Portal | GET | /api/dashboard/support/issues | backend/routes/dashboardRoutes.js:32 | authenticateToken, dashboardController.getStudentSupportIssues |
| Student Portal | POST | /api/dashboard/study-materials | backend/routes/dashboardRoutes.js:46 | authenticateToken, getStudyMaterialsList |
| Student Portal | POST | /api/dashboard/study-materials/stream | backend/routes/dashboardRoutes.js:47 | authenticateToken, streamMaterialPdf |
| Student Portal | POST | /api/dashboard/aptitude/start | backend/routes/dashboardRoutes.js:50 | authenticateToken, getAptitudeTest |
| Student Portal | POST | /api/dashboard/aptitude/submit | backend/routes/dashboardRoutes.js:51 | authenticateToken, submitAptitudeTest |
| Student Portal | POST | /api/dashboard/aptitude/history | backend/routes/dashboardRoutes.js:52 | authenticateToken, getTestHistory |
| Student Portal | GET | /api/dashboard/aptitude/leaderboard | backend/routes/dashboardRoutes.js:53 | getLeaderboard |
| Student Portal | POST | /api/dashboard/exam/start | backend/routes/dashboardRoutes.js:56 | authenticateToken, getSpecificTest |
| Student Portal | POST | /api/dashboard/exam/submit | backend/routes/dashboardRoutes.js:57 | authenticateToken, submitSpecificTest |
| Student Portal | POST | /api/gamepal/dashboard | backend/routes/gamePalRoutes.js:6 | authenticateToken, getGamePalDashboard |
| Student Portal | POST | /api/gamepal/session | backend/routes/gamePalRoutes.js:7 | authenticateToken, submitGameSession |
| Student Portal | GET | /api/gamepal/leaderboard | backend/routes/gamePalRoutes.js:8 | authenticateToken, getGamePalLeaderboard |
| Student Portal | GET | /api/gamepal/history | backend/routes/gamePalRoutes.js:9 | authenticateToken, getGamePalHistory |
| Student Portal | GET | /api/gamepal/friends | backend/routes/gamePalRoutes.js:10 | authenticateToken, getFriendChallenges |
| Student Portal | POST | /api/gamepal/friends | backend/routes/gamePalRoutes.js:11 | authenticateToken, createFriendChallenge |
| Student Portal | POST | /api/gamepal/friends/:id/score | backend/routes/gamePalRoutes.js:12 | authenticateToken, submitFriendChallengeScore |
| Student Portal | GET | /api/gamepal/rooms | backend/routes/gamePalRoutes.js:13 | authenticateToken, getGroupRooms |
| Student Portal | POST | /api/gamepal/rooms | backend/routes/gamePalRoutes.js:14 | authenticateToken, createGroupRoom |
| Student Portal | POST | /api/gamepal/rooms/:code/join | backend/routes/gamePalRoutes.js:15 | authenticateToken, joinGroupRoom |
| Student Portal | POST | /api/gamepal/rooms/:code/start | backend/routes/gamePalRoutes.js:16 | authenticateToken, startGroupRoom |
| Student Portal | POST | /api/gamepal/rooms/:code/score | backend/routes/gamePalRoutes.js:17 | authenticateToken, submitGroupRoomScore |
| Student Portal | GET | /api/career-hub | backend/routes/careerHubRoutes.js:6 | authenticateToken, getCareerHubFeed |

**220 backend route declarations indexed.**
