# IPCS TPO Portal — Rakesh — designated asset approver

**Historical baseline:** 6 November 2026, commit `b016421`. **Landing:** Base account landing.

## Sign in and open your workspace

1. Open the staff login page and enter your official email or login ID and password. The frontend submits to `POST /api/auth/login`.
2. The backend verifies the account against its Contact/User account sources and returns the session and profile. Role, access type, branch and course assignments shape the menu and permitted records.
3. After sign-in, your role opens **Base account landing**. The shell can revalidate the session before protected requests. A read-only or owner-specific control follows its own policy.

## Tabs and controls

| Screen and route | What you do | What happens in the backend |
|---|---|---|
| [Asset Management](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetPortalShell.jsx) · `/assets/dashboard` | Open the separate asset sidebar, choose branch/scope and review the dashboard, register, items and inventory. Available writes follow role and scope. | /api/v1/assets reads and changes the separately configured asset workbook. Item and stock changes can add transaction, assignment, transfer, maintenance or activity rows. |
| [Asset Approvals](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/assets/AssetApprovals.jsx) · `/assets/approvals` | Open pending asset requests and record the available approve or reject decision. | The frontend route selects the designated account and the backend checks asset permissions. Decisions update Asset_Approvals_V3 and related state as applicable. |

## Workflows for this role

- Your main landing and navigation follow your base account role. The named account check allows the historical Approval Desk route.
- Open Asset Management → Approval desk. Select a pending request and inspect its asset, branch, request details and current state. Use the available approval or rejection control.
- The server still checks asset operations authorization. The decision can affect the relevant request and asset workflow state. Review the returned result and activity before submitting again.

## When verifying an action

- Start with the selected branch, course, month and status. The backend can apply narrower scope before the frontend filters.
- Check the source record and sync state if something is missing. Cached reads can lag a recent workbook edit.
- Where a save also sends mail or updates a derived sheet, check those results independently. A saved record may already exist when a follow-up shows a warning.

[All role guides](README.md) · [Historical administrator guide and full API index](../IPCS-TPO-Admin-Sheets-Era-Guide.md) · [Historical login](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/Login.jsx) · [Sidebar](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx) · [Backend role policy](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/rolePolicy.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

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

### assets/AssetApprovals.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 73 | form | Reason for rejection Cancel Confirm rejection | onSubmit submitRejection | rejecting?.kind === kind && rejecting.id === id |
| 73 | textarea | Explain what needs to be corrected | onChange event =&gt; setReason(event.target.value) | rejecting?.kind === kind && rejecting.id === id |
| 73 | button | Cancel | onClick () =&gt; setRejecting(null) | rejecting?.kind === kind && rejecting.id === id |
| 73 | button | Confirm rejection | Submit enclosing form | rejecting?.kind === kind && rejecting.id === id · Disabled when !reason.trim() \|\| rowBusy |
| 74 | button | Approve | onClick () =&gt; void decide(kind, id, 'APPROVED') | !rejecting \|\| rejecting.id !== id · Disabled when rowBusy |
| 74 | button | Reject | onClick () =&gt; beginReject(kind, id) | !rejecting \|\| rejecting.id !== id · Disabled when rowBusy |
| 79 | button | Dismiss | onClick () =&gt; setMessage('') | message |
| 80 | button | Retry | onClick () =&gt; void load() | error |
| 81 | button | Refresh | onClick () =&gt; void load() | — |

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
