# Clear button and DMR status visibility

## Changes
- Move **Clear** beside the **DMR Status** area in the Selection card instead of above the Gate details.
- Give Clear a clearly visible, contrasting background and readable text using the shared button styling; preserve its existing reset behavior.
- Keep the status label and value easy to read, retaining the existing colors for GR POSTED, SES POSTED, CANCELLED, and other statuses.
- When SAP returns an empty status, leave the status value blank—remove “Not available” and do not invent a status.
- Keep Clear available after PO Search even when there is no selected Gate, so the search can still be cleared.
- Keep the status and Clear side by side where space allows, with wrapping on smaller screens rather than overlapping or cutting off either.

## Scope
Preserve Gate selection, PO Search, Clear/Reset behavior, quantities, configured JSON, and SAP posting/cancellation rules. Changes are visual only.

## Match card headers across screens
- Apply the same teal gradient background as GRN's **Document Header** to titled card headers on other screens.
- Use the existing semantic gradient and readable contrasting title text, including descriptions, icons, and controls within those headers.
- Reuse shared card-header styling where available and apply the same treatment to equivalent custom header strips. Preserve card bodies, page headings, table column headers, navigation, and action-button meanings.
- Keep existing GRN and service-entry header strips consistent; do not recolor entire cards.

## Technical details
Use the project's semantic CSS tokens and shared design components, with light/dark contrast checked. No hardcoded component colors or SAP/API changes.

## Verification
Check Clear readability at rest, on hover, and with keyboard focus; verify populated and empty statuses, PO-search-only state, and desktop/phone layouts. Confirm Clear still restores the default screen without SAP writes. Check matching titled card headers across screens, including readable header controls and light/dark appearances.
