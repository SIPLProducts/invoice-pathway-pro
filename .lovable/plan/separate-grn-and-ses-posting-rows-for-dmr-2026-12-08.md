# Separate GRN and SES posting rows for DMR

## Requested setup
In **Approval Hierarchies → Plant → DMR → SAP posting**, allow two rows:

| Posting | Setting |
|---|---|
| GRN | Manual / Automatic after approval |
| SES | Manual / Automatic after approval |

Allow adding either row or both, without duplicate targets. Save both rows together through **Save posting settings**. Keep approval levels unchanged.

**Both rows set to Automatic means final approval requests both SAP operations for that DMR.** A Manual row does not run automatically. Saving settings alone never sends a SAP write.

## Confirmed limitation
The current screen and saved configuration select only one posting target per plant and receipt type. The live posting authorization also checks that single target, so adding a second visible row requires updating the saved configuration and authorization together.

## Changes
1. Add independently saved GRN and SES settings per plant and receipt type. Preserve existing settings as their original single row; do not enable the other operation automatically. Apply the same capability to other receipt types without changing their existing configuration or classification.
2. After final approval, prepare and run each Automatic row through its existing configured SAP API. Process operations one at a time, record each result separately, and show actual returned Material Document or Service Entry Sheet references. Never manufacture numbers.
3. Keep GRN dates and values derived from the selected DMR. SES retains its exact two-field request: today's local Posting Date and a user-selected shared Performance Date. Show the SES date field before final approval where possible; missing date blocks SES, not GRN or the approval decision.
4. Display separate GRN and SES current statuses and history in the approval posting area. Show which operation needs preparation or SAP verification. A failure in one must not erase or replay success in the other; no automatic retry of uncertain outcomes.
5. Preserve automatic GRN print preview after successful GRN posting, even if SES remains pending or fails. Keep existing GRN cancellation and reprint behavior; do not add SES cancellation or a new SES print form.
6. Keep **Refresh** read-only. Preserve the explicit continuation action for eligible already-approved receipts, including old receipts and manual-to-automatic configuration changes, with existing duplicate and cancellation safeguards. Long explanations remain behind information icons.

## Technical approach
- Introduce a child posting-configuration table keyed by plant, receipt type and target, with explicit grants, RLS and server-authorized saving. Backfill existing non-None settings without changing their modes.
- Retain compatibility with existing single-target callers during rollout, using one shared configuration resolver so old callers cannot overwrite the other target silently.
- Update preparation and claim authorization to resolve the requested target's own setting while retaining final-approval, role, plant, round, request-integrity and cancellation checks.
- Generalize the pure eligibility helpers and approval posting coordinator to multiple targets. Keep separate attempt keys and results per target; prevent races across dialogs and repeated notifications through existing atomic posting reservations.
- Reuse configured APIs and existing transports unchanged. No endpoint, middleware, authentication, or SAP payload-contract changes.

## Verification
- Test saving two DMR rows, duplicate rejection, per-target mode selection and preservation of existing settings.
- Test final approval with both Automatic; mixed Manual/Automatic; intermediate approval; missing SES date; one failed/uncertain target; old approved receipts; permissions and stale/duplicate claims.
- Verify signed-in desktop and mobile flows using intercepted SAP calls: each enabled target posts exactly once, returned references persist, GRN printing works, and Refresh/reopen never reposts.
- Run focused regression tests for GRN/SES preparation, cancellation and printing. Report exact changed files and any live acceptance still unverified.

No live SAP test writes, real hierarchy changes, paid OCR, unrelated access changes, or M8/security work are included.
