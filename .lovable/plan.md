# Move Service Entry PO search to the main screen

## Changes
- Move **PO Number** and its **Search** button into the **Filters** area on the main **Service Entry Sheets** screen.
- Place the **Selection** card immediately beside Filters on desktop; stack the two areas on smaller screens, keeping the service entry list below them.
- Preserve the existing PO-to-Gate search, unique Gate IDs, selected DMR status, loading/error/empty states and Clear behavior.
- Keep **Search PO** for finding Gate IDs; include PO Number in the existing **Go** list filtering.
- Filters **Clear** resets all filters and Gate selection. Selection **Clear** resets only PO search and Gate selection, preserving the other filters.
- Remove the added Search button and Selection card from the New/Edit form, restore its full-width layout and original **Reference Purchase Order** field, and preserve all item values and save actions.

## Technical details
- Move ownership of the existing cancellable read-only lookup to the main Service Entry screen and reuse its configured GETs and shared selection controls.
- Cancel pending reads when PO changes, Clear is clicked or the user opens a New/Edit form; keep main-screen filter values when returning with Back.
- Do not add SAP writes, automatically fill service quantities or change Create GRN.

## Verification
- Check signed-in main-screen search, Gate selection/status, both Clear controls and PO list filtering on desktop and phone.
- Verify New/Edit no longer contains the added search/card and that Back returns to the main filters without changing service entry items.
- Update and run focused Service Entry tests, including stale-request cancellation and unchanged save/item behavior; confirm the preview remains error-free.
