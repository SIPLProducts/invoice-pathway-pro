# Match Approval Hierarchy plants to Create User

## Goal
Every active, selectable plant offered in Create User must also be discoverable and selectable in Approval Hierarchy, including newly registered plants with no DMR records. Keep manual plant entry in Create User only.

## Confirmed evidence
- The supplied Create User screenshot shows plants 2019, 2020 and 2022. The visible Approval Hierarchy dropdown ends at 2019; the screenshot alone does not prove later options are absent rather than below the scroll area.
- Current code uses `adminPlantOptions` in both screens and supplies registered plants from the same admin-level reader. Create User additionally merges locally registered plants.
- The registered reader follows pages and listens for the plant-registration notification. Approval Hierarchy separately loads SAP plant codes.
- The connected Lovable Cloud query finds active 2014, 2015 and 2018, but no registered rows for 2019, 2020 or 2022. These results do not establish the data on the server shown in the screenshots.

## Work in order
1. Reproduce both dropdowns under the same signed-in account and environment. Compare the full option lists, not only visible rows, and check whether 2020/2022 are registered, unregistered, disabled or hidden below scrolling. If only the deployed server differs, identify the specific frontend or registered-plant response difference rather than inserting speculative records.
2. Make both screens consume one shared set of current active registered plant choices plus configured SAP choices. Preserve retained historical assignments for display, but do not make inactive, ambiguous or unregistered plants newly selectable.
3. Ensure successful manual plant registration immediately reaches the shared set and Approval Hierarchy when switching tabs. Preserve exact plant IDs and clear loading/read-failure guidance; failed reads must not authorize an unverified selection.
4. Make the Approval Hierarchy plant selector searchable with an explicit bounded scrolling list, so later plant codes can be found directly. Keep this change local to that selector and retain single-plant selection, keyboard support and phone usability.
5. Preserve hierarchy levels, selected approvers, posting settings, explicit Save and server authorization. No changes to operational plant scope, user permissions or SAP writes.

## Verification
- Tests comparing selectable plants in both screens, including 2019, 2020, 2022 and a newly registered plant without DMR records.
- Tests for registration refresh, multiple read pages, failed SAP reads, failed registered reads, inactive and duplicate-code plants.
- Signed-in desktop and phone checks: search/select late plants, switch from Create User after registration without reloading, and verify existing hierarchy readback without real settings or SAP writes.
- Verify the latest compilation result and run focused tests.

## Technical details
Reuse the shared registered-plant reader and `adminPlantOptions`, and centralize any remaining screen-specific differences that the reproduction confirms. Use existing searchable selection primitives for the hierarchy selector. No schema migration is planned; investigate any deployment/data discrepancy before proposing data changes.

## Deployment boundary
The preview and the user's local Production server may contain different data or frontend versions. Production verification and installation require the operator's server output/access; do not report the local-server issue fixed from simulated preview checks alone.
