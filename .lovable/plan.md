# Match the login right panel to the reference

## Design changes
- Restyle only the login page’s right panel; leave the left branding panel unchanged.
- Match the reference’s pale blue-gray background, softly rounded raised form, light edge highlights, and layered shadows.
- Add the circular embossed user icon above a centered heading and supporting text.
- Give the Company, SAP User ID or email, and Password fields the reference’s raised appearance, leading icons, and consistent spacing.
- Restyle the Sign in button to match the light raised button in the image, with clear focus, pressed, and loading states.
- Keep all existing labels, heading, supporting text, placeholders, Secure sign-in text, and administrator note unchanged.
- Preserve password visibility, password reset, validation, loading, and sign-in behavior. Do not add the reference’s Remember me checkbox or social-login buttons.

## Screen sizing
- Keep the full form visible and comfortable at the current 1092 × 557 screen size, using tighter spacing on short screens.
- On phones, show the same design at a width that fits the screen without horizontal overflow; allow vertical scrolling when necessary.

## Technical details
- Update `src/pages/Login.tsx` for the right-panel presentation only.
- Add scoped semantic colors and shadow tokens in `src/index.css`, with theme-aware values; use the existing Button and Input components.
- Do not change sign-in services, account settings, hosted sign-in pages, or other screens.

## Verification
- Compare the rendered right panel with the attached reference on desktop and phone sizes.
- Check that labels remain unchanged, fields and buttons are visible, password visibility works, and empty submission still shows validation.
- Check the preview for rendering errors. Do not submit real credentials or change any accounts.
