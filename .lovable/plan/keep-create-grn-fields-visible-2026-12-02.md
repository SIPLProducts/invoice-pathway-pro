# Keep Create GRN fields visible

## Change
- Keep Reference, PO Number, and Item visible before and after selecting a Gate ID in **Create GRN — Post Mat Doc Against DMR**.
- Preserve the existing field layout, Gate ID data population, and Display-mode read-only behavior.
- When **A04 Cancel** is selected, display **102** in the top **GR goods receipt** field. Restore **101** when switching to Goods Receipt or resetting the screen.
- Leave configured posting JSON, confirmation, Post/Cancel, and Reset behavior unchanged.

## Technical details
- Remove the `!gateId` visibility condition around these three fields in `src/pages/GRNCreate.tsx`; the current condition hides them when a Gate ID is selected.
- No API, middleware, or database changes.
- Update action-selection and reset handling for the displayed movement value only; do not alter saved JSON or cancellation requests.
- Record both tasks in `roadmap.md` when implementation is approved.

## Verification
- Select, switch, and clear a Gate ID; confirm all six top fields remain visible and populated values still update.
- Verify Display remains read-only and the fields fit the current 1092×557 view and a phone view.
- Add and run a focused test for Cancel → 102 and Goods Receipt/reset → 101; verify these transitions on screen with a selected Gate ID.
- Do not submit a live SAP posting during verification.