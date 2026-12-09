# Approver list beside Approval comments

## Requested changes
- Remove **Decision history** and its information icon from the **Review** popup. Keep the approver list, comment entry, approval actions and SAP posting details unchanged.
- On each Approvals Inbox entry, replace the current awaiting-approver name block with a compact table beside the **Approval comments** button and **Review**:

  | Levels | User ID | Name |
  | --- | --- | --- |
  | Level 1 | 0056 | Sunil |
  | Level 2 | 0088 | ghfg |

  These rows illustrate the layout only; actual names and SAP User IDs will come from the DMR’s eligible approvers.
- Show every configured level in order, not just the current level. If multiple people can approve a level, show each person on a separate row. Highlight the current pending level and clearly show missing assignments or unavailable details.
- Keep the **Approval comments** popup as the place to read comments with their recorded author’s name and SAP User ID. Do not delete any stored decision history or comments.
- On narrow screens, wrap the approver table above the action buttons so names and IDs remain readable.

## Technical details
- The existing receipt-scoped lookup returns names only. Add paired name/SAP User ID details to that protected lookup, retaining its existing names response, receipt scope, eligibility checks and access restrictions. Do not use the administrator-only plant lookup or open profile-directory access.
- Extend the shared approver reader and use it for the Inbox table. Keep IDs as strings to preserve leading zeros.
- Package the additive lookup change for self-hosted deployment; no middleware, SAP request, approval hierarchy or decision-permission changes.

## Verification
- Test paired names/IDs, ordered levels, multiple people at one level, empty assignments and receipt isolation; verify existing authorized-read restrictions remain intact.
- Check desktop and mobile with multi-level approval data: table beside comments, Review without Decision history, and comments still showing the actual author.
- Verify opening Review or comments causes no approval decision or SAP write; run focused existing approval tests and check preview errors.
