# M3 — OCR and SAP validation

## Scope
Support OCR and SAP validation for DMR, DSR and DER using the existing integrations only. No later milestones, redesign or separate completion document.

## Focused changes
1. **OCR for all three receipt types**
   - Add DMR / DSR / DER selection to the existing OCR screen and open the selected receipt form with the extracted values.
   - Reuse the current OCR service, configured field keys, confidence settings and editable review highlights.
   - Keep DMR as the default for existing OCR links. Apply extraction once; confirmed type switches discard old values and pending results as in M2.
2. **Reuse SAP PO lookup for validation**
   - Use the existing Get PO Details request and current Enter action; do not introduce another endpoint or require a PO where existing rules do not require one.
   - Show compact results for PO, vendor, GST and quantity in each receipt form.
   - Compare vendor/GST only against values actually provided by the current PO response. Missing, conflicting or ambiguous comparison data is **Unverified**, never a fabricated pass.
   - Keep entered and OCR values available for correction. For OCR-populated items, match PO lines by reliable identifiers, fill missing SAP reference data without silently replacing invoice quantities or amounts, and leave ambiguous matches unverified. Preserve current manual PO hydration.
3. **Validation safeguards**
   - Retain existing required-field and nonnegative decimal quantity rules.
   - Compare receipt quantity against SAP open quantity only for a uniquely matched PO item with a valid returned limit; aggregate repeated references to that item. Missing limits or unmatched lines remain unverified.
   - Confirmed vendor/GST mismatches and quantities above a verified SAP open limit block saving until corrected. Unverified checks alone do not add new save restrictions.
   - Changing the PO or receipt type invalidates old validation results; late reads cannot mark a different form as validated. Network errors remain errors, not “PO not found” or a successful check.

## Compatibility
- Preserve all existing SAP endpoints, saved API names/settings, request payloads, field mappings, authentication and middleware routing.
- Validation results and receipt selection remain screen-only; neither is added to SAP requests or database rows.
- Reuse existing OCR permissions/provider configuration, SAP connection, PO lookup, submission, quantity controls and alerts.
- **Database changes: none.** No middleware, provider, deployment or dependency changes planned.

## Technical details
Keep changes local to the OCR screen, receipt form and existing lookup hook where necessary. Add small pure helpers for OCR handoff and comparison results, with focused tests; avoid architectural refactoring or changing API selection/fallback rules.

## Verification and completion
- Test all three types: OCR handoff, configured keys/leading zeros, editable confidence review, matching/mismatching/unavailable vendor and GST, quantity boundaries and repeated PO items, missing/failed PO reads, and stale-result isolation.
- Assert both existing SAP create-body branches remain unchanged for equivalent entered values.
- Run focused tests and relevant existing regression tests.
- Verify the signed-in upload → OCR review → PO lookup → validation → corrected save flow on desktop and phone using intercepted OCR/SAP responses; no live SAP posting or paid OCR request during tests. Report simulated coverage honestly.
- Check preview errors and report exact changed files, no database changes, integrations reused and test results briefly in chat. Stop at M3.
