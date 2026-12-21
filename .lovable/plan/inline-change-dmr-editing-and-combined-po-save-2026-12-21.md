# Inline Change DMR editing and combined PO save

## Requested experience
The fetched Change DMR receipt initially looks like Display DMR. Clicking header **Edit** enables header inputs inline on the same screen, without opening a header popup. In that edit mode, **Enter** beside PO / OBD Number fetches and replaces PO-related header and matching line-item details. Show the changed items clearly and save the related header and item changes together.

## Confirmed current behavior
- Change DMR currently shows the editable PO input and Enter button on the fetched receipt before opening Edit.
- Header Edit currently opens a popup and saves the header separately.
- Line items have their own Edit Items, Cancel and Save All to SAP controls.
- Existing PO replacement stages header and matching item values without automatic SAP writes and preserves original item identifiers.
- The middleware batch endpoint already accepts header and item changes in one atomic SAP changeset. The current frontend item batch helper accepts items only and refuses empty item lists, so it needs a compatible extension for combined or header-only changes.

## Changes
1. **Read-only initial view:** keep the main receipt fields read-only after Fetch. Do not show the PO Enter button until header Edit is clicked. Retain existing posted-receipt locks and permission checks.
2. **Inline header Edit:** replace the Change DMR header popup interaction with inline editable header fields and visible Save to SAP / Cancel controls. Keep DR ID and other non-writable fields read-only. Leave other screens using the shared popup unchanged.
3. **PO lookup:** show Enter beside the editable PO input. Button click and keyboard Enter fetch configured PO details, then replace related header fields and matching line details. Preserve unrelated typed edits, invoice details, receipt quantities and original SAP item identifiers. Failed, wrong-plant, incomplete or stale lookup results must not apply partial replacements.
4. **Visible item changes:** immediately show the replacement values in the main line-item table, highlight changed cells and mark affected rows as unsaved. Show a brief changed-header/changed-item count so users can review changes without opening another popup. Retain item-level Edit for manual corrections; coordinate drafts so it cannot independently save only half of a pending PO replacement.
5. **Combined save:** the inline Save to SAP sends changed header fields and changed items together in one batch when PO replacement affects both. Support header-only and item-only edits too. Preserve configured field validation, quantity/unit pairing and configured SAP target names. Verify both configured update actions resolve to a compatible service and target before dispatch; if not, block with an actionable settings message rather than silently splitting the save.
6. **Cancel and failure:** Cancel exits inline editing, aborts pending lookups and discards that editing session's unsaved changes. On save failure, retain drafts and show the failure; on success, clear saved drafts, return to read-only mode and refresh the existing receipt reader. Never automatically save when Enter is pressed.

## Technical details
- Keep the coordinated header/item drafts in Change DMR's existing receipt wrapper, using shared field rendering and pure PO replacement helpers.
- Extend the batch request helper and transport compatibly to accept optional header changes and header-only requests, without changing other item batch callers.
- Add optional draft/change-marking integration to the item table for Change DMR only, retaining independent item editing when no combined PO draft is pending.
- Reuse the middleware atomic changeset implementation; no new SAP endpoint, database table or payload field is required.
- Validate actual configured header/item targets before selecting the batch request; do not hardcode service or entity names.

## Verification
- Tests: fetched view is read-only with no Enter; header Edit activates inline inputs without a popup; PO lookup by click and keyboard updates both draft sections without writes.
- Tests: changed-line markers reflect real differences, unrelated edits and receipt quantities survive, and original SAP identifiers remain unchanged even with reordered PO rows.
- Tests: one combined request includes only writable changed fields; header-only/item-only saves work; incompatible targets, unsupported fields, wrong plants, missing matches and posted receipts block safely.
- Tests: cancel and stale reads do not leak changes; save failure retains drafts; success resets and refreshes without repeat writes.
- Check desktop and phone interactions in the running preview using simulated SAP responses, and review the build result.

## Deployment boundary
Production needs the updated frontend deployed on your server. Combined-save acceptance against your real SAP service must be verified there; simulated preview checks do not establish it.
