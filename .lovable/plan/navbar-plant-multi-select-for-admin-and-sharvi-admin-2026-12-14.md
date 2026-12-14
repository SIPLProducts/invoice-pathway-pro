# Navbar Plant multi-select for Admin and Sharvi Admin

## Requested result
- When the active Role is **Admin** or **Sharvi Admin**, replace the navbar Plant dropdown with a checkbox multi-select.
- Show only the user's active assigned plants, with **Select all**, **Unselect all**, and a compact selected-plant summary.
- Keep the Role dropdown single-select. Other roles retain the existing single-plant dropdown.
- Keep the current navbar placement beside Full Screen and its existing appearance.
- Set Dashboard outer left and right spacing to **4px**, within the requested 3–5px range, without changing other screens or internal card/table spacing.

## Dashboard spacing
- The shared page wrapper currently applies 12px horizontal spacing, increasing to 20px on large screens. Apply a Dashboard-only 4px horizontal override while preserving vertical spacing, existing colors and charts.
- Check that the wider Dashboard still fits desktop and mobile screens without horizontal overflow.
- Record both the Plant multi-select and Dashboard spacing tasks in the project roadmap when implementation starts; source and roadmap edits remain deferred until approval.

## Behaviour
1. Start with the current selected plant; do not silently select every plant.
2. Show combined operational data for the checked plants, including Dashboard counts/charts/table, All DMR, All Mat Doc, and approval worklists. Local page filters may narrow this selection, never widen it.
3. With no plants checked, show no operational records and require a plant selection before creating or acting on a receipt; an empty selection must never mean unrestricted access.
4. Keep the active role only when its assignment applies to every selected plant. Do not combine permissions from different roles. When switching to a non-admin role, return to one eligible assigned plant.
5. Create DMR/DSR/DER still uses one explicit receipt Plant from the checked plants. PO items and OCR values must match that receipt plant; multi-selection must not allow mixed-plant receipt creation.
6. Existing receipts retain their actual plant for edits, approval, posting and cancellation. Preserve assigned-approver checks, authorization, validation and duplicate-write safeguards.
7. Preserve the existing unsaved-change confirmation and in-progress action protection when changing plants or roles. Refresh affected views and discard stale reads after a selection change.

## Technical details
- The current navbar selector and shared workspace state store one plant. Extend them with selected-plant collections and shared eligibility/membership helpers, retaining a single-plant adapter where a form requires it.
- Reuse the existing checkbox multi-select control; determine eligibility from validated assigned roles, not a username or free-text browser value. The role seed defines Admin and Sharvi Admin separately; do not automatically include Super Admin.
- Include the full selected plant set in workspace read keys. Update existing single-plant consumers together: generic SAP reads, material-document Gate-ID-prefix filtering, dashboard, approval queries, page filter choices, receipt windows, and create/OCR guards.
- Preserve same-plant header/item consistency even when both plants are selected. Keep SAP endpoints, identifiers, request bodies, pagination, storage policies and server authorization unchanged.
- Expected deployment is frontend-only; no new permission grants, migrations, provider settings or middleware changes are planned.

## Verification
- Add tests for the two eligible roles, ordinary-role single selection, assigned-plant restrictions, select/unselect all, empty selection, compatible role assignments and removed assignments.
- Test combined counts/exports, material documents without a Plant column, unrelated-plant exclusion, mixed-plant receipt rejection and stale-read cancellation.
- Verify signed-in desktop/mobile flows, selection-change confirmations, dashboard/table filtering, role switching and receipt Plant selection using intercepted SAP responses; make no live SAP writes.
- Verify Admin and Sharvi Admin can check both 2007 and 2008 when assigned, and confirm Dashboard outer spacing is 4px on each side while other pages retain their current spacing.
- Run the affected regression tests and check the preview for errors before reporting the exact changed files and rollout scope.