// Decides whether the APK needs uploading, so the same version is never uploaded twice.
//
// BrowserStack keeps `app_version` for every upload under a custom_id. We compare
// the version being built (from app.json) with what is already stored there.
// Pure functions only: no network, so they are unit-tested.

/** Reads the app version that will be baked into the APK. */
function readAppVersion(appJson) {
  const version = appJson && appJson.expo && appJson.expo.version;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`expo.version must look like 1.2.3, got: ${JSON.stringify(version)}`);
  }
  return version;
}

/** Android versionCode if set, else the version's numeric form (1.2.3 -> 10203). */
function readBuildNumber(appJson) {
  const explicit = appJson && appJson.expo && appJson.expo.android && appJson.expo.android.versionCode;
  if (Number.isInteger(explicit) && explicit > 0) return explicit;
  const [major, minor, patch] = readAppVersion(appJson).split('.').map(Number);
  return major * 10000 + minor * 100 + patch;
}

/**
 * @param {string} version          version being built
 * @param {Array<{app_version?: string, app_url?: string, uploaded_at?: string}>} uploads
 *        BrowserStack recent_apps result for the custom id (newest first)
 * @returns {{upload: boolean, reason: string, existing?: object}}
 */
function decideUpload(version, uploads) {
  const list = Array.isArray(uploads) ? uploads : [];
  const existing = list.find((u) => u && u.app_version === version && u.app_url);
  if (existing) {
    return { upload: false, reason: `version ${version} is already on BrowserStack`, existing };
  }
  const latest = list[0] && list[0].app_version;
  return {
    upload: true,
    reason: latest ? `new version ${version} (latest uploaded is ${latest})` : `first upload (${version})`,
  };
}

module.exports = { readAppVersion, readBuildNumber, decideUpload };
