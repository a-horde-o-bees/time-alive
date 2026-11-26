# Google Play packaging (Trusted Web Activity)

Same approach as [mind-meld](https://github.com/a-horde-o-bees/mind-meld/tree/main/packaging/android-twa): a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity) is Chrome showing the live site full-screen under a Play Store listing. Changes deployed to the Worker reach the app on its next launch, with no store review. Time Alive is the first app taken through this path, to prove it out before mind-meld.

The app is served from `https://time-alive.a-horde-o-bees.workers.dev`. That address is permanent once the Play app ships: the Play app is bound to it, and the birthday a user saves lives in browser storage tied to it.

## Before the first build

1. **The Worker is deployed** (see the main README) and the site loads.
2. **The package id is `io.github.ahordeobees.timealive`**, set in `twa-manifest.json` and `wrangler.toml`. It's permanent once published. It follows the reversed-domain convention, using the `a-horde-o-bees.github.io` address GitHub reserves for the account (hyphens aren't allowed in package ids).
3. **Play Console account** ($25 one-off). Personal accounts created after 13 November 2023 must run a closed test with at least 12 testers, opted in for 14 days in a row, before production access ([Google's rules](https://support.google.com/googleplay/android-developer/answer/14151465)). Organization accounts skip this but need a D-U-N-S number. Start the test as early as possible; it's the longest step.
4. **Tools:** Node, JDK 17, the Android SDK and [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (`npm i -g @bubblewrap/cli`). Bubblewrap can download the JDK and Android SDK for you on first run.

The app needs Android 7 or later (`minSdkVersion` 24), the lowest the Trusted Web Activity library supports.

## Build

The Android project Bubblewrap generates from `twa-manifest.json` is committed here (`app/`, the Gradle files), so a build is:

```bash
cd packaging/android-twa
bubblewrap update --skipVersionUpgrade   # only after editing twa-manifest.json
bubblewrap build
```

`bubblewrap build` asks for the keystore password, or reads it from `BUBBLEWRAP_KEYSTORE_PASSWORD` and `BUBBLEWRAP_KEY_PASSWORD`. It writes `app-release-bundle.aab` (for Play) and `app-release-signed.apk` (for installing straight onto a phone); neither is committed.

For every later upload, raise `appVersionCode` by one in `twa-manifest.json` (Play rejects a repeated code), set `appVersion` to the version people see, and run `bubblewrap update` before building.

## Publishing from GitHub

Web changes never need this: a push to `main` reaches the installed app through Cloudflare. A new upload to Play is only needed when the Android wrapper itself changes, which means the name, icon, colours or splash screen, the home-screen widget, or the yearly rise in the Android version Play requires apps to target.

`.github/workflows/android-release.yml` does those uploads. It runs on a push to `main` that touches this folder (README changes aside), or by hand from the repo's Actions tab, where the track can be chosen. Each run:

1. Reads the version code from the project and asks Play whether it already has it. If it does, the run stops there, so nothing is published by accident.
2. Otherwise builds the bundle with Gradle, signs it with the upload key and releases it to the internal testing track (or closed testing, `alpha`, when started by hand and chosen).
3. Keeps the signed bundle with the run for 30 days, in case the upload fails and it has to be uploaded by hand.

So a release is: raise `appVersionCode` in `twa-manifest.json`, run `bubblewrap update`, commit both, and merge to `main`. Internal testing has no review. Moving a release on to closed testing or production is done in Play Console, and Google reviews it there.

The first upload of a new app has to be done by hand in Play Console; Google's API only accepts uploads for an app that already has one. Until the app has passed its first review, the API also only takes draft releases, so the workflow falls back to a draft and says so, and the release is rolled out in Play Console.

**Secrets**, under the repo's Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `android.keystore` as base64 text (`base64 -w 0 android.keystore`) |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore password (the key password is the same) |
| `PLAY_SERVICE_ACCOUNT_JSON` | The whole JSON key file of the service account below |

Until all three are set the workflow does nothing and says which are missing. GitHub secrets can be replaced but never read back, so they are not a backup of the key.

**The service account** is a robot Google account that may upload on the developer's behalf:

1. In [Google Cloud console](https://console.cloud.google.com), create a project, and enable the **Google Play Android Developer API** in it (APIs & Services → Library).
2. IAM & Admin → Service accounts → Create service account. It needs no roles in the Cloud project. Open it → Keys → Add key → Create new key → JSON. The file that downloads is the secret.
3. In Play Console → Users and permissions → Invite new users, enter the service account's email address, and under App permissions add Time Alive with **Release apps to testing tracks** and **Manage store presence**. Leave production off; promoting to production stays a decision made in Play Console.

**The store listing** goes the same way. `.github/workflows/play-listing.yml` sends the name, descriptions, icon, feature graphic and screenshots in `packaging/store/` to Play whenever they change on `main`, replacing Play's copy. For that the service account also needs **Manage store presence** for the app, and, while the app is still a draft that has not passed its first review, the account-level permission **Edit and delete draft apps** (Users and permissions → the service account → Account permissions). Without the second, Play accepts the text and images into an edit and then refuses to save it with a bare "The caller does not have permission". That permission covers every draft app on the account, so remove it once the app is published. See `packaging/store/listing.md` for what it covers and what still has to be entered by hand.

If the listing is refused, start the listing workflow by hand with **probe** ticked: it saves nothing, then the text, then each set of images, each on its own, and reports which Play accepts. Whatever is accepted stays saved.

Every run of the release workflow also compares the certificate Play signs the app with against the fingerprints the live site publishes, and warns if the site is missing it.

Every run of either workflow prints what each Play track currently holds, which is the quickest way to see whether a release is rolled out or still a draft.

The publishing itself is `.github/scripts/play-publish.mjs`, a short script with no dependencies, so the Play credentials are never handed to third-party code.

## The signing key

`android.keystore` (alias `android`) is the **upload key**. It is never committed (`.gitignore` excludes it); it and its password are kept privately by the developer and have to be put back in this folder to build.

Play App Signing, the default for new apps, means Google holds the key the installed app is really signed with, and the upload key only proves an upload comes from the developer. If it is lost or exposed, Play support can replace it ([Google's steps](https://support.google.com/googleplay/android-developer/answer/9842756)); the listing is not lost.

## Building in a Claude cloud session

Version 1.0.0 was built this way, with no computer involved. What it took:

- The environment's network must allow `dl.google.com` (Android SDK downloads).
- `apt-get install openjdk-17-jdk-headless`, then the SDK command-line tools unpacked to `<sdk>/cmdline-tools/latest`, with `platform-tools`, `platforms;android-35` and `build-tools;35.0.0` installed through `sdkmanager`. Bubblewrap also looks for `<sdk>/bin`, so link that to `cmdline-tools/latest/bin`.
- `~/.bubblewrap/config.json` written by hand (`jdkPath`, `androidSdkPath`), which skips Bubblewrap's first-run questions.
- Bubblewrap's own downloads ignore the session's proxy. Pass `--fetchEngine=node-fetch` to `update` and `build`, and load [global-agent](https://github.com/gajus/global-agent) with `NODE_OPTIONS="-r global-agent/bootstrap"` and `GLOBAL_AGENT_HTTPS_PROXY=$HTTPS_PROXY`.
- `--skipPwaValidation` on `build`, since the validation calls a Google service the session cannot reach.

## Asset links

Chrome only hides the URL bar if the site publishes `/.well-known/assetlinks.json` naming the app. The Worker (`src/worker.js`) builds that file from two values in `wrangler.toml`:

```toml
[vars]
ANDROID_PACKAGE = "io.github.ahordeobees.timealive"
ANDROID_FINGERPRINTS = "AB:CD:...,EF:01:..."   # comma-separated SHA-256 fingerprints
```

Get the upload key's fingerprint with:

```bash
keytool -list -v -keystore android.keystore -alias android   # the SHA256 line
```

Both fingerprints are in `wrangler.toml`. Play's app-signing fingerprint covers the app people install from Play, which Google signs; without it the Play app opens with a slim address bar across the top. The upload key's fingerprint covers an APK installed straight onto a phone.

The reliable way to get Play's fingerprint is to ask Play: start the Play store listing workflow by hand with **certs** ticked, and its log prints the certificate each version is signed with. The first fingerprint used here was copied from Play Console by hand and turned out not to be the signing certificate, which cost an evening; Google's link checker still reported the site as linked, because it only confirms that a fingerprint is listed, not that it is the right one.

Deploy the Worker, then check `https://time-alive.a-horde-o-bees.workers.dev/.well-known/assetlinks.json`. It returns 404 while no fingerprint is set.

## Upload

Upload `app-release-bundle.aab` to a closed testing track, fill in the store listing and data-safety form (Time Alive collects nothing: the birthday stays on the device), and add your 12+ testers.

## Home-screen widget

Android widgets are native code. The web's own widget feature only runs on Windows (Edge) today, and a TWA has no web-to-native bridge, so the widget is a small Kotlin [Jetpack Glance](https://developer.android.com/develop/ui/compose/glance) module added to the Bubblewrap-generated project.

- **Data:** the birthday the web app saved lives in Chrome's storage, which native code can't read. The widget asks for the birthday once in its own configuration screen when it's placed. (A later refinement: an "Add widget" button in the web app that opens the app with the birthday in the link.)
- **First widget:** one row of the current year as a filling bar plus "35.4 years lived", redrawn every 30 minutes. Widgets can't animate, so no seconds or heartbeat.
- Keep the widget code in its own files so it survives regenerating the project with `bubblewrap update`.
