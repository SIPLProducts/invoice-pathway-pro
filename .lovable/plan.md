# Bottom-only fields and reference button effects

## Field appearance
- Remove the top, left, and right borders from input fields, dropdowns, and text areas throughout the application.
- Keep a subtle bottom line on empty fields. Filled fields retain the light logo-teal gradient background and radiant bottom accent.
- Preserve field dimensions, readable values, read-only states, and clear error indicators. Keep a visible keyboard-focus indicator without restoring permanent borders.
- Preserve the soft raised sign-in panel and its spacing.

## Regular buttons: Pure Css Button Hover effect
- Follow example #2 in the supplied WebDEasy article: a separate color layer starts at the left edge and smoothly fills the button to the right when pointed at.
- Use the existing action-related gradients, with logo-teal for Sign in. Keep current button shapes and sizes rather than copying the example's pill shape or uppercase lettering.
- Keep labels and icons above the moving layer. Reverse the fill smoothly when the pointer leaves, and provide the same treatment for keyboard focus.

## Download, upload, and export buttons: Hover Glow Effect
- Follow example #1: show an animated gradient glow around these buttons on pointer hover or keyboard focus.
- Adapt the glow to the application's logo and action colors rather than introducing the example's black background and rainbow palette.
- Apply this treatment explicitly to file-transfer actions, including applicable icon-only controls; do not infer behavior from button wording.
- Retain current click behavior. This is a visual update only, not new upload or download functionality.

## Technical details
- Update shared form styles and native form-control coverage, including Create DMR and Create GRN.
- Replace the current background-size sweep with an isolated CSS fill layer in the shared button styling. Add an explicit reusable glow treatment for relevant controls.
- Keep colors, gradients, and shadows in semantic global CSS tokens. Preserve validation styling, disabled states, and reduced-motion support.
- Leave SAP requests, data, permissions, table spacing, and card layouts unchanged.

## Verification
- Check filled and empty fields, errors, keyboard focus, and button animation start/middle/end on desktop and phone layouts in light and dark themes.
- Check Sign in, regular action buttons, and representative download/upload/export controls without sending SAP writes.
- Confirm the glow does not cover labels, neighboring controls, or get clipped by its container; run the existing regression tests and check the preview compilation results.

Reference reviewed: https://dev.to/webdeasy/top-20-css-buttons-animations-f41 — #2 Pure Css Button Hover effect and #1 Hover Glow Effect.
