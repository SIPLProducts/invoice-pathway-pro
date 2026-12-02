# Clear button and DMR status visibility

## Changes
- Move **Clear** beside the **DMR Status** area in the Selection card instead of above the Gate details.
- Give Clear a clearly visible, contrasting background and readable text using the shared button styling; preserve its existing reset behavior.
- Keep the status label and value easy to read, retaining the existing colors for GR POSTED, SES POSTED, CANCELLED, and other statuses.
- When SAP returns an empty status, leave the status value blank—remove “Not available” and do not invent a status.
- Keep Clear available after PO Search even when there is no selected Gate, so the search can still be cleared.
- Keep the status and Clear side by side where space allows, with wrapping on smaller screens rather than overlapping or cutting off either.

## Scope
Only change the Selection card's presentation. Preserve Gate selection, PO Search, Clear/Reset behavior, quantities, configured JSON, and SAP posting/cancellation rules.

## Verification
Check Clear readability at rest, on hover, and with keyboard focus; verify populated and empty statuses, PO-search-only state, and desktop/phone layouts. Confirm Clear still restores the default screen without SAP writes.
