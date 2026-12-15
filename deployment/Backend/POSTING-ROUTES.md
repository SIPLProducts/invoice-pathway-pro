# Independent Manual / Automatic posting

## Behavior
For each plant and receipt type, both choices are editable and saved separately.
- DMR uses GRN; DSR uses SES. DER retains its existing supported targets.
- Manual only: manual posting without submission; no automatic posting after approval.
- Automatic only: manual posting is blocked; final approval is required for automatic posting.
- Both: either route; receipts already submitted must complete their current approval round.
- At least one choice per displayed target is required.

Existing Automatic settings become Both on upgrade; existing Manual settings remain Manual-only. Posted records and receipt history are not changed. Settings changes never start SAP posting. Unconfirmed attempts remain locked.

## Quality / Production rollout
1. Back up the target database and check migration history and schema. Confirm all prerequisites through 0036; apply only missing migrations in their canonical order, not the original baseline again.
2. Verify `deployment/Backend/SHA256SUMS` with `sha256sum -c SHA256SUMS`.
3. Apply `migrations/incremental/0037_independent_posting_routes.sql` once to the existing backend database. It adds the independent flags and updates the authorized settings and posting commands.
4. Copy the packaged `functions/dmr-plants/index.ts` into the existing function deployment, retaining the packaged `_shared` dependencies. Recreate only the existing functions container using the installation's existing Compose configuration. Preserve middleware allowlist, trusted TLS bundle, credentials and volumes; do not replace compose or environment files.
5. Deploy the matching frontend. A frontend-only rollout cannot enforce these choices on an older backend.
6. Reopen Approval Hierarchies, select the plant/type, save Automatic-only and reload. Verify Manual stays unchecked. Test a non-posted receipt in Create GRN / Service Entry: manual Post must be blocked with the approval guidance. Restore the intended settings after the check.
7. Verify automatic posting on an authorized test receipt after final approval, using the site's SAP test environment. Do not replay a posted, cancelled or unconfirmed receipt to test this upgrade.

## Exact source changes
- `src/pages/admin/ApprovalHierarchyTab.tsx`
- `src/lib/approvalPostingConfig.ts`, `approvalSapPosting.ts`, `dmrPlantCommands.ts`, `sapPostingTransport.ts`
- Generated `src/integrations/supabase/types.ts`
- `supabase/functions/dmr-plants/index.ts`
- Canonical `drizzle/migrations/0037_independent_posting_routes.sql`

The server derives unsubmitted receipts' plant through the configured read-only SAP reader and binds it to the signed-in user before preparation/claim. Manual access, final-approver eligibility, current approval round, receipt type, active plant and duplicate-posting protections remain server checks. Neither SAP request fields nor middleware write routing changed.

Validation uses isolated SQL and controlled browser/handler responses; no live SAP posting was performed. Installation on the LAN servers requires the operator's access.
