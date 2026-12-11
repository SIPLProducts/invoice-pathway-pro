import { Printer, X } from "lucide-react";
import logo from "@/assets/rithwik-logo.png";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { GrnReceipt } from "@/lib/grnReceipt";

export function GrnReceiptPreview({ receipt, onClose, kind = "GRN" }: { receipt: GrnReceipt; onClose: () => void; kind?: "GRN" | "DMR" }) {
  const f = receipt.fields;
  const title = kind === "DMR" ? "Daily Material Receipt" : "Goods Receipt Note";
  const field = (label: string, value: string) => <><strong>{label}: </strong><span>{value}</span></>;
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent onInteractOutside={event => event.preventDefault()} onEscapeKeyDown={event => event.preventDefault()} className="grn-print-dialog max-w-[min(960px,calc(100vw-1rem))] gap-0 overflow-hidden p-0" aria-describedby={undefined}>
      <div className="grn-print-toolbar flex flex-wrap items-center justify-between gap-3 border-b bg-card px-4 py-3 pr-12">
        <div><DialogTitle className="text-base">{title}</DialogTitle><p className="mt-1 text-xs text-muted-foreground">{receipt.references.join(", ")}</p></div>
        <div className="flex gap-2">
          <Button variant="export" size="sm" onClick={() => window.print()}><Printer className="h-4 w-4" />Print</Button>
          <Button variant="outline" size="sm" onClick={onClose}><X className="h-4 w-4" />Cancel</Button>
        </div>
      </div>
      <div className="grn-print-scroll">
        <article className="grn-receipt" aria-label={`Printable ${title}`}>
          <header className="grn-receipt-brand">
            <img src={logo} alt="Rithwik" />
            <div><h1>RITHWIK PROJECTS PRIVATE LIMITED</h1><p>Reg. Office – PLOT NO. 37&amp;39, NAVODAYA COLONY,<br />ROAD NO. 2, BANJARA HILLS<br />HYDERABAD – 500034.</p></div>
          </header>
          <h2 className="grn-receipt-title">{title.toUpperCase()}</h2>
          <table className="grn-receipt-header"><tbody>
            <tr><td>{field("Posting Date", f.postingDate)}</td><td>{field("Doc. Date", f.documentDate)}<br />{field("GR No.", receipt.references.join(", "))}</td></tr>
            <tr><td colSpan={2}>{field("Name of Project", f.project)}</td></tr>
            <tr><td colSpan={2}>{field("Vendor Name", f.vendor)}</td></tr>
            <tr><td>{field("GSTIN No.", f.gst)}</td><td>{field("Challan/Invoice No.", f.invoice)}</td></tr>
            <tr><td>{field("Vendor Address", f.vendorAddress)}</td><td>{field("PO No.", f.po)}</td></tr>
            <tr><td>{field("Name of Transporter", f.transporter)}</td><td>{field("Security Gate Entry No. & Date", f.gate)}</td></tr>
            <tr><td>{field("Vehicle No.", f.vehicle)}</td><td>{field("DMR No. & Date", f.dmr)}</td></tr>
            <tr><td>{field("L/R Number & Date", f.lr)}</td><td>{field("Doc. Header Text", f.headerText)}</td></tr>
            <tr><td colSpan={2}>{field("Gross Weight", f.gross)}<span className="grn-weight-gap">{field("Tare Weight", f.tare)}</span><span className="grn-weight-gap">{field("Net Weight", f.net)}</span></td></tr>
          </tbody></table>
          <table className="grn-receipt-items"><colgroup>{[5, 12, 30, 7, 11, 11, 12, 12].map((size, i) => <col key={i} className={`grn-col-${size}`} />)}</colgroup>
            <thead><tr>{["Sr No", "Mat Code", "Item Name / Material Description", "UOM", "DC/Invoice Qty", "Accepted Qty", "Storage Location", "Remarks"].map((label) => <th key={label}>{label}</th>)}</tr></thead>
            <tbody>{receipt.items.map((item, i) => <tr key={i}><td>{i + 1}</td><td>{item.material}</td><td>{item.description}</td><td>{item.unit}</td><td>{item.invoiceQty}</td><td>{item.acceptedQty}</td><td>{item.storage}</td><td>{item.remarks}</td></tr>)}
              {Array.from({ length: Math.max(0, 8 - receipt.items.length) }, (_, i) => <tr key={`blank-${i}`} aria-hidden="true">{Array.from({ length: 8 }, (_, cell) => <td key={cell}>&nbsp;</td>)}</tr>)}
            </tbody>
          </table>
          <footer className="grn-receipt-footer">
            <p className="grn-certification">Certified that the material has been received and tallied with the description / specification of PO and subject to be accepted based on QC confirmation.</p>
            <div className="grn-signatures">{["Prepared By", "Inspected By", "Stores Incharge", "Approved By"].map((label) => <div key={label}><strong>{label}</strong><span>Date:</span><span>Signature:</span></div>)}</div>
            <p className="grn-system-note">System Generated {kind}</p>
          </footer>
        </article>
      </div>
    </DialogContent>
  </Dialog>;
}