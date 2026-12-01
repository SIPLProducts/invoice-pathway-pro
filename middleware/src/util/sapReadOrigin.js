"use strict";
function httpsOrigin(raw) {
  const url = new URL(raw);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash || url.port || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url.hostname) || /^(localhost|.*\.localhost)$/i.test(url.hostname) || /^[\d.]+$/.test(url.hostname)) throw new Error("SAP read origin must be a public HTTPS hostname without credentials, port, path, or query.");
  return url.origin;
}
function resolveReadOrigin(raw, method, env = process.env) {
  if (!raw) return undefined;
  try {
    if (method !== "GET") throw new Error("SAP origin selection is allowed only for GET requests.");
    const origin = httpsOrigin(raw);
    const approved = [env.SAP_BASE_URL, ...(env.SAP_READ_ALLOWED_ORIGINS || "").split(",")].filter(Boolean).map((s) => httpsOrigin(s.trim()));
    if (!approved.includes(origin)) throw new Error("This SAP read host is not approved. Add its HTTPS origin to SAP_READ_ALLOWED_ORIGINS in middleware/.env and restart the middleware.");
    return origin;
  } catch (cause) {
    const error = new Error(cause.message);
    error.code = "sap_read_origin_rejected";
    error.sapStatus = 400;
    throw error;
  }
}
module.exports = { resolveReadOrigin };