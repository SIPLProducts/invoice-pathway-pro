import type { SapApi } from './sapApisStore';

export const isRetiredSapApi = (name: string) =>
  ['zui_gate_service', 'zmrb_inward_inspection'].includes(name.trim().toLowerCase());

/** Resolve only explicit active creation POSTs; never guess from 'Gate'. */
export function dmrCreateApi(apis: SapApi[]): SapApi | undefined {
  const candidates = apis.filter(api => api.method === 'POST' && api.status === 'Active'
    && !isRetiredSapApi(api.name) && !!api.endpoint?.trim());
  for (const pattern of [/^\s*create[_ ]?dmr\s*$/i, /^\s*create[ _-]+dmr[ _-]+entry\s*$/i,
    /^\s*create[ _-]*gate[ _-]*(service|entry)\s*$/i]) {
    const matches = candidates.filter(api => pattern.test(api.name));
    if (matches.length) return matches.length === 1 ? matches[0] : undefined;
  }
  return undefined;
}
