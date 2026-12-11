export const cancellationRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
export function cancellationService(endpoint: string): string | null {
  if (!endpoint.startsWith('/sap/') || endpoint.includes('..') || /[\r\n]/.test(endpoint)) return null;
  const segments = endpoint.split('?')[0].replace(/\/$/, '').split('/');
  let index = segments.findIndex((segment, i) => i > 0 && /^\d{4}$/.test(segments[i - 1] ?? '') && !!segment);
  if (index < 0) index = segments.length - 1;
  return segments.slice(0, index).join('/');
}
export function cancellationTarget(settings: { name: string; config: unknown }[], postingEndpoint: string) {
  const service = cancellationService(postingEndpoint);
  const matches = settings.map((row): Record<string, unknown> => ({ name: row.name, ...cancellationRecord(row.config) })).filter(api => {
    const endpoint = String(api.endpoint ?? '');
    return service && api.status === 'Active' && api.method === 'POST' && /cancelgoodsreceipt/i.test(endpoint) && endpoint.includes('{gate_id}') && cancellationService(endpoint) === service;
  });
  if (matches.length !== 1) throw new Error('Configure exactly one active Cancel Mat Doc Against DMR action on this GRN service in SAP API Settings. No cancellation was sent.');
  return matches[0];
}
export function cancellationHeaders(api: Record<string, unknown>, gateId: string, secret: string) {
  const endpoint = String(api.endpoint ?? '');
  const headers: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': 'true', 'x-sap-path': endpoint.replace(/\{gate_id\}/g, encodeURIComponent(gateId.replace(/'/g, "''"))).replace(/ /g, '%20'), 'x-sap-service-path': cancellationService(endpoint) ?? '' };
  if (/\{[^}]+\}/.test(headers['x-sap-path'])) throw new Error('Unsupported cancellation endpoint placeholder.');
  if (secret) headers['x-proxy-secret'] = secret;
  const scripts = cancellationRecord(api.scripts);
  if (typeof scripts.csrfFetch === 'boolean') headers['x-sap-csrf'] = scripts.csrfFetch ? 'on' : 'off';
  if (typeof scripts.authUser === 'string' && /^[A-Za-z0-9_.@-]{1,64}$/.test(scripts.authUser)) headers['x-sap-user'] = scripts.authUser;
  return headers;
}
