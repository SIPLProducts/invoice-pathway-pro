# Approval progress and posting after a settings change

## What the screenshots mean
- The first screenshot shows receipt **2007260141** approved while GRN posting is Manual, with no prepared request.
- The second and third screenshots show a different receipt, **2007260151**, with Automatic posting and an **unconfirmed SAP outcome**.
- Changing Manual to Automatic does not establish whether SAP created a document. The exact cause of the third screenshot is unconfirmed; it must not be treated as a configuration-only failure.

## 1. Diagnose the delayed-posting scenario
- Reproduce: approve while posting is Manual, change the same plant/type to Automatic, refresh settings, then explicitly continue posting as an authorized administrator.
- Separately reproduce: an unconfirmed attempt, an administrator recording a SAP-checked Not posted result, and the subsequent automatic attempt failing again.
- Distinguish a failed verification save from a newly failed posting attempt. Check the returned error and saved state before choosing a fix.
- Investigate the actual Production error when available. Do not claim the LAN receipt is repaired from preview-only evidence.

## 2. Add clear progress feedback
- Show a spinner and **Approving…** immediately after clicking Approve; prevent duplicate clicks.
- Maintain visible feedback while the approval result reloads, without implying that approval means SAP posting succeeded.
- Show separate posting progress: **Preparing GRN…**, **Posting GRN…**, and **Recording verification…**, as appropriate, including explicit continuation.
- End progress reliably on success or failure. Preserve the existing close protection during active operations and the print popup after successful posting.
- Respect reduced-motion preferences and announce progress accessibly.

## 3. Make recovery understandable and safe
- After refreshing an already-approved receipt whose settings changed to Automatic, allow the existing **Continue automatic posting** action when eligible; do not require approval again.
- Show the continuation action to the receipt's eligible final approver and administrators with existing posting permission. Check eligibility before presenting an enabled action so clicking cannot silently do nothing; explain a permission block without granting new rights.
- In the All DMR submitter popup, show read-only SAP posting status for an already-approved receipt, rather than only completed approval levels. Do not give the submitter posting rights merely because they created or submitted it.
- Fix a reproducible continuation or verification-state defect if diagnosis confirms one.
- Clearly show whether verification was saved and whether a subsequent SAP attempt failed. Keep a short visible error summary with the detailed cause behind the information icon.
- Preserve useful, sanitized failure details in the existing saved posting note where possible, so reopening the popup does not leave only a generic warning.
- Never clear an unconfirmed outcome merely because settings changed. Recording Not posted is allowed only after SAP has been checked; a newly unconfirmed attempt must remain protected against duplicates.

## Technical scope
- Focus on the approval panel, posting panel and existing transport/error presentation; retain configured SAP paths and payloads.
- Preserve assigned-approver authorization, plant restrictions, posting reservations, verified cancellation rules and GRN/SES contracts.
- Keep Refresh and tab changes read-only. No automatic retry loops or speculative changes to receipt records.

## Verification
- Test Manual-at-approval → Automatic settings → explicit continuation with exactly one posting attempt.
- Verify the same receipt through the administrator, assigned final approver and submitter views: authorized continuation, honest blocked status, and no extra approval or submitter write permissions.
- Test verified Not posted → successful posting and verified Not posted → a new failure, with honest readback and no duplicate attempt.
- Test duplicate clicks, slow approval/preparation/posting, failures and progress cleanup.
- Run relevant approval/posting regressions and verify the signed-in desktop/phone flow with simulated writes, not live SAP posting.

## Delivery boundary
Quality/Production will require an operator frontend update. A Production certificate, connection or SAP rejection requires its actual error evidence and the corresponding server-side correction; this plan does not assume which one occurred.
