# Keep Create GRN fields visible

## Change
- Keep Reference, PO Number, and Item visible before and after selecting a Gate ID in **Create GRN — Post Mat Doc Against DMR**.
- Preserve the existing field layout, Gate ID data population, and Display-mode read-only behavior.
- Leave configured posting JSON, confirmation, Post/Cancel, and Reset behavior unchanged.

## Technical details
- Remove the `!gateId` visibility condition around these three fields in `src/pages/GRNCreate.tsx`; the current condition hides them when a Gate ID is selected.
- No API, middleware, or database changes.

## Verification
- Select, switch, and clear a Gate ID; confirm all six top fields remain visible and populated values still update.
- Verify Display remains read-only and the fields fit the current 1092×557 view and a phone view.
- Do not submit a live SAP posting during verification.