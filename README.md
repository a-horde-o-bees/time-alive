# Time Alive

See the time you've been alive, from years down to the current second.

**Live:** https://time-alive.a-horde-o-bees.workers.dev

## The view

Each larger unit becomes a frame around the next smaller one: years, days, hours, minutes, seconds. Earlier time flows above each frame and later time below. Days are laid out as a calendar of the current year. Each frame is labelled with the unit it holds.

The number at the top is your total time lived in the unit on screen, with enough decimal places that the last digit is always ticking.

## Using it

Swipe left or right, use the unit slider, or press the arrow keys to move between units. Faster swipes move faster.

Settings are in the ⋯ menu: birthday, week start day (any of the seven), shape (Box or Cross-off), now shape (Default, Heart or Hourglass), fill (Draining or Filling), fade the future, and the unit slider.

## Design notes

**Frame labels carry no count.** Labels like "41 Years" have been tried and removed twice. The Years boxes are calendar years (the first box runs from your birthday to that 31 December), which is what lets the Days frame be an ordinary January to December calendar. The cost is that from each January until your birthday there is one more filled box than your age. A label showing your age then disagrees with the boxes, and a label counting the boxes disagrees with your age. The number at the top already gives the exact count, so the labels stay as plain unit names. If the Years boxes ever change to run birthday to birthday, the boxes and age would agree and a count could come back.

## How it's built

A static app with no build step. Settings are saved in the browser's local storage, so nothing about you leaves your device.

| Path | Purpose |
|---|---|
| `public/index.html` | The whole app |
| `public/manifest.webmanifest` | Makes it installable as an app |
| `public/sw.js` | Service worker, so it opens offline |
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
