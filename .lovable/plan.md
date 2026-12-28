# Correct PO units and missing invoice values after OCR capture

## Confirmed findings
- Both supplied invoices print the unit as `MT`, not `TM`. K ONE shows quantity `35.0900 MT`; Sagar shows `35.2400 MT`.
- The current OCR-to-PO merge preserves every nonempty invoice field, including the unit. This lets an OCR unit such as `MT` or a misread `TM` override a returned PO unit such as `TON`.
- The Sagar invoice prints taxable value ₹173,213.41, tax ₹31,178.42, round-off ₹0.17 and final invoice value ₹204,392.00. The screenshot shows Total Invoice Value ₹0 and Total Amount approximately ₹31,178. The exact Production OCR response and line state are needed to determine whether extraction missed the value or the PO refresh displaced its row.
- Current screen totals are calculated only from editable item rows. Unmatched OCR invoice rows remain in the reference area but do not contribute to those totals; the PO-table helper deliberately leaves invoice amount fields blank on unassigned PO rows.
- Multiple uploaded files are currently combined as ordered pages of one document and extracted into one header. Whether the reported issue concerns multiple PO items or separate invoice files is awaiting clarification.

## Changes
1. After OCR capture and a successful PO lookup, use each returned PO item's nonblank unit in its displayed row, even when OCR supplied a different unit.
2. Apply the same rule on repeated PO Enter lookups. Keep all returned PO items visible, including repeated materials with different PO item numbers.
3. Preserve invoice quantities, descriptions, rates and amounts. Do not convert quantities, duplicate them across PO items or hardcode `MT`, `TM` or `TON` equivalence.
4. If the PO unit is missing or ambiguous, retain the existing value and existing review/validation behavior rather than inventing a unit.
5. Retain the original invoice values in the OCR reference area for comparison. No changes to SAP identifiers, posting contracts, existing receipts or attachments.

## Missing invoice value
1. Confirm the affected case from the user's answer: one invoice with multiple PO items, multiple separate invoices uploaded together, or both.
2. Trace the actual extracted amount through OCR transfer, PO refresh and the displayed total. Distinguish an absent OCR value from a retained value omitted by the current row-based calculation.
3. For one invoice with multiple PO items, retain and display its extracted document amounts independently of PO-line assignment. Show unassigned amounts clearly without copying them to every PO item, double-counting matched values or silently treating a tax-only total as the invoice total.
4. Keep receipt submission amounts governed by reviewed entries and the existing SAP contract. Do not silently submit unassigned reference amounts.
5. If separate invoices are involved, define their per-invoice grouping and header handling before changing the current one-document extraction flow. Do not merge different invoice numbers, PO numbers or totals into a single invented invoice.
6. Verify missing extraction values against the supplied PDFs; change extraction instructions only if the actual OCR response confirms that need. Preserve the distinction between taxable value, tax, other charges, round-off and final payable value.

## Verification
- Add tests for OCR `MT` and `TM` with PO `TON`, unchanged quantity `35.09`, different units across multiple PO items, repeated lookup and missing PO unit.
- Exercise Create DMR and its DSR/DER tabs using simulated OCR and PO responses, confirming the table shows the PO unit and lookup causes no SAP writes.
- Add amount-retention tests for matched and unmatched OCR rows, multiple PO items, repeated lookup and no double counting. Use the supplied Sagar and K ONE values as fixtures, without assuming they were returned by Production OCR.
- Check displayed invoice references and totals in the browser before and after PO lookup. Verify no SAP writes occur during capture or lookup.

## Technical details
- Keep unit precedence in the pure receipt PO-table helper in `src/lib/receiptValidation.ts`, using configured unit fields and existing alias-resolution safeguards.
- Cover behavior in the existing helper and receipt-entry tests; preserve the current automatic lookup in `src/pages/DMRNew.tsx`.
- The unit fix is frontend-only. Amount-retention work can remain frontend-only when OCR already returns the values; any confirmed extraction change must be identified separately before deployment instructions are finalized.
