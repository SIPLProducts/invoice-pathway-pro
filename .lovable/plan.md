# Update DMR: save all changed line items in one SAP call

## What changes for the user
- On Update DMR, the line items table gets one **Edit Items** button. Clicking it opens every line for editing at once, but only for the fields SAP allows (Description, Qty, Batch, Storage Loc, Invoice No, Weight, Remarks).
- Changed cells get a light highlight. A bar above the table shows "3 items changed" with **Cancel** and **Save All to SAP**.
- **Save All to SAP** asks for confirmation, then sends all changed lines in one SAP call. If SAP rejects any line, nothing is saved (SAP rolls the whole call back) and the error popup shows SAP's message; your edits stay on screen so you can fix and save again. On success, a popup confirms and the table reloads from SAP.
- The per-line pencil / single-line save is removed from Update DMR. The header "Edit & Update in SAP" stays as it is.
- A new API **Update Multiple DMR Line Items** appears in SAP API Settings (POST `.../zsd_gate_entry/0001/$batch`, CSRF fetch on), replacing "Update DMR Item Based on Gate ID and ItemNo" for this screen.

## Middleware logs
For every batch save the middleware terminal prints:
```text
[SAP BATCH] POST /$batch  (gate 2007260011, 2 items)
[SAP BATCH] request body:
--batch_x ... (full multipart text)
[SAP BATCH] 200 response:
--batch_y ... (full multipart text)
[SAP BATCH] parsed: [{...},{...}]
```
No password, token or proxy secret is printed.

## Postman example (what the app will send)
POST `https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/$batch`

Headers: `Content-Type: multipart/mixed; boundary=batch_1`, `x-csrf-token` (same pre-request script), Basic Auth.

Body (raw, Text, CRLF line endings):
```text
--batch_1
Content-Type: multipart/mixed; boundary=changeset_1

--changeset_1
Content-Type: application/http
Content-Transfer-Encoding: binary
Content-ID: 1

PATCH GateItem(GateId='2007260011',ItemNo='10') HTTP/1.1
Content-Type: application/json
If-Match: *

{"Remarks":"ITEM CHANGED1"}
--changeset_1
Content-Type: application/http
Content-Transfer-Encoding: binary
Content-ID: 2

PATCH GateItem(GateId='2007260011',ItemNo='20') HTTP/1.1
Content-Type: application/json
If-Match: *

{"Quantity":2,"Batch":"B001"}
--changeset_1--
--batch_1--
```
Only lines that changed are included, and each line carries only its changed fields.

## Technical details
- Middleware: reuse existing `POST /api/gate/batch` (`middleware/src/util/batch.js` builds the multipart). Add logging of the built body, raw response and parsed parts; detect SAP error parts (HTTP 4xx/5xx inside the response) and return them as an error with SAP's message instead of `ok: true`. Entity names / key format keep coming from the per-request `x-sap-*` headers (derived from the new API's endpoint), per the AGENTS.md rule.
- Frontend: new hook `useSapItemsBatch` posting `{ gateId, items: [{ item_no, ...changedFields }] }` through `useSapProxy` with target headers from the new API.
- `EditableItemsTable`: switch to whole-table edit mode with a drafts map; per row use existing `buildChangedItemPayload` (diff, SAP key names via `resolveKey`, key/system fields excluded); skip unchanged rows; nothing to send → info popup, no call.
- `sapApisStore.ts`: seed "Update Multiple DMR Line Items"; `useGateApis` exposes `itemsBatchApi`; DMRUpdate passes it and calls `proxy.refresh()` after success. Remove the single-line save path from Update DMR (All DMR item popup left unchanged unless you want it removed too).
- Test: payload builder test — two edited rows produce exactly the two item entries above; unchanged row omitted.
- Not tested against real SAP (would change a live DMR).
