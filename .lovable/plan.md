# Update All Mat Doc URL

## Requested change
Use this address for **All Mat Doc**, without a Gate ID filter:

```text
https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd_a2x/sap/zsd_gatematdoc/0001/ZC_GateMatDoc
```

The supplied trailing `?` is unnecessary when there are no query parameters.

## Implementation
1. Update the All Mat Doc default from `/srvd/` to `/srvd_a2x/`.
2. Add a narrowly scoped refresh for recognized previous All Mat Doc defaults so saved settings do not keep the old address. Preserve custom targets, connection credentials, and View Specific Doc settings.
3. Inspect the saved Cloud All Mat Doc setting and update its address if it matches a recognized previous default. The separate Ubuntu installation will adopt the refresh after receiving the updated app.
4. Keep the existing table, search, pagination, and screen layout unchanged.

## Verification
- Add tests asserting the exact host and service path, no Gate ID filter for All Mat Doc, and preservation of specific-document and custom settings.
- Run the relevant tests and check the preview for errors.
- Open All Mat Doc while signed in and verify the outgoing GET address and returned rows. If SAP rejects the read, report its actual response rather than claiming success.
- Do not post, update, or cancel anything in SAP.

## Technical details
Changes are scoped to the material-document configuration helper, API-settings refresh integration, focused tests, and architecture/task notes where required. No middleware security or authentication changes are planned.