# New DMR Entry: four-column rows and right-side totals

## Requested layout
- Keep a maximum of **four header fields per row** on desktop.
- Row 5: **LR Number, LR Date, Vehicle Report Date, Vehicle Report Time**.
- Row 6: **Vehicle Release Date, Vehicle Release Time**, aligned in the first two columns of the next row.
- Keep the following groups in their existing order on subsequent rows: E-Way Bill details and Weighment Ticket Number; whole-DMR Gross Weight and Net Weight; Received Date, Received By and Unloading Location.
- Preserve Plant and the existing PO/OBD, vendor, Gate and invoice field groups.
- Restore **Total Invoice Value, SGST, CGST, IGST, other configured amount fields and Total Amount** to the vertically stacked right-hand area, matching the layout before the latest rearrangement. Keep their existing order, appearance, editability and calculations.
- On smaller screens, wrap the fields and place the totals beneath them without overlap or horizontal page scrolling.

## Technical details
- Split the release-date/time group in `src/lib/dmrEntryForm.ts` and remove the six-column exception in `src/pages/DMRNew.tsx`.
- Restore the header's main-fields/right-totals layout using the existing amount controls and semantic styling. Keep enough width for the PO/OBD selector, input and Enter button.
- This is presentation-only: preserve entered values, OCR transfer, PO/OBD lookup, validation, whole-DMR weights, SAP payloads and Save DMR behavior. No backend or middleware changes.

## Verification
- Run the relevant existing DMR form and payload tests.
- Check the signed-in New DMR Entry screen at the current desktop size and on a phone: four-column field rows, release fields on the next row, right-side totals on desktop, readable lookup controls and unchanged values after edits.
- Do not perform live SAP writes; report the exact files changed.