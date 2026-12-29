# Create GRN Item OK row selection

## Item table
- Add a dedicated **Item OK** column immediately after **Line** in both the normal table and **Full item details**.
- Put an **Item OK** checkbox and a delete icon in each row. DMR-loaded rows and newly added lines are checked by default.
- Add a header checkbox for **check all / uncheck all**: fully checked when every row is selected, indeterminate when only some are selected, and cleared when none are selected.
- Keep unchecked rows visible and editable, but exclude them from posting.
- The row delete icon removes only that row from the local table, renumbers the visible Line values, and keeps the expanded item detail on the correct row. It must not send any SAP request.
- Remove the **Delete** button from the Items card header. Keep **Add Line** and **Full item details** unchanged.
- Avoid a duplicate OK column in Full item details; any expanded-detail Item OK control stays synchronized with the same row state.
- In Display mode, Item OK controls are read-only and row deletion is unavailable.

## Check and posting behavior
- Add pure helpers for checked-row filtering and check-all/uncheck-all updates.
- Use only checked rows for **Check**, **Prepare posting**, and **Post**, including validation, line-item count, automatic single/multiple template selection, generated request values, confirmation details, and the success receipt snapshot.
- Block Check/Prepare/Post with a clear message when no Item OK row is checked.
- Preserve SAP item numbers and existing quantity, storage-location, unloading-point, date, and header contracts for the selected rows.
- Keep exact explicit configured JSON payloads unchanged. Cancellation, approvals, permissions, middleware, SAP settings, and the database schema are not changed.

## Verification
- Add unit tests for default-checked rows, individual unchecking, check all, uncheck all, mixed-row request generation, no-checked-row validation, and local row deletion.
- Extend the existing Create GRN tests to confirm that Prepare/Post send only checked rows and that deleting a row does not call SAP.
- Check the running app with a multi-line DMR: all rows initially checked, partial selection reflected in the header checkbox, unchecked rows excluded from the prepared request, row delete removing only that row, and the card-header Delete button absent. Use mocked SAP requests for browser verification.
