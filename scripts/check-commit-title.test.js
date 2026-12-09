const test = require("node:test");
const assert = require("node:assert/strict");
const { checkTitle, MAX_LENGTH } = require("./check-commit-title");

test("accepts conventional titles", () => {
  for (const title of [
    "feat(app): add card freeze",
    "fix(api): reject empty transfer",
    "chore(deps): bump expo",
    "feat(app)!: drop android 8",
    "docs(repo): simplify readme",
  ]) {
    assert.deepEqual(checkTitle(title), [], title);
  }
});

test("rejects titles that are not type(scope): subject", () => {
  for (const title of [
    "",
    "add card freeze",
    "feat: add card freeze",
    "feat(app) add card freeze",
    "feat(dev): add trigger",
  ]) {
    assert.notDeepEqual(checkTitle(title), [], title);
  }
});

test("names the problem for an unknown type or scope", () => {
  assert.match(checkTitle("wip(app): x")[0], /Unknown type "wip"/);
  assert.match(checkTitle("feat(mobile): x")[0], /Unknown scope "mobile"/);
});

test("enforces subject style and length", () => {
  assert.match(checkTitle("feat(app): Add thing")[0], /lowercase/);
  assert.match(checkTitle("feat(app): add thing.")[0], /period/);
  const long = `feat(app): ${"a".repeat(MAX_LENGTH)}`;
  assert.match(checkTitle(long)[0], /characters/);
});
