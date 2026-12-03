# Respect saved GRN request fields

## What the evidence shows
- Both screenshots contain `PostingDate` and `StorageLocations`, but no `Serials` property.
- The uploaded posting log contains `PostingDate: "2026-12-30"`, `StorageLocations: "10:ST00"`, and an added `Serials: "10:' ' "`. The date and location match the single-line screenshot, not the multiple-line screenshot.
- The current automatic request builder always adds `Serials`. This comes from the earlier all-items/blank-serial behavior, not from the JSON shown in these screenshots.
- Automatic mode selects the single template for one nonblank item and the multiple template for more than one. The log alone cannot establish the selected Gate's actual item count.
- SAP rejected this request with HTTP 400 and `CX_SXML_PARSE_ERROR`. That response does not establish whether `Serials`, the action's parameter contract, or a transport difference caused the rejection. The repository middleware already serializes JSON and forces `Content-Type: application/json`; the locally running version has not been verified.

## Proposed change
1. Make automatic posting respect the fields in the selected saved JSON: when `Serials` is absent, do not add it. When present, continue sending entered serials and the existing quoted-space placeholder for blank serials on every actual item.
2. Keep storage-location expansion for every actual item, existing numbering rules, and the configured posting date. Preserve other saved properties and explicit-JSON behavior. Do not restore a fixed three-item limit.
3. Check the settings save/read flow and selected Gate's nonblank item count so the correct single or multiple template is used after saving and refreshing.
4. Investigate the SAP rejection separately by comparing the local middleware version and the action's declared parameters/request types using read-only evidence. Do not assume the extra field is the sole cause, change authentication, or hardcode SAP-specific names.

## Verification
- Add tests for the exact single-line screenshot: a single item numbered `10` produces only `PostingDate: "2026-12-30"` and `StorageLocations: "10:ST00"`.
- Test the multiple-line screenshot with four actual items: four location mappings, `PostingDate: "2026-12-01"`, and no `Serials` property.
- Retain tests for configured serials, entered/blank serial values, numbering, missing locations, template selection, and settings preservation.
- Verify save → return to GRN → prepare post through the signed-in screen with intercepted requests, including rejection retaining edits. No live SAP writes during verification.
- Report the exact files changed and distinguish the corrected request mismatch from any SAP rejection that remains unverified.

## Technical scope
Keep request changes in the shared pure GRN helper and its focused tests; adjust settings handling only if a verified save/read problem requires it. Middleware changes require separate evidence of a transport defect and must preserve deployment configuration and secret handling.