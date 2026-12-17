import { describe, expect, it } from 'vitest';
import { middlewareOrigin } from '../../supabase/functions/_shared/middlewareOrigin';

describe('server-owned middleware origins', () => {
  it.each(['/api', '/api/', '/', ' /api '])('resolves supported same-origin setting %s only through the server destination', value => {
    const origin = 'https://192.168.1.40:9000';
    expect(middlewareOrigin(value, origin, origin)).toBe(origin);
  });
  it('requires explicit internal configuration for /api instead of guessing an origin', () => {
    expect(() => middlewareOrigin('/api', 'https://192.168.1.40:9000')).toThrow('DMR_MIDDLEWARE_INTERNAL_URL');
  });
  it('still requires the exact LAN allowlist when using an internal fallback', () => {
    expect(() => middlewareOrigin('/api', '', 'https://192.168.1.40:9000')).toThrow('LAN middleware is not enabled');
  });
  it.each(['', '/other', '//evil.example.test', '/api?x=1', '/api#fragment', 'not-a-url'])('never redirects unsupported or empty saved settings %s to the internal origin', value => {
    expect(() => middlewareOrigin(value, 'https://192.168.1.40:9000', 'https://192.168.1.40:9000')).toThrow();
  });
  it.each(['http://169.254.169.254', 'https://metadata.google.internal', 'http://0.0.0.0', 'https://user:password@example.test', 'https://example.test/other', '/api'])('validates internal destination %s with the same security rules', internal => {
    expect(() => middlewareOrigin('/api', internal, internal)).toThrow();
  });
  it('preserves explicit absolute URLs even when an internal destination is configured', () => {
    expect(middlewareOrigin('https://182.74.18.67:9000', '', 'https://192.168.1.40:9000')).toBe('https://182.74.18.67:9000');
  });
  it('supports an explicitly allowlisted private HTTP endpoint but never public HTTP', () => {
    expect(middlewareOrigin('/api', 'http://192.168.1.40:8081', 'http://192.168.1.40:8081')).toBe('http://192.168.1.40:8081');
    expect(() => middlewareOrigin('/api', 'http://182.74.18.67:8081', 'http://182.74.18.67:8081')).toThrow('require HTTPS');
  });
  it('accepts the Production LAN HTTPS origin only when explicitly enabled', () => {
    const origin = 'https://192.168.1.40:9000';
    expect(() => middlewareOrigin(origin)).toThrow('LAN middleware is not enabled');
    expect(middlewareOrigin(origin, origin)).toBe(origin);
  });
  it('preserves public HTTPS IP and domain connections without an exception', () => {
    expect(middlewareOrigin('https://182.74.18.67:9000')).toBe('https://182.74.18.67:9000');
    expect(middlewareOrigin('https://dmr.example.test')).toBe('https://dmr.example.test');
  });
  it.each(['https://10.0.0.5:9000', 'https://172.16.0.5:9000', 'https://localhost:9000', 'http://127.0.0.1:8081', 'http://[::1]:8081'])('supports an exact approved internal address: %s', origin => {
    expect(() => middlewareOrigin(origin)).toThrow('LAN middleware is not enabled');
    expect(middlewareOrigin(origin, origin)).toBe(origin);
  });
  it('requires exact scheme, host and port rather than a wildcard', () => {
    const origin = 'https://192.168.1.40:9000';
    for (const allowed of ['*', 'https://192.168.*:9000', 'https://192.168.1.41:9000', 'https://192.168.1.40:9001', 'http://192.168.1.40:9000']) {
      expect(() => middlewareOrigin(origin, allowed)).toThrow('LAN middleware is not enabled');
    }
  });
  it('supports comma-separated origins and normalizes an optional /api suffix', () => {
    expect(middlewareOrigin(' https://192.168.1.40:9000/api/ ', 'https://10.0.0.5:9000, https://192.168.1.40:9000/')).toBe('https://192.168.1.40:9000');
  });
  it('does not allow public plain HTTP even when explicitly listed', () => {
    expect(() => middlewareOrigin('http://182.74.18.67:9000', 'http://182.74.18.67:9000')).toThrow('require HTTPS');
    expect(() => middlewareOrigin('http://[2001:4860:4860::8888]:9000', 'http://[2001:4860:4860::8888]:9000')).toThrow('require HTTPS');
  });
  it.each(['http://169.254.169.254', 'https://metadata.google.internal', 'http://0.0.0.0', 'https://[fe80::1]'])('blocks metadata/link-local/unspecified addresses even when listed: %s', origin => {
    expect(() => middlewareOrigin(origin, origin)).toThrow('not permitted');
  });
  it.each(['/api', 'not-a-url', 'file:///etc/passwd', 'https://user:password@example.test', 'https://example.test/?x=1', 'https://example.test/#fragment', 'https://example.test/other'])('rejects an unsafe or incomplete base URL: %s', value => {
    expect(() => middlewareOrigin(value, value)).toThrow();
  });
  it('ignores malformed allowlist entries instead of weakening the default', () => {
    expect(() => middlewareOrigin('https://192.168.1.40:9000', 'https://user:password@192.168.1.40:9000,https://192.168.1.40:9000/other')).toThrow('LAN middleware is not enabled');
  });
});