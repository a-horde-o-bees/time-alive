# Google Play listing

Everything the Play Console asks for when creating the listing. The images are generated from the app by `make-assets.cjs`, so rerun it whenever the app's look changes.

## Text

| Field | Limit | Text |
|---|---|---|
| App name | 30 | Time Alive |
| Short description | 80 | See the time you've been alive, from years down to the current second. |

**Full description** (limit 4,000):

> Time Alive turns your lifetime into something you can see.
>
> Enter your birthday and watch your time as boxes: one for every year of a hundred-year life, with the years behind you set apart from the years ahead. Step in and the current year opens into its days, with this month laid out as a calendar. Step in again and today becomes a clock of rings: 24 hours around the outside, this hour's minutes inside them, and this minute's seconds falling as sand through an hourglass.
>
> A running count at the top shows your exact time lived in whichever unit you are looking at, from years down to seconds.
>
> • Swipe or tap to move between years, days, hours, minutes and seconds
> • Choose whether time drains away, fills up or is crossed off
> • See today as an hourglass, an analog clock or a digital clock
> • Light and dark appearance, and your own colours
> • Works offline once opened
> • A motion setting for anyone who prefers things still
>
> Nothing about you leaves your device. There are no accounts, no ads and no tracking. Your birthday is stored only on your phone.

## Images

| Asset | Play's requirement | File |
|---|---|---|
| App icon | 512 × 512 PNG | `public/icons/icon-512.png` |
| Feature graphic | 1024 × 500 PNG or JPEG | `feature-graphic.png` |
| Phone screenshots | 2 to 8, 9:16, at least 1080 px on the short side | `screenshots/1-years.png` to `6-colours.png` (1080 × 1920) |

Tablet screenshots are optional. The app has a tablet layout, so they can be added by running the script at a tablet size.

## Store settings

| Field | Value |
|---|---|
| Category | Lifestyle |
| Privacy policy | https://time-alive.a-horde-o-bees.workers.dev/privacy |
| Ads | No |
| In-app purchases | No |
| Target audience | All ages; the app collects nothing |
| Contact email | Yours to choose. Play shows it publicly on the listing. |

## Data safety form

- Does the app collect or share any of the required user data types? **No.**
- The birthday is stored only on the device and is never transmitted, so it does not count as collected.
- No data is shared with third parties. The app makes no requests to any other site.

## Still to decide

- The contact email shown on the listing.
- Whether to accept donations. A link from inside a Play app to an outside donation page may fall foul of Play's payments policy, so check that policy before adding one.
