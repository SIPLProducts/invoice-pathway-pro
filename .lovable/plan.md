# Show the selected DMR status in Create GRN

## Change
- After a Gate ID is selected, show **DMR Status** beneath the Gate details in the **Selection** card.
- Read the status from that Gate's DMR header (`GateStatus` / `gate_status`), using the existing property-matching helper. Display the SAP value unchanged.
- Reuse the existing DMR status colors: GR POSTED, SES POSTED, CANCELLED, and the fallback tone for other statuses. If SAP returns a blank status, show **Not available** rather than guessing.
- Update the status when switching Gates, including Gates loaded through the existing fallback read. Hide the previous status while another Gate is loading, and remove it when the selection is cleared, Reset is confirmed, the PO changes, or Gate loading fails.

## Scope
Presentation only: keep PO Search, quantities, saved posting JSON, Check, action choices, and SAP write eligibility unchanged. Do not infer DMR status from the selected GRN action or movement type.

## Technical details
Keep the selected Gate's header status alongside its existing loaded details, and reuse the shared DMR status-tone helper and semantic styling. No new SAP API or middleware change is needed; use the header returned by the current DMR read.

## Verification
- Verify the displayed status belongs to the selected Gate for both cached and fallback reads.
- Check different statuses, blank status, switching Gates, loading/error states, Clear, Reset, and PO changes.
- Confirm readable placement on desktop and phone and run the relevant regression tests without SAP writes.
