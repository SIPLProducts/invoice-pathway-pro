import { describe, expect, it } from 'vitest';
import { middlewareOrigin } from '../../supabase/functions/_shared/middlewareOrigin';

describe('server-owned middleware origins', () => {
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