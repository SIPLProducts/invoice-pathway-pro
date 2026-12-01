"use strict";

const _log = require("./util/sessionLog");

const axios = require("axios");
const qs = require("querystring");
const { CookieJar } = require("tough-cookie");
const { wrapper } = require("axios-cookiejar-support");
const { fromAxios, detectAuthHtml } = require("./util/errors");
const sapSessionStore = require("./sapSessionStore");
const sapTarget = require("./sapTarget");
const {
  logSapCall,
  logLoginOk,
  logLoginFail,
  logRetry,
} = require("./util/sessionLog");

const {
  SAP_BASE_URL,
  SAP_SERVICE_PATH,
  SAP_CLIENT = "100",
  SAP_USER,
  SAP_PASSWORD,
  SAP_AUTH_MODE = "basic", // "basic" | "basic_stateless" | "bearer" | "oauth_cc"
  SAP_BEARER_TOKEN,
  SAP_OAUTH_TOKEN_URL,
  SAP_OAUTH_CLIENT_ID,
  SAP_OAUTH_CLIENT_SECRET,
} = process.env;

const authMode = String(SAP_AUTH_MODE).toLowerCase();
const useBearer = authMode === "bearer";
const useOauthCc = authMode === "oauth_cc";
const configuredBasicStateless = authMode === "basic_stateless";
const useBasic = !useBearer && !useOauthCc && !configuredBasicStateless;

// Runtime fallback: if cookie-based login returns sap_no_cookies, we flip this
// flag for the rest of the process and switch to per-request Basic auth.
// COOKIES DISABLED (Nov 2026): SAP now accepts plain Basic auth on every request.
// The cookie/session code below is kept but bypassed. Set SAP_USE_COOKIES=true to re-enable.
const COOKIES_DISABLED = String(process.env.SAP_USE_COOKIES || "").toLowerCase() !== "true";
let effectiveBasicStateless = configuredBasicStateless || (COOKIES_DISABLED && !useBearer && !useOauthCc);
function isStatelessActive() {
  return effectiveBasicStateless;
}
function effectiveAuthMode() {
  if (useBearer) return "bearer";
  if (useOauthCc) return "oauth_cc";
  if (effectiveBasicStateless) return "basic_stateless";
  return "basic";
}

if (!SAP_BASE_URL) {
  console.warn("[sapClient] Missing SAP_BASE_URL.");
}
if (useBearer && !SAP_BEARER_TOKEN) {
  console.warn("[sapClient] SAP_AUTH_MODE=bearer but SAP_BEARER_TOKEN is empty.");
} else if (useOauthCc && (!SAP_OAUTH_TOKEN_URL || !SAP_OAUTH_CLIENT_ID || !SAP_OAUTH_CLIENT_SECRET)) {
  console.warn(
    "[sapClient] SAP_AUTH_MODE=oauth_cc but SAP_OAUTH_TOKEN_URL / SAP_OAUTH_CLIENT_ID / SAP_OAUTH_CLIENT_SECRET missing.",
  );
} else if ((useBasic || configuredBasicStateless) && (!SAP_USER || !SAP_PASSWORD)) {
  console.warn("[sapClient] Basic auth selected but SAP_USER / SAP_PASSWORD missing.");
}

console.log(
  `[sapClient] mode=${authMode} ${
    useOauthCc
      ? `tokenUrl=${SAP_OAUTH_TOKEN_URL} clientId=${SAP_OAUTH_CLIENT_ID}`
      : useBearer
        ? "(static bearer token)"
        : configuredBasicStateless
          ? `user=${SAP_USER || "(unset)"} (stateless: Basic auth on every request, no cookie cache)`
          : `user=${SAP_USER || "(unset)"} (auto-cookie session enabled)`
  }`,
);

const jar = new CookieJar();

// --- OAuth client_credentials token cache ---
let cachedToken = null;
let cachedTokenExp = 0; // epoch ms

async function fetchOauthToken() {
  if (!useOauthCc) return null;
  const now = Date.now();
  if (cachedToken && now < cachedTokenExp - 60_000) return cachedToken;

  const res = await axios.post(
    SAP_OAUTH_TOKEN_URL,
    qs.stringify({ grant_type: "client_credentials" }),
    {
      auth: { username: SAP_OAUTH_CLIENT_ID, password: SAP_OAUTH_CLIENT_SECRET },
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      timeout: 20000,
      validateStatus: () => true,
    },
  );
  if (res.status >= 400 || !res.data?.access_token) {
    const err = new Error(`OAuth token fetch failed (${res.status}): ${JSON.stringify(res.data).slice(0, 300)}`);
    err.code = "sap_oauth_token_failed";
    err.sapStatus = 502;
    err.hint =
      "Check SAP_OAUTH_TOKEN_URL, SAP_OAUTH_CLIENT_ID and SAP_OAUTH_CLIENT_SECRET in middleware/.env. They come from the Communication Arrangement (OAuth 2.0) in your SAP tenant.";
    throw err;
  }
  cachedToken = res.data.access_token;
  const expiresIn = Number(res.data.expires_in || 3600);
  cachedTokenExp = now + expiresIn * 1000;
  return cachedToken;
}

const baseHeaders = { Accept: "application/json" };
if (useBearer && SAP_BEARER_TOKEN) {
  baseHeaders.Authorization = `Bearer ${SAP_BEARER_TOKEN}`;
}

const axiosOpts = {
    baseURL: `${SAP_BASE_URL}`,
    // NOTE: No instance-level Basic auth. We auto-login via sapSessionStore
    // and forward JSESSIONID/__VCAP_ID__ cookies on every request instead.
    timeout: 30000,
    jar,
    withCredentials: true,
    maxRedirects: 0,
    validateStatus: () => true,
    headers: baseHeaders,
};
if (COOKIES_DISABLED) {
  delete axiosOpts.jar;
  axiosOpts.withCredentials = false;
}
const http = COOKIES_DISABLED ? axios.create(axiosOpts) : wrapper(axios.create(axiosOpts));

// Inject fresh oauth_cc bearer on every request
http.interceptors.request.use(async (config) => {
  if (useOauthCc) {
    const token = await fetchOauthToken();
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let csrfToken = null;
let csrfFetchedAt = 0;
const CSRF_TTL_MS = 25 * 60 * 1000;

/**
 * Resolve the cookie string to forward to SAP for this request.
 * Priority:
 *   1. Caller-supplied cookies (manual override via x-sap-jsessionid headers)
 *   2. Auto-managed session from sapSessionStore (auto-login when missing/expired)
 */
async function resolveCookies(extraCookies) {
  if (COOKIES_DISABLED) return { cookies: "", source: "stateless" };
  if (extraCookies && String(extraCookies).trim()) {
    return { cookies: String(extraCookies).trim(), source: "manual" };
  }
  if (useBearer || useOauthCc) {
    return { cookies: "", source: "none" };
  }
  if (effectiveBasicStateless) {
    // Already in stateless mode (configured or auto-fallback): no cookies, Basic auth per request.
    return { cookies: "", source: configuredBasicStateless ? "stateless" : "auto-fallback" };
  }
  // Stateful basic: try cached first; if missing/expired, auto-login.
  let cookies = sapSessionStore.getCachedCookies();
  let source = "cache";
  if (!cookies) {
    try {
      cookies = await sapSessionStore.ensureSession();
      logLoginOk();
      source = "fresh-login";
    } catch (e) {
      // Auto-fallback: tenant returned 200 but no JSESSIONID/__VCAP_ID__ cookies.
      // Switch to stateless Basic auth for the rest of this process.
      if (e?.code === "sap_no_cookies" && SAP_USER && SAP_PASSWORD) {
        effectiveBasicStateless = true;
        console.log(
          "[SAP] LOGIN no-cookies -> switching to auth=basic_stateless (auto-fallback). Subsequent requests will send Basic auth on every call.",
        );
        return { cookies: "", source: "auto-fallback" };
      }
      logLoginFail(e);
      throw e;
    }
  }
  return { cookies, source };
}

/**
 * Build per-request axios config that injects a Cookie header.
 * When forwarding session cookies, do NOT send Basic auth alongside.
 * In basic_stateless mode, attach Basic auth on every request and skip cookies.
 */
function buildRequestConfig(cookies, extraHeaders = {}) {
  const cfg = { headers: { ...extraHeaders } };
  if (cookies) {
    cfg.headers.Cookie = cookies;
    if (useBasic) {
      cfg.auth = null;
      cfg.headers.Authorization = undefined;
    }
  } else if (effectiveBasicStateless) {
    const cred = resolveBasicCredentials();
    if (cred) cfg.auth = cred;
  }
  return cfg;
}

/**
 * Basic Auth user for this request. The API's Scripts tab may name a SAP user
 * (x-sap-user); its password must live in middleware/.env as SAP_PASSWORD_<USER>
 * (or SAP_PASSWORD when it is the default SAP_USER). Passwords never come from the browser.
 */
function resolveBasicCredentials() {
  const wanted = sapTarget.current().authUser;
  if (wanted && wanted !== SAP_USER) {
    const envKey = `SAP_PASSWORD_${wanted.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
    const pw = process.env[envKey];
    if (pw) return { username: wanted, password: pw };
    console.warn(`[sapClient] ${envKey} not set in .env - using default SAP_USER`);
  }
  return SAP_USER && SAP_PASSWORD ? { username: SAP_USER, password: SAP_PASSWORD } : null;
}

/** Turn Set-Cookie headers into a Cookie header value (used only within one write). */
function setCookieToHeader(setCookie) {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return list.map((c) => String(c).split(";")[0]).filter(Boolean).join("; ");
}

function ensureJson(res, path, hadCookies = false) {
  const authErr = detectAuthHtml(res);
  if (authErr) {
    if (hadCookies && authErr.code === "sap_auth_redirect") {
      authErr.code = "sap_session_expired";
      authErr.message = "SAP browser session expired or invalid. Will auto re-login.";
      authErr.hint = "The middleware will obtain fresh cookies on the next attempt automatically.";
    }
    console.error(`[sapClient] ${path} -> non-JSON (${authErr.code})`);
    throw authErr;
  }
}

async function ensureCsrf(force = false, cookies = "") {
  const stale = Date.now() - csrfFetchedAt > CSRF_TTL_MS;
  if (csrfToken && !force && !stale) return csrfToken;

  const cfg = buildRequestConfig(cookies, { "x-csrf-token": "fetch" });
  // Fetch the token from the service document root: works for any OData service.
  const res = await http.get(withClient(`/`), cfg);
  ensureJson(res, "CSRF fetch", Boolean(cookies));
  if (res.status >= 400) {
    const err = new Error(`CSRF fetch failed (${res.status})`);
    err.sapStatus = res.status;
    err.sapBody = res.data;
    err.code = "csrf_fetch_failed";
    throw err;
  }
  csrfToken = res.headers["x-csrf-token"] || null;
  csrfFetchedAt = Date.now();
  return csrfToken;
}

function withClient(path) {
  const svc = sapTarget.current().servicePath;
  const full = path.startsWith("/sap/") ? path : `${svc}${path}`;
  if (full.includes("sap-client=")) return full;
  return full + (full.includes("?") ? "&" : "?") + `sap-client=${SAP_CLIENT}`;
}

/**
 * Run a SAP call with auto re-login on session expiry.
 * `attempt({ cookies })` performs the actual http request and may throw
 * `sap_session_expired`, in which case we force-relogin and retry once.
 */
async function withAutoSession(method, path, extraCookies, attempt) {
  let { cookies, source } = await resolveCookies(extraCookies);
  logSapCall({ method, path, phase: source === "fresh-login" ? "(after login)" : "" });
  try {
    return await attempt({ cookies });
  } catch (e) {
    const isExpired = e?.code === "sap_session_expired" || e?.code === "sap_auth_redirect";
    // Only retry cookie-relogin when we are actually using stateful cookie mode.
    const canRelogin =
      useBasic && !effectiveBasicStateless && (!extraCookies || !String(extraCookies).trim());
    if (!isExpired || !canRelogin) throw e;

    logSapCall({ method, path, phase: "→ auto re-login" });
    sapSessionStore.clearSession();
    let fresh;
    try {
      fresh = await sapSessionStore.ensureSession();
      logLoginOk();
    } catch (loginErr) {
      logLoginFail(loginErr);
      throw loginErr;
    }
    csrfToken = null;
    try {
      const data = await attempt({ cookies: fresh });
      logRetry({ method, path, ok: true });
      return data;
    } catch (retryErr) {
      logRetry({ method, path, ok: false });
      throw retryErr;
    }
  }
}

async function sapGet(path, extraCookies = "", readOrigin) {
  // Alternate reads never share cookies or OAuth tokens with the default host.
  if (readOrigin && readOrigin !== String(SAP_BASE_URL || "").replace(/\/+$/, "")) {
    const credentials = resolveBasicCredentials();
    if (!credentials || !COOKIES_DISABLED || useBearer || useOauthCc) {
      const error = new Error("Alternate SAP read hosts require cookie-free Basic Auth credentials in middleware/.env.");
      error.code = "sap_read_auth_not_configured";
      error.sapStatus = 400;
      throw error;
    }
    const res = await axios.get(withClient(path), { baseURL: readOrigin, auth: credentials, headers: { Accept: "application/json" }, timeout: 30000, maxRedirects: 0, withCredentials: false, validateStatus: () => true });
    ensureJson(res, `GET ${path}`, false);
    if (res.status >= 400) throw fromAxios({ message: `GET ${path} failed`, response: res });
    return res.data;
  }
  return withAutoSession("GET", path, extraCookies, async ({ cookies }) => {
    _log.logSapPayload({ method: "GET", path });
    const cfg = buildRequestConfig(cookies);
    let res = await http.get(withClient(path), cfg);
    if (res.status === 401 && useOauthCc) {
      cachedToken = null;
      res = await http.get(withClient(path), cfg);
    }
    _log.logSapResponse({ method: "GET", path, status: res.status, data: res.data });
    ensureJson(res, `GET ${path}`, Boolean(cookies));
    if (res.status >= 400) {
      throw fromAxios({ message: `GET ${path} failed`, response: res });
    }
    return res.data;
  });
}

async function sapWrite(method, path, body, extraHeaders = {}, extraCookies = "") {
  // Stringify body ourselves so Axios cannot re-serialize and SAP always
  // receives application/json on the wire (otherwise SAP defaults to XML and
  // throws CX_SXML_PARSE_ERROR).
  const serialized = body === undefined || body === null ? undefined : JSON.stringify(body);

  return withAutoSession(method, path, extraCookies, async ({ cookies }) => {
    const csrfMode = sapTarget.current().csrf; // "on" | "off" | ""
    const stateless = !cookies;
    const doRequest = async () => {
      let token;
      let writeCookies = cookies;
      if (csrfMode === "off") {
        token = undefined;
      } else if (stateless) {
        // Same as the Postman "Before request" script: GET the service root with
        // x-csrf-token: fetch, then send that token on the POST. SAP binds the token
        // to the cookies it returns, so those cookies go on this one POST only
        // (never cached or reused).
        ({ token, cookies: writeCookies } = await fetchWriteCsrf("SAP"));
      } else {
        token = await ensureCsrf(false, cookies);
      }
      const cfg = buildRequestConfig("", {
        ...(token ? { "x-csrf-token": token } : {}),
        "If-Match": "*",
        ...extraHeaders,
        // Force these LAST so callers/extras cannot override them.
        "Content-Type": "application/json",
        Accept: "application/json",
      });
      if (writeCookies) cfg.headers.Cookie = writeCookies;
      if (!stateless && useBasic) cfg.auth = null;
      if (stateless) {
        const cred = resolveBasicCredentials();
        if (cred) cfg.auth = cred;
      }
      return http.request({
        method,
        url: withClient(path),
        data: serialized,
        transformRequest: [(d) => d],
        ...cfg,
      });
    };

    _log.logSapPayload({ method, path, body });
    console.log(`[SAP WRITE] ${method} ${path}\n[SAP WRITE] payload: ${serialized ?? "(none)"}`);
    let res = await doRequest();
    if (res.status === 401 && useOauthCc) {
      cachedToken = null;
      res = await doRequest();
    }
    if (
      res.status === 403 &&
      /csrf/i.test(res.headers["x-csrf-token"] || res.data?.toString?.() || "")
    ) {
      csrfToken = null;
      res = await doRequest();
    }
    _log.logSapResponse({ method, path, status: res.status, data: res.data });
    {
      const d = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
      console.log(`[SAP WRITE] ${res.status} response: ${d ? d.slice(0, 4000) : "(empty)"}`);
    }
    ensureJson(res, `${method} ${path}`, Boolean(cookies));
    if (res.status >= 400) {
      throw fromAxios({ message: `${method} ${path} failed`, response: res });
    }
    return res.data;
  });
}

/**
 * Per-write CSRF, same as the Postman "Before request" script: GET the service
 * root with x-csrf-token: fetch and return the token plus the cookies SAP bound
 * it to. Used for one write only, never cached.
 */
async function fetchWriteCsrf(tag) {
  const fcfg = buildRequestConfig("", { "x-csrf-token": "fetch" });
  const fres = await http.get(withClient(`/`), fcfg);
  ensureJson(fres, "CSRF fetch", false);
  const token = fres.headers["x-csrf-token"] || undefined;
  const cookies = setCookieToHeader(fres.headers["set-cookie"]);
  console.log(`[${tag}] CSRF fetch ${fres.status} token=${token ? "received" : "missing"}`);
  return { token, cookies };
}

async function sapBatch(multipartBody, boundary, extraCookies = "") {
  return withAutoSession("POST", "/$batch", extraCookies, async ({ cookies }) => {
    const csrfMode = sapTarget.current().csrf; // "on" | "off" | ""
    const stateless = !cookies;
    const doRequest = async () => {
      let token;
      let writeCookies = cookies;
      if (csrfMode === "off") {
        token = undefined;
      } else if (stateless) {
        ({ token, cookies: writeCookies } = await fetchWriteCsrf("SAP BATCH"));
      } else {
        token = await ensureCsrf(false, cookies);
      }
      const cfg = buildRequestConfig("", {
        ...(token ? { "x-csrf-token": token } : {}),
        "Content-Type": `multipart/mixed; boundary=${boundary}`,
        Accept: "multipart/mixed",
      });
      if (writeCookies) cfg.headers.Cookie = writeCookies;
      if (!stateless && useBasic) cfg.auth = null;
      if (stateless) {
        const cred = resolveBasicCredentials();
        if (cred) cfg.auth = cred;
      }
      return http.request({
        method: "POST",
        url: withClient(`/$batch`),
        data: multipartBody,
        ...cfg,
        transformRequest: [(d) => d],
      });
    };

    _log.logSapPayload({ method: "POST", path: "/$batch", body: multipartBody });
    let res = await doRequest();
    if (res.status === 401 && useOauthCc) {
      cachedToken = null;
      res = await doRequest();
    }
    if (res.status === 403) {
      csrfToken = null;
      res = await doRequest();
    }
    _log.logSapResponse({ method: "POST", path: "/$batch", status: res.status, data: res.data });
    ensureJson(res, "$batch", Boolean(cookies));
    if (res.status >= 400) {
      throw fromAxios({ message: `$batch failed`, response: res });
    }
    return res.data;
  });
}

function getAuthInfo() {
  const eff = effectiveAuthMode();
  return {
    authMode,
    effectiveAuthMode: eff,
    user: useOauthCc || useBearer ? null : SAP_USER || null,
    tokenUrl: useOauthCc ? SAP_OAUTH_TOKEN_URL : null,
    clientId: useOauthCc ? SAP_OAUTH_CLIENT_ID : null,
    hasBearer: useBearer ? Boolean(SAP_BEARER_TOKEN) : null,
    autoSession: useBasic && !effectiveBasicStateless,
    cookieSession: useBasic && !effectiveBasicStateless,
    stateless: eff === "basic_stateless",
    statelessFallback: effectiveBasicStateless && !configuredBasicStateless,
  };
}

/**
 * Build the Cookie string the middleware should forward to SAP, from request headers
 * supplied by the frontend (x-sap-jsessionid, x-sap-vcap-id). Kept as an emergency
 * override; the auto-session path is preferred.
 */
function buildCookieFromHeaders(req) {
  const j = req?.headers?.["x-sap-jsessionid"];
  const v = req?.headers?.["x-sap-vcap-id"];
  const parts = [];
  if (j) parts.push(`JSESSIONID=${j}`);
  if (v) parts.push(`__VCAP_ID__=${v}`);
  return parts.join("; ");
}

module.exports = {
  sapGet,
  sapWrite,
  sapBatch,
  ensureCsrf,
  SAP_CLIENT,
  getAuthInfo,
  buildCookieFromHeaders,
  isStatelessActive,
  effectiveAuthMode,
};
