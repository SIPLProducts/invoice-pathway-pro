const { test } = require("node:test");
const assert = require("node:assert/strict");
const { resolveReadOrigin } = require("./sapReadOrigin");
const host = "https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com";
const env = { SAP_BASE_URL: "https://default.sap.test", SAP_READ_ALLOWED_ORIGINS: host };
test("the supplied tenant requires explicit approval", () => {
  assert.equal(resolveReadOrigin(host, "GET", env), host);
  assert.throws(() => resolveReadOrigin(host, "GET", { SAP_BASE_URL: env.SAP_BASE_URL }), /not approved/);
});
test("default host and missing override preserve existing routing", () => {
  assert.equal(resolveReadOrigin(env.SAP_BASE_URL, "GET", env), env.SAP_BASE_URL);
  assert.equal(resolveReadOrigin(undefined, "GET", env), undefined);
});
test("writes cannot override the SAP host", () => {
  for (const method of ["POST", "PATCH", "PUT", "DELETE"]) assert.throws(() => resolveReadOrigin(host, method, env), /only for GET/);
});
test("reject unsafe origins even when placed in the allowlist", () => {
  for (const raw of ["http://sap.test", "https://localhost", "https://127.0.0.1", "https://[::1]", "https://user:pass@sap.test", "https://sap.test/path", "https://sap.test?x=1", "https://sap.test#x", "https://sap.test:8080"]) {
    assert.throws(() => resolveReadOrigin(raw, "GET", { SAP_READ_ALLOWED_ORIGINS: raw }));
  }
  assert.throws(() => resolveReadOrigin("https://unapproved.test", "GET", env), /not approved/);
});