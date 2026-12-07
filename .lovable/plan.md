# Mode of Transport dropdown

## Change
- On Create New DMR, replace the Mode of Transport text entry with a dropdown.
- Show **Select the mode** when blank, followed by these choices in order:
  1. ROAD
  2. WATER
  3. AIR
  4. SEA WATER
- Keep the current layout, required-field checks, and OCR review indicators.

## Compatibility
- Preserve the configured field key and submit the selected text through the existing SAP mapping.
- Do not change SAP endpoints, payload structure, authentication, database, or deployment settings.
- Do not silently clear or rewrite existing prefilled values.

## Technical details
- The field is grouped in `src/lib/dmrEntryForm.ts` and rendered by `FieldInput` in `src/pages/DMRNew.tsx`; add a field-specific dropdown using the existing shared select control.
- Recognize the configured transport key without changing other text fields. The shared receipt entry form will show the same dropdown wherever this field appears.

## Verification
- Test all four exact selection values and verify each remains under the original configured field key in the outgoing form data.
- Run the relevant existing form and SAP payload tests, then check the dropdown on desktop and phone.
- Report the exact changed files and test results in chat only.
