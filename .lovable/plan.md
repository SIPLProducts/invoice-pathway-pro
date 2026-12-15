# Independently selectable Manual and Automatic posting

## Requested behavior
Make both checkboxes editable and save their selections independently for each plant and receipt type:

| Selection | DMR / GRN | DSR / SES |
| --- | --- | --- |
| Manual only | Post through Create GRN without submitting for approval; no automatic posting after approval | Post through Service Entry without submitting for approval; no automatic posting after approval |
| Automatic only | Manual posting is blocked; submit for approval and post after final approval | Manual posting is blocked; submit for approval and post after final approval |
| Both | Either route is available; submitted receipts follow the approval process | Either route is available; submitted receipts follow the approval process |

Require at least one option when saving. Selecting both must never permit bypassing an approval round that is already pending or rejected.

## Current controls verified
- Manual is currently rendered checked and disabled.
- The settings reader and saver currently represent each target with one Manual/Automatic mode, not two independent choices.
- The posting transport prepares and claims a posting reservation before sending it to SAP. Its current Automatic-mode branch can return a prepared result instead of performing a manual post.

Changing only the checkbox would therefore be insufficient.

## Changes
1. Make Manual and Automatic editable, remove “always available,” and explain the selected routes through the existing information popup.
2. Persist both choices independently and restore their exact state on reopening the screen, switching receipt types, or refreshing.
3. Enforce Manual-only, Automatic-only and Both in Create GRN, Service Entry and approval posting, including server-side checks before preparation and dispatch. Viewing and editing remain available according to existing screen permissions.
4. Show a clear reason when manual posting is blocked: “Automatic posting only: submit this receipt for approval.” Do not present preparation as a successful SAP posting.
5. Preserve plant scope, posting permissions, selected approvers, final-approval checks, cancellation rules, uncertainty locks and duplicate-posting protection. Changing settings must never itself post a receipt.

## Technical implementation
- Extend the existing per-hierarchy target settings with independent enabled flags and update their authorized read/save contracts. Keep one target row rather than duplicate GRN/SES rows.
- Backfill current settings without removing existing manual access: Manual becomes Manual-only; Automatic becomes Both. Do not modify existing receipt history or posted documents.
- Trace the current posting command and all manual/automatic dispatch paths before updating preparation and claim eligibility. Resolve the plant from verified receipt data for receipts without an approval record; fail closed when it cannot be verified.
- Distinguish the chosen dispatch route from enabled settings so Both does not turn a requested manual post into automatic preparation.
- Keep DER's existing supported targets consistent with the shared setting model without inventing a new SAP action.
- Package the canonical migration and any updated function sources with parity and checksum verification for self-hosted deployment.

## Verification and delivery
- Test concrete save/readback values for Manual-only, Automatic-only and Both for DMR and DSR, plus empty-selection rejection and backward-compatible defaults.
- Test server rejection of manual posting under Automatic-only, automatic posting under Manual-only, stale settings and bypass attempts, while preserving pending-approval and duplicate protections.
- Verify signed-in checkbox save/readback and posting-route behavior on desktop and phone using controlled responses; do not post real SAP documents.
- Deliver the updated screens and backend upgrade with deployment order. Production installation requires the operator's server access; live SAP acceptance remains separate.
