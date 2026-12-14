# Dashboard vertical bars and clearer, richer receipt table

## What you will get

### Charts
- **Receipts by plant** and **Posting by process** change from horizontal bars to upright vertical bars, keeping the same colors, shaded background tracks, exact count labels and legends.
- The two charts sit in one row, half width each (6 + 6), on your current screen size; they still stack on phones.
- **Receipt creation trend** stays a line chart, unchanged.

### Table
- **Posting State** keeps its meaning: the SAP result for that receipt (GRN posted/pending, SES posted/pending, Cancelled, Not applicable, Needs review).
- **Review** becomes **Review Note** and keeps its different meaning: the reason a row needs attention, for example a missing material document number or conflicting SAP evidence. Neither column is the approval status.
- Add a small info explanation on both column headings so users can read the difference in place.
- Add these columns to the same table and to Excel export:
  - **Approval Status** — Not submitted, Pending with its current level, Approved, or Rejected.
  - **PO / Reference** — the purchase order or reference document number.
  - **Vehicle Number**.
  - **Line Items** — number of item lines on the receipt.
  - **Remarks**.
- Existing filters, search, sorting, paging, unmatched SAP documents and counts keep working, now including the new columns.

No change to SAP requests, posting, cancellation, approvals behavior, plant/role scope or permissions.

## Technical details

- `src/components/dashboard/DashboardCharts.tsx`: remove `layout="vertical"` from the two `BarChart`s, swap category/count axes, move count labels to the bar top and round top corners only. Keep gradients, `dashboard-bar-track`, tooltips and legends. Change the two-chart grid breakpoint so the 6 + 6 row applies from 768px upward, covering the 951px preview width.
- `src/lib/dashboardData.ts`: extend `DashboardRow` and `buildDashboardRows` with approval status, PO/reference, vehicle number, line-item count and remarks, resolving values through the existing configured-field alias helper and expanded item arrays. Never invent identifiers or SAP values.
- Make table search and sorting safe for the numeric line-item count instead of assuming every value is a string.
- `src/hooks/useDashboardData.ts`: add the existing scope-aware `loadApprovals()` read to the snapshot, derive each receipt's approval status from its own approval row, and surface read failures as dashboard errors rather than showing invented statuses.
- `src/components/dashboard/DashboardTable.tsx`: render the new columns and the two heading explanations; keep the existing badges and `MessageInfo` review details.
- Export continues to follow the shared column definition, so the new columns appear in Excel without a separate mapping.

## Verification

- Extend dashboard tests for the new column values, approval statuses, numeric-safe search/sort and export; run the existing dashboard and scope regressions.
- Signed-in intercepted browser check at 951x495 and 390x844: vertical bars side by side on desktop and stacked on mobile, correct count labels/tooltips, new columns with correct values, heading explanations, filters, sorting, paging and export. No runtime errors and no SAP writes.

## Deployment scope

Frontend only. No migration, middleware, function or permission change.
