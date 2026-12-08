# Update Unknown receipts to DMR

## Confirmed current behavior
- All DMR shows **Unknown** when it cannot find a recognized saved receipt type.
- The existing administrator-only **Register existing DMRs** action previews SAP receipts and saves missing classifications as DMR after confirmation.
- Saved records currently include 17 DMR and 5 DSR receipts. Existing classifications must remain unchanged.

## Changes
1. Make the existing All DMR action clear: **Update Unknown to DMR**. Use the same wording in the confirmation window and missing-type guidance in approval submission.
2. Show the verified receipt numbers and count before confirmation. The confirmation button will say **Confirm DMR update**.
3. Reuse the existing protected registration process to save missing types as DMR—not merely replace the displayed word Unknown. Preserve existing DMR, DSR and DER records and history.
4. Refresh All DMR after success so updated receipts appear as DMR. Reopening approval submission must read the saved DMR classification and apply the existing plant and hierarchy checks.
5. Keep explanations short, with an information icon stating that this only saves the receipt type in the app; it does not create, approve, post or cancel anything in SAP.

## Verification
- Verify an unclassified SAP receipt becomes a saved DMR and reads back correctly in All DMR and approval submission.
- Preserve existing DSR/DER classifications; retain administrator authorization, duplicate protection and expired-preview checks.
- Check failed updates never falsely display success, and verify desktop/mobile interactions using isolated test data without live SAP writes.

## Technical scope
Reuse the existing registration function and preview/confirmation safeguards. Limit changes to registration presentation, approval guidance and focused tests; no new SAP endpoint, permission change or automatic bulk update on page load. Actual classification updates remain an explicit administrator-confirmed action.
