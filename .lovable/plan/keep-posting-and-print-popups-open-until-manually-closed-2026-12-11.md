# Keep posting and print popups open until manually closed

## Requested behavior
1. After a successful GRN post, show the print form above the existing approval/posting popup.
2. Keep both open through status refreshes and any remaining configured SES posting.
3. Printing must not close either popup.
4. Closing the print form closes only that form. The approval/posting popup stays open until the user explicitly closes it.
5. Outside clicks must not dismiss these popups; prevent closing the parent while the print form is open or posting is running.

## Confirmed findings
- `ReceiptApprovalPanel` renders `ReceiptPostingPanel` only while approval loading is false. Receipt-update notifications trigger loading again, temporarily removing the posting panel and its locally held print snapshot.
- `approvalGrnReceipt` currently excludes manual posting results, even when the GRN succeeded.
- `GrnReceiptPreview` already uses a separate close callback and calls `window.print()` without an automatic close. Its dialog currently also accepts ordinary dialog dismissal.

## Implementation
- Preserve the posting panel and its print snapshot across approval/status refreshes for the same DMR. Keep initial loading and error handling, and reset state when switching DMRs.
- Show the existing GRN receipt for a newly successful automatic or manual GRN posting with an actual SAP-returned Material Document number. Do not open it for SES-only results, failed/uncertain requests, preparation, or status reads.
- Coordinate the parent and print popup states so closing the print form does not dismiss the parent. Provide explicit close controls and block accidental outside-click dismissal without changing unrelated dialogs.
- Preserve the existing receipt fields, SAP request bodies, posting permissions, duplicate safeguards and independent GRN/SES outcomes. Printing and closing must never send another SAP write.

## Verification
- Update focused receipt tests for both automatic and manual success and the existing failure/SES guards.
- Add focused interaction coverage for status refresh while printing, closing the print form while the parent remains open, and explicitly closing the parent afterward.
- Exercise the sequence in the browser using controlled SAP responses, including GRN plus SES, without creating real SAP documents.

## Scope and rollout
Frontend and focused tests only; no database migration, middleware change or backend deployment is planned. Report the exact changed files for Quality and Production deployment. The earlier All Mat Doc plant-filter issue is separate and is not included in this popup-only change.
