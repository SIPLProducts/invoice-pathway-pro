# GateStatus row colors in All DMR

## Changes
- Keep the existing GateStatus text visible in the All DMR table.
- Give each row a subtle, light gradient background based on its GateStatus value, so matching statuses always have the same color.
- Use distinct soft green, amber, blue, and rose tones. Confirm the returned status values before assigning meaning-based colors; do not guess what numeric SAP status codes mean.
- Leave blank statuses neutral and give unrecognized statuses a consistent fallback tone.
- Keep text, radio selection, Items and Edit buttons clearly readable. Preserve the status tint when hovering or selecting a row, with a clear selection indicator.
- Apply this treatment only to All DMR, without changing the item popup or other tables.

## Technical details
- Read GateStatus through the existing case/underscore-normalized field lookup.
- Add an optional row-style callback to the shared SAP table and supply it from All DMR.
- Define gradient and state colors as semantic tokens in the global stylesheet, including dark-mode equivalents.
- No SAP data, API settings, sorting, searching, exports, or update behavior changes.

## Verification
- Check several distinct statuses, repeated statuses, and blank/unknown values.
- Verify readable colors and selection states on desktop and phone, including horizontally scrolling tables.
- Run existing relevant tests and check the preview for errors. No live SAP writes.
