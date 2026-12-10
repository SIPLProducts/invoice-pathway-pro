# Admin Module card sits beside SAP Tracker

## What changes

- In the Screen Permissions grid, **Admin Module stops taking the whole bottom row** and moves into the third slot of the row that holds Reports and SAP Tracker, so it sits directly beside SAP Tracker.
- All nine module cards then read as three tidy rows of three: Dashboard, DMR Module, GRN Module / Service Entry Sheet, Approvals, Documents / Reports, SAP Tracker, Admin Module.
- Admin Module keeps its own title bar with the expand arrow and **Select all**, still closed by default, and its seven screens (Sync Monitor, API Settings, Users, Roles, Screen Permissions, Approval Hierarchies, LLM Settings) still appear in its **Screen | Access** list when opened — just inside a card the same width as the others.
- Nothing else moves: the side menu order, the single User Management link, Access-only checkboxes, Save permissions, and all approval/plant/validation safety rules stay exactly as they are. No database or SAP changes.

## Technical details

- `src/pages/admin/PermissionsTab.tsx` — drop the full-width span on the Admin Module card so it becomes a normal one-third card; the existing module order already places it after SAP Tracker.
- Memory note for this screen is updated so the layout preference stays correct.
- No migration, no edge-function change, no middleware change.

## Verification

- Run the permission tests.
- Signed-in browser check on the permissions screen: confirm Reports, SAP Tracker and Admin Module share one row on a wide screen; open Admin Module and read its seven screens at that width; confirm two cards on a tablet width and one on a phone; confirm the build log is clean and no runtime errors appear.
