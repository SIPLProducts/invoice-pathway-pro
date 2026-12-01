# Blank fields: neutral grey line, red only for missing mandatory

## What you'll see
- A blank field no longer looks mandatory: its bottom line becomes a faint grey instead of orange, on every screen.
- A required field that is still empty turns red when you try to save or submit, and stays red until you fill it.
- Fields you have filled keep the current soft teal radiant underline. Read-only and disabled fields stay plain grey.

## How it works
The orange is one shared "blank field" accent, so a single token change covers the whole app:

```text
blank        -> faint grey bottom line   (was orange)
filled       -> teal radiant underline   (unchanged)
required+empty after Save/Submit -> red  (unchanged)
read-only / disabled             -> plain grey (unchanged)
```

- `src/index.css`: the `--field-empty-border` token is re-pointed from orange to a soft neutral grey, in both the light and dark theme blocks. The rule that paints blank fields reads this token for both the bottom line and the focus accent, so both update together.
- The missing-mandatory rule already paints red through the existing error colour and is left as-is; it is driven by the field's `aria-invalid` state, which forms set when a required value is missing at save time.
- `src/lib/fieldState.ts` (the blank / filled / required-missing decision) is not changed, so no form's required rules, draft allowances, or SAP payloads change.
- Two test names in `src/test/fieldState.test.ts` mention the old colour and are reworded; their assertions stay.
- The amber highlight on changed rows in Update DMR means "you edited this line", not "required", so it stays.

## Verification
- Create GRN: blank Delivery Note, Bill of Lading, GR/GI Slip No. and Header Text show grey; filled ones show teal; Post with a missing serial shows red.
- Create DMR, Update DMR and Service Entry Sheet forms checked the same way.
- Light and dark themes, desktop and phone widths.
- Field-state tests and the preview build run clean.

## Open choice
The red-on-missing behaviour currently appears after you press Save/Submit. If you would rather a required field show red immediately while it is empty, say so and I will switch it.
