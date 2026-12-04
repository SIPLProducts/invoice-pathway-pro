# M4 — Receipt worklist

Use the existing All DMR list as the central receipt worklist. SAP stays the source of truth for receipts and status; the app adds only the receipt type and a history record. No SAP endpoint, payload, authentication or existing table changes.

## What users get

1. **Type column and filters** on the All DMR list
   - New "Type" column: DMR, DSR or DER for receipts saved from M4 onward; older receipts show "Unknown".
   - Filters above the table: Type (All / DMR / DSR / DER / Unknown) and SAP status (All / Open / GR Posted / SES Posted / Cancelled). They combine with the existing search, and Excel export follows the filtered list.
2. **Editing controls by SAP status**
   - Header and item Edit stay available for open receipts.
   - Edit is hidden for GR Posted, SES Posted and Cancelled receipts, with a short "Locked — posted in SAP" note, so posted receipts can't be changed by mistake.
3. **Status lifecycle (SAP only)**
   - Status comes from SAP's gate status as today: Open → GR Posted or SES Posted → Cancelled. No draft or approval steps.
   - After header/item saves, GRN post/cancel and SES post, the list already reloads from SAP; this stays as it is.
4. **Document history**
   - A "History" action on each row opens a panel listing what happened in the app: created (with type), header updated (which fields), items updated (which lines), GRN posted/cancelled (material document), SES posted, each with user and time.
   - The panel also shows the current SAP status. Receipts from before M4 show "No app history recorded before this update".
   - Recording history never blocks or changes an SAP action; if recording fails, the SAP result still stands and a small warning appears.

## Technical details

- New tables (migration with grants and row-level security):
  - `receipt_records`: `gate_id` (unique), `receipt_type` (DMR/DSR/DER), `created_by`, timestamps. Read: users with DMR view; insert: DMR create.
  - `receipt_events`: `gate_id`, `event`, `summary` (jsonb of changed field names/lines and returned document numbers only — no full payloads or credentials), `user_id`, `created_at`. Read: DMR view; insert: own user only; no update or delete.
- New pure helper `src/lib/receiptWorklist.ts`: type lookup with Unknown fallback, type/status filtering, edit eligibility from SAP status (reusing `dmrRowStatusTone`), event labels.
- New `src/lib/receiptHistory.ts`: fire-and-forget record functions called after successful SAP responses in `DMRNew.tsx` (create), `EditHeaderDialog.tsx` (header), the item batch save, `GRNCreate.tsx` (post/cancel) and `SESCreate.tsx` (post).
- `SapGateEntries.tsx`: load types for loaded Gate IDs, add Type column and filters, gate Edit by eligibility, add History panel component. `SapLiveTable` gets only an optional row-filter callback so other tables are unaffected.
- `DMRDetail.tsx` sample timeline is left untouched (not part of the live flow).
- Tests: helper tests for Unknown fallback, combined filters, edit lock per status and event summaries; a component test that a failed history write does not affect the SAP success path. Browser check of filters, lock and history with intercepted SAP reads and no live SAP writes.
