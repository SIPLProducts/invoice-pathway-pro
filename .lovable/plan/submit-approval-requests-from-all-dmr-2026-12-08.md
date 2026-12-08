# Submit approval requests from All DMR

## Confirmed cause
The All DMR row's Approve icon is currently a link to `/approvals?gate=<DMR number>`. It navigates immediately; it does not call the existing Submit for approval action. The Approvals screen then opens the selected DMR's approval window, which is why an unsubmitted DMR shows “Not submitted”.

## Requested flow
1. Click the approval icon in the All DMR three-dot panel without leaving All DMR.
2. Open a submission window for that DMR. Use the existing plant selection and optional comment, with a **Submit for approval** confirmation. Use “Submit for approval” as the row icon's tooltip so it is not confused with an approver's decision.
3. On successful submission, keep the user in All DMR, close the submission window and refresh the relevant approval status. The submitted request becomes available in the Approvals inbox through the existing approval workflow.
4. Approvers open Approvals separately and approve or reject according to the configured plant and receipt-type levels.
5. Preserve existing final-approval automatic SAP posting and returned Material Document display; submission itself must not post to SAP.

## Technical details
- Replace the navigation link in `DmrRowActions` with a callback to the All DMR page.
- Reuse `ReceiptApprovalPanel` with an explicit submission-only mode for All DMR. Do not expose level decisions or SAP posting controls in this mode; retain the full decision view in Approvals.
- Retain existing submission, resubmission, authorization, plant validation, duplicate protection and refresh notifications; do not introduce another approval engine.
- Show existing approval state when a request has already been submitted rather than submitting a duplicate.
- Do not alter existing posted DMR records, SAP contracts, endpoints, credentials or approval hierarchies.
- Record the task in the project roadmap during implementation.

## Verification
- Verify clicking the row icon stays on All DMR and opens the submission window.
- Using isolated test records, submit a request and confirm it appears as Pending at the first configured level in Approvals.
- Verify All DMR submission mode cannot make an approval decision or SAP write; Approvals retains level-by-level decisions.
- Check failed submissions, already-submitted requests, desktop/mobile tooltips and existing approval/reprint tests.
- Use intercepted SAP calls for final-approval regression checks; no live SAP writes.
