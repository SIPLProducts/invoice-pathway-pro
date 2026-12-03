# Align the vehicle date and time fields

## Requested changes
- Place these four fields together in one desktop row, in this order: **LR Number | LR Date | Vehicle Report Date & Time | Vehicle Release Date & Time**.
- Remove the separate vehicle-release row and the forced fourth-column placement of both pickers.
- Keep both pickers compact and aligned with the adjacent LR fields. Place each calendar icon on the **left**, before the date.
- Show and select time as **hours and minutes only**, with no seconds in the field or picker.
- Keep Total Invoice Value and tax fields on the right, and retain a stacked layout on smaller screens.

## Technical details
- Update the row grouping in `src/lib/dmrEntryForm.ts` and placement in `src/pages/DMRNew.tsx`.
- Update `src/components/DmrVehicleDateTimeField.tsx` for matching control heights, left-side icons and minute-only selection/display. Use presentation adapters in `src/lib/dmrVehicleDateTime.ts` where necessary.
- Preserve separate configured SAP date/time properties, local-time handling, existing validation, OCR, drafts and clearing behavior. Hide existing seconds without changing stored values merely by opening or viewing the picker; edits select minute precision without changing the SAP payload contract.
- Leave PO lookup, other date fields and submission behavior unchanged.

## Verification
- Update and run focused tests for row grouping, minute-only date/time handling, independent edits and clearing.
- Check the signed-in Create DMR screen at the current 1092px width, a wider desktop width and phone width: correct field order, aligned controls, left-side icons, no visible seconds and no overflow.
- Check preview errors; do not perform live SAP writes.
