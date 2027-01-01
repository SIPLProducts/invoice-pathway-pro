# Capture, correct and save Total Invoice Value

## Goal
Read Total Invoice Value during OCR, show it in Create DMR and save it. Offer manual entry only when OCR cannot read/capture the value, through an edit icon rather than an immediately visible input. Provide the missing-total entry action in editable Change DMR while preserving posted-document locks.
After OCR and PO lookup, also display UOM from the matched PO response alongside PO Quantity and Open Qty.

## Confirmed current behavior
- OCR requests and retains only the supplied field list. Its schema does not accept extra fields outside that list.
- Create DMR calculates its saved Total Invoice Value from line amounts or quantity × rate. The existing GateHeader save path uses this calculated value, even when a separate invoice reference total is displayed.
- Create DMR and the shared saved-receipt header currently render Total Invoice Value read-only.
- The GateHeader create payload already supports TotalInvoiceValue and TotalAmount. Change DMR restricts writes to permitted fields and editable, in-scope receipts.

## Implementation
1. Inspect the printed totals in both supplied PDFs locally and distinguish the invoice base value from taxes, charges and final payable amount. Use their verified amounts as regression examples; do not assume earlier screenshot calculations are the printed invoice totals.
2. Include Total Invoice Value explicitly in the shared OCR header field list and retain it through OCR results and transfer to Create DMR. Clarify extraction instructions to distinguish base value from final payable amount, strip currency formatting and return missing values as null, not zero. Keep the selected OCR provider/model unchanged.
3. Keep a successfully captured Total Invoice Value displayed read-only in DMR, DSR and DER. If OCR cannot read/capture it, show “Unable to capture Total Invoice Value. Do you want to add it manually?” with an accessible edit icon. Do not show an input initially. Clicking the edit icon reveals the decimal input; offer confirm/cancel so users can enter and review the amount. Do not offer manual override of a successfully captured total. Keep non-OCR entry behavior separate from this conditional OCR interaction.
4. Use one shared amount resolver for display and save: confirmed manual entry for failed capture, otherwise captured header amount. Keep any complete line-value calculation as a comparison, not a way to hide the failed-capture message. Preserve legitimate zero values separately from missing values. Reject invalid or negative manual input and prevent saving an unresolved total. Highlight low-confidence captured readings and differences from complete line totals for review without fabricating or duplicating item amounts.
5. Calculate Total Amount from the reviewed invoice base value plus existing taxes and charges, without counting them twice. Preserve a captured payable amount as a comparison/reference, not a conflicting saved total. Save the same reviewed totals shown on screen through the existing supported SAP fields. Preserve the reviewed value in drafts and across PO enrichment.
6. In editable Change DMR, offer the same message and edit-icon manual entry for a missing/failed-capture total when the configured update contract permits it. Treat older zero totals cautiously: zero alone is not proof OCR failed, so inspect the saved receipt and known legacy flow before exposing recovery. Recalculate and save Total Amount consistently; validate support for both fields before saving rather than silently discarding an entry. Display DMR stays read-only. Posted/locked receipts and plant/role checks remain unchanged. This adds missing-total entry, not a new whole-document OCR upload workflow in Change DMR.
7. Verify the same matched PO row supplies UOM from Unit (or its configured unit property), PO Quantity from PoQuantity, Open Qty from OpenQuantity and Storage Location from StorageLocation. The shared matcher already prefers a nonblank PO unit over the invoice unit; check the actual OCR-to-screen mapping and correct any remaining path that drops it. Preserve invoice quantities and amounts without unit conversion. Keep unmatched or ambiguous rows for review rather than guessing.

## Technical scope
- Extend shared OCR field preparation and extraction instructions, not the AI Gateway call implementation.
- Add pure invoice-total selection, numeric validation and total calculation helpers used by Create and Change DMR.
- Update the existing saved header bindings to honor editable total fields without granting new SAP write permissions.
- Trace both GateHeader and other configured create branches; send totals only under their supported writable property names. Surface unsupported settings clearly.
- No new tables, migrations, provider changes or middleware-secret changes.

## Verification
- Tests for header-only OCR totals, missing/low-confidence totals, edit-icon entry after failed capture, explicit zero, formatted decimals, invalid/negative amounts, complete versus incomplete line totals and tax/charge calculation. Assert no input before clicking the icon and no manual override for successful capture.
- Tests that OCR-to-Create transfer, PO enrichment and drafts retain the reviewed total across DMR/DSR/DER.
- Tests and browser checks that a differing invoice UOM is replaced by the matched PO UOM while PO Quantity, Open Qty and Storage Location come from that same PO item; invoice quantities stay unchanged.
- Tests that outgoing create/update bodies contain the displayed totals and no document amount is copied into item rows.
- Tests for configured update support, unchanged posted locks, read-only Display DMR and preserved plant/role restrictions.
- Browser checks with simulated OCR/SAP responses for successful capture, failed-capture message, edit-icon entry, confirm/cancel, save payload and reopening in Change/Display DMR. No real SAP writes for verification.
- Inspect both PDFs locally; do not send them to a new external service. Report separately if live OCR accuracy or Production deployment cannot be verified here.

## Deployment
Deploy the updated frontend to Quality and Production. If the extraction instructions change, deploy the OCR function too. Existing saved zero totals will require an authorized correction on editable receipts; this change will not rewrite old receipts automatically.
