# All DMR Plant filter, History placement, and invoice attachments

## Requested result
- Add a **Plant** dropdown to All DMR alongside the existing type and status filters.
- Move **History** immediately beside **Status**, keeping its three-dot actions.
- Save the invoice uploaded for a new DMR as a private attachment linked to the SAP-returned DMR ID, and make it available from that DMR’s three-dot History menu.

## Confirmed current behavior
- All DMR already has type/status filters. Its History action column is currently rendered after the data columns and Items.
- Invoice upload currently happens in OCR Invoice Capture. Only extracted form values are passed to Create DMR; the original file is not included in that handoff.
- Create DMR records application receipt metadata after SAP success. Those records and History are readable by signed-in users with DMR view permission.
- The connected backend currently has no storage buckets.

## 1. All DMR presentation
- Add **All plants** plus distinct Plant codes from the complete configured DMR plant reader. Reuse existing configured-field resolution; retain identifiers as strings.
- Combine Plant with type, status, and text search, before pagination. Excel continues to download all matching rows; selected-DMR PDF behavior stays unchanged.
- Provide loading/error/retry states without hiding existing SAP records or presenting incomplete plant choices as complete.
- Add an optional action-column position to the shared table and use it only for All DMR, placing History directly after the resolved Status column. Other screens and report layouts keep their current order.
- Preserve Display DMR, History, Submit for approval, reprint, Items, and Edit actions.

## 2. Keep the original invoice with Create DMR
- Carry the original selected file from OCR capture into Create DMR through temporary, user-scoped upload state, alongside—not inside—the extracted values or SAP request.
- Add an optional **Invoice attachment** upload control on Create DMR for manual entry, with filename, size, replace, and remove actions. OCR users see their original invoice already selected.
- Accept PDF and common safe image formats, with the existing 20 MB maximum enforced consistently in the app and storage configuration. Reject unsupported files before submission.
- Upload the selected file privately before sending a new DMR to SAP; an upload failure prevents that SAP attempt and offers retry.
- After SAP success, link the staged attachment to the exact returned DMR ID and confirmed receipt metadata. Never invent a DMR ID or send attachment metadata/file bytes to SAP.
- If SAP succeeds but attachment linking fails, clearly show **DMR saved; attachment pending**, preserve the returned ID and staged upload, and offer attachment-only retry. Never resubmit the DMR to fix an attachment problem.
- Keep attachments optional. Existing browser drafts remain form-only; after a full reload, unsaved local file selections must be reattached. Previously uploaded invoices cannot be recovered automatically if they were never stored.

## 3. Private storage and attachment records
- Create a private invoice bucket using the Storage API, and a separate attachment metadata table for filename, object path, content type, size, uploader, timestamps, and receipt link/staging state.
- Apply explicit grants, row-level policies, and indexes. Only active signed-in users with DMR create permission may stage their own uploads; only authorized receipt creators may finalize their staged attachment against their receipt.
- Match finalized attachment reads to existing DMR view access. Deny anonymous access and unrelated users’ staged-file access; do not broaden receipt or directory permissions.
- Use short-lived signed links for viewing/downloading; do not store permanent public URLs or expose credentials. Restrict removal to the uploader’s unlinked staged files, not finalized invoice evidence.
- Keep finalization idempotent so a retry cannot create duplicate attachment entries or change the linked receipt.

## 4. Three-dot History menu
- Add an **Invoice attachments** action to each DMR’s existing three-dot History menu.
- Open a read-only popup listing that DMR’s saved invoices, with filename, uploaded time, **View**, and **Download** actions.
- Provide loading, no-attachment, error, and retry states. Fetch attachment data on demand rather than adding a request for every table row.
- Keep the existing receipt History action and its events unchanged. Opening or downloading an invoice must never approve, post, cancel, or modify SAP data.

## 5. Verification and Quality/Production rollout
- Add focused tests for exact Plant filtering, combined filters across pages, file type/size validation, correct DMR linkage, duplicate-safe retries, and unchanged SAP create payloads.
- Test authorization for anonymous users, unrelated staged uploads, permitted receipt viewers, and unauthorized attachment finalization.
- Verify desktop and phone layouts, OCR-to-Create file retention, manual attachment selection, and attachment view/download.
- Exercise save/link/readback using a signed-in test user and controlled SAP/OCR responses; no live SAP writes or paid OCR tests.
- Package the additive database migration and any required server helpers with the existing deployment bundle. Document private bucket creation through the Storage API, persistent storage/backup requirements, prerequisites, and the exact files changed for Quality and Production. Preserve their existing credentials, ports, and deployment configuration.

## Technical approach
Use existing Plant helpers, shared design controls, and the native storage client. Keep file lifecycle and attachment finalization separate from SAP submission and from form-only drafts. Record the new architectural rules in the project’s existing guidance during implementation.
