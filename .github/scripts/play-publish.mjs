// Talks to the Google Play Developer API for .github/workflows/android-release.yml.
// No dependencies: Node's own crypto signs the service-account token.
//
//   node play-publish.mjs check             is this version code already on Play?
//   node play-publish.mjs upload <file.aab>  upload the bundle and release it to a track
//
// Environment:
//   PLAY_SERVICE_ACCOUNT_JSON  the service account's JSON key (a secret)
//   PLAY_PACKAGE               the app's package id
//   PLAY_VERSION_CODE          the version code being built
//   PLAY_VERSION_NAME          the version people see, used as the release name
//   PLAY_TRACK                 internal (default), alpha (closed testing), beta or production

import { createSign } from 'node:crypto';
import { readFileSync, appendFileSync } from 'node:fs';

const [mode, file] = process.argv.slice(2);
const account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON || '{}');
const pkg = process.env.PLAY_PACKAGE;
const versionCode = Number(process.env.PLAY_VERSION_CODE);
const versionName = process.env.PLAY_VERSION_NAME || String(versionCode);
const track = process.env.PLAY_TRACK || 'internal';
const base = process.env.PLAY_API_BASE || 'https://androidpublisher.googleapis.com';
const app = `${base}/androidpublisher/v3/applications/${pkg}`;

const b64url = v => Buffer.from(v).toString('base64url');

async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64url(JSON.stringify({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: account.token_uri,
    iat: now,
    exp: now + 600,
  }));
  const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key).toString('base64url');
  const res = await fetch(account.token_uri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    throw new Error(`Google refused the service account (${res.status}): ${body.error_description || body.error || 'no detail'}`);
  }
  return body.access_token;
}

let token;
async function call(method, url, body, type = 'application/json') {
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': type } : {}) },
    body: body && type === 'application/json' ? JSON.stringify(body) : body,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { /* not JSON */ }
  if (!res.ok) {
    const err = new Error(`${method} ${url.replace(base, '')} failed (${res.status}): ${data.error?.message || text.slice(0, 300)}`);
    err.detail = data.error?.message || '';
    throw err;
  }
  return data;
}

const newEdit = async () => (await call('POST', `${app}/edits`)).id;
const dropEdit = id => call('DELETE', `${app}/edits/${id}`).catch(() => {});

async function check() {
  const id = await newEdit();
  const known = new Set();
  const bundles = await call('GET', `${app}/edits/${id}/bundles`);
  for (const b of bundles.bundles || []) known.add(Number(b.versionCode));
  const tracks = await call('GET', `${app}/edits/${id}/tracks`);
  for (const t of tracks.tracks || []) {
    for (const r of t.releases || []) for (const c of r.versionCodes || []) known.add(Number(c));
  }
  await dropEdit(id);
  const needed = !known.has(versionCode);
  console.log(`Play has version codes: ${[...known].sort((a, b) => a - b).join(', ') || 'none'}`);
  console.log(needed
    ? `Version code ${versionCode} is new, so it will be built and published.`
    : `Version code ${versionCode} is already on Play. Nothing to publish.`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `needed=${needed}\n`);
}

// One whole attempt in its own edit, so a retry never builds on a half-finished one.
async function publish(status) {
  const id = await newEdit();
  try {
    const up = await call('POST',
      `${base}/upload/androidpublisher/v3/applications/${pkg}/edits/${id}/bundles?uploadType=media`,
      readFileSync(file), 'application/octet-stream');
    if (Number(up.versionCode) !== versionCode) {
      throw new Error(`The bundle holds version code ${up.versionCode}, but ${versionCode} was expected.`);
    }
    await call('PUT', `${app}/edits/${id}/tracks/${track}`, {
      track,
      releases: [{ name: versionName, versionCodes: [String(versionCode)], status }],
    });
    try {
      await call('POST', `${app}/edits/${id}:commit`);
    } catch (e) {
      // Play asks for this when the change must be sent for review by hand in Play Console.
      if (!/changesNotSentForReview/.test(e.detail)) throw e;
      await call('POST', `${app}/edits/${id}:commit?changesNotSentForReview=true`);
      console.log('::notice::Published, but Play wants the change sent for review by hand: Play Console → Publishing overview.');
    }
  } catch (e) {
    await dropEdit(id);
    throw e;
  }
}

async function upload() {
  try {
    await publish('completed');
    console.log(`Version ${versionName} (${versionCode}) is released on the ${track} track.`);
  } catch (e) {
    // Until an app has passed its first review, Play only accepts draft releases through the API.
    if (!/draft/i.test(e.detail)) throw e;
    await publish('draft');
    console.log(`::notice::Version ${versionName} (${versionCode}) was uploaded to the ${track} track as a draft, because the app has not passed its first review. Roll it out in Play Console.`);
  }
}

if (!account.client_email || !account.private_key || !account.token_uri) {
  console.error('PLAY_SERVICE_ACCOUNT_JSON is missing or is not a service-account key.');
  process.exit(1);
}
if (!pkg || !versionCode) {
  console.error('PLAY_PACKAGE and PLAY_VERSION_CODE are required.');
  process.exit(1);
}

try {
  token = await accessToken();
  if (mode === 'check') await check();
  else if (mode === 'upload' && file) await upload();
  else throw new Error('Usage: play-publish.mjs check | upload <file.aab>');
} catch (e) {
  console.error(`::error::${e.message}`);
  process.exit(1);
}
