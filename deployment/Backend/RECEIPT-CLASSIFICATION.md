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

After SAP success, failed type/history registration keeps the returned identifier and selected type in user/type-scoped browser recovery, blocks Save and tab switches, and offers Retry registration. Retry never calls SAP Create. Duplicate registrations must match the existing saved type; conflicts surface for administrator review, never overwrite known types. Attachment retry follows the same matching-type verification. Successful registration notifies open receipt views to reload classification.