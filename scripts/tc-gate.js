#!/usr/bin/env node
// Human approval gate for the Test Companion PR pipeline.
//
// Posts a review request on the PR, then polls the PR comments until a repo
// collaborator replies with one of:
//   /tc approve              -> exit 0, prints  DECISION=approve
//   /tc revise <text>        -> exit 0, prints  DECISION=revise  (text in the file given by --out)
//   /tc reject               -> exit 0, prints  DECISION=reject
// On timeout it exits 0 with DECISION=timeout.
//
// Usage: node scripts/tc-gate.js --pr 12 --since <iso-time> --timeout-min 120 \
//          --out gate.json --message-file review.md
// Env:   GH_TOKEN (gh CLI auth), GITHUB_REPOSITORY
//
// Only comments from users with write/maintain/admin access count, and only
// comments created after the request was posted, so old commands are ignored.
const { execFileSync } = require("child_process");
const fs = require("fs");

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}

const repo = process.env.GITHUB_REPOSITORY;
const pr = arg("pr");
const timeoutMin = Number(arg("timeout-min", "120"));
const pollSec = Number(arg("poll-sec", "30"));
const out = arg("out", "gate.json");
const messageFile = arg("message-file");
if (!repo || !pr) {
  console.error("GITHUB_REPOSITORY and --pr are required");
  process.exit(2);
}

function gh(args, input) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    input,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function postRequest() {
  if (!messageFile) return new Date().toISOString();
  const body = fs.readFileSync(messageFile, "utf8");
  const res = JSON.parse(
    gh(["api", `repos/${repo}/issues/${pr}/comments`, "-f", `body=${body}`]),
  );
  return res.created_at;
}

const trusted = new Map();
function isTrusted(login) {
  if (trusted.has(login)) return trusted.get(login);
  let ok = false;
  try {
    const perm = JSON.parse(
      gh(["api", `repos/${repo}/collaborators/${login}/permission`]),
    );
    ok = ["admin", "maintain", "write"].includes(perm.permission);
  } catch {
    ok = false;
  }
  trusted.set(login, ok);
  return ok;
}

function parse(body) {
  const m = /^\s*\/tc\s+(approve|reject|revise)\b[ \t]*([\s\S]*)$/i.exec(
    body || "",
  );
  if (!m) return null;
  return { decision: m[1].toLowerCase(), text: m[2].trim() };
}

async function main() {
  const since = arg("since") || postRequest();
  const deadline = Date.now() + timeoutMin * 60 * 1000;
  console.log(
    `Waiting for /tc approve | /tc revise <text> | /tc reject on PR #${pr} (since ${since})`,
  );
  while (Date.now() < deadline) {
    let comments = [];
    try {
      comments = JSON.parse(
        gh([
          "api",
          "--paginate",
          "--slurp",
          `repos/${repo}/issues/${pr}/comments?since=${encodeURIComponent(since)}&per_page=100`,
        ]),
      ).flat();
    } catch (e) {
      console.log("Could not read comments, retrying");
    }
    for (const c of comments) {
      if (new Date(c.created_at) <= new Date(since)) continue;
      const cmd = parse(c.body);
      if (!cmd || !isTrusted(c.user.login)) continue;
      const result = { ...cmd, by: c.user.login, comment_url: c.html_url };
      fs.writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
      console.log(`DECISION=${cmd.decision} by ${c.user.login}`);
      if (process.env.GITHUB_OUTPUT)
        fs.appendFileSync(
          process.env.GITHUB_OUTPUT,
          `decision=${cmd.decision}\n`,
        );
      return;
    }
    await new Promise((r) => setTimeout(r, pollSec * 1000));
  }
  fs.writeFileSync(
    out,
    JSON.stringify({ decision: "timeout" }, null, 2) + "\n",
  );
  console.log("DECISION=timeout");
  if (process.env.GITHUB_OUTPUT)
    fs.appendFileSync(process.env.GITHUB_OUTPUT, "decision=timeout\n");
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
