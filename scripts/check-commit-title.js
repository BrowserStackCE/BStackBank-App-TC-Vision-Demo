#!/usr/bin/env node
// Checks a commit / PR title against the Conventional Commits format:
//   type(scope): subject      e.g.  feat(app): add card freeze
// Used by make-pr.sh (before opening a PR) and by the "PR title" workflow.
// Usage: node scripts/check-commit-title.js "<title>"

const TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
];
const SCOPES = ["app", "api", "ci", "deps", "docs", "build", "repo"];
const MAX_LENGTH = 72;

/** @returns {string[]} problems; empty when the title is valid */
function checkTitle(title) {
  const value = String(title || "").trim();
  if (!value) return ["Title is empty."];

  const match = /^([a-z]+)\(([a-z0-9-]+)\)(!?): (.+)$/.exec(value);
  if (!match) {
    return [`"${value}" does not match type(scope): subject.`];
  }

  const [, type, scope, , subject] = match;
  const problems = [];
  if (!TYPES.includes(type))
    problems.push(`Unknown type "${type}". Use one of: ${TYPES.join(", ")}.`);
  if (!SCOPES.includes(scope))
    problems.push(
      `Unknown scope "${scope}". Use one of: ${SCOPES.join(", ")}.`,
    );
  if (value.length > MAX_LENGTH)
    problems.push(
      `Title is ${value.length} characters; keep it to ${MAX_LENGTH} or fewer.`,
    );
  if (/^[A-Z]/.test(subject))
    problems.push("Start the subject with a lowercase letter.");
  if (/\.$/.test(subject))
    problems.push("Do not end the subject with a period.");
  return problems;
}

module.exports = { checkTitle, TYPES, SCOPES, MAX_LENGTH };

if (require.main === module) {
  const problems = checkTitle(process.argv[2]);
  if (problems.length > 0) {
    console.error("Invalid commit title:");
    for (const p of problems) console.error(`  - ${p}`);
    console.error("\nExample: feat(app): add card freeze");
    process.exit(1);
  }
  console.log("Commit title OK.");
}
