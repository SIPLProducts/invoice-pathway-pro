# GRN posting: sequential item numbers

## Requested change
On **Create GRN — Post Mat Doc Against DMR**, send item prefixes as **1, 2, 3…** in both `StorageLocations` and `Serials`, based on the submitted row order rather than SAP item numbers such as 10 and 20.

Single-item example:
```json
{
  "PostingDate": "2026-12-01",
  "StorageLocations": "1:ST00",
  "Serials": "1:SN0000101"
}
```

## Implementation
- Change only the posting payload numbering; preserve original SAP identifiers and the item numbers displayed in tables.
- Apply the same sequential prefix to every serial belonging to a row, including multiple serials and existing optional blank-serial placeholders.
- Keep the endpoint, posting date, storage validation, optional serial behavior, confirmation dialogs, and success/error handling unchanged.

## Technical details
- Update `src/lib/grnPostPayload.ts`, which currently prefixes both fields with `row.item`.
- Update `src/lib/grnPostPayload.test.ts` to assert exact single- and multi-row payloads, multiple serials per row, blank serials, and unchanged source identifiers.
- Replace the corresponding architecture rule in `AGENTS.md` so it describes sequential payload numbering without mutating SAP identifiers.

## Verification
Run the focused tests and verify a signed-in posting flow with an intercepted request: SAP rows 10/20 must produce prefixes 1/2 in the outgoing payload. Do not send a live SAP posting during verification.
