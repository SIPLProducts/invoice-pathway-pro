# One Access checkbox per screen

## Simplify the permission cards
- Remove the **Actions** column and every separate Create, Edit, Delete and Approve / Reject checkbox from all module cards.
- Show only **Screen | Access**, with one checkbox for each screen.
- Keep the module **Select all**, four DMR screens, four GRN screens and the single User Management side-menu link unchanged.

## Make Access mean full use of that screen
- **Access checked:** allow the screen to appear and open, and enable all its existing supported operations.
- **Access unchecked:** block that screen and its supported operations.
- For example, Create DMR Access also enables Save DMR; Change DMR Access enables editing; API Settings Access enables its existing Create/Edit/Delete operations.
- Approvals Access enables its approval permission, but **only the eligible, assigned approver at the current level can approve or reject**.
- Do not invent operations for read-only screens or grant access to other screens.

## Save existing roles safely
The current page stores Access and action permissions separately, and the existing authorization checks require both. Removing the action controls alone would leave some checked screens unable to save or edit.

- Keep the existing permission fields and server checks. Translate each visible screen's Access checkbox into its supported permission fields when saving the role.
- Apply the same translation for individually selected screens, Select all and already-checked screens when **Save permissions** is clicked.
- Existing roles adopt this full-screen rule when an authorized administrator next saves them; do not automatically broaden every role during deployment.
- Preserve unrelated legacy flags and existing record-detail permissions; continue using real screen IDs only.
- Missing screen entries stay visible but disabled. Read-only administrators cannot change or save permissions, and the master administrator remains protected.

## Keep safety rules
Full screen access does not bypass plant assignments, selected approvers, approval levels, required fields, duplicate-invoice checks, posting locks or confirmations. Do not change SAP requests, approval routing, middleware, database structure or side-menu layout.

## Technical scope
- Simplify the permissions page to two columns.
- Use a pure helper to derive supported operation flags from Access during selection and save.
- Derive Select all's checked/mixed state from Access checkboxes only.
- Retain existing backend authorization; no new migration is needed for this change.

## Verification
- Test checked Access enabling supported operations and unchecked Access blocking them, including previously view-only saved roles.
- Test Select all, mixed states, independent screen access, preservation of unrelated flags and missing entries.
- With a temporary signed-in account, save a role using only Access checkboxes, reload it and confirm the supported permission values read back correctly.
- Verify Create DMR/Change DMR operation eligibility without live SAP writes and run the existing approval-safety regressions.
- Check desktop/phone layouts and confirm the User Management submenu does not return.
