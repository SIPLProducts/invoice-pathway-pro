# Clear Plant guidance and top-bar highlight

## Changes
1. Remove the **Select Plant** button from the OCR target-plant card shown in your screenshot. Keep the target plant visible.
2. Replace the long explanation with: **“Select or change the Plant in the top navigation bar before extracting your invoice.”**
3. When the user clicks the top-bar Plant dropdown, gently pulse its border so the border highlight comes and goes. Apply this to both single-plant and multiple-plant dropdowns, not the Role dropdown.
4. Keep the highlight while the Plant dropdown is open or focused, and return to the normal border when it closes and loses focus. Respect reduced-motion preferences with a steady border instead of animation.
5. Keep existing invoice-data preservation, plant validation, extraction eligibility and Create DMR mismatch messages unchanged. Do not add another navbar error message.

## Technical details
- Update the OCR target-plant card in `src/pages/OCRCapture.tsx`.
- Add a scoped Plant-trigger presentation hook in `src/components/WorkspaceSelectors.tsx` and a CSS border animation in `src/index.css`.
- Support the existing single-select and checkbox multi-select controls without changing selection behavior.

## Verification
- Check that the OCR card has the shorter message and no Select Plant button.
- Check both Plant dropdown variants for a pulsing border on interaction and a normal border afterward; confirm Role is unaffected.
- Check reduced-motion behavior and small-screen layout.
- Run relevant existing tests and check the preview; confirm switching Plant still retains uploaded files and extracted receipt data.
