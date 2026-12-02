# IPCS TPO Portal — Media, Design or Creative staff

**Historical baseline:** 6 November 2026, commit `b016421`. **Landing:** /career-hub.

## Sign in and open your workspace

1. Open the staff login page and enter your official email or login ID and password. The frontend submits to `POST /api/auth/login`.
2. The backend verifies the account against its Contact/User account sources and returns the session and profile. Role, access type, branch and course assignments shape the menu and permitted records.
3. After sign-in, your role opens **/career-hub**. The shell can revalidate the session before protected requests. A read-only or owner-specific control follows its own policy.

## Tabs and controls

| Screen and route | What you do | What happens in the backend |
|---|---|---|
| [Events](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/Events.jsx) · `/events` | Browse the calendar using month/year/date controls. Select an event to see date, time, branch, details and poster. Eligible writers can create, reschedule and cancel. | Event holds the schedule, owner, status and notification outcome. Talentino syncs to its schedule. Event status and delivery are separate; a regular TPO can change their own events. |
| [Media & Design Studio](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/media/MediaPortalShell.jsx) · `/media/dashboard` | Open the separate studio. Review tasks, preview designs, manage file links, and use authorized category, social, activity and settings screens. | /api/design uses the design workbook; qualifying placement updates can create tasks, and files use Drive with stored links. |
| [News & Blog](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/CareerHub.jsx) · `/career-hub` | Browse the career feed and open article links. | The career feed is returned by the Career Hub API. Opening an article does not change placement records. |
| [GamePal](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/learning/BrainGym.jsx) · `/game-pal` | Open the game launcher, select an available game and play using its controls. | Game state follows the game module. This workflow is separate from placement and academic administration. |

## Workflows for this role

- The focused menu shows News & Blog, GamePal, All Branch Events and Media & Design Studio. Open the studio from the sidebar; its own route guard checks the design/media/creative role.
- **Tasks** lists design requests, including qualifying placements synced into the design workbook. Select a task, review placement information, and use its status/session or upload actions.
- **Preview** and **Files** expose design previews and stored versions. File upload writes a Drive reference and task-related metadata. **Categories** maintains design types.
- **Social** tracks the platform, post URL, status and schedule/publication dates. **Logs** shows activity, and **Settings** controls applicable folder and automation preferences.
- All Branch Events is for reviewing the calendar. Event write permission is checked separately, and the standard placement sidebar is hidden for non-admin designer accounts.

## When verifying an action

- Start with the selected branch, course, month and status. The backend can apply narrower scope before the frontend filters.
- Check the source record and sync state if something is missing. Cached reads can lag a recent workbook edit.
- Where a save also sends mail or updates a derived sheet, check those results independently. A saved record may already exist when a follow-up shows a warning.

[All role guides](README.md) · [Historical administrator guide and full API index](../IPCS-TPO-Admin-Sheets-Era-Guide.md) · [Historical login](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/Login.jsx) · [Sidebar](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx) · [Backend role policy](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/rolePolicy.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

### media/MediaPortalShell.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 57 | button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | mobileNavOpen |
| 62 | button | Close navigation | onClick () =&gt; setMobileNavOpen(false) | — |
| 76 | NavLink | label | to | — |
| 85 | button | Main portal | onClick () =&gt; navigate(isAdmin ? '/dashboard' : '/career-hub') | — |
| 86 | button | Sign out | onClick signOut | — |
| 92 | button | Open navigation | onClick () =&gt; setMobileNavOpen(true) | — |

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
