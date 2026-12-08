# Clarify cancellation verification

## Requested change
Keep **Verify cancellation for reposting** and add a clickable information icon beside it wherever the shared button appears.

## Information shown on click
- **Use only after the GRN has been cancelled in SAP or through Cancel Mat Doc.**
- This button checks SAP cancellation evidence. It does not cancel the GRN or create another posting.
- If cancellation is confirmed, the DMR becomes eligible for a new manual posting or a fresh approval round, subject to existing checks.
- If the GRN is still active, reposting stays blocked. To print it, use **All DMR → ⋮ → Reprint GRN**.

## Clear verification results
Keep the visible result short and put the full explanation behind an information icon:
- Success: **Cancellation verified.** Explain that a new request or approval round can be prepared; nothing has been reposted automatically.
- Cancellation evidence missing: **Cancellation not confirmed; reposting blocked.** Explain that SAP has not supplied an unambiguous reversal and the existing GRN may still be active.
- Active or conflicting document evidence: **SAP shows an active or conflicting GRN; reposting blocked.** Do not incorrectly describe an ambiguous result as definitely active.
- Connection or settings failure: **Could not check SAP cancellation.** Show the actual reason in the details, without claiming the GRN is active or cancelled.

## Technical scope
- Reuse the existing MessageInfo popover pattern in `src/components/GrnCancellationButton.tsx` for accessible click, keyboard and touch details.
- If needed, add a small presentation-only error classifier in `src/lib/grnCancellation.ts`; retain the original verification reason for details.
- The shared button is used in Create GRN, approval submission and the approval posting panel, so the explanation will be consistent across these locations.
- Preserve existing permissions, busy states, success refresh and server verification. No changes to SAP endpoints, requests, cancellation rules, posting safeguards, approval levels or database records.

## Verification
- Run existing cancellation tests and test any added result classification without testing wording or styling.
- Check the information icon and verification outcomes on desktop and mobile with intercepted SAP responses only.
- Confirm opening information never sends a verification request, active/unconfirmed failures never unlock reposting, and successful verification still refreshes the current view.
- No live SAP posting or cancellation during testing.
