# PO Search → Gate ID Selection

## Requested result
Enter a PO Number and click Search to show only its related Gate IDs in the **Selection** card. Searching must not populate quantities, item rows, or other GRN fields, and must not automatically select a Gate.

## Changes
1. **Add the supplied GET API in SAP API Settings.** Use the provided GateItem endpoint with a PO-number placeholder instead of the example `410000750`. Preserve the filters excluding `GR POSTED` and `SES POSTED`, the supplied selected properties, and GateId/ItemNo ordering. Keep this separate from existing PO-line APIs used by other screens.
2. **Connect Search PO.** Validate that the PO Number is nonblank, call the configured API, and show unique returned Gate IDs in the existing Selection control. The supplied response has four item rows for `2007260011`; this must appear as one Gate ID, not four. Show loading, no-match, and request-error states. A failed or empty search must not fall back to unrelated Gate IDs.
3. **Keep Gate selection separate.** Search only changes the available Gate IDs; it does not select one or populate the form. When the user explicitly picks a result, retain the existing Gate-selection behavior using the configured DMR read, resolving the selected Gate if it is not already loaded. Do not use the PO lookup's Quantity or OpenQty to fill item fields.
4. **Restore the default screen on Clear or Reset.** Remove the PO search filter/results, selected Gate, entered header/item values, and validation messages. Restore the initial action, reference, movement display `101`, current dates, and blank item row. Restore the normal Gate-ID list, retain Reset confirmation, and keep Reference, PO Number, and Item visible throughout. Clearing the PO Number removes the search filter and any obsolete selected Gate. Ignore late search responses after clearing/resetting or changing the PO Number.
5. **Make Check meaningful without SAP writes.** Validate the selected Gate and action. For Goods Receipt, validate the saved single/multiple posting JSON using the existing actual-item-count rules; for Cancel, validate the cancellation API and Gate; for Display, report read-only status. Show actual issues rather than the current unconditional success message. Check sends no posting or cancellation request and preserves entered values.

## Technical details
- Keep endpoint/service/entity details in API settings and pass the configured request through the existing generic OData middleware route with the global connection settings and Basic Auth. Keep SAP credentials server-side; do not introduce cookies or SAP-specific middleware routes.
- Use small pure helpers for PO substitution/escaping, unique Gate extraction, and validation so behavior is testable. Follow any configured pagination links within the same service so matching Gates are not omitted.
- Preserve saved GRN JSON unchanged, single/multiple line-count selection, Yes/No posting confirmation, Display write blocking, Cancel movement display `102`, and current posting/cancellation success and failure behavior.

## Verification
- Test that PO `410000750` produces the configured filter and the attached response yields exactly one Gate ID: `2007260011`.
- Test multiple distinct Gates, duplicate item rows, blank PO, no matches, errors, and stale responses.
- Verify that searching alone does not change quantities or header/item values; selecting a Gate still loads its existing DMR details.
- Verify Clear and confirmed Reset restore the default screen and normal Gate choices.
- Verify Check detects invalid configuration without any SAP write, and preserves edits.
- Check the signed-in PO Search → Selection → Clear/Reset flow on desktop and phone. Use the supplied response for repeatable checks; perform only read calls against live SAP, never posting/cancellation writes.
