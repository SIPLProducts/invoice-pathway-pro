# Repost a cancelled GRN safely

## Confirmed for DMR 2007260084
- The saved posting is still **Posted**, with Material Document **5000001826 / 2026**.
- History records successful cancellation: reversal document **5000001827 / 2026** references that original document.
- Approval remains **Approved**, round 1. Resubmission currently accepts rejected requests only.
- Its current hierarchy has one approval level, posting target **None**, and mode **Manual**. Automatic GRN posting must not be assumed or silently enabled.
- Cancellation records history but does not update the posting reservation, so duplicate protection continues blocking a new post. Current live SAP cancellation status has not been independently verified.

## Proposed changes
1. **Recognize confirmed GRN cancellation.** Use the existing configured SAP reads to verify the exact Gate, original document/year and reversal. Update the app's posting eligibility through an authorized action; never unlock a posting from the Gate status alone or an unverified browser claim. Preserve the original request, document and cancellation history.
2. **Support manual reposting.** In Create GRN, allow an authorized user to prepare and post a new request after verified reversal, subject to existing approval requirements. Read fresh DMR values and retain the current date, quantity and SAP payload rules. An active or uncertain posting must still block another attempt.
3. **Support a fresh approval round.** In All DMR, offer submission again for a verified cancelled GRN. Keep the user on All DMR, start at level 1 using the configured hierarchy, and retain earlier decisions. Once this round is pending, manual posting cannot bypass its final approval.
4. **Respect the configured posting mode.** After final approval, call the existing **Post Mat Doc Against DMR** API automatically only when GRN automatic posting is configured. Otherwise allow authorized manual posting. Show only the new Material Document returned by SAP; do not generate one or reuse the cancelled document as current.
5. **Refresh related screens.** Refresh All DMR, Approvals, posting status and reprint eligibility after cancellation, submission and successful reposting. Reprint must use the new active document and keep cancelled documents in history.

## Technical approach
- Reuse the existing cancellation transport, configured document reader, approval engine, atomic posting reservations and receipt-change notifications.
- Add a narrowly scoped, server-authorized cancellation transition and resubmission eligibility, with document-reference matching, permission checks and concurrency protection. Ensure cancellation cannot cause an already-approved automatic request to repost merely by opening a screen; a new round or explicit authorized manual action is required.
- Reconcile existing cancellations, including 2007260084, only after verification; do not broadly reset Posted or Uncertain records.
- Preserve existing SAP endpoints, authentication, payloads and saved connection settings. No hierarchy changes are included.

## Verification
- Test exact cancellation matching, wrong Gate/year, missing or uncertain reversals, duplicate cancellation handling, unauthorized actions and concurrent repost attempts.
- Test manual cancellation → repost and cancellation → new approval round → final approval → configured automatic post; assert exactly one posting call and display its returned document.
- Test pending-round manual blocking, stale approvals, current-document reprinting and automatic refresh on desktop/mobile.
- Use isolated test records and intercepted SAP responses. No live SAP writes or real DMR reset during testing; report live SAP acceptance as unverified unless independently checked.
