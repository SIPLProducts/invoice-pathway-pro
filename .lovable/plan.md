# DMR quantity entry

## Requested changes
- Remove the up/down arrows from editable quantity fields in Create DMR and Change DMR, including the shared line-item editor used by All DMR.
- Prevent typing, pasting, arrow keys, or mouse-wheel changes from producing negative quantities.
- Allow quantities from 0 upward, including decimals. Zero is valid; blank required quantities still follow the existing required-field checks.
- Preserve field appearance, other numeric fields, and existing SAP identifiers and payload contracts.

## Technical details
- The shared line-item editor currently uses numeric inputs with `step="any"` and has no minimum-value guard before saving.
- Use a quantity-specific decimal entry control without native steppers, backed by shared pure validation. Allow clearing and retyping without silently replacing invalid values with zero.
- Validate quantity before Create DMR submits and before changed line items are saved. Block negative or invalid values, mark the affected quantity field with the existing red bottom-border treatment, and focus it for correction.
- Check prefilled/OCR quantities as well as manually entered values. Preserve the existing Quantity + Unit pairing on updates; send only changed rows/fields as before.

## Verification
- Add focused tests confirming that negative quantities (including pasted negatives) are rejected, 0 and positive decimals are accepted, and invalid non-numeric values are rejected.
- Check Create DMR and Change DMR quantity entry, keyboard/mouse behavior, correction after validation, and unchanged surrounding fields.
- Verify intercepted create/update requests contain valid quantities and retain Quantity + Unit on updates, without sending a live SAP write.
