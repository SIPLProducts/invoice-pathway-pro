# Approver matrix and request stage

## What will change
- Replace the inline approver table on each Approvals Inbox entry with one **Approver matrix** button beside **Approval comments** and **Review**.
- Open a read-only popup for that DMR showing its current approval round and a clear summary:
  - **Currently with:** the pending level and eligible approver names/User IDs.
  - **Next level:** the following level and its eligible approvers, or **Final level** when there is no further level.
  - For completed or rejected requests, show **All levels approved** or **Rejected at Level N**, rather than implying approval is still pending.
- Display the complete level table in the popup:

  | Level | User ID | Name | Approved by | Stage |
  | --- | --- | --- | --- | --- |
  | Level 1 | 0056 | Sunil | Sunil · 0056 | Approved |
  | Level 2 | 0088 | ghfg | — | Awaiting approval |
  | Level 3 | … | … | — | Upcoming |

  These names and IDs are examples only; the popup uses each DMR’s actual data.
- Show all eligible people for a level, with their IDs and names paired. **Approved by** identifies only the person who actually recorded the approval, not everyone eligible for that level.
- Highlight the current pending level. Clearly flag levels with no active approver. For rejection, show the rejecting person's name/User ID with the rejected stage.
- Keep Approval comments separate and keep Decision history removed from Review.

## Data and safeguards
- Reuse the existing protected approver identity and named decision-history reads; no new database or middleware change is planned.
- Match actual approvals/rejections by DMR, level and **current round**. Older-round decisions must not make a resubmitted request appear approved.
- Include decisions without comments when determining who approved. Do not substitute current eligible names for an unavailable recorded decision author.
- Load fresh details when opening the matrix, refresh on existing receipt notifications, and provide loading/error/retry states without presenting failed reads as unapproved requests.
- Keep this display-only: no changes to assignments, hierarchy, approval permissions, comments, SAP requests or posting behavior.

## Verification
- Add focused tests for actual approval attribution, multiple eligible people, current/next/final stages, rejection, empty assignments and exclusion of earlier-round decisions.
- Verify the button and matrix with signed-in real approval data; check multi-level, completed and rejected examples through intercepted reads only.
- Check desktop and phone readability, long names, loading/retry and closing/reopening; ensure no approval or SAP write is triggered.
- Run focused approval regressions and check preview errors before completion.
