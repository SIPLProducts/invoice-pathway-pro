# All Mat Doc under GRN

## Screen
- Add a new **All Mat Doc** menu item under **GRN**, keeping Create GRN and the existing GRN screen unchanged.
- Open a live SAP material-document list by default, with a compact filter section above the table.
- Provide a searchable Gate ID input, **View**, **View All**, and **Refresh** controls. The document’s “specific Material doc” API actually filters by Gate ID, so this lookup will show every material-document item for the entered Gate ID.
- Add table search for a material-document number or any other returned value, allowing a specific document to be located within the results.
- Show Material Doc, Year, Item, Gate ID, Posting Date, Created By, and Created At, plus any additional returned scalar fields. Preserve leading zeros and distinct document items.
- Include loading, no-results, and SAP-error states with retry. Keep wide tables inside their section with horizontal scrolling, including on small screens.
- Match the existing GRN colours, controls, and title styling without adding sample records.

## SAP integration
- Register **Get All Material Documents** and **Get Material Documents By Gate ID** in API Settings, using GET and Basic Auth through the existing middleware connection.
- All documents: `/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd/sap/zsd_gatematdoc/0001/ZC_GateMatDoc`.
- By Gate ID: the same entity with `$filter=GateId eq '{gate_id}'`, substituting the entered ID with safe OData escaping and query encoding.
- The supplied document uses different SAP hosts for the two GET examples. Default both to the current host used by its all-document endpoint and the app’s posting API: `1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com`. Keep each address editable in API Settings; confirm the filtered GET during verification rather than assuming the older host is needed.
- Read rows from `value` and follow SAP pagination when supplied so “View All” does not silently stop at the first page.
- Wait for the shared connection settings before requesting data. Send the configured SAP path through `/api/odata`; do not hardcode the new service in middleware.
- These are read-only GET requests: no payload, no CSRF fetch, and no new cookie functionality. Keep SAP passwords out of the browser and code.

## Technical details
- Add `/grn/material-documents` using the existing GRN screen-access guard; do not change permission policies.
- Add a focused material-document read hook and pure helpers for filtered paths and stable composite item identity (document/year/item/Gate ID).
- Persist the new API definitions without overwriting existing API settings or posting/cancellation endpoints.
- Record the new read-flow architecture in AGENTS.md and track implementation in roadmap.md.

## Verification
- Test the exact documented Gate ID filter, escaping, response mapping, pagination, and preservation of separate items belonging to one material document.
- Verify signed-in navigation, all-document loading, Gate ID lookup, material-document search, clearing filters, refresh, empty results, and errors.
- Check desktop and phone layouts, including the reported 1092 × 557 viewport, for contained tables and accessible controls.
- Attempt only read-only SAP GET verification through the configured connection. If SAP cannot be reached, report that limitation and verify the screen using intercepted responses; never claim a live connection was verified from simulated data.
- Do not post, update, or cancel any SAP document. Publishing is a separate action.