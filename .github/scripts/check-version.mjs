// Fails if the version the app shows in its About section is not the version of the Android package.
//   node .github/scripts/check-version.mjs
// The package's version is appVersion in packaging/android-twa/twa-manifest.json, which is what Play
// shows. The app is a plain page with no build step, so it cannot read that file and carries the number
// itself; this check is what keeps the two the same.
import { readFileSync } from 'node:fs';

const real = JSON.parse(readFileSync('packaging/android-twa/twa-manifest.json', 'utf8')).appVersion;
const shown = /<span id="appVersion">([^<]*)<\/span>/.exec(readFileSync('public/index.html', 'utf8'));
if (!shown) {
  console.error('::error file=public/index.html::The About section no longer has its version (a span with id "appVersion").');
  process.exit(1);
}
if (shown[1] !== real) {
  console.error(`::error file=public/index.html::The About section says version ${shown[1]}, but the Android package is ${real} (twa-manifest.json). Make them the same.`);
  process.exit(1);
}
console.log(`The About section and the Android package agree: version ${real}.`);
