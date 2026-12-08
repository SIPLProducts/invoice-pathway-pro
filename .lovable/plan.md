# Open permitted screens without Dashboard access

## What caused this
- Sign-in currently always opens `/`, which requires Dashboard permission.
- The sidebar already checks each screen independently; Dashboard permission is not required to show other permitted screens.
- For **AAKASH k**, the active **Create DMR** role has no saved screen-permission rows. The database confirms that every screen's effective View permission is false. A role's name alone does not grant access.

## Correct the user's access
An administrator should open **Admin Module → User Management → Screen Permissions**, select **Create DMR**, enable **DMR → View** and **Create** if this user should create DMRs, and click **Save permissions**. Dashboard can remain unchecked. The user should sign out and sign in again after permissions are saved.

This plan does **not** automatically grant permissions, rename roles, or change existing assignments.

## Planned changes
1. After sign-in, wait until screen permissions finish loading. Open Dashboard only when allowed; otherwise open the first permitted page in the existing menu order.
2. Apply the same selection when a signed-in user opens the app's root address. Preserve protection on directly opened restricted pages.
3. Keep every permitted menu available independently of Dashboard. Choose only a page the user can actually open, respecting Create/Edit requirements for those pages and either user-management or role-management access for administration.
4. If no screens are permitted, show **“No screens assigned”** with a short instruction to contact the administrator. Put the longer explanation behind a clickable information icon, and retain Sign out. Do not mislabel this as only a Dashboard problem.

## Technical scope
- Add a shared, tested navigation/access resolver used by the sidebar and default landing selection so their permission rules cannot drift.
- Update the root landing route and sign-in redirect timing; keep existing route guards and server authorization intact.
- Ensure loading cannot show an empty-permission denial prematurely and permission-read failures remain fail-closed rather than looking like confirmed missing assignments.
- No changes to SAP APIs, posting, approvals, plant assignments, database policies, or real user permissions.

## Verification
- Dashboard denied + DMR View/Create allowed: sign-in opens an allowed DMR page; DMR menu remains visible.
- Dashboard denied + only Approvals allowed: sign-in opens Approvals.
- Dashboard allowed: sign-in continues opening Dashboard.
- Only role-management access: open administration with an accessible tab rather than an unavailable Users tab.
- No screen access: show the clear no-screens message; no redirect loop or unauthorized page rendering.
- Direct restricted URLs remain denied; slow permission loading does not flash a false denial.
- Run focused permission/landing tests and signed-in desktop/mobile checks using isolated test accounts, with no live SAP writes or real permission changes.
