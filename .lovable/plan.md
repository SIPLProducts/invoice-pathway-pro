# Move PO counts beside search

- Keep **Purchase Orders** on the left of the teal table header.
- Move the live **PO/item record count** and **Updated time** into a compact two-line block immediately to the left of **Search PO Number**, vertically aligned with the input.
- On narrow screens, wrap the count/time block and search neatly without overlap or clipped text.
- Keep the placement change limited to the All Po List header; preserve counts, time formatting, Refresh, Clear, and API behavior.
- Verify desktop and phone layouts and confirm searching still updates the displayed counts.

## PO search issue
- Reproduce the reported failure with the exact text entered by the user before choosing a fix. The cause is not yet confirmed.
- A signed-in check with the current SAP results loaded 38 PO groups: searching `0460000024` returned one group, an unmatched query showed the empty state, and Clear restored all 38 groups.
- Fix the confirmed search issue without changing SAP identifiers, eligibility filters, or PO/item counts. Add a focused regression test for the failing input and verify matching and nonmatching searches plus Clear with the live list.

## Technical scope
Update presentation markup in `src/pages/AllPoList.tsx`, retaining existing shared styling and semantic colors. Change the PO search helper or input handling only if reproduction confirms it is needed. No API or middleware changes. Track both tasks in the roadmap when implementation starts.