# Radiant light buttons across the application

Make all save, submit, and export buttons use the same soft radiant green treatment as Download PDF: a light gradient background at rest, readable green labels and icons, and the same left-to-right gradient fill on hover. Save Draft, Submit to SAP, and Download Excel will look identical; Submit to SAP will not have stronger emphasis.

## What changes

1. **Shared radiant resting background** (`src/index.css`)
   - Share Download PDF's resting gradient, label colour, and hover gradient across save, submit, and export actions, with dark-mode equivalents.
   - Keep the existing left-to-right fill animation and readable labels throughout the transition.
2. **Button variants** (`src/components/ui/button.tsx`)
   - Download Excel and the shared success variant move from solid gradients to the PDF-style soft radiant treatment.
   - Provide a shared export treatment for exports currently using other variants, without changing unrelated information buttons.
3. **Application-wide save, submit, and export controls**
   - Apply the same treatment in New DMR Entry, SES forms, header/item edit controls, approvals, and administration/settings screens.
   - Include PDF, Excel, Tracker export, API export, and other existing export controls.
   - Preserve labels, icons, loading text, disabled rules, confirmations, and click behaviour.
   - Keep upload/import controls in their existing distinct navy treatment; retain the shared fill animation. Do not recolour destructive, cancel, navigation, or sign-in actions.

## Result

- At rest: Download PDF, Download Excel, Save Draft, Submit to SAP, and equivalent save/submit/export actions share the same soft radiant green background and coloured text.
- On hover: the radiant gradient fills left to right and the text turns white, the same animation everywhere.
- Dark mode, phone widths, keyboard focus and reduced motion keep working.
- No SAP request, payload, validation or download behaviour changes.

## Technical details

- `src/index.css`: use semantic tokens shared with the PDF treatment for success and export resting/hover colours in light and dark themes. Preserve the existing fill layer and validation/disabled styling.
- `src/components/ui/button.tsx`: make success and Excel variants soft radiant; provide a matching export variant if needed.
- Audit page and component save/submit/export usages, updating variants and removing conflicting local colour overrides only where required. Keep presentation changes separate from action handlers.
- Verification: run relevant existing tests and check the preview's build result; verify signed-in screens at 1092×557 and 390×844, resting and hover states, keyboard focus, dark mode, reduced motion, and actual PDF/Excel/JSON downloads. Do not send live SAP writes or modify real records during visual checks.

## Confirmed choices

- Scope: all save, submit, and export buttons throughout the app.
- Emphasis: the same soft radiant green appearance as Download PDF; no stronger Submit to SAP styling.
