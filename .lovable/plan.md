# Radiant light buttons: Save Draft, Submit to SAP, Download Excel

Make these three buttons use the same light radiant treatment Download PDF already has: a soft tinted background at rest, the action's colour in the label and icon, and the left-to-right radiant gradient sweep with white text on hover.

## What changes

1. **Shared radiant resting background** (`src/index.css`)
   - Add light radiant rest gradients for the success and Excel actions, mirroring the existing PDF one, with dark-mode equivalents.
   - Let the outline presentation take its resting background from a per-action token instead of a single generic tint, so each action keeps its own radiant look.
2. **Button variants** (`src/components/ui/button.tsx`)
   - Download Excel moves from the solid strong-green fill to the radiant light treatment.
   - Add a soft success variant used by save/submit actions.
3. **New DMR Entry screen** (`src/pages/DMRNew.tsx`)
   - Save Draft and Submit to SAP use the soft success variant.
   - Labels, icons, loading text, disabled rules, and click behaviour stay exactly as they are.

## Result

- At rest: Download PDF, Download Excel, Save Draft and Submit to SAP all read as soft radiant green pills with coloured text.
- On hover: the radiant gradient fills left to right and the text turns white, the same animation everywhere.
- Dark mode, phone widths, keyboard focus and reduced motion keep working.
- No SAP request, payload, validation or download behaviour changes.

## Technical details

- `src/index.css`: new `--button-success-rest` and `--button-excel-rest` tokens (light + `.dark`); `.button-outline` background becomes `var(--button-rest, <current tone tint>)`; `--button-rest` mapped per action (pdf, excel, success-outline). The existing `.button-fill` sweep already applies to outline buttons, so no animation work is needed.
- `src/components/ui/button.tsx`: `excel: "button-excel button-outline border"`; new `successSoft: "button-success button-outline border"`.
- `src/pages/DMRNew.tsx`: `variant="successSoft"` on Save Draft and Submit to SAP.
- Verification: `oj typecheck -b --noEmit`, project tests, and a signed-in Playwright pass at 1092x557 and 390x844 checking resting colour, hover frames, dark mode, and that both real downloads still start with no SAP write.

## Open points

- Scope: only these three buttons, or every save/submit/export button across the app.
- Emphasis: all three identical, or Submit to SAP kept stronger than Save Draft.
