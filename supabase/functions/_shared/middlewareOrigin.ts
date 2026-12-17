/** Exact server-owned exceptions; never accept an allowlist from browser settings. */
export function middlewareOrigin(raw: string, allowedOrigins = '', internalUrl = ''): string {
  let target = raw.trim();
  // Only the supported same-origin settings may use an operator-owned destination.
  // Never derive this from browser headers or a URL supplied in the request body.
  if (/^\/(?:api\/?)?$/i.test(target)) {
    if (!internalUrl.trim()) {
      throw new Error('Set DMR_MIDDLEWARE_INTERNAL_URL in the function runner to use /api in Connection & Credentials.');
    }
    target = internalUrl.trim();
  }
  let url: URL;
  try { url = new URL(target); } catch {
    throw new Error('Set a complete middleware URL in Connection & Credentials.');
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || !/^\/(api\/?|)?$/i.test(url.pathname)) {
    throw new Error('Use a middleware base URL without credentials, query parameters or extra paths.');
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  // Metadata, unspecified and link-local endpoints are never middleware destinations.
  if (/^(0\.|169\.254\.|\[fe[89ab]|\[::\]$)/i.test(host) || host === 'metadata.google.internal') {
    throw new Error('This middleware address is not permitted.');
  }
  const privateHost = /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/i.test(host);
  const allowed = allowedOrigins.split(',').some(value => {
    try {
      const entry = new URL(value.trim());
      return !entry.username && !entry.password && !entry.search && !entry.hash && entry.pathname === '/' && entry.origin === url.origin;
    } catch { return false; }
  });
  if (privateHost && !allowed) {
    throw new Error('LAN middleware is not enabled on this server. Ask the administrator to allow this exact address in the function runner.');
  }
  const httpLanHost = /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]$|\[f[cd])/i.test(host);
  if (url.protocol === 'http:' && !(httpLanHost && allowed)) {
    throw new Error('Public middleware connections require HTTPS.');
  }
  return url.origin;
}