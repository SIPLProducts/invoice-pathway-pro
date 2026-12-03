# Combined vehicle date-and-time pickers

## Requested change
On Create DMR, replace the separate vehicle date and time inputs with:
- **Vehicle Report Date & Time** — one combined date-and-time picker.
- **Vehicle Release Date & Time** — one combined date-and-time picker.

The screen currently renders these as four separate native date/time inputs. Use a native combined date-and-time picker for each pair.

## Keep unchanged
- Keep Vehicle Report in its current row beside LR Number and LR Date, and Vehicle Release on the following row.
- Preserve the four-column layout and the invoice totals on the right.
- Leave all other date/time fields, PO lookup, line items and Save DMR behavior unchanged.
- Preserve existing field styling, required-field validation and OCR review indicators.

## Technical approach
- Combine the two values for display only; update the original configured date and time properties when a picker changes.
- Resolve configured field names through the existing form helper, including PascalCase equivalents; do not introduce a combined SAP property or change request settings or middleware.
- Keep values as local calendar date/time without timezone conversion. Preserve existing seconds and partially populated draft/OCR values without inventing a missing date or time.
- Clearing a combined picker clears both underlying fields.

## Verification
- Add focused tests for both vehicle pairs: date/time splitting, clearing, configured field names, and preservation of existing values.
- Check both pickers on the signed-in Create DMR screen at desktop and phone sizes, including editing and clearing.
- Run the relevant existing DMR tests and check preview errors; do not make live SAP writes.
