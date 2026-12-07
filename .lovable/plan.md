# GRN posting dates and DMR values

## Requested result
Send these seven values for the selected DMR, never the saved example values:

| SAP field | Source |
|---|---|
| PostingDate | Current local calendar date when posting |
| DocumentDate | Selected DMR's invoice date only |
| DeliveryNote | Selected DMR's Invoice No only |
| ReceivedBy | Selected DMR's received-by value |
| StorageLocations | Each selected DMR item's number and storage location |
| UnloadingPoints | Each item's unloading point, or the DMR's unloading location where applicable |
| Quantities | Each selected DMR item's number and actual quantity |

The supplied `10:400,20:400` and other values are examples of real DMR data, not constants to insert into every request.

## Focused changes
1. Make Posting Date show today's date and prevent choosing a different posting date for GRN posting. Recheck today before submission so a page left open overnight cannot post yesterday's date.
2. Remove the current Gate-date fallback for Document Date. Use the saved invoice date only; do not silently replace it with today or Gate date.
3. Verify the configured SAP returned keys for invoice number, receiver, item numbers, locations, unloading location and quantities, and populate the review from those actual values. DeliveryNote means Invoice No: remove the reference-document fallback and do not substitute any other identifier. Preserve item identifiers and decimal quantities. If a required value is missing, block posting and identify it; never use a template sample.
4. Keep the single/multiple-line templates as field/numbering configuration, not data sources. Preserve existing endpoints, authentication, middleware, cancellation and SES behavior.

## Technical details
- Apply the date rules consistently to Check, Prepare and Post using the existing shared request helpers.
- Preserve atomic posting reservations and duplicate protection. If an automatic prepared request has an older PostingDate, require fresh preparation instead of silently modifying a reserved payload or sending the stale date.
- Keep explicit exact-JSON mode unchanged; this correction targets the dynamic screen and line-count GRN posting flows.
- No database schema changes or deployment changes are planned.

## Verification and report
- Add focused tests for today's date, midnight rollover, invoice-date-only mapping, DeliveryNote matching Invoice No without reference-document fallback, missing invoice values, and all seven dynamic fields for one and multiple items.
- Verify the two-item example produces `10:400,20:400` only when those are the actual selected quantities; verify a different DMR produces different values.
- Exercise Check, Prepare and an intercepted Post through the signed-in screen, including stale prepared-request blocking. No live SAP writes.
- Run relevant regression tests and check preview errors. Report exact changed files, database changes, reused integrations and test results in chat only.

Only this correction will be implemented; no later milestone will be started.
