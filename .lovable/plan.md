# Clear approval submission warning

## Confirmed issue
- DMR **2007260081** has no entry in the app’s `receipt_records` table, as confirmed by a read-only query.
- The approval window displays “Receipt type is Unknown; submission unavailable.” through the plant-status display, which also adds a misleading **Retry plants** button.
- Approval hierarchy selection requires both the plant and the saved receipt type.

## Change
Show a separate, clear receipt-type warning:

> **Cannot submit DMR 2007260081 for approval.** Its receipt type (DMR, DSR, or DER) has not been recorded in this app. The correct receipt type must be confirmed and saved before submission. Changing the plant or retrying plants will not resolve this. Do not create the DMR again.

Use the selected DMR number in the message. Keep **Retry plants** for actual plant-read errors, not missing receipt classification. Keep submission disabled until the existing requirements are met.

## Scope
This change clarifies the message only. It does not classify existing receipts, add a classification screen, change approval levels, or send requests to SAP. Recording the missing receipt type remains a separate correction requiring confirmation of the correct type.

## Technical details
Separate the missing-receipt-type alert from `DmrPlantSourceStatus` in `ReceiptApprovalPanel`. Preserve current authorization, plant resolution, hierarchy checks, and server submission guards.

## Verification
Open a receipt without a saved type and verify the new message, disabled submission, and absence of a misleading plant retry. Check that real plant-read failures still offer retry and existing classified receipts retain their current approval behavior. No live SAP writes.
