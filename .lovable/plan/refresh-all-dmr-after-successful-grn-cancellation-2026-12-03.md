# Refresh All DMR after successful GRN cancellation

## Current behavior
Successful GRN cancellation clears the entered fields, but does not call the All DMR reader again. Successful GRN posting already restores the default tabs and scroll position and refreshes that reader.

## Changes
- After SAP confirms **GRN cancelled**, immediately return the screen to fresh: clear Gate selection, PO search, header, items and validation; restore default tabs and scroll position.
- Call the configured **All DMR / Get DMR List API** again through the existing reader so Gate selection uses the updated SAP data and status.
- Share the successful reset-and-refresh action between posting and cancellation to keep their behavior consistent without repeating code.
- Keep the cancellation confirmation and success message. Do not open a posting receipt after cancellation.
- Failed cancellation or choosing No must retain entered data and must not trigger this refresh. A failed read after successful cancellation must not restore the cancelled form or send another cancellation.
- Preserve saved API settings, request payloads and existing posting receipts; no browser reload or middleware changes.

## Verification
- Extend the existing GRN reset tests to cover successful cancellation, one reader refresh, fresh fields/tabs/scroll, no receipt, and failure/No retention.
- Verify the signed-in desktop and phone cancellation flow with intercepted SAP responses, including selecting the Gate again to read its updated status.
- Run focused GRN tests and check preview health; no live SAP writes during verification.

## Technical scope
Update `GRNCreate.tsx` and its existing reset tests, plus the task roadmap and relevant shared-reset architecture note.
