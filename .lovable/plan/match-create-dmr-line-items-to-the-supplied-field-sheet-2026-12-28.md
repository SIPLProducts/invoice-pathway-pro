# Match Create DMR line items to the supplied field sheet

## Confirmed behavior
- The Create DMR/DSR/DER line-item table currently renders the saved SAP API field order. Its default order starts with Company Code and Profit Center / Plant, includes fields not listed in the sheet, and does not match the sheet's 30-column sequence.
- Required-field errors currently come from each configured field's `required` flag. The sheet's six required line-item fields are therefore not guaranteed by the screen.
- The existing PO quantity comparison uses the configured receipt quantity (`Quantity`/`goods_receipt_quantity`/`GrQuantity`). There is no separate ACCEPTED QTY column or an Invoice Quantity-versus-Open Qty rule.
- The default item-field list is also used by other DMR operations, and the Gate create payload has an explicit writable-field mapping. Changing the shared list would risk unrelated screens and SAP requests.

## Requested outcome
Apply the supplied sheet to the built-in Create DMR, DSR and DER line-item table:

1. SI.No
2. Material
3. Material Desc
4. HSN Code
5. UOM
6. PO Quantity
7. Open Qty
8. Invoice Quantity
9. ACCEPTED QTY
10. Invoice Value
11. Storage Location
12. MOVEMENT TYPE
13. Profit Center / Plant
14. PO Item
15. PO Number
16. PO Date
17. Company Code
18. Currency
19. WBS ELEMENT
20. Supplier Batch
21. DATE OF MANUF.
22. Material Doc. Year
23. Expiry Date
24. WARRANTY
25. BATCH NO
26. Requirements date
27. Entry Date & Time
28. Debit/Credit indicator
29. Shortage/Brekages
30. Remarks

Require Material, Material Desc, Open Qty, Storage Location, PO Item and PO Number on every line. SI.No is a display-only sequence number, not an input.

For quantity validation, check only ACCEPTED QTY against the matched SAP Open Qty. Invoice Quantity remains the OCR/manual invoice value and must not be rejected or overwritten because it exceeds Open Qty.

## Implementation
1. Add a pure Create DMR line-item sheet helper that maps the 30 sheet labels to the existing configured SAP keys and returns them in the exact order above. Reuse the current keys where available, including `materials_code`, `materials_description`, `open_quantity`, `invoice_quantity`, `goods_receipt_quantity`/`Quantity`, `po_item` and `po_number`; map ACCEPTED QTY to the existing receipt-quantity value rather than creating a new SAP property.
2. Use this presentation helper only for the built-in GateHeader Create DMR/DSR/DER flow. Add missing sheet columns as screen-only fields where necessary, with SI.No derived from the row position. Keep custom non-Gate API schemas and Change DMR, Display DMR, All DMR and update operations unchanged.
3. Separate the displayed sheet columns from the configured submit-field list so reordering or adding display-only columns cannot add, remove or rename SAP payload properties. Preserve hidden PO item/open-quantity values, OCR values, drafts and the existing GateHeader body contract.
4. Mark the six sheet fields required in this flow and run the existing per-line missing-required validation against them. Treat numeric zero as a present Open Qty; blank values fail with the existing line-numbered error and field focus behavior.
5. Extend the shared pure quantity handling so ACCEPTED QTY uses the decimal quantity control and is compared with SAP Open Qty. A blank ACCEPTED QTY remains optional; an entered value must be a valid non-negative decimal, may equal Open Qty, and must not exceed it. Sum ACCEPTED QTY when multiple displayed rows reference the same PO item so their combined total cannot exceed Open Qty.
6. Do not add an Open Qty limit for Invoice Quantity. Preserve the current OCR invoice quantity and invoice amounts, and keep all existing PO identity, unit, plant and duplicate-invoice checks.

## Technical details
- Keep the sheet ordering and required-field decisions in pure helpers under `src/lib`, with `DMRNew.tsx` consuming the result rather than embedding label-based conditions in the table.
- Do not edit the shared `GATE_ITEM_REQUEST` seed or its refresh version for this presentation change.
- Do not change `buildGateCreatePayload` except where a test proves an alias wiring correction is necessary; screen-only fields must never become SAP request properties.
- No database, middleware or backend changes are needed.

## Verification
- Unit-test the exact 30-column order, labels, six required markers and SI.No numbering.
- Test each required field per line, including blank failures and Open Qty zero counting as present.
- Test ACCEPTED QTY below, equal to and above Open Qty; duplicate rows for one PO item; blank and invalid decimals; and Invoice Quantity above Open Qty remaining valid and unchanged.
- Confirm the saved GateHeader body remains unchanged: ACCEPTED QTY still becomes the existing SAP `Quantity`, while SI.No and other screen-only additions are absent.
- Run the existing Create DMR/DSR/DER, OCR, PO lookup and payload tests.
- Check the running Create DMR screen with mocked SAP responses: confirm the visible column sequence, required errors, ACCEPTED QTY validation and unchanged Invoice Quantity, with no SAP write during lookup or validation.
