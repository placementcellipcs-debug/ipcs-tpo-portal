# IPCS TPO Portal — Technical Head (Admin)

**Historical baseline:** 6 November 2026, commit `b016421`. **Landing:** /dashboard.

## Sign in and open your workspace

1. Open the staff login page and enter your official email or login ID and password. The frontend submits to `POST /api/auth/login`.
2. The backend verifies the account against its Contact/User account sources and returns the session and profile. Role, access type, branch and course assignments shape the menu and permitted records.
3. After sign-in, your role opens **/dashboard**. The shell can revalidate the session before protected requests. A read-only or owner-specific control follows its own policy.

## Tabs and controls

| Screen and route | What you do | What happens in the backend |
|---|---|---|
| [Dashboard](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Dashboard.jsx) · `/dashboard` | Review the greeting, profile, scoped placement figures, recent outcomes and upcoming events. Use calendar arrows, Explore Events, View Profile, and the placement shortcuts. | POST /api/tpo/dashboard-stats and POST /api/tpo/reports read cached student, event, vacancy and placement data. Retry reloads the API results. |
| [Students Directory](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/StudentsDirectory.jsx) · `/students` | Pick a branch and search the directory. Open a student record to review profile, contact details, course, resume and placement information. Use available edits only within your scope. | The student controller reads Data and checks the signed-in role and record scope. Related placement information may come from the placement log. |
| [Issue Resolution](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Issues.jsx) · `/issues` | Filter issues, open a student's report, enter a remark and save the available status change. | The issue controllers update Issues, which holds the report, student/branch context, status and remarks. |
| [Reports](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Reports.jsx) · `/reports` | Choose the report month and switch Target Report, Branch Matrices, Placement Tracker or TPO Activities. Record company visits and content, or send the selected report where the account is eligible. | Reads Data, Opening_Applied, TPO_Log and TPO_Stats. Monthly targets and activity use TPO_Stats. Placed counts use qualifying log rows; pending eligibility uses qualifying pending status and 90% completion. |
| [Placed Students](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacedStudents.jsx) · `/placed` | Pick month or date range, filter by course, branch, joining status and international classification. Open offer letters and use permitted edit, manual placement or deletion controls. | The Sheets list uses TPO_Log with Status = Placed, excluding action rows. Writes can sync Opening_Applied, Data and derived Placed_Students. The regular TPO deletion path creates a request. |
| [Vacancies](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Vacancies.jsx) · `/vacancies` | Browse open and historical vacancies, search company/position/Job ID and open View List. Eligible TPOs can add openings and edit or request deletion for their own openings. | NewsLetter stores the posting and Job ID. Opening_Applied supplies counts by Job ID. The student Apply API checks eligibility and the deadline separately. Company details may sync into Clients. |
| [Placement Drives](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacementDrives.jsx) · `/placement-drives` | Open a drive and review its registrations. Use candidate status controls if your role and branch allow. A regular TPO is redirected to the combined tracker. | Event and Drive_Registration are linked using the drive identity. Student RSVP and staff Student Status are different fields. Updates check scope and can trigger mail or placement sync. |
| [Clients & Partners](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Clients.jsx) · `/clients` | Search company or location; select All MOUs, Signed or Pending. TPO owners get add/edit/send actions; the branch-manager view is restricted. Open the signed PDF where available. | Clients holds company ownership, contact details, document status and mail status. The company signs through a public link; files live in Drive, and mail delivery is tracked separately. |
| [Events](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Events.jsx) · `/events` | Browse the calendar using month/year/date controls. Select an event to see date, time, branch, details and poster. Eligible writers can create, reschedule and cancel. | Event holds the schedule, owner, status and notification outcome. Talentino syncs to its schedule. Event status and delivery are separate; a regular TPO can change their own events. |
| [Talentino](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Talentino.jsx) · `/talentino` | Choose month and branch, filter the branch detail by date or student/notes, and review scheduled sessions, check-ins and ratings. | Talentino_Schedule and Talentino_Attendance are matched with student context. The next-day branch report used an 08:30 IST job. The later online review screen is outside this snapshot. |
| [Study Materials](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/StudyMaterials.jsx) · `/study-materials` | Choose a course and open a resource. Where authorized, maintain its topic, title, type, link and active status. | The LMS API reads Study_Materials. The write policy permits administrators and Regional/Territory Technical Heads, with relevant assignment checks. |
| [Exams Hub](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/ExamsHub.jsx) · `/exams` | Choose Technical, Aptitude or Talentino where shown. Review results or manage questions when permitted by the selected module. | Technical, Aptitude and Talentino use separate question/result worksheets. Technical question management uses the RTH/admin policy. Technical Lead access is limited to technical results at the API. |
| [Media & Design Studio](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaPortalShell.jsx) · `/media/dashboard` | Open the separate studio. Review tasks, preview designs, manage file links, and use authorized category, social, activity and settings screens. | /api/design uses the design workbook; qualifying placement updates can create tasks, and files use Drive with stored links. |
| [Asset Management](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetPortalShell.jsx) · `/assets/dashboard` | Open the separate asset sidebar, choose branch/scope and review the dashboard, register, items and inventory. Available writes follow role and scope. | /api/v1/assets reads and changes the separately configured asset workbook. Item and stock changes can add transaction, assignment, transfer, maintenance or activity rows. |
| [Manage Branches](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Branches.jsx) · `/branches` | Browse, add, edit or delete branch records and their displayed location fields. | Admin branch endpoints write Branches. Names and coordinates support scope and location rules. |
| [Corporate Training](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/CorporateTrainingInquiries.jsx) · `/admin/corporate-training` | Review a public request, choose a branch, assign it and check the notification result. | Corporate Training Inquiries stores the request, branch assignment and mail state. |
| [Manage Courses](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/Courses.jsx) · `/courses` | Review, add or remove course names through the catalog controls. | Admin course endpoints read/write Courses. |
| [User Management](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/UserManagement.jsx) · `/users` | Open a role directory and manage allowed staff, assignments, photos and month-specific targets. | Contact or User stores accounts. New/changed passwords are hashed. TPO_Stats stores monthly targets; Drive holds uploaded photos. |
| [Security Logs](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/SecurityActivity.jsx) · `/security-logs` | Review and filter the security activity visible to your account. | The admin security route reads Security_Logs. |
| [News & Blog](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/CareerHub.jsx) · `/career-hub` | Browse the career feed and open article links. | The career feed is returned by the Career Hub API. Opening an article does not change placement records. |
| [GamePal](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/BrainGym.jsx) · `/game-pal` | Open the game launcher, select an available game and play using its controls. | Game state follows the game module. This workflow is separate from placement and academic administration. |
| [Settings](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/Settings.jsx) · `/settings` | View profile, crop or update the photo, change appearance, and sign out through the portal shell. | The profile photo API stores the uploaded photo reference. Appearance is a UI preference; sign-out returns to the sign-in flow. |

## Workflows for this role

- The exact Technical Head role is treated as portal admin. Use the learning and exam controls allowed to admins, in addition to the standard administration screens.
- Training & Academics uses a distinct trainer gate. For example, an account with the Technical Head role can manage permitted study materials but does not acquire the trainer workspace just from its admin role.

## When verifying an action

- Start with the selected branch, course, month and status. The backend can apply narrower scope before the frontend filters.
- Check the source record and sync state if something is missing. Cached reads can lag a recent workbook edit.
- Where a save also sends mail or updates a derived sheet, check those results independently. A saved record may already exist when a follow-up shows a warning.

[All role guides](README.md) · [Historical administrator guide and full API index](../IPCS-TPO-Admin-Sheets-Era-Guide.md) · [Historical login](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/Login.jsx) · [Sidebar](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx) · [Backend role policy](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/rolePolicy.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

### placements/Dashboard.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/StudentsDirectory.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/PlacedStudents.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/Vacancies.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/Events.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/Talentino.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 153 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 168 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | unless loading · loadError |
| 172 | select | All Months months.map(month =&gt; &lt;option key={month} value={month}&gt;{monthLabel(month)}&lt;/option&gt;) | onChange event =&gt; setMonthFilter(event.target.value) | unless loading · unless loadError |
| 184 | div | branch branchData[branch].sessions sessions · branchData[branch].attendance attendance | onClick () =&gt; { setSelectedBranch(branch); setDateFilter('All Dates'); setSearchQuery(''); } | unless loading · unless loadError · unless branchList.length === 0 |
| 212 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | — |
| 224 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 235 | select | uniqueDates.map((d, i) =&gt; &lt;option key={i} value={d}&gt;{d}&lt;/option&gt;) | onChange (e) =&gt; setDateFilter(e.target.value) | — |
| 241 | input | Search student or notes... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |

### placements/CareerHub.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 76 | input | Search industry updates | onChange event =&gt; setSearch(event.target.value) | — |
| 77 | button | Refresh | onClick loadFeed | Disabled when loading |
| 81 | button | For you | onClick () =&gt; setActiveCategory('all') | — |
| 82 | button | Saved · saved.length | onClick () =&gt; setActiveCategory('saved') | — |
| 83 | button | category.label | onClick () =&gt; setActiveCategory(category.key) | — |
| 86 | button | Try again | onClick loadFeed | error |
| 93 | button | saved.includes(item.id) ? 'Remove saved article' : 'Save article' | onClick () =&gt; toggleSaved(item) | unless loading && !items.length · unless !visibleItems.length |
| 93 | a | Read source | item.link | unless loading && !items.length · unless !visibleItems.length |

### learning/BrainGym.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### admin/Settings.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/Issues.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 137 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 155 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | unless loading · loadError |
| 166 | div | pendingCount &gt; 0 && ( &lt;div className="pending-indicator"&gt; {pendingCount} Pending &lt;/div&gt; ) branch branchData[branch].total Total Issues | onClick () =&gt; setSelectedBranch(branch) | unless loading · unless loadError · unless branchList.length === 0 |
| 274 | button | Back to Branches | onClick () =&gt; setSelectedBranch(null) | — |
| 285 | DataSourceStatus | — | onRefresh () =&gt; setReloadKey(value =&gt; value + 1) | dataMeta |
| 286 | button | Retry | onClick () =&gt; setReloadKey(value =&gt; value + 1) | loadError · Disabled when loading |
| 330 | select | Pending Resolved | onChange (e) =&gt; handleEditChange(issue.rowNumber, 'status', e.target.value) | unless loadError · unless activeIssues.length === 0 |
| 342 | input | Add resolution notes... | onChange (e) =&gt; handleEditChange(issue.rowNumber, 'remarks', e.target.value) | unless loadError · unless activeIssues.length === 0 |
| 353 | button | btnStatus === 'saving' ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : btnStatus === 'success' ? &lt;CheckCircle size={18} weight="bold" /&gt; : btnStatus === 'error' ? &lt;WarningCircle size={18} weigh | onClick () =&gt; saveIssue(issue) | unless loadError · unless activeIssues.length === 0 · Disabled when btnStatus === 'saving' |

### placements/Reports.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/PlacementDrives.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/Clients.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/StudyMaterials.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/ExamsHub.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 30 | div | Technical Exams isTechnicalLead ? 'View branch technical exam results' : 'Domain specific tests' | onClick () =&gt; navigate(isTechnicalLead ? '/exams/technical?view=results' : '/exams/technical') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.s | — |
| 41 | div | Aptitude Exams Quant, Logical, Verbal | onClick () =&gt; navigate('/exams/aptitude') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.sty | !isTechnicalLead |
| 52 | div | Talentino Assessments Career readiness assessments | onClick () =&gt; navigate('/exams/talentino') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.st | !isTechnicalLead && !isRth |

### media/MediaPortalShell.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 57 | button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | mobileNavOpen |
| 62 | button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | — |
| 76 | NavLink | label | to | — |
| 85 | button | Main portal | onClick () =&gt; navigate(isAdmin ? '/dashboard' : '/career-hub') | — |
| 86 | button | Sign out | onClick signOut | — |
| 92 | button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |

### assets/AssetPortalShell.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 77 | button | Close navigation | onClick closeNav | mobileNavOpen |
| 82 | button | Close navigation | onClick closeNav | — |
| 86 | img | — | onError () =&gt; setPhotoFailed(true) | profileImage |
| 95 | NavLink | label to === '/assets/add' && &lt;span className="asset-nav-add"&gt;+&lt;/span&gt; | onClick closeNav · to | visibleLinks.length |
| 105 | button | Main portal | onClick () =&gt; navigate('/dashboard') | isAdmin \|\| /(^\|\b)BM\b\|BRANCH MANAGER/.test(role) |
| 107 | button | Sign out | onClick signOut | — |
| 113 | button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |
| 115 | img | — | onError () =&gt; setPhotoFailed(true) | profileImage |

### placements/Branches.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/Courses.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### admin/UserManagement.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### admin/SecurityActivity.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 132 | input | Search staff, email, branch, or IP... | onChange (e) =&gt; setSearchQuery(e.target.value) | — |
| 133 | select | uniqueRoles.map(r =&gt; &lt;option key={r} value={r}&gt;{r === 'All' ? 'All Roles' : r}&lt;/option&gt;) | onChange (e) =&gt; setRoleFilter(e.target.value) | — |
| 136 | select | All Devices Desktop Only Mobile Only Tablet Only | onChange (e) =&gt; setDeviceFilter(e.target.value) | — |
| 183 | button | Audit User | onClick () =&gt; setSelectedUser(user) | unless loading · unless filteredUsers.length === 0 |
| 199 | div | Close (Array.isArray(selectedUser.history) ? selectedUser.history : []).length ? selectedUser.history.map((item, idx) =&gt; ( &lt;div key={`${item.timestamp \|\| 'login'}-${idx}`} style={{ background: '#111b2b' | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelectedUser(null); } | selectedUser && typeof document !== 'undefined' |
| 206 | button | Close | onClick () =&gt; setSelectedUser(null) | selectedUser && typeof document !== 'undefined' |

### admin/CorporateTrainingInquiries.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 94 | button | loading ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : 'Refresh' | onClick fetchData | Disabled when loading |
| 104 | input | Search company, contact, location, or training area | onChange event =&gt; setSearch(event.target.value) | — |
| 125 | a | inquiry.email | `mailto:${inquiry.email}` | unless loading · unless filtered.length === 0 |
| 132 | select | `Assign ${inquiry.company} to branch` | onChange event =&gt; setBranchSelections(current =&gt; ({ ...current, [inquiry.inquiryId]: event.target.value })) | unless loading · unless filtered.length === 0 |
| 135 | button | isSending ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={16} /&gt; Sending…&lt;/&gt; : &lt;&gt;&lt;PaperPlaneTilt size={16} /&gt;{emailFailed ? 'Retry / assign' : inquiry.assignedBranch ? 'Update assignmen | onClick () =&gt; assignToBranch(inquiry) | unless loading · unless filtered.length === 0 · Disabled when isSending \|\| !selectedBranch |

### assets/AssetList.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### assets/AssetItemPage.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 31 | Link | Back to asset register | /assets/register | — |
| 32 | button | Retry | onClick () =&gt; void load() | error |
| 45 | a | display(document.fileName \|\| document.type) display(document.type) · display(document.date) | document.url | unless loading · data · !!data.documents?.length |

### assets/AssetQrCenter.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 46 | input | Search ID, item, category, branch | onChange event =&gt; setSearch(event.target.value) | — |
| 47 | button | Retry | onClick () =&gt; void load() | error |
| 48 | button | creatingLabel ? 'Preparing…' : 'Create label' | onClick () =&gt; void createLabel(asset) | unless loading · Disabled when creatingLabel |
| 49 | div | IPCS ASSET IDENTIFICATION selected.name selected.assetId selected.branch · selected.location \|\| 'Unassigned space' Print label | onMouseDown event =&gt; { if (event.target === event.currentTarget) setSelected(null); } | selected |
| 49 | button | Close QR label | onClick () =&gt; setSelected(null) | selected |
| 49 | button | Print label | onClick () =&gt; window.print() | selected |

### assets/AssetTransfers.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 154 | button | approvingId === t.transferId ? &lt;CircleNotch size={18} className="ph-spin" /&gt; : &lt;&gt;&lt;CheckCircle size={18} weight="bold" /&gt; Approve Transfer&lt;/&gt; | onClick () =&gt; handleApprove(t) | unless loading · unless transfers.length === 0 · isSuperAdmin && t.status === 'PENDING' · Disabled when approvingId === t.transferId |
| 163 | button | Confirm Receipt | onClick () =&gt; setReceivingTransfer(t) | unless loading · unless transfers.length === 0 · unless isSuperAdmin && t.status === 'PENDING' · t.status === 'IN_TRANSIT' && (isSuperAdmin \|\| userBranch.toLowerCase() === String(t.toBranch \|\| '').toLowerCase()) |
| 184 | div | × Condition on arrival Receipt remarks approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt' | onMouseDown event =&gt; { if (event.target === event.currentTarget) setReceivingTransfer(null); } | receivingTransfer |
| 186 | button | × | onClick () =&gt; setReceivingTransfer(null) | receivingTransfer |
| 187 | form | Condition on arrival GOOD FAIR DAMAGED Receipt remarks approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt' | onSubmit handleReceive | receivingTransfer |
| 188 | select | GOOD FAIR DAMAGED | onChange event =&gt; setReceiptForm(current =&gt; ({ ...current, condition: event.target.value })) | receivingTransfer |
| 189 | textarea | Record any damage or discrepancy | onChange event =&gt; setReceiptForm(current =&gt; ({ ...current, remarks: event.target.value })) | receivingTransfer |
| 190 | button | approvingId === receivingTransfer.transferId ? &lt;CircleNotch className="ph-spin" /&gt; : 'Confirm Receipt' | Submit enclosing form | receivingTransfer · Disabled when approvingId === receivingTransfer.transferId |

### assets/AssetMaintenance.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 111 | button | Mark Resolved | onClick () =&gt; setResolveModal(m) | unless loading · unless maintenance.length === 0 · m.status === 'OPEN' |
| 130 | div | isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset" | onClick (e) =&gt; { if(e.target === e.currentTarget) setResolveModal(null); } | resolveModal |
| 137 | button | — | onClick () =&gt; setResolveModal(null) | resolveModal |
| 140 | form | Total Repair Cost (₹) * Corrective Action / Remarks * isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset" | onSubmit handleResolveSubmit | resolveModal |
| 143 | input | e.g. 1500 | onChange e =&gt; setResolveForm({...resolveForm, cost: e.target.value}) | resolveModal |
| 147 | textarea | e.g. Replaced internal cooling fan and reapplied thermal paste. | onChange e =&gt; setResolveForm({...resolveForm, remarks: e.target.value}) | resolveModal |
| 150 | button | isSubmitting ? &lt;CircleNotch size={24} className="ph-spin" /&gt; : "Complete Repair & Restore Asset" | Submit enclosing form | resolveModal · Disabled when isSubmitting |

### assets/Inventory.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 66 | Link | Register stock | /assets/add?type=consumable | — |
| 74 | button | Retry inventory | onClick () =&gt; void fetchInventory() | unless loading · inventoryError |
| 84 | button | + Stock In | onClick () =&gt; setStockModal({ item, action: 'IN' }) | unless loading · unless inventoryError |
| 85 | button | - Consume | onClick () =&gt; setStockModal({ item, action: 'OUT' }) | unless loading · unless inventoryError |
| 96 | div | stockModal.action === 'IN' ? 'Add Stock' : 'Consume Item' Confirm Update | onMouseDown event =&gt; { if (event.target === event.currentTarget) setStockModal(null); } | stockModal |
| 98 | button | Close | onClick () =&gt; setStockModal(null) | stockModal |
| 99 | form | stockModal.item.name Current Stock: stockModal.item.quantity Quantity to stockModal.action === 'IN' ? 'Add' : 'Remove' Confirm Update | onSubmit handleStockSubmit | stockModal |
| 104 | input | — | onChange e =&gt; setStockAmount(e.target.value) | stockModal |
| 105 | button | Confirm Update | Submit enclosing form | stockModal |

### assets/AddAsset.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### assets/AssetCategories.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### assets/AssetMailCenter.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 40 | button | sending ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : &lt;PaperPlaneTilt size={17} /&gt; sending ? 'Sending report…' : 'Send summary to me' | onClick () =&gt; void sendSummary() | Disabled when sending \|\| !user.email |

### assets/AssetPreferences.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### assets/AssetActivity.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 43 | button | Retry | onClick refresh | error |
| 45 | button | Refresh | onClick refresh | — |
| 46 | form | Asset item All permitted items assets.map(asset =&gt; &lt;option key={asset.assetId} value={asset.assetId}&gt;{asset.name \|\| 'Unnamed item'} · {asset.assetId}&lt;/option&gt;) Search Apply filters | onSubmit applyFilters | — |
| 47 | select | All permitted items assets.map(asset =&gt; &lt;option key={asset.assetId} value={asset.assetId}&gt;{asset.name \|\| 'Unnamed item'} · {asset.assetId}&lt;/option&gt;) | onChange event =&gt; setSelectedAsset(event.target.value) | — |
| 48 | input | Item, branch, action, or staff name | onChange event =&gt; setSearch(event.target.value) | — |
| 49 | button | Apply filters | Submit enclosing form | — |

### assets/AssetDashboard.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### media/MediaTasks.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### media/MediaPreview.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 54 | button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } | unless loading · error |
| 89 | a | View Original File | t.session2File | unless loading · unless error · unless completedTasks.length === 0 |

### media/MediaFiles.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 43 | button | Retry | onClick () =&gt; window.location.reload() | unless loading · error |
| 78 | a | Preview File | f.link | unless loading · unless error |

### media/MediaCategories.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 62 | button | Add Category | onClick () =&gt; setIsModalOpen(true) | — |
| 72 | button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } | unless loading · error |
| 94 | div | New Design Type submitting ? 'Saving...' : 'Save Category' | onClick event =&gt; { if (event.target === event.currentTarget) setIsModalOpen(false); } | isModalOpen |
| 98 | X | — | onClick () =&gt; setIsModalOpen(false) | isModalOpen |
| 100 | form | Master Category Placement Social Media Event Campus Activity Company / Client Other Specific Design Type Name submitting ? 'Saving...' : 'Save Category' | onSubmit handleAddCategory | isModalOpen |
| 103 | select | Placement Social Media Event Campus Activity Company / Client Other | onChange e =&gt; setForm({...form, category: e.target.value}) | isModalOpen |
| 114 | input | e.g., Instagram Reel, Workshop Poster... | onChange e =&gt; setForm({...form, designType: e.target.value}) | isModalOpen |
| 116 | button | submitting ? 'Saving...' : 'Save Category' | Submit enclosing form | isModalOpen · Disabled when submitting |

### media/MediaSocial.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 46 | button | Retry | onClick () =&gt; window.location.reload() | unless loading · error |
| 72 | a | View Live Post | s.link | unless loading · unless error · s.link |

### media/MediaLogs.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 38 | button | Retry | onClick () =&gt; window.location.reload() | unless loading · error |

### media/MediaSettings.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 51 | button | Retry | onClick () =&gt; { setLoading(true); fetchData(); } | unless loading · error |
| 62 | button | syncing ? &lt;CircleNotch size={20} className="ph-spin" /&gt; : &lt;ArrowsClockwise size={20} weight="bold" /&gt; syncing ? 'Scanning Placement Database...' : 'Run Full Legacy Sync' | onClick handleSyncExisting | unless loading · unless error · Disabled when syncing |

### learning/TechnicalExams.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/Aptitude.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/TalentinoExams.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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
