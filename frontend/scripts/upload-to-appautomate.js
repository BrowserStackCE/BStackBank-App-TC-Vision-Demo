#!/usr/bin/env node
// Uploads an APK to BrowserStack App Automate, but only when this app version is new.
//
// Usage: node scripts/upload-to-appautomate.js <apk> <customId> <version>
//   <version>  the app version being built (e.g. 2.0.1), stored by BrowserStack as app_version.
// Skips the upload when the custom id already has an app with the same version, and
// reuses that app's bs:// id, so repeated builds of one version never re-upload.
// Env:   BROWSERSTACK_USERNAME, BROWSERSTACK_ACCESS_KEY
// Writes GitHub Actions outputs when GITHUB_OUTPUT is set:
//   bs_url, custom_id, shareable_id, bs_action (uploaded | skipped), app_version
// No dependencies: Node 18+ (fetch, FormData, Blob).
const fs = require('fs');
const { Buffer } = require('buffer');
const { decideUpload } = require('./lib/upload-decision');

// Only these fixed-text errors are ever printed; response bodies and credentials never are.
class UploadError extends Error {}

async function main() {
  const [file, customId, version] = process.argv.slice(2);
  if (!file || !fs.existsSync(file)) throw new UploadError('APK file not found.');
  if (!customId || !/^[A-Za-z0-9_-]+$/.test(customId))
    throw new UploadError('customId is required and may only contain letters, digits, _ and -');
  if (!version || !/^\d+\.\d+\.\d+$/.test(version))
    throw new UploadError('version is required and must look like 1.2.3');
  const user = process.env.BROWSERSTACK_USERNAME;
  const key = process.env.BROWSERSTACK_ACCESS_KEY;
  if (!user || !key) throw new UploadError('BROWSERSTACK_USERNAME / BROWSERSTACK_ACCESS_KEY not set');
  const auth = 'Basic ' + Buffer.from(`${user}:${key}`).toString('base64');

  // What is already stored under this custom id?
  const listRes = await fetch(
    `https://api-cloud.browserstack.com/app-automate/recent_apps/${encodeURIComponent(customId)}`,
    { headers: { Authorization: auth } },
  );
  let uploads = [];
  if (listRes.ok) uploads = await listRes.json();
  else if (listRes.status !== 404) throw new UploadError(`Lookup failed (HTTP ${listRes.status}).`);

  const decision = decideUpload(version, uploads);
  console.log(`Upload decision: ${decision.reason}`);

  // What was the last file stored under this custom id before this run?
  const previous = uploads[0] || null;
  const previousVersion = (previous && previous.app_version) || '';
  const previousName = (previous && previous.app_name) || '';
  const previousUploadedAt = (previous && previous.uploaded_at) || '';
  const previousUrl = (previous && previous.app_url) || '';
  if (previous) {
    console.log(
      `Last file on BrowserStack: ${previousName || '(unnamed)'} v${previousVersion || '?'} uploaded ${previousUploadedAt || '?'} (${previousUrl})`,
    );
  } else {
    console.log('Last file on BrowserStack: none (first upload for this custom id)');
  }
  const versionChanged = !previous || previousVersion !== version;
  console.log(
    `Version changed: ${versionChanged ? `yes (${previousVersion || 'none'} -> ${version})` : `no (${version})`}`,
  );

  let out;
  let action;
  if (decision.upload) {
    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(file)]), file.split('/').pop());
    form.append('custom_id', customId);
    const res = await fetch('https://api-cloud.browserstack.com/app-automate/upload', {
      method: 'POST',
      headers: { Authorization: auth },
      body: form,
    });
    if (!res.ok) throw new UploadError(`App Automate upload failed (HTTP ${res.status}).`);
    out = await res.json();
    if (!out.app_url) throw new UploadError('App Automate response had no app_url.');
    action = 'uploaded';
    console.log(`Uploaded to App Automate: ${out.app_url} (custom_id: ${out.custom_id})`);
  } else {
    out = { ...decision.existing, custom_id: decision.existing.custom_id || customId };
    action = 'skipped';
    console.log(`Skipped upload. Existing app: ${out.app_url} (custom_id: ${out.custom_id})`);
  }
  if (out.shareable_id) console.log(`Shareable id: ${out.shareable_id}`);
  console.log(`BS_APP_ID=${out.app_url}`);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `bs_url=${out.app_url}\ncustom_id=${out.custom_id || customId}\nshareable_id=${out.shareable_id || ''}\nbs_action=${action}\napp_version=${version}\n` +
        `bs_prev_name=${previousName}\nbs_prev_version=${previousVersion}\nbs_prev_uploaded_at=${previousUploadedAt}\nbs_prev_url=${previousUrl}\nbs_version_changed=${versionChanged}\n`,
    );
  }
}

main().catch((e) => {
  console.error(
    e instanceof UploadError ? e.message : 'Unexpected error during the App Automate upload (details withheld).',
  );
  process.exit(1);
});
