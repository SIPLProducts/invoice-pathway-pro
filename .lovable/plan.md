# Show OCR invoice files on Create DMR

## Requested changes

1. **Remove manual attachment controls from Create DMR.** Remove Upload invoice, Take Photo and per-file Remove controls there. Manual Create DMR entry will not show an empty attachment section.
2. **Keep OCR originals visible.** After Extract with AI, carry every selected OCR file into Create DMR together with the extracted header and item values. When OCR files exist, show a compact read-only list with each original filename, file size and a **View** button. View opens that exact local PDF or image before the DMR is saved; no upload is needed just to preview it.
3. **Save the entered data and every OCR original.** Keep all form fields editable and preserve the existing required-field, Received Date, quantity and duplicate-invoice checks. Save DMR will stage all OCR originals before the SAP create and link every original to the exact returned DMR ID. Existing upload-failure blocking and attachment-only retry after SAP success remain unchanged; retry must never create another DMR.
4. **Retain the All DMR viewer.** Keep History three-dot menu → Invoice attachments with View and Download for all saved originals.

## Safety and limits

- Keep the recently added multi-file Upload and repeated Take Photo controls in OCR Invoice Capture unchanged.
- Do not change extracted-field mapping, SAP request payloads, approval behavior, middleware, storage permissions or database schema.
- Do not include file metadata in the SAP request or invoice bytes in browser drafts/recovery storage.
- Use temporary local preview URLs and release them when the files change or the screen closes.

## Technical details

- Replace the Create DMR uploader with a read-only OCR-file list rendered only when transferred files exist; remove its add/remove wiring from this screen while retaining the attachment staging, finalization and recovery lifecycle.
- Update Create DMR attachment tests to enter through the existing user-scoped OCR transfer rather than a manual file input. Add coverage for filenames, local View, manual-entry absence and multiple originals.

## Verification

- Test one and multiple OCR originals, filename/size display, PDF/image View, no manual upload/photo/remove controls, and no attachment section during manual entry.
- Confirm extracted values remain editable and Save DMR sends the same SAP payload, links every original to the returned DMR ID, and never reposts during attachment retry.
- Run the existing DMR, OCR and attachment regressions.
- Verify desktop and phone layouts using a test account and simulated SAP responses, without live SAP writes; check Create DMR local viewing and All DMR saved-file View/Download.
