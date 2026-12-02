# IPCS Portal — Student

**Starting point:** Student Portal sign-in → /dashboard.

This companion guide combines the documented Sheets-era student workflow with the available Student Portal screen source. The historical TPO commit establishes the staff handoff; the separate Student Portal checkout was not pinned to the same commit.

## Screens and actions

| Screen | Route | What you do | Backend or staff handoff |
|---|---|---|---|
| Sign up, sign in, reset password | /signup, /, /reset-password | Register with student details or recover your account through the provided forms. | The Student Portal API validates the profile and account. Sheets-era student identity was stored in Data. |
| Dashboard and profile | /dashboard, /dashboard/profile | Review your profile, status and activity. Use the available profile and document upload controls. | The backend uses the signed-in student identity to load the profile. Profile files use Drive references on the Sheets path. |
| Vacancies and Application Status | /dashboard/vacancies, /dashboard/status | Open an eligible vacancy, review its details, accept the consent prompts and apply. View your own application status afterward. | NewsLetter supplies openings. The Sheets apply endpoint checks profile access, resume, course, experience, deadline and duplicates, then writes Opening_Applied and attempts TPO_Log. |
| Events & Drives | /dashboard/events | Open a placement drive, choose Secure RSVP Slot or Decline, and check your recorded response. | The Sheets handler writes Drive_Registration after checking student identity, drive/course and duplicate responses. The officer follows up in the TPO Portal. |
| Talentino Attendance | /dashboard/talentino | Open the applicable session and submit the available attendance form, rating and feedback. | The inspected in-person Sheets path uses campus location checks and writes Talentino_Attendance. Online review belongs to later code. |
| Study Materials and Assessment Center | /dashboard/materials, /dashboard/aptitude | Open eligible materials or select an enabled assessment, answer and submit. | Course/access rules apply. Questions and results are routed to the relevant exam records. |
| Student Diary and Leave | /dashboard/student-diary, /dashboard/leave | Review diary entries or submit leave details and check the decision. | Student_Diary and Leave_Applications support the student flows. The trainer handles review where enabled. |
| Help, Guide, Settings, Industry Feed, GamePal | /dashboard/help, /dashboard/guide, /dashboard/settings, /dashboard/industry-feed, /dashboard/gamepal | Use help and support actions, read guides, manage available preferences, browse feed links or play games. | Support issues feed the staff issue workflow; feed and game actions use their own paths. |

## Follow-up

- If a job or drive is absent, check your student profile and current eligibility. Opening the public vacancy page and submitting an authenticated student application are separate steps.
- Track your own applications in Application Status. Staff follow-up can also trigger email independently.

[All role guides](README.md) · [Portal user and technical reference](../IPCS-Portal-User-and-Function-Guide.md) · [Historical API routes](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/server.js)

## Companion screen control reference

These declarations come from the separate Student Portal checkout used for the companion guide. The preceding workflow describes the Sheets path where identified.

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
