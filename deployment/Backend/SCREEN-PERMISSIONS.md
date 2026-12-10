# Independent screen permissions: Quality and Production rollout

## Result
Each module has its own card. Every screen has a separate Access checkbox. All DMR, Create DMR, Change DMR, Display DMR, GRN screens, Create SES, SAP settings/monitor and administration tabs can be allowed independently. Only Approvals has Approve / Reject DMR.

The update copies each existing role's previous page-entry access into missing screen permissions. It does not reset existing roles, assign approvers, alter SAP requests or change middleware configuration. Reapplying the migrations preserves customized new-screen choices. Permissions from multiple active roles remain additive for the same screen.

## Required update
Back up the actual environment database. Verify its installed migrations through **0025**; apply only missing prerequisites in numeric order, not the entire baseline again.

Apply these matching incremental files, in order:
1. `migrations/incremental/0026_independent_screen_permissions.sql`
2. `migrations/incremental/0027_screen_permission_role_union.sql`

Example from the repository's `deployment/Backend` directory, replacing the container name with the inspected environment's existing database container:

```bash
docker exec -i ACTUAL_DMR_DB_CONTAINER psql -v ON_ERROR_STOP=1 -U postgres -d postgres < migrations/incremental/0026_independent_screen_permissions.sql
docker exec -i ACTUAL_DMR_DB_CONTAINER psql -v ON_ERROR_STOP=1 -U postgres -d postgres < migrations/incremental/0027_screen_permission_role_union.sql
```

Deploy the updated `register-existing-dmrs` and `verify-grn-cancellation` function directories through the existing environment's function runner. Keep their `_shared` dependencies available. Preserve the runner entrypoint, compose configuration, secrets and data volumes; restart only the existing DMR function-runner service after copying.

Deploy the matching frontend at the same time as these changes. Use the environment's existing build/deployment procedure, retaining its frontend environment values and public backend address. Do not copy Cloud credentials, replace `.env` files or rebuild using another environment's settings.

**No SAP middleware, Nginx, TLS, API endpoint or storage-bucket changes are required.**

## Application files
- `src/lib/screenAccess.ts`: independent screen identities, action scopes and navigation matching.
- `src/lib/permissionMatrix.ts`: module grouping and per-screen checkbox behavior.
- `src/lib/auth.tsx`: leaf-screen access and legacy workflow permission aggregation without a broad fallback.
- `src/App.tsx`, `src/components/AppShell.tsx`: matching page/menu guards and administration links.
- `src/pages/Admin.tsx`, `src/pages/admin/PermissionsTab.tsx`, `src/pages/admin/ApprovalHierarchyTab.tsx`: separate administration tabs, module cards and authorized saves.
- `src/pages/DMRNew.tsx`, `src/pages/DMRUpdate.tsx`, `src/pages/SapGateEntries.tsx`: screen-specific save/edit/display controls.
- `src/pages/GRNCreate.tsx`, `src/pages/SESCreate.tsx`, `src/components/ReceiptPostingPanel.tsx`: target-specific posting permission; final-approver automatic authorization is retained.
- `src/pages/SAPSettings.tsx`, `src/pages/SAPApiEdit.tsx`, `src/components/AddApiDialog.tsx`: authorized settings actions.
- `src/components/GrnCancellationButton.tsx`, `src/components/PostedGrnCancelButton.tsx`: Create GRN-specific cancellation controls.
- Updated generated database types, focused permission/form/handler tests and the two canonical SQL migrations accompany these files.

The packaged SQL/function files are generated from canonical sources. Verify `SHA256SUMS` before deployment.

## Safe acceptance check
Use a dedicated test role and user, not an existing working operator's role:
- Open Screen Permissions, choose the test role and confirm cards contain individual screen rows.
- Enable All DMR; disable Create DMR, Change DMR and Display DMR; Save permissions and reload.
- Sign in as the test user: All DMR is available, while the disabled screens are absent from the menu and blocked at their direct addresses.
- Repeat with Create GRN versus Create SES, API Settings versus Sync Monitor, and Roles versus Approval Hierarchies.
- Verify Screen Permissions without Edit is read-only; users without its Access cannot open the tab.
- Confirm module Select all has a mixed state for partial choices and affects only that module.
- Inspect existing approver matrices and settings without approving, posting, cancelling or registering real DMRs.

Offline checks from the repository root:

```bash
python3 deployment/test_deployment.py
python3 deployment/test_screen_access_sql.py
```

The SQL test requires local PostgreSQL binaries and a Unix `nobody` account with permission to run a disposable socket-only server; it never uses the connected application database. The app's focused tests and signed-in browser checks also verify saving/reloading independent grants, direct-address denial, mobile layout and unchanged approval/posting preparation rules without live SAP writes.
