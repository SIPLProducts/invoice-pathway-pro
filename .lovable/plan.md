# Use the fetched PO unit after OCR capture

## Confirmed findings
- Both supplied invoices print the unit as `MT`, not `TM`. K ONE shows quantity `35.0900 MT`; Sagar shows `35.2400 MT`.
- The current OCR-to-PO merge preserves every nonempty invoice field, including the unit. This lets an OCR unit such as `MT` or a misread `TM` override a returned PO unit such as `TON`.
- The Sagar invoice prints taxable value ₹173,213.41, tax ₹31,178.42, round-off ₹0.17 and final invoice value ₹204,392.00. The screenshot shows Total Invoice Value ₹0 and Total Amount approximately ₹31,178. The exact Production OCR response and line state are needed to determine whether extraction missed the value or the PO refresh displaced its row.

## Changes
1. After OCR capture and a successful PO lookup, use each returned PO item's nonblank unit in its displayed row, even when OCR supplied a different unit.
2. Apply the same rule on repeated PO Enter lookups. Keep all returned PO items visible, including repeated materials with different PO item numbers.
3. Preserve invoice quantities, descriptions, rates and amounts. Do not convert quantities, duplicate them across PO items or hardcode `MT`, `TM` or `TON` equivalence.
4. If the PO unit is missing or ambiguous, retain the existing value and existing review/validation behavior rather than inventing a unit.
5. Retain the original invoice values in the OCR reference area for comparison. No changes to SAP identifiers, posting contracts, existing receipts or attachments.

## Verification
- Add tests for OCR `MT` and `TM` with PO `TON`, unchanged quantity `35.09`, different units across multiple PO items, repeated lookup and missing PO unit.
- Exercise Create DMR and its DSR/DER tabs using simulated OCR and PO responses, confirming the table shows the PO unit and lookup causes no SAP writes.
- Check the supplied invoice amounts remain intact in the original OCR reference. Investigate the Sagar total separately using its actual Production OCR response before proposing any amount-calculation or extraction change.

## Technical details
- Keep unit precedence in the pure receipt PO-table helper in `src/lib/receiptValidation.ts`, using configured unit fields and existing alias-resolution safeguards.
- Cover behavior in the existing helper and receipt-entry tests; preserve the current automatic lookup in `src/pages/DMRNew.tsx`.
- The planned unit fix is frontend-only: deploy updated `dist`, with no middleware, database or OCR-provider changes.
