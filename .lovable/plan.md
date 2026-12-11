# Map DMR to GRN and DSR to SES

## What you will see

- **DMR approval popup:** only the GRN posting workflow and the existing **Cancellation → Cancel GRN in SAP** workflow. SES posting controls will not appear for DMR.
- **DSR approval popup:** only the SES posting workflow, including the shared Performance Date and configured manual/automatic posting. GRN controls will not appear for DSR.
- **DSR Cancellation tab:** a clear message that SES cancellation is not available yet. There will be no Cancel SES button and no cancellation request. The DSR remains approved.
- **Approval Hierarchy settings:** DMR offers only Manual or GRN; DSR offers only Manual or SES. Existing posting modes remain configurable.
- Existing approval history, posting history, saved SAP document references, plant/role checks, and popup-close behavior remain unchanged.

## Safety and compatibility

- Enforce the DMR → GRN and DSR → SES mapping on the server as well as in the screen, so an old setting or direct request cannot trigger the wrong posting.
- Existing mismatched settings or posting records remain as history/configuration data; do not delete them, but do not let them authorize a new mismatched SAP write.
- Keep the exact GRN and SES posting payload contracts unchanged.
- Do not add an SES cancellation API, database workflow, or button now. It can be added later when SAP supplies its action and request contract.
- Leave DER behavior and unrelated screens unchanged.
- No live SAP posting or cancellation will be performed during verification.

## Technical changes

1. Add a shared receipt-type/posting-target rule for DMR and DSR and use it in approval posting, automatic-target selection, the approval popup, and hierarchy settings.
2. Add one incremental database migration that:
   - filters mismatched DMR/DSR targets when posting settings are read;
   - rejects mismatched DMR/DSR targets when settings are saved;
   - blocks mismatched preparation, manual posting, and automatic posting in the existing posting command without deleting historical rows.
3. Update the approval popup so each receipt type renders only its relevant posting jobs and cancellation content. DSR gets an informational Cancellation tab; DMR retains the verified GRN cancellation flow.
4. Add focused frontend and database tests for DMR, DSR, manual/automatic settings, blocked cross-type writes, unchanged history, and the absence of SES cancellation requests.
5. Verify both popup variants on desktop and mobile with intercepted SAP requests, then update the backend deployment package and rollout notes.

Expected main files: `src/lib/approvalSapPosting.ts`, `src/lib/approvalPostingConfig.ts`, `src/components/ReceiptPostingPanel.tsx`, `src/pages/admin/ApprovalHierarchyTab.tsx`, focused tests, one new incremental migration, and deployment documentation/package copies.
