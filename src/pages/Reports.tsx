import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RECEIPT_REPORTS, type ReceiptReport } from "@/lib/receiptReports";
import SapGateEntries from "./SapGateEntries";

export default function Reports() {
  const [report, setReport] = useState<ReceiptReport>('All receipts');
  return <div className="min-w-0 space-y-4">
    <Tabs value={report} onValueChange={value => { if (RECEIPT_REPORTS.includes(value as ReceiptReport)) setReport(value as ReceiptReport); }}>
      <TabsList className="h-auto flex-wrap justify-start">{RECEIPT_REPORTS.map(value => <TabsTrigger key={value} value={value}>{value}</TabsTrigger>)}</TabsList>
    </Tabs>
    <SapGateEntries report={report} />
  </div>;
}
