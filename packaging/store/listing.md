# Google Play listing

Everything the Play Console asks for when creating the listing. The images are generated from the app by `make-assets.cjs`, so rerun it whenever the app's look changes.

**The text and images below are sent to Play by a workflow** (`.github/workflows/play-listing.yml`) whenever they change on `main`, or when it is started by hand from the Actions tab. Play's copy is replaced by the repo's, so edit them here rather than in Play Console. Everything under Store settings and the Data safety form has to be entered in Play Console by hand; Google's API does not cover it.

## Text

The words live in `text/`, one file per field, so there is one copy and the workflow can send it to Play:

| Field | Limit | File |
|---|---|---|
| App name | 30 | `text/title.txt` |
| Short description | 80 | `text/short-description.txt` |
| Full description | 4,000 | `text/full-description.txt` |

## Images

| Asset | Play's requirement | File |
|---|---|---|
| App icon | 512 × 512 PNG | `public/icons/icon-512.png`, drawn by `make-icon.cjs` |
| Feature graphic | 1024 × 500 PNG or JPEG | `feature-graphic.png`, drawn by `make-feature-graphic.mjs` from `feature-graphic.html`, the title and short description in `text/` and the app's own clock at 6:41:20 pm. The listing workflow draws it before every send, so it is not kept in the repo |
| Phone screenshots | 2 to 8, 9:16, at least 1080 px on the short side | The six in `screenshots/` (1080 × 1920): Years, Days and Hours in light appearance, then the Analog and Digital displays in dark, then the settings open over the Hours tab in light, all in the default colours |

Tablet screenshots are optional. The app has a tablet layout, so they can be added by running the script at a tablet size.

## Store settings

| Field | Value |
|---|---|
| Category | Lifestyle |
| Privacy policy | https://timealive.ahordeobees.com/privacy |
| Ads | No |
| In-app purchases | No |
| Target audience | 13–15, 16–17 and 18+. The app is safe for children but not designed for them, and ticking any group under 13 would put it under Play's Families Policy |
| Tags | Clock and Calendar, if Play's fixed list offers them (chosen in Play Console under Grow users → Store presence → Store settings; the workflow cannot set tags) |
| Contact email | support@ahordeobees.com, set in Play Console. Play shows it publicly on the listing. |

## Data safety form

- Does the app collect or share any of the required user data types? **No.**
- The birthday is stored only on the device and is never transmitted, so it does not count as collected.
- No data is shared with third parties. The app makes no requests to any other site.

## Decided for later

- **Money:** a tip jar through Google Play's billing, unlocking nothing; no outside donation links and no paid extras. See "Planned" in the top-level README. When it is built, In-app purchases above becomes Yes.
