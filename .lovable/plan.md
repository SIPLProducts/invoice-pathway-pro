# GRN PO search and selected Gate data

## Requested result
In **Create GRN — Post Mat Doc Against DMR**, enter **460000025** and click Search (or press Enter). Show the matching Gate IDs in **Selection**. After choosing a Gate ID, populate the existing GRN header, vendor details and item table with that DMR’s available data, like Service Entry selection. Search alone must not populate quantities or post anything.

## Confirmed current behavior
- GRN uses its configured **Get GRN Gate IDs By PO Number** GET for PO search; Service Entry filters a fully expanded DMR collection.
- GRN already has a Gate-selection mapping, but it uses cached DMR rows when the Gate is present and only fetches expanded data when the Gate is absent. A present row is not checked for complete items.
- The GRN PO field currently supports the Search button, not Enter-to-search.
- The default PO lookup endpoint excludes `GR POSTED` and `SES POSTED`. The saved endpoint and live SAP results for **460000025** have not yet been verified, so the cause of any missing Gate is unconfirmed.

## Plan
1. **Verify the actual PO result.** Inspect the saved GRN lookup and DMR read settings, then perform read-only checks for PO **460000025**. Distinguish no matching records, configured status exclusions, and a failed SAP read. Do not silently change saved endpoints or remove status filters.
2. **Make PO search consistent.** Use the same search action for the Search button and Enter. Show unique matching Gate IDs, loading, errors and a genuine empty result clearly. Clear the previous Gate and its displayed data when starting a different search; ignore cancelled or outdated results.
3. **Load the selected DMR completely.** Resolve a chosen Gate through the configured cookie-free, paginated DMR reader with its configured item expansion, rather than relying on an incomplete cached row. Fill only that Gate’s available header, supplier/vendor, reference, date, plant and item values into the existing GRN fields. Preserve the selected action and posting date, and keep unknown values blank rather than inventing data.
4. **Preserve existing safeguards.** Keep Clear/Reset, Display read-only behavior, posting/cancellation requests, success refresh and receipt behavior unchanged. Searching and selecting must send GETs only; existing posting confirmation remains required.

## Technical details
- Keep SAP paths, keys, response paths and item navigation derived from saved API settings; no service-specific middleware changes.
- Keep the Gate-to-GRN mapping and completeness handling in small pure helpers, using the shared normalized property reader.
- Use cancellable configured reads and guard both the Gate data and form state against stale responses.
- Do not change Service Entry’s separate matching or save behavior.

## Validation
- Add focused tests for PO **460000025** matching distinct Gates, Enter/button equivalence, selected-Gate header/item mapping, incomplete cached data, and stale reads after a new search or Clear.
- Run relevant GRN search, action, request and success-reset tests.
- Verify the signed-in flow on desktop and phone: enter PO → Search → choose Gate → inspect populated fields/items → Clear. Confirm there are no SAP writes.
- If SAP is unavailable or returns no eligible Gate for this PO, report that result explicitly; mocked checks will not be presented as proof of live SAP data.
