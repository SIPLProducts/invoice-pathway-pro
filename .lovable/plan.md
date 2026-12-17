# Keep plant guidance on the create screen and preserve invoice data

## Changes

1. Remove the extra Plant error message, warning icon, red background and error outline from the top navigation. Keep the normal Plant selector and the existing “Go to Plant selection” action.
2. Keep one concise, visible mismatch message on Create DMR: “Invoice plant: 2007. Selected plant: 2008. Select the matching plant above.” Keep the explanation available through the existing information control rather than repeating long messages. For receipts with different header/item plants, explain that those values must be corrected instead.
3. Preserve the current header values, line items, quantities, manual edits, extracted invoice information and original-file previews when the user changes the top-navigation Plant on Create DMR, DSR or DER. Do not clear the form or replay OCR values over subsequent edits.
4. Recheck the retained receipt against the newly selected workspace. When its plant matches, remove the plant warning and plant-related save block. Other required-field, permission and invoice checks still apply. If it still does not match, retain the data and keep saving blocked.
5. Preserve this form during Plant-only changes, not as a blanket change to every screen or Role changes. Retain existing assignment restrictions, permission checks and protection against changing workspace during an active operation. If a new workspace does not grant access to the create screen, do not bypass that restriction.
6. Keep both original-file viewing options: popup and new tab. Changing Plant must not remove the original files or invalidate their previews.

## Technical details

- The current navigation publishes a duplicate plant warning through `workspaceEdits` and displays it in `WorkspaceSelectors`; remove the create-screen publisher and navigation warning presentation while retaining the focus helper.
- `AppShell` currently clears navigation state during a workspace change and keys the page container by the full workspace scope. That remount discards local form state. Introduce a narrowly scoped Plant-change preservation policy for the receipt-create screen so it keeps its page instance and incoming invoice state. Role/user/access changes must retain their normal security behavior.
- Update the workspace-change guard to distinguish Plant changes from Role changes. Do not display a discard confirmation for a Plant change that actually preserves this form; leave the existing discard behavior elsewhere unchanged.
- Cancel or reset old-plant lookups and revalidate under the new scope without replacing header/items or original attachments. Do not add browser-persisted invoice copies, tables, uploads or SAP writes.

## Verification

- Add focused tests for DMR, DSR and DER: mismatch → matching Plant preserves edited header values, line quantities and original files; the warning clears and the plant block lifts.
- Test a change to another nonmatching Plant: data stays visible and saving remains blocked.
- Test mixed header/item plants, multi-plant selection, Role changes, denied screen access and active operations so existing safeguards remain intact.
- Check the running app: only the create-screen message appears; use “Go to Plant selection”, select the matching assigned Plant, and confirm the exact invoice values remain.
- Open the same original PDF in popup and new tab after changing Plant. Confirm no SAP creation or posting occurs during switching or viewing.
- Run relevant tests and verify the latest build checks before completion.
