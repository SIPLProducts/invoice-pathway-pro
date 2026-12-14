# Plant and Roles checkbox dropdowns in User Management

## Requested result
In **New user** and **Edit user**, Plant and Roles open dropdown lists where you can check several options and uncheck them individually before saving.

## Verified current state
The form already stores multiple plant and role selections and renders checkbox lists. It also has a separate roles dropdown for each selected plant. The supplied screenshot shows the Plant list opening above its field; the current form uses a scrolling popup with automatically positioned dropdowns.

## Changes
- Make the Plant and Roles fields consistent, clearly labelled checkbox dropdowns, including the roles assigned to each plant.
- Keep each dropdown open while checking or unchecking multiple entries, with clear checked states and readable selected names/counts when closed.
- Prefer opening below the field when space permits; constrain the list to available screen space and allow scrolling without covering or clipping its options.
- Preserve selections when editing an existing user and keep the existing selected-item removal controls.
- Preserve plant availability checks, required-field validation and roles-per-plant assignment rules. Do not automatically assign every selected role to every plant.

## Verification
- Extend the existing user-assignment tests to cover checking and unchecking multiple plants and roles, removing selections, and saving/reopening exact plant-role assignments.
- Check New user and Edit user at the supplied 951×495 size and on mobile, including dropdown scrolling and keyboard selection.
- Verify with a test user and simulated requests; do not modify real user assignments during testing.

## Technical scope
Frontend-only changes centred on `src/pages/admin/UsersTab.tsx`, reusing the shared Button, Checkbox and Popover controls. No changes to authorization, database migrations, middleware or server functions.
