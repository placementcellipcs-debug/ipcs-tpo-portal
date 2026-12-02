# IPCS TPO Portal — Academic Trainer

**Historical baseline:** 6 November 2026, commit `b016421`. **Landing:** /trainer → /academic.

## Sign in and open your workspace

1. Open the staff login page and enter your official email or login ID and password. The frontend submits to `POST /api/auth/login`.
2. The backend verifies the account against its Contact/User account sources and returns the session and profile. Role, access type, branch and course assignments shape the menu and permitted records.
3. After sign-in, your role opens **/trainer → /academic**. The shell can revalidate the session before protected requests. A read-only or owner-specific control follows its own policy.

## Tabs and controls

| Screen and route | What you do | What happens in the backend |
|---|---|---|
| [Training & Academics](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/AcademicOverview.jsx) · `/academic` | Use Overview/Branches/Leaves, Training, Batches, Sessions, Attendance, Topics, Diary and Brain Gym. Open scoped records and use the forms available on each screen. | /api/academic checks qualifying trainer access. Training, Batches, Sessions, Topics, Attendance and Diary store the academic data; leave decisions update the relevant leave request. |
| [Study Materials](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/StudyMaterials.jsx) · `/study-materials` | Choose a course and open a resource. Where authorized, maintain its topic, title, type, link and active status. | The LMS API reads Study_Materials. The write policy permits administrators and Regional/Territory Technical Heads, with relevant assignment checks. |
| [Exams Hub](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/ExamsHub.jsx) · `/exams` | Choose Technical, Aptitude or Talentino where shown. Review results or manage questions when permitted by the selected module. | Technical, Aptitude and Talentino use separate question/result worksheets. Technical question management uses the RTH/admin policy. Technical Lead access is limited to technical results at the API. |

## Workflows for this role

- Sign in using a Trainer account whose department is Academic or blank. The trainer route opens the academic workspace. The academic API checks the same eligibility independently.
- Use **Overview**, **Branches**, and **Leaves** to review branch sessions, students and pending leave requests. Select the request, record the allowed decision and verify the resulting status.
- Use **Training** and **Batches** to create and update training/batch records under your assignments. **Sessions** adds scheduled classes. **Topics** stores training topics for the academic workspace.
- Use **Attendance** to select the relevant date or session, open the register, mark or update attendance, and inspect the saved results. The backend also has a separate historical attendance import action.
- Use **Diary** to add student or training diary entries, and **Brain Gym** for the academic game entry point. Study Materials and Exams permissions apply through their own routes; the academic workspace has its own navigation.

## When verifying an action

- Start with the selected branch, course, month and status. The backend can apply narrower scope before the frontend filters.
- Check the source record and sync state if something is missing. Cached reads can lag a recent workbook edit.
- Where a save also sends mail or updates a derived sheet, check those results independently. A saved record may already exist when a follow-up shows a warning.

[All role guides](README.md) · [Historical administrator guide and full API index](../IPCS-TPO-Admin-Sheets-Era-Guide.md) · [Historical login](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/Login.jsx) · [Sidebar](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx) · [Backend role policy](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/rolePolicy.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

### learning/AcademicOverview.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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

### learning/AcademicWorkspace.jsx

| Line | Control | Label or field | Handler or destination | Condition |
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
