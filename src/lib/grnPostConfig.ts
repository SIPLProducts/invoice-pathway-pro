import type { SapApi } from "./sapApisStore";

/** Refresh only this posting action; preserve global and per-API connection settings. */
export function refreshGrnPostConfig(api: SapApi, current: SapApi): SapApi {
  if (api.name !== "Post Mat Doc Against DMR") return api;
  const fieldsMatch = JSON.stringify(api.requestHeaderFields) === JSON.stringify(current.requestHeaderFields);
  if (api.endpoint === current.endpoint && fieldsMatch && api.scripts?.csrfFetch === true) return api;
  return {
    ...api,
    endpoint: current.endpoint,
    description: current.description,
    method: "POST",
    auth: "Basic",
    requestHeaderFields: current.requestHeaderFields,
    responseHeaderFields: current.responseHeaderFields,
    scripts: { ...api.scripts, csrfFetch: true },
  };
}