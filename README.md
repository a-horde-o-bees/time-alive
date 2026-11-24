# Time Alive

See the time you've been alive, from years down to the current second.

**Live:** https://a-horde-o-bees.github.io/time-alive/

## Views

- **Frames:** each larger unit becomes a frame around the next smaller one. Earlier time flows above each frame and later time below. Years can open into a calendar of the current year, a Months frame, or a plain block of days.
- **Pool:** 100 years of a single unit fills the screen, from years down to minutes. A magnifying lens sits over now, so you can see the current unit even when units are too small to make out.

## Using it

Swipe left or right, use the unit slider, or press the arrow keys to move between units. Faster swipes move faster.

Settings are in the ⋯ menu: birthday, week start day, time units (Frames or Pool), months (Calendar, Frame or Off), shape (Box, Heart or Cross-off), now shape, fill (Draining or Filling), fade the future, and the unit slider.

## How it's built

One static page with no build step and no server. Settings are saved in the browser's local storage, so nothing about you leaves your device.

| File | Purpose |
|---|---|
| `index.html` | The whole app |
| `manifest.webmanifest` | Makes it installable as an app |
| `sw.js` | Service worker, so it opens offline |
| `icons/` | App icons, including a maskable one for Android |

It is hosted on GitHub Pages from the `main` branch. Pushing to `main` updates the live site.

Google Play packaging and the planned home-screen widget: [`packaging/android-twa`](packaging/android-twa/README.md).
