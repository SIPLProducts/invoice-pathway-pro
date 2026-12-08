type Row = Record<string, unknown>;
export const asRecord = (v: unknown): Row => v && typeof v === 'object' && !Array.isArray(v) ? v as Row : {};
export function fieldValue(obj: unknown, path: string): unknown {
  let value = obj;
  for (const part of path.split('.')) {
    const row = asRecord(value);
    if (Object.prototype.hasOwnProperty.call(row, part)) { value = row[part]; continue; }
    const keys = Object.keys(row).filter(k => k.replace(/_/g, '').toLowerCase() === part.replace(/_/g, '').toLowerCase());
    if (keys.length !== 1) return undefined;
    value = row[keys[0]];
  }
  return value;
}
export const codeValue = (v: unknown) => typeof v === 'string' || typeof v === 'number' ? String(v).trim() : '';
export function selectDmrApi(configs: { name: string; config: unknown }[]): Row {
  const candidates = configs.map((s): Row & { name: string } => ({ ...asRecord(s.config), name: s.name })).filter(a => a.method === 'GET' && a.status === 'Active' && /get[ _-]?dmr|dmr[ _-]?list|gate(header|service)/i.test(`${a.name} ${a.endpoint} ${a.proxyPath ?? ''}`));
  const api = candidates.find(a => /get[ _-]?dmr[ _-]?list/i.test(a.name)) ?? candidates[0];
  if (!api) throw new Error('Activate Get DMR List in SAP API Settings.');
  return api;
}
export function plantField(api: Row): string {
  const fields = Array.isArray(api.responseHeaderFields) ? api.responseHeaderFields.map(asRecord) : [];
  const matching = fields.filter(f => String(f.key ?? '').replace(/_/g, '').toLowerCase() === 'plant' || String(f.label ?? '').trim().toLowerCase() === 'plant');
  if (matching.length > 1) throw new Error('The DMR Plant field is ambiguous in SAP API Settings.');
  return String(matching[0]?.key || 'plant');
}
export function sapPlantCodes(rows: Row[], field: string): string[] {
  return [...new Set(rows.map(row => codeValue(fieldValue(row, field))).filter(Boolean))].sort();
}
export function gatePlantCode(rows: Row[], gate: string, rowKey: string, field: string): string {
  const hits = rows.filter(row => codeValue(fieldValue(row, rowKey)) === gate);
  const codes = sapPlantCodes(hits, field);
  if (!hits.length || codes.length !== 1 || hits.some(row => !codeValue(fieldValue(row, field)))) throw new Error('The selected DMR must have one unambiguous SAP plant.');
  return codes[0];
}
/** Only configured cookie-free GETs, with bounded service-scoped pagination. */
export async function readDmrPlants(api: Row, connection: Row, fetcher: typeof fetch = fetch): Promise<Row[]> {
  const middleware = asRecord(api.middleware);
  const base = String(connection.middlewareUrl || middleware.url || '').trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  let proxy: URL;
  try { proxy = new URL(base); } catch { throw new Error('Plant verification requires a public HTTPS middleware URL in Connection & Credentials.'); }
  if (proxy.protocol !== 'https:' || proxy.username || proxy.password || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(proxy.hostname)) throw new Error('Plant verification requires a public HTTPS middleware URL in Connection & Credentials.');
  const sap = new URL(String(api.baseUrl || connection.sapHost || ''));
  if (sap.protocol !== 'https:' || sap.username || sap.password) throw new Error('Configure a valid HTTPS SAP read origin.');
  const initial = new URL(String(api.endpoint || ''), sap);
  if (initial.origin !== sap.origin || !initial.pathname.startsWith('/sap/') || initial.pathname.includes('..') || /\{[^}]+\}/.test(String(api.endpoint))) throw new Error('Configure a complete DMR list read endpoint.');
  const servicePath = initial.pathname.slice(0, initial.pathname.lastIndexOf('/') + 1);
  let path: string | null = initial.pathname + initial.search;
  const visited = new Set<string>();
  const rows: Row[] = [];
  const signal = AbortSignal.timeout(30000);
  while (path) {
    if (visited.has(path) || visited.size >= 1000) throw new Error('SAP pagination is repeated or incomplete.');
    visited.add(path);
    const headers: Record<string,string> = { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true', 'x-sap-path': path, 'x-sap-service-path': servicePath.replace(/\/$/, ''), 'x-sap-read-origin': sap.origin };
    const secret = String(connection.proxySecret || middleware.secret || '');
    if (secret) headers['x-proxy-secret'] = secret;
    const scripts = asRecord(api.scripts);
    if (typeof scripts.csrfFetch === 'boolean') headers['x-sap-csrf'] = scripts.csrfFetch ? 'on' : 'off';
    if (typeof scripts.authUser === 'string' && /^[A-Za-z0-9_.@-]{1,64}$/.test(scripts.authUser)) headers['x-sap-user'] = scripts.authUser;
    const response = await fetcher(`${base}/api/odata`, { method: 'GET', headers, signal, credentials: 'omit', redirect: 'error' });
    if (!response.ok) throw new Error(`SAP plant read failed (HTTP ${response.status}).`);
    const data = await response.json();
    const collection = fieldValue(data, String(api.rowsPath || 'value'));
    if (!Array.isArray(collection)) throw new Error('SAP did not return the configured DMR list.');
    rows.push(...collection.map(asRecord));
    const next = asRecord(data)['@odata.nextLink'];
    if (typeof next !== 'string') { path = null; continue; }
    const resolved = new URL(next, new URL(path, sap));
    if (resolved.origin !== sap.origin || !resolved.pathname.startsWith(servicePath) || resolved.username || resolved.password) throw new Error('SAP pagination left the configured service.');
    path = resolved.pathname + resolved.search;
  }
  return rows;
}