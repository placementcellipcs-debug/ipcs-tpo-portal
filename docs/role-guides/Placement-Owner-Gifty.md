# IPCS TPO Portal — Gifty — designated placement owner

**Historical baseline:** 6 November 2026, commit `b016421`. **Landing:** Base account landing.

## Sign in and open your workspace

1. Open the staff login page and enter your official email or login ID and password. The frontend submits to `POST /api/auth/login`.
2. The backend verifies the account against its Contact/User account sources and returns the session and profile. Role, access type, branch and course assignments shape the menu and permitted records.
3. After sign-in, your role opens **Base account landing**. The shell can revalidate the session before protected requests. A read-only or owner-specific control follows its own policy.

## Tabs and controls

| Screen and route | What you do | What happens in the backend |
|---|---|---|
| [Hire from us requests](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/HiringInquiries.jsx) · `/hiring-inquiries` | Refresh incoming hiring requests, choose a TPO, assign and check notification status. | Hiring Inquiries stores assignment and result. The API uses the designated owner check. |
| [Delete record approvals](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/placements/DeleteApprovals.jsx) · `/delete-approvals` | Inspect the record and reason, then approve or reject through the review controls. | TPO_Delete_Requests stores the decision. Approval executes the checked source operation; placement and vacancy deletes have different effects. |
| [Placement Reconciliation](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/admin/PlacementReconciliation.jsx) · `/placement-reconciliation` | Refresh, review missing/stale/duplicate outcomes and audit, retry incomplete manual saves, rebuild the projection or send the guarded company report. | Compares TPO_Log against Placed_Students. Rebuild backs up the derived list and regenerates it. Owner check applies. |

## Workflows for this role

- Start from the normal landing screen for your underlying role. Open **Hire from us requests**, review the company and role, select the responsible officer, assign it, and check the notification status.
- Open **Delete record approvals**, inspect the reason and target, and approve or reject. An approved vacancy delete preserves linked applications on the historical path. A placed-record deletion can alter TPO_Log and the matching Opening_Applied row and rebuild Placed_Students.
- Open **Placement Reconciliation** to compare the source log and derived sheet. Refresh and review the discrepancy first. Use Retry manual saves or Rebuild placed sheet when the source data and confirmation permit.
- Use **Send company report** for the guarded previous-day report. The report has its own delivery result. In the historical API, routes under /api/admin also apply the admin session gate.

## When verifying an action

- Start with the selected branch, course, month and status. The backend can apply narrower scope before the frontend filters.
- Check the source record and sync state if something is missing. Cached reads can lag a recent workbook edit.
- Where a save also sends mail or updates a derived sheet, check those results independently. A saved record may already exist when a follow-up shows a warning.

[All role guides](README.md) · [Historical administrator guide and full API index](../IPCS-TPO-Admin-Sheets-Era-Guide.md) · [Historical login](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/features/public/Login.jsx) · [Sidebar](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/frontend/src/layouts/Layout.jsx) · [Backend role policy](https://github.com/placementcellipcs-debug/ipcs-tpo-portal/blob/b016421/backend/src/rolePolicy.js)


## Screen control reference

These entries come from the historical components used by the screens above. Some components are shared across roles. Read the condition column and this guide’s role notes before treating a control as available in your account. Line numbers refer to the historical component.

### admin/HiringInquiries.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 84 | button | loading ? &lt;CircleNotch className="ph-spin" size={17} /&gt; : 'Refresh' | onClick fetchData | Disabled when loading |
| 86 | input | Search company, contact, role, or TPO | onChange event =&gt; setSearch(event.target.value) | — |
| 98 | a | inquiry.email | `mailto:${inquiry.email}` | unless loading · unless filtered.length === 0 |
| 99 | a | inquiry.phone \|\| 'Not provided' | `tel:${inquiry.phone}` | unless loading · unless filtered.length === 0 |
| 106 | a | inquiry.website | inquiry.website | unless loading · unless filtered.length === 0 · /^https?:\/\//i.test(String(inquiry.website \|\| '')) |
| 109 | select | `Assign ${inquiry.company} to a placement officer` | onChange event =&gt; setSelections(current =&gt; ({ ...current, [inquiry.inquiryId]: event.target.value })) | unless loading · unless filtered.length === 0 |
| 109 | button | sending ? &lt;&gt;&lt;CircleNotch className="ph-spin" size={16} /&gt; Sending…&lt;/&gt; : &lt;&gt;&lt;PaperPlaneTilt size={16} /&gt;{failed ? 'Retry / assign' : inquiry.assignedTpo ? 'Update assignment' : 'Assi | onClick () =&gt; assign(inquiry) | unless loading · unless filtered.length === 0 · Disabled when sending \|\| !selectedTpo |

### placements/DeleteApprovals.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 96 | button | item item === 'Pending' ? ` · ${pendingCount}` : '' | onClick () =&gt; setFilter(item) | — |
| 99 | button | Refresh | onClick loadRequests | Disabled when loading |
| 135 | button | Reject | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'reject' }); } | unless loading · unless visibleRequests.length === 0 · isPending · Disabled when Boolean(workingId) |
| 136 | button | workingId === request.requestId ? &lt;CircleNotch size={17} className="ph-spin" /&gt; : &lt;CheckCircle size={17} /&gt; Approve & delete | onClick () =&gt; { setReviewNotes(''); setReviewDialog({ request, decision: 'approve' }); } | unless loading · unless visibleRequests.length === 0 · isPending · Disabled when Boolean(workingId) |
| 156 | PortalConfirmDialog | reviewDialog?.decision === 'approve' ? 'Approve record deletion?' : 'Reject deletion request?' | onCancel () =&gt; { setReviewDialog(null); setReviewNotes(''); } · onConfirm review | — |
| 169 | textarea | Explain why the request was rejected | onChange event =&gt; setReviewNotes(event.target.value) | reviewDialog?.decision === 'reject' |
| 171 | PortalToast | — | onDismiss () =&gt; setToast(null) | — |

### admin/PlacementReconciliation.jsx

| Line | Control | Label or field | Handler or destination | Condition |
| 113 | button | loading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ArrowClockwise /&gt; Refresh source data | onClick () =&gt; void load(true) | Disabled when loading \|\| actionLoading |
| 114 | button | actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;Wrench /&gt; Retry manual saves reconciliation.missingManualLogCount | onClick () =&gt; void runAdminAction('/api/admin/placement-reconciliation/repair-manual-saves', `Retry ${reconciliation.missingManualLogCount} incomplete manual placement save(s)? This will fill missing TPO_Log entries and refresh the derived sheet.`) | reconciliation?.missingManualLogCount &gt; 0 · Disabled when loading \|\| actionLoading |
| 115 | button | actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ArrowCounterClockwise /&gt; Rebuild placed sheet | onClick () =&gt; void runAdminAction('/api/admin/placement-reconciliation/rebuild', 'Rebuild the entire Placed_Students projection from TPO_Log? The current sheet will be backed up before it is cleared and rebuilt.') | Disabled when loading \|\| actionLoading \|\| !meta?.sourceHealthy |
| 116 | button | actionLoading ? &lt;CircleNotch className="ph-spin" /&gt; : &lt;ClipboardText /&gt; Send company report | onClick () =&gt; void runAdminAction('/api/admin/company-opening-report', 'Send yesterday’s company resume delivery report to the configured recipients? The daily guard prevents a second report for the same date.') | Disabled when loading \|\| actionLoading \|\| !meta?.sourceHealthy |
