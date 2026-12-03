# Automatically select the single Gate found by GRN PO search

## Requested result
Enter **410000810** in the GRN Post screen’s PO Number field and click Search or press Enter:
- Filter **Selection** to Gate IDs returned for that PO.
- **One distinct Gate:** automatically select it and load its related header, vendor details, status and items into the existing GRN fields.
- **Multiple Gates:** show the filtered choices and load data after the user selects one.
- **No Gates:** show the empty result without keeping another PO’s selected Gate or data.

## Confirmed current behavior
The existing PO search returns unique Gate IDs and displays them in Selection, but does not automatically select a single result. The existing Gate selection already maps DMR data into GRN fields; it fetches expanded DMR data only when the Gate is absent from the cached list. Live results for **410000810** have not yet been verified.

## Changes
1. Connect the Search button and Enter key to one PO-search action. Clear the previous selection and related data when a new search starts.
2. Return the completed search’s distinct Gate IDs to that action. Automatically select only when there is exactly one result, including when several returned item rows belong to the same Gate.
3. Use the same Gate-loading path for automatic and manual selection. Ensure the selected DMR has its complete configured item expansion before filling the existing fields. Preserve the selected action and posting date.
4. Cancel outdated PO/Gate reads on PO changes, Clear or Reset, so late results cannot select an old Gate or restore its data.
5. Preserve saved API endpoints, existing status filters, posting/cancellation payloads, confirmation, Display safeguards, receipts and successful-post refresh. This change does not broaden posted-Gate eligibility or change Service Entry.

## Technical details
Use the existing configured PO lookup and cookie-free paginated DMR reader. Keep single-result selection and Gate mapping in small testable helpers; derive SAP paths, keys and item navigation from settings, with no middleware changes.

## Verification
- Test **410000810** with one Gate, duplicate item rows for that Gate, multiple Gates, no results and SAP errors.
- Verify button and Enter behavior, complete selected-Gate data, and stale-result protection after PO changes/Clear/Reset.
- Run relevant GRN search, request, receipt and reset regression tests.
- Check the signed-in desktop and phone flow from PO input through automatic selection and visible populated fields, without posting to SAP.
- Check the live result for **410000810**; report any empty result, status-filter exclusion or SAP unavailability rather than inventing a Gate ID.
