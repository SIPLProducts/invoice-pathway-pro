# Create DMR selection and retired APIs

Apply packaged incremental migration `0033_retire_unwanted_sap_apis.sql` once to Quality, then Production, using the existing migration procedure after backup. It deletes only ZUI_Gate_Service and ZMRB_Inward_Inspection configurations and blocks their reinsertion; it does not delete SAP documents, receipts or other settings. Regenerate packages with `deployment/scripts/package-backend.py` and verify SHA256SUMS.

Deploy the frontend with the existing environment preserved. Runtime changes: `src/lib/dmrCreateApi.ts`, `src/lib/dmrHeader.ts`, `src/lib/sapApisStore.ts`, `src/pages/DMRNew.tsx`, `src/pages/OCRCapture.tsx`. No middleware, function or storage changes are required.

Create and OCR select one explicitly named active POST creation API, preferring Create DMR (including trailing whitespace), then Create DMR Entry, then Create Gate Service / Create Gate Entry. Missing or ambiguous configuration cannot select a reader, updater or posting action. Item fields come only from the chosen creation request or its response fallback; no arbitrary default schema is inserted into SAP requests.

Ensure the target has its verified Create DMR POST configuration with configured item fields. The update configuration is not a substitute. Verify the line table and OCR quantities in all DMR/DSR/DER tabs using controlled data; do not test with live SAP writes without separate authorization. Retired names disappear from caches and imports as well.

Separate Quality/Production installation requires the server operator; this workspace does not have remote server access.