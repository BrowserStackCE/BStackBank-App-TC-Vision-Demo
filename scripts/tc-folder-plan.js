#!/usr/bin/env node
// Turns the agent's folder grouping into a plan the pipeline can run safely.
//
// Usage: node scripts/tc-folder-plan.js "<pending ids, space separated>" tc-work/folders.json
//
// folders.json (written by the agent):
//   [{ "path": ["Transactions", "Person filter"], "cases": ["T001", "T002"] }, ...]
//
// Prints one line per group:  <Sub / Folder / Path with slashes>\t<id,id,id>
// Only ids that are really pending are kept, each id appears once, and folder names are cleaned,
// so a wrong or missing file never breaks the run: those cases are saved in the base folder.
const fs = require("fs");

const MAX_DEPTH = 3;
const MAX_NAME = 40;

function cleanName(name) {
  return String(name)
    .replace(/[\\/\t\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME)
    .trim();
}

function buildPlan(pendingIds, groups) {
  const pending = new Set(pendingIds);
  const used = new Set();
  const plan = [];
  if (!Array.isArray(groups)) return plan;
  for (const group of groups) {
    const parts = (Array.isArray(group && group.path) ? group.path : [])
      .map(cleanName)
      .filter(Boolean)
      .slice(0, MAX_DEPTH);
    if (parts.length === 0) continue;
    const ids = (Array.isArray(group.cases) ? group.cases : [])
      .map(String)
      .filter((id) => pending.has(id) && !used.has(id));
    if (ids.length === 0) continue;
    ids.forEach((id) => used.add(id));
    plan.push({ path: parts.join("/"), ids });
  }
  return plan;
}

function main() {
  const [idsArg, file] = process.argv.slice(2);
  const pendingIds = String(idsArg || "")
    .split(/\s+/)
    .filter(Boolean);
  let groups = [];
  try {
    groups = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    // No or unreadable file: print nothing, everything is saved in the base folder.
  }
  for (const g of buildPlan(pendingIds, groups)) {
    console.log(`${g.path}\t${g.ids.join(",")}`);
  }
}

if (require.main === module) main();
module.exports = { buildPlan, cleanName };
