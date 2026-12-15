# Let Auto post work when SAP shows the DMR is not posted

## What is happening on 2007260151

- The receipt is approved. Nobody needs to submit it for approval again.
- An earlier posting attempt failed. Today every failed attempt, whatever the reason, is saved as "Outcome unconfirmed", and that locks Auto post until an administrator records the outcome by hand.
- SAP itself shows the DMR as not posted: Gate Status is empty and there is no material document. The popup already reads this from SAP, but it does not use it to release the lock. That is why Auto post stays grey.
- The All DMR popup is view-only by design, so it never shows a posting button, even for an administrator. Posting is done from the Approvals screen.

What you can do today, before this change: sign in as the administrator, open Approvals, open 2007260151, choose Record SAP outcome, pick "Not posted in SAP", type a note and confirm. Auto post then becomes available.

## What will change

1. Auto post releases itself when SAP confirms "not posted"
   - When the saved outcome is unconfirmed but the live SAP check shows no material document and no posted status, Auto post becomes enabled for the final approver and for users with posting permission. No administrator step and no new approval round.
   - Clicking it asks for one confirmation: "SAP shows this DMR is not posted. Post now?" The check result is saved in the receipt history with the user and time.
   - SAP is read again immediately before sending, as it is today. If SAP shows the DMR as posted at that moment, nothing is sent and the status changes to Posted.
   - Safety wait: if the earlier attempt started less than 2 minutes ago, the button stays disabled with "Earlier attempt may still be running", so a slow request cannot be duplicated.
   - If SAP cannot be read, or shows the DMR as posted, the button stays disabled and says why.

2. A clear SAP rejection is no longer treated as "unconfirmed"
   - When SAP answers with an error (for example a missing field or a closed posting period), nothing was created. The status will read "Failed — not posted" with SAP's message, and Auto post stays enabled so the user can fix the cause and try again.
   - "Outcome unconfirmed" remains only for the truly unclear cases: no answer, connection lost, or SAP accepted the request but returned no document number.

3. Clearer guidance in the popups
   - The red "Verify the SAP outcome before posting" message is replaced by the live result: "SAP shows not posted — you can post" or the exact blocking reason.
   - The view-only All DMR popup shows the same status plus one line: "Open Approvals to post this receipt."
   - The spinner and "Posting GRN…" progress added earlier stay as they are.

4. Administrator's Record SAP outcome stays as it is, for cases where SAP cannot be read.

## Not changing

- Approval steps, approver assignment, posting configuration (Manual / Automatic) and the request sent to SAP.
- A DMR that SAP shows as posted can never be posted again.
- Submitters still cannot post.

## Technical details

- Database: one migration replacing `receipt_posting_command` to add
  - a `fail` action (holder of the claim token; sets `NeedsPreparation`, keeps the SAP message in `review_note`), and
  - a `release` action for `Uncertain`/`InFlight` rows older than 2 minutes, allowed for the same people who may claim (posting permission in plant scope, or the eligible final approver of an approved receipt); stores a system note. `reconcile` stays administrator-only.
- `src/lib/sapPostingTransport.ts`: classify the result in a pure helper — an HTTP 4xx response with a parsed SAP error is a definite rejection (`fail`); network errors, timeouts, 5xx and 2xx without a document stay `finish` → Uncertain.
- `src/lib/approvalSapPosting.ts` / `ReceiptPostingPanel.tsx`: `automaticPostingBlock` and `canContinue` accept the live SAP row; when it is loaded, in scope, and `sapReceiptPosted` is false, an old unconfirmed job is releasable. Auto post then runs release → prepare → existing pre-write SAP check → claim → send → finish/fail.
- Read-only panel: add the "Open Approvals" hint; no write paths.
- Tests: result classification; release allowed only when SAP shows not posted, the job is old enough and the user is eligible; no SAP write when the pre-write check finds a posted DMR; rejected attempt stays retryable; submitter view sends nothing.
- Rule recorded in `src/lib/AGENTS.md`.

## Delivery

After the change, the Production server at 192.168.1.40 needs both the updated screens and the database update applied before 2007260151 behaves this way there. The exact reason the earlier attempts failed is still unknown; after this change the popup will show SAP's message on the next attempt.
