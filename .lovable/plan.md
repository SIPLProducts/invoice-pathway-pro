# Update material-document posting payload

## Requested change
Update **Post Mat Doc Against DMR** to send these seven fields:

```json
{
  "PostingDate": "2026-11-30",
  "DocumentDate": "2026-11-28",
  "DeliveryNote": "INV-2026-0456",
  "ReceivedBy": "RAMESH",
  "StorageLocations": "10:ST00,20:ST00,30:ST00",
  "UnloadingPoints": "10:GATE1,20:GATE1,30:GATE2",
  "Quantities": "10:50,20:30,30:12.5"
}
```
Treat the supplied values as an example, not fixed values for every DMR. Use the reviewed dates, delivery note, receiver and actual item values when posting from the screen.

## Changes
1. Connect the existing Posting Date, Document Date and Delivery Note fields to the outgoing request. Add a separate **Received By** field; do not substitute Ordered By.
2. Build StorageLocations, UnloadingPoints and Quantities from each actual item, using the same item prefix across all three strings. Preserve decimals such as `12.5` and SAP item numbers such as `10`, `20`, `30`; do not hardcode three rows. Make Unloading Point available in the simplified item review.
3. Replace the old default `Serials` field with the new seven-field contract for screen posting and the supplied automatic-template examples. Keep explicitly configured JSON exact, and preserve custom templates and their existing numbering. Update this API’s request-field settings without changing its endpoint or connection settings. Previously saved custom JSON will not be silently rewritten.
4. Use one validation result for **Check**, **Prepare posting** and **Post**, so missing header values, locations, unloading points or invalid quantities are caught consistently before a write. Display remains read-only.
5. Keep the printed receipt aligned with the submitted document date, delivery note and explicit posted quantities, without mixing invoice quantities with posted quantities.

## Technical scope
- Reuse the existing GRN request helpers, configured SAP transport, approval preparation and duplicate-posting protection.
- Expected files: GRN payload/request/configuration helpers, Create GRN, SAP API settings definitions, GRN Check helper, receipt snapshot helper and their focused tests. Record the final exact changed-file list after implementation.
- No new tables or schema changes. Only this posting API’s request-field metadata may be refreshed through existing settings storage.
- Preserve SAP URLs, authentication, middleware, cancellation’s existing empty request, and the separate SES two-date payload. Do not resume M8 or start another milestone.

## Verification
- Assert the example produces exactly the seven supplied keys and values, with no `Serials` in the new default payload.
- Test one/multiple items, nonsequential and out-of-order SAP numbers, fractional quantities, aligned prefixes, missing/invalid values, exact configured JSON and preserved custom templates.
- Test that Check and Post agree, Prepare retains the complete body, printing uses the submitted values, and existing cancellation/SES behavior remains unchanged.
- Run affected tests and the regression suite with limited workers. Verify the screen and outgoing request on desktop and phone using intercepted SAP writes only; do not create live SAP documents.

## Completion
Report changed files, settings/database impact, reused integrations and test results in chat only. Live SAP acceptance of the new contract remains unverified unless a real posting is separately authorized.
