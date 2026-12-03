# PO search and Selection for Service Entry

## Changes
- Add **PO Number** with the same Search button used on Create GRN to the **New/Edit Service Entry Sheet** form, using the existing Reference Purchase Order value rather than a second independent PO field.
- Place a matching **Selection** card beside the form on desktop and above it on smaller screens.
- Search the entered PO using the existing configured PO-to-Gate GET and show its unique matching Gate IDs in Selection.
- Allow Gate ID selection and show the selected DMR status with the existing status colors.
- Include visible loading, no-results and error states, plus **Clear** beside the status. Clear resets PO search and Gate selection only, preserving other Service Entry values and items.
- Keep the Service Entry list, item-entry workflow, save/approval behavior and Create GRN unchanged. Searching and selecting must not submit to SAP or fill quantities.

## Technical details
- Reuse the existing configured read/search helpers, global connection settings and shared Gate selection presentation; do not hardcode SAP endpoints or add write APIs.
- Keep the PO search tied to the form's existing PO value, honor read-only mode, and cancel stale requests when the PO changes, Clear is clicked or the form closes.
- Read selected Gate details through the configured DMR GET for status only; do not reuse GRN item hydration or posting actions.

## Verification
- Check signed-in New/Edit Service Entry at desktop and phone sizes.
- Verify PO search, unique Gate results, selection/status, empty/error results, Clear and stale-request cancellation without SAP writes.
- Run focused lookup and Service Entry regression tests; confirm existing item values and save behavior remain unchanged.
