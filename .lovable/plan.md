# DMR and GRN: clear screen-access lists

## Exact screen lists
Show **DMR Module** with these four menu screens, in your requested order:

| Screen | Access | Actions |
| --- | --- | --- |
| OCR Capture | Checkbox | — |
| Create DMR | Checkbox | Create checkbox |
| Change DMR | Checkbox | Edit checkbox |
| All DMR | Checkbox | Edit checkbox |

Show **GRN Module** with these four menu screens:

| Screen | Access | Actions |
| --- | --- | --- |
| Create GRN | Checkbox | Create checkbox |
| All Mat Doc | Checkbox | — |
| All Po List | Checkbox | — |
| GRN | Checkbox | — |

**Create SES** stays in the separate Service Entry Sheet module. **Display DMR** is a record-detail page, not a fifth DMR menu screen; preserve its existing saved permission and access checks without adding it to this four-row list.

## Make the cards simple
- Keep **Screen**, **Access** and **Actions** columns in DMR and GRN, with relevant action checkboxes beside each screen as shown above.
- **Access** controls whether the screen is visible and can open; **Actions** controls its existing Create/Edit operations. Show a dash where no separate action applies; do not invent new operations.
- Keep the existing module **Select all** control. It selects or clears that module's visible Access and action checkboxes, with a mixed state for partial selections.
- Keep all four rows visible while their module is expanded, whether checked or unchecked. An unchecked screen remains listed for the administrator to configure.
- After **Save permissions**, checked screens appear in that role's menu and can open; unchecked screens stay hidden from its menu and remain blocked at their direct addresses, subject to the existing combination of a user's roles.
- Preserve existing permission values on load. Selecting an action also selects Access; clearing Access clears that screen's displayed actions, following existing permission behavior. Preserve hidden legacy flags and existing server-side posting checks.
- Keep the other module cards and Approvals' approval control unchanged.

## Correct the missing rows shown in the screenshot
The connected backend currently contains the four DMR entries and four GRN entries. The screenshot shows only OCR Capture under DMR and no GRN card in the visible list; the reason for the mismatch is not yet confirmed.

- Check which screen entries the affected page actually receives and whether it is using the matching frontend/backend update.
- Render the expected four-row lists from the shared screen definitions, resolving each to its actual saved screen ID.
- If an environment is missing a required entry, show its row disabled with a clear update-required message instead of silently omitting it or inventing an ID. Never save permissions against a fabricated screen.
- Reuse the existing deployment instructions if that environment needs the previous permissions update; do not add another migration merely to change this layout.

## Technical scope
- Focus on the permissions presentation/grouping helper and DMR/GRN card rendering.
- Reuse the existing permission-update helpers for individual actions and module Select all; keep changes focused on complete screen lists and clear presentation.
- Retain stable screen identities, existing authorization, SAP requests, approval rules and database structure.

## Verification
- Assert the exact four DMR screens and four GRN screens, their order and independent selection.
- Test Select all across visible Access/actions, mixed states, action-to-Access behavior, preservation of hidden flags and missing-entry handling.
- With a temporary test role, select All DMR only, save and reload; confirm Create DMR remains unchecked, absent from the menu and blocked at its address.
- Verify all four rows remain visible in the expanded administrator card and check desktop/phone layouts.
