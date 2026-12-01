# Create GRN: Display-only action

## Requested changes
- Remove **A02 Change** from the Action dropdown. Keep Goods Receipt, Display, and Cancel.
- When **A03 Display** is selected, make all document fields, item-table values, and fields in every item-detail tab read-only. Disable editable dropdowns and checkboxes without hiding their values.
- Disable Post and hide Add Line/Delete in Display mode. Guard the submit handler so Display cannot send a posting or cancellation request.
- Keep Action and Gate ID selection available so users can choose a document and leave Display mode. Keep tabs, row selection, line navigation, and Reset available for browsing or clearing the screen.
- Restore the existing editing and posting/cancellation behavior when switching to Goods Receipt or Cancel; preserve displayed values when switching actions.

## Technical details
- Update the action choices and apply a shared Display-mode condition throughout `src/pages/GRNCreate.tsx`, including header controls, table cells, and all item-detail controls.
- Add focused tests for allowed actions and the Display-mode write restriction. No SAP API settings or middleware changes are needed.

## Verification
- Select Display and a Gate ID; confirm header and item data remain visible, but cannot be edited through typing, dropdowns, or checkboxes.
- Browse every detail tab and switch lines; confirm browsing still works and Post/Add/Delete cannot modify data or send a write.
- Switch back to Goods Receipt and confirm editing becomes available again.
- Check desktop and phone layouts and run the relevant tests. Do not create, update, or cancel a live SAP document during verification.
