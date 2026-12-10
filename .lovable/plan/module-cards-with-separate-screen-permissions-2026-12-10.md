# Module cards with separate screen permissions

## Requested result
Replace the single permissions table with **one card per module**, following your reference. Every screen appears as its own row with its own access checkbox—not as small text beneath a shared permission row.

Selecting **All DMR** must not automatically allow **Create DMR**, **Change DMR** or **Display DMR**.

## Layout
- Keep **Role** and **Save permissions** at the top.
- Give each module a clear teal title strip and an optional **Select all screens** checkbox. Show its screen rows immediately below, expanded by default.
- Each row shows **Screen | Access**, with additional relevant action checkboxes where the screen supports them. Do not repeat Create/Edit/Delete controls on read-only screens.
- Keep **Approve / Reject DMR** only on the Approvals row; no global Approve column.
- Use clear spacing, aligned controls, neutral card bodies and the existing shared styling. Stack cards vertically on narrow screens without hiding names or checkboxes.

### Cards and screens
- **Dashboard:** Dashboard.
- **DMR:** OCR Capture, All DMR, Create DMR, Change DMR, Display DMR.
- **GRN:** Create GRN, All Mat Doc, All Po List, GRN.
- **Service Entry Sheet:** Create SES.
- **Approvals:** Approvals, with Approve / Reject DMR.
- **Documents**, **Reports**, **SAP Tracker:** their respective screens.
- **Admin Module:** API Settings, Sync Monitor, Users, Roles, Screen Permissions, Approval Hierarchies and LLM Settings.
- Include any additional registered screens rather than silently dropping them.

## Make access genuinely independent
The source currently protects multiple DMR screens with `dmr`, multiple GRN/SES screens with `grn`, and API Settings/Sync Monitor with `sap_module`. Administration tabs also share role-management access. Independent checkboxes therefore require more than a visual rearrangement.

- Give each separately selectable screen a stable permission identity.
- Enforce that identity in menu visibility, direct page access, administration tabs and relevant action controls. Turning off a screen must block opening its address directly, not just remove its menu entry.
- Turning off Access clears that screen's displayed actions. Selecting an action enables Access. Module selection changes only screens in that module; partial selections show a mixed state.
- Keep role editing read-only without authorization, retain master-administrator protection and preserve multi-role access behavior.

## Preserve existing users and workflows
- Inspect actual registered screens, saved permissions and server-side dependencies before finalizing the migration mapping.
- Add the new identities and initialize missing permission rows from each old screen's effective access, including the existing route action requirements. Do not grant previously blocked screens, overwrite previously migrated choices or delete legacy records blindly.
- Update affected server-side authorization checks for application operations alongside the new screen permissions. Avoid a broad legacy fallback that could undo a screen-specific denial.
- Keep the selected-approver, plant, role and level checks intact. Separate normal screen access from the existing authorized final-approval posting behavior so this change cannot silently stop or broaden automatic GRN/SES posting.
- Preserve SAP requests, payloads, credentials, middleware configuration, attachments and receipt history.

## Technical scope
- Update the permission presentation/helper, route guards, navigation and affected page/action checks.
- Add an additive, repeatable database migration and narrowly update affected application authorization functions/policies with existing grants and security protections preserved.
- Package the matching incremental migration and rollout instructions for Quality and Production. Deploy the permissions migration and matching application changes together.
- Document the stable screen-permission mapping and add focused regression tests.

## Verification
- Save a test role with **All DMR enabled** and **Create DMR disabled**; reload and confirm All DMR opens while Create DMR is blocked through both the menu and its direct address.
- Repeat independent checks for Change/Display DMR, GRN versus Create SES, API Settings versus Sync Monitor, and administration tabs.
- Verify module mixed states, screen action dependencies, save/reload persistence, read-only controls and master-admin access.
- Test migration compatibility with existing roles and repeated migration execution without replacing customized choices.
- Check affected server-side authorization and approval/posting regressions without live SAP writes.
- Review module-card layouts at the current desktop size and on a phone.
