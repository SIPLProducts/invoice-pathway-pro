# Clear approval history and SAP posting controls

## Confirmed behavior
- Decision-history entries currently all have the same teal left border, including Reject.
- The verification warning is driven by an earlier posting's Uncertain/InFlight state, not by whether the viewer is an administrator. The record-outcome action is separately permission-controlled.
- Refresh currently reloads saved posting settings/status and can also restart eligible automatic preparation. It is not strictly a read-only refresh today.
- Posting and cancellation events are saved in receipt history; the SAP posting panel currently places posting, cancellation checks, and administrator outcome recording together.

## Changes
1. **Rejected decisions:** use a red left border for Reject entries. Keep the existing appearance for other decisions.
2. **SAP section:** add **Posting**, **Cancellation**, and **History** tabs. Keep a shared **Current status** summary above them, clearly separate from approval status. Show the actual saved SAP document/year when available and distinguish Posted, Cancelled, Pending, and Outcome unconfirmed.
3. **Refresh:** move one button to the SAP section's top-right and rename it **Refresh**, with a refresh icon. Reload the saved current status, settings, and history only. Clicking Refresh or changing tabs must not initiate preparation, posting, cancellation, reconciliation, or unlock reposting. Preserve automatic posting after final approval and successful-post printing through the existing guarded workflow; any retry that needs a write gets a separate, clearly named action rather than being hidden behind Refresh.
4. **Posting tab:** show posting details and any eligible posting action. For uncertain outcomes, show a short warning: **SAP posting outcome is unconfirmed.** Its information icon explains that administrator access does not confirm SAP's outcome and no new post is allowed until checked. For an authorized administrator, say **Check the document in SAP, then record the result below** rather than asking them to find another administrator. Keep **Record SAP outcome** available for the states already allowed, but place it under a clearly titled verification area, not alongside normal post/cancel buttons. Explain that it records an externally checked result and does not query SAP itself.
5. **Cancellation tab:** place **Cancel GRN in SAP** and **Check cancellation in SAP** here, each with an information icon. Explain the difference: Cancel sends the existing SAP cancellation request after confirmation; Check reads cancellation evidence and only unlocks reposting when verified. Do not offer cancellation for an ineligible posting. Keep uncertainty and missing/conflicting cancellation evidence visible without claiming the GRN is still active.
6. **History tab:** show saved posting/cancellation events and available verification notes with date/time, actor, actual document references and readable details, newest first. Do not fabricate earlier events or treat missing app history as proof that no SAP action occurred. Refresh after successful actions, without requiring a page reload.

## Technical scope
- Reuse existing tabs, buttons, semantic color tokens, information popovers, configured SAP transport and saved history sources.
- Keep the posting workflow mounted independently of the selected tab so tab changes cannot restart it. Separate read-only reload triggers from explicit workflow continuation; prevent duplicate dispatch across rerenders and refreshes.
- No changes to roles, permissions, approval levels, SAP endpoints, payload contracts, middleware, or existing database records. Check effective permissions before attributing any missing administrator action to a role issue.

## Verification
- Add focused tests proving Refresh and tab changes send zero SAP writes, including Prepared and NeedsPreparation states, and do not clear Uncertain/InFlight locks.
- Verify an authorized administrator still sees the correct outcome-recording action; unauthorized users cannot record an outcome.
- Preserve final-approval automatic posting, exactly one dispatch, the SAP-returned document, and automatic GRN print preview. Preserve confirmation for cancellation and verification before reposting.
- Check rejected-history borders and the new layout on desktop and mobile, including the supplied short desktop viewport. Check status/history readback after intercepted successful posting and cancellation.
- Use intercepted SAP responses only: no live SAP posts/cancellations, paid OCR, or real receipt changes.
