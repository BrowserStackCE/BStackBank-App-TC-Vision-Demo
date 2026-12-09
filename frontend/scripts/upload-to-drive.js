#!/usr/bin/env node
// Keeps exactly one APK in a Google Drive (Shared Drive) folder using a service account.
//
// Usage: node scripts/upload-to-drive.js <file> [remoteName]
//   - A file already named <remoteName> in the folder -> nothing is uploaded (same version).
//   - Otherwise the new file is uploaded, THEN the older APKs in the folder are deleted,
//     so a failed upload never leaves the folder empty.
// Env:   GDRIVE_SERVICE_ACCOUNT_JSON (raw JSON, optionally quoted or base64), GDRIVE_FOLDER_ID
// Writes GitHub Actions outputs (drive_action, drive_file_id, drive_link) when GITHUB_OUTPUT is set.
// No dependencies: uses Node 18+ fetch and crypto.
const fs = require('fs');
const crypto = require('crypto');
const { Buffer } = require('buffer');

// Error text can embed fragments of credentials or Google's raw response, so every
// failure is a DriveError with a fixed, safe message. Nothing from the environment
// or from a response body is ever logged.
class DriveError extends Error {}

const b64url = (b) => Buffer.from(b).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

// Accepts raw JSON, JSON wrapped in single/double quotes, or base64 of the JSON.
function parseServiceAccount(input) {
  let s = String(input || '').trim();
  const attempts = [];
  attempts.push(s);
  if (/^(['"]).*\1$/s.test(s)) attempts.push(s.slice(1, -1).trim());
  try {
    attempts.push(Buffer.from(s, 'base64').toString('utf8').trim());
  } catch (_) {}
  for (const a of attempts) {
    if (!a.startsWith('{')) continue;
    try {
      const sa = JSON.parse(a);
      if (sa.client_email && sa.private_key) return sa;
    } catch (_) {}
  }
  throw new DriveError(
    'GDRIVE_SERVICE_ACCOUNT_JSON could not be parsed. Paste the full service-account JSON file content as the secret, without extra quotes.',
  );
}

async function getToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/drive',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = crypto.createSign('RSA-SHA256').update(`${header}.${claim}`).sign(sa.private_key);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claim}.${b64url(sig)}`,
    }),
  });
  if (!res.ok) throw new DriveError(`Token request failed (HTTP ${res.status}). Check the service-account secret.`);
  return (await res.json()).access_token;
}

/** APK files directly inside the folder (not trashed), newest first. */
async function listApks(token, folderId) {
  const q = `'${folderId}' in parents and trashed = false and name contains '.apk'`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,createdTime,webViewLink)',
    orderBy: 'createdTime desc',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok)
    throw new DriveError(`Listing the Drive folder failed (HTTP ${res.status}). Check GDRIVE_FOLDER_ID and sharing.`);
  return (await res.json()).files || [];
}

async function deleteFile(token, id) {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${id}?supportsAllDrives=true`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok && res.status !== 404) throw new DriveError(`Deleting an older APK failed (HTTP ${res.status}).`);
}

async function upload(token, folderId, file, name) {
  const boundary = 'bndry' + crypto.randomBytes(8).toString('hex');
  const meta = JSON.stringify({ name, parents: [folderId] });
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
        `--${boundary}\r\nContent-Type: application/vnd.android.package-archive\r\n\r\n`,
    ),
    fs.readFileSync(file),
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  if (!res.ok) throw new DriveError(`Upload failed (HTTP ${res.status}).`);
  return res.json();
}

function setOutputs(values) {
  if (!process.env.GITHUB_OUTPUT) return;
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    Object.entries(values)
      .map(([k, v]) => `${k}=${v}`)
      .join('\n') + '\n',
  );
}

async function main() {
  // Usage: node scripts/upload-to-drive.js <apk> [remoteName] [--always]
  //   --always  replace the APK in the folder on every run, even when the same name is already there.
  const args = process.argv.slice(2);
  const always = args.includes('--always');
  const [file, remoteName] = args.filter((a) => a !== '--always');
  if (!file || !fs.existsSync(file)) throw new DriveError('The APK file to upload was not found.');
  const folderId = (process.env.GDRIVE_FOLDER_ID || '').trim().replace(/^['"]|['"]$/g, '');
  if (!folderId) throw new DriveError('GDRIVE_FOLDER_ID is not set.');
  if (!process.env.GDRIVE_SERVICE_ACCOUNT_JSON) throw new DriveError('GDRIVE_SERVICE_ACCOUNT_JSON is not set.');
  const sa = parseServiceAccount(process.env.GDRIVE_SERVICE_ACCOUNT_JSON);

  const token = await getToken(sa);
  const name = remoteName || file.split('/').pop();
  const existing = await listApks(token, folderId);

  const same = existing.find((f) => f.name === name);
  if (same && !always) {
    console.log(`Skipped: "${name}" is already in the Drive folder (id: ${same.id}).`);
    setOutputs({
      drive_action: 'skipped',
      drive_file_id: same.id,
      drive_link: same.webViewLink || '',
      drive_added: '',
      drive_deleted: '',
      drive_kept: same.name,
    });
    return;
  }

  const out = await upload(token, folderId, file, name);
  console.log(`Uploaded "${out.name}" (id: ${out.id})`);
  if (out.webViewLink) console.log(out.webViewLink);

  // Only after the new file is safely there: remove every older APK.
  const deleted = [];
  for (const old of existing) {
    await deleteFile(token, old.id);
    deleted.push(old.name);
    console.log(`Deleted older APK: ${old.name}`);
  }
  console.log(`Drive folder now holds 1 APK (removed ${deleted.length}).`);
  setOutputs({
    drive_action: 'uploaded',
    drive_file_id: out.id,
    drive_link: out.webViewLink || '',
    drive_added: out.name,
    drive_deleted: deleted.join(', '),
    drive_kept: out.name,
  });
}

// Only DriveError messages (fixed text, no secrets) are printed. Anything else, such as a
// network or parsing failure whose text could include sensitive data, is reduced to one line.
main().catch((e) => {
  const reason = e instanceof DriveError ? e.message : 'Unexpected error talking to Google Drive (details withheld).';
  console.error(`Drive step failed: ${reason}`);
  process.exit(1);
});
