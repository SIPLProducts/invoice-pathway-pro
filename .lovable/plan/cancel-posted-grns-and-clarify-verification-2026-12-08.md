# Cancel posted GRNs and clarify verification

## Requested change
Rename **Verify cancellation for reposting** to **Check SAP cancellation** and add a clickable information icon beside it wherever the shared button appears.

Add **Cancel GRN in SAP** beside it in the posted approval window shown in the screenshot, using the existing **Cancel Mat Doc Against DMR** API. Its adjacent information icon explains that confirmation sends a real cancellation request to SAP, unlike the check button.

## Approval labels above SAP posting
- Add a clickable information icon beside the approval status, including **Approved**, explaining its actual state. **Approved** means all configured approval levels are complete; SAP posting success is shown separately below and is not implied by approval alone.
- Add concise information for the approval levels and decision history: Level is the configured approval step; Round is the submission/resubmission cycle; Submit/Resubmit sends a request to approvers, while Approve records a level decision.
- Rename **Refresh posting status** to **Refresh SAP posting status**, with an adjacent information icon explaining that it reloads the portal's saved SAP posting status and does not post, cancel, or independently query SAP for reversal evidence.
- Rename **Record SAP verification** to **Record checked SAP outcome**, with an adjacent information icon explaining that an authorized administrator records an outcome they have already checked in SAP; this button does not itself check SAP or cancel a GRN.
- Keep explanations behind icons and retain short visible status labels. Do not change approval decisions, historical entries or permissions.

## Cancel GRN flow
- Show the cancellation action only for a posted GRN and users with the existing GRN write permission; approval permission alone must not grant cancellation access.
- Clicking **Cancel GRN in SAP** opens confirmation showing the DMR number and SAP-returned Material Document/year. No SAP write happens before confirmation.
- On confirmation, call the saved, active cancellation API through the existing middleware transport, preserving its current request contract and authentication. Disable repeat clicks while working.
- Display the actual reversal document returned by SAP, record cancellation history through the existing helper, and run the existing cancellation verification before allowing reposting.
- Refresh the approval window and relevant receipt screens through the existing update notifications; keep the window open so the result is visible.
- If SAP rejects cancellation, show a short failure with the SAP reason behind an information icon. If the response is uncertain, require verification rather than automatically retrying.
- If SAP cancellation succeeds but reversal verification fails, distinguish those outcomes: **SAP cancellation succeeded; reposting verification required.** Never replay cancellation because history or verification failed.
- Do not automatically post again after cancellation; automatic reposting still requires a fresh approval round.

## Information shown on click
- **Use only after the GRN has been cancelled in SAP or through Cancel Mat Doc.**
- This button checks SAP cancellation evidence. It does not cancel the GRN or create another posting.
- If cancellation is confirmed, the DMR becomes eligible for a new manual posting or a fresh approval round, subject to existing checks.
- If the GRN is still active, reposting stays blocked. To print it, use **All DMR → ⋮ → Reprint GRN**.

## Clear verification results
Keep the visible result short and put the full explanation behind an information icon:
- Success: **Cancellation verified.** Explain that a new request or approval round can be prepared; nothing has been reposted automatically.
- Cancellation evidence missing: **Cancellation not confirmed; reposting blocked.** Explain that SAP has not supplied an unambiguous reversal and the existing GRN may still be active.
- Replace the screenshot's technical notification, “SAP has not confirmed one unambiguous reversal for the original GRN,” with that short cancellation-not-confirmed summary. In the information details, explain that SAP did not return exactly one cancellation document linked to the original Material Document/year; missing or conflicting evidence does not prove the GRN is still active. Keep the result visible in the window rather than relying only on a disappearing notification.
- Active or conflicting document evidence: **SAP shows an active or conflicting GRN; reposting blocked.** Do not incorrectly describe an ambiguous result as definitely active.
- Connection or settings failure: **Could not check SAP cancellation.** Show the actual reason in the details, without claiming the GRN is active or cancelled.

## Technical scope
- Reuse the existing MessageInfo popover pattern in `src/components/GrnCancellationButton.tsx` for accessible click, keyboard and touch details.
- Update approval-status and history explanations in `ReceiptApprovalPanel.tsx` without changing approval logic or data.
- If needed, add a small presentation-only error classifier in `src/lib/grnCancellation.ts`; retain the original verification reason for details.
- The shared button is used in Create GRN, approval submission and the approval posting panel, so the explanation will be consistent across these locations.
- Add a focused cancellation control to `ReceiptPostingPanel.tsx`, reusing `useSapGrnPost`, confirmation alerts, cancellation history, `verifyGrnCancellation` and receipt-update notifications already used by Create GRN.
- Resolve the configured cancellation action on the posted GRN's service; block missing, inactive or ambiguous matches rather than sending to another service. Keep this scoped to the new control; do not refactor existing GRN/SES action selection.
- Preserve existing permissions, busy states, success refresh and server verification. No new SAP endpoints, request contracts, middleware changes, cancellation rules, approval levels or database schema changes. Only existing cancellation history and verified-state updates are written when the user confirms cancellation.

## Verification
- Run existing cancellation tests and test any added result classification without testing wording or styling.
- Check the information icon and verification outcomes on desktop and mobile with intercepted SAP responses only.
- Confirm opening information never sends a verification request, active/unconfirmed failures never unlock reposting, and successful verification still refreshes the current view.
- Add focused logic tests for posted-only eligibility, existing cancellation permission, service-matched API selection and one cancellation dispatch per confirmation.
- Verify signed-in confirmation, cancelling the confirmation without a write, SAP success and reversal readback, rejection, uncertain responses, verification failure, screen refresh and reopening without automatic reposting. Check with competing configured SAP actions as well as missing/inactive cancellation settings.
- No live SAP posting or cancellation during testing.
