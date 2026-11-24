# Google Play packaging (Trusted Web Activity)

Same approach as [mind-meld](https://github.com/a-horde-o-bees/mind-meld/tree/main/packaging/android-twa): a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity) is Chrome showing the live site full-screen under a Play Store listing. Changes to `index.html` reach the app on its next launch once pushed to `main`, with no store review. Time Alive is the first app taken through this path, to prove it out before mind-meld.

## Before the first build

1. **Pages is live** at `https://a-horde-o-bees.github.io/time-alive/`.
2. **A place for the asset-links file.** Chrome only removes the URL bar if `https://<host>/.well-known/assetlinks.json` exists *at the root of the host*. A Pages project site lives under `/time-alive/`, so it can't serve that file. Either:
   - create a repo named `a-horde-o-bees.github.io` (your user site) and put the file in it at `.well-known/assetlinks.json`, with an empty `.nojekyll` beside it; or
   - point a custom domain at this repo and serve the file from there, then update `host` and the URLs in `twa-manifest.json`.
3. **Choose the package id** and replace `CHOOSE.YOUR.PACKAGE.ID` in `twa-manifest.json`. It's permanent once published. Something like `io.github.ahordeobees.timealive`.
4. **Play Console account** ($25 one-off). Personal accounts created after 13 November 2023 must run a closed test with at least 12 testers, opted in for 14 days in a row, before production access ([Google's rules](https://support.google.com/googleplay/android-developer/answer/14151465)). Start that test as early as possible; it is the longest step.
5. **Tools:** Node, a JDK, and [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (`npm i -g @bubblewrap/cli`). Bubblewrap can download the JDK and Android SDK for you on first run.

## Build

```bash
cd packaging/android-twa
bubblewrap init --manifest https://a-horde-o-bees.github.io/time-alive/manifest.webmanifest
bubblewrap build
```

The first build creates `android.keystore`. **Back it up and never commit it** (`.gitignore` already excludes it). Losing it means the listing can never be updated.

## Asset links

```bash
keytool -list -v -keystore android.keystore -alias android   # copy the SHA256 line
bubblewrap fingerprint generateAssetLinks                     # or write it by hand
```

Put the resulting `assetlinks.json` at `/.well-known/assetlinks.json` on the host (step 2). If you use Play App Signing, add Play's app-signing SHA256 too: Play Console → Test and release → App integrity.

## Upload

Upload `app-release-bundle.aab` to a closed testing track, fill in the store listing and data-safety form (Time Alive collects nothing: the birthday stays in the browser), and add your 12+ testers.

## Home-screen widget

Android widgets are native code. The web's own widget feature only runs on Windows (Edge) today, and a TWA has no web-to-native bridge, so the widget is a small Kotlin [Jetpack Glance](https://developer.android.com/develop/ui/compose/glance) module added to the Bubblewrap-generated project.

- **Data:** the birthday the web app saved lives in Chrome's storage, which native code can't read. The widget asks for the birthday once in its own configuration screen when it's placed. (A later refinement: an "Add widget" button in the web app that opens the app with the birthday in the link.)
- **First widget:** one row of the current year as a filling bar plus "35.4 years lived", redrawn every 30 minutes. Widgets can't animate, so no seconds or heartbeat.
- Keep the widget code in its own files so it survives regenerating the project with `bubblewrap update`.
