# New DMR Entry: field arrangement and PO lookup

## Form arrangement
Arrange the header into these eight rows on desktop, wrapping fields in the same order on smaller screens:

| Row | Fields, left to right |
| --- | --- |
| 1 | Plant |
| 2 | PO / OBD Number, Vendor Code, Vendor Name, GST |
| 3 | Gate No, Gate Date, Gate Time, Driver Name |
| 4 | DC/Invoice Number, Invoice Date, Mode of Transport, Transporter Name |
| 5 | LR Number, LR Date, Vehicle Report Date, Vehicle Report Time, Vehicle Release Date, Vehicle Release Time |
| 6 | E-Way Bill Number, E-Way Bill Date, Weighment Ticket Number |
| 7 | Gross Weight, Net Weight |
| 8 | Received Date, Received By, Unloading Location |

- Gross Weight and Net Weight each apply once to the **whole DMR**, not to individual line items. Remove their duplicate editable line-item columns on New DMR Entry only; do not sum them or copy them into every item.
- Remove the separate **Purchase Order Details** card.
- Put the lookup field and **Enter** button in row 2, with a compact PO/OBD selector (PO by default) to preserve the existing separate lookup actions without guessing the number type.
- Keep the existing teal card title treatment, readable input styling, amount summary, validation and **Save DMR** action.
- Preserve other configured fields not named above, such as Vehicle Number or Tare Weight, in an additional area after the eight rows rather than silently deleting them.

## Invoice upload / OCR and PO lookup
- When an invoice upload or OCR capture provides a PO number, place it in the row-2 PO field, preserving identifiers and leading zeros.
- Allow manual entry and correction of that number.
- Clicking **Enter**, or pressing the Enter key in the PO input, calls the configured PO GET and fills the line items table with its returned PO data.
- Do not automatically fetch just because OCR filled the number. Preserve the existing OCR header values and low-confidence review indications.
- Keep loading, not-found and error feedback beside the row-2 lookup. Failed lookups must not clear entered header values or existing items.
- Preserve OBD lookup and its existing details dialog when OBD is selected.

## Technical details and safeguards
- Use a small pure helper for field grouping and whole-DMR weight handling. Resolve configured field keys rather than assuming every API uses the same casing or naming.
- The default schema currently defines Gross Weight and Net Weight as item fields; New DMR Entry will hold them as header-level form values. Other screens and unrelated API configurations stay unchanged.
- The current GateHeader create helper does not include weights. Verify the configured SAP header contract before mapping weights to a write request; do not invent SAP properties, redistribute header weights to items, or claim they are saved to SAP without a supported mapping.
- Resolve GST against the configured header field. Keep SGST, CGST and IGST amount calculations unchanged; do not combine those tax amounts into a new GST value. Verify any missing field mapping before enabling it in a SAP request.
- Reuse the current PO and OBD lookup hooks and configured endpoints. No middleware, authentication, credential or deployment changes.
- Record the form-helper decision in the project architecture guidance and track the implementation in the roadmap.

## Verification
- Add focused tests for whole-DMR weight state, OCR PO-number transfer and lookup mapping, including preservation of leading zeros and unrelated header values.
- Run relevant existing DMR, payload, quantity and lookup tests.
- Check the signed-in form on desktop and phone: row order, readable fields, no separate Purchase Order Details card, PO/OBD selection, Enter lookup, line-item population, and lookup failure behavior.
- Verify request construction using supported mappings and mocked submissions only; make no live SAP writes.
- Report the exact files changed and any SAP mapping limitation that remains.
