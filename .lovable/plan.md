# Live DMR / DSR Operations Dashboard

## What will change
Replace the sample dashboard with a read-only dashboard driven by the configured **All DMR** and **All Mat Doc** APIs, using saved receipt classifications to distinguish **DMR, DSR, DER and Unknown**.

The current dashboard reads sample records and predefined chart data. All DMR already uses saved receipt-type metadata, and material documents already support plant scoping from the first four characters of Gate ID when no plant value is supplied.

## Dashboard layout
1. **Header and filters**
   - Operations Dashboard with working Refresh, last successful update time and Excel export.
   - Receipt Type checkbox dropdown: All / DMR / DSR / DER / Unknown, with Select all and Unselect all.
   - Display the active workspace Plant; all totals, charts and table follow the navbar Plant and Role selections. No extra access to other plants.
   - Optional Received Date range, defaulting to all available records; records without a usable date remain visible in the unfiltered view.

2. **Live summary tiles**
   - DMR created, DSR created, DER created and total receipts.
   - GRN posted / GRN pending for DMR.
   - SES posted / SES pending for DSR.
   - Separate Cancelled and Unknown / Needs review totals so they are not silently included in pending.
   - Counts represent distinct receipts, never material-document item rows.

3. **Graphs**
   - Plant-wise grouped bars for DMR / DSR / DER creation, limited to the current authorized plant scope.
   - Posting comparison bars: DMR → GRN posted vs pending; DSR → SES posted vs pending, with cancelled shown separately.
   - Daily receipt creation trend by type when usable receipt dates exist.
   - Readable legends, integer axes and tooltips; changing filters updates every graph and tile together.

4. **Complete table at the bottom**
   - One row per receipt, covering the full filtered dataset rather than only recent entries.
   - Columns: Receipt / Gate ID, Plant, Type, Received Date, Vendor Code / Name, Invoice Number, SAP Status, Posting State, Material Document / Year, SES Number and Posting Date.
   - Join material-document references using exact Gate ID; preserve multiple distinct references without duplicating receipt rows.
   - Search, sorting, pagination, total matching record count and export of **all matching rows**, not just the current page.
   - Unmatched material documents appear in a clearly labelled read-only section within the final table area rather than being counted as newly created receipts.

## Counting and safety rules
- **Created:** unique Gate IDs returned by All DMR; use saved receipt types, never infer DMR/DSR from EntryType or Gate ID.
- **Posted:** current SAP status is authoritative for receipt counts: GR POSTED for DMR/GRN; SES POSTED for DSR/SES. Material documents supply the actual reference details and reconciliation indicators.
- **Pending:** OPEN receipts of the applicable type that are not posted or cancelled. This means pending SAP posting, not pending approval.
- **Cancelled:** shown separately and excluded from active-posted and pending totals; verified reversal links must not appear as active GRNs.
- Unrecognized statuses, contradictory posting evidence and wrong-type posting statuses are flagged for review rather than guessed. Unknown types are shown separately; DER receives creation counts without inventing a posting process.
- Multiple items for the same document do not inflate counts. SAP values and receipt classifications are never changed by the dashboard.

## Loading and failures
- Read every configured page; do not report partial pages as complete totals.
- Refresh both API sources and receipt-type metadata, and react to existing receipt-change notifications.
- Cancel stale requests and clear the previous plant's data immediately when the workspace changes.
- Show loading, genuine empty results, unavailable source and retry states; failed reads must not become misleading zero counts.
- If classification metadata fails, keep type-dependent totals unavailable instead of treating every receipt as DMR.

## Look and feel
Use the existing teal header treatment, semantic success / warning / cancellation colors, compact table presentation and shared controls. Keep chart sections unframed, maintain consistent spacing, and make the charts and final table usable on desktop and mobile without overlapping labels.

## Technical implementation
- Replace `src/pages/Dashboard.tsx` sample imports and placeholder controls.
- Add a focused dashboard reader that reuses configured paginated GET utilities and existing material-document scope helpers, without changing other screens' readers or saved SAP settings.
- Add pure normalization, deduplication, exact-Gate joining, posting classification, filtering and aggregation helpers, plus small chart/table components.
- Reuse the existing receipt-type metadata reader and the existing chart library.
- Preserve Dashboard screen access and current workspace authorization. No migration, middleware changes, SAP writes, approval actions or cancellation actions.

## Verification
- Tests for DMR/DSR/DER/Unknown counts, OPEN pending rules, cancelled exclusion, duplicate document items, reversal/reposting cases, conflicting evidence, exact Gate joins, later pages, filters and full-match export.
- Signed-in browser checks with intercepted API responses for Refresh, plant/role switching, type filters, date filters, table readback, export and API failure/retry.
- Check desktop at 951 × 495 and mobile at 390 × 844, with populated charts and no runtime errors; no live SAP writes.
- Quality/Production require the updated frontend only; installation remains an operator action.
