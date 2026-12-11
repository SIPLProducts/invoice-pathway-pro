# Approver GRN cancellation: Quality and Production update

## Result
In Receipt approval → Cancellation, an eligible Approver assigned to the approved DMR can choose **Cancel GRN in SAP** without Create GRN access. The original Material Document/year appear before confirmation. Existing GRN writers retain access. Pending SES Performance Date does not block an otherwise authorized GRN cancellation.

The server checks the active user, selected role, plant assignment, saved approval user/role pairing, approval round and original GRN snapshot. It reserves one attempt before calling the configured cancellation action. It verifies SAP reversal evidence before marking the GRN Cancelled. An uncertain attempt stays blocked until verification; Refresh and tab changes never replay cancellation. The approval popup stays open until the user closes it.

## Ordered rollout
1. Back up the environment database and verify installed prerequisites through **0027**. Apply only missing migrations, not the entire baseline again.
2. From this repository's `deployment/Backend` directory, apply these two files in order through the **actual existing DMR database container**:
   - `migrations/incremental/0028_receipt_scoped_approver_grn_cancellation.sql`
   - `migrations/incremental/0029_grn_cancellation_selected_role_access.sql`

   Use the environment's established `docker exec -i ... psql -v ON_ERROR_STOP=1 -U postgres -d postgres < FILE` procedure, replacing the container and file with the inspected environment values. Do not rerun 0028 after it is installed: it intentionally validates its predecessor definition.
3. Copy these matching runtime files into `/opt/DMR/Quality/Backend/supabase/volumes/functions/` for Quality (use the existing Production mount for Production):
   - `functions/cancel-receipt-grn/index.ts` → new `cancel-receipt-grn/index.ts`
   - `functions/verify-grn-cancellation/index.ts` → `verify-grn-cancellation/index.ts`
   - `functions/_shared/grnCancellationTarget.ts` → `_shared/grnCancellationTarget.ts`
   - `functions/_shared/verifyGrnCancellation.ts` → `_shared/verifyGrnCancellation.ts`
   Keep existing `_shared/grnCancellation.ts` and `_shared/middlewareOrigin.ts` available. Preserve `main`, runner configuration, secrets and other function directories.
4. In the existing Compose functions service, retain `DMR_MIDDLEWARE_ALLOWED_ORIGINS` containing the exact saved LAN Middleware URL origin. Confirm it is **inside the container**, not only in `.env`:
   ```bash
   cd /opt/DMR/Quality/Backend/supabase
   docker compose exec functions env | grep '^DMR_MIDDLEWARE_ALLOWED_ORIGINS='
   ```
   The functions container must reach that saved address. Do not disable TLS checks or expose additional backend ports. Existing SAP credentials remain in middleware `.env`.
5. Recreate only the existing functions service:
   ```bash
   docker compose up -d --no-deps --force-recreate functions
   ```
   Preserve any established project/file flags used by this environment. Confirm its existing runner dispatches the new `cancel-receipt-grn` folder.
6. Build/deploy the matching frontend through the existing environment's procedure (`npm run build`, copy `dist`), preserving that environment's `.env` values. No new package install, SAP middleware update, Nginx change, API rename or general permission grant is required.

## Read-only acceptance checks
- Sign in as an assigned Approver, select its plant and role, review a posted GRN, then open Cancellation: the original document/year and enabled Cancel GRN action should appear.
- The same action must be disabled for an unrelated or unselected same-role user.
- Review a GRN-posted DMR with an unfinished SES: GRN cancellation remains independent of SES date entry.
- Opening confirmation and selecting **Keep GRN** must perform no cancellation.
- A real cancellation requires the owner's explicit authorization. After confirmation, expect one request, verified reversal, and an open parent popup. Refresh must not repeat that request.
- After an uncertain result, use **Check cancellation in SAP**; do not clear reservation rows or manufacture cancellation evidence.

## Exact changed runtime files
Frontend:
- `src/components/PostedGrnCancelButton.tsx`
- `src/components/ReceiptPostingPanel.tsx`
- `src/components/GrnCancellationButton.tsx`
- `src/lib/receiptGrnCancellation.ts` (new)
- `src/lib/grnCancellation.ts`
- `src/integrations/supabase/types.ts` (automatically regenerated)

Backend:
- `supabase/functions/cancel-receipt-grn/index.ts` (new)
- `supabase/functions/_shared/grnCancellationTarget.ts` (new)
- `supabase/functions/_shared/verifyGrnCancellation.ts` (new)
- `supabase/functions/verify-grn-cancellation/index.ts`
- Matching copies of these four files under `deployment/Backend/functions/`.

Migrations:
- `drizzle/migrations/0028_receipt_scoped_approver_grn_cancellation.sql`
- `drizzle/migrations/0029_grn_cancellation_selected_role_access.sql`
- Matching copies under `deployment/Backend/migrations/incremental/`.
- Automatically managed `drizzle/migrations/meta/_journal.json`, `0028_snapshot.json`, `0029_snapshot.json`.

Tests and documentation:
- `src/test/receiptGrnCancellation.test.tsx`
- `src/lib/receiptGrnCancellation.test.ts`
- `src/lib/grnCancellationTarget.test.ts`
- `supabase/functions/cancel-receipt-grn/tests/cancellation.test.ts`
- `deployment/test_grn_cancellation_sql.py`
- `src/lib/AGENTS.md`, `roadmap.md`, archived approved plan, this guide and `deployment/Backend/SHA256SUMS`.

## Verification performed
56 focused frontend tests, 19 disposable PostgreSQL authorization/reservation tests, and 9 intercepted server-flow tests passed. Signed-in temporary-test-user browser checks at 1269×634 and 390×844 verified confirmation, one controlled cancellation, refreshed Cancelled status, retained parent popup, and denial for an unrelated role; no browser runtime errors. Function type/import checks passed; deployed functions rejected invalid sessions with 401.

No live SAP cancellation was performed. Quality's DMR 2007260107 is absent from the connected Cloud database; its real selected-role permissions and remote runner configuration could not be inspected here. Quality/Production rollout and a separately authorized real cancellation remain operator actions.

Package integrity: run `python3 deployment/scripts/package-backend.py`, then `python3 deployment/test_deployment.py` before copying. Offline authorization tests: `python3 deployment/test_grn_cancellation_sql.py` (requires complete local PostgreSQL binaries).
