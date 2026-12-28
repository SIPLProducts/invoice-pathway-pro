# Display all fetched PO items after OCR capture

## Confirmed behavior
The supplied response for PO 410024555 contains 10 distinct PO items, numbered 30 through 120. They share Material 13000026 but have different Open Quantity values. The current OCR merge retains the invoice rows and only fills references when a unique PO match exists, so it does not display these 10 returned rows.

## Requested outcome
After OCR capture triggers the configured PO lookup, display every returned PO item in the Create DMR line-item table. Apply the same behavior to its existing DSR and DER tabs. Preserve invoice header values and original OCR documents.

## Implementation
1. Make the fetched PO item list the table's row source after successful OCR PO lookup. Retain distinct PO item identifiers even when materials repeat; preserve SAP order and each item's Material, Description, Plant, PO Number, PO Item, Unit, Storage Location and Open Quantity through configured field mappings.
2. Preserve invoice quantities, amounts and other invoice-only line values only where an exact, unique PO-item match exists. Keep unmatched OCR invoice information visible separately for review, including quantity 35.24 in this example; do not silently discard it or copy it to all 10 items.
3. Leave receipt quantities unassigned for unmatched PO rows. Explain that the user must enter quantities against the correct PO items before saving. Never use Open Quantity, PO Quantity or GrQuantity as an invented invoice quantity.
4. Keep header empty-field filling, plant scope checks, private attachments and existing SAP save contracts unchanged. Repeated Enter must not duplicate rows; changing the PO must not carry unmatched quantities from the old PO into the new one. Fetching and reviewing must never write to SAP.

## Technical details
Use a pure helper for PO-backed rows and invoice matching, called by the existing successful-lookup effect in DMRNew. Keep the existing configured mapPoLine mapping and separate invoice-reference data from submitted rows. Ensure the existing receipt checks still enforce a uniquely identified PO item, valid entered quantity, matching unit and SAP Open Quantity.

## Verification
- Test the supplied 10-item response: all items remain distinct, each Open Quantity is correct, and invoice quantity 35.24 is not duplicated.
- Test exact-match invoice quantity preservation, unmatched invoice review, repeated Enter, changed PO, and single-item fallback.
- Exercise DMR, DSR and DER form tests and confirm lookup makes no SAP writes.
- Check the running screen with mocked SAP responses and confirm all 10 rows and the retained invoice information are visible.
- Confirm the frontend check is clean. Production verification requires deploying the updated dist; no backend or middleware changes are planned.
