# Register existing unclassified SAP receipts as DMR

## Confirmed issue
- DMR **2007260081** has no saved receipt record in the app, so it cannot select an approval hierarchy or submit for approval.
- You confirmed that the current unclassified receipts should be **DMR**.
- The database also contains 12 saved DMR records and five saved DSR records. These existing classifications will not be overwritten.

## Change
1. Add an administrator-only **Register existing DMRs** action in All DMR. Read the complete configured SAP DMR list, including later pages, and identify only receipts without saved classification. Show the count and confirmation before registration.
2. Register the verified missing receipts as **DMR** in app records only. Preserve all existing types, approval decisions, posting records, and SAP values. Record an honest registration audit entry—not a new SAP creation event or an invented original creator/date.
3. Refresh All DMR types and the approval window after registration. The user can then submit DMR **2007260081** through its own plant’s configured DMR approval levels, provided the existing permissions and hierarchy requirements are met.
4. Replace the unclear warning with a short visible message and a clickable information icon:

   > **DMR type not registered.** [information icon]

   Clicking the information icon opens a readable popover with:

   > **Why submission is blocked:** This receipt exists in SAP, but its DMR type has not been registered in this app.
   >
   > **What to do:** Ask an administrator to use “Register existing DMRs” in All DMR. After registration, reopen this request and submit it for approval.
   >
   > **Do not create the DMR again.** Changing the plant or retrying plants will not fix this issue.

   Show receipt-type problems separately from plant errors; do not offer **Retry plants** for a missing type. Use short visible summaries with clickable information icons for other long explanatory warnings in the approval, plant-status, and registration displays. Keep the blocking condition visible; do not hide the entire error behind an icon.

## Safety and scope
- This is an explicit registration of the current confirmed receipts, not a permanent rule that every future unknown receipt is DMR.
- Preserve existing DSR/DER classifications; no bulk conversion of known types.
- Verify SAP records on the server before registration; do not trust browser-supplied identifiers alone.
- Require signed-in administrator authorization, preserve existing submission ownership/permission checks, and enforce idempotent insert-only registration.
- Registration does not submit, approve, recreate, post, or cancel any SAP document. Existing final-approval posting behavior remains unchanged.

## Technical details
Reuse the shared configured, paginated DMR reader and add a narrowly authorized registration action. Keep metadata changes atomic and service-controlled, with appropriate grants and policies. Store the registrar as the registration actor without pretending they originally created the SAP receipt. Refresh shared receipt notifications after success. Use the existing Button and Popover controls for a shared warning-details pattern: an accessible information icon that works by click, keyboard, and touch; readable wrapping; and dismissal by Escape or outside click. Add registration and information-icon tasks to the roadmap during implementation, and record the preference for long explanations behind information icons after plan approval.

## Verification
- Register a verified unclassified receipt as DMR and read it back in All DMR and the approval window.
- Verify repeated/concurrent registration makes no duplicates and preserves existing DSR/DER records.
- Verify denied anonymous/non-admin registration, failed or incomplete SAP reads, and invalid Gate identifiers make no changes.
- Verify submission still checks plant assignment, DMR hierarchy, ownership/edit permission, and duplicate approval protection.
- Verify short warnings, information-icon click/keyboard/touch behavior, readable detail popovers, dismissal, and the registration action on desktop/mobile with isolated test receipts and intercepted SAP responses; no live SAP writes.
