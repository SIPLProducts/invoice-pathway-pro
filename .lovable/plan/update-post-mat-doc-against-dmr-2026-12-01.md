# Update Post Mat Doc Against DMR

## Confirmed changes
The current posting setup uses `postGoodsReceiptByPo`, sends PO Number and PO Item, and takes only the first storage location. Your new URL posts against a selected Gate ID, with storage locations and serial numbers mapped to each item.

## Implementation
1. Update **Post Mat Doc Against DMR** to POST to the configured service path ending in:
   ```text
   GateHeader('{gate_id}')/com.sap.gateway.srvd_a2x.zsd_gate_entry.v0001.postGoodsReceipt
   ```
   Substitute the Gate ID selected on Create GRN; do not hardcode the example ID. Update both the default API and previously saved configuration, and replace the old automatic migration so it cannot switch back to the PO-based address. Leave unrelated APIs and connection settings unchanged.
2. Build the payload according to the number of item lines being posted (not the number of serial numbers).
   **Single item:** include `PoNumber` from that line's Purchase Order, with the header PO Number as fallback. Never send `PoItem`.
   ```json
   {
     "PoNumber": "410000777",
     "PostingDate": "2026-11-01",
     "StorageLocations": "10:ST00",
     "Serials": "10:SN0000101"
   }
   ```
   **Multiple items:** omit both `PoNumber` and `PoItem`.
   ```json
   {
     "PostingDate": "2026-11-01",
     "StorageLocations": "10:ST00,20:ST01",
     "Serials": "10:SN0000101,10:SN0000102,20:SN0000201,20:SN0000202"
   }
   ```
   Build storage locations from every item, not just the first. Allow comma-separated serial numbers in each item's Serial No. input and repeat that item's number for each serial. Keep `PoNumber` as a conditional field in the API request settings.
3. Before posting, require a selected Gate ID, at least one item line, posting date, item numbers, and storage location and serial number for every submitted line. Require PO Number only for a single-item request; PO Item is not required for posting. Highlight missing item inputs, focus the first missing input, and show the existing popup without calling SAP. Preserve edits when validation or SAP fails.
4. Keep the supplied script behavior: fetch a fresh security token from the configured service root using Basic Auth, then attach it to the POST. The existing middleware already implements this step; do not store a fixed token or put the uploaded password in browser code or API settings. No new persistent cookie behavior or service-specific middleware paths.
5. Show the returned Material Document, year, Gate ID and any nonempty Service Entry Sheet in the success popup. Handle all entries in `value`, displaying repeated document results once. Reset only after success; retain the Reset button and leave cancellation unchanged.

## Technical details and checks
- Expected files: `src/lib/sapApisStore.ts`, `src/lib/grnPostPayload.ts`, its tests, `src/pages/GRNCreate.tsx`, and `src/hooks/useSapGrnPost.ts` plus focused response-handling tests if needed.
- Test the exact single-item and multi-item payloads supplied, inclusion of `PoNumber` only for one line, omission of `PoItem` in both cases, multiple serials for one item without switching to the multi-item payload, missing values, Gate ID URL substitution, saved-config migration, and duplicate response entries.
- Run the relevant existing tests and verify the screen's validation, request and success/error behavior with intercepted SAP responses. Do not create a real material document during verification; an authorized live SAP post remains the final production check.
- Report exact files changed. Publishing and restarting the user's middleware are not part of this update unless required by a verified middleware change.