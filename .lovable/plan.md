# Clearer All DMR colors and GateStatus highlighting

## Changes
- Strengthen the existing light row gradients so colors remain visible across the full row, without reducing text readability.
- Highlight each GateStatus value with a compact colored badge, bold text, and a matching status icon:
  - **GR POSTED:** green.
  - **SES POSTED:** blue.
  - **CANCELLED:** rose/red.
  - **Other nonempty statuses:** amber; preserve the exact SAP text.
  - **Blank statuses:** neutral, without suggesting a status.
- Add a subtle matching row-edge accent and clearer row separators. Keep selected rows distinguishable without hiding their status color.
- Keep the existing data, columns, search, exports, item popup, and edit actions unchanged. Apply the new treatment only to All DMR.

## Technical details
- Update the All DMR semantic color and gradient tokens in `src/index.css`, including dark-mode equivalents.
- Reuse the status classification in `src/lib/dmrRowStatus.ts` for both row colors and badges.
- Add an optional cell-rendering hook to `SapLiveTable`, supplied by `SapGateEntries`, so the shared table's other screens retain their current appearance.
- Render status values as text, not HTML; do not alter SAP responses, requests, or API settings.

## Verification
- Check the existing status-classification tests and add focused coverage if the helper changes.
- Verify the All DMR table at the current 1092×557 size and on a phone: readable text, clearly visible colors, status badges, selection, and horizontal scrolling.
- Check light/dark appearances and ensure other tables remain unchanged. No live SAP writes.
