# Selected-tab receipt classification

The shared SAP Create DMR API remains unchanged for DMR, DSR and DER. The selected tab determines the app receipt type and Save label. Type is not sent as a new SAP field.

## LAN diagnosis: run read-only on the affected installation

The connected preview database contains neither 2007260126 nor 2007260127. No correction has been applied to these identifiers.

```sql
SELECT gate_id, receipt_type, created_by, created_at
FROM public.receipt_records
WHERE gate_id IN ('2007260126','2007260127');

SELECT gate_id, event, summary, user_id, created_at
FROM public.receipt_events
WHERE gate_id IN ('2007260126','2007260127')
ORDER BY created_at;

SELECT gate_id, receipt_type, uploaded_by, linked_at
FROM public.dmr_invoice_attachments
WHERE gate_id IN ('2007260126','2007260127');

SELECT gate_id, receipt_type, status, round
FROM public.receipt_approvals
WHERE gate_id IN ('2007260126','2007260127');
```

Compare the receipt-record row with original creation history (`summary.type`), the selected tab at submission and the Network response for receipt registration. A DMR row with DSR creation evidence is a confirmed conflict; absent metadata is not proof of DMR. Check the deployed frontend version. Do not recreate these SAP receipts or blindly update their classification, owner, attachments or approvals. An audited correction requires verified creation evidence and review of dependent workflows first.

## Frontend rollout

Application files:
- `src/lib/receiptRegistration.ts`
- `src/hooks/useReceiptRegistration.ts`
- `src/lib/receiptHistory.ts`
- `src/lib/dmrAttachments.ts`
- `src/pages/DMRNew.tsx`

Rebuild using the existing locked dependencies and deploy the generated frontend output on Quality/Production. No middleware, function, SAP API setting or migration changes are required for these safeguards. Retain existing backend prerequisites through migration 0033; this frontend update does not repair a missing backend rollout.

After SAP success, failed type/history registration keeps the returned identifier and selected type in user/type-scoped browser recovery, blocks Save and tab switches, and offers Retry registration. Retry never calls SAP Create. Duplicate registrations must match the existing saved type; conflicts surface for review, never silently overwrite known types. Attachment retry follows the same matching-type verification. Successful registration notifies open receipt views to reload classification.

## Save confirmation and guarded type correction rollout

The screenshots show receipt 2007260128 was returned by SAP while app registration reports an existing DMR type instead of selected DSR. This proves a classification conflict, not why the LAN record was first registered as DMR. The connected database does not contain that LAN receipt; do not recreate it or bulk-relabel records.

New Save DMR/DSR/DER confirmation offers **Save** or **Discard** before invoice staging and SAP dispatch. Known validation failures block Save. After SAP success, SweetAlert shows the exact registration failure, Gate ID and selected type; recovery stays registration-only. There is no misleading post-success Discard that claims to undo SAP. A future database/network failure cannot be guaranteed away before SAP returns its new identifier.

Change DMR now loads the saved app type and offers DMR/DSR/DER with **Save type** and a confirmation's **Discard** option. The server re-reads the configured complete SAP list, verifies the exact receipt and plant, and checks Change DMR permission for that plant. SAP must be open or explicitly blank-status; missing/ambiguous status blocks correction. Existing approval, posting, cancellation or linked invoice evidence blocks reclassification. Successful correction is atomic, audited and app-only; original creator, creation event and SAP data remain untouched. Retry registration afterwards if this same receipt has pending creation bookkeeping.

Back up the database and storage; confirm prerequisites through 0033. Apply, in order, the canonical packaged incremental migrations:
- `deployment/Backend/migrations/incremental/0034_guarded_receipt_type_correction.sql`
- `deployment/Backend/migrations/incremental/0035_serialize_invoice_type_correction.sql`

Deploy `deployment/Backend/functions/dmr-plants/index.ts` through the existing function runner, preserving its configured middleware allowlist, environment and certificate trust. No middleware or SAP API setting changes. Rebuild/deploy the frontend using locked dependencies. Cloud migrations and the changed function are applied; Quality/Production/LAN rollout still requires the operator.

Exact new/changed runtime frontend files for this request:
- `src/components/ReceiptTypeCorrection.tsx` (new)
- `src/pages/DMRUpdate.tsx`
- `src/pages/DMRNew.tsx`
- `src/hooks/useReceiptRegistration.ts`
- `src/lib/receiptHistory.ts`
- `src/lib/dmrPlantCommands.ts`
- `src/lib/alerts.ts`
- `src/integrations/supabase/types.ts` (generated)

Verification files: `src/components/ReceiptTypeCorrection.test.tsx`, `src/hooks/useReceiptRegistration.test.tsx`, `src/test/receiptEntry.test.tsx`, `src/test/dmrScreenPagination.test.tsx`, `supabase/functions/dmr-plants/tests/lan-handler.test.ts`, `supabase/functions/dmr-plants/tests/mock-client.ts`, `deployment/test_receipt_type_correction_sql.py`. Generated migration journal/snapshots and `deployment/Backend/SHA256SUMS` accompany the canonical package. `roadmap.md` records completion and remaining operator dependencies.