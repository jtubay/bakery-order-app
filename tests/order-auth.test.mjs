import test from "node:test";
import assert from "node:assert/strict";
import { cookieHeader, newToken, readToken, tokenHash, validCredentials, sameOrigin, requireOrderSession, readOrderSession } from "../lib/order-auth.ts";

const url = "https://bakery.example.test/api/orders";
const req = (token) => new Request(url, token ? { headers: { cookie: `bakery_order_session=${token}` } } : {});
test("order sessions use random tokens, digest storage and HttpOnly SameSite cookies", () => {
  const token = newToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(token, newToken());
  assert.notEqual(token, tokenHash(token));
  assert.equal(readToken(req(token)), token);
  assert.equal(readToken(req("invalid")), null);
  assert.equal(readToken(new Request(url, { headers: { cookie: `bakery_order_session=${token}; bakery_order_session=${newToken()}` } })), null);
  assert.match(cookieHeader(token), /HttpOnly; SameSite=Strict; Max-Age=1800/);
  assert.match(cookieHeader("", 0), /Max-Age=0/);
});
test("existing employee and manager credential rules are distinct", () => {
  assert.equal(validCredentials({ role: "employee", code: "employee1", credential: "123456" }), true);
  assert.equal(validCredentials({ role: "manager", code: "manager", credential: "a-long-test-password" }), true);
  assert.equal(validCredentials({ role: "manager", code: "manager", credential: "123456" }), false);
  assert.equal(validCredentials({ role: "employee", code: "employee1", credential: "a-long-test-password" }), false);
  assert.equal(validCredentials(null), false);
  assert.equal(validCredentials({ role: "other", code: "employee1", credential: "123456" }), false);
});
test("cross-site cookie mutations are rejected", () => {
  assert.equal(sameOrigin(new Request(url, { headers: { origin: "https://evil.example" } })), false);
  assert.equal(sameOrigin(new Request(url, { headers: { "sec-fetch-site": "cross-site" } })), false);
  assert.equal(sameOrigin(new Request(url, { headers: { origin: new URL(url).origin } })), true);
});
test("unauthenticated and malformed-cookie requests fail closed", async () => {
  assert.equal((await requireOrderSession(req())).status, 401);
  assert.equal((await requireOrderSession(req("malformed"))).status, 401);
});
test("session guard checks digest against the server on every operation and fails closed", async (t) => {
  const token = newToken();
  const saved = ["SUPABASE_URL", "STAFF_SUPABASE_SECRET_KEY", "STAFF_TIME_TRACKING_ENABLED"].map(k => [k, process.env[k]]);
  process.env.SUPABASE_URL = "https://example.invalid";
  process.env.STAFF_SUPABASE_SECRET_KEY = "test-secret";
  process.env.STAFF_TIME_TRACKING_ENABLED = "true";
  t.after(() => { for (const [k, v] of saved) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });
  let result = { name: "Test Employee", role: "employee" };
  const mocked = t.mock.method(globalThis, "fetch", async (target, init) => {
    assert.equal(String(target), "https://example.invalid/rest/v1/rpc/staff_order_session");
    assert.deepEqual(JSON.parse(init.body), { p_token_hash: tokenHash(token), p_revoke: false });
    return Response.json(result);
  });
  assert.deepEqual(await readOrderSession(req(token)), result);
  assert.equal(await requireOrderSession(req(token)), null);
  result = { name: "Test Manager", role: "manager" };
  assert.equal(await requireOrderSession(req(token)), null);
  result = null;
  assert.equal((await requireOrderSession(req(token))).status, 401);
  mocked.mock.mockImplementation(async () => { throw new Error("offline"); });
  assert.equal((await requireOrderSession(req(token))).status, 503);
});
