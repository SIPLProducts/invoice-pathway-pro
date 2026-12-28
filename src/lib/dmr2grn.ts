import type { SapApi, FieldDef } from './sapApisStore';
import { getPath } from './getPath';
import { filterRowsByQuery } from './rowSearch';

export const DMR2GRN_API = 'Get DMR2GRN';
export const DMR2GRN_FIELDS: FieldDef[] = [
  ['SiteDocumentNo', 'Site Document No'], ['ItemNo', 'Item No'], ['PlantCode', 'Plant'],
  ['VendorCode', 'Vendor Code'], ['VendorName', 'Vendor Name'], ['BillMailReceivedDate', 'Bill Mail Received Date'],
  ['BillStatus', 'Bill Status'], ['Requester', 'Requester'], ['Remarks', 'Remarks'], ['DocumentType', 'Document Type'],
  ['PoNo', 'PO Number'], ['PoItem', 'PO Item'], ['InvoiceNo', 'Invoice No'], ['Material', 'Material'],
  ['MaterialDescription', 'Material Description'], ['Quantity', 'Quantity'], ['Unit', 'Unit'],
  ['GrnNo', 'GRN No'], ['GrnYear', 'GRN Year'], ['SesNo', 'SES No'], ['GrnPostingDate', 'GRN Posting Date'], ['TypeOfBill', 'Type of Bill'],
].map(([key, label]) => ({ key, label, type: key === 'Quantity' ? 'number' : key.endsWith('Date') ? 'date' : 'string', showInTable: true, align: key === 'Quantity' ? 'right' : 'left' }));
export const DMR2GRN_CONFIG: SapApi = {
  name: DMR2GRN_API, description: 'Read-only DMR to GRN/SES tracker, including all SAP pages.',
  baseUrl: 'https://1f674db9-07aa-4869-885b-435d1624cc4c.abap.us10.hana.ondemand.com',
  endpoint: '/sap/opu/odata4/sap/zsb_gate_dmr_o4/srvd_a2x/sap/zsd_gate_dmr/0001/DmrTracker',
  method: 'GET', auth: 'Basic', status: 'Active', tag: 'Proxy', type: 'live',
  rowsPath: 'value', rowKey: 'SiteDocumentNo', proxyPath: '/api/odata', scripts: { csrfFetch: false },
  autoSync: { enabled: false, frequencyMinutes: 5 }, responseHeaderFields: DMR2GRN_FIELDS,
};
export function dmrTrackerRows(rows: Record<string, unknown>[], search: string, sort: string, descending: boolean) {
  return [...filterRowsByQuery(rows, search)].sort((a, b) => {
    const left = getPath(a, sort), right = getPath(b, sort);
    const result = sort === 'Quantity' ? Number(left ?? 0) - Number(right ?? 0)
      : String(left ?? '').localeCompare(String(right ?? ''), undefined, { numeric: true });
    return descending ? -result : result;
  });
}
export function dmrTrackerExport(rows: Record<string, unknown>[], fields: FieldDef[]) {
  return rows.map(row => Object.fromEntries(fields.map(field => [field.label, getPath(row, field.key) ?? ''])));
}
