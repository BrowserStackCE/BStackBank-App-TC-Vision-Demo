// Integration tests: exercise the real Express app over HTTP.
// Only routes that do not need the database or third-party services are hit,
// so this runs in CI with dummy env values (no Neon / Stripe / Firebase access).
process.env.JWT_SECRET = "integration-test-secret";
process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
process.env.PG_SQL_CONNECTION_STRING =
  "postgresql://user:pass@localhost.invalid/db";
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
  type: "service_account",
  project_id: "ci-dummy",
  private_key_id: "dummy",
  private_key: require("node:crypto").generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  }).privateKey,
  client_email: "ci@ci-dummy.iam.gserviceaccount.com",
});

const test = require("node:test");
const assert = require("node:assert/strict");

const { app } = require("../../index");

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("GET / reports the server is running", async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "BStack Bank Server running" });
});

test("GET /health returns ok", async () => {
  const res = await fetch(`${baseUrl}/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, "ok");
  assert.equal(typeof body.uptime, "number");
});

test("protected routes reject requests without a token", async () => {
  for (const route of ["/account/profile", "/cards", "/transactions"]) {
    const res = await fetch(`${baseUrl}${route}`);
    assert.equal(res.status, 401, `${route} should require auth`);
  }
});

test("protected routes reject a forged token", async () => {
  const res = await fetch(`${baseUrl}/cards`, {
    headers: { Authorization: "Bearer forged.token.value" },
  });
  assert.equal(res.status, 401);
});
