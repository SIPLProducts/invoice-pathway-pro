# Make posted-GRN cancellation clear and available to authorized users

## Confirmed findings
- The screenshot shows DMR **2007260107**, GRN **Posted**, Material Document **5000001882 / 2026**. The selected tab in that screenshot is **Posting**, not Cancellation.
- The Cancellation tab already renders a cancellation control for GRN posting records.
- That control returns nothing when the selected role lacks **Create GRN** operation access. Automatic posting can run for an eligible final approver without that access, so successful automatic posting does not establish cancellation permission.
- Pending SES Performance Date does not determine GRN cancellation eligibility.
- The cancellation-verification function and its database transition also require existing GRN/DMR permissions; changing only button visibility would not give Approvers a complete working flow.
- The exact selected-role permissions and deployed frontend version in Quality have not been verified; the cause for this specific account remains unconfirmed.

## Proposed correction
1. Verify the affected user's selected Approver role, receipt-specific assignment, saved GRN posting record, and deployed version in Quality using read-only checks. If server access is unavailable, provide precise checks for the administrator rather than assume its settings.
2. In **Cancellation**, show a working **Cancel GRN in SAP** button for an eligible Approver assigned to this approved DMR's current approval round, without requiring Create GRN access. Check active user, active assigned role/plant, Approvals operation access, and the saved user/role pairing. Retain legacy role-only round eligibility without allowing an unselected same-role user to substitute in user-selected rounds. Preserve existing authorized GRN writers. For others, show a disabled action with a short reason rather than a blank tab.
3. Show the original Material Document and year beside cancellation. Clearly explain any missing reference, unavailable/ambiguous configured cancellation action, ongoing operation, or previous attempt awaiting verification.
4. Keep GRN cancellation independent of unfinished SES posting. Require explicit confirmation before sending the existing cancellation request; retain verification before reposting and no automatic retries. Authorize Approver cancellations on the server against the exact receipt, selected role, approval round and original posting snapshot before sending the configured request. Do not grant general GRN posting access or rely on a role's display name.
5. Use the same receipt-specific eligibility for cancellation verification and its service-only database transition, so an authorized Approver can complete cancellation rather than receive a permission failure after SAP succeeds. Protect overlapping attempts and uncertain outcomes with a server-side reservation; cancellation status/history must reflect verified SAP evidence, not a client assertion.
6. Preserve manual popup closure, the print form, existing SAP requests, configured service matching, and role/plant restrictions. Opening Cancellation or Refresh must not post or cancel anything.

## Validation
- Test an assigned Approver without Create GRN access: cancellation and verification succeed through the authorized flow. Test existing authorized GRN writers as well.
- Reject unrelated Approvers, unselected same-role users, inactive users/assignments, another plant, changed approval rounds, and stale posting snapshots before any SAP write.
- Test **GRN Posted + SES Performance Date missing**: SES must not hide or disable an otherwise eligible GRN cancellation.
- Test missing document/year, invalid or ambiguous cancellation configuration, uncertain prior cancellation, and already-cancelled/non-posted records.
- Verify the popup flow on desktop and mobile using controlled responses: Cancellation → confirmation → single cancellation request → verification → parent remains open. No live SAP cancellation without explicit authorization.

## Technical scope and deployment
- Frontend cancellation presentation/client flow and focused tests, primarily `PostedGrnCancelButton.tsx`, `ReceiptPostingPanel.tsx`, and `postedGrnCancellation.ts`.
- Add a receipt-scoped server cancellation command and shared eligibility checks; update `verify-grn-cancellation` and add an incremental migration for protected eligibility/reservations and the service-only verified transition. Preserve configured SAP endpoint, request body, global connection, Basic Auth, and cookie-free transport; no SAP-specific middleware constants or general posting-permission expansion.
- Package matching self-hosted backend functions and the incremental migration for Quality/Production alongside the frontend update. Report exact changed files and ordered deployment steps after implementation.
