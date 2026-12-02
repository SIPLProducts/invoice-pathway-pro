# Move PO counts beside search

- Keep **Purchase Orders** on the left of the teal table header.
- Move the live **PO/item record count** and **Updated time** into a compact two-line block immediately to the left of **Search PO Number**, vertically aligned with the input.
- On narrow screens, wrap the count/time block and search neatly without overlap or clipped text.
- Change only the All Po List header layout; preserve counts, time formatting, filtering, Refresh, Clear, and API behavior.
- Verify desktop and phone layouts and confirm searching still updates the displayed counts.

## Technical scope
Update presentation markup in `src/pages/AllPoList.tsx`, retaining existing shared styling and semantic colors. No API, data, or middleware changes.