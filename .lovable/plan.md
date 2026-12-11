# Show All Mat Doc rows for the signed-in user's plant using the Gate ID

## What you will get
1. All Mat Doc and View Specific Doc show the material documents of the plant selected in the top bar.
2. The plant of each document is taken from the first 4 digits of its Gate ID (`2008260008` belongs to plant `2008`).
3. Changing the Plant dropdown immediately changes the listed documents; documents of other plants stay hidden.
4. Search, paging, Refresh and the columns stay as they are. No SAP value is changed and nothing is written to SAP.

## Why the screen is empty today
- The material document response has no Plant field (only MaterialDoc, GateId, PostingDate, ServiceEntrySheet, CreatedBy and so on).
- The shared plant filter hides every row whose plant it cannot read, so all rows are removed and the count stays at 0.

## Steps
1. Add a small pure helper for material documents: when a row has no plant field, read the plant from the first 4 characters of its Gate ID; when a row does carry a plant field, keep using that field.
2. Use this helper in the All Mat Doc reader in both places where rows are filtered (after loading and when the Plant dropdown changes).
3. Add tests: plant `2008` sees `2008260008` and not `2007260081`; a row with a real plant field still uses that field; a Gate ID shorter than 4 characters or with no matching plant stays hidden; no selected plant shows nothing.
4. Check in the running app as a signed-in user with plant 2007 and 2008 that the rows appear and switch with the Plant dropdown.
5. Report the exact files changed for Quality and Production.

## Things to know
- Old test documents with Gate IDs such as `0000000006` do not start with a plant code, so they will stay hidden for every plant. Tell me if these should be visible to someone.
- A user without a selected plant still sees no documents; the dropdown is not treated as permission, and the existing screen access check stays.
- Other screens (All DMR, All Po List, Create GRN, Service Entry) keep their current plant filter unchanged.

## Technical details
- Files: `src/lib/materialDocuments.ts` (new `materialDocumentPlant` / `scopeMaterialDocuments` built on `rowInScope` from `userScope.ts`), `src/hooks/useMaterialDocuments.ts` (replace the two `scopeRows` calls), `src/lib/materialDocuments.test.ts`, one rule line in `src/lib/AGENTS.md`.
- `userScope.ts` itself is not changed, so the generic rule "rows without a readable plant are excluded" keeps holding for every other reader.
- Frontend only: no migration, no middleware change, no backend function change. Deployment is `git pull`, `npm run build`, copy `dist/*`.
