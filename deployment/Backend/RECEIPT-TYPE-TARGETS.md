# DMR/GRN and DSR/SES approval targets

## Behavior

- DMR uses GRN posting and its existing verified cancellation flow.
- DSR uses SES posting only. Cancellation displays “SES cancellation is not available yet.” No SES cancellation is sent.
- Posting modes remain configured per plant/type. An existing mismatched target is ignored on reads and rejected on future saves and posting preparation/claim.
- Existing settings, SAP documents and historical postings are not deleted by this upgrade. Completing an already in-flight result or reviewing history is not blocked by the new target rule.
- DER, approval roles, exact SAP payloads and popup close behavior are unchanged.

## Quality and Production rollout

1. Back up the existing database and frontend deployment using your established process.
2. Apply `migrations/incremental/0030_receipt_type_posting_targets.sql` to the existing backend database with the same migration procedure used for 0028/0029. Do not recreate database volumes. Earlier migrations must already be applied.
3. Build the updated frontend using the existing environment configuration, then deploy its output to the existing frontend directory. Do not replace saved environment files or certificates.
4. No middleware or function changes are needed for this update. Existing GRN cancellation still requires the earlier 0028/0029 upgrade and its functions.
5. Review each plant's Approval Hierarchy settings: DMR offers Manual/GRN; DSR offers Manual/SES. Keep the intended existing modes. A mismatched historical setting is not automatically converted into a new posting target.

## Read-only acceptance checks

- Open an approved DMR: GRN status and Cancellation → Cancel GRN in SAP remain available to the authorized actor; SES controls are absent.
- Open an approved DSR: SES status is visible; GRN controls are absent; Cancellation has the unavailable message and no cancel button.
- History remains accessible; switching tabs, refreshing and closing do not send SAP writes.
- Neither popup closes automatically.

## Files

Frontend: `src/lib/receiptPostingTarget.ts`, `src/lib/approvalSapPosting.ts`, `src/lib/approvalPostingConfig.ts`, `src/components/ReceiptPostingPanel.tsx`, `src/components/ReceiptApprovalPanel.tsx`, `src/pages/admin/ApprovalHierarchyTab.tsx`.

Database: canonical `drizzle/migrations/0030_receipt_type_posting_targets.sql` and packaged `deployment/Backend/migrations/incremental/0030_receipt_type_posting_targets.sql`. Generated migration metadata and client types accompany it.

Tests: `src/lib/receiptPostingTarget.test.ts`, `src/lib/approvalSapPosting.test.ts`, `src/lib/approvalPostingConfig.test.ts`, `src/test/postingPopupLifecycle.test.tsx`, `deployment/test_receipt_posting_targets_sql.py`.

Documentation/package: this file, `src/lib/AGENTS.md`, `roadmap.md`, and `deployment/Backend/SHA256SUMS`.

## Verification

Frontend tests cover manual and automatic DSR/SES, DMR/GRN print lifecycle, target filtering, rejected settings and unchanged contracts. Disposable PostgreSQL tests exercise the migration against the existing posting/settings functions. Signed-in intercepted browser checks cover both receipt types at desktop and phone sizes. No live SAP writes or Quality/Production rollout were performed.
