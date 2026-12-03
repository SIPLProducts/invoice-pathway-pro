# Align both vehicle pickers in column 4

## Change
- Place **Vehicle Report Date & Time** in the fourth column of its existing row, beside the LR fields. Leave column 3 empty.
- Keep **Vehicle Release Date & Time** on the following row, also in column 4. Leave columns 1–3 empty.
- Give each picker one column's width instead of the current two-column width.

## Preserve
- Keep LR Number and LR Date in columns 1 and 2.
- Keep invoice totals on the right and all other fields in their existing positions.
- Keep the combined date/time selection, clearing, existing values, OCR indicators, validation and separate saved date/time properties unchanged.
- On phones, stack the fields normally without empty-column gaps.

## Technical details
Apply fourth-column positioning only to the two combined vehicle field wrappers at the desktop four-column breakpoint. Keep date/time values and calendar/clear controls readable within the narrower width; use a compact picker presentation if needed, without changing stored values or SAP requests.

## Verification
- Check both fields align with column 4 on desktop, on separate rows, with readable labels and values and no overlap with totals.
- Check phone layout, editing and clearing, and retained date/time values.
- Run the existing vehicle-picker and DMR tests and check preview errors. No live SAP writes.
