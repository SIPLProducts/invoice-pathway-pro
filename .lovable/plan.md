# Replace DSR PO details in Change DMR

## Goal
Entering a new PO and pressing Enter replaces its returned PO-related header and line-item values for DSR, with visible unsaved changes and one explicit Save to SAP. Preserve the existing DMR behavior and apply the same safe rules to DER.

## Confirmed issue
The screenshot reports that receipt items 2 and 3 have no unique matching PO item. The shared replacement helper rejects both missing matches and repeated receipt PO-item numbers, and discards all proposed replacements if either occurs. This is a different guard from the previously fixed Open Qty settings warning. The screenshot does not establish whether these particular lines repeat a PO item, lack a matching item, or have ambiguous returned service lines.

## Implementation order
1. Inspect the configured receipt and PO read responses for DR 2019260091 and new PO 470000247, if accessible. Compare actual receipt item IDs, PO-item references and any service-line identifiers. If Production data is inaccessible, use captured responses supplied by the operator and clearly report what remains unverified.
2. Separate receipt item identity from its PO reference. Permit multiple distinct receipt lines to use the same uniquely returned PO item when the returned data supports that relationship. Do not assign lines by array position or copy one ambiguous service line across unrelated lines.
3. Replace returned PO-related header and corresponding line values in the inline draft, including changed PO references where the configured SAP update contract supports them. If genuinely different service-line identities need remapping, display an explicit old-to-new mapping review rather than guessing. Show all returned new-PO lines for review, with missing or unresolved associations clearly identified; do not silently retain old-PO lines as if replacement succeeded.
4. Highlight changed header and item values and retain the single Save to SAP action. Keep receipt quantities, invoice details, weights, remarks and actual SAP receipt/item IDs unless separately edited. Unconfigured Open Qty remains preview-only. Preserve Cancel, failed-save drafts, posted locks, plant checks and permissions.
5. Save mapped header and existing item changes in the existing atomic changeset, using configured writable fields only. If complete replacement requires adding or removing saved SAP items, first verify configured create/delete support; the current combined transport only PATCHes existing items. Do not invent those operations or pretend a preview-only list has been saved. Explain any missing contract precisely before extending that scope.
6. Add focused tests and desktop/phone checks for DSR repeated PO references, unique service identities, changed PO-item numbers, reordered results, missing/ambiguous matches, different line counts, preview-only Open Qty, combined save, failure retention and Cancel. Recheck DMR and DER and assert that Enter itself sends no SAP write.

## Technical details
- Update the shared PO replacement model in `dmrPoReplacement` and its caller `ChangeDmrPoReceipt`, retaining configured property names and ambiguity-safe aliases.
- Carry any confirmed mapping separately from SAP receipt item IDs. Extend the writable PO-reference allowlist only for fields verified in the configured update contract.
- Reuse `dmrCombinedSave`, existing header/item update hooks and batch checks; retain exact Quantity/Unit pairing and server-side authorization.
- No database migration or middleware change is planned for updates to existing lines. New/deleted SAP lines depend on verified service support and are not assumed.

## Acceptance
- A supported DSR PO replacement updates both header and associated items in the visible draft without the false repeated-reference warning.
- Missing or ambiguous associations are explicit and never saved with guessed values.
- Save performs one atomic supported update; successful refresh shows SAP's stored values.
- Existing DMR Open Qty behavior, invoice viewing and approval actions are unchanged.

## Deployment
Verify the resulting file list after implementation. Existing-line changes should require frontend dist deployment only. Production receipt verification requires access to the operator's SAP responses and server.
