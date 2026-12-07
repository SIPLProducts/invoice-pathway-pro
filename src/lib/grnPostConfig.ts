import type { SapApi } from "./sapApisStore";

/** Refresh only this posting action; preserve global and per-API connection settings. */
export function refreshGrnPostConfig(api: SapApi, current: SapApi): SapApi {
  if (api.name !== "Post Mat Doc Against DMR") return api;
  const fieldsMatch = JSON.stringify(api.requestHeaderFields) === JSON.stringify(current.requestHeaderFields);
  if (fieldsMatch && api.scripts?.csrfFetch === true) return api;
  return {
    ...api,
    // Preserve configured service URLs; this refresh changes request metadata only.
    endpoint: api.endpoint,
    description: current.description,
    method: "POST",
    auth: "Basic",
    requestHeaderFields: current.requestHeaderFields,
    responseHeaderFields: current.responseHeaderFields,
    scripts: { ...api.scripts, csrfFetch: true },
  };
}