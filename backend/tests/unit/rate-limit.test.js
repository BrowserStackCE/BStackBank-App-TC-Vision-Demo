const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const rateLimit = require("express-rate-limit");

// Same options as middleware/rate-limit.js, with a tiny cap so the test is fast.
function buildApp(limit) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      limit,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { error: "Too many requests. Please try again shortly." },
    }),
  );
  app.get("/ping", (req, res) => res.json({ ok: true }));
  return app;
}

async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("allows requests under the limit and returns 429 once exceeded", async () => {
  await withServer(buildApp(2), async (base) => {
    assert.equal((await fetch(`${base}/ping`)).status, 200);
    assert.equal((await fetch(`${base}/ping`)).status, 200);
    const blocked = await fetch(`${base}/ping`);
    assert.equal(blocked.status, 429);
    assert.deepEqual(await blocked.json(), {
      error: "Too many requests. Please try again shortly.",
    });
  });
});

test("the app's real limiter exports a usable middleware", () => {
  const { apiLimiter } = require("../../middleware/rate-limit");
  assert.equal(typeof apiLimiter, "function");
});
