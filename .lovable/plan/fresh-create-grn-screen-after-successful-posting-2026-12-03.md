# Fresh Create GRN screen after successful posting

## Confirmed behavior
The successful-post path already clears the Gate selection, header, items and validation before showing the success message. The header and item tabs use initial defaults rather than reset-controlled values, and this path does not request a Gate list refresh.

## Changes
1. **Clear immediately on success:** restore the screen to its initial state—blank Gate ID and PO search, no selected DMR/status, default header values and dates, one empty item row, no selected item or validation errors.
2. **Restore the starting view:** return to the General header tab and default Material item tab, and return the page and item table scroll positions to their starting positions.
3. **Reload Gate IDs from SAP:** start a read-only refresh after successful posting so subsequent selection uses updated Gate data/status. Do not auto-select the posted Gate or refill cleared fields. A refresh failure must not undo a successful post or restore the previous form.
4. **Keep the receipt:** capture posted details before clearing; preserve the existing success message and receipt preview with Print and Cancel. Closing or printing the receipt must leave the screen fresh and send no additional writes.
5. **Preserve other behavior:** rejected posts and confirmation No keep entered values, selections and tab position. Keep saved SAP API settings, configured payloads, Display protections and cancellation behavior unchanged. Do not reload the browser or sign the user out.

## Technical details
- Keep the change focused on `GRNCreate.tsx`, using the existing reset function and `useSapProxy.refresh` rather than adding middleware or database changes.
- Control tab state explicitly and reset scroll through screen-scoped references; protect reset against stale Gate and PO lookup responses.
- Record the approved work in `roadmap.md` during implementation; update `AGENTS.md` only if a new structural rule is introduced.

## Verification
- Add focused tests for immediate successful reset, Gate refresh, preserved receipt data, stale-read protection, refresh failure and rejection/No retention.
- Verify signed-in desktop and phone flows with intercepted SAP responses: populate a Gate, change tabs and scroll, post successfully, check fresh fields and updated Gate data, then Print/Cancel the receipt without another write.
- Run relevant GRN tests and check preview errors. No live SAP writes during verification.
