# Fix Change DMR saving after PO lookup

## Why the warning appears
- The supplied screenshot explicitly shows **Unsupported fields: OpenQty** and a disabled Save to SAP button.
- The PO replacement helper includes OpenQty through its openquantity alias and stages it alongside other item changes.
- The default item request fields include PO Quantity but not OpenQty. Change DMR currently blocks the entire save whenever any staged property is not allowed by the selected update settings.
- This warning is produced before the SAP save request. It does not establish that SAP rejected OpenQty or that OpenQty is writable for the deployed service.
- Create DMR includes OpenQty in its explicit creation payload, but that does not prove an existing receipt can PATCH it.

## Intended behavior
After Fetch and Edit, users can change supported header and item fields and save them. PO Enter still refreshes related header/item details, but a refreshed reference-only value must not unnecessarily prevent supported changes from saving.

## Changes
1. Reproduce the screenshot with a receipt containing OpenQty and update settings that omit it. Confirm the outgoing request and disabled-save behavior before changing code.
2. Separate refreshed PO reference values from actual SAP-write drafts. Show refreshed Open Qty immediately. If the configured update contract explicitly allows it, include it in the combined save; otherwise keep it as a clearly marked preview-only value, exclude it from the SAP body and changed-to-save count, and do not block other supported changes.
3. Keep genuine unsupported editable changes blocked with their exact field names. Never silently omit a user-entered writable-field change or assume every returned SAP property can be updated.
4. Keep one atomic save for supported header and item changes when both are pending. Header-only edits should use the existing configured header update when there are no pending item writes, without requiring unrelated item batch settings. Preserve independent item-only saving.
5. Preserve original receipt/item IDs, receipt quantities, quantity/unit pairing, configured service targets, plant restrictions, posted-receipt locks, and permission checks. PO Enter must never save automatically.
6. Make the difference clear: pending SAP changes versus preview-only refreshed values. Cancel discards both. A successful save refreshes the receipt from SAP so preview-only values are not presented as persisted.

## Technical details
- Introduce a pure split helper for PO refresh results, using explicit configured writable-field matching and ambiguity-safe aliases.
- Keep reference-preview state separate from coordinated header/item write drafts in Change DMR.
- Use save-mode-specific validation: configured header update for header-only edits, existing item batch for item-only edits, and explicit compatible targets for combined changes.
- Do not modify global SAP settings, seed new fields into existing configurations, or change the middleware contract merely to remove this warning.

## Verification
- Tests and running-preview checks reproduce OpenQty omitted from the update contract, then verify supported header/items can save while OpenQty stays preview-only and is absent from the request.
- Verify explicitly configured OpenQty is sent under its real SAP property name; ambiguous mappings remain blocked.
- Verify changed-field counts, visible line markers, Cancel, failed saves, refresh after success, preserved receipt quantities and original IDs.
- Verify header-only saves work without an item batch API, while incompatible combined services and real unsupported edits still refuse safely.
- Run focused receipt regressions and desktop/phone checks using simulated SAP responses; review the latest build result.

## Deployment boundary
Production needs the updated frontend deployed on your server. Actual SAP update acceptance and the deployed writable-property contract require verification against that service; preview simulations cannot prove them.
