// Regenerates the Play Store images from the app as it is now.
//   1. In the repo root, start the app:   npm run dev
//   2. In another terminal:               node packaging/store/make-assets.cjs
// Needs Playwright (npm i -D playwright, then npx playwright install chromium).
// The screenshots use a made-up birthday and a fixed moment, so they come out the same every time.
const { chromium } = require('playwright');
const path = require('path');
const APP = process.env.APP_URL || 'http://localhost:8787/';
const OUT = path.join(__dirname, 'screenshots');
const NOW = [2026, 10, 24, 18, 41, 20];                    // 24 November 2026, 6:41:20 pm
const BIRTHDAY = '1968-06-12';
// name, tab to show (0 Years … 4 Seconds), appearance, extra saved settings, open the settings menu?
// Play shows them in name order and takes 2 to 8.
const SHOTS = [
  ['1-years', 0, 'light', {}],
  ['2-days', 1, 'light', {}],
  ['3-hours', 2, 'light', {}],
  ['4-analog', 3, 'light', { face: 'analog' }],
  ['5-digital', 4, 'light', { face: 'digital' }],
  ['6-dark', 4, 'dark', {}],
  ['7-settings', 2, 'light', { baseColor: '#000000', accentColor: '#00ff00' }, true],
];
(async () => {
  const browser = await chromium.launch();
  for (const [name, tab, scheme, extra, menu] of SHOTS) {
    // 405 × 720 at this scale gives exactly 1080 × 1920, the 9:16 size Play asks for
    const ctx = await browser.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 1080 / 405, isMobile: true, hasTouch: true, colorScheme: scheme });
    const page = await ctx.newPage();
    await page.addInitScript(([now, settings]) => {
      const Real = Date, base = +new Real(...now), t0 = Real.now();
      class Fake extends Real { constructor(...a) { if (a.length) super(...a); else super(base + (Real.now() - t0)); } static now() { return base + (Real.now() - t0); } }
      window.Date = Fake;
      localStorage.setItem('time-lived-v1', JSON.stringify(settings));
    }, [NOW, { bday: BIRTHDAY, ...extra }]);
    await page.goto(APP, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    if (tab) await page.locator('#tabs button').nth(tab).click();
    if (menu) await page.locator('#menuBtn').click();
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    await ctx.close();
  }
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('file://' + path.join(__dirname, 'feature-graphic.html'));
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(__dirname, 'feature-graphic.png') });
  await browser.close();
  console.log('Wrote', SHOTS.length, 'screenshots and the feature graphic.');
})();
