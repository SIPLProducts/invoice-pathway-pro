# GRN configured payload selection by line count

## Behavior
For **Post Mat Doc Against DMR**, support separate saved **Single line item** and **Multiple line items** request JSON objects.

In automatic configured mode:
- Exactly one actual item line selects the single-item JSON.
- Two or more actual item lines select the multiple-item JSON.
- No actual item lines blocks posting; the empty placeholder row must not count as an item.
- Display the selected payload in the posting confirmation with the Gate ID, line count, and single/multiple selection.

Keep the previously requested **exact saved JSON** behavior: do not replace saved dates, storage locations, serials, or item prefixes with screen values. Selecting the multiple-item JSON does not automatically add or remove entries inside it; administrators must save the appropriate multiple-item payload before posting.

## API Settings
- Add **Configured JSON by line count** to Posting payload source for this API only.
- Provide Single line item / Multiple line items tabs, each with its own visible JSON editor and file import.
- Pasting or importing into either editor selects automatic configured mode; saving validates both objects and preserves them across reloads, API export/import, and configuration refresh.
- Offer the supplied examples as starter JSON without overwriting previously saved requests:

### Single line item
```json
{
  "PostingDate": "2026-12-01",
  "StorageLocations": "1:ST00",
  "Serials": "1:SN0000101"
}
```

### Multiple line items
```json
{
  "PostingDate": "2026-12-01",
  "StorageLocations": "1:ST00,2:ST00,3:ST00",
  "Serials": "1:SN0000101,2:SN0000201,3:SN0000301"
}
```

## Compatibility and safeguards
- Keep existing one-payload Configured JSON and Screen values configurations working; do not silently change their behavior.
- In automatic mode, block missing or invalid selected JSON rather than falling back to a different body.
- Keep Gate ID selection, Display-mode write blocking, confirmation, cancellation, and success/error handling unchanged.
- Original SAP item identifiers remain unchanged; saved prefixes such as 1/2 or 10/20 are sent as configured.

## Technical details
- Extend the existing `SapApi` configuration with an automatic source mode and separate single/multiple JSON fields; no new database table or middleware change.
- Extend `GrnRequestEditor` with tabbed editors and per-payload import/validation.
- Extend the pure helpers in `grnRequest.ts` to count actual submitted item lines and resolve the selected saved object.
- Update `GRNCreate.tsx` confirmation and automatic-mode no-items guard.
- Update the corresponding architecture rule in `AGENTS.md` during implementation.

## Verification
- Test one-line, two-line, and three-line selection; ignore empty placeholder rows.
- Assert the supplied single- and three-item payloads exactly, plus saved 10/20 prefixes and unchanged source rows.
- Test missing/invalid JSON blocking, settings refresh and export/import preservation, and both existing source modes.
- Verify signed-in settings save/reload and intercepted posting for one and multiple lines on desktop and phone; inspect the confirmation and actual outgoing bodies.
- Verify Display still blocks writes and cancellation remains unchanged. Do not perform live SAP postings during verification.
