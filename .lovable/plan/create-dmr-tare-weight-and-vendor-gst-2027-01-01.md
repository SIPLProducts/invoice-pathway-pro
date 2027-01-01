# Create DMR Tare Weight and Vendor GST

## Requested result

- Show **Tare Weight** immediately beside **Net Weight** in Create DMR's Daily Material Receipt tab.
- Save the entered document-level weight as SAP **TareWeight**.
- Read and save **Vendor GST** using SAP **VendorGstNo**.
- Apply the same fields to the existing DSR and DER tabs, following the shared receipt-field requirement.

## Confirmed current behavior

- The shared header layout contains Net Weight but no adjacent Tare Weight field.
- The explicit GateHeader create mapping already supports TareWeight, including decimal and zero values.
- Tare Weight appears in seeded item definitions, while the shared document-weight classifier currently includes only Gross Weight and Net Weight.
- Create DMR's PO header aliases already recognize VendorGstNo, but the explicit GateHeader create mapping does not send VendorGstNo. The saved-header GST aliases do not include it either.

## Implementation

1. **Complete the shared weight layout.** Add a numeric Tare Weight field immediately after Net Weight. Classify it as a document-level weight so it does not also appear as an invoice-line field. Resolve configured SAP field names and avoid duplicate controls.
2. **Preserve the entered weight.** Ensure header initialization, OCR transfer, draft save/restore, reset and create submission carry Tare Weight consistently. Use TareWeight for the GateHeader contract; for other configured services, send only their writable configured field. Leave the field optional and do not calculate Net Weight or alter quantities.
3. **Complete Vendor GST mapping.** Map the visible Vendor GST value to VendorGstNo in the GateHeader create request. Support existing GST aliases without guessing between conflicting properties. Ensure PO lookup and OCR transfer populate the same visible field, and saved receipt headers resolve VendorGstNo into Vendor GST.
4. **Verify saved receipt presentation.** Read returned TareWeight and VendorGstNo in Change and Display DMR through the shared header layout. Keep Display read-only and retain existing Change permissions and posted-receipt locks. Do not add unconfigured update properties.
5. **Check deployed configuration compatibility.** Verify the active create/read field definitions during implementation. Preserve custom endpoints and unrelated settings; extend only the known GateHeader contract where necessary rather than overwriting SAP API Settings.

## Verification

- Tests for Tare Weight placement, no duplicate line-item weight, and shared DMR/DSR/DER behavior.
- Tests for decimal and zero TareWeight values, draft/OCR retention, and exact VendorGstNo create mapping.
- Tests for VendorGstNo returned by PO lookup and saved receipt reads, including alias ambiguity protection.
- Tests that unrelated configured services receive only their configured writable fields.
- Signed-in preview check with simulated SAP responses: enter Tare Weight, populate Vendor GST, inspect the intercepted create body, and reopen the simulated saved receipt in read-only Display.
- Run the relevant existing tests and review the latest build check. Do not perform real SAP writes to verify this change.

## Scope boundaries

No new weight formula, required-field rule, SAP middleware change, permission change or invoice-total change. Live SAP acceptance remains a deployment check against the configured service.

## Technical details

Use the existing shared receipt layout, weight classifier, header-binding helpers and explicit GateHeader payload builder. Keep SAP property spelling exact: TareWeight and VendorGstNo. Preserve the configured service boundary and the existing global connection handling.
