# DMR invoice attachments: Quality and Production

This update adds All DMR’s Plant filter, places History beside Status, and saves original invoice PDFs/images privately against the returned DMR ID. The connected Lovable Cloud backend is configured. Your separate Quality/Production servers still need this update.

## Install safely

1. Back up the target database **and its persistent storage files**. Preserve existing Compose files, environment files, volumes, ports, certificates and PMS/Quality services.
2. Review the target’s migration history/schema against the packaged prerequisites through 0023. Apply only the missing prerequisites, then apply `migrations/incremental/0024_dmr_invoice_attachments.sql` and `0025_serialize_dmr_invoice_cleanup.sql` once, in that order using the existing database deployment procedure. For DSR/DER invoice support, also apply `0031_receipt_invoice_attachment_types.sql` after the target is verified through 0030. Do not replay the baseline or blindly run every migration.
3. Confirm the existing Storage service is healthy and its object files live on a persistent, backed-up volume. Database backups contain metadata, not the actual invoice bytes. Do not start a second storage stack against existing volumes.
4. Create **dmr-invoices** as a **private** bucket through the target Storage API—not SQL—with:
   - file size limit: **20971520 bytes (20 MB)**;
   - MIME types: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
5. Copy the updated frontend source to the correct environment, keeping its own `.env.production.local` and matching public backend URL/key. Run the existing reviewed frontend build/deployment procedure. Do not copy Cloud credentials into your self-hosted environment.
6. Verify `/storage/v1/` continues through the existing HTTPS Nginx gateway prefix. This update needs no SAP middleware changes, new public ports, function-runner changes, paid OCR test, or live SAP write.

### Bucket API example (on the target server only)

Use the existing stack’s private admin credential through your normal secure environment setup; never paste it into chat or frontend files. The example assumes `DMR_BACKEND_ORIGIN` and `DMR_STORAGE_ADMIN_TOKEN` are already set privately for the correct target. The project does not supply these values.

```bash
test -n "$DMR_BACKEND_ORIGIN" && test -n "$DMR_STORAGE_ADMIN_TOKEN" || exit 1
curl --fail --silent --show-error \
  "$DMR_BACKEND_ORIGIN/storage/v1/bucket" \
  -H "Authorization: Bearer $DMR_STORAGE_ADMIN_TOKEN" \
  -H "apikey: $DMR_STORAGE_ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"id":"dmr-invoices","name":"dmr-invoices","public":false,"file_size_limit":20971520,"allowed_mime_types":["application/pdf","image/jpeg","image/png","image/webp"]}'
```

If the bucket already exists, inspect it through the same API and update that bucket’s settings instead of recreating it. Never make it public to fix a permission error. Ensure any stack-wide upload limit is at least 20 MB.

## Behavior and recovery

### Screen-access viewing update

For an existing installation verified through migration 0038, back up the database and apply only `migrations/incremental/0039_invoice_screen_access.sql` using the existing deployment procedure. It allows active users with Approvals or DMR screen access to read finalized invoices without requiring an Approver role or approval-action permission. It does not grant another screen, expose private staging, change approval eligibility, or allow evidence edits/deletion.

Deploy the updated frontend `dist` as well. Change DMR and Display DMR now offer a paperclip for the exact loaded DR, using the same private attachment viewer as All DMR and Approvals. This update needs no middleware or function changes and no new bucket. Unlike the earlier icon-only update, **dist alone is not enough for this permission correction** on Quality/Production. Verify with a screen-view-only account, a user without relevant screen access and an inactive account, using the same attached DR across the screens.

- A selected invoice uploads before Save DMR, Save DSR or Save DER sends anything to SAP. Upload failure prevents that SAP attempt.
- Original OCR files are retained when moving into Create DMR and when switching among its DMR/DSR/DER tabs. The Create screen shows those originals read-only.
- After SAP success the private upload links to the exact returned ID and matching receipt type. If linking fails, **receipt saved; attachment pending** blocks another SAP save and **Retry attachment** retries only application bookkeeping. Recovery stores only attachment/receipt IDs in separate signed-in-user storage for each type.
- Files are optional. Browser drafts remain form-only; unsaved local files must be selected again after a full reload. Old invoices that were never stored cannot be recovered automatically.
- Finalized invoices are read-only evidence. Active users with DMR or Approvals screen access can view/download them through the paperclip actions using authenticated private downloads and local previews. Staged invoices are private to their uploader; only unlinked staging can be removed by that uploader.
- Retain staged-upload metadata alongside its object for recoverable incomplete saves. Administrators should review abandoned stages under their normal retention policy; do not delete them blindly or remove linked evidence. There is no automatic retention schedule in this update.

## Changed deployment and application files

- Database: `drizzle/migrations/0024_dmr_invoice_attachments.sql`, `0025_serialize_dmr_invoice_cleanup.sql`, `0031_receipt_invoice_attachment_types.sql`, generated migration metadata and application types; byte-exact copies under `deployment/Backend/migrations/incremental/`; refreshed `SHA256SUMS`.
- All DMR/table: `src/pages/SapGateEntries.tsx`, `src/components/SapLiveTable.tsx`, `src/components/DmrRowActions.tsx`, `src/hooks/useDmrPlants.ts`, `src/lib/dmrPlantFilter.ts`.
- Invoice flow: `src/pages/OCRCapture.tsx`, `src/components/OcrCaptureCard.tsx`, `src/pages/DMRNew.tsx`, `src/hooks/useDmrAttachment.ts`, `src/lib/dmrAttachments.ts`, `src/lib/dmrInvoiceFileRules.ts`, `src/components/DmrInvoiceUpload.tsx`, `src/components/DmrAttachmentsDialog.tsx`.
- Shared fields and drafts: `src/lib/dmrEntryForm.ts`, `src/lib/dmrDraft.ts`, `src/hooks/useDmrDraft.ts`.
- Tests: `src/lib/dmrPlantFilter.test.ts`, `src/lib/dmrInvoiceFileRules.test.ts`, `src/lib/dmrDraft.test.ts`, `src/lib/dmrAttachmentTransfers.test.ts`, `src/test/dmrAttachmentFlow.test.tsx`, `src/test/dmrAttachmentSubmit.test.tsx`, `src/test/dmrAttachments.sql`, `src/test/receiptEntry.test.tsx`; existing DMR form regressions updated for all receipt tabs.
- Guidance: this document, `deployment/Backend/README.md`, `src/lib/AGENTS.md`, and `roadmap.md`.

## Verification

Use a dedicated test account and a controlled SAP/OCR response for upload → returned DMR ID → linked attachment → History → exact-file download. Verify Plant plus status/search across pages, History beside Status, phone layout, failed-link retry without another SAP request, and forbidden anonymous/staged-file access. The SQL authorization test is **disposable PostgreSQL only**, not a production migration.
