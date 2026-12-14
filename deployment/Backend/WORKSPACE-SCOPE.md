# Plant and Role workspace selection

## Admin multi-plant navbar and Dashboard spacing

- With active **Admin** or **Sharvi Admin**, Plant uses checkbox selection with Select all and Unselect all. Options are active assigned plants where that role applies; selections start with the existing plant.
- The active role must apply to every checked plant. Other roles remain single-plant; role grants are never combined. Empty selection returns no operational data and blocks receipt actions.
- Dashboard, All DMR, All Mat Doc and approval worklists combine checked plants. Material documents without Plant retain their Gate ID prefix scope. Counts and exports stay scoped; stale reads and record windows reset when the set changes.
- Create DMR/DSR/DER uses one explicit receipt Plant from the selected set. PO/OCR and header/item plant consistency remain required; SAP endpoints, bodies and server authorization are unchanged.
- Dashboard alone uses exactly 4px outer left/right spacing. Other screens and internal chart/table spacing are unchanged.
- Frontend-only rollout: use the existing reproducible build/copy process for Quality, verify, then Production. No migrations, middleware, function deployment, secret or permission changes are needed.
- Verification: 283 tests across 25 files passed. Signed-in intercepted desktop 951×495 and mobile 390×844 checks verified both admin roles, combined counts, select/unselect, ordinary-role fallback, All DMR and All Mat Doc readback, Create DMR Plant selection, declined unsaved-change confirmation, and exact Dashboard spacing. No live SAP writes or runtime errors. Remote rollout still requires the operator.
- Two obsolete posting tests were updated to enforce the existing DMR→GRN-only rule; no posting behavior changed.

### Exact files for this update

- `AGENTS.md`
- `src/lib/AGENTS.md`
- `roadmap.md`
- `deployment/Backend/WORKSPACE-SCOPE.md`
- `src/components/AppShell.tsx`
- `src/components/WorkspaceSelectors.tsx`
- `src/components/ReceiptApprovalPanel.tsx`
- `src/hooks/useDashboardData.ts`
- `src/hooks/useDashboardData.test.tsx`
- `src/lib/auth.tsx`
- `src/lib/authScope.test.tsx`
- `src/lib/userScope.ts`
- `src/lib/multiPlantScope.test.ts`
- `src/lib/materialDocuments.ts`
- `src/lib/sapConfiguredRead.ts`
- `src/lib/receiptApprovals.ts`
- `src/lib/receiptGrnCancellation.ts`
- `src/lib/receiptGrnCancellation.test.ts`
- `src/pages/Dashboard.tsx`
- `src/pages/SapGateEntries.tsx`
- `src/pages/Approvals.tsx`
- `src/pages/DMRNew.tsx`
- `src/pages/OCRCapture.tsx`
- `src/test/receiptPostingRefresh.test.tsx`

The approved plan is archived under `.lovable/plan/`; it is documentation, not a server installation file.

## Quality and Production deployment

This update changes the frontend only. No database migration, middleware replacement, backend-function deployment, secret change or permission grant is required.

1. Deploy all source changes listed below to Quality first.
2. Keep the existing environment files, public backend URL, middleware settings and installed dependency versions unchanged.
3. Use the existing reproducible frontend build procedure, then copy the resulting built files to Quality’s existing web root.
4. Verify an active test user with two assigned plants and different roles. Plant must offer only active assignments; Role must offer only applicable plant/global assignments. Verify menu changes, plant-only DMR rows, exports and an out-of-plant record address.
5. Repeat the same frontend build/copy procedure for Production after Quality passes. Reopen the app with a fresh page load to replace cached frontend files.

## Behaviour and safety boundaries

- Plant and Role appear beside Full Screen; the top-bar search is removed.
- The selected role’s saved permissions control menus and direct screen access, without combining another role’s grants. Existing assigned master-role authorization remains unchanged.
- Operational SAP and approval data is filtered to the selected plant before display/counts/export. Configured services, pagination and exact SAP identifiers remain unchanged.
- Complete invoice-duplicate validation and administration plant discovery remain unfiltered; they are not converted into worklist reads.
- Scope changes clear record windows and cancel pending operational reads. Unsaved entry/header/item/comment edits need confirmation; in-flight posting, approval or editing blocks switching.
- PO/OCR plant mismatches are blocked rather than silently changing SAP values. Existing approval-assignment and posting-lock checks remain in force.
- This is an application workspace filter, not a new server-side security boundary. Existing server authorization and storage policies are preserved; no browser choice grants permissions. Direct SAP middleware reads still use the existing deployment’s authentication/authorization.
- Dashboard, GRN register and Document Vault currently contain legacy sample records without verified plant identities. Such records and their unsupported totals are excluded from a selected workspace, rather than being assigned an invented plant. This update does not connect those sample views to a new live data source. SAP Tracker’s existing plant-tagged rows remain filterable. Real DMR attachments remain available through All DMR History.

## Verification

- 280 tests across 25 affected test files passed.
- Focused tests cover separate role grants, eligible plant-role pairs, removed assignments, complete paginated reads, unchanged validation reads, stale scopes, mixed-plant exclusion, unchanged SAP values and out-of-plant edit blocking.
- Signed-in browser checks use a temporary test user and simulated SAP/configuration records, without live SAP writes or real role/plant assignment changes. They verify two-plant switching, role-menu changes, out-of-plant record exclusion, Excel contents, cancellation of a scope change preserving edits, and desktop/phone layouts.
- Remote Quality/Production deployment is an operator action; this sandbox has no access to those servers.

## Exact changed source, test and documentation files

- `AGENTS.md`
- `deployment/Backend/WORKSPACE-SCOPE.md`
- `roadmap.md`
- `src/components/AppShell.tsx`
- `src/components/EditHeaderDialog.tsx`
- `src/components/EditableItemsTable.tsx`
- `src/components/ReceiptApprovalPanel.tsx`
- `src/components/ReceiptPostingPanel.tsx`
- `src/components/WorkspaceSelectors.tsx`
- `src/hooks/useAllPoList.test.ts`
- `src/hooks/useAllPoList.ts`
- `src/hooks/useGrnPoSearch.test.ts`
- `src/hooks/useGrnPoSearch.ts`
- `src/hooks/useMaterialDocuments.ts`
- `src/hooks/useSapItemUpdate.ts`
- `src/hooks/useSapItemsBatch.ts`
- `src/hooks/useSapProxy.ts`
- `src/hooks/useSapUpdate.ts`
- `src/hooks/useSapUpdateScope.test.tsx`
- `src/hooks/useSesGateSelection.ts`
- `src/lib/auth.tsx`
- `src/lib/authScope.test.tsx`
- `src/lib/receiptApprovals.ts`
- `src/lib/sapConfiguredRead.test.ts`
- `src/lib/sapConfiguredRead.ts`
- `src/lib/userScope.test.ts`
- `src/lib/userScope.ts`
- `src/lib/workspaceEdits.ts`
- `src/pages/Approvals.tsx`
- `src/pages/DMRNew.tsx`
- `src/pages/Dashboard.tsx`
- `src/pages/Documents.tsx`
- `src/pages/GRN.tsx`
- `src/pages/GRNCreate.tsx`
- `src/pages/OCRCapture.tsx`
- `src/pages/SESCreate.tsx`
- `src/pages/SapGateEntries.tsx`
- `src/pages/Tracker.tsx`
- `src/test/grnFreshScreen.test.tsx`
- `src/test/receiptPostingRefresh.test.tsx`
- `src/test/sesGateSelection.test.tsx`
