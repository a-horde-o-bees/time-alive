# Google Play packaging (Trusted Web Activity)

Same approach as [mind-meld](https://github.com/a-horde-o-bees/mind-meld/tree/main/packaging/android-twa): a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity) is Chrome showing the live site full-screen under a Play Store listing. Changes deployed to the Worker reach the app on its next launch, with no store review. Time Alive is the first app taken through this path, to prove it out before mind-meld.

The app is served from `https://time-alive.a-horde-o-bees.workers.dev`. That address is permanent once the Play app ships: the Play app is bound to it, and the birthday a user saves lives in browser storage tied to it.

## Before the first build

1. **The Worker is deployed** (see the main README) and the site loads.
2. **The package id is `io.github.ahordeobees.timealive`**, set in `twa-manifest.json` and `wrangler.toml`. It's permanent once published. It follows the reversed-domain convention, using the `a-horde-o-bees.github.io` address GitHub reserves for the account (hyphens aren't allowed in package ids).
3. **Play Console account** ($25 one-off). Personal accounts created after 13 November 2023 must run a closed test with at least 12 testers, opted in for 14 days in a row, before production access ([Google's rules](https://support.google.com/googleplay/android-developer/answer/14151465)). Organization accounts skip this but need a D-U-N-S number. Start the test as early as possible; it's the longest step.
4. **Tools:** Node, a JDK, and [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (`npm i -g @bubblewrap/cli`). Bubblewrap can download the JDK and Android SDK for you on first run.

## Build

```bash
cd packaging/android-twa
bubblewrap init --manifest https://time-alive.a-horde-o-bees.workers.dev/manifest.webmanifest
bubblewrap build
```

The first build creates `android.keystore`. **Back it up and never commit it** (`.gitignore` excludes it). Losing it means the listing can never be updated.

## Asset links

Chrome only hides the URL bar if the site publishes `/.well-known/assetlinks.json` naming the app. The Worker (`src/worker.js`) builds that file from two values in `wrangler.toml`:

```toml
[vars]
ANDROID_PACKAGE = "io.github.ahordeobees.timealive"
ANDROID_FINGERPRINTS = "AB:CD:..."   # comma-separated SHA-256 fingerprints
```

Get the upload key's fingerprint with:

```bash
keytool -list -v -keystore android.keystore -alias android   # the SHA256 line
```

If you use Play App Signing (the default), also add Play's app-signing fingerprint: Play Console → Test and release → App integrity. Deploy the Worker, then check `https://time-alive.a-horde-o-bees.workers.dev/.well-known/assetlinks.json`. Until both values are set it returns 404, which is expected.

## Upload

Upload `app-release-bundle.aab` to a closed testing track, fill in the store listing and data-safety form (Time Alive collects nothing: the birthday stays on the device), and add your 12+ testers.

## Home-screen widget

Android widgets are native code. The web's own widget feature only runs on Windows (Edge) today, and a TWA has no web-to-native bridge, so the widget is a small Kotlin [Jetpack Glance](https://developer.android.com/develop/ui/compose/glance) module added to the Bubblewrap-generated project.

- **Data:** the birthday the web app saved lives in Chrome's storage, which native code can't read. The widget asks for the birthday once in its own configuration screen when it's placed. (A later refinement: an "Add widget" button in the web app that opens the app with the birthday in the link.)
- **First widget:** one row of the current year as a filling bar plus "35.4 years lived", redrawn every 30 minutes. Widgets can't animate, so no seconds or heartbeat.
- Keep the widget code in its own files so it survives regenerating the project with `bubblewrap update`.
