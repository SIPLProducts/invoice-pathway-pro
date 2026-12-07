# Correct configured GRN JSON by line count

## Confirmed issue
The saved **Post Mat Doc Against DMR** configuration uses **Configured JSON by line count**, but both saved templates contain only `PostingDate` and `StorageLocations`. The code already has seven-field examples; the settings refresh updates field definitions without updating these saved JSON templates. Tests currently preserve the outdated two-field templates, so they did not catch this mismatch.

## Changes
1. Correct the saved **Single line item** JSON to:
   ```json
   {
     "PostingDate": "2026-11-30",
     "DocumentDate": "2026-11-28",
     "DeliveryNote": "INV-2026-0456",
     "ReceivedBy": "RAMESH",
     "StorageLocations": "10:ST00",
     "UnloadingPoints": "10:GATE1",
     "Quantities": "10:50"
   }
   ```
2. Correct the saved **Multiple line items** JSON to the exact seven-field example supplied, including `10:50,20:30,30:12.5`, the three storage locations and the three unloading points.
3. Add a narrowly scoped settings refresh for the verified old two-field templates, including when the header field definitions are already current. Do not overwrite unrelated/custom JSON, other APIs, URLs, credentials or posting mode. Keep edits saved after refresh.
4. Keep configured header values from the selected JSON; continue mapping actual item locations, unloading points and quantities through the existing line-count posting method. Do not hardcode these example values into screen-entry posting.

## Verification
- Test upgrades of both known saved templates, already-current header definitions, repeat refresh, and preservation of custom templates and unrelated settings.
- Test concrete outgoing seven-field requests for one and three items, including decimal quantity `12.5`, and expansion to additional actual items without dropping lines or changing SAP identifiers.
- Open both JSON tabs, save, reload, and confirm the saved values remain correct.
- Check the request through Check, Prepare posting and an intercepted Post; confirm the selected template is used and no `Serials` field is added. No live SAP posting during testing.
- Run relevant regression tests and check the preview for errors.

## Scope and report
Only this GRN configuration correction. Reuse existing configuration storage and SAP posting methods; no schema, authentication, endpoint or deployment changes. Report exact changed files, saved configuration changes and test results in chat only; no separate document.

### Technical scope
Expected changes: `src/lib/grnPostConfig.ts`, its tests, and affected line-count request tests. Update the editor/store only if required to ensure the corrected templates load and persist. Use the existing shared seven-field examples rather than duplicate defaults.
