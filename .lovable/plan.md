# All Po List

## Result
Add **All Po List** directly below **All Mat Doc** in the GRN menu. Show purchase orders from the supplied GET API, with the number of related item records and their full details. This is a read-only screen; it will not post or change SAP data.

## Screen and appearance
- Match the existing app: teal titled-header background, compact table cells, readable counts, and existing action-button styling.
- Load all eligible records when the page opens, with Refresh, PO search, and Clear search.
- Display a PO summary table with **PO Number**, **Item Records**, and **Unique Gate IDs**. Each PO can expand to show its related item rows.
- Count every distinct Gate ID + Item No record under its PO, not just distinct PO items. Separate the item-record count from the unique-Gate count so multiple lines for the same Gate remain clear.
- Expanded detail columns: PO Item, Gate ID, Item No, Material, Material Description, Quantity, Open Quantity, Unit, Plant, Storage Location, and Batch. Keep empty SAP values blank and preserve identifiers and quantities without rewriting them.
- Display total POs and item records; searching narrows the PO groups and displays every item belonging to each matching PO.
- Provide loading, empty-result, error, and Retry states. Keep tables horizontally scrollable on phones without overflowing the page.

## API integration
- Add a separate **Get All PO List** entry in SAP API Settings; preserve the existing PO-to-Gate search API and all other settings.
- Use the supplied origin and endpoint, without a PO-number filter:

```text
/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateItem?$filter=_Header/GateStatus ne 'GR POSTED' and _Header/GateStatus ne 'SES POSTED'&$select=GateId,ItemNo,PoNumber,PoItem,Material,MaterialDesc,Quantity,OpenQty,Unit,Plant,StorageLocation,Batch&$orderby=GateId,ItemNo
```

- Read the configured response collection (`value`) and follow every service-scoped pagination link before calculating counts.
- Keep the supplied eligibility filter unchanged. The response does not select Gate Status, so do not invent status badges for these rows.
- Use the existing global middleware connection and cookie-free GET reader. Basic Auth credentials remain server-side; no new SAP-specific middleware route or hardcoded middleware service assumptions.
- Respect the existing GRN screen access check; do not introduce new roles or permission settings.

## Technical details
- Create focused PO-list configuration/grouping helpers, a cancellable data-loading hook, and an All Po List page.
- Register the new API using the existing settings mechanism without replacing saved custom APIs.
- Add the page to the app routes and menu immediately after All Mat Doc.
- Keep field reads consistent with the shared SAP property resolver and presentation driven by configured response fields.
- Abort stale reads on refresh or page exit; show counts only for the completed read, never as final counts from a partial or failed response.
- Record the new module boundary in the existing architecture notes and track implementation in the roadmap.

## Verification
- The uploaded excerpt contains seven item records: PO **4500000000** has **4** records across **4** Gates; **460000014** has **1** record and **1** Gate; **470000176** has **2** records under **1** Gate. Use these concrete examples to test grouping and counts. The attachment ends mid-JSON, so use its complete records as test examples, not as a complete production dataset.
- Test the exact supplied endpoint filters, pagination, composite item identities, blank values, and unchanged existing PO lookup behavior.
- Verify the signed-in menu-to-page flow, expanded rows, PO filtering, Clear search, Refresh, and error/empty states on desktop and phone using mocked SAP responses.
- Run the focused tests and check the preview for errors. Do not perform SAP writes during verification.