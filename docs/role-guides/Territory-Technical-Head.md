# IPCS TPO Portal — Territory Technical Head / TTH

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
| [Placed Students](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/PlacedStudents.jsx) · `/placed` | Pick month or date range, filter by course, branch, joining status and international classification. Open offer letters and use permitted edit, manual placement or deletion controls. | The Sheets list uses TPO_Log with Status = Placed, excluding action rows. Writes can sync Opening_Applied, Data and derived Placed_Students. The regular TPO deletion path creates a request. |
| [Vacancies](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Vacancies.jsx) · `/vacancies` | Browse open and historical vacancies, search company/position/Job ID and open View List. Eligible TPOs can add openings and edit or request deletion for their own openings. | NewsLetter stores the posting and Job ID. Opening_Applied supplies counts by Job ID. The student Apply API checks eligibility and the deadline separately. Company details may sync into Clients. |
| [Events](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Events.jsx) · `/events` | Browse the calendar using month/year/date controls. Select an event to see date, time, branch, details and poster. Eligible writers can create, reschedule and cancel. | Event holds the schedule, owner, status and notification outcome. Talentino syncs to its schedule. Event status and delivery are separate; a regular TPO can change their own events. |
| [Talentino](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Talentino.jsx) · `/talentino` | Choose month and branch, filter the branch detail by date or student/notes, and review scheduled sessions, check-ins and ratings. | Talentino_Schedule and Talentino_Attendance are matched with student context. The next-day branch report used an 08:30 IST job. The later online review screen is outside this snapshot. |
| [Study Materials](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/StudyMaterials.jsx) · `/study-materials` | Choose a course and open a resource. Where authorized, maintain its topic, title, type, link and active status. | The LMS API reads Study_Materials. The write policy permits administrators and Regional/Territory Technical Heads, with relevant assignment checks. |
| [Exams Hub](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/ExamsHub.jsx) · `/exams` | Choose Technical, Aptitude or Talentino where shown. Review results or manage questions when permitted by the selected module. | Technical, Aptitude and Talentino use separate question/result worksheets. Technical question management uses the RTH/admin policy. Technical Lead access is limited to technical results at the API. |
| [News & Blog](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/CareerHub.jsx) · `/career-hub` | Browse the career feed and open article links. | The career feed is returned by the Career Hub API. Opening an article does not change placement records. |
| [GamePal](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/BrainGym.jsx) · `/game-pal` | Open the game launcher, select an available game and play using its controls. | Game state follows the game module. This workflow is separate from placement and academic administration. |
| [Settings](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/Settings.jsx) · `/settings` | View profile, crop or update the photo, change appearance, and sign out through the portal shell. | The profile photo API stores the uploaded photo reference. Appearance is a UI preference; sign-out returns to the sign-in flow. |

## Workflows for this role

- Use the scoped student directory and check event visibility under your territory/technical assignments.
- Open Study Materials and maintain assigned material records where permitted. The backend learning-write policy includes both Regional and Territory Technical Heads.
- The technical question management policy explicitly names RTH and administrators. As TTH, use the examination access your account receives and check the specific screen/API before assuming question-edit access.
- Clients & Partners is excluded from the normal TTH sidebar.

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
