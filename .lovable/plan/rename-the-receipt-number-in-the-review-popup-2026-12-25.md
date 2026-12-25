# Rename the receipt number in the review popup

## Change
- Rename **DMR No** to **DR ID** in the review popup’s SAP posting status details, including both GRN and SES status displays.
- Keep the receipt number, other screens, approval actions, attachments and SAP requests unchanged.

## Technical approach
- Apply the label override at the review posting-status presentation boundary; preserve the shared result helper’s labels for unrelated consumers.

## Verification
- Open the review popup and confirm the status details show **DR ID** with the same receipt number.
- Check the existing focused tests and frontend checks.
