# Approval Hierarchy plant selection

## Confirmed issue

User creation includes active registered plants as well as plants found in DMR records. Approval Hierarchy currently limits choices to plants found in DMR records or retained by an existing hierarchy. This excludes newly registered user plants that have no DMR yet. Approval Hierarchy also disables its selector when the SAP DMR list cannot load.

The current user-creation screen already has manual plant-code entry that selects an existing active plant or registers a new one. Its successful selection refreshes plant data. The existing hierarchy save operation accepts an active registered plant and validates its selected approvers.

## Changes

1. Include active registered plants in Approval Hierarchy, even before their first DMR exists. Merge fresh registered plants, SAP-derived choices, and retained hierarchy plants without duplicate entries. Keep inactive, deleted, ambiguous and unregistered choices unavailable for new configuration.
2. Use the same selectable plant choices as the user popup through shared choice logic. Keep manual plant creation in the user popup; do not add a separate plant input to Approval Hierarchy.
3. Refresh shared registered plant data after a plant is added in the user popup. It must appear when opening Approval Hierarchy without a browser reload. Selecting it there loads that plant's eligible approvers and saved settings.
4. Allow hierarchy configuration for confirmed active registered plants when SAP DMR loading fails. Show the SAP source warning and retry separately; do not treat a SAP read failure as evidence that registered plants are invalid. A registered-plant read failure must remain visible and must not authorize an unconfirmed new choice.
5. Preserve current hierarchy levels, receipt types, explicit saves, posting settings and approver eligibility. Adding a plant must not assign users, save a hierarchy or post to SAP automatically.

## Technical details

- Share registered-plant merging and selectable-choice rules between Users and Approval Hierarchy; retain existing user-popup manual registration unchanged.
- Keep the expanded choice logic at the hierarchy/admin boundary; do not relax `resolveDmrApprovalPlant` or operational plant scoping.
- Refresh registered plants independently of the SAP DMR read so availability does not depend on SAP connectivity. Use existing shared query/refresh conventions and cancel stale reads.
- Keep approval editing and plant creation separately permission-checked; do not widen plant creation permissions for hierarchy-only editors.
- No schema changes are planned.

## Verification

- Add tests for a newly registered plant without DMR records, duplicate-free choices, active/inactive handling and SAP source failure with registered plants still usable.
- Test that a plant added in the user popup becomes selectable in Approval Hierarchy without a browser reload, including when it has no DMR records. Verify matching selectable plant sets in both screens and preserve historical disabled choices.
- Verify eligible approvers are loaded for the selected plant and existing hierarchy/posting controls retain their safeguards.
- Run focused plant and hierarchy tests and check the latest typecheck result.
- Verify the signed-in screens using simulated responses where necessary, without creating real users/plants or sending real SAP writes. Production rollout remains separate from preview verification.
