const test = require("node:test");
const assert = require("node:assert/strict");
const { serverError } = require("../../middleware/error");

const GENERIC_MESSAGE = "An unexpected error occurred. Please try again.";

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

// serverError IS the app's error responder: its contract is to answer a failed
// request with a safe body. Capture console.error so we can check what is logged.
function callServerError(err, context) {
  const res = mockRes();
  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(" "));
  try {
    serverError(res, err, context);
  } finally {
    console.error = original;
  }
  return { res, logged };
}

test("never leaks the internal error message to the client", () => {
  const { res } = callServerError(
    new Error("relation users does not exist"),
    "Test",
  );
  assert.deepEqual(res.body, { error: GENERIC_MESSAGE });
  assert.ok(
    !JSON.stringify(res.body).includes("relation users"),
    "response body must not contain the raw DB error",
  );
});

test("logs the real error server-side with its context label", () => {
  const { logged } = callServerError(
    new Error("relation users does not exist"),
    "Cards GET",
  );
  assert.equal(logged.length, 1);
  assert.match(logged[0], /\[Cards GET\]/);
  assert.match(logged[0], /relation users does not exist/);
});

test("signals failure with a 5xx status the client can act on", () => {
  const { res } = callServerError(new Error("boom"), "Test");
  assert.equal(res.statusCode, 500);
});

test("handles a non-Error value and uses the default context", () => {
  const { res, logged } = callServerError("plain string failure");
  assert.deepEqual(res.body, { error: GENERIC_MESSAGE });
  assert.match(logged[0], /\[Server\] plain string failure/);
});
