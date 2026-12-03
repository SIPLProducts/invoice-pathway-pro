# PO input with adjacent Enter button

- Remove the **PO / OBD dropdown** from New DMR Entry.
- Keep the existing **PO / OBD Number** field label and place **Enter immediately to the right of the input**, on the same line on desktop and phone.
- Make Enter perform **PO lookup only**, both when clicked and when the keyboard Enter key is pressed. Do not try OBD or open its popup.
- Preserve scanned PO numbers, leading zeros, PO line-item loading, loading feedback, not-found/error messages and existing entered values when lookup fails.
- Keep the four-column header arrangement, right-side invoice/tax totals, whole-DMR weights and Save DMR unchanged.

## Technical details
- Simplify the input and lookup handlers in `src/pages/DMRNew.tsx` to use the existing PO state and configured PO reader.
- Remove only New DMR Entry's now-unused OBD selector/popup wiring; do not alter shared OBD hooks, API settings or other screens.
- Use the existing Button styling and a non-wrapping input/button layout with enough input width for readable PO numbers.
- No middleware, credentials or SAP write-contract changes.

## Verification
- Run relevant existing DMR and PO lookup tests; add a focused test for PO-only lookup if an action helper is introduced.
- Verify the signed-in desktop and phone screen: dropdown absent, Enter beside the input, scanned/manual PO preserved, click and keyboard lookup filling line items, and missing/error results retaining values.
- Use intercepted SAP reads where needed and make no live SAP writes.