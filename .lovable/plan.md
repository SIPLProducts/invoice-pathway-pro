# Update View Specific Doc URL

## Changes
- Update **Get Material Documents By Gate ID** to the supplied HTTPS host and `/srvd_a2x/` service path:
  ```text
  https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com/sap/opu/odata4/sap/zsb_gatematdoc_o4/srvd_a2x/sap/zsd_gatematdoc/0001/ZC_GateMatDoc?$filter=GateId eq '{gate_id}'
  ```
- Substitute the entered Gate ID; `2008260002` is the example, not a fixed value.
- Update the saved API setting as well as its default, preserving credentials and unrelated settings.
- Leave **All Mat Doc**, posting, and cancellation unchanged.

## Technical details
- Separate the specific-read endpoint from the currently shared all-document path in `src/lib/materialDocuments.ts`.
- Adjust the saved-setting refresh in `src/lib/sapApisStore.ts` so recognized previous specific-read addresses move to the new host/path without overwriting unrelated custom addresses.
- Retain the generic middleware read route, Basic Auth, origin validation, and service-scoped pagination; do not hardcode the service in middleware or weaken its allowlist.

## Verification
- Update focused tests to assert the exact new host/path and filter for Gate ID `2008260002`, and that All Mat Doc remains unchanged.
- Verify View Specific Doc sends the updated request and displays returned rows. If live SAP is unavailable, verify with an intercepted response and report that limitation; perform no SAP writes.
- A separately hosted Ubuntu database requires the same API Settings update there; this project cannot silently update that separate deployment.