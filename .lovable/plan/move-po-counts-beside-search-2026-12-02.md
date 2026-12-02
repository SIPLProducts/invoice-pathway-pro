# Move PO counts beside search

- Keep **Purchase Orders** on the left of the teal table header.
- Move the live **PO/item record count** and **Updated time** into a compact two-line block immediately to the left of **Search PO Number**, vertically aligned with the input.
- On narrow screens, wrap the count/time block and search neatly without overlap or clipped text.
- Keep the placement change limited to the All Po List header; preserve counts, time formatting, Refresh, Clear, and API behavior.
- Verify desktop and phone layouts and confirm searching still updates the displayed counts.

## Readable search text
- Make the PO number typed into **Search PO Number** appear in black/dark text in the current light appearance, rather than inheriting the teal header's contrasting title color.
- Keep the placeholder, filled-input appearance, and header title styling unchanged; preserve readable contrast in dark appearance.
- This is a text-visibility change, not a filtering change. A signed-in check with the current SAP results loaded 38 PO groups: searching `0460000024` returned one group, an unmatched query showed the empty state, and Clear restored all 38 groups.
- Verify typed numbers remain readable before and during focus, and confirm search and Clear still work.

## Technical scope
Update presentation markup in `src/pages/AllPoList.tsx`, using the existing semantic foreground color for this search input. Keep this fix local to All Po List; no shared-input, filtering, API, or middleware changes. Track both presentation tasks in the roadmap when implementation starts.