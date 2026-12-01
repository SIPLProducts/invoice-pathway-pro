# Button polish and download feedback

## What will change

### 1. Clear button backgrounds at rest
- Give outline, secondary, and ghost buttons a subtle action-colored background so they are visible before hover, including the Download PDF and Download Excel buttons in the screenshot.
- Keep primary actions on their existing semantic gradients; preserve readable text, borders, disabled states, keyboard focus, and light/dark-mode contrast.
- Keep the current interaction behavior: regular buttons fill from left to right, while download, upload, import, and export buttons use the existing glow effect.
- Preserve the sign-in panel, filled-field styling, table spacing, and all existing actions.

### 2. Download animation with real status
- Add a reusable file-action button for working downloads and exports.
- On click, prevent repeat clicks and show an animated download icon or spinner with **Preparing…** inside the same button, without changing its width or moving nearby controls.
- After the file is generated and the browser download starts, show a success check with **Download started**, then gently return to the normal label.
- If generation fails, restore the button and retain the existing error message; never show success for a failed or placeholder action.
- Remove the separate “Creating PDF…” indicator from All DMR once the feedback is inside its button.
- Respect reduced-motion settings and preserve accessible labels for icon-only buttons.

### 3. Consistent application-wide use
- Apply the shared treatment to All DMR PDF/Excel downloads, SAP Tracker export, and other functioning download/export controls found during implementation.
- Keep upload/install actions visually consistent without falsely labeling installation or file selection as a completed download.
- Make only presentation and feedback changes—no SAP endpoints, payloads, permissions, data, or credentials will change.

## Technical approach
- Extend the shared button styling in `src/components/ui/button.tsx` and semantic CSS in `src/index.css`.
- Add a small reusable file-action button component for idle, preparing, success, and error states.
- Update `src/pages/SapGateEntries.tsx`, `src/pages/Tracker.tsx`, and other pages with real export handlers to use it.
- Keep download generation and file formats unchanged.

## Verification
- Run the existing tests and production build.
- In the browser, click real PDF and Excel downloads and confirm non-empty files of the correct type.
- Check repeat-click prevention, success and failure states, keyboard focus, reduced motion, light/dark mode, and desktop/phone layouts.
