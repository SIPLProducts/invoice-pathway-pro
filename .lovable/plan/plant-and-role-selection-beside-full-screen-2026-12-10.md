# Plant and Role selection beside Full Screen

## Requested result
- Remove the top-bar search input.
- Add **Plant** and **Role** dropdowns beside **Enter Full Screen**.
- Show only the signed-in user’s active assigned plants and roles.
- The selected **Role** controls available menus, screens and their supported operations.
- The selected **Plant** controls the plant-related data shown within those screens; other plants remain hidden.

## Dropdown behaviour
- Show plants as **Code · Name**, using existing registered plant assignments rather than all plants discovered in SAP.
- After choosing a plant, list only the user’s roles assigned to that plant, plus applicable global roles.
- Select the first valid plant and role initially; automatically use a sole option. If no valid assignment exists, show a clear empty state without exposing other plants or roles.
- Keep the selection while navigating. Revalidate it after assignment refresh and clear it on sign-out.
- Keep both controls readable on phone and desktop without overlapping Full Screen or the account menu.

## Screen access and data
- Replace combined-role screen access in the application with the selected role’s existing saved permissions. Hide disallowed menu entries and block their direct addresses.
- If a role change makes the current screen unavailable, move to its first permitted screen.
- Apply one shared plant scope across plant-bearing screens: Dashboard, DMR/OCR, GRN, SES, Approvals, Documents, Reports and SAP Tracker, wherever those screens contain plant-related records or choices.
- Scope lists, searches, record details, counts, exports, History and attachment viewers consistently—not just the visible table page. Records outside the selected plant must not reopen through a saved address or previous selection.
- Restrict form plant choices and check PO/OCR-prefilled plants before accepting or saving data. Do not silently rewrite a SAP plant or identifier to the selected plant.
- Clear stale results, selected records and open record windows when scope changes; cancel pending reads. Ask before discarding unsaved form edits.
- Keep administration screens governed by the selected role’s permissions; global configuration is not filtered as if it were a plant-specific receipt.

## Safety and technical approach
- Extend the shared signed-in context with verified plant-role assignments, selected scope and per-role permission maps; reuse the existing screen-access helpers and navigation guards.
- Use shared pure helpers for assignment eligibility and configured plant-property matching. Follow the configured SAP read paths; do not hardcode SAP services, entity names or field names.
- Inspect each relevant reader and write guard before changing it. Prefer existing server-side filtering and authorization; validate assignments server-side wherever an affected operation requires it. Dropdown values are never proof of authorization.
- Preserve existing master-administrator authorization, but do not infer extra dropdown assignments from it. No broad permission migration or automatic grants.
- Keep selected-approver rules, approval stages, plant membership checks, posting locks and SAP request contracts intact. Changing either dropdown never triggers a SAP write.
- Keep duplicate-invoice validation complete for the actual submitted plant/vendor/invoice, independent of the visible list filter.
- Do not replace the configured DMR readers or alter their pagination contracts as part of this work.

## Verification and delivery
- Test a user with two plants and different roles: each plant offers only valid roles; switching roles changes screens; switching plants changes records, counts and exports.
- Test direct addresses, stale requests, out-of-plant PO/OCR values, missing assignments, assignment removal and unsaved edits.
- Verify selected-approver restrictions still hold and another role’s permissions cannot be inherited accidentally.
- Exercise signed-in desktop and phone flows using test accounts and simulated SAP responses, with no live SAP writes.
- Report exact changed files and any Quality/Production deployment steps required by the reviewed implementation.
