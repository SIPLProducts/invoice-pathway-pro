# Move Unloading Location beside Vehicle Number and Remarks

## What changes

In Create DMR, **Unloading Location** moves out of the Net Weight row and sits between **Vehicle Number \*** and **Remarks**, so the three share one line.

Before:

```text
Net Weight | Tare Weight | Received Date | Received By | Unloading Location
Vehicle Number *                                                        Remarks
```

After:

```text
Net Weight | Tare Weight | Received Date | Received By
Vehicle Number * | Unloading Location |        Remarks
```

Because the field layout is shared, the same order appears in the **DSR** and **DER** tabs, and in **Change DMR**, **Display DMR**, the edit-header dialog and the approval receipt view.

## Behaviour kept as-is

- Unloading Location stays a normal editable text field with the same label, and keeps saving to SAP exactly as it does today.
- Vehicle Number keeps its required asterisk; Remarks stays a multi-line box.
- No SAP request body, field name, validation rule or saved receipt value changes.
- On smaller screens the fields still stack two per line, then one per line.

## Technical details

- `src/lib/dmrEntryForm.ts`: remove `unloading_location` from the Net Weight group and add it to the Vehicle Number group, giving `vehicle_no, unloading_location, remarks`.
- `src/pages/DMRNew.tsx` and `src/components/DmrHeaderFields.tsx`: the Remarks box currently takes 3 of 4 columns whenever it shares a row. With three fields in the row that would push Remarks onto a second line, so its width becomes 2 of 4 columns in that case, and stays 3 of 4 when it shares a row with only Vehicle Number.
- `src/lib/dmrEntryForm.test.ts`: update the Net Weight row expectation to the four remaining fields, and add a check that the Vehicle Number row is exactly Vehicle Number, Unloading Location, Remarks in that order for DMR, DSR and DER.
- Verify with the receipt layout and saved-receipt tests, then a preview check confirming the three fields render on one line and an entered Unloading Location still reaches the create request.
