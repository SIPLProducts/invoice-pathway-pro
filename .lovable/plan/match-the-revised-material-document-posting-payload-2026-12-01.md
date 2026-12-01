# Match the revised material-document posting payload

## Confirmed current behavior
The posting helper currently prefixes storage locations and serials with each row’s SAP item number (such as `10` or `20`). It also adds `PoNumber` and requires a PO number for a single-item request.

## Changes
- For material-document posting, number the submitted item rows sequentially from **1** in their current table order: `1`, `2`, `3`, and onward.
- Use that same sequential number for both `StorageLocations` and every serial belonging to the row. Multiple serials on one row repeat its number.
- Send exactly three fields for both single-item and multiple-item requests: `PostingDate`, `StorageLocations`, and `Serials`.
- Remove `PoNumber` and `PoItem` from the posting payload and remove the single-item PO-number requirement.
- Keep the original SAP item numbers visible in the screen and unchanged for other operations; sequential numbering applies only to this posting payload.
- Keep the selected Gate ID endpoint, existing security-token handling, missing storage/serial highlighting, failure-preserves-edits behavior, and success reset unchanged.

## Exact expected payloads
Single row with SAP item number `10`:
```json
{
  "PostingDate": "2026-11-01",
  "StorageLocations": "1:ST00",
  "Serials": "1:SN0000101"
}
```

Three rows with SAP item numbers `10`, `20`, `30`:
```json
{
  "PostingDate": "2026-11-01",
  "StorageLocations": "1:ST00,2:ST00,3:ST00",
  "Serials": "1:SN0000101,1:SN0000102,2:SN0000201,2:SN0000202,3:SN0000301,3:SN0000302"
}
```

## Technical details
- Update the pure payload builder and input validation in `src/lib/grnPostPayload.ts`, its focused tests, and the posting call in `src/pages/GRNCreate.tsx`.
- Inspect and align the Post Mat Doc Against DMR request-field definition in API Settings, including its existing saved-contract refresh, so it describes only these three fields.
- Leave DMR item updates, cancellation, and material-document reads untouched.

## Verification
- Assert both exact examples, absence of PO fields even when a PO is available, and sequential mapping for nonconsecutive SAP item numbers.
- Verify missing storage locations or serials still prevent posting and highlight the corresponding inputs.
- Check a signed-in screen submission with an intercepted response and inspect its outgoing body; no real SAP posting will be performed.
