# Service Entry: Post SES and Cancel SES controls

## Requested changes
- Rename **Editing Status** to **Action** and replace its dropdown choices with **Post SES** and **Cancel**, defaulting to Post SES. Treat this as an action selection, not a filter for Draft/Saved records.
- At the top of Service Entry Sheets, show **Post SES** and **Reset** when Post SES is selected; show **Cancel SES** and **Reset** when Cancel is selected. Match the existing GRN action-button presentation.
- Keep the selected DMR’s related data in the Service Entry Sheets table, with its existing Edit and Display actions and prefilled details.
- Show the table’s **Create** button when no DMR is selected. Hide it when a DMR is selected, including the Create button inside that DMR’s editable form, so it cannot bypass the new action flow.

## Behavior for this stage
- Display Post SES and Cancel SES as disabled buttons until their APIs are supplied. No SAP writes, invented sheet numbers, success messages, or status changes from these actions.
- Keep Reset active. Ask for confirmation before clearing the current selection, PO search, filters and unsaved form edits, then return to the fresh main screen with Post SES selected and Create visible. Preserve any existing saved sheets.
- Keep action selection when opening selected-DMR details. In Edit mode show the chosen action and Reset at the top; in Display mode keep the action disabled and the fields read-only.
- Preserve current PO search, DMR selection and data mapping. Switching Post SES/Cancel must not hide the selected row or discard its data.

## Technical approach
- Separate the SES action state from stored sheet editing status and list filtering in `SESCreate`/`SesFilters`.
- Pass explicit action and Create-visibility controls to `SesList` and `SesForm`; use shared Button variants and existing confirmation alerts.
- Keep this change in frontend presentation/state only. Do not change SAP settings, middleware, payloads or GRN behavior.

## Verification
- Add focused tests for action switching, conditional Create visibility, confirmed/declined Reset, preservation of selected data and no writes or simulated saves from the new actions.
- Check PO search → DMR selection → table row → Edit/Display on desktop and phone, including both action choices and Reset.