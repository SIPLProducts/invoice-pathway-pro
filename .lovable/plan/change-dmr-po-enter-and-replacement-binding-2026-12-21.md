# Change DMR: PO Enter and replacement binding

## Requested behavior
After fetching a DMR, show **Enter** beside the **PO Number** input, matching Create DMR. Fetch the entered PO and replace existing PO-related values with the returned values, not only blank fields.

## Current behavior verified
- Change DMR displays the fetched receipt header read-only; header edits open in **Edit & Update in SAP**. Line items have their own **Edit Items** and **Save All to SAP** actions.
- Create DMR already has an adjacent Enter button, keyboard Enter, and a configured PO lookup.
- Existing line-item editing deliberately excludes PO Number, PO Item, material code and Unit. A lookup must not make the screen appear saved while those fields remain unchanged in SAP.

## Implementation
1. Add the PO input and adjacent Enter button to the loaded Change DMR header, using the fetched PO as the initial value. Support keyboard Enter and show fetching, not-found and failure feedback. Keep posted receipts and users without edit access protected.
2. Reuse the configured PO reader and mapping conventions. Check the selected Plant before binding; discard stale results when PO, receipt or workspace changes.
3. Bind returned PO-related header values, including vendor, vendor name, GST and Plant where returned. Update matching existing item references, material details, Unit, PO quantity and open quantity where returned. Match by PO item, never array order. Do not invent or renumber SAP receipt items, add/delete receipt items, or guess ambiguous matches.
4. Preserve receipt-specific values: invoice number/date, receipt dates, entered receipt quantities, weights, remarks, transport details, attachments, receipt type, status and SAP receipt/item identifiers. Missing or inconsistent PO values must produce clear feedback rather than erase or invent data.
5. Keep replacements as visible unsaved changes. Carry them into header/item editing with the original SAP values as the comparison baseline, so saving does not silently omit fetched changes. Enter itself performs reads only.
6. Save supported changes through the existing configured header and batch item update actions. For PO-related fields currently excluded from editing, verify the configured update contract before enabling saves; if unsupported, show an explicit limitation and prevent misleading success. Do not change middleware routing or invent SAP writable properties.
7. Reset staged replacements after successful refresh or switching receipts; preserve them on failed saves. Leave Create DMR and other uses of shared header/item controls unchanged.

## Technical details
- Keep alias-aware replacement and PO-item matching in pure helpers, using actual configured/SAP field names.
- Extend shared header/item controls only through optional props enabled by Change DMR.
- Retain original source rows for update URLs, keys, changed-field comparison and quantity/Unit pairing.
- No schema changes, new SAP endpoints, receipt creation or automatic posting.

## Verification
- Tests: replace populated PO values; preserve receipt-specific fields and identifiers; reordered, duplicate and missing PO-item matches; missing/ambiguous field aliases; unsupported update fields; stale lookups and Plant rejection.
- Browser: load a receipt, use click and keyboard Enter, verify replacement header/items and unsaved state, test error feedback and protected receipts, and confirm no SAP writes occur on lookup.
- Check configured update payloads with controlled responses without modifying production SAP records; verify existing header and multi-line save behavior and final build checks.
