# Automatic GRN posting for every configured plant

## Required behavior
- Apply to **every plant**, not only 2007, and to both **old and newly created DMRs**.
- Use the DMR approval's plant and receipt type to read the current hierarchy settings. Only **GRN + Automatic after approval** enables automatic GRN posting.
- Final approval must call the configured **Post Mat Doc Against DMR** API with actual DMR values and display only the Material Document/year returned by SAP.
- Creation date must not restrict eligibility. An older DMR approved after configuration changes must behave like a new one.
- Previously final-approved, unposted DMRs must also be checked against the current configuration when opened in Approvals. Changing settings must not silently bulk-post historical DMRs.

## Verified current behavior
The approval posting panel already reads settings by the selected approval's plant and receipt type, with no fixed plant code or DMR creation-date condition. It prepares and dispatches eligible automatic requests while that panel is open. This is not a confirmed unattended background posting service.

## Planned work
1. Audit and test final-approval preparation and dispatch across multiple plants, old/new DMRs, and Manual-to-Automatic configuration changes; correct only gaps demonstrated by those checks.
2. Ensure an eligible, previously prepared manual request can safely adopt current automatic settings before dispatch, retaining atomic duplicate protection and current approval-round authorization.
3. Keep incomplete approvals, Manual/None settings, already posted, uncertain, and in-flight requests blocked from automatic posting. Cancelled GRNs require verified cancellation and a fresh approval round.
4. Refresh approval status, All DMR, and returned Material Document details after SAP posting. Show a short blocking reason with clickable information details when posting cannot proceed.

## Technical safeguards
Reuse existing configured SAP reads, dynamic GRN request helpers, posting reservations, transport, authorization, and receipt-update notifications. Preserve SAP endpoints, payload contracts, Basic Auth, CSRF handling, and historical documents. Do not grant permissions, change real hierarchies, or automatically retry uncertain SAP writes.

## Verification
- Two or more different configured plants: old and new DMRs each trigger exactly one intercepted SAP call after final approval.
- An older DMR created under Manual but approved under Automatic posts correctly.
- An already approved, unposted DMR becomes eligible after switching to Automatic and opening Approvals; safely cover existing manual preparation.
- Non-final approval, Manual settings, duplicate attempts, uncertain outcomes, and cancelled old rounds send no automatic SAP write.
- Confirm SAP-returned document details appear without manual refresh in isolated signed-in checks. No live SAP writes or paid OCR during testing.
