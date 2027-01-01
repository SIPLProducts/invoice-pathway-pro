# Show Tare Weight only in DMR

## Requested change
Hide Tare Weight completely in the DSR and DER tabs of Create DMR. Keep it beside Net Weight in DMR.

## Implementation
1. Make the create-form field layout aware of the selected receipt type. Remove Tare Weight from both grouped rows and extra fields for DSR and DER, including configured variants such as `TareWeight` and `tare_weight`.
2. Exclude the hidden field from DSR/DER required-field and quantity validation so an invisible field cannot block saving. Keep DMR validation unchanged.
3. Preserve the other fields and their order, existing SAP payload mappings, draft values and OCR attachments. Do not erase existing Tare Weight values or alter saved Change/Display receipts.

## Technical details
- Extend the pure layout helper in `src/lib/dmrEntryForm.ts` with a create-only receipt-type option, preserving its default behavior for other consumers.
- Pass the selected receipt type from `src/pages/DMRNew.tsx` so its rows, extras and validation fields use the same filtered layout.
- Leave `gateCreatePayload` and SAP API settings unchanged. This request changes the visible create form, not the SAP write contract.

## Verification
- Add focused helper tests proving DMR retains Tare Weight and DSR/DER exclude every supported key variant from rows, extras and validation fields, even when configured as required.
- Check the running preview: DMR shows Tare Weight beside Net Weight; DSR and DER do not show it; other weight fields and Unloading Location remain in their existing positions.
- Check that a DSR/DER save attempt is not blocked by missing Tare Weight, using simulated SAP responses without real SAP writes.
- Run the relevant tests and check the latest build result.
