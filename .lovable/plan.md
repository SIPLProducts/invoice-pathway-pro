# Make posted-GRN cancellation clear and available to authorized users

## Confirmed findings
- The screenshot shows DMR **2007260107**, GRN **Posted**, Material Document **5000001882 / 2026**. The selected tab in that screenshot is **Posting**, not Cancellation.
- The Cancellation tab already renders a cancellation control for GRN posting records.
- That control returns nothing when the selected role lacks **Create GRN** operation access. Automatic posting can run for an eligible final approver without that access, so successful automatic posting does not establish cancellation permission.
- Pending SES Performance Date does not determine GRN cancellation eligibility.
- The exact selected-role permissions and deployed frontend version in Quality have not been verified; the cause for this specific account remains unconfirmed.

## Proposed correction
1. Verify the affected user's selected role, Create GRN access, saved GRN posting record, and deployed version in Quality using read-only checks. If server access is unavailable, provide precise checks for the administrator rather than assume its settings.
2. In **Cancellation**, keep **Cancel GRN in SAP** visible for a confirmed posted GRN. Enable it for users with existing Create GRN operation access; otherwise disable it with a short explanation identifying the required screen access. Do not silently grant cancellation rights to approvers.
3. Show the original Material Document and year beside cancellation. Clearly explain any missing reference, unavailable/ambiguous configured cancellation action, ongoing operation, or previous attempt awaiting verification.
4. Keep GRN cancellation independent of unfinished SES posting. Require explicit confirmation before sending the existing cancellation request; retain verification before reposting and no automatic retries.
5. Preserve manual popup closure, the print form, existing SAP requests, configured service matching, and role/plant restrictions. Opening Cancellation or Refresh must not post or cancel anything.

## Validation
- Test a posted GRN with authorized access and one with approval access only: the former can confirm cancellation; the latter cannot dispatch a write.
- Test **GRN Posted + SES Performance Date missing**: SES must not hide or disable an otherwise eligible GRN cancellation.
- Test missing document/year, invalid or ambiguous cancellation configuration, uncertain prior cancellation, and already-cancelled/non-posted records.
- Verify the popup flow on desktop and mobile using controlled responses: Cancellation → confirmation → single cancellation request → verification → parent remains open. No live SAP cancellation without explicit authorization.

## Technical scope and deployment
- Frontend cancellation presentation and focused tests, primarily `PostedGrnCancelButton.tsx`, `ReceiptPostingPanel.tsx`, and `postedGrnCancellation.ts` if a shared availability-reason helper is needed.
- No migration, middleware change, new permission, or backend authorization change is planned. Any Quality role correction must be explicitly performed by an authorized administrator.
- Report exact changed files and frontend deployment steps after implementation.
