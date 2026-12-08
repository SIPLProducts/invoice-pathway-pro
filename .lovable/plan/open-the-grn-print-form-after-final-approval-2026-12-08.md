# Open the GRN print form after final approval

## Requested result
When the final approver approves a DMR and automatic GRN posting succeeds, open the existing Goods Receipt Note print form directly over the Approvals screen. The approver can click **Print** or close the form without visiting All DMR.

## Confirmed current behavior
- The approval posting panel already prepares and sends the configured SAP posting request after final approval.
- Its success path displays the returned document details and a success notification, but does not open a print form.
- Create GRN and All DMR already use a shared GRN print preview and receipt builder.

## Changes
1. Capture the selected DMR header/items and the exact submitted posting values for the successful automatic GRN operation.
2. Build the existing print form using those DMR details and the actual Material Document number/year returned by SAP. Preserve submitted item prefixes, quantities, storage locations, and dates.
3. Open the form once after successful automatic posting, while keeping approval and posting status refreshes intact. Do not open it on intermediate approval, preparation alone, failed/uncertain posting, SES posting, or reopening an already-posted approval.
4. Keep printing and closing read-only. If print preparation fails, keep the successful posting status and show a short message with an information icon explaining how to use All DMR → Reprint GRN; never retry SAP posting to obtain a print form.

## Technical details
- Integrate with `ReceiptPostingPanel` and reuse `GrnReceiptPreview`, `buildGrnReceipt`, and the existing configured DMR reader.
- Use a focused pure receipt helper with concrete tests for SAP references, exact submitted item values, and print eligibility.
- Keep preview state scoped to the current DMR and successful posting attempt; ignore stale reads when the receipt changes. Ensure the print dialog remains usable above the approval dialog.
- Do not change SAP endpoints, authentication, payload contracts, approval levels, posting reservations, database rules, or hierarchy settings. This remains the existing approval-screen-driven automatic posting flow.

## Verification
- Run focused receipt and posting tests.
- Verify with a signed-in test account and intercepted SAP responses: final approval causes exactly one posting request and opens the correct print form; intermediate approval and unsuccessful posting do not.
- Check closing, printing, status refresh, and reopening without additional SAP writes, including desktop and mobile presentation.
- Check current build diagnostics. No live SAP writes or paid OCR during verification.
