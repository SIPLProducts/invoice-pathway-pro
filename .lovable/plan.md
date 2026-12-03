# GRN PO search and selected Gate data

## Requested result
In **Create GRN — Post Mat Doc Against DMR**, enter **460000025** and click Search (or press Enter). Show all matching Gate IDs in **Selection**, including already-posted Gates for viewing, like Service Entry. After choosing a Gate ID, populate the existing GRN header, vendor details and item table with that DMR’s available data. Search alone must not populate quantities or post anything; already-posted Gates must not allow another goods-receipt post.

## Confirmed current behavior
- GRN uses its configured **Get GRN Gate IDs By PO Number** GET for PO search; Service Entry filters a fully expanded DMR collection.
- GRN already has a Gate-selection mapping, but it uses cached DMR rows when the Gate is present and only fetches expanded data when the Gate is absent. A present row is not checked for complete items.
- The GRN PO field currently supports the Search button, not Enter-to-search.
- The saved PO lookup endpoint excludes `GR POSTED` and `SES POSTED`. Read-only checks found **Gate 2003260001** for **PO 460000025**, with **SES POSTED** status and one item. The filtered GRN search returned no eligible Gates, while the complete DMR read included this Gate: the saved status exclusion explains why it is hidden.

## Plan
1. **Show related Gates regardless of posting status.** Search the complete, expanded configured DMR collection by exact PO number in the header or items, as Service Entry does. Include **2003260001** for **460000025** even though it is `SES POSTED`. Leave saved API endpoints and their status filters unchanged; separate selection visibility from permission to post.
2. **Make PO search consistent.** Use the same search action for the Search button and Enter. Show unique matching Gate IDs, loading, errors and a genuine empty result clearly. Clear the previous Gate and its displayed data when starting a different search; ignore cancelled or outdated results. Allow read-only PO/Gate searching in Display mode without enabling editing or writes.
3. **Load the selected DMR completely.** Resolve a chosen Gate through the configured cookie-free, paginated DMR reader with its configured item expansion, rather than relying on an incomplete cached row. Fill only that Gate’s available header, supplier/vendor, reference, date, plant and item values into the existing GRN fields. Preserve the selected action and posting date, and keep unknown values blank rather than inventing data.
4. **Protect already-posted Gates.** Show their existing DMR status, disable goods-receipt posting for `GR POSTED` and `SES POSTED`, and enforce the same restriction in Check and the submit guard. Keep cancellation behavior, Clear/Reset, Display read-only behavior, posting/cancellation payloads, success refresh and receipts unchanged. Searching and selecting must send GETs only; existing posting confirmation remains required.

## Technical details
- Keep SAP paths, keys, response paths and item navigation derived from saved API settings; no service-specific middleware changes.
- Keep exact-PO matching, Gate-to-GRN mapping, completeness handling and posted-status guards in small pure helpers, using the shared normalized property reader.
- Use cancellable configured reads and guard both the Gate data and form state against stale responses.
- Do not change Service Entry’s separate matching or save behavior.

## Validation
- Add focused tests for PO **460000025** returning **2003260001** despite `SES POSTED`, exact header/item PO matching, distinct Gates, Enter/button equivalence, selected-Gate header/item mapping, incomplete cached data, and stale reads after a new search or Clear.
- Test that both posted statuses block another goods-receipt post through the button and submit guard, while Display stays read-only and cancellation behavior is preserved.
- Run relevant GRN search, action, request and success-reset tests.
- Verify the signed-in flow on desktop and phone: enter PO → Search → choose Gate → inspect populated fields/items → Clear. Confirm there are no SAP writes.
- Recheck the live flow for **460000025 → 2003260001 → populated data**, with goods-receipt posting blocked. If SAP is unavailable, report that explicitly; mocked checks will not be presented as proof of live SAP data.
