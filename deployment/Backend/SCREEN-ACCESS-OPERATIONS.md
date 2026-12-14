# Screen Access: Quality and Production

Checked Access enables every supported operation on that screen. Unchecked Access blocks those operations. It does not grant another screen, another user's private staging, unassigned plants, direct history mutation or bypass of selected approvers and posting reservations. RLS remains enabled.

## Rollout

1. Back up the target database. Verify existing migration prerequisites through 0031; apply only missing prerequisites through the existing reviewed procedure.
2. Apply `migrations/incremental/0032_normalize_screen_access_operations.sql` to Quality first. It normalizes existing permission rows without checking any new screen, and normalizes future permission inserts/updates. The migration is repeatable and reloads the API schema cache.
3. Deploy the updated frontend using the target's existing environment settings. Changed runtime files: `src/lib/dmrAttachments.ts` and `src/hooks/useDmrAttachment.ts`. No middleware or function changes; no new public ports or storage stack.
4. Sign in as a dedicated test user with Create DMR Access. Verify screen access, unchecked screens, and attachment-only retry against a controlled response. Repeat the same reviewed migration/frontend rollout on Production after Quality verification.

## Current pending attachment

The supplied screenshot confirms AAKASH has `dmr_create` view/create flags already true. It does not establish why receipt 2007260138's invoice link failed. Do not claim the permission migration repairs that failure without its actual response.

`src/hooks/useDmrAttachment.ts` previously discarded plain-object API errors. It now shows their message and code in the existing information popover across DMR/DSR/DER. Click Retry attachment and inspect the failed `receipt_records` or `finalize_dmr_invoice_attachment` response; this retries bookkeeping only, never SAP creation.

Verify the target definition of `has_permission` matches 0027, the finalization function matches 0031, the receipt has the actual uploader/creator and matching type, and the staged storage object has the verified size/MIME metadata. Keep the bucket private. Fix only the failing verified prerequisite.

Do not use name- or filename-based SQL to assign ownership, overwrite receipt type, or link attachments. The earlier suggested broad recovery SQL is unsafe: multiple users/files can match. Use the signed-in uploader's exact pending attachment ID and the existing authorized finalization function after fixing the underlying error.

The workspace cannot deploy to the separate Quality/Production servers. Their operator must apply this package and return the exact failed response if the pending attachment remains.