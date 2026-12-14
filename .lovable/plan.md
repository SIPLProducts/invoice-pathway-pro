# Reference-inspired dashboard visual refresh

## Goal
Give the operations dashboard the richer colors, shaded bars and polished hierarchy shown in your references, without changing its data or business rules.

## Visual changes
- Use a soft blue-tinted filter band with clear labels and balanced spacing. Keep the existing receipt-type, Received Date and search controls, plus Refresh and Excel export.
- Restyle the four receipt totals with coordinated blue, teal, violet and amber gradients, larger numbers, readable contrasting text and softly tinted icon blocks.
- Make GRN and SES posted/pending totals more prominent, keeping posted green, pending amber and cancelled red consistently throughout the dashboard.
- Restyle Receipts by plant and Posting by process with horizontal grouped bars, subtle background tracks, rounded shaded fills and exact count labels. Keep legends and tooltips clear; use stable colors for each receipt type and posting state rather than random colors per row.
- Give the creation trend chart a matching light-tinted surface, softer grid lines and clearer series colors. Keep dates and counts unchanged.
- Keep the complete receipt table at the bottom, with a stronger heading, compact readable rows and coordinated type/status badges. Preserve sorting, pagination, unmatched documents and full-match Excel export.
- Use restrained borders and shadows, with no nested decorative cards. Keep charts unframed within tinted dashboard sections; use individual cards for the repeated total tiles.

## Boundaries
- This is a dashboard-only presentation change; do not recolor other screens or change shared button behavior.
- Continue using the configured All DMR and All Mat Doc sources, existing receipt classifications and active Plant/Role scope.
- Do not add the reference's financial values, vendor/material rankings or unrelated filters.
- No changes to posting, cancellation, permissions, database, middleware or SAP requests.

## Technical details
- Update Dashboard, DashboardCharts and dashboard table presentation.
- Define dashboard-specific semantic color, gradient and shadow tokens in the global theme, with light/dark variants and Tailwind mappings where needed.
- Reuse the existing design-system controls and chart library. Keep numeric axes starting at zero and avoid minimum bar widths that misrepresent small counts.
- Use unique chart gradient IDs, readable count labels and accessible text/legends. Avoid clipped labels and overlapping bars at mobile widths; respect reduced-motion preferences.

## Verification
- Run the existing dashboard data, reader, export, table and access regression tests.
- Check populated desktop/mobile dashboards, long labels, zero counts, filter changes, Plant/Role switching, loading and failure/retry states.
- Verify chart tooltips and count labels against the displayed totals, and confirm table sorting/paging and complete Excel export still work with simulated responses and no live SAP writes.
- Inspect light and dark themes for contrast, overflow and visual consistency; confirm the preview has no build/runtime errors.
