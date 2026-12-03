# Align Create DMR fields in four equal columns

## Confirmed issue
The PO row currently gives the first field double width, and the LR/vehicle row uses different column widths and spacing from surrounding rows. This shifts LR Date and the vehicle pickers left of the column boundaries shown above them.

## Changes
- Use the same four equal-width columns and spacing for the PO, LR/vehicle and other header rows; keep the current field order.
- Within the PO / OBD Number column, split the available space into four parts: **input spans three parts, Enter spans one part**. Keep them beside each other at the same height without widening that column.
- Align this row with the row above:
  - LR Number under DC/Invoice Number.
  - LR Date under Invoice Date.
  - Vehicle Report Date & Time under Mode of Transport.
  - Vehicle Release Date & Time under Transporter Name.
- Align the input tops and bottoms even when long vehicle labels wrap. Keep the left calendar icon, dd-mm-yyyy date and minute-only time together on one line.
- Preserve the current left/right split: the GST/totals area is 200px wide at desktop widths from 1024px to 1279px, and 300px from 1280px upward; the left form gets the remaining space after a 20px gap. Keep totals stacked below the form on smaller screens.
- Preserve existing field values, PO-only Enter lookup, calendar behavior and all SAP requests.
- Retain two columns on intermediate widths and stacked fields on phones, with no overlapping labels or controls.

## Technical scope
Presentation-only changes in Create DMR and, only if needed, its vehicle picker presentation. Remove unequal row-width exceptions rather than moving fields or changing shared forms across unrelated screens.

## Verification
- Check the signed-in screen at the supplied 1092px desktop width, a wider desktop and phone width, with empty and filled dates and a leading-zero PO number.
- Compare column edges across adjacent rows and confirm the PO input/button split stays inside one column.
- Verify Enter still loads PO items using intercepted reads and each calendar still edits independently; run the existing PO and vehicle picker tests and check the preview for errors.
- Do not send live SAP writes or change saved settings or existing records.