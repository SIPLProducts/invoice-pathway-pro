# Invoice total capture rollout

Deploy the updated frontend bundle to Quality and Production. For self-hosted OCR, deploy `functions/ocr-invoice` with the updated `functions/_shared/llmConfig.ts` from this canonical Backend package, following the existing backend deployment procedure. The Cloud OCR function was deployed separately. No migration, provider/model change or middleware secret change is required.

## Behavior

- OCR requests the base/taxable invoice value separately from the final payable total. A supplier's printed “Total Invoice Value” may include taxes; the application's base field excludes them, and Total Amount adds the displayed taxes/charges once.
- Successfully captured base values stay read-only. Failed capture shows a message and pencil action; only clicking it opens manual entry with confirm/cancel.
- Create DMR/DSR/DER saves the displayed reviewed base and calculated payable total. Missing capture blocks saving until manual entry is confirmed. Custom create APIs must configure writable normalized equivalents of TotalInvoiceValue and TotalAmount; unsupported contracts block rather than silently discard totals.
- PO Unit/UOM, PoQuantity, OpenQuantity and StorageLocation come from the same matched PO item. Invoice quantities are not converted.
- Change DMR offers missing-total recovery only inside authorized Edit, with both total fields configured writable. Old zero/taxes-only totals can be recognized narrowly from the legacy save shape; a zero alone is not proof of failed capture. Posted receipts remain locked. Display DMR is read-only.

## Checks after deployment

1. Capture an invoice with a printed taxable value and taxes. Check base, charges and final payable amount against the original paper.
2. For a missing total, confirm there is no input until the pencil is clicked; cancel should discard the staged input, confirm should display the entered amount.
3. Check the matched PO Unit, PO Quantity, Open Qty and Storage Location; invoice quantities stay unchanged.
4. On an authorized test receipt, inspect the create/update request and reopen it in Change/Display DMR. Use only operator-approved test receipts for actual SAP writes.

The supplied examples were inspected locally: UltraTech base 162183.01 + IGST 29192.95 + rounding 0.04 = 191376.00; Sagar base 173213.41 + SGST 15589.21 + CGST 15589.21 + rounding 0.17 = 204392.00. Live AI extraction and SAP acceptance were not invoked for these verification checks. Existing saved receipts are not automatically repaired.
