# GRN receipt print preview after posting

## Result
After a successful **Create GRN / Post Mat Doc Against DMR** posting, show a polished **Goods Receipt Note** preview matching the attached form, including the confirmed handwritten changes.

## Receipt layout
- A4 portrait document with the existing Rithwik logo, company name and registered-office address from the reference.
- Clear title: **GOODS RECEIPT NOTE**.
- Bordered header grid containing Posting Date, Document Date, GR Number / Year, Project Name, Vendor Name, GSTIN, **Vendor Address**, Challan/Invoice Number, PO Number, Security Gate Entry Number & Date, DMR Number & Date, Transporter, Vehicle Number, LR Number & Date, Document Header Text, Gross Weight, Tare Weight and Net Weight.
- Item table: **Sr No | Mat Code | Item Name / Material Description | UOM | DC/Invoice Qty | Accepted Qty | Storage Location | Remarks**.
- Certification text from the reference and four blank signature sections: **Prepared By | Inspected By | Stores Incharge | Approved By**.
- Dates displayed as dd-mm-yyyy; long descriptions and multi-page item lists remain readable, with repeated table headings and sensible page breaks.
- Clean, restrained styling on paper; app-themed controls outside the printable document. No handwritten marks or photographed paper background.

## Posting and preview behavior
- Preserve a snapshot of the selected DMR, items, actual submitted request and returned SAP document details before the existing success reset.
- Retain the success notification, then open the receipt preview automatically for a successful material-document posting. No receipt on failed posts, Display actions or GRN reversals.
- **Print** opens the browser print dialog, printing only the receipt—not the app navigation or preview buttons.
- **Cancel** closes the preview only; it never reverses or reposts the GRN.
- Keep the receipt snapshot while the preview is open so printing or dismissing the browser print dialog cannot lose its contents.

## Technical details
- Add a focused receipt-preview component, pure receipt-data mapping helpers and print-only styles using semantic tokens.
- Use SAP-returned material-document numbers/year; never generate a GR number or substitute a Gate ID for it.
- Populate fields from available SAP/DMR values and the actual submitted request, rather than assuming screen values equal the configured JSON. Prefer authoritative returned values where supplied.
- Resolve configured property names through the shared safe property reader. Preserve separate invoice and accepted quantities; do not treat PO/order quantity as accepted quantity or allocate aggregate quantities across items.
- Keep unavailable fields blank rather than inventing addresses, project names, quantities or signature names. If several material documents are returned, show their references without duplicating or assigning items to documents unless SAP provides that association.
- Preserve existing configured payloads, posting permissions, success resets and failure retention. No middleware changes, new write calls or database changes.
- Scope this work to the GRN screen; SES printing and later reprinting from history are not included.

## Verification
- Add and run focused tests for snapshot retention, actual request/response mapping, preserved identifiers, distinct quantity fields and success-only preview eligibility.
- Exercise signed-in posting with intercepted SAP responses: success opens the receipt after reset; failure retains edits without a receipt; Cancel only closes; Print invokes printing without another SAP write; Display/reversal paths stay unchanged.
- Check the preview at the current desktop width and phone width, and inspect rendered A4 print output for logo, margins, header alignment, long text, multiple pages, signature blocks and hidden app controls.
- Check preview errors. Do not perform live SAP writes during verification.
