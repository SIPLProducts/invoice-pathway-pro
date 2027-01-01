# All DMR frozen headings and selected-row actions

## Requested changes
- Keep the table column headings visible while scrolling the body rows.
- Remove the History action column from All DMR.
- Show its action icons beside the **All SAP statuses** dropdown, acting on the selected row.

## Implementation
1. Give All DMR a bounded, vertically scrollable table area with sticky column headings and an opaque background. Keep horizontal scrolling aligned between headings and cells, including Items and Edit when present.
2. Move Display DMR, History, Invoice attachments, Submit for approval and eligible print/reprint actions into a compact icon strip beside the SAP status filter. Keep the strip visible with a “Select a row to enable actions” hint when nothing is selected; enable actions only for one current selected row, retaining each action’s existing eligibility checks.
3. Use the existing selection reported by the table. Selecting another row updates every icon’s target. When search, filters or refresh remove the selection, stop offering actions for the old row. Do not auto-select a row or change the PDF/Excel selection rules.
4. Remove the All DMR History header and its action cells. Leave report screens and other table consumers unchanged. Preserve existing Edit and Items controls.
5. Let the filter/action strip wrap neatly on smaller screens, with accessible icon labels and tooltips.

## Technical details
- Add an opt-in scroll-height/sticky-header presentation to `SapLiveTable` and its table wrapper, keeping the default behavior for other screens. Use a single scroll container so nested overflow does not defeat sticky headings.
- In `SapGateEntries`, render the toolbar from `data.selected` and omit row `renderActions` only in All DMR mode. Report-mode actions remain as they are.
- Reuse the existing `DmrRowActions` action content with an inline presentation option rather than duplicating target/permission handling. Keep the existing popover presentation available to its other consumers.
- Keep SAP requests, receipt permissions, approval checks, status colors, export matching and pagination unchanged.

## Verification
- Run existing worklist and Display-access tests and add selected-row coverage: switching selection changes action targets; filtered-away or refreshed selection cannot invoke stale actions; PDF uses the selected row while Excel retains all filtered matches.
- Check the signed-in preview with simulated SAP data: no History column, icons beside the status filter, correct History/Display/attachment targets for two different rows, and disabled actions without selection.
- Scroll the body and verify headings stay at the table’s top while row positions change. Check horizontal alignment and phone layout.
- Confirm no SAP writes occur during selection, scrolling, History, Display or printing; check the latest build result.
