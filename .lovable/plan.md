# Create DMR weight and receiving fields

## Changes
- Rename **Weighment Ticket Number** to **Weight Ticket Number** on Create DMR.
- Arrange these fields in one four-column desktop row:
  **E-Way Bill Number | E-Way Bill Date | Weight Ticket Number | Gross Weight**.
- Arrange the next four-column desktop row:
  **Net Weight | Received Date | Received By | Unloading Location**.
- Preserve the existing alignment of other fields, the right-side totals, and the smaller-screen layout.

## Technical details
- Update labels and row grouping in the shared DMR form helper; retain configured SAP property names, values, validation, and submission behavior.
- Verify the resulting rows on desktop and phone and run the existing focused DMR form tests.
