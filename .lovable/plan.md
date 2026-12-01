# Keep the line-items table inside its popup

## Confirmed issue
The screenshot shows the All DMR line-items table extending beyond the popup’s right edge. The popup uses a grid layout, while the line-items container has no minimum-width constraint; existing table scrolling is not containing the wide content.

## Changes
- Keep the popup within the screen width, with comfortable outer margins.
- Constrain its table area so wide columns scroll horizontally **inside** the popup rather than extending outside it.
- Keep all SAP columns and readable cell/input widths; do not hide fields or shrink everything to fit.
- Keep the title, Close button, and item-editing controls visible. Limit height on smaller screens and allow the table area to scroll vertically when needed.
- Apply the width containment to the shared line-items table so its other existing uses remain contained too.

## Technical scope
Update the popup styling in `src/components/SapLiveTable.tsx` and width/scroll containment in `src/components/EditableItemsTable.tsx`. Avoid changing global dialog/table styling, SAP requests, data, or update behavior.

## Verification
Open a populated line-items popup at the reported 1092×557 screen size and at desktop/mobile sizes. Check that the popup and page do not overflow horizontally, the final columns can be reached by scrolling inside the table, and edit inputs and controls remain accessible. Do not submit any live SAP updates.
