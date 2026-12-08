# Rename the Manual posting target

## Change
- In **Approval Hierarchies → SAP posting → Posting target**, rename the visible **Manual** option to **Existing manual screens**.
- Keep the internal value as `Manual` so existing screen behavior, posting settings, and saved configuration remain compatible.
- Leave **GRN**, **SES**, and the separate **Posting mode → Manual** option unchanged.

## Technical details
- Update only `src/pages/admin/ApprovalHierarchyTab.tsx`.
- No database, SAP API, payload, approval, posting, or permission changes.

## Verification
- Check the dropdown on desktop and mobile and confirm the new label is visible.
- Confirm selecting it still disables automatic posting and that adding, deleting, and saving posting rows behave as before.
- Run the focused approval-hierarchy tests and check the preview for errors.
