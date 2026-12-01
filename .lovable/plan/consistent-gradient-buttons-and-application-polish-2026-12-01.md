# Consistent gradient buttons and application polish

## Button appearance
- Keep the soft raised Sign in design at rest; when hovered, show a clear teal gradient matching the Rithwik logo, with contrasting text and a subtle raised highlight.
- Apply a consistent button treatment throughout the application:
  - **Main actions and sign-in:** logo teal.
  - **Save, create, post and confirm:** green/teal success gradient.
  - **View, search, refresh and download:** blue/teal informational gradient.
  - **Reset and caution actions:** amber gradient.
  - **Delete and document cancellation:** rose/red gradient.
- Secondary buttons remain restrained at rest, becoming clearly colored on hover or keyboard focus. Main action buttons can retain their colored fill at rest.
- Keep plain navigation links lightweight; icon buttons receive subtle matching highlights rather than oversized effects.
- Make colors reflect the actual action: Cancel GRN is destructive, while closing a dialog or going back remains neutral.

## Overall look and feel
- Polish shared buttons, form focus outlines, tabs, navigation states and popup action buttons with coordinated semantic colors, consistent borders and restrained shadows.
- Keep text and table data readable; preserve the recently improved All DMR row colors and GateStatus badges.
- Keep current screen layouts, field labels, button sizes, page content and the raised sign-in panel design. This is visual polish, not a screen redesign.
- Use short, smooth transitions without moving buttons or shifting layouts. Respect reduced-motion preferences.
- Maintain clear disabled/loading states with no misleading hover effects; provide visible keyboard focus and usable touch states.

## Technical details
- Define reusable gradient, foreground, border and shadow tokens in `src/index.css`, with light/dark equivalents; use the logo teal consistently in both themes.
- Extend the shared `Button` variants with success, informational and warning treatments, retaining existing variants and assigning appropriate variants at action call sites.
- Update the login-specific hover override so it uses the shared brand-gradient tokens instead of the current plain background change.
- Audit page-specific button overrides and shared popup controls so they do not suppress the new styles. Use shared design components rather than a blanket rule targeting every HTML button.
- No changes to SAP requests, API settings, permissions, sign-in behavior, saved data or deployment settings.

## Verification
- Run existing tests and check the preview for errors.
- Verify Sign in hover, focus, password visibility and validation without sending a password reset.
- Verify representative DMR, GRN, All Mat Doc, SES and administration controls while signed in: action colors, disabled states, tabs and popup controls.
- Check the current desktop size and phone layout in light/dark modes; confirm readable text and no layout shifts or horizontal page overflow.
- Do not submit live SAP creates, updates, posts or cancellations. Publishing remains separate.
