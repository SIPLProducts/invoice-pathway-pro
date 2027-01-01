import { isValidQuantity } from "./quantity";

type Row = Record<string, unknown>;
export type CheckState = "pass" | "fail" | "unverified";
export interface ReceiptCheck { label: string; state: CheckState; detail: string }
const normalize = (key: string) => key.toLowerCase().replace(/[\s_\-./]+/g, "");
const aliases = {
  vendor: ["Vendor", "VendorCode"], gst: ["Gst", "Gstin", "GstNumber", "VendorGst", "VendorGstin", "GSTINNumber", "VendorGstNo"],
  po: ["PoNumber"], item: ["PoItem", "PurchaseOrderItem"],
  material: ["Material", "MaterialsCode", "MaterialCode"], unit: ["Unit", "Uom"],
  description: ["MaterialDescription", "MaterialsDescription", "MaterialDesc", "Description"],
  quantity: ["Quantity", "GoodsReceiptQuantity", "GrQuantity", "Qty"], open: ["OpenQuantity", "OpenQty"],
} as const;

/** Prefer exact keys, then a unique normalized property; conflicting aliases are unknown. */
export function receiptReference(row: Row, names: readonly string[]): string | undefined {
  const values: string[] = [];
  for (const name of names) {
    const keys = Object.prototype.hasOwnProperty.call(row, name) ? [name]
      : Object.keys(row).filter((key) => normalize(key) === normalize(name));
    if (keys.length > 1) return undefined;
    const value = keys.length ? row[keys[0]] : undefined;
    if (value !== undefined && value !== null && String(value).trim() !== "") values.push(String(value).trim());
  }
  const unique = [...new Set(values.map((value) => value.toUpperCase()))];
  return unique.length === 1 ? values[0] : undefined;
}

export function matchReceiptPoLine(row: Row, lines: Row[], po: string): Row | undefined {
  const rowPo = receiptReference(row, aliases.po);
  if (rowPo && rowPo !== po.trim()) return undefined;
  const item = receiptReference(row, aliases.item);
  const material = receiptReference(row, aliases.material);
  const description = receiptReference(row, aliases.description);
  if (!item && !material && !description) return undefined;
  const matches = lines.filter((line) => {
    const linePo = receiptReference(line, aliases.po);
    if (linePo && linePo !== po.trim()) return false;
    if (item && receiptReference(line, aliases.item) !== item) return false;
    if (material && receiptReference(line, aliases.material) !== material) return false;
    if (!item && !material && normalize(receiptReference(line, aliases.description) ?? "") !== normalize(description ?? "")) return false;
    return true;
  });
  return matches.length === 1 ? matches[0] : undefined;
}

/** Invoice-level reference amounts never become allocated SAP item amounts. */
export function receiptInvoiceReference(header: Row, items: Row[]) {
  const number = (value: string | undefined) => {
    if (value === undefined) return undefined;
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const value = (row: Row, names: string[]) => number(receiptReference(row, names));
  const lineValues = items.map(row => {
    const explicit = value(row, ["InvoiceValue"]) ?? value(row, ["Amount"]);
    if (explicit !== undefined) return explicit;
    const quantity = value(row, ["Quantity"]), rate = value(row, ["Rate"]);
    return quantity !== undefined && rate !== undefined ? quantity * rate : undefined;
  });
  const invoiceValue = value(header, ["TotalInvoiceValue"]) ?? value(header, ["InvoiceValue"])
    ?? (lineValues.some(amount => amount !== undefined) ? lineValues.reduce<number>((sum, amount) => sum + (amount ?? 0), 0) : undefined);
  return { invoiceValue, payableValue: value(header, ["TotalAmount"]) };
}

/** Preserve invoice values except UOM, which follows the matched PO without conversion. */
export function mergeReceiptPoItems<T extends Record<string, string | number | boolean>>(
  items: T[], lines: Row[], po: string, map: (line: Row) => T,
): T[] {
  return items.map((row) => {
    const unidentified = !receiptReference(row, aliases.item) && !receiptReference(row, aliases.material);
    const rowPo = receiptReference(row, aliases.po);
    const linePo = lines.length === 1 ? receiptReference(lines[0], aliases.po) : undefined;
    const singleFallback = items.length === 1 && lines.length === 1 && unidentified && po.trim() !== ""
      && (!rowPo || rowPo === po.trim()) && (!linePo || linePo === po.trim());
    const match = matchReceiptPoLine(row, lines, po) ?? (singleFallback ? lines[0] : undefined);
    if (!match) return row;
    const next = { ...row };
    for (const [key, value] of Object.entries(map(match))) {
      // Invoice quantities/amounts must not be replaced by PO defaults, even if missing.
      if (/quantity|qty|amount|value|rate|tax/i.test(normalize(key)) && !/^open|^poquantity/i.test(normalize(key))) continue;
      const defaultReference = /^(openqty|openquantity|poquantity)$/.test(normalize(key)) && next[key] === 0;
      const poUnit = /^(unit|uom)$/.test(normalize(key)) && receiptReference(match, aliases.unit) !== undefined;
      if (value !== undefined && value !== null && String(value).trim() !== ""
        && (poUnit || defaultReference || next[key] === undefined || next[key] === null || String(next[key]).trim() === "")) Object.assign(next, { [key]: value });
    }
    const sapUnit = receiptReference(match, aliases.unit);
    if (sapUnit) for (const key of Object.keys(next)) if (/^(unit|uom)$/.test(normalize(key))) Object.assign(next, { [key]: sapUnit });
    return next;
  });
}

/** Build one editable row per SAP item without allocating unmatched invoice quantities. */
export function receiptPoTable<T extends Record<string, string | number | boolean>>(
  invoice: T[], lines: Row[], po: string, map: (line: Row) => T, previous: T[] = [],
): { rows: T[]; unmatched: T[] } {
  const matches = (rows: T[]) => rows.map(row => {
    const exact = matchReceiptPoLine(row, lines, po);
    const unidentified = !receiptReference(row, aliases.item) && !receiptReference(row, aliases.material);
    const rowPo = receiptReference(row, aliases.po);
    const linePo = lines.length === 1 ? receiptReference(lines[0], aliases.po) : undefined;
    return exact ?? (rows.length === 1 && lines.length === 1 && unidentified && po.trim()
      && (!rowPo || rowPo === po.trim()) && (!linePo || linePo === po.trim()) ? lines[0] : undefined);
  });
  const invoiceMatches = matches(invoice);
  // Previously displayed rows must have an exact identity, never a position-based fallback.
  const previousMatches = previous.map(row => matchReceiptPoLine(row, lines, po));
  const assigned = new Set<number>();
  const rows = lines.map(line => {
    const base = { ...map(line) };
    for (const key of Object.keys(base)) {
      if (/quantity|qty|amount|value|rate|tax/i.test(normalize(key)) && !/^open|^poquantity/i.test(normalize(key))) {
        Object.assign(base, { [key]: "" });
      }
    }
    const indexes = invoiceMatches.flatMap((match, index) => match === line ? [index] : []);
    const oldIndexes = previousMatches.flatMap((match, index) => match === line ? [index] : []);
    const source = oldIndexes.length === 1 ? previous[oldIndexes[0]] : indexes.length === 1 ? invoice[indexes[0]] : undefined;
    if (indexes.length === 1) assigned.add(indexes[0]);
    if (!source) return base;
    const merged = mergeReceiptPoItems([source], [line], po, () => base)[0];
    const next = { ...base, ...merged };
    // Limits always reflect this fresh SAP response, not an older lookup.
    for (const key of Object.keys(base)) {
      if (/^(openqty|openquantity|poquantity)$/.test(normalize(key))) Object.assign(next, { [key]: base[key] });
    }
    return next;
  });
  return { rows, unmatched: invoice.filter((_, index) => !assigned.has(index)) };
}

const sameCode = (a: string | undefined, b: string | undefined) => !!a && !!b
  && (a.toUpperCase() === b.toUpperCase() || (/^\d+$/.test(a) && /^\d+$/.test(b) && BigInt(a) === BigInt(b)));

/** Supplier part numbers may be printed in SAP's description, not Material. */
function hasInvoicePart(line: Row, part: string | undefined): boolean {
  if (!part || !/^[a-z0-9]+$/i.test(part) || part.length < 5 || !/\d/.test(part)) return false;
  const description = receiptReference(line, aliases.description) ?? "";
  return description.toUpperCase().split(/[^A-Z0-9]+/).includes(part.toUpperCase());
}

/**
 * One PO line per invoice row: an exact identity first, then Material code and
 * description. Rows repeating one material pair with its PO items in order only
 * when both sides have the same count, so nothing is guessed.
 */
export function matchInvoicePoLines(rows: Row[], lines: Row[], po: string): { line: Row | undefined; exact: boolean }[] {
  const scoped = lines.filter((line) => {
    const linePo = receiptReference(line, aliases.po);
    return !linePo || sameCode(linePo, po.trim());
  });
  const result = rows.map((row) => ({ line: matchReceiptPoLine(row, lines, po), exact: true }));
  const taken = new Set(result.map((entry) => entry.line).filter(Boolean));
  const groups = new Map<string, { indexes: number[]; candidates: Row[] }>();
  rows.forEach((row, index) => {
    if (result[index].line) return;
    const rowPo = receiptReference(row, aliases.po);
    if (rowPo && !sameCode(rowPo, po.trim())) return;
    const material = receiptReference(row, aliases.material);
    const description = normalize(receiptReference(row, aliases.description) ?? "");
    const byDescription = (line: Row) => normalize(receiptReference(line, aliases.description) ?? "") === description;
    let candidates = material ? scoped.filter((line) => sameCode(receiptReference(line, aliases.material), material))
      : description ? scoped.filter(byDescription) : [];
    if (material && !candidates.length) candidates = scoped.filter((line) => hasInvoicePart(line, material));
    if (material && description && candidates.length > 1 && candidates.some(byDescription)) candidates = candidates.filter(byDescription);
    const item = receiptReference(row, aliases.item);
    const byItem = candidates.filter((line) => sameCode(receiptReference(line, aliases.item), item));
    if (byItem.length) candidates = byItem;
    if (candidates.length === 1) { result[index] = { line: candidates[0], exact: false }; taken.add(candidates[0]); return; }
    if (!candidates.length) return;
    const key = candidates.map((line) => scoped.indexOf(line)).join(",");
    const group = groups.get(key) ?? { indexes: [], candidates };
    group.indexes.push(index);
    groups.set(key, group);
  });
  for (const group of groups.values()) {
    const free = group.candidates.filter((line) => !taken.has(line));
    if (free.length !== group.indexes.length) continue;
    group.indexes.forEach((index, position) => { result[index] = { line: free[position], exact: false }; });
  }
  return result;
}

/** Invoice order and multiplicity own the table; SAP only enriches matched rows. */
export function receiptInvoicePoTable<T extends Record<string, string | number | boolean>>(
  invoice: T[], lines: Row[], po: string, map: (line: Row) => T, previous: T[] = [],
): { rows: T[]; unmatched: T[] } {
  const unmatched: T[] = [];
  const sources = invoice.map((original, index) => {
    const old = previous.length === invoice.length ? previous[index] : undefined;
    const sameIdentity = old && [aliases.material, aliases.description].every(names =>
      !receiptReference(original, names) || receiptReference(original, names) === receiptReference(old, names));
    const oldPo = old && receiptReference(old, aliases.po);
    return (sameIdentity && (!oldPo || oldPo === po.trim()) ? { ...original, ...old } : { ...original }) as T;
  });
  const matches = matchInvoicePoLines(sources, lines, po);
  const rows = sources.map((source, index) => {
    const exact = matches[index].exact;
    const match = matches[index].line
      ?? (invoice.length === 1 && lines.length === 1 && !receiptReference(source, aliases.material)
        && !receiptReference(source, aliases.item) && !receiptReference(source, aliases.description)
        && (!receiptReference(source, aliases.po) || receiptReference(source, aliases.po) === po.trim())
        && (!receiptReference(lines[0], aliases.po) || receiptReference(lines[0], aliases.po) === po.trim()) ? lines[0] : undefined);
    if (!match) { unmatched.push(source); return source; }
    const mapped = map(match);
    const enriched = mergeReceiptPoItems([source], [match], po, () => mapped)[0];
    // A successful single-line fallback may have no identity yet.
    const next = enriched === source ? { ...source } : enriched;
    for (const [key, value] of Object.entries(mapped)) {
      const name = normalize(key);
      const filled = value !== undefined && value !== null && String(value).trim() !== "";
      const freshReference = /^(openqty|openquantity|poquantity)$/.test(name);
      const poUnit = /^(unit|uom)$/.test(name) && receiptReference(match, aliases.unit) !== undefined;
      // The PO owns its storage location, and the item number of a row matched by material.
      const poOwned = filled && (name === "storagelocation" || (!exact && /^(poitem|purchaseorderitem)$/.test(name))
        || (!exact && hasInvoicePart(match, receiptReference(source, aliases.material))
          && /^(material|materialscode|materialcode)$/.test(name)));
      const missing = next[key] === undefined || next[key] === null || String(next[key]).trim() === "";
      const receiptValue = /quantity|qty|amount|value|rate|tax/i.test(name) && !freshReference;
      if (freshReference || poUnit || poOwned || (missing && !receiptValue)) Object.assign(next, { [key]: value });
    }
    const sapUnit = receiptReference(match, aliases.unit);
    if (sapUnit) for (const key of Object.keys(next)) if (/^(unit|uom)$/.test(normalize(key))) Object.assign(next, { [key]: sapUnit });
    if (!exact && hasInvoicePart(match, receiptReference(source, aliases.material))) {
      const sapMaterial = receiptReference(match, aliases.material);
      if (sapMaterial) for (const key of Object.keys(next)) {
        if (aliases.material.some(alias => normalize(alias) === normalize(key))) Object.assign(next, { [key]: sapMaterial });
      }
    }
    return next;
  });
  return { rows, unmatched };
}

/** Compare decimal strings exactly so repeated fractions neither exceed nor hide a SAP limit. */
function exceedsOpenQuantity(quantities: string[], limit: string): boolean {
  const values = [...quantities, limit];
  const scale = Math.max(...values.map((value) => (value.split(".")[1] ?? "").length));
  const units = (value: string) => {
    const [whole, fraction = ""] = value.split(".");
    return BigInt((whole || "0") + fraction.padEnd(scale, "0"));
  };
  return quantities.reduce((sum, quantity) => sum + units(quantity), BigInt(0)) > units(limit);
}

export function validateReceiptPo(header: Row, items: Row[], lines: Row[], po: string, status: {
  loading?: boolean; notFound?: boolean; error?: string | null;
} = {}): ReceiptCheck[] {
  const unavailable = status.loading ? "Checking SAP…" : status.error ? status.error
    : status.notFound ? "PO Number not found" : "Use Enter to check the PO";
  const available = !status.loading && !status.error && !status.notFound && lines.length > 0;
  const checks: ReceiptCheck[] = [{ label: "PO", state: available ? "pass" : status.notFound ? "fail" : "unverified", detail: available ? `${po}: ${lines.length} SAP line(s)` : unavailable }];
  for (const key of ["vendor", "gst"] as const) {
    const entered = receiptReference(header, aliases[key]);
    const returned = available ? lines.map((line) => receiptReference(line, aliases[key])) : [];
    const unique = [...new Set(returned.filter((value) => value !== undefined).map((value) => value.toUpperCase()))];
    const known = entered !== undefined && returned.length > 0 && returned.every((value) => value !== undefined) && unique.length === 1;
    checks.push({ label: key === "vendor" ? "Vendor" : "GST", state: !known ? "unverified" : entered.toUpperCase() === unique[0] ? "pass" : "fail",
      detail: !known ? "SAP comparison value or entered value unavailable/ambiguous" : entered.toUpperCase() === unique[0] ? "Matches SAP PO" : `Does not match SAP PO (${returned[0]})` });
  }
  const totals = new Map<Row, string[]>();
  let unknown = !available || items.length === 0;
  for (const row of items) {
    const match = available ? matchReceiptPoLine(row, lines, po) : undefined;
    // The existing create contract gives Quantity precedence over GR display fields.
    const quantity = aliases.quantity.map((name) => receiptReference(row, [name])).find((value) => value !== undefined);
    const unit = receiptReference(row, aliases.unit);
    const sapUnit = match ? receiptReference(match, aliases.unit) : undefined;
    const limit = match ? receiptReference(match, aliases.open) : undefined;
    if (!match || !isValidQuantity(quantity) || !isValidQuantity(limit) || !unit || unit !== sapUnit) { unknown = true; continue; }
    if (quantity !== undefined) totals.set(match, [...(totals.get(match) ?? []), quantity]);
  }
  const excess = [...totals].filter(([line, quantities]) => exceedsOpenQuantity(quantities, receiptReference(line, aliases.open) ?? "0"));
  checks.push({ label: "Quantity", state: excess.length ? "fail" : unknown ? "unverified" : "pass",
    detail: excess.length ? excess.map(([line, quantities]) => `PO item ${receiptReference(line, aliases.item) ?? receiptReference(line, aliases.material)}: ${quantities.join(" + ")} exceeds open quantity ${receiptReference(line, aliases.open)}`).join("; ")
      : unknown ? "A unique PO item, matching unit and SAP open quantity are required for comparison" : "Within SAP open quantities" });
  return checks;
}