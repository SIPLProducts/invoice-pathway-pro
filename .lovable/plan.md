# Restrict Create DMR Received Date to three days

## Requested behavior
- In **Create DMR**, enable only **today and the previous two calendar days** for **Received Date**. Disable all future dates and all earlier dates.
- On **09-12-2026**, allow **07-12-2026, 08-12-2026, and 09-12-2026**.
- On **10-12-2026**, allow **08-12-2026, 09-12-2026, and 10-12-2026**.
- Calculate today from the user's local calendar date, not a fixed date; refresh the window when the date changes or the calendar is reopened.

## Changes
1. Replace only Create DMR's Received Date native date input with the Shadcn datepicker. Keep its existing field appearance and add `pointer-events-auto` to the calendar wrapper.
2. Use one pure date-range helper for both disabled calendar dates and Save DMR validation. Resolve the configured Received Date key safely, including `received_date` and `ReceivedDate`, without renaming SAP fields.
3. Prevent Save DMR when a nonblank Received Date is invalid or outside the permitted range, including values supplied by OCR or prefilled data. Show a clear field error asking the user to choose today or one of the previous two days; do not silently replace their value.
4. Preserve existing required/optional behavior, empty initial values, and the SAP date format and payload. Leave Invoice Date, other date fields, Change/Display DMR, DSR/DER, approval and GRN posting unchanged.

## Verification
- Test the exact allowed dates for December 9 and December 10, 2026, and reject dates immediately before and after each window.
- Test month/year boundaries and an invalid prefilled date; confirm the submission guard blocks before any SAP request.
- Check the calendar and validation on desktop and mobile using controlled test data without live SAP writes.

## Technical details
The current Create DMR form renders Received Date through its local `FieldInput` as a native date input, and Save DMR already checks required fields and quantities before building the SAP request. Add the datepicker and date-range validation at those existing presentation and preflight boundaries; no backend, middleware, database or dependency changes are needed.
