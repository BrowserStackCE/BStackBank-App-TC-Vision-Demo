// Build validation for a plain-JS Express service: there is no bundling step,
// so "build" means every source file must at least parse (catches syntax errors
// that lint/tests could miss in rarely-imported files).
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const skip = new Set(["node_modules", ".agents", "tests", "scripts"]);

function collect(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (skip.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collect(full);
    return entry.name.endsWith(".js") ? [full] : [];
  });
}

const files = collect(root);
let failed = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  } catch (err) {
    failed += 1;
    console.error(
      `Syntax error in ${path.relative(root, file)}\n${err.stderr}`,
    );
  }
}

if (failed > 0) process.exit(1);
console.log(`Build check passed: ${files.length} files parsed.`);
