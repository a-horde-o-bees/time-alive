# Time Alive

See the time you've been alive, from years down to the current second.

**Live:** https://time-alive.a-horde-o-bees.workers.dev

## The view

Each larger unit becomes a frame around the next smaller one. Earlier time flows above each frame and later time below.

- **Years:** a box for each year of your life, running from one birthday to the next, so the boxes passed equal your age.
- **Days:** the days of your current year of life. The month you are in opens into a calendar, with each week starting under its own weekday. Every other month is a labelled row of its days, earlier months above and later months below.
- **Hours, Minutes and Seconds:** today as three circular frames, one inside the next. The 24 hours run around the outside with midnight at the top, this hour's 60 minutes sit inside them, and this minute's seconds are 60 squares of sand in an hourglass that turns over every minute. The hourglass outline is itself the Seconds frame. All three stay on screen; moving between the Hours, Minutes and Seconds tabs gives the chosen unit a little more room. The hourglass only changes size between Minutes and Seconds.

On every screen, the frame of the unit you have selected is drawn in the full frame line with a dark label. Every other frame drops back to the light line used round a month.

The number at the top is your total time lived in the unit on screen, with decimal places that step down by two for each smaller unit: eight for years, six for days, four for hours, two for minutes and none for seconds. The last digit keeps ticking on every screen.

## Using it

Swipe left or right, use the unit slider, or press the arrow keys to move between units. Faster swipes move faster.

Settings are in the ⋯ menu: birthday, week start day (any of the seven), face (Default, Analog or Digital), shape (Box or Cross-off), now shape (Default, Heart or Hourglass), fill (Draining or Filling), fade the future, appearance (Auto, Light or Dark), colours (Default, Complementary or Custom, with a main colour and a now colour), motion, and the unit slider. An About section at the bottom links to the privacy policy. Shape and now shape apply to the boxes on the Years and Days screens, not to the rings.

## Design notes

**Years run birthday to birthday.** They used to be calendar years, which let the Days screen be an ordinary January to December calendar but left one more filled box than your age from each January until your birthday. Running birthday to birthday makes the boxes, the number at the top and your age agree.

**Only the current month is a calendar.** A year of life usually touches 13 calendar months, because the birthday month is split between its start and its end, and 13 boxes do not tile. So the current month alone opens into a calendar and the others are rows. At each end of the year, the days of the birthday month that belong to the year before or after are drawn as faint ghost boxes, so the first and last months keep the shape of a full month. The enclosure round the current month is the light month box rather than a unit frame, because the unit on that screen is still days.

**Frame labels carry no count.** Labels like "41 Years" were tried and removed twice while years were calendar years, because the boxes and your age disagreed for part of each year. That clash is gone now, but the number at the top already gives the exact count, so the labels stay as plain unit names.

**Hours, minutes and seconds share one screen.** They used to be three screens of boxes, each a frame inside the last. The rings replaced them: smaller units still sit inside larger ones, but as circles, and the three tabs remain so that each unit keeps its own count at the top and its own emphasis in the picture.

**Colour sliders change hue only.** The palette is stored as lightness and strength for each role (background, boxes, text, the "now" colour), and the two sliders supply the hue. Whatever is picked, the contrast between boxes, text and background stays the same as the original design, in both light and dark. Default uses the original colours exactly. Complementary keeps the two hues opposite each other whichever slider is moved. Custom leaves both free.

**Motion follows the device until you choose.** The Motion switch starts out matching the device's reduce-motion setting, which exists for people who feel ill from zooming and sliding. With motion off, changing unit fades the picture out and back in, a swipe changes the unit when you let go without tracking your finger, the pulse stops, and the sand fades from where it was to where it belongs. The switch overrides the device in either direction.

**Three faces for today.** Default is the rings with the hourglass and labelled frames. Analog and Digital swap the hourglass for a third ring of seconds and put a clock in the middle: a twelve-hour dial whose red second hand ticks to the current second's box, or the time in digits. The two clock faces carry no labels or inner frames, so their rings sit closer together.

**The sand is a replayed simulation, not live physics.** The hourglass runs one rule for a whole minute when the page loads and then plays the result back against the clock, so it always shows the right second however the page was opened. The rule: a square falls straight down and rests if it has three under it (the one below and the two diagonally below, with the glass counting as support); otherwise it tumbles into the open diagonal and tries again. That builds a pyramid at the bottom and leaves a matching dip at the top. There is no randomness; squares take turns going left and right. The glass is 9 squares across and 10 rows deep in each bulb, one row more than 60 squares need, so the top row stays clear for the Seconds label.

**One corner radius.** The Years and Days frames, the unit slider and the hourglass share a small corner radius (8 px, a little less on the slider's inner pill and the glass's tightest corners).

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
| `packaging/android-twa/` | Google Play packaging and the planned home-screen widget |

## Hosting

It runs on [Cloudflare Workers](https://developers.cloudflare.com/workers/static-assets/), the same setup as mind-meld. Static files are free and unlimited on the free plan; the Worker script only runs for the asset-links file.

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
