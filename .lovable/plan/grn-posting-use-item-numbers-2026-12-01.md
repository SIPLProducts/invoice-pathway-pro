# GRN posting: use item numbers

## Change
- Replace the current `1, 2, 3` row-position prefixes with each GRN line’s actual item number, such as `10, 20, 30`, in both `StorageLocations` and `Serials`.
- Keep only `PostingDate`, `StorageLocations`, and `Serials` in the posting body. Use the selected posting date, not a hardcoded date.
- For multiple serials on one item, repeat that item number for each serial.

### Expected payloads
Single item:
```json
{
  "PostingDate": "2026-11-01",
  "StorageLocations": "10:ST00",
  "Serials": "10:SN0000101"
}
```
Multiple items:
```json
{
  "PostingDate": "2026-12-01",
  "StorageLocations": "10:ST00,20:ST00,30:ST00",
  "Serials": "10:SN0000101,20:SN0000201,30:SN0000301"
}
```

## Preserve
Keep the Gate-ID endpoint, required-field highlighting, confirmation and result dialogs, failure edits, success reset, Cancel, and Display behavior unchanged. Do not renumber or modify SAP item identifiers.

## Technical details and verification
- Update `src/lib/grnPostPayload.ts` to read each row’s `item`, already populated from the SAP item number in Create GRN.
- Update `src/lib/grnPostPayload.test.ts` with exact single/multiple examples, multiple serials, and nonconsecutive item numbers to prevent row-position fallback.
- Replace the row-position mapping rule in `AGENTS.md` with actual-item mapping.
- Run focused tests and verify the outgoing body through a simulated GRN posting flow without posting to live SAP.
