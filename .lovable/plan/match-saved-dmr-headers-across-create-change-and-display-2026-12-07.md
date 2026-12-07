# Match saved DMR headers across Create, Change and Display

## Confirmed findings
- The live SAP read returned 94 DMRs; Gate ID **1000260001** was found in Change DMR.
- SAP returns header properties such as `TransportType`, `SgstAmount`, `CgstAmount`, `IgstAmount` and `FreightCharges`, while the form uses names such as `mode_of_transport`, `sgst`, `cgst`, `igst` and `freight`. Case/underscore matching alone does not connect these different names.
- Change DMR builds its header display from read columns; its editor independently uses update fields rather than Create's grouped header layout.
- The separate DMR detail page currently reads sample records and falls back to the first sample when the requested ID is absent.

## Create request versus All DMR response
- Create's actual header allowlist is `Plant`, `GateDate`, `GateTime`, `Vendor`, `VendorName`, `VehicleNo`, `DriverName`, `EntryType`.
- Its `_Item` allowlist is `Material`, `MaterialDesc`, `OpenQty`, `Plant`, `PoItem`, `PoNumber`, `Quantity`, `StorageLocation`, `Unit`.
- Settings list additional request fields, but the GateHeader create branch does not include them. Therefore visible invoice, transport, LR, weights and amount entries are not evidence those values were saved to SAP.
- The live All DMR read returns additional invoice, transport, LR, vehicle, weight, receipt and amount properties. Use these returned values wherever present.
- Middleware forwards the Create response unchanged. No recent actual Create response was available for inspection; do not claim its exact field set is verified or perform a live create solely to inspect it.

## Requested result
1. **Matching headers:** Show the same header labels, grouping and order as Create DMR in Change and Display, including document details, transport, vehicle date/time pairs, weights and amount fields. Preserve additional returned SAP fields separately.
2. **Actual saved values:** Populate headers from the selected SAP DMR using exact matches first, unique normalized matches second, and explicit verified aliases for differently named fields. Preserve zero values, dates, identifiers and original SAP property names; never guess ambiguous matches.
3. **Change DMR:** Prefill the matching header form with returned values. Use the ROAD/WATER/AIR/SEA WATER dropdown for transport and the existing combined vehicle date/time controls. Keep Gate ID read-only and posted/cancelled edit locks intact. Fields outside the existing update contract remain visible but read-only.
4. **Display DMR:** Load the requested real Gate ID through the existing configured SAP read, replace sample content with its actual headers and items, and provide a Display action from All DMR. Display remains read-only; show loading, read-error and not-found states instead of a sample fallback.
5. **Refresh after changes:** Refresh the existing SAP read after a successful update so the displayed values reflect SAP's returned record.

## Boundaries
- Use only data saved and returned by SAP; do not introduce supplementary app storage or database changes.
- A field SAP does not return stays blank/“—”; do not invent a saved value or reuse an unsaved browser entry.
- Do not expand Create's existing SAP payload allowlist. Values omitted by the current Create contract cannot be recovered by a display fix.
- Preserve SAP endpoints, authentication, middleware configuration, existing update method and changed-fields-only payload rules, and item batch behavior.
- No approval, posting, cancellation, report, or deployment changes.

## Technical approach
- Reuse the existing DMR grouping helper and add a shared pure header-to-returned-property resolver and shared header presentation for Change and Display.
- Keep presentation aliases separate from update eligibility; only existing permitted fields can enter changed-field requests, using the appropriate actual SAP property names.
- Reuse the configured DMR reader without changing shared list filters or pagination in this task.

## Verification
- Add focused tests for transport/tax/freight aliases, exact-match precedence, ambiguous keys, zeros, matching field sets, read-only Display, missing records, and unchanged SAP create/update contracts.
- Run relevant form, header-update, payload and DMR-screen regression tests.
- Verify the real saved Gate **1000260001** in Change and Display on desktop and phone; use intercepted requests for any save tests, with no live SAP writes.
- Report changed files, test results and any field SAP does not return in chat only.
- Include the verified Create request versus All DMR response comparison in the completion report; do not treat configured request-field lists as proof of the actual outgoing body.
