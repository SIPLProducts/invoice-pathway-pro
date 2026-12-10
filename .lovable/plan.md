# Clearer role permissions: modules and screens

## What will change
- Replace the flat screen list with expandable **Modules and screens**, following the first screenshot’s hierarchy and the application’s actual menu names.
- Use distinct module headings, indented screen names, compact rows and aligned permission checkboxes. Remove technical URLs from the visible list.
- Keep the role selector and **Save permissions** together at the top. Use the existing teal header treatment, neutral screen rows, clear separators and readable contrast; retain the app’s shared button styling.

## Module layout
- **Dashboard** → Dashboard.
- **DMR** → OCR Capture, plus the shared DMR permission row showing All DMR, Create DMR, Change DMR and Display DMR beneath it.
- **GRN / Service Entry Sheet** → the shared permission row showing Create GRN, All Mat Doc, All Po List, GRN and Create SES beneath it.
- **Approvals**, **Documents**, **Reports** and **SAP Tracker** → their existing screen rows.
- **Admin Module** → SAP Module, User Management, Role Management and LLM Settings when supplied by the saved screen registry; show API Settings and Sync Monitor beneath SAP Module.
- Preserve any additional registered screens in an Other screens group rather than hiding them.

Several pages currently share one permission entry: for example, DMR pages use `dmr`, while GRN and SES use `grn`. Show those pages under their shared entry without adding misleading independent checkboxes or changing access rules.

## Correct the Approve presentation
The current page displays Approve for every screen. The deployed approval definition uses the Approvals row’s `can_approve` permission when determining eligible approvers, in addition to plant, role, selected user and level checks.

- Remove the global **Approve** column.
- Add a clearly labelled **Approve / Reject DMR** checkbox within the **Approvals** row only.
- Keep the main columns **Modules and screens | View | Create | Edit | Delete | All**.
- Preserve existing approval flags on other screen entries without displaying or silently resetting them. Do not remove the stored permission or weaken approval checks.
- Approval Hierarchy continues to determine the selected person and approval level; granting permission alone does not let another user approve their request.

## Checkbox behavior
- Preserve the existing visible-action rule: selecting an action enables View; removing View removes that row’s visible action grants, including Approve / Reject on Approvals.
- Row **All** selects that row’s displayed permissions; for Approvals it also includes Approve / Reject. Use a mixed state for partial selection.
- Module checkboxes apply to their existing permission entries, with mixed states when only some are selected. Shared entries must be updated once, not duplicated for every child label.
- Preserve hidden legacy approval values during row/module bulk changes and saving.
- Keep controls read-only for users without permission to edit roles and retain the master administrator’s existing protection.

## Technical scope
- Focus changes on `PermissionsTab.tsx` with a small presentation/grouping and matrix helper plus focused tests.
- Continue loading and saving the existing screen IDs and permission records through the current authorized flow. No new permissions, tables, migrations, SAP changes or approval workflow changes.
- Use semantic design tokens and shared controls. Keep the first column readable and the table scrollable on phones, with visible column headers during scrolling.

## Verification
- Test grouping, unique shared permission updates, mixed states, View dependencies, Approvals-only approval editing and preservation of hidden saved flags.
- Run relevant permission/auth and approval regressions.
- With a test account, select a role, expand modules, change and save permissions, then reload and confirm the saved values. Check read-only access and desktop/phone layouts without changing real users or making SAP writes.
