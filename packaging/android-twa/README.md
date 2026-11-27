# Google Play packaging (Trusted Web Activity)

Same approach as [mind-meld](https://github.com/a-horde-o-bees/mind-meld/tree/main/packaging/android-twa): a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity) is Chrome showing the live site full-screen under a Play Store listing. Changes deployed to the Worker reach the app on its next launch, with no store review. Time Alive is the first app taken through this path, to prove it out before mind-meld.

The app is served from `https://time-alive.a-horde-o-bees.workers.dev`. That address is permanent once the Play app ships: the Play app is bound to it, and the birthday a user saves lives in browser storage tied to it.

## Before the first build

1. **The Worker is deployed** (see the main README) and the site loads.
2. **The package id is `io.github.ahordeobees.timealive`**, set in `twa-manifest.json` and `wrangler.toml`. It's permanent once published. It follows the reversed-domain convention, using the `a-horde-o-bees.github.io` address GitHub reserves for the account (hyphens aren't allowed in package ids).
3. **Play Console account** ($25 one-off). Personal accounts created after 13 November 2023 must run a closed test with at least 12 testers, opted in for 14 days in a row, before production access ([Google's rules](https://support.google.com/googleplay/android-developer/answer/14151465)). Organization accounts skip this but need a D-U-N-S number. Start the test as early as possible; it's the longest step.
4. **Tools:** Node, JDK 17, the Android SDK and [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (`npm i -g @bubblewrap/cli`). Bubblewrap can download the JDK and Android SDK for you on first run.

The app needs Android 8 or later (`minSdkVersion` 26). The Trusted Web Activity library would go down to Android 7, but the widget drawn as text (see the widget section) needs fonts that a layout can name, which arrived in Android 8.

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

The outline of the whole route, from a push to a phone, is in the top-level README under "How a change reaches people". This section is the detail of the Android part.

Web changes never need this: a push to `main` reaches the installed app through Cloudflare. A new upload to Play is only needed when the Android wrapper itself changes, which means the name, icon, colours or splash screen, the home-screen widget, or the yearly rise in the Android version Play requires apps to target.

`.github/workflows/android-release.yml` does those uploads. It runs on a push to `main` that touches this folder (README changes aside), or by hand from the repo's Actions tab, where the track can be chosen. Each run:

1. Reads the version code from the project and asks Play whether it already has it. If it does, a run started by a push fails and says the version was not raised, because a push that touches this folder is by definition a new package; a run started by hand just stops.
2. Otherwise builds the bundle with Gradle, signs it with the upload key and releases it to the internal testing track (or closed testing, `alpha`, when started by hand and chosen).
3. Keeps the signed bundle with the run for 30 days, in case the upload fails and it has to be uploaded by hand.

**Whatever is on `main` is the version people should have.** So any change to this folder goes to `main` together with a new version, in the same push: raise `appVersion` and `appVersionCode` in `twa-manifest.json`, put the same version in the About section of `public/index.html`, run `bubblewrap update` and `widget/apply.sh`, build once to check, and commit the lot. There is no separate step for shipping, and a push that forgets the version fails loudly instead of leaving phones on the old package. Internal testing has no review. Moving a release on to closed testing or production is done in Play Console, and Google reviews it there.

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

## Starting another app from this one

Everything below was found the hard way on Time Alive. Each is either handled by the files here or is a step someone has to do once per app.

**Handled by the files; copy them and it works**

| Problem | Where it is handled |
|---|---|
| Play refuses a repeated version code, and a push could release by accident | The release workflow asks Play which version codes it has and stops if this one is there |
| Both Play workflows start on one push and one throws the other's work away ("This Edit has been deleted") | `play-publish.mjs` starts the interrupted step again, up to five times |
| Two runs of the same workflow overlap | Each workflow runs one at a time; a newer waiting run replaces an older one |
| A draft app only accepts draft releases through the API | The script falls back to a draft and says so |
| Play wants a change sent for review by hand | The script saves it that way and says so |
| The site lists the wrong signing certificate, so the app shows an address bar | Every release run compares Play's certificate with the live asset links and warns |
| `bubblewrap update` deletes `app/`, taking the widget with it | The widget lives in `widget/`, `widget/apply.sh` copies it in, and the workflow refuses to build if the copies differ |
| `twa-manifest.json` edited without regenerating the project | The workflow compares the manifest's checksum and stops |
| Secrets not set yet | Both workflows do nothing and name the missing ones |
| Branch previews need their own copy of the Worker's variables | `[previews.vars]` in `wrangler.toml`, left empty so a preview never publishes asset links |

**Steps a person does once per app**

1. Give Cloudflare's GitHub app access to the repo, or pushes will not deploy (main README, "If a push doesn't deploy").
2. In `twa-manifest.json`: `minSdkVersion` 24 or higher (26 if a widget is to be drawn as text), and the version name under `appVersion`.
3. Upload the first package by hand, to internal testing. Google's API refuses apps that have never had one.
4. Invite the service account in Play Console with **Release apps to testing tracks** and **Manage store presence** for the app, and, until the app has passed its first review, the account-level **Edit and delete draft apps**. Without the last, every listing change is refused with a bare permission error.
5. Add the three repository secrets. A personal GitHub account cannot share secrets between repos, so they are pasted into each one.
6. Get Play's signing fingerprint by running the listing workflow with **certs** ticked, not by copying it from Play Console, and put it in `wrangler.toml`.
7. After the fingerprint goes live, allow up to an hour before testing: Google's link service caches its answer. If the installed app still shows an address bar after that, clear Chrome's storage for the site.

**Worth knowing before designing anything**

- The installed app shares its storage with Chrome. Settings made on the site in Chrome are already there when the app first opens, and uninstalling the app does not clear them.
- Web changes reach the installed app on its second launch after a deploy, with no Play upload. The launcher icon, the app's name and the widget are in the package and need a new version.
- A widget cannot read anything the web app saved, and an app can only redraw one on the minute if the user grants Alarms & reminders. A widget made of Android's own clock views needs neither a redraw nor the permission; see "The widget drawn as text" below.
- In a cloud session, Maven Central rate-limits large downloads; Google's mirror (`https://maven-central.storage-download.googleapis.com/maven2/`) serves the same files.

## Home-screen widget

The package carries three widgets, each the **time circle**: today's 24 hours and this hour's 60 minutes as rings. They differ in what sits in the middle, and are named for it in the widget picker, each with its own preview: **Hourglass**, **Analog clock** and **Digital clock**. They need no birthday, because they only show today. Each is two cells by two at the least and can be stretched.

Placing one opens a short screen for its now colour and its box style, with a picture of the result; the same screen comes back from the widget's edit button. It offers the app's eight colours in the same order, the chosen one ringed, and like the app each has a light and a dark version that follows the phone's appearance. Beneath the colours are the app's three Shapes, each shown as three boxes (passed, now, ahead): crossing off, which is the default as in the app, draining and filling. Each placed widget has its own colour and style. A widget placed when colours were picked freely is given the nearest of the eight, and one placed before there were styles takes the default.

Widgets are native code, and a Trusted Web Activity has no bridge from the web app, so they are plain Java with no libraries. They cannot read anything the web app has saved (that lives in Chrome's storage), which is why their colour is set separately. They use Roboto and follow the phone's light or dark setting.

There was first a single widget with a chooser for the display. It was split so the three can be told apart in the picker before placing anything.

**Where it lives.** `bubblewrap update` deletes and regenerates `app/`, so the widget's source is in `widget/`, laid out like `app/src`, and is copied in:

```bash
cd packaging/android-twa
bubblewrap update --skipVersionUpgrade   # after editing twa-manifest.json
widget/apply.sh                          # always, after an update
```

Both copies are committed. The release workflow refuses to build if they differ. The widget's manifest entries are in `widget/src/release/AndroidManifest.xml`, which Gradle merges into Bubblewrap's manifest for the release build.

**How it keeps time.** A widget is a still picture that the app redraws (all but one, described next). `TimeCircleWidget`, which the three widgets share, redraws once a minute (asked for by `WidgetClock`), which Android only allows on the minute if the user has granted Alarms & reminders; the colour screen offers this when a widget is placed. Without it the rings can run up to ten minutes behind. Three things do not wait for a redraw, because the home screen keeps them moving itself: the digital time is a `TextClock`; the hourglass is sixty still pictures shown one a second; and the current minute's box, which is crossed off, drained or filled as the minute passes, is twelve still pictures shown one every five seconds. All of these pictures exist three times over, once for each box style, and there is one layout per style that differs only in which pictures it shows; `TimeCircleWidget` picks the layout. Each redraw puts the pictures back in step. The minute box's pictures all draw it at the top of the ring, and the widget turns them to the right minute, so twelve pictures serve all sixty positions. The sand cannot tumble as it does in the app; each second's square simply appears where it lands. The analog hands are drawn with the rings, so they move once a minute and there is no second hand.

**The widget drawn as text (on trial).** The Hourglass widget in its crossing-off look is not a picture at all. It is nine `TextClock`s laid over each other in a font, `res/font/widget_rings.ttf`, whose glyphs are the widget's pictures and whose ligatures turn a clock's digits into them: a clock view showing "A18" draws the hours ring with eighteen boxes crossed off, one showing "S20" draws the glass with twenty squares of sand fallen. The home screen changes a clock view's text on the minute, or on the second where the format has seconds, exactly and with no permission, so the rings, the box in progress, the glass and the sand all keep time without the app being woken. A view of text has one colour, which is why there are three layers each for the hours, the minutes and the sand (full ink, faint ink, the now colour). The layout is `res/layout/widget_time_circle_font.xml`.

- **The font** is written by `make-rings-font.py` (`pip install fonttools`, then `python3 packaging/android-twa/widget/make-rings-font.py`) and committed. Its pictures are composites of one small glyph per box, cross and grain, so it is about 260 KB (64 KB compressed) for 2,917 glyphs. It takes the rings from `ClockRenderer`'s numbers and the glass and sand from `make-sand.cjs`, so it has to be run again if the ring geometry, the hourglass or the app's sand changes. If a ligature did not form on some phone, the letters and digits would show as small marks in the corner instead of a blank widget.
- **What the app still sends:** the colours and the size, when the widget is placed, resized or has its settings saved, and with the half-hourly refresh every widget gets. None of that says what time it is. The minute's alarm passes this widget over, and if it is the only kind placed no alarm is set at all and the settings screen does not ask for Alarms & reminders.
- **Size.** One line of the font is exactly as tall and as wide as its text size, so the text size is the picture's size, and `TimeCircleWidget` sets it. From Android 12 the home screen reports the widget's real sizes, upright and on its side, and is given the widget at each. On Android 8 to 11 there is one size, worked out from the rough figures the home screen gives, so the picture can sit a little small or be clipped a little after a resize or a turn of the phone.
- **Light and dark.** From Android 12 the widget carries both sets of colours and the home screen changes between them itself. On Android 8 to 11 it is recoloured the next time it is sent, which can be up to half an hour after the phone changes appearance.
- **The layers must not centre their text.** A centred line of text is placed on a whole pixel after its width is rounded up to an even number, which slid the first version of this picture one pixel sideways. The layers are centred as views instead.
- **What the trial is for.** In a simulated Android (API 26, 30 and 34) the text picture matches the drawn one to within a mean of one part in 255 at ordinary sizes, and moves on by itself with the clock. Whether a real home screen loads the font, forms the ligatures, keeps the seconds ticking, and stays right after the screen has been off, can only be seen on a phone. If it holds, the other two looks, the two clock displays and their hands follow, and then `WidgetClock`, the exact-alarm permission, the Allow row, the `ViewFlipper`s and the generated pictures all go. At small sizes the font's lines simply scale thinner, where the drawn picture keeps every line at least a pixel wide.

**Files.**

| Path under `widget/` | Purpose |
|---|---|
| `src/main/java/.../widget/ClockRenderer.java` | Draws the rings and the dial, following `drawClock` in the web app |
| `src/main/java/.../widget/TimeCircleWidget.java` | Redraws the widget and schedules the next redraw |
| `src/main/java/.../widget/HourglassWidget.java` and its two siblings | The three widgets; each only names its display |
| `src/main/java/.../widget/WidgetClock.java` | Asks to be woken each minute, and redraws when the clock changes; passes over a widget drawn as text |
| `src/main/java/.../widget/TimeCircleConfigActivity.java` | The colour screen shown when a widget is placed |
| `make-sand.cjs` | Writes the sand and minute-box pictures and a widget layout for each box style, from the web app's own sand; rerun it if the app's hourglass changes |
| `make-rings-font.py` | Writes the font the Hourglass widget is drawn in when its look is crossing off; rerun it if the rings, the hourglass or the sand change |
| `apply.sh` | Copies the widget into `app/`, clearing the last copy first |

The digital time's typeface is the app's default, Roboto, cut down to plain Latin at medium weight (`res/font/widget_digits.ttf`), so it looks the same on phones whose own system font is something else.

**Checking it without a phone.** The drawing code can be run on a computer with Robolectric's native graphics, which is how the rings were checked before the first upload. The colour screen can be opened the same way (`Robolectric.buildActivity`), touched, and drawn to a picture, which is how it was checked. How the home screen treats the widget (the one-a-second pictures, the redraw timing, resizing) can only be seen on a phone. The widget drawn as text was checked the same way: built by `TimeCircleWidget`, inflated as a home screen inflates it, put on screen so its clock views show the time, and compared pixel by pixel with the drawn picture at several times, sizes and colours.
