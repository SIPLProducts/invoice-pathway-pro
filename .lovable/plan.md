# Highlight the top-bar Plant selector

## Goal
Make it obvious where users should act when an extracted receipt's plant does not match the selected workspace.

## User experience
1. Keep opening Create DMR with the extracted invoice, header and line items.
2. While the receipt has an out-of-workspace plant, highlight the existing top-bar Plant selector with a clear error border, subtle tinted background and warning icon. Do not highlight the Role selector.
3. Show concise guidance associated with that selector: “Invoice plant: 2007. Select a matching workspace plant.” Use actual values, not fixed sample codes. For multiple receipt plants, direct the user to correct header/items rather than suggest a single workspace switch.
4. Add “Go to Plant selection” to the existing warning banner. It scrolls to and focuses the top-bar selector; it does not change the workspace or send any SAP request.
5. Retain the banner, Plant field explanation and blocked Save until the existing plant validation passes. Remove the top-bar highlight when the mismatch clears or the user leaves the create screen.
6. Apply the same guidance to DMR, DSR and DER. Keep it readable on small screens and usable by keyboard without flashing animation or color-only meaning.

## Safety and boundaries
- Show only existing assigned/selectable plant choices. Do not add permissions, invent a missing plant, or automatically select one.
- Preserve existing busy-operation and unsaved-change confirmations. The current workspace-change flow warns that unsaved entries will be discarded and remounts the screen; this update must not promise that switching workspace preserves the form.
- Do not change OCR extraction, SAP payloads, posting, settings, or database data.

## Technical details
- Publish a transient, create-screen-scoped plant warning from DMRNew using the existing plant validation; clear it on unmount and when resolved.
- Consume that warning in AppShell/WorkspaceSelectors, supporting both the single Select and admin multi-plant checkbox selector.
- Associate the guidance with the actual Plant control using accessible descriptions and a stable focus target; use semantic theme tokens for presentation.
- Keep mixed-plant errors distinct from a workspace mismatch and retain existing authorization checks.

## Verification
- Add focused tests for mismatch activation, matching-plant clearance, route/unmount cleanup, mixed-plant guidance and unchanged Save blocking.
- Check the running signed-in preview at desktop and phone sizes: OCR transfer, highlighted Plant selector, banner focus action, keyboard use, existing change confirmation and no unintended SAP writes.
- Confirm the final build check and focused tests pass.

## Deployment
Frontend-only update. The operator must deploy the updated frontend to Quality/Production; no migration or function update is needed.
