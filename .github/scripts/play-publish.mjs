// Talks to the Google Play Developer API for .github/workflows/android-release.yml.
// No dependencies: Node's own crypto signs the service-account token.
//
//   node play-publish.mjs check             is this version code already on Play?
//   node play-publish.mjs upload <file.aab>  upload the bundle and release it to each track
//   node play-publish.mjs listing <dir>      replace the store listing's text and images
//
// <dir> holds text/title.txt, text/short-description.txt, text/full-description.txt,
// feature-graphic.png and screenshots/*.png (sent in name order). PLAY_ICON names the
// 512 px store icon.
//
// Environment:
//   PLAY_SERVICE_ACCOUNT_JSON  the service account's JSON key (a secret)
//   PLAY_PACKAGE               the app's package id
//   PLAY_VERSION_CODE          the version code being built (check and upload)
//   PLAY_VERSION_NAME          the version people see, used as the release name
//   PLAY_TRACK                 internal (default), alpha (closed testing), beta or production; several with commas
//   PLAY_SITE_HOST             the site the app opens; its asset links are compared with Play's certificate

import { createSign } from 'node:crypto';
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const [mode, file] = process.argv.slice(2);
const account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON || '{}');
const pkg = process.env.PLAY_PACKAGE;
const versionCode = Number(process.env.PLAY_VERSION_CODE);
const versionName = process.env.PLAY_VERSION_NAME || String(versionCode);
const tracks = (process.env.PLAY_TRACK || 'internal').split(',').map(t => t.trim()).filter(Boolean);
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

// Play keeps a single open edit per app. If anything else opens one while ours is under way (the other
// workflow, or a second run of this one), ours is thrown away and its next call fails with "This Edit
// has been deleted". Nothing has been changed on Play when that happens, so the whole step is safe to
// start again. Each attempt waits longer than the last, to let the other finish.
async function retrying(what, step) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await step();
    } catch (e) {
      if (attempt >= 5 || !/edit has been deleted|edit (has )?expired|edit not found/i.test(e.message)) throw e;
      const wait = 10 * attempt;
      console.log(`Another change to the app on Play interrupted ${what}. Starting it again in ${wait} seconds (attempt ${attempt + 1} of 5).`);
      await new Promise(r => setTimeout(r, (process.env.PLAY_RETRY_MS ? +process.env.PLAY_RETRY_MS : 1000) * wait));
    }
  }
}
const dropEdit = id => call('DELETE', `${app}/edits/${id}`).catch(() => {});

async function commit(id) {
  try {
    await call('POST', `${app}/edits/${id}:commit`);
  } catch (e) {
    // Play asks for this when the change must be sent for review by hand in Play Console.
    if (!/changesNotSentForReview/.test(e.detail)) throw e;
    await call('POST', `${app}/edits/${id}:commit?changesNotSentForReview=true`);
    console.log('::notice::Saved, but Play wants the change sent for review by hand: Play Console → Publishing overview.');
  }
}

// What each track currently holds, so a run's log shows the state of the app on Play.
async function tracksOf(id) {
  const tracks = (await call('GET', `${app}/edits/${id}/tracks`)).tracks || [];
  for (const t of tracks) {
    const held = (t.releases || []).map(r => `${(r.versionCodes || []).join('+') || 'no bundle'} ${r.status}`);
    console.log(`Track ${t.track}: ${held.join(', ') || 'empty'}`);
  }
  return tracks;
}

async function check() {
  const id = await newEdit();
  const known = new Set();
  const bundles = await call('GET', `${app}/edits/${id}/bundles`);
  for (const b of bundles.bundles || []) known.add(Number(b.versionCode));
  for (const t of await tracksOf(id)) {
    for (const r of t.releases || []) for (const c of r.versionCodes || []) known.add(Number(c));
  }
  await dropEdit(id);
  await checkSiteLink([...known]);
  const needed = !known.has(versionCode);
  console.log(`Play has version codes: ${[...known].sort((a, b) => a - b).join(', ') || 'none'}`);
  console.log(needed
    ? `Version code ${versionCode} is new, so it will be built and published.`
    : `Version code ${versionCode} is already on Play. Nothing to publish.`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `needed=${needed}\n`);
}

// One whole attempt in its own edit, so a retry never builds on a half-finished one.
async function publish(track, status) {
  const id = await newEdit();
  try {
    // The bundle goes up once. A second track, or a second attempt, finds it already on Play.
    const held = (await call('GET', `${app}/edits/${id}/bundles`)).bundles || [];
    if (!held.some(b => Number(b.versionCode) === versionCode)) {
      const up = await call('POST',
        `${base}/upload/androidpublisher/v3/applications/${pkg}/edits/${id}/bundles?uploadType=media`,
        readFileSync(file), 'application/octet-stream');
      if (Number(up.versionCode) !== versionCode) {
        throw new Error(`The bundle holds version code ${up.versionCode}, but ${versionCode} was expected.`);
      }
    }
    await call('PUT', `${app}/edits/${id}/tracks/${track}`, {
      track,
      releases: [{ name: versionName, versionCodes: [String(versionCode)], status }],
    });
    await commit(id);
  } catch (e) {
    await dropEdit(id);
    throw e;
  }
}

// Each track is released in an edit of its own, in the order given, so one track being refused
// (a closed track still waiting for its first review, say) does not hold back the ones before it.
async function upload() {
  for (const track of tracks) {
    try {
      await publish(track, 'completed');
      console.log(`Version ${versionName} (${versionCode}) is released on the ${track} track.`);
    } catch (e) {
      // Until an app has passed its first review, Play only accepts draft releases through the API.
      if (!/draft/i.test(e.detail)) throw e;
      await publish(track, 'draft');
      console.log(`::notice::Version ${versionName} (${versionCode}) was uploaded to the ${track} track as a draft, because the app has not passed its first review. Roll it out in Play Console.`);
    }
  }
}

// Replaces the default-language listing with the repo's copy: text first, then each
// set of images cleared and sent again in order.
async function listing() {
  const dir = file;
  const text = name => readFileSync(join(dir, 'text', name), 'utf8').trim();
  const fields = [
    ['title', text('title.txt'), 30],
    ['shortDescription', text('short-description.txt'), 80],
    ['fullDescription', text('full-description.txt'), 4000],
  ];
  for (const [name, value, limit] of fields) {
    const length = [...value].length;
    if (!length) throw new Error(`The listing's ${name} is empty.`);
    if (length > limit) throw new Error(`The listing's ${name} is ${length} characters; Play allows ${limit}.`);
  }
  const shots = readdirSync(join(dir, 'screenshots')).filter(f => f.endsWith('.png')).sort()
    .map(f => join(dir, 'screenshots', f));
  if (shots.length < 2 || shots.length > 8) throw new Error(`Play needs 2 to 8 phone screenshots; found ${shots.length}.`);
  const images = [
    ['icon', [process.env.PLAY_ICON]],
    ['featureGraphic', [join(dir, 'feature-graphic.png')]],
    ['phoneScreenshots', shots],
  ];
  const files = images.map(([type, paths]) => [type, paths.map(p => readFileSync(p))]);

  const id = await newEdit();
  try {
    await tracksOf(id);
    const language = (await call('GET', `${app}/edits/${id}/details`)).defaultLanguage || 'en-US';
    await call('PUT', `${app}/edits/${id}/listings/${language}`,
      { language, ...Object.fromEntries(fields.map(([name, value]) => [name, value])) });
    for (const [type, blobs] of files) {
      await call('DELETE', `${app}/edits/${id}/listings/${language}/${type}`);
      for (const blob of blobs) {
        await call('POST',
          `${base}/upload/androidpublisher/v3/applications/${pkg}/edits/${id}/listings/${language}/${type}?uploadType=media`,
          blob, 'image/png');
      }
    }
    await commit(id);
    console.log(`The ${language} listing now has the repo's text, icon, feature graphic and ${shots.length} screenshots.`);
  } catch (e) {
    await dropEdit(id);
    throw e;
  }
}

// Diagnosis for a refused listing: saves each part in an edit of its own and reports
// which ones Play accepts. Parts that are accepted stay saved.
async function probe() {
  const dir = file;
  const text = name => readFileSync(join(dir, 'text', name), 'utf8').trim();
  const shots = readdirSync(join(dir, 'screenshots')).filter(f => f.endsWith('.png')).sort()
    .map(f => readFileSync(join(dir, 'screenshots', f)));
  const sendImages = (type, blobs) => async (id, language) => {
    await call('DELETE', `${app}/edits/${id}/listings/${language}/${type}`);
    for (const blob of blobs) {
      await call('POST',
        `${base}/upload/androidpublisher/v3/applications/${pkg}/edits/${id}/listings/${language}/${type}?uploadType=media`,
        blob, 'image/png');
    }
  };
  const parts = [
    ['nothing at all', async () => {}],
    ['text', async (id, language) => call('PUT', `${app}/edits/${id}/listings/${language}`, {
      language, title: text('title.txt'), shortDescription: text('short-description.txt'),
      fullDescription: text('full-description.txt'),
    })],
    ['icon', sendImages('icon', [readFileSync(process.env.PLAY_ICON)])],
    ['feature graphic', sendImages('featureGraphic', [readFileSync(join(dir, 'feature-graphic.png'))])],
    ['phone screenshots', sendImages('phoneScreenshots', shots)],
  ];
  for (const [name, change] of parts) {
    const id = await newEdit();
    let stage = 'staging';
    try {
      const language = (await call('GET', `${app}/edits/${id}/details`)).defaultLanguage || 'en-US';
      await change(id, language);
      stage = 'saving';
      await commit(id);
      console.log(`SAVED    ${name}`);
    } catch (e) {
      console.log(`REFUSED  ${name} (while ${stage}): ${e.message}`);
      await dropEdit(id);
    }
  }
}

// The certificates Play signs a version's APKs with, as colon-separated SHA-256 fingerprints.
async function signingCerts(code) {
  const out = await call('GET', `${app}/generatedApks/${code}`);
  return (out.generatedApks || []).map(g => {
    const hex = String(g.certificateSha256Hash || '').replace(/[^0-9a-f]/gi, '').toUpperCase();
    return hex.match(/../g)?.join(':') || '';
  }).filter(Boolean);
}

// Warns when the site does not list the certificate Play signs the app with, which makes
// the installed app open with an address bar. Never fails the run.
async function checkSiteLink(codes) {
  const host = process.env.PLAY_SITE_HOST;
  if (!host || !codes.length) return;
  try {
    const certs = await signingCerts(Math.max(...codes));
    const res = await fetch(`https://${host}/.well-known/assetlinks.json`);
    const listed = res.ok ? JSON.stringify(await res.json()).toUpperCase() : '';
    for (const cert of certs) {
      if (listed.includes(cert)) console.log(`The site lists Play's signing certificate (${cert.slice(0, 11)}…).`);
      else console.log(`::warning::${host} does not list Play's signing certificate ${cert}. Add it to ANDROID_FINGERPRINTS in wrangler.toml, or the installed app shows an address bar.`);
    }
  } catch (e) {
    console.log(`Could not compare the site's asset links with Play's certificate: ${e.message}`);
  }
}

// Diagnosis for an address bar in the installed app: prints the certificate Play signs
// each version's APKs with, to compare with the fingerprints the site publishes.
async function certs() {
  const id = await newEdit();
  const codes = new Set();
  for (const t of await tracksOf(id)) {
    for (const r of t.releases || []) for (const c of r.versionCodes || []) codes.add(Number(c));
  }
  await dropEdit(id);
  for (const code of codes) {
    const certs = await signingCerts(code);
    console.log(`Version code ${code} is signed by Play with ${certs.join(', ') || 'no certificate it would name'}`);
  }
  await checkSiteLink([...codes]);
}

if (!account.client_email || !account.private_key || !account.token_uri) {
  console.error('PLAY_SERVICE_ACCOUNT_JSON is missing or is not a service-account key.');
  process.exit(1);
}
if (!pkg || (!['listing', 'probe', 'certs'].includes(mode) && !versionCode)) {
  console.error('PLAY_PACKAGE is required, and PLAY_VERSION_CODE for check and upload.');
  process.exit(1);
}

try {
  token = await accessToken();
  if (mode === 'check') await retrying('the check', check);
  else if (mode === 'upload' && file) await retrying('the upload', upload);
  else if (mode === 'listing' && file) await retrying('the listing', listing);
  else if (mode === 'probe' && file) await probe();
  else if (mode === 'certs') await certs();
  else throw new Error('Usage: play-publish.mjs check | upload <file.aab> | listing <dir>');
} catch (e) {
  console.error(`::error::${e.message}`);
  process.exit(1);
}
