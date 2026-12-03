# Single-line vehicle date and time fields

## Changes
- In **Vehicle Report Date & Time** and **Vehicle Release Date & Time**, display the calendar icon, date and time together on **one horizontal line**.
- Keep the icon on the left and format dates as **dd-mm-yyyy**, for example: `02-12-2026 10:45`.
- Continue showing hours and minutes only, without seconds.
- Keep both fields beside LR Date in the existing four-field row, with invoice totals and taxes on the right.
- Give the single-line values enough room at narrow desktop widths without wrapping, clipping or overlapping the Clear control; retain readable text and the phone layout.

## Technical details
- Update the shared vehicle date/time field and its pure presentation helpers; do not change the display of other date fields.
- Replace the native combined date/time input with the existing Shadcn Calendar in its popover plus a minute-only time control. Add `pointer-events-auto` to the calendar wrapper so day selection stays interactive.
- Keep configured SAP date and time properties separate and unchanged in format. The dd-mm-yyyy format is display-only; preserve local dates, source seconds until edited, partial OCR/draft values, validation and clearing behavior. Do not invent a missing date or time.
- Keep PO lookup and SAP submission behavior unchanged.

## Verification
- Run focused tests for local date conversion, minute selection, unedited values, independent edits and clearing.
- Check the signed-in Create DMR screen at 1092px, wider desktop and phone widths: one-line icon/date/time, correct dd-mm-yyyy dates, no seconds or overflow, working calendar/time selection and unchanged right-side totals.
- Check preview errors without performing live SAP writes.
