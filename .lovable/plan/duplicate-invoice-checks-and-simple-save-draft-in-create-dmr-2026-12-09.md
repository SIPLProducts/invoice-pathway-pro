# Duplicate invoice checks and simple Save Draft in Create DMR

## Matching rule
Treat an invoice as a duplicate only when an existing SAP DMR has the same **Plant + Vendor Code + DC/Invoice Number**.
- The same invoice number with a different plant or vendor remains allowed.
- Compare trimmed identifiers as strings, preserving leading zeros and punctuation; do not use partial matching or vendor names.
- Include all returned DMR statuses, including cancelled records, because the requirement is to block an existing combination.

## Changes
1. **Check the existing All DMR API.** Use the active configured Get DMR List API and its saved response fields. Read every returned SAP page through the existing cancellable configured reader, not just the visible table page. Preserve API addresses, filters, credentials and SAP payloads.
2. **Check automatically.** Validate once Plant, Vendor Code and Invoice Number are filled, including PO/OCR-prefilled values. Recheck whenever any of the three changes; cancel stale reads so an old result cannot validate a new combination.
3. **Show a clear invoice error.** Highlight DC/Invoice Number and display: **“Invalid invoice number: already exists for this plant and vendor.”** Include the matching DMR number when available.
4. **Disable Save DMR safely.** Disable it for duplicates, while checking, and when the check fails. If an invoice is entered but plant/vendor is missing, request those values before checking. A failed or partial SAP read must never be treated as “no duplicate.” Preserve the existing rule for whether a blank invoice is required.
5. **Guard submission too.** Run a fresh duplicate check before the existing SAP create request, block duplicate clicks while it runs, and stop the save if the combination changes. A disabled button alone must not be the only safeguard.
6. **Keep this scoped to Create DMR.** Leave DSR/DER, Change/Display DMR, other All DMR consumers, approval, middleware and database behavior unchanged.

## Simple Save Draft — for now
- Make the existing **Save Draft** button save one unfinished DMR per signed-in user in the same browser. Saving again updates that draft; show confirmation only after storage succeeds.
- Store entered header fields, line items and any needed OCR review state, never credentials, tokens or connection secrets. Do not create a DMR in SAP or submit it for approval.
- Allow incomplete entries and duplicate invoices to be saved as drafts so users can correct them later; duplicate/date validation still blocks **Save DMR**, not **Save Draft**.
- On Create DMR, offer **Resume Draft** and **Delete Draft** when one exists. Confirm before replacing unsaved form entries or deleting the draft; do not silently overwrite a new form or fresh OCR data.
- Recheck the restored invoice combination and Received Date before SAP save. Keep original draft values visible even if the three-day date window has moved.
- Remove the resumed draft only after its successful SAP save; preserve it if saving fails.
- Drafts remain on that browser/device only, not across devices. No new database, migration or Production server setup is included at this stage.

## Verification
- Test an exact three-field duplicate, the same invoice with a different plant, and the same invoice with a different vendor.
- Test duplicates on later SAP pages, leading-zero identifiers, configured PascalCase fields, and ambiguous/missing field mappings.
- Test PO/OCR prefill, field changes during a read, read failures, a duplicate appearing at the final recheck, and repeated Save clicks; assert blocked cases make no SAP create request.
- Verify the visible invoice error and disabled/enabled Save DMR behavior on desktop and mobile with intercepted SAP data; no live SAP writes.
- Test saving an incomplete draft, reload/resume, account isolation, updating/deleting a draft, storage failures, and successful-save cleanup versus failure preservation. Confirm draft actions make no SAP write.

## Technical details and limits
- Create DMR already has preflight validation before its SAP request. Add a pure combination matcher and a dedicated cancellable lookup hook at that boundary.
- Reuse `readSapConfigured` for its complete, service-scoped pagination and the existing safe property lookup for saved field names. Do not refactor the other DMR read paths as part of this change.
- Validation covers records returned by the configured Get DMR List endpoint; custom SAP filters may exclude records, so verify its configured scope during implementation and report any limitation without silently removing filters.
- A final read reduces stale-check risk but cannot guarantee uniqueness across simultaneous users; absolute cross-user uniqueness requires SAP-side enforcement, which is outside this frontend change.
- Browser drafts use user-scoped local storage and explicit restore actions; store only form data and report unavailable browser storage clearly.
