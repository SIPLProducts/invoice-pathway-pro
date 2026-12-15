# Approval receipt view popup

## Requested change
- Add an eye-shaped **View** icon immediately beside the existing **Approval comments** icon on each Approvals Inbox receipt.
- Clicking it opens a popup for that receipt, showing its complete SAP header data and all returned line items, without leaving Approvals.

## Popup
- Show the receipt type and number in the title, followed by **Header** and **Line items** sections.
- Reuse the existing DMR header field presentation, including additional returned header fields. Use configured item columns and include additional returned item properties so data is not omitted.
- Keep every field read-only: no edit, save, approve, reject, or SAP posting controls in this popup.
- Include loading, missing-settings, receipt-not-found, empty-items, and readable error states, with retry for failed reads.
- Provide a close control; preserve the inbox’s search, filters and approval state when opening or closing. Keep the popup within the screen height, with scrolling and a horizontally scrollable item table where necessary.

## Technical approach
- Add a focused receipt-view dialog to Approvals using the shared Button, tooltip and dialog controls.
- Load the selected receipt through the existing configured, paginated SAP reader and retain its plant-scope checks and cancellation behavior. Do not hardcode SAP service paths or field names.
- Reuse `DmrHeaderFields` and the configured schema/returned-column merge. Render a read-only item table rather than exposing the existing editable item-table toolbar.
- Leave Comment, Review, approval eligibility, SAP requests and existing detail-page behavior unchanged. No database or middleware changes are planned.

## Verification
- Test that each View action loads the correct receipt, displays header values and every returned item, and closing preserves inbox state.
- Test read failures, a receipt outside the active plant scope, later-page receipts, and that viewing/closing never calls SAP write or approval-action handlers.
- Run the relevant approval tests and verify the popup in the signed-in preview at desktop and small-screen sizes.

## Deployment boundary
This change adds the receipt popup; it does not resolve the separate Production certificate error. Quality/Production will need the updated frontend after implementation.
