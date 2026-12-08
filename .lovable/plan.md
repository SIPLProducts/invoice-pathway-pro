# Automatic SAP posting for every plant and receipt type

## Required behavior
- Apply to **every plant**, not only 2007, and to both **old and newly created receipts: DMR, DSR, and DER**.
- Use each receipt approval's plant and receipt type to read the current hierarchy settings. **Automatic after approval** enables the configured **GRN or SES** action; Manual or None must not auto-post. Do not hardcode a receipt-type-to-action mapping.
- Final approval must call the configured **Post Mat Doc Against DMR** API for GRN, or the existing configured **Post Service Entry Sheet Against DMR** API for SES. Display only the document identifiers returned by SAP, never generated numbers.
- Creation date must not restrict eligibility. An older receipt approved after configuration changes must behave like a new one.
- Previously final-approved, unposted receipts must also be checked against the current configuration when opened in Approvals. Changing settings must not silently bulk-post historical receipts.

## Verified current behavior
The approval posting panel already reads settings by the selected approval's plant and receipt type, with no fixed plant code or DMR creation-date condition. It prepares and dispatches eligible automatic requests while that panel is open. Its automatic preparation currently builds GRN requests only, whereas dispatch supports prepared GRN/SES requests. This is not a confirmed unattended background posting service.

## Planned work
1. Audit and test final-approval preparation and dispatch across multiple plants, all three receipt types, old/new receipts, both posting targets, and Manual-to-Automatic configuration changes; correct only gaps demonstrated by those checks.
2. Extend automatic preparation to the configured SES target using its existing exact contract: current local PostingDate and a user-selected shared PerformanceDate. Preserve that date before final approval; if missing, block with clear information instead of inventing it. Keep GRN values derived from the actual DMR, including its Received Date as PostingDate.
3. Ensure an eligible, previously prepared manual request can safely adopt current automatic settings before dispatch, retaining atomic duplicate protection and current approval-round authorization.
4. Keep incomplete approvals, Manual/None settings, already posted, uncertain, and in-flight requests blocked from automatic posting. Cancelled GRNs require verified cancellation and a fresh approval round.
5. Refresh approval status, All DMR, and returned GRN/SES document details after SAP posting. Show a short blocking reason with clickable information details when posting cannot proceed.

## Technical safeguards
Reuse existing configured SAP reads, dynamic GRN and SES request helpers, posting reservations, transport, authorization, and receipt-update notifications. Preserve SAP endpoints, payload contracts, Basic Auth, CSRF handling, and historical documents. Do not grant permissions, change real hierarchies, or automatically retry uncertain SAP writes.

## Verification
- Two or more different configured plants, DMR/DSR/DER receipts, and both GRN/SES targets: old and new eligible receipts each trigger exactly one intercepted configured SAP call after final approval.
- An older receipt created under Manual but approved under Automatic posts correctly.
- An already approved, unposted receipt becomes eligible after switching to Automatic and opening Approvals; safely cover existing manual preparation.
- SES requires the saved shared PerformanceDate and exactly the existing two-field payload; missing dates send no SAP write. GRN keeps its existing dynamic contract.
- Non-final approval, Manual settings, duplicate attempts, uncertain outcomes, and cancelled old rounds send no automatic SAP write.
- Confirm SAP-returned document details appear without manual refresh in isolated signed-in checks. No live SAP writes or paid OCR during testing.
