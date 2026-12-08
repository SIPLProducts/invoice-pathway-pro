type Row = Record<string, unknown>;
export function sapValue(row: Row, key: string): string {
  if (Object.prototype.hasOwnProperty.call(row, key)) return String(row[key] ?? '').trim();
  const normalized = key.replace(/_/g, '').toLowerCase();
  const keys = Object.keys(row).filter(k => k.replace(/_/g, '').toLowerCase() === normalized);
  return keys.length === 1 ? String(row[keys[0]] ?? '').trim() : '';
}
const meaningful = (s: string) => s !== '' && !/^0+$/.test(s);
/** Only complete, exact Gate/document/year reversal evidence can release a posting. */
export function verifiedGrnReversals(gate: string, originals: Row[], rows: Row[]): Row[] {
  if (!originals.length) throw new Error('Original SAP document reference is missing.');
  const matching = rows.filter(row => sapValue(row, 'gate_id') === gate);
  const reversals: Row[] = [];
  for (const original of originals) {
    const doc = sapValue(original, 'material_doc');
    const year = sapValue(original, 'material_doc_year');
    if (!meaningful(doc) || !meaningful(year)) throw new Error('Original SAP document and year are required.');
    const hits = matching.filter(row => sapValue(row, 'cancel_ref_doc') === doc && sapValue(row, 'cancel_ref_year') === year && meaningful(sapValue(row, 'material_doc')) && meaningful(sapValue(row, 'material_doc_year')) && sapValue(row, 'material_doc') !== doc);
    const unique = new Map(hits.map(row => [JSON.stringify([sapValue(row, 'material_doc'), sapValue(row, 'material_doc_year')]), row]));
    if (unique.size !== 1) throw new Error('SAP has not confirmed one unambiguous reversal for the original GRN.');
    const hit = Array.from(unique.values())[0];
    reversals.push({ gate_id: gate, material_doc: sapValue(hit, 'material_doc'), material_doc_year: sapValue(hit, 'material_doc_year'), cancel_ref_doc: doc, cancel_ref_year: year });
  }
  // A later active receipt or a reversal of the reversal makes reopening unsafe.
  for (const row of matching) {
    const doc = sapValue(row, 'material_doc');
    const year = sapValue(row, 'material_doc_year');
    if (!meaningful(doc) || !meaningful(year)) continue;
    const isReversal = meaningful(sapValue(row, 'cancel_ref_doc'));
    const isReversed = matching.some(r => sapValue(r, 'cancel_ref_doc') === doc && sapValue(r, 'cancel_ref_year') === year);
    if ((!isReversal && !isReversed) || (reversals.some(r => r.material_doc === doc && r.material_doc_year === year) && isReversed)) throw new Error('SAP shows an active or conflicting material document; reposting remains blocked.');
  }
  return reversals;
}