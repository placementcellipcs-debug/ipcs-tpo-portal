# IPCS TPO Portal — Placement Officer / TPO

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
| [Job & Drive Tracker](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/JobTracker.jsx) · `/tracker` | Switch Job Applications, Placement Drives and Manual Add. Search and filter by month/status, open candidates, and save remarks, interview dates or outcomes. Manual Add creates a direct referral with a separate manual ID. Review the invitation result after saving. | The application and drive endpoints distinguish ownership from branch visibility. Opening_Applied and Drive_Registration hold the current record. Updates can write TPO_Log and placement audit, queue an email and sync a placement. |
| [Reports](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Reports.jsx) · `/reports` | Choose the report month and switch Target Report, Branch Matrices, Placement Tracker or TPO Activities. Record company visits and content, or send the selected report where the account is eligible. | Reads Data, Opening_Applied, TPO_Log and TPO_Stats. Monthly targets and activity use TPO_Stats. Placed counts use qualifying log rows; pending eligibility uses qualifying pending status and 90% completion. |
| [Placed Students](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacedStudents.jsx) · `/placed` | Pick month or date range, filter by course, branch, joining status and international classification. Open offer letters and use permitted edit, manual placement or deletion controls. | The Sheets list uses TPO_Log with Status = Placed, excluding action rows. Writes can sync Opening_Applied, Data and derived Placed_Students. The regular TPO deletion path creates a request. |
| [Student Apps](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/StudentApps.jsx) · `/applications` | Switch All records, Job applications, Drive registrations or Manual additions. Search by student, roll number, company or TPO; filter by branch, course, month and status. View details opens the latest remarks and timeline. | Requests applications and drives in branch scope. Reads Opening_Applied and Drive_Registration with Event, Data and TPO_Log context. Viewing the record does not save a status; use the owner tracker to update it. |
| [Vacancies](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Vacancies.jsx) · `/vacancies` | Browse open and historical vacancies, search company/position/Job ID and open View List. Eligible TPOs can add openings and edit or request deletion for their own openings. | NewsLetter stores the posting and Job ID. Opening_Applied supplies counts by Job ID. The student Apply API checks eligibility and the deadline separately. Company details may sync into Clients. |
| [Clients & Partners](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Clients.jsx) · `/clients` | Search company or location; select All MOUs, Signed or Pending. TPO owners get add/edit/send actions; the branch-manager view is restricted. Open the signed PDF where available. | Clients holds company ownership, contact details, document status and mail status. The company signs through a public link; files live in Drive, and mail delivery is tracked separately. |
| [Events](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Events.jsx) · `/events` | Browse the calendar using month/year/date controls. Select an event to see date, time, branch, details and poster. Eligible writers can create, reschedule and cancel. | Event holds the schedule, owner, status and notification outcome. Talentino syncs to its schedule. Event status and delivery are separate; a regular TPO can change their own events. |
| [Talentino](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Talentino.jsx) · `/talentino` | Choose month and branch, filter the branch detail by date or student/notes, and review scheduled sessions, check-ins and ratings. | Talentino_Schedule and Talentino_Attendance are matched with student context. The next-day branch report used an 08:30 IST job. The later online review screen is outside this snapshot. |
| [Exams Hub](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/ExamsHub.jsx) · `/exams` | Choose Technical, Aptitude or Talentino where shown. Review results or manage questions when permitted by the selected module. | Technical, Aptitude and Talentino use separate question/result worksheets. Technical question management uses the RTH/admin policy. Technical Lead access is limited to technical results at the API. |
| [News & Blog](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/CareerHub.jsx) · `/career-hub` | Browse the career feed and open article links. | The career feed is returned by the Career Hub API. Opening an article does not change placement records. |
| [GamePal](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/BrainGym.jsx) · `/game-pal` | Open the game launcher, select an available game and play using its controls. | Game state follows the game module. This workflow is separate from placement and academic administration. |
| [Settings](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/Settings.jsx) · `/settings` | View profile, crop or update the photo, change appearance, and sign out through the portal shell. | The profile photo API stores the uploaded photo reference. Appearance is a UI preference; sign-out returns to the sign-in flow. |

## Workflows for this role

- Publish an opening in Vacancies, choose the eligible course and deadline, upload the company logo and save. NewsLetter receives the posting and Job ID. A student applying through the Student Portal writes an Opening_Applied row tied to that Job ID.
- Use Job & Drive Tracker to manage your own openings and drives. Student Apps gives a read-oriented branch view and can show a colleague’s opening. For example, a student from another branch may be in your tracker because you own the opening, while their branch TPO sees them in Student Apps.
- Under Manual Add, fill in candidate details, company, position and interview schedule. The backend generates a MANUAL ID and records Interview Scheduled. This is a separate direct referral; use Placed Students → Add Manual Placement for an outcome already achieved.
- For an interview, open the candidate, choose Interview Scheduled, supply date/time/venue, verify CC and save. Saving and invitation delivery have separate results. A qualifying placed outcome flows to TPO_Log and is synchronized into the derived placement list.
- Use Reports to choose the month, read the assigned target, enter monthly activity and send the available officer/branch report. The account needs a valid email for report delivery. Use Request Deletion with a reason when a supported owned record needs review.
- Add a company or update your owned client row, then Send MOU. The company signs outside the staff sign-in flow. A signed document and the request/completion emails are tracked independently.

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

### placements/JobTracker.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### placements/StudentApps.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/ExamsHub.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 30 | div | Technical Exams isTechnicalLead ? 'View branch technical exam results' : 'Domain specific tests' | onClick () =&gt; navigate(isTechnicalLead ? '/exams/technical?view=results' : '/exams/technical') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.s | — |
| 41 | div | Aptitude Exams Quant, Logical, Verbal | onClick () =&gt; navigate('/exams/aptitude') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.sty | !isTechnicalLead |
| 52 | div | Talentino Assessments Career readiness assessments | onClick () =&gt; navigate('/exams/talentino') · onMouseEnter (e) =&gt; { e.currentTarget.style.transform = 'translateY(-5px)'; e.currentTarget.style.boxShadow = '0 15px 35px rgba(0,0,0,0.3)'; } · onMouseLeave (e) =&gt; { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.st | !isTechnicalLead && !isRth |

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
