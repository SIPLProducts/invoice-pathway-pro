# Send Unit with Qty changes in Update DMR

## Requested change
Whenever a DMR line’s Qty changes, send its existing Unit together with the changed quantity in the same SAP update.

## Implementation
- Update the shared line-item batch payload helper to include the row’s Unit when Quantity changes, even if Unit itself was not edited.
- Preserve SAP property names and values using the existing exact/normalized field lookup.
- Keep Unit display-only; no additional input is needed.
- Leave unchanged rows out of the batch and keep updates to other fields limited to their changed values.
- Apply this to both Update DMR and the All DMR item editor, which share the same item-update controls.

## Technical details
The current item editor sends only editable changed fields, and the batch helper forwards those fields without adding Unit. The configured item field list includes Quantity and Unit.

Change `src/lib/itemsBatch.ts` and add focused regression coverage in `src/test/itemsBatch.test.ts`. Keep the middleware, API endpoints, credentials, and GRN posting behavior unchanged.

## Verification
- A quantity change includes the original Unit under its SAP property name.
- An unrelated edit does not add Quantity or Unit.
- Unchanged rows remain excluded, and item identifiers remain unchanged.
- Verify the outgoing Update DMR request with a simulated response; do not send a live SAP update.
