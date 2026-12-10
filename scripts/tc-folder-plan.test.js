const test = require("node:test");
const assert = require("node:assert");
const { buildPlan, cleanName } = require("./tc-folder-plan");

test("groups pending cases by folder path", () => {
  const plan = buildPlan(
    ["T001", "T002", "T003"],
    [
      { path: ["Transactions", "Person filter"], cases: ["T001", "T002"] },
      { path: ["Transactions", "Row details"], cases: ["T003"] },
    ],
  );
  assert.deepStrictEqual(plan, [
    { path: "Transactions/Person filter", ids: ["T001", "T002"] },
    { path: "Transactions/Row details", ids: ["T003"] },
  ]);
});

test("drops unknown ids and ids already used by an earlier group", () => {
  const plan = buildPlan(
    ["T001", "T002"],
    [
      { path: ["A"], cases: ["T001", "T999"] },
      { path: ["B"], cases: ["T001", "T002"] },
    ],
  );
  assert.deepStrictEqual(plan, [
    { path: "A", ids: ["T001"] },
    { path: "B", ids: ["T002"] },
  ]);
});

test("skips groups with an empty path or no valid cases", () => {
  const plan = buildPlan(
    ["T001"],
    [
      { path: [], cases: ["T001"] },
      { path: ["X"], cases: ["T404"] },
      { cases: ["T001"] },
      null,
    ],
  );
  assert.deepStrictEqual(plan, []);
});

test("limits depth to 3 levels", () => {
  const plan = buildPlan(
    ["T001"],
    [{ path: ["A", "B", "C", "D"], cases: ["T001"] }],
  );
  assert.strictEqual(plan[0].path, "A/B/C");
});

test("cleans folder names: slashes, tabs, spaces and length", () => {
  assert.strictEqual(cleanName("  Row / details\tview  "), "Row details view");
  assert.strictEqual(cleanName("x".repeat(100)).length, 40);
  assert.strictEqual(cleanName("///"), "");
});

test("anything that is not an array of groups gives an empty plan", () => {
  assert.deepStrictEqual(buildPlan(["T001"], undefined), []);
  assert.deepStrictEqual(buildPlan(["T001"], { path: ["A"] }), []);
});
