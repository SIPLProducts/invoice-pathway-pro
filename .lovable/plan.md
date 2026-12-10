# Restore the single User Management menu link

## Correction
The screenshot shows Users, Roles, Screen Permissions and Approval Hierarchies nested under User Management. Those extra side-menu items were introduced while separating screen permissions; they were not needed for the module-card layout you requested.

## Change only the unwanted menu
- Restore **Admin Module → User Management** as one direct link, without an expandable submenu.
- Remove **Users**, **Roles**, **Screen Permissions** and **Approval Hierarchies** from the side menu only.
- Keep those four sections as the existing tabs inside the User Management page.
- Keep **SAP Module** and **LLM Settings** in their current positions.
- Keep the DMR and GRN permission cards, their four screen rows, Access, Actions and Select all unchanged.

## Preserve access
- Show the single User Management link if the signed-in user is allowed any of its four sections.
- Clicking it opens the first section that user is permitted to view, using the page's existing tab selection.
- Keep independent screen permissions and all current action checks. The menu correction must not grant access to other sections.
- Make no database, SAP, middleware or approval-workflow changes.

## Technical scope
- Update the User Management navigation entry and its visibility check in the shared side menu.
- Preserve the existing protected tabs and their direct addresses.
- Do not add side-menu submenus merely to represent permission groups; keep this preference for future changes.

## Verification
- Confirm User Management is one clickable side-menu link, with no four-item submenu.
- Check users permitted only Users, only Roles, only Screen Permissions or only Approval Hierarchies still reach their permitted tab.
- Check users with none of those permissions do not see the link.
- Confirm the DMR/GRN permission cards are unchanged and verify the menu on desktop and phone.
