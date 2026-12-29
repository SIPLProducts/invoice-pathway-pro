# Populate matched PO quantities and storage location

## Confirmed findings
- The uploaded PO response contains 68 rows for PO 480009914. Every row has nonblank `PoQuantity`, `OpenQuantity` and `StorageLocation` values.
- The response includes rows with `PoQuantity: 6.000`, `OpenQuantity: 6.000` and `StorageLocation: "ST00"`.
- The supplied screenshot shows PO Quantity and Open Qty as zero and Storage Location as blank, so those displayed invoice rows are not receiving the corresponding PO values.
- The current source already contains mappings for `PoQuantity`, `OpenQuantity` and `StorageLocation`, and the invoice-led merge refreshes PO/Open quantities after a unique match. First determine whether the deployed screen is outdated or the invoice rows are not matching; do not assume the field names are missing.

## Required behavior
- For each invoice row with one unique matching PO item, display PO Quantity from that item's `PoQuantity`, Open Qty from `OpenQuantity`, and Storage Location from `StorageLocation`.
- Use the latest PO response for these three values after Enter or another PO lookup. Keep the invoice rows in invoice order and preserve invoice descriptions, invoice quantities, accepted quantities, invoice values, repeated rows and unrelated reviewed edits.
- Continue showing only the invoice rows, not every PO row. Unmatched or ambiguous invoice rows must remain visible for review and must not receive quantities or storage locations guessed from another PO item.
- Keep the existing ACCEPTED QTY validation against Open Qty. Do not change invoice quantities or amounts to the PO quantities.
- Do not change the SAP write payload, middleware, permissions or database schema.

## Implementation
1. Reproduce the screen with the supplied PO response and the 47-row invoice. Check the matched PO item for each invoice row and confirm whether Quality/Production is running the latest frontend before changing working logic.
2. If a code change is needed, make the smallest correction in the shared PO mapping/invoice-merge path so the three values come from the same uniquely matched PO item. Do not add fuzzy matching or positional matching.
3. Keep the correction shared by Create DMR, DSR and DER. Leave manual non-OCR PO population and Change/Display/All DMR behavior unchanged unless evidence shows the same defect there.
4. If the current preview already populates the values correctly, treat deployment of the existing frontend as the fix and avoid an unnecessary code change.

## Verification
- Add a focused test using the supplied response shape: 68 PO rows and 47 invoice rows, with only the 47 invoice rows displayed.
- Assert that matched rows receive the exact PO values, including `6.000`, `6.000` and `ST00`, while invoice quantity, accepted quantity, invoice value and description remain unchanged.
- Test repeated Enter/reordered PO responses, unmatched and ambiguous rows, and DMR/DSR/DER consistency. Confirm no SAP write occurs during lookup or display.
- Exercise the signed-in preview with simulated OCR and the supplied PO response, then repeat the check in Quality and Production after deployment.

## Technical scope
- Expected files, only if the reproduction confirms a source defect: `src/pages/DMRNew.tsx`, `src/lib/receiptValidation.ts` and focused tests beside the existing receipt tests.
- No backend function change is expected for this display-mapping issue.
