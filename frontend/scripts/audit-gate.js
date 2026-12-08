#!/usr/bin/env node
// Fails CI on high/critical vulnerabilities in production dependencies, except
// for an explicit, reviewed allow-list. Every entry must say why it is accepted
// and what removes it, so the list shrinks over time instead of hiding risk.
//
// Usage: node scripts/audit-gate.js
const { spawnSync } = require('child_process');

const ALLOWED = {
  tar: '@expo/cli (build tooling, runs on the CI machine, never ships in the app). The fix is tar@8, which breaks `expo prebuild` ("extract needs input or file"). Removed by the next Expo SDK upgrade.',
  '@expo/cli': 'Reported only because of its tar dependency (see above). Same removal path.',
  'image-size':
    'metro (build tooling, never ships in the app). The flaw is in the JXL/HEIF/ICNS parsers, and Metro only reads dimensions of the repo\'s own PNG/JPG assets. The fix is image-size@2, which breaks the bundler ("First argument to DataView constructor must be an ArrayBuffer"). Removed when Metro moves to image-size 2.',
};

const result = spawnSync('npm', ['audit', '--omit=dev', '--json'], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  console.error('Could not read npm audit output:\n' + (result.stdout || result.stderr));
  process.exit(2);
}

const blocking = [];
const accepted = [];
for (const [name, vuln] of Object.entries(report.vulnerabilities || {})) {
  if (vuln.severity !== 'high' && vuln.severity !== 'critical') continue;
  (ALLOWED[name] ? accepted : blocking).push({ name, severity: vuln.severity });
}

for (const { name, severity } of accepted) console.log(`accepted  ${severity.padEnd(8)} ${name}: ${ALLOWED[name]}`);
for (const { name, severity } of blocking) console.error(`BLOCKING  ${severity.padEnd(8)} ${name}`);

if (blocking.length > 0) {
  console.error(`\n${blocking.length} high/critical production vulnerabilities are not on the allow-list.`);
  process.exit(1);
}
console.log('\nAudit gate passed: no unaccepted high/critical vulnerabilities in production dependencies.');
