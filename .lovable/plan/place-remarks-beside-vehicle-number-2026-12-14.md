# Place Remarks beside Vehicle Number

The current layout puts Vehicle Number and Remarks in separate rows, and Remarks spans the full row.

## Requested change
- Put **Vehicle Number first** and **Remarks beside it in the same row** on Create DMR.
- Keep Vehicle Number at the normal field width; let the multiline Remarks field use the remaining three columns on wide screens.
- Keep the same arrangement in Change DMR and Display DMR through their shared header layout.
- On narrow mobile screens, stack the fields in the same order to prevent cramped inputs.
- Preserve all entered values, required checks, drafts and SAP save requests. This is a presentation-only change.

## Technical details
- Combine the Vehicle Number and Remarks entries in `src/lib/dmrEntryForm.ts`, retaining configured vehicle aliases and handling configurations without a vehicle field.
- Adjust Remarks column spans in `src/pages/DMRNew.tsx` and `src/components/DmrHeaderFields.tsx` so it fits beside Vehicle Number without wrapping to another row.

## Verification and rollout
- Run the relevant existing DMR form and saved-header tests to confirm data behavior remains unchanged.
- Check Create, Change and Display layouts at desktop and mobile widths, including multiline Remarks.
- Quality and Production need only the updated frontend; no migration, middleware or function changes.
