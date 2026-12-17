# Highlight the top-bar Plant selector and offer invoice previews

## Goal
Make it obvious where users should act when an extracted receipt's plant does not match the selected workspace, and let them view the original invoice without losing their place.

## User experience
1. Keep opening Create DMR with the extracted invoice, header and line items.
2. While the receipt has an out-of-workspace plant, highlight the existing top-bar Plant selector with a clear error border, subtle tinted background and warning icon. Do not highlight the Role selector.
3. Show concise guidance associated with that selector: “Invoice plant: 2007. Select a matching workspace plant.” Use actual values, not fixed sample codes. For multiple receipt plants, direct the user to correct header/items rather than suggest a single workspace switch.
4. Add “Go to Plant selection” to the existing warning banner. It scrolls to and focuses the top-bar selector; it does not change the workspace or send any SAP request.
5. Retain the banner, Plant field explanation and blocked Save until the existing plant validation passes. Remove the top-bar highlight when the mismatch clears or the user leaves the create screen.
6. Apply the same guidance to DMR, DSR and DER. Keep it readable on small screens and usable by keyboard without flashing animation or color-only meaning.
7. Keep the actual mismatch message visible beside/below the highlighted top-bar Plant selector, not only in a tooltip or information popup. Retain the form banner for full context.

## Invoice viewing
- The current OCR invoice View action opens a new browser tab. Offer two clearly labelled actions per original file: “View in popup” and “Open in new tab”.
- “View in popup” opens a large read-only dialog on Create DMR with the filename, PDF preview, Close control and “Open in new tab” fallback. Images also preview in the dialog.
- Keep the form and extracted values unchanged when opening or closing the popup. Keep the file list and both viewing actions available for every original invoice page/file.
- Use the existing temporary local file URLs. Do not upload files, make them public, or save/create anything simply to view them.
- If the browser cannot display an embedded PDF, show clear guidance to open it in a new tab.

## Safety and boundaries
- Show only existing assigned/selectable plant choices. Do not add permissions, invent a missing plant, or automatically select one.
- Preserve existing busy-operation and unsaved-change confirmations. The current workspace-change flow warns that unsaved entries will be discarded and remounts the screen; this update must not promise that switching workspace preserves the form.
- Do not change OCR extraction, SAP payloads, posting, settings, or database data.

## Technical details
- Publish a transient, create-screen-scoped plant warning from DMRNew using the existing plant validation; clear it on unmount and when resolved.
- Consume that warning in AppShell/WorkspaceSelectors, supporting both the single Select and admin multi-plant checkbox selector.
- Associate the guidance with the actual Plant control using accessible descriptions and a stable focus target; use semantic theme tokens for presentation.
- Keep mixed-plant errors distinct from a workspace mismatch and retain existing authorization checks.
- Extend DmrOcrFiles with the existing shared Dialog, local PDF/image preview and both viewing actions; preserve object-URL lifecycle cleanup and safe new-tab links.

## Verification
- Add focused tests for mismatch activation, matching-plant clearance, route/unmount cleanup, mixed-plant guidance and unchanged Save blocking.
- Check the running signed-in preview at desktop and phone sizes: OCR transfer, highlighted Plant selector, banner focus action, keyboard use, existing change confirmation and no unintended SAP writes.
- Test popup open/close, exact original-file selection, both viewing options, preserved form values and local URL cleanup. Check PDF/image previews and new-tab behavior on desktop and phone without storage or SAP writes.
- Confirm the final build check and focused tests pass.

## Deployment
Frontend-only update. The operator must deploy the updated frontend to Quality/Production; no migration or function update is needed.
