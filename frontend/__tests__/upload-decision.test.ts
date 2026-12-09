// eslint-disable-next-line @typescript-eslint/no-require-imports
const { readAppVersion, readBuildNumber, decideUpload } = require('../scripts/lib/upload-decision');

describe('readAppVersion', () => {
  it('returns the expo version', () => {
    expect(readAppVersion({ expo: { version: '2.0.1' } })).toBe('2.0.1');
  });

  it.each([undefined, '', '2.0', 'v2.0.1', 'latest'])('rejects %p', (bad) => {
    expect(() => readAppVersion({ expo: { version: bad } })).toThrow('expo.version must look like 1.2.3');
  });
});

describe('readBuildNumber', () => {
  it('prefers an explicit android versionCode', () => {
    expect(readBuildNumber({ expo: { version: '2.0.1', android: { versionCode: 7 } } })).toBe(7);
  });

  it('derives it from the version when versionCode is absent', () => {
    expect(readBuildNumber({ expo: { version: '2.0.1' } })).toBe(20001);
    expect(readBuildNumber({ expo: { version: '1.12.3' } })).toBe(11203);
  });
});

describe('decideUpload', () => {
  const stored = [
    { app_version: '2.0.1', app_url: 'bs://aaa', uploaded_at: '2026-12-08' },
    { app_version: '2.0.0', app_url: 'bs://bbb', uploaded_at: '2026-12-01' },
  ];

  it('skips when this version is already uploaded, and returns the existing app', () => {
    const result = decideUpload('2.0.1', stored);
    expect(result.upload).toBe(false);
    expect(result.reason).toBe('version 2.0.1 is already on BrowserStack');
    expect(result.existing.app_url).toBe('bs://aaa');
  });

  it('skips when an older upload (not the newest) has the same version', () => {
    const result = decideUpload('2.0.0', stored);
    expect(result.upload).toBe(false);
    expect(result.existing.app_url).toBe('bs://bbb');
  });

  it('uploads a new version and says what is currently latest', () => {
    const result = decideUpload('2.1.0', stored);
    expect(result.upload).toBe(true);
    expect(result.reason).toBe('new version 2.1.0 (latest uploaded is 2.0.1)');
  });

  it('uploads when nothing has been uploaded yet', () => {
    expect(decideUpload('1.0.0', [])).toEqual({ upload: true, reason: 'first upload (1.0.0)' });
  });

  it('treats a missing or malformed API result as nothing uploaded', () => {
    expect(decideUpload('1.0.0', undefined as never).upload).toBe(true);
    expect(decideUpload('1.0.0', { error: 'x' } as never).upload).toBe(true);
  });

  it('ignores entries without an app_url, since they cannot be used', () => {
    expect(decideUpload('2.0.1', [{ app_version: '2.0.1' }]).upload).toBe(true);
  });
});
