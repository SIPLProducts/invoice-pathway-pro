# Permission cards: three per row, collapsed by default

## What changes

- Module cards line up **three across** on a wide screen (one per row on a phone, two on a tablet), so the nine modules read as three tidy rows instead of two long columns.
- **Every module card starts closed** when the permissions screen opens and again each time a different role is chosen. The role's saved access is still loaded in the background, so nothing is lost by leaving a card closed.
- A closed card shows only its title bar: the expand arrow, the module name, and its **Select all** checkbox — which still works from the closed state.
- Clicking the arrow opens that card and shows its **Screen | Access** rows; clicking it again closes it. Opening one card does not open the others.
- **Admin Module** keeps its full-width row (it has the most screens); the other modules share the three-across rows.
- Nothing else moves: Access-only checkboxes, Save permissions, the master-admin line, the single User Management menu link, and all approval/plant/validation safety rules stay exactly as they are. No database or SAP changes.

## Technical details

- `src/pages/admin/PermissionsTab.tsx`
  - Grid: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`, with the admin card spanning the full row instead of the current two-column span.
  - Replace the `collapsed` record (currently "absent means open") with an `expanded` record where **absent means closed**, so all cards render closed on first paint.
  - Reset the expanded state when `roleId` changes, so each role opens with every card closed.
  - Keep `aria-expanded`, the `Expand`/`Collapse` labels and the `region` names so the cards stay screen-reader friendly.
- `src/test/permissionControls.test.tsx`
  - Existing tests click screen checkboxes directly; they will open the needed module first (click its `Expand <module>` button) before asserting or clicking, so the same access rules keep being verified.
  - Add a test: on open and after switching role, module screen checkboxes are not present and each card reports `aria-expanded="false"`; clicking the arrow reveals its Screen | Access rows.
- No migration, no edge-function change, no middleware change.

## Verification

- Run the focused permission tests plus the screen-access tests.
- Signed-in browser check on the permissions screen: cards closed on open, three across on desktop, two on tablet width, one on a phone; expand one module, change an Access checkbox, Save, reload and confirm the value reads back with all cards closed again.
- Confirm `build-errors.log` is clean and no runtime errors appear.
