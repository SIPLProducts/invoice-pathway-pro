# Hide EntryType and add DMR Remarks

## Requested changes
- Hide **EntryType** from Create DMR, Change DMR, Display DMR, and All DMR’s header view/edit and table presentation.
- Keep EntryType internally: new DMRs retain the existing **IN** default, and editing an existing DMR does not overwrite its saved value.
- Add one optional, multiline **Remarks** field in the DMR header. Keep existing line-item Remarks separate.
- Save header Remarks with the DMR, retain them in Save Draft/resume, and show the saved value in Change DMR, Display DMR, and All DMR’s view/edit and reports.

## Confirmed from the code
- Create DMR renders configured extra header fields, which can include EntryType.
- The GateHeader creation helper already supports header `Remarks` and defaults EntryType to `IN`.
- The default header response fields include Remarks. Change DMR, Display DMR, and All DMR header editing use a shared header model.
- Header editing permits only configured writable properties and preserves the actual SAP property names.

## Implementation
1. Separate hidden EntryType data from visible DMR fields so hiding the input cannot remove its default, trigger an invisible required-field error, or change existing values.
2. Add Remarks to the shared header layout, resolving configured `Remarks` / `remarks` without duplicates. Use a multiline input in create and edit, and readable wrapping in display views.
3. Verify the configured create, update, and read contracts before enabling Remarks writes. Use the existing SAP Remarks property; preserve other saved API settings, endpoints, and payloads. Do not invent a writable property for unrelated services.
4. Carry Remarks through draft save/resume, creation, and changed-field updates. Read saved Remarks back through the existing SAP readers rather than keeping only a local value.
5. Keep Remarks visible and EntryType hidden in DMR-specific table/report presentation without changing other screens or line-item fields.

## Verification
- Test new DMR payloads retain `EntryType: IN` when the input is hidden, and existing EntryType values remain unchanged on edit.
- Test header Remarks survive draft/resume, creation, and changed-field updates with PascalCase and underscore-style field configurations.
- Verify Create → Save → Display → Edit → Refresh and All DMR presentation using controlled SAP responses; no live SAP writes during testing.
- Check desktop and mobile layouts, existing required fields, and duplicate-invoice validation.

## Deployment
Expected scope is frontend only, using the existing SAP Remarks property; no database migration or middleware change is planned. Report the exact changed files and any configuration requirement for Quality and Production after implementation.
