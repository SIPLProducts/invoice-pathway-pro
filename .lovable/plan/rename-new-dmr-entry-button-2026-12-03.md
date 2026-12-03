# Rename New DMR Entry button

- Change **Submit to SAP** to **Save DMR** on the New DMR Entry screen.
- Keep the existing action, icon, appearance, loading text, and validation unchanged.

## Verification
- Confirm the button displays **Save DMR** and still invokes the existing submission action.

## Technical details
- Update only the button label in `src/pages/DMRNew.tsx`.
