# Coordinated file buttons and one shared hover animation

## Button colors

- **Download PDF:** light mint-green at rest, with a slightly deeper green fill on hover and readable text.
- **Download Excel:** stronger green at rest, with a darker green left-to-right fill and white text on hover.
- **Upload PDF / Image:** professional deep navy at rest with white text and a lighter navy fill on hover, clearly distinct from the green downloads.
- Apply the same coordinated upload treatment to matching upload/import controls wherever they appear.
- Add dedicated semantic PDF, Excel, and upload color tokens so these choices remain consistent in light and dark modes without affecting success, warning, or destructive buttons.

## Shared hover animation

- Use the Manual Entry button’s left-to-right start-and-fill animation for every action button, including Save Draft and Submit to SAP on New DMR Entry.
- Replace the separate glow-only hover on download, export, upload, import, and install buttons with that same fill animation.
- Keep labels and icons readable during rest, hover, keyboard focus, pressed, preparing, success, error, and disabled states.
- Preserve reduced-motion behavior and stable button widths.

## Scope and verification

- Update the shared button styles and file-action control, assign the PDF and Excel variants in All DMR, and migrate remaining glow-effect action buttons to the shared fill treatment.
- Check All DMR and New DMR Entry first, then audit the other screens for conflicting hover overrides.
- Verify desktop/phone appearance, dark mode, keyboard focus, reduced motion, and real PDF/Excel downloads. No SAP writes or workflow changes.

## Technical files

- `src/index.css` — semantic PDF/Excel/upload colors and shared animation.
- `src/components/ui/button.tsx` — button variants and common effect.
- `src/components/ui/file-action-button.tsx` — matching file-action behavior and state colors.
- `src/pages/SapGateEntries.tsx` — light-green PDF and green Excel assignments.
- `src/components/OcrCaptureCard.tsx` — navy Upload PDF / Image treatment.
- Small cleanups only in screens still requesting the old glow effect or using matching upload/import controls.
