# Connect Post SES to SAP

## User flow
- When **Action = Post SES** and a DMR is selected, enable **Post SES**; keep **Cancel SES** disabled until its API is supplied.
- Add **Performance Date** to the Service Entry item rows. One selected date applies to every line item and is required before posting.
- If Post SES is clicked before that date is chosen, guide the user to the selected DMR's Items editor without calling SAP.
- Confirm with **DMR No** and **line item count**. No preserves all values; Yes sends one POST and prevents duplicate clicks.
- Build the request using the current local calendar date and the shared Performance Date:

```json
{
  "PostingDate": "2026-12-03",
  "PerformanceDate": "2026-12-30"
}
```

- Send exactly these two fields; do not add `StorageLocations`, `Serials`, or unrelated fields.
- On success, show returned SAP identifiers such as **Service Entry Sheet 178** and **Material Document 5000001758 / 2026**, remove duplicate response rows, reset to a fresh screen, and reload the DMR list so its status can update.
- On failure, retain the selected DMR, item values, and Performance Date and show SAP's error. Display mode remains read-only and cannot post.

## Technical changes
- Register the supplied `postServiceEntrySheet` action as an insert-only default in `src/lib/sapApisStore.ts`, preserving existing saved APIs and connection settings. Select the active configured action by its endpoint, with `{gate_id}` filled from the selected DMR.
- Reuse the existing configured `/api/odata` POST path, Basic Auth/CSRF headers, proxy-secret handling, and structured result parsing; no middleware change or browser SAP credentials.
- Add a pure Service Entry request/validation helper that returns only the current PostingDate and required shared PerformanceDate.
- Extend the Service Entry item model and Items table with the synchronized date control; pass the current edited sheet to the shared Post SES action.
- Add a read-only DMR reload to `useSesGateSelection` for successful-post refresh without changing search or selection behavior.

## Verification
- Unit-test the exact endpoint and two-field body, current PostingDate, one shared PerformanceDate, and missing date/item validation.
- Test No, SAP rejection, no selected DMR, Cancel, Display, and repeated clicks: no unintended request and no lost edits.
- Test successful posting: one request, returned SES/material-document details, duplicate removal, immediate fresh screen, and DMR reload.
- Run focused tests and signed-in desktop/phone checks using intercepted SAP responses only; no live SAP posting will be performed during verification.
