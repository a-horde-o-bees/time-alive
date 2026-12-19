# Time Alive

See the time you've been alive, from years down to the current second.

**Live:** https://timealive.ahordeobees.com

## The view

Each larger unit becomes a frame around the next smaller one. Earlier time flows above each frame and later time below.

- **Years:** a box for each year of your life, running from one birthday to the next, so the boxes passed equal your age. The grid is always a hundred years. Past a hundred, each whole hundred already lived is folded into one large block marked 100, two boxes square, on rows of its own above the grid, and the grid shows the hundred years being lived now. When another unit is shown and the years shrink to a strip, the blocks share their rows with the year boxes, which run on beside them.
- **Days:** the calendar year you are in, January to December, each month a small calendar with its weeks under their own weekdays, so you see how much of the year has gone and how much is left.
- **Hours, Minutes and Seconds:** today as rings, one inside the next. The 24 hours run around the outside with midnight at the top (or, with Nested hours, twelve places each holding a morning and an afternoon hour), this hour's 60 minutes sit inside them, and this minute's seconds are 60 squares of sand in an hourglass that turns over every minute. All three sit in one frame, a circle labelled Today, and stay on screen at the same size and place; moving between the Hours, Minutes and Seconds tabs changes the number at the top.

On every screen, the frame of the unit you have selected is drawn in a dark line with a dark label, and every other frame drops back to a light line of the same thin weight. Today's circle stays dark for all three of its units.

The number at the top is your total time lived in the unit on screen, with decimal places that step down by two for each smaller unit: eight for years, six for days, four for hours, two for minutes and none for seconds. The last digit keeps ticking on every screen.

## Using it

Swipe left or right, use the unit slider, or press the arrow keys to move between units. Faster swipes move faster.

Settings are in the ⋯ menu, in this order: date of birth, time of birth (optional) with its time zone, appearance (Auto, Light or Dark), colour (the now colour, one of eight), shapes, the unit slider, fade future years, the time display (Hourglass, Analog or Digital, with a 12 or 24-hour choice when Digital is picked), nested hours, typeface, the day weeks start on, motion (Full or Reduced), and Reset to Defaults. An About section at the bottom links to the privacy policy. Reset to Defaults returns every setting to a fresh install's, which means appearance and motion go back to following the device; the birthday is kept.

Shapes has three choices, and applies everywhere including the rings and the sand: crossing off, the default (every box is empty, and an X is drawn across each as it passes, both strokes in the direction time moves), draining (time passed is empty, time ahead is full) and filling (the reverse). The home-screen widgets have the same three, set per widget. The settings show each choice as three boxes, passed, now and ahead, with the middle one running through a whole unit every second.

## Design notes

**Years run birthday to birthday.** They used to be calendar years, which let the Days screen be an ordinary January to December calendar but left one more filled box than your age from each January until your birthday. Running birthday to birthday makes the boxes, the number at the top and your age agree.

**Dates and times are typed, not picked.** The date and time of birth are each entered in small labelled boxes, one for each part, which open the phone's number pad and pass on to the next box as each fills. The phone's own pickers were used at first, but its calendar opens on today, a long way from most dates of birth. The boxes follow the region's order of day and month, and the time has an AM or PM button when the clock is a twelve-hour one. A value is taken only when its field is finished with, so a half-typed date is never saved, and a date that does not exist or lies in the future is refused with a message.

**Time is counted from the moment you were born, in the time zone you were born in.** With only a date, the count starts at midnight at the start of that day, so it can run up to a day ahead; an optional time of birth moves the start to that moment. Under the time boxes is a Zone box, filled in with the phone's own time zone, so someone born where they live never has to touch it. Tapping it opens a list of time zones by name ("Eastern Time", "Japan Standard Time"), each with its offset from UTC on the date of birth, from west to east, with the phone's own zone pinned at the top. The list can be searched by a zone's name, its abbreviation where the browser gives one (EST, PST), an offset ("utc+9", "+5:30") or a city. The date and time are read as the clocks showed them in that zone on that day, past summer times and changes of offset included, so the hours, minutes and seconds lived count from the true moment of birth. In an hour the clocks went through twice the first is taken, and a time in an hour they skipped moves forward, as the browser does for the phone's own zone. Picking a zone by name has a known limit: places that share a zone's name today did not always keep the same clock (France and Germany differed in the summers of 1976 to 1979, for one), so a zone picked by name can be an hour out for some older dates of birth. Searching for the city of birth avoids it: the row still shows the zone's name, but that city's own history is used. Birthdays do not move with the zone: a year of life turns over when the date of birth, at the time of birth, comes round on the phone's own calendar and clock, so you are a year older when your birthday arrives where you are now. The Days calendar and the clock also follow the phone. The zone is saved as its IANA name (such as `Asia/Tokyo`) beside the date and time, which are kept as typed. A birthday saved before the zone was asked for is given the phone's zone when the app next opens, which is how it was read before, so its count does not change.

**Years are counted from your birthday; days are counted by the calendar.** The Years boxes run birthday to birthday, so the boxes passed equal your age. The Days page is the calendar year that contains today, January to December, and makes no reference to the birthday. That is the same rule the clock already follows: the hours of a day run from midnight, not from the hour you were born. What the Days page is for is seeing how much of this year has gone and how much is left, and a year that everyone recognises does that best.

Three layouts that tried to keep the Days page tied to the year of life were built and dropped. The first showed the year of life itself, with the current month as a calendar and the other twelve part-months as rows of small boxes: exact, but nothing recognisable, and stepping in from Years felt like very little happened. The second drew the calendar year with a line across it at the birthday. The third opened two year boxes at once, each into an enclosure round its own part of the calendar. Both of those were correct and both made the picture about the birthday boundary, which is not what the page is for. In a birth year, the days before the birth are faint ghost boxes.

**A box empties as it opens.** When you step from one unit into the next, the current box grows into the next frame. Its level used to fade out over the whole step. The frame it becomes does not carry that level, so it is now let go in the first twentieth of the step and the box opens hollow.

**Frame labels carry no count.** Labels like "41 Years" were tried and removed twice while years were calendar years, because the boxes and your age disagreed for part of each year. That clash is gone now, but the number at the top already gives the exact count, so the labels stay as plain unit names.

**Hours, minutes and seconds share one screen.** They used to be three screens of boxes, each a frame inside the last. The rings replaced them: smaller units still sit inside larger ones, but as circles, and the three tabs remain so that each unit keeps its own count at the top and its own emphasis in the picture.

**Grey, with one colour.** Everything on screen is grey except the unit you are in right now, which takes the Now colour. There are eight to choose from, in spectrum order: red, orange, yellow, green, cyan, blue, violet and pink. Red is the default: it is the colour of an alert, which suits time running out, and it stands out most in the icon. Each has two versions, one for light appearance and one for dark: the most vivid colour of its hue at a brightness that stands out from that background, deeper on light and brighter on dark. All reach a contrast of at least 3 : 1 against the background except yellow on light, which stops at a gold (2.4 : 1) because a yellow dark enough to do better turns mustard. The app began with two freely picked colours, a Main colour that tinted the greys and a Now colour, first through the browser's picker and then through one of its own. They were dropped because one picked colour cannot suit both backgrounds: every hue is at its most vivid at one brightness, and for green, yellow and cyan that brightness is so high that they glow on dark and wash out on light. A save from that time is given the nearest of the eight by hue. The home-screen widgets offer the same eight (`ClockRenderer.java` carries a copy of the table in `public/index.html`).

**One typeface for everything.** The Typeface setting changes every number and every word in the app, and the text in the picture, together; there is no separate face for the count or the clock. It is two choices, one above the other: a family (Roboto, Source or Noto) and a style (sans serif, serif or mono). That gives nine faces: Roboto, Roboto Serif and Roboto Mono; Source Sans 3, Source Serif 4 and Source Code Pro; Noto Sans, Noto Serif and Noto Sans Mono. Roboto is the default, so the app reads like a standard Android app. The app began in Bricolage Grotesque, which was dropped for the sharp ends of its strokes. All nine are served with the app, and a browser only fetches the default and the one in use.

**Shape choices are shown, not named.** Shape and Fill used to be separate settings, and a Now shape (Heart or Hourglass) sat beside them. They were merged into three complete looks because crossing off has no draining or filling version, and the combinations were easier to show than to name. The Heart and Hourglass shapes were dropped.

**Boxes fill and drain sideways.** The current year and day used to change level from the bottom up, while the boxes in the rings changed along the ring. Every box now changes left to right, the way time already reads across each row, so a ring is just the same row bent round.

**Nested hours puts morning and afternoon in the same place.** With Nested hours on, the hours ring has twelve places, twelve at the top, like a clock face. Each holds two blocks: an outer block with a hole in it, and an inner block inside the hole. One is the morning's hour and the other the afternoon's. The inner blocks are the first to appear and the last to go: filling fills the inner blocks from midnight to noon and then the outer ones, and draining empties the outer ones first. The hole is the outer block scaled down by the golden ratio. Halving it left the inner block too small, and equal areas made it look too large. The inner block sits in the hole with a gap of one and a half pixels between the hole's edge and the outside of its outline, and takes its size from that gap, so a wider gap shrinks the inner block rather than eating into the outer one. One pixel, the sand's gap, looked thinner than the sand's, since a thin light line between two large dark shapes reads narrower than it is; two pixels looked too wide. It needs a shape that fills: an X across the outer block would cross the inner one too, so with crossing off the switch is greyed out and the hours stay 24 round, and it comes back when draining or filling is picked again. It is off by default.

**Settings controls line up on the right.** Each control sits beside its label when there is room and drops to the next line, still against the right edge, when there is not. Controls that step through values move left and right. Every control is one height, 38 pixels, the same as the unit slider: a group of choices has its items 30 pixels tall inside a border, and a single box or button is the full height. The switches are the one exception, being toggles rather than boxes. The shapes and the colours are groups of choices like any other, in one row each: the colours as eight square swatches, and the shapes as three small previews side by side, the chosen one ringed. To fit the colours beside their label, the menu is 376 pixels wide. The shapes used to be stacked as three large previews, and the colours a row of tall swatches across the menu, which made those rows much taller than the rest.

**Motion follows the device until you choose.** The Motion setting starts out matching the device's reduce-motion setting, which exists for people who feel ill from zooming and sliding. With motion reduced, changing unit switches the picture at once, with no zoom, no fade and no passing through the units in between, a swipe changes the unit when you let go without tracking your finger, the pulse stops, the sand fades from where it was to where it belongs, and the current unit fades from one state to the next where it would otherwise wipe or draw its X. Choosing Full or Reduced overrides the device in either direction.

**Three displays for today.** Hourglass, the default, is the rings with the hourglass inside. Analog and Digital swap the hourglass for a third ring of seconds and put a clock in the middle: a twelve-hour dial whose second hand, in the now colour, ticks to the current second's box, or the time in digits. All three are framed alike: no frames or labels inside today's circle, and each ring set the same distance inside the one around it. The hourglass used to sit inside its own labelled Minutes frame and carry a Seconds label, which made it look unlike the clock faces. A glow round the selected unit's blocks was tried in place of the inner frames, along with switches to turn off the circle and its label, and dropped. The minute and second hands tick, so each points at the centre of its current box in the rings, and the second hand stops short of the seconds ring by the same gap that separates the rings.

**Two home-screen widgets, not three.** The Android package has an Analog clock widget and a Digital clock widget. Until 1.6.3 it also had an Hourglass one. A home screen moves a widget's pictures by counting, not by reading the clock, so on a phone the sand fell visibly out of step with the seconds, and the widget was removed. For the same reason the current minute's box in the two clock widgets is no longer stepped by the home screen: the app sets it from the clock every ten seconds. The Hourglass display in the app is unchanged. The detail is in `packaging/android-twa/README.md`.

**The digital time keeps a margin too.** On the Digital display the digits are sized by the same rule as everything else inside a ring: they keep one ring gap clear of the ring around them. They are as large as lets the widest time there can be sit inside that circle, dead centre, so the size never changes as the time does, and AM or PM is tucked beneath. They used to be a fixed share of the space, which left most of it empty. The home-screen widget follows the same rule.

**The rings do not zoom.** An earlier version resized the rings as you moved between Hours, Minutes and Seconds. It was dropped: the change of frame line is enough to show which unit is selected, and the sizes are now fixed at the proportions that looked best.

**The sand is a replayed simulation, not live physics.** The hourglass runs one rule for a whole minute when the page loads and then plays the result back against the clock, so it always shows the right second however the page was opened. The rule: a square falls straight down and rests if it has three under it (the one below and the two diagonally below, with the glass counting as support); otherwise it tumbles into the open diagonal and tries again. That builds a pyramid at the bottom and leaves a matching dip at the top. There is no randomness; squares take turns going left and right, both when they tumble at the bottom and when they drain from the top, so neither side gets ahead. Sand changes state by fading: the square in flight fades from full to empty once it has settled, and the pile fades back to full as the glass turns over. The sand above waits a moment before following a falling square, so nothing slides into it at the neck. The glass is 9 squares across and 10 rows deep in each bulb, one row more than 60 squares need, so the top row stays clear for the Seconds label.

**The glass is derived from the sand.** The glass's room sets the size of a cell, and a square takes what the minimum gap between blocks leaves of it (below), up to four fifths of the cell. The glass keeps twice that distance from the sand everywhere: along its walls, at its flat ends and beside its slopes. Because each row of sand steps out one cell from the neck, the slopes run at exactly 45 degrees, and where they end up sets the width of the waist. Beside a slope the clearance is measured from a square's rounded corner, since that is the sand's nearest point. Every bend has one radius, a square's corner radius plus the clearance, so each corner and shoulder curves round the square beside it about the same centre as that square's own corner.

**The icon is the app in nine boxes.** Three rows of three in the default look: four crossed off, the middle one in the now colour and fully crossed, and four still ahead, faint. It reads as time passed, now, and time to come, which is what every screen of the app shows. The icon was an hourglass at first; that went to Hourglass Timer, which is drawn in the same style and where an hourglass says what the app does. The lines are far heavier than the app's own so that it reads at home-screen size (`packaging/store/make-icon.cjs`).

**Two line weights.** Every box that stands for a unit of time, from a year to a grain of sand, has the same outline, 1.25 pixels, whatever its size. Outlines used to be a share of the box, so a large box had a heavy outline and a small one a fine one. On a nested hour, that left the empty outer block nearly as dark as a full one. The X that crosses a box off is the exception: it stays in proportion to its box, with rounded ends, so it reads as a mark rather than a line. Frames are a single pixel. The selected frame is told apart by its colour alone. No line is set on the screen's own pixel grid: that made frames sharper but boxes look hard, and a frame that snaps to the grid jumps at the end of its animation. Every line is left where it falls, so the sizes stay simple arithmetic and motion stays smooth. With lighter outlines, Fade future years now takes the years ahead down to a quarter of their strength by the last year shown, not a tenth, so the last rows stay visible.

**Blocks keep a minimum gap.** No two blocks come closer than two pixels, measured between the nearest points of their outlines, corners included; on a ring that is the inner corners, which lean together. A block's size follows from the gap, and the gap is the same on a phone and a desktop. Small blocks packed in rows and rings, the strips of earlier and later units beside a frame and the rings of sixty minutes and seconds, keep exactly two pixels and grow to fill the rest of their cell. Large blocks, the frame's own grid and the hours, keep a share of their cell for roomier spacing, so their gap grows with them, and never drops below two pixels. The sand is a dense pile, so its grains keep one pixel. The sand is sized inside the hourglass, so a grain takes what the gap leaves of its cell, and the glass, derived from the sand, follows. On the analog and digital faces each ring sits a set distance inside the one around it, and its blocks are as large as the gap allows at that radius.

**One corner radius.** The Years and Days frames and the unit slider share a small corner radius (8 px, a little less on the slider's inner pill). The hourglass takes its bends from its sand instead, as above.

## Planned

Things decided on but not built yet.

- **A tip jar.** A "Support the developer" row in the settings, offering a few fixed amounts paid through Google Play's own billing. It unlocks nothing: every feature stays free, and there are no extras for people who pay. There will be no links to donation pages outside Play either, since Play has made apps remove them. It waits until the app has production access, because it changes what the store listing declares (in-app purchases become "yes") and needs a payments profile in Play Console.

## How it's built

A static app with no build step. Settings are saved in the browser's local storage, so nothing about you leaves your device. The app makes no requests to any other site.

The layout follows the screen: a single column on phones, a wider column on tablets, and on a phone turned sideways the number and tabs sit to the left of the picture. For screen readers, the picture carries a spoken summary such as "You have been alive 41 years, 260 days, 18 hours and 41 minutes", refreshed each minute.

| Path | Purpose |
|---|---|
| `public/index.html` | The whole app |
| `public/manifest.webmanifest` | Makes it installable as an app |
| `public/sw.js` | Service worker, so it opens offline |
| `public/privacy.html` | Privacy policy, served at `/privacy` |
| `public/fonts/` | The app's typeface, hosted with the app so nothing loads from another company |
| `public/icons/` | App icons, including a maskable one for Android |
| `src/worker.js` | Serves `/.well-known/assetlinks.json` for the Play app; everything else is plain files |
| `wrangler.toml` | Cloudflare Worker config |
| `packaging/android-twa/` | Google Play packaging and the home-screen widgets |
| `.github/workflows/android-release.yml` | Builds, signs and uploads the Android package to Play's internal testing track when the wrapper changes |
| `.github/workflows/play-listing.yml` | Sends the store listing's text and images to Google Play when they change |
| `.github/workflows/checks.yml` | Runs the tests, and fails if the version in the app's About section is not the Android package's or the Android project is out of step with its sources; on every push and pull request |
| `test/` | Browser tests: the app in headless Chrome, run with `npm test` |
| `packaging/store/` | The store listing: its text, screenshots and feature graphic, and the script that makes the images |

## How a change reaches people

Work happens on a branch. Nothing reaches anyone until it is pushed to `main`, and one push to `main` is the whole release: each part of the project has its own route out, and the push starts whichever routes its files belong to.

| What changed | What runs | Where it ends up |
|---|---|---|
| The app itself (`public/`, the Worker) | Cloudflare builds and deploys the site | The live site, within a minute. The installed Android app is a shell round the site, so it picks the change up by itself, usually on its second opening, since the first still shows the saved copy |
| The store listing (`packaging/store/text/`, the screenshots, the banner's page and script, the icon) | `.github/workflows/play-listing.yml` | The app's page on Google Play |
| The Android package (`packaging/android-twa/`, READMEs aside): widgets, launcher icon, splash colours, name | `.github/workflows/android-release.yml` checks the version is new, builds the bundle, signs it and uploads it | Play's internal testing track |

**Whatever is on `main` is the version people should have.** A change to the Android package therefore goes to `main` with its version already raised, in the same push. If it does not, the release workflow fails and says so, instead of quietly leaving phones on the old package. A change to the app alone needs no version and no upload.

**The pipeline stops at internal testing. Moving a build further is done by hand in Play Console**, so each one can be tried on a phone first. The same bundle moves up; it is never rebuilt on the way.

1. **Internal testing.** Automatic, no review, on testers' phones within minutes.
2. **Closed testing.** Promoted by hand (Internal testing → Promote release). Google reviews each release. On a personal developer account opened after November 2023 this is also the gate to production: 12 testers must have been opted in continuously for 14 days before production access can be applied for. New releases do not restart that count; a tester leaving does.
3. **Production.** Open once Google has granted production access, which is applied for once. Promoted by hand, and reviewed like any app update.

**`npm test`** opens the app in headless Chrome with the clock, time zone and language fixed, enters a date of birth and checks every number the app then shows, the refusal of a future date, changing unit with the arrow keys, the count ticking, and the birthday kept across a reload. It needs `npm install` first and a Chrome on the machine (Playwright's own, or Google Chrome); it downloads none. The **Tests** check runs it on every push and pull request.

**Before a merge**, the app is tested in a browser and the widgets in a simulated Android (Robolectric), which builds them from their real layouts. Neither is a phone, so what was checked that way is said, and the phone is the last check.

**The version in the app's About section is the Android package's.** The app has no build step and cannot read the package's version, so it carries the number itself, and `.github/workflows/checks.yml` fails on any branch where the two differ. The release workflow runs the same check before it builds.

**After a merge**, the live site is checked for the change and the workflows for a green finish.

The secrets the workflows need, the Play permissions, the signing key and what each workflow does step by step are in [`packaging/android-twa/README.md`](packaging/android-twa/README.md); what is in the store listing is in [`packaging/store/listing.md`](packaging/store/listing.md).

## Hosting

It runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/), the same setup as mind-meld. Static files are free and unlimited on the free plan; the Worker script only runs for the asset-links file.

**The address** is `timealive.ahordeobees.com`, a Custom Domain named under `routes` in `wrangler.toml`; Cloudflare makes its DNS record and certificate when the Worker is deployed. It is the only address: the earlier ones, `time-alive.a-horde-o-bees.workers.dev` and `time-alive.ahordeobees.com`, were dropped when app addresses on ahordeobees.com lost their dashes (`workers_dev = false`; branch previews keep their own workers.dev addresses through `preview_urls = true`). See the top of [`packaging/android-twa/README.md`](packaging/android-twa/README.md).

**Run locally:** `npm install`, then `npm run dev` (http://localhost:8787).

**First deploy and every push after it**, with nothing to install: in the Cloudflare dashboard, Workers & Pages → Create application → GitHub, choose this repo, name the project `time-alive` (it must match `name` in `wrangler.toml`), keep the `main` branch and the deploy command `npx wrangler deploy`, then Save and Deploy. After that, pushing to `main` updates the live site.

**Or deploy by hand**, from your computer:

```bash
npm install
npx wrangler login      # opens a browser, no token to store
npm run deploy
```

If the Worker was first deployed by hand, connect the repo afterwards under Workers & Pages → `time-alive` → Settings → Build → Connect.

**If a push doesn't deploy:** check that Cloudflare's GitHub app can see this repo. On GitHub, go to Settings → Applications → Installed GitHub Apps → Cloudflare Workers and Pages → Configure, and under Repository access include `time-alive` or all repositories. Because the repo is public, Cloudflare can import it and run the first build without that access, but it is only told about pushes to repos the app can see. The sign is a Worker whose build settings look right but whose only build is the first one.
