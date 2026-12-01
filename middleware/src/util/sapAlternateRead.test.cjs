const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

test("alternate reads use isolated Basic Auth, no cookies, no CSRF, and no redirects", async () => {
  const calls = [];
  const data = { value: [{ MaterialDoc: "5000001585", GateId: "0000000006" }] };
  const http = { interceptors: { request: { use() {} } }, get() { throw new Error("Shared default-host client used"); } };
  const axios = { create: () => http, get: async (url, config) => { calls.push({ url, config }); return { status: 200, headers: { "content-type": "application/json" }, data }; } };
  const log = new Proxy({}, { get: () => () => {} });
  const modules = {
    axios, querystring: require("node:querystring"), "tough-cookie": { CookieJar: class {} },
    "axios-cookiejar-support": { wrapper: (v) => v }, "./util/sessionLog": log,
    "./util/errors": { detectAuthHtml: () => false, fromAxios: (e) => e },
    "./sapSessionStore": { ensureSession() { throw new Error("Shared session used"); } },
    "./sapTarget": { current: () => ({ servicePath: "/sap/service", authUser: "" }) },
  };
  const context = { module: { exports: {} }, require: (id) => { if (!(id in modules)) throw new Error(`Unexpected module ${id}`); return modules[id]; }, process: { env: { SAP_BASE_URL: "https://default.sap.test", SAP_CLIENT: "100", SAP_USER: "TEST", SAP_PASSWORD: "test-only", SAP_AUTH_MODE: "basic_stateless" } }, console: { log() {}, warn() {} }, Buffer, Date, setTimeout, clearTimeout };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../sapClient.js"), "utf8"), context);
  const origin = "https://dde5e873-b32e-4495-9700-5a705108a5a6.abap.us10.hana.ondemand.com";
  const result = await context.module.exports.sapGet("/sap/service/ZC_GateMatDoc?$filter=GateId%20eq%20'0000000006'", "untrusted-cookie", origin);
  assert.equal(result, data);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].config.baseURL, origin);
  assert.equal(calls[0].config.auth.username, "TEST");
  assert.equal(calls[0].config.auth.password, "test-only");
  assert.equal(calls[0].config.headers.Cookie, undefined);
  assert.equal(calls[0].config.headers["x-csrf-token"], undefined);
  assert.equal(calls[0].config.maxRedirects, 0);
  assert.equal(calls[0].config.withCredentials, false);
  assert.equal(calls[0].url, "/sap/service/ZC_GateMatDoc?$filter=GateId%20eq%20'0000000006'&sap-client=100");
});