# Multiple invoice photos and removal of the SAP validation summary

## Requested changes

1. **Remove the section in your screenshot.** Hide the entire SAP validation summary (PO, Vendor, GST and Quantity) from Create DMR. Keep the existing required-field checks, invoice-duplicate checks, Received Date limits and save-time SAP validation unchanged.
2. **Add files without replacing earlier selections.** In OCR Invoice Capture, Upload PDF / Image will accept several files at once. Take Photo will request the mobile rear camera and append each new photo to the same selection; you can reopen it repeatedly to take more photos. Where a device offers multi-select, keep every selected photo. Camera availability and whether capture opens directly remain controlled by the phone/browser; desktop users retain file selection.
3. **Show a preview with a + add control, like your reference.** Show the selected photo prominently, with a thumbnail strip below for all selected photos and PDF filenames. Place an accessible **+** control beside the thumbnails, offering **Upload PDF / Image** and **Take Photo** so you can add more without losing earlier photos. Selecting a thumbnail changes the main preview. Keep individual remove controls and page-order controls. Cancelling the camera or picker must leave existing selections untouched. Reset the picker after each selection so the same file can be selected again after removal. Use the uploaded image as a layout reference only; do not embed its personal document in the app or add a caption field.
4. **Extract one invoice from all pages.** Treat the selected files as pages of one invoice for one DMR, not separate DMR requests. Extract with AI will read the complete ordered selection together, then open Create DMR once with the combined header and line items. Keep files selected when extraction fails so you can retry.
5. **Keep every original attachment.** Carry all originals into Create DMR, show them in its Invoice attachments list, and allow additional files or individual removal before saving. Upload all selected originals before sending the DMR to SAP; link each to the same returned DMR ID. All DMR → History → Invoice attachments will continue to provide View and Download for every original file.

## Safety and limits

- Keep the existing PDF, JPEG, PNG and WebP support and 20 MB limit per original file.
- For multi-file OCR, combine pages into a temporary PDF locally and enforce the existing OCR request size limit before sending it. Explain any oversized, unreadable or password-protected document without discarding the selected files.
- Do not merge separate invoices automatically or silently drop conflicting values; retain existing low-confidence review and editable extracted fields.
- If any original upload fails, do not send the DMR to SAP. Reuse completed staged uploads on retry.
- Once SAP has saved the DMR, retry only unfinished attachment links. Persist all pending attachment identifiers with the DMR ID, preserve already linked attachments, and continue supporting previously saved single-attachment recovery data.
- No changes to SAP payloads, middleware, approval rules or storage access permissions.

## Technical details

- `OcrCaptureCard` currently holds one file, and its file picker, camera picker and drop handler read only the first selected file. Replace this with an ordered collection and explicit append/remove/reorder operations; clean up preview URLs.
- Add a focused PDF composition helper using `pdf-lib` for multiple PDFs/images, converting WebP locally when needed. Keep the existing single-file OCR request path unchanged. Send the composed document through the existing authorized OCR function without changing provider configuration or server functions.
- Extend the user-scoped in-memory transfer and `useDmrAttachment` from one file to a collection, with per-file staging and recoverable linking. Store only recovery identifiers in local storage, not file bytes.
- The existing attachment table supports multiple rows per DMR, and the attachments dialog already reads all matching rows. Reuse the private bucket, metadata table and finalization function; no new database migration is planned.
- Remove only the `ReceiptValidation` presentation from `DMRNew`; its validation result remains available to submit guards.

## Verification

- Test the + add menu, thumbnail selection, repeated camera selection, multi-file uploads, cancelled selection, removal/reselection, ordering, and supported file validation.
- Test combined PDF page count/order and a single extraction request for the complete selection; do not test AI output as deterministic.
- Test several originals linked to one DMR, upload failure before SAP, partial linking recovery after reload, and backward-compatible single-attachment recovery. Assert that attachment retry never creates a second DMR.
- Run the relevant existing DMR, OCR and attachment regressions.
- Verify desktop and phone layouts, the hidden validation summary, and the full OCR → Create DMR → History attachment flow using a test account and simulated SAP responses, without live SAP writes.
- Verify mobile camera input configuration and repeated photo appending through browser tests; actual camera launch must also be checked on a physical phone because the desktop test browser cannot prove device camera behavior.
