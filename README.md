# Time Alive

See the time you've been alive, from years down to the current second.

**Live:** https://time-alive.a-horde-o-bees.workers.dev

## Views

- **Frames:** each larger unit becomes a frame around the next smaller one. Earlier time flows above each frame and later time below. Years can open into a calendar of the current year, a Months frame, or a plain block of days.
- **Pool:** 100 years of a single unit fills the screen, from years down to minutes. A magnifying lens sits over now, so you can see the current unit even when units are too small to make out.

## Using it

Swipe left or right, use the unit slider, or press the arrow keys to move between units. Faster swipes move faster.

Settings are in the ⋯ menu: birthday, week start day, time units (Frames or Pool), months (Calendar, Frame or Off), shape (Box, Heart or Cross-off), now shape, fill (Draining or Filling), fade the future, and the unit slider.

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

**First deploy**, from your computer:

```bash
npm install
npx wrangler login      # opens a browser, no token to store
npm run deploy
```

**Deploy on every push:** in the Cloudflare dashboard, Workers & Pages → `time-alive` → Settings → Build → Connect, choose this repo and the `main` branch, and leave the deploy command as `npx wrangler deploy`. After that, pushing to `main` updates the live site.
