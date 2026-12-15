# Delete approval hierarchy and open manual posting

## What changes
- Delete hierarchy permanently removes only the selected plant/type hierarchy and its associated SAP posting settings, after confirmation.
- Pending approvals and active/unconfirmed posting or cancellation attempts prevent deletion. Existing receipts, decisions and posting history are preserved.
- With no hierarchy, the All DMR approval dialog explains which plant/type is not configured. Eligible unsubmitted DMRs can open Create GRN; DSRs can open Service Entry with the receipt selected. Opening never posts; the operator reviews and explicitly clicks Post.
- Saved Automatic-only configurations, existing approval rounds, plant permissions, SAP duplicate checks and uncertainty locks remain enforced.

## Quality / Production files and order
1. Back up the target database. Verify all prerequisite migrations through `0037_independent_posting_routes.sql`; apply missing ones in canonical order, never rerun the baseline.
2. Verify `deployment/Backend/SHA256SUMS` using `sha256sum -c SHA256SUMS` from the Backend folder.
3. Apply `deployment/Backend/migrations/incremental/0038_delete_approval_hierarchy.sql` once to the existing backend. This adds the authorized delete operation; it does not delete any hierarchy by itself.
4. Build the matching frontend on the deployment workstation and copy its `dist/` contents to the existing Nginx web root using the site's usual process.
5. No middleware or edge function change is required for this request. Keep the function update from the preceding independent-posting-routes upgrade installed.
6. Verify deletion on an authorized test plant/type, refresh and confirm the levels stay absent. Confirm another plant/type is untouched. Verify All DMR's manual shortcut selects the same non-posted receipt without writing to SAP until Post is clicked.

## Frontend source files
- `src/pages/admin/ApprovalHierarchyTab.tsx`
- `src/components/ReceiptApprovalPanel.tsx`
- `src/components/MissingApprovalHierarchyNotice.tsx`
- `src/lib/missingHierarchyPosting.ts`
- `src/pages/GRNCreate.tsx`
- `src/pages/SESCreate.tsx`
- `src/hooks/useSesGateSelection.ts`
- Generated `src/integrations/supabase/types.ts`

Automated validation uses isolated PostgreSQL and controlled signed-in browser responses, not live SAP posting. Installation and live Quality/Production acceptance require the operator's server access.