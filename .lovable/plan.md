# Three-dot actions in All DMR

## Changes
- Replace the four visible Display, History, Approve and Reprint GRN icons with one vertical three-dot button on each All DMR row.
- Clicking the button opens a compact panel containing the same four icon buttons with their existing tooltips.
- Only show actions that are currently available for that row; preserve Reprint GRN eligibility and its loading spinner.
- Close the panel when clicking outside or pressing Escape, and after choosing Display, History or Approve.
- Keep Print DMR and Edit controls, Reports, and all SAP behavior unchanged.

## Technical details
- Use the shared Button and Popover controls for the three-dot trigger and icon panel, retaining shared Tooltips and accessible action names.
- Keep the reprint control mounted while its read is pending so closing the panel does not inadvertently cancel preparation; close after the preview opens successfully.
- No changes to SAP endpoints, requests, permissions or stored data.

## Verification
- Check opening, closing, keyboard focus and tooltips at desktop and phone sizes.
- Confirm Display and Approve destinations, History opening, and successful/error reprint behavior.
- Run focused reprint tests and check preview health without live SAP writes.
