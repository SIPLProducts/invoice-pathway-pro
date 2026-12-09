# Show a clear DMR approver list

## Current finding
- DMR **2007260081** is Pending at Level 1 for plant **2007**.
- Its current eligible approver is **Sunil Kumar**, assigned the **Approver** role.
- The approval window currently shows only “1. Approver — Awaiting decision”; the Approvals inbox also shows only the role, so the person responsible is not visible.

## Changes
1. **Display the complete approver list in the DMR approval window**
   - Show every configured level in order, with the role and eligible active user name(s), for example: **“Level 1 · Approver · Sunil Kumar · Awaiting decision.”**
   - Make the current pending approver visually clear so users can immediately see who needs to approve; show future levels as upcoming and completed levels as completed.
   - If several users share a role and plant, list all eligible names; if nobody is actively assigned and authorized, show **“No active approver assigned.”**
   - Keep the existing Approve and Reject actions available only to the currently eligible approver, without changing authorization or approval sequencing.

2. **Show the current approver in the Approvals inbox**
   - Add the current level’s approver name(s) to each DMR row, while retaining the plant, level, role, round and status.
   - Refresh these names through the existing approval reload/update flow after assignments or decisions change.

3. **Keep user-directory permissions intact**
   - Add a narrowly scoped, server-authorized read function that returns only approver display names for the requested receipt’s configured levels.
   - Match the existing approval eligibility rules: active profile, active plant, matching plant-specific or global role assignment, active role, and approval permission.
   - Do not expose emails, passwords, other users, or unrelated profile/role records; do not relax existing table access policies.

## Technical details
- Update `src/components/ReceiptApprovalPanel.tsx` and `src/pages/Approvals.tsx`.
- Add a small migration for a receipt-specific approver-name RPC, with explicit execute grants for signed-in users and no anonymous access.
- No changes to approval decisions, hierarchy configuration, SAP payloads, automatic GRN/SES posting, cancellation, or printing.

## Verification
- Test one approver, multiple eligible approvers, and no active approver.
- Verify DMR 2007260081 displays **Sunil Kumar** at Level 1 without changing its approval status.
- Check the inbox and approval window on desktop and mobile, including long/multiple names.
- Run focused tests and the build; use intercepted application data only, with no live SAP writes.
