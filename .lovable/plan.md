# All DMR action icons and tooltips

## Changes
- Replace the text on these All DMR row actions with compact icons:
  - **Display:** eye icon; tooltip “Display DMR”.
  - **History:** history icon; tooltip “History”.
  - **Approve:** clipboard-check icon; tooltip “Approve”.
  - **Reprint GRN:** printer icon; tooltip “Reprint GRN”.
- Show tooltips on mouse hover and keyboard focus, and retain accessible action names for screen readers.
- Preserve existing button colors, visibility, destinations, approval behavior, and read-only reprinting.
- Keep the Reprint loading spinner and disabled state, with “Preparing GRN…” as its accessible status.
- Leave Print DMR and other table controls unchanged.

## Technical details
- Update `src/pages/SapGateEntries.tsx` using the existing Button and Tooltip components with Lucide icons and equal-sized icon controls.
- Add an optional compact presentation to `src/components/GrnReprintButton.tsx` for All DMR without changing its SAP reads or print preview behavior.
- Keep the shared Reports view’s existing text actions unchanged.
- No SAP endpoints, payloads, permissions, or database changes.

## Verification
- Check All DMR at desktop and mobile widths for aligned, usable action icons.
- Verify tooltip labels on hover and keyboard focus, and confirm Display, History, Approve navigation, and Reprint preview still work.
- Check loading behavior and existing reprint tests; verify no SAP writes are triggered by reprinting.
