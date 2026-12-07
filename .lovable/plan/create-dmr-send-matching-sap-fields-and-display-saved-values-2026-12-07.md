# Create DMR: send matching SAP fields and display saved values

## Confirmed from your uploads
- The logged Create DMR request sends only eight header properties and nine item properties. SAP successfully creates Gate ID **2007260066**.
- Its Create response and the uploaded All DMR response include additional properties such as `InvoiceNo`, `TransportType`, `Lrno`, dates, weights and amounts. The omitted fields in the Create response are blank, null or zero.
- The current Create payload helper excludes these additional fields. Change and Display already use an alias-aware saved-header mapping.
- A property appearing in a response does **not** alone prove SAP allows it in a create request; writable fields must be checked before sending them.

## Changes
1. **Map entered values to SAP's actual keys.** Extend the existing Create DMR payload helper with explicitly supported header/item mappings, rather than sending the entire response object. Examples:
   - `invoice_no` → `InvoiceNo`; `invoice_date` → `InvoiceDate`
   - `mode_of_transport` → `TransportType`; `transporter_name` → `TransporterName`
   - `lr_no` → `Lrno`; `lr_date` → `LrDate`
   - Vehicle report/release dates and times, E-way bill, received details and unloading location → their corresponding returned SAP keys.
   - `sgst`, `cgst`, `igst`, `freight`, `other_charges` → `SgstAmount`, `CgstAmount`, `IgstAmount`, `FreightCharges`, `OtherCharges`.
2. **Check SAP create support.** Use the configured service metadata or available request contract to confirm writable properties, types and null handling. Include document weights and calculated totals only where supported; do not invent mappings for GST, rates or other fields absent from the provided SAP schema. If support cannot be confirmed, report that limitation instead of blindly posting.
3. **Preserve values correctly.** Keep identifiers as strings, numeric zero as zero, decimal quantities intact, dates in SAP format and date/time properties separate. Exclude generated Gate IDs, audit timestamps, SAP messages, status and app-only receipt/approval data. Keep unmapped fields out of the request.
4. **Show what SAP actually saved.** After a successful creation, refresh the existing All DMR reader and verify the returned record opens in Change and Display with the matching header and item values. Never substitute unsaved form values for SAP-returned values.

## Verification
- Add focused payload tests for the mappings, zero/decimal handling, generated-field exclusion and unsupported fields.
- Test Create → returned record → All DMR → Change/Display with intercepted SAP requests, including invoice number, ROAD transport, LR details, dates, weights and amounts.
- Run relevant tests and the regression suite. Do not create or edit live SAP records during automated checks; live SAP persistence remains unconfirmed until an explicitly agreed real submission.

## Scope and compatibility
- Reuse the existing Create DMR endpoint, middleware, Basic Auth, CSRF handling, PO/OCR integrations and saved configuration.
- Do not change GRN/material-document posting, cancellation, SES, approvals, deployment or database schema.
- Expected files: `src/lib/gateCreatePayload.ts`, `src/pages/DMRNew.tsx`, focused payload/form/display tests, and only directly necessary shared mapping helpers. Record the exact changed files and test results in chat; no separate document.
