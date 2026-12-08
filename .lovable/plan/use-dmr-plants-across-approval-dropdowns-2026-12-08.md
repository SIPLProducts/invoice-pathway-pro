# Use DMR plants across approval dropdowns

## Confirmed current behavior
- Approval Hierarchies, DMR approval submission, and the Approvals plant filter read the application's `plants` records, not the SAP DMR Plant column.
- The saved list currently contains **1000 — Main Plant** and **2000 — Secondary Plant**. These are saved records rather than hardcoded dropdown options.
- Approval hierarchies and user assignments reference plant record IDs. Replacing those IDs with SAP plant codes would break the existing approval relationships.

## Changes
1. **Load plants from DMR data.** Read the existing configured Get DMR List API, include all returned pages, extract the configured Plant property, remove blank values and duplicates, and sort the codes. Use the complete read rather than the table's current page or search results. Do not invent plant names when SAP supplies only a code.
2. **Connect SAP codes to saved plant records.** Match by plant code and preserve existing IDs, hierarchies, assignments, and active/inactive status. Provide an administrator-only **Refresh plants from DMR** action to register missing codes under the existing plant-create permission. Never automatically grant users access, reactivate inactive plants, or delete plants absent from the current DMR list.
3. **Use the shared plant source where needed.** Apply it to Approval Hierarchies, DMR submission, the Approvals plant filter, and user plant-assignment choices. Keep existing assigned plants and historical approval labels visible even when they are absent from the current DMR results. Show unregistered codes as unavailable until an authorized administrator refreshes the saved list.
4. **Use the selected DMR's plant for submission.** Resolve its actual SAP Plant value, select the matching active saved plant, and prevent routing that DMR to an unrelated plant. If the plant is missing, inactive, unregistered, or has no hierarchy, show a clear message and block submission. Keep existing approval rounds linked to their saved plant; flag mismatches rather than silently changing them.
5. **Handle loading and refresh safely.** Share and reuse reads across these screens, cancel stale requests, offer retry on failure, and refresh choices after synchronization. Never silently substitute the two saved defaults when the DMR read fails.

## Technical safeguards
- Reuse the existing API selector, configured read transport, pagination, and ambiguity-safe field lookup; do not alter any SAP endpoint, payload, authentication, middleware configuration, or other DMR consumers.
- Keep plant synchronization authenticated and permission-checked on the server, with duplicate-safe code matching. Preserve existing database relationships and approval authorization.
- Preserve sequential approval, verified-cancellation resubmission, and final-approval posting behavior. Loading or synchronizing plants must never submit an approval or post to SAP.
- Record the shared plant-source architecture in the project's architecture instructions.

## Verification
- Test unique nonblank plant extraction, configured field names, leading-zero codes, later-page plants, matching existing IDs, duplicate-safe synchronization, inactive plants, and missing plant mappings.
- Test that a DMR submits only against its own mapped plant, and unauthorized synchronization and cross-plant approval remain blocked.
- Check hierarchy, submission, filter, and assignment dropdowns on desktop and mobile using controlled SAP responses; verify no SAP writes occur.
- Run focused regression tests and check the preview for errors. Report the exact files changed and distinguish controlled verification from live SAP acceptance.

No live SAP writes, paid OCR, permission expansion, or unrelated milestone work is included.
