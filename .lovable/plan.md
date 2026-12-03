# Include every GRN item in the posting request

## Confirmed behavior
- The current automatic setting selects the saved Single or Multiple JSON and sends that object unchanged. A four-item Gate can therefore send the three entries saved in the Multiple template.
- The existing screen-based helper already sends entered serials and uses the literal `' '` placeholder for missing serials, but the saved-template path bypasses it. Whether yesterday’s successful post used that path has not been verified.

## Requested change
1. Build `StorageLocations` and `Serials` for **every actual item** on the selected Gate, ignoring empty placeholder rows. Four actual items must produce four item mappings rather than the saved three-item example.
2. Send each item's entered serial number; if none is entered, send the existing SAP blank format, for example `4:' '`. Never generate sample serial numbers.
3. Use each item's storage location. Where the saved template specifies one common location such as `ST00`, allow that as the fallback for all items; otherwise require the missing location before posting rather than guessing.
4. Use sequential prefixes `1,2,3,4…` for the supplied template convention. Preserve support for explicitly configured SAP-item-number conventions and never change the original Gate item identifiers.
5. Preserve the selected template's `PostingDate` and all other properties. Change only the two item-mapping strings for automatic posting; keep legacy explicit JSON behavior and unrelated APIs unchanged.
6. Keep the Yes/No confirmation showing Gate ID and actual item count. Check and Post must use the same payload validation; failures retain entries, success still opens the print form after reset.

## Technical details
- Centralize dynamic mapping and blank-serial handling in pure GRN request helpers; avoid middleware or SAP endpoint changes.
- Keep saved JSON intact in settings and exports; treat its item lists as configuration for automatic posting, not a fixed limit on Gate items.
- Ensure receipt storage locations resolve through the same submitted prefix-to-item mapping, including Gates whose original item numbers differ from sequential prefixes.

## Verification
- Add focused tests for four items from a three-entry template, two items without an extra third entry, entered and blank serials, placeholder exclusion, original identifier preservation, storage fallback and missing-location validation.
- Verify signed-in Check and confirmed Post using intercepted requests: all four mappings sent, no invented serials, receipt correct, failures retain data, and Print/Cancel trigger no further writes.
- Run the relevant existing tests and check the preview for errors. Do not perform live SAP writes during verification.