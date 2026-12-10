# Checkbox multi-select filters

## User Management
Replace the list’s **Status**, **Plant** and **Role** dropdowns with checkbox multi-select dropdowns. The New/Edit User form already has checkbox selections for plants and roles; keep those assignments and the single user-status choice unchanged.

## All DMR
Replace **Plant**, **Receipt type** and **SAP status** list filters with checkbox multi-select dropdowns.

## Selection behavior
- Keep the dropdown open while checking several options.
- Include **Select all** with a mixed state and **Clear filters** for each dropdown.
- No selected values means all available values, preserving the initial unfiltered list.
- Show the selected name for one choice and a concise selection count for multiple choices; show checkmarks beside selected options.
- Match any selected option within one filter, and require a match across different filters. For example, two plants plus two statuses shows records in either selected plant with either selected status.
- Apply filtering before pagination; preserve All DMR search, History, attachment actions and existing export behavior.

## Access boundary
Keep the navigation-bar Plant and Role selectors single-select. These filters must not broaden permissions or plant access. All DMR currently limits its Plant options to the active workspace plant; preserve that restriction even though the filter supports multiple choices.

## Technical details
Use a shared accessible checkbox-dropdown control built from existing Button, Popover and Checkbox components, and pure multi-selection matching helpers. Replace only the two screens’ list-filter state and matching logic; preserve configured SAP readers, user assignments and saved records. Avoid changing other report screens that share All DMR’s page.

## Verification
- Add focused tests for multiple matches within a filter, combined filters, no-selection behavior, Select all and clearing.
- Verify User Management filtering with multiple roles/plants/statuses without editing users.
- Verify All DMR multi-type and multi-status filtering, pagination and filtered export, with inaccessible plants still excluded.
- Check checkbox interactions, readable selection summaries and dropdown layout on desktop and phone.
