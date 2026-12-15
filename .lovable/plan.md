# Remove approval hierarchies and guide direct posting

## Requested result
When a receipt’s plant and receipt type have no approval hierarchy, keep the approval entry in All DMR, but show:

**“Approval hierarchy is not configured in User Management for plant {code} and receipt type {type}.”**

For an eligible, unsubmitted receipt, offer **Open Create GRN** for DMR or **Open Service Entry** for DSR. Open the existing posting screen with that receipt selected; the user reviews the details and explicitly clicks Post. Opening the screen must never post automatically.

## 1. Delete hierarchy permanently
- Add **Delete hierarchy** in User Management → Approval Hierarchies for the selected plant and receipt type.
- Require confirmation identifying the plant/type and explaining that deletion also removes its associated SAP posting settings. Future unsubmitted receipts can use manual posting; automatic posting requires configuring a hierarchy again.
- Delete the saved configuration through an authorized server operation, not just remove the visible levels. Reload the saved state after success so Level 1 stays absent after returning or refreshing.
- Do not touch other plants/types, receipt records, approval decisions or posting history.
- Refuse deletion while the affected configuration has pending approval requests or active/unconfirmed posting attempts; show the reason rather than silently changing an ongoing workflow.
- Keep ordinary level removal as an unsaved form change until Save hierarchy is clicked.

## 2. Explain missing hierarchy from All DMR
- Keep the approval icon opening the existing receipt dialog.
- Distinguish a confirmed missing hierarchy from loading, read failure, incomplete approver assignments and unknown receipt type.
- Show the short missing-hierarchy notice visibly, with full details behind the existing information control.
- Keep Submit for approval disabled when no hierarchy exists.
- Offer the matching manual-screen shortcut only when receipt identity/type/plant are verified and the user has that screen’s posting permission.
- Do not present manual posting as available for a pending or rejected approval round, an already-posted receipt, or an unresolved posting attempt. Show the applicable reason instead.

## 3. Preserve posting safety
- No hierarchy means an unsubmitted receipt can follow the existing manual route, subject to SAP status, plant scope, permissions and validation.
- A saved Automatic-only configuration must still block manual posting; a lookup failure must not be treated as “no hierarchy.”
- Retain existing approval-round checks, duplicate-posting prevention, cancellation rules and uncertain-outcome locks.
- For DER, retain its existing configured target rules; do not guess between GRN and SES.

## Technical details
- The current form removes levels locally and cannot save an empty approver chain. Add a dedicated delete operation rather than weakening approver validation.
- Posting settings currently reference the hierarchy with cascading deletion. Make this consequence explicit in confirmation, and perform deletion and concurrency checks atomically with server-side permission enforcement.
- Update ApprovalHierarchyTab and ReceiptApprovalPanel. Add receipt-selection navigation support to the existing `/grn/new` and `/ses/new` screens through their configured, scoped readers; never trust navigation data as authorization or as a SAP payload.
- Keep grants restricted to the required authenticated operation and preserve existing table access protections.
- Update canonical migration/deployment copies and provide the server-update file list. Actual Plant 2008 data on the self-hosted server has not been verified here.

## Verification
- Test permanent deletion and refresh, cancel/failure behavior, unauthorized deletion, isolation between plants/types, and preservation of receipt/decision/posting history.
- Test pending and active/unconfirmed posting guards, including concurrent submission/posting versus deletion.
- Test missing hierarchy versus read failure and incomplete configuration; confirm DMR/DSR shortcuts select the correct receipt without SAP writes.
- Test unsubmitted manual eligibility, Automatic-only blocking, pending/rejected restrictions and already-posted/uncertain safeguards.
- Verify the signed-in flow at desktop and mobile sizes with controlled responses and no real SAP writes. Real Quality/Production posting remains a separate deployment acceptance check.
