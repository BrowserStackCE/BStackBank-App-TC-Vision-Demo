const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "unit-test-secret";
const { authMiddleware } = require("../../middleware/auth");

function mockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test("rejects requests without a token", () => {
  const res = mockRes();
  let nextCalled = false;
  authMiddleware({ headers: {} }, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("rejects an invalid token", () => {
  const res = mockRes();
  let nextCalled = false;
  authMiddleware(
    { headers: { authorization: "Bearer not-a-real-token" } },
    res,
    () => {
      nextCalled = true;
    },
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test("accepts a valid token and attaches the user", () => {
  const token = jwt.sign(
    { userId: "u1", email: "a@b.com", role: "user" },
    process.env.JWT_SECRET,
  );
  const req = { headers: { authorization: `Bearer ${token}` } };
  let nextCalled = false;
  authMiddleware(req, mockRes(), () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(req.user.userId, "u1");
});
