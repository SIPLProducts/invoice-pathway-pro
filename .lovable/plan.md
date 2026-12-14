# Vertical bars for the first two dashboard charts

## What you will get

- **Receipts by plant** and **Posting by process** change from horizontal bars to upright vertical bars, keeping the same colors, shaded background tracks, exact count labels and legends.
- The two charts sit in one row, half width each (6 + 6), on your current screen size; they still stack one above the other on phones.
- **Receipt creation trend** stays a line chart, unchanged.
- No change to counts, filters, the posting totals band, the complete table, Excel export, plant/role scope, or any SAP read.

```text
wide / your screen (951px)                 phone
+-------------------+-------------------+  +-------------------+
| Receipts by plant | Posting by process|  | Receipts by plant |
|   |  ||           |   |  ||           |  +-------------------+
|   |  ||           |   |  ||           |  | Posting by process|
+-------------------+-------------------+  +-------------------+
|        Receipt creation trend         |  |  Receipt creation |
+---------------------------------------+  +-------------------+
```

## Technical details

- In `src/components/dashboard/DashboardCharts.tsx`, remove `layout="vertical"` from the two `BarChart` components and swap the axes: plant / process becomes the category X axis, the count becomes the numeric Y axis.
- Move the count labels from the right of each bar to the top of each bar, and round only the top corners of the bars.
- Keep the existing gradient fills, the `dashboard-bar-track` background columns, tooltips and the `SeriesLegend` rows exactly as they are.
- Change the two-chart grid breakpoint so the 6 + 6 row applies from 768px upward instead of 1024px, so it holds at your 951px preview width.
- All colors stay in the existing dashboard-scoped theme tokens; no shared action or SAP state styling is touched.

## Verification

- Run the existing dashboard regressions.
- Signed-in browser check at 951x495 and 390x844: both charts render as vertical bars side by side on desktop and stacked on mobile, count labels and tooltips show exact numbers, filters and Refresh still work, and no runtime errors or SAP writes occur.

## Deployment scope

Frontend only. No migration, middleware, function or permission change.
