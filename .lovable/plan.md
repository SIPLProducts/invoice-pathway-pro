# Keep the existing Approvals screen

- Keep the All DMR Approve action opening the dedicated Approvals screen with the selected DMR's approval window.
- No code changes are needed: the current action already links to `/approvals?gate=<DMR number>` and the Approvals screen opens that selected receipt.
- Opening this window is navigation only, not an approval decision or SAP posting.
- The supplied screenshot shows separate states: approval “Not submitted” and SAP posting “GRN · Manual · Posted”, with Material Document `5000001817 / 2026` for DMR `2007260060`. No records will be changed or resubmitted as part of this request.

## Scope
Preserve the current three-dot menu, approval levels, SAP posting behavior and stored records unchanged.
