# Remove the duplicate PO Details table

## What you will get

- Remove the separate **PO Details** table from Create DMR. After OCR transfer or manual PO entry, users will see only **Line Items (_Item)** for the fetched PO lines.
- Map every PO response value into its matching configured Line Item field, including Material, Material Description, Open Quantity, PO Quantity, GR Quantity, Purchase Order Type, Storage Location and Unit when those columns are configured.
- Continue filling matching header fields such as Vendor, Vendor Name, Plant and Vendor GST from the same PO response.
- Do not add columns for PO properties that are not configured as Line Item fields, and do not invent SAP fields. OCR-entered quantities and other existing validation remain protected.
- Apply the same behavior to the DMR, DSR and DER tabs. Keep the compact item-level Remarks input.

## Technical details

- Delete only the read-only PO Details rendering block in `src/pages/DMRNew.tsx`.
- Retain the existing `mapPoLine` and alias-based mapping into configured item fields, plus the existing hidden PO item/open-quantity references needed for validation and the SAP request.
- Do not change the PO lookup API, SAP payload contracts, attachment handling, drafts, permissions or posting behavior.

## Verification

- Update the OCR/PO regressions to assert that the PO Details table is absent while matching response values appear in Line Items for DMR, DSR and DER.
- Check a response containing the supplied PO fields, retained OCR quantity and compact Remarks, and confirm no SAP create call occurs during lookup or display.
- Run the focused Create DMR/OCR tests and inspect the preview on desktop and mobile. No live SAP writes or database migration are required.
