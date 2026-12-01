# Clear, consistent buttons across all screens

## What needs improvement

- Download buttons currently keep dark teal text on a pale center while the outer glow becomes darker on hover, making the label unclear in the supplied screenshots.
- Button styling varies between screens: some file actions use the shared progress control, others use plain buttons, and some icon-only downloads appear only on hover.
- All DMR’s PDF button is disabled until exactly one row is selected, but the reason is not visible near the button.

## Changes

1. **Fix shared button readability**
   - Give every button clear resting text, icon, border, and background contrast.
   - Keep the existing semantic colors: teal for general actions, green for success, blue for information, amber for warning/reset, and red for destructive actions.
   - Preserve the left-to-right fill animation for regular buttons, with high-contrast text throughout hover, keyboard focus, and press states.
   - Keep disabled buttons recognizable but clearly unavailable, without making their labels disappear.

2. **Make download and upload actions clear**
   - Use a stronger semantic-gradient center on hover/focus with light, readable labels and a restrained outer glow.
   - Apply one consistent file-action appearance to download, export, upload, import, and install controls.
   - Preserve real export behavior: Preparing, Download started, error recovery, and duplicate-click prevention; never show success for failed or placeholder actions.
   - Keep file-action widths stable and make icon-only file controls visible and clearly labelled for assistive technology.

3. **Audit every application area**
   - Check Dashboard, OCR Capture, Create DMR, Update DMR, All DMR, DMR details, Create GRN, All Mat Doc, GRN, Create SES, SAP Tracker, Approvals, Documents, Reports, SAP settings/editor/monitor, User Management, login/reset password, dialogs, pagination, and navigation controls.
   - Remove only conflicting custom hover/color classes; preserve each screen’s current actions, permissions, validation, and SAP behavior.
   - Add a small selection hint for All DMR PDF export so users know to select one DMR.

4. **Verify the result**
   - Visually check resting, hover, focus, pressed, disabled, preparing, success, and error states on desktop and phone sizes in light and dark modes.
   - Check keyboard focus and reduced-motion behavior.
   - Exercise real downloads where available and run the existing tests and build checks. No live SAP writes.

## Technical scope

- Centralize the treatment in `src/components/ui/button.tsx`, `src/components/ui/file-action-button.tsx`, and semantic tokens/styles in `src/index.css`.
- Make small page-level cleanup changes only where custom classes or hover-hidden controls bypass the shared treatment.
- No backend, API payload, database, authentication, or deployment changes.
