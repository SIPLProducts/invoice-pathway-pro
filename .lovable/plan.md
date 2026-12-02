# GRN posting: send the configured JSON exactly

## Requested behavior
For **Post Mat Doc Against DMR**, save the JSON supplied in API Settings and send that object unchanged when posting from **Create GRN — Post Mat Doc Against DMR**.

For example, this configuration must produce exactly these values:
```json
{
  "PostingDate": "2026-12-01",
  "StorageLocations": "1:ST00",
  "Serials": "1:SN0000101"
}
```
A later configuration using 10/20 instead of 1/2 must be sent as supplied. No automatic renumbering, substitution of screen values, or addition of fields. JSON formatting/whitespace need not be preserved; property names, types, and values must be preserved.

**Important:** The saved posting date, storage locations, and serials will override different values shown on the GRN screen. The selected Gate ID still determines the target URL.

## Changes
1. Add a saved request-JSON editor to this API’s Request tab, with paste/file import, JSON validation, and an explicit choice between **Configured JSON** and the existing **Screen values** behavior.
2. Saving or importing JSON selects Configured JSON mode. Preserve the saved object and mode across reloads and API export/import; do not let automatic configuration refresh replace them.
3. In Configured JSON mode, posting reads the saved object directly. Reject invalid JSON or a non-object body before sending. Do not block this mode because screen item/storage fields are blank; retain action, Gate ID, and write-permission guards.
4. Show the actual outgoing JSON and selected Gate ID in the existing posting confirmation so users can review the saved values before approving.
5. Keep the current screen-generated payload as the explicit fallback for existing configurations without saved JSON. In that mode, keep current validation and optional serial handling.
6. Leave cancellation, other APIs, SAP identifiers, connection/security settings, and success/error behavior unchanged.

## Technical details
- Extend `SapApi` with optional configured request JSON and payload-source fields; store them in the existing API configuration without a new table.
- Scope the editor and dispatch behavior to Post Mat Doc Against DMR in `SAPApiEdit.tsx` and `GRNCreate.tsx`.
- Use a pure payload-selection/validation helper; keep `useSapGrnPost` as the transport for the resolved body.
- Check `refreshGrnPostConfig` and configuration import/export to preserve explicitly saved JSON.
- Record this payload-source decision in `AGENTS.md` during implementation.

## Verification
- Test exact preservation of the supplied 1-prefix example and a 10/20 multi-item object, including extra properties and value types.
- Test invalid JSON/non-object rejection, unchanged screen-mode behavior, and saved-configuration refresh preservation.
- Verify signed-in end-to-end: save JSON, reload settings, select a Gate ID, enter different screen values, review confirmation, and intercept the outgoing request to confirm it matches saved JSON exactly.
- Verify Display mode still blocks writes and cancellation is unchanged.
- Do not perform a live SAP posting during verification.
