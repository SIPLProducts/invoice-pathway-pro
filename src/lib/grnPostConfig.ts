import type { SapApi } from "./sapApisStore";
import { GRN_REQUEST_EXAMPLES } from "./grnRequest";

/** Upgrade only the verified obsolete examples, never user-defined templates. */
function refreshLineTemplate(text: string | undefined, kind: "single" | "multiple"): string | undefined {
  if (!text) return text;
  try {
    const body: unknown = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) return text;
    const fields = body as Record<string, unknown>;
    const expectedDate = kind === "single" ? "2026-12-30" : "2026-12-01";
    const expectedLocations = kind === "single" ? "10:ST00" : "10:ST00,20:ST00,30:ST00";
    if (Object.keys(fields).length === 2 && fields.PostingDate === expectedDate && fields.StorageLocations === expectedLocations) {
      return GRN_REQUEST_EXAMPLES[kind];
    }
  } catch { /* Leave invalid user JSON for the existing editor validation. */ }
  return text;
}

/** Refresh only this posting action; preserve global and per-API connection settings. */
export function refreshGrnPostConfig(api: SapApi, current: SapApi): SapApi {
  if (api.name !== "Post Mat Doc Against DMR") return api;
  const single = api.requestPayloadSource === "by-line-count" ? refreshLineTemplate(api.requestSinglePayloadJson, "single") : api.requestSinglePayloadJson;
  const multiple = api.requestPayloadSource === "by-line-count" ? refreshLineTemplate(api.requestMultiplePayloadJson, "multiple") : api.requestMultiplePayloadJson;
  const templatesMatch = single === api.requestSinglePayloadJson && multiple === api.requestMultiplePayloadJson;
  const fieldsMatch = JSON.stringify(api.requestHeaderFields) === JSON.stringify(current.requestHeaderFields);
  if (fieldsMatch && api.scripts?.csrfFetch === true && templatesMatch) return api;
  return {
    ...api,
    ...(!templatesMatch ? { requestSinglePayloadJson: single, requestMultiplePayloadJson: multiple } : {}),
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