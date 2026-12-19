// Draws feature-graphic.png, the banner at the top of the Play listing: feature-graphic.html with the title and short
// description from text/, beside the app's own clock at 6:41:20 pm in dark appearance. The Play listing workflow draws
// it before every send, so the banner always says what the listing's text says and shows the clock as the app draws
// it; nothing else keeps a copy of either. To see it:   node packaging/store/make-feature-graphic.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve, launch } from '../../test/browser.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
// 24 November 2026, 6:41:20 pm, AT ms on: the hour, the minute and a square of sand in mid-fall in the now colour
const NOW = new Date('2026-11-24T18:41:20Z'), AT = 300;
const SAVED = { bday: '1968-06-12', bzone: 'UTC' };
// The picture is 680 px square, with the clock's circle 300 px from its centre, as feature-graphic.html places it
const SIZE = 680, RADIUS = 300, SCALE = 2;

export async function makeFeatureGraphic(out = path.join(DIR, 'feature-graphic.png'), at = AT) {
  const text = name => fs.readFileSync(path.join(DIR, 'text', name), 'utf8').trim();
  const [title, tagline] = [text('title.txt'), text('short-description.txt')];
  const server = await serve(), browser = await launch();
  try {
    const app = await browser.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
      colorScheme: 'dark', locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block' });
    const page = await app.newPage();
    // Every whole circle the app draws, in the canvas's pixels; the largest is the clock's frame
    await page.addInitScript(saved => {
      localStorage.setItem('time-lived-v1', JSON.stringify(saved));
      const arc = CanvasRenderingContext2D.prototype.arc;
      window.__circles = [];
      CanvasRenderingContext2D.prototype.arc = function (x, y, r, a0, a1, ...rest) {
        if (Math.abs(a1 - a0) >= Math.PI * 2 - 1e-6) {
          const m = this.getTransform();
          window.__circles.push({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, r: r * Math.hypot(m.a, m.b) });
        }
        return arc.call(this, x, y, r, a0, a1, ...rest);
      };
    }, SAVED);
    await page.clock.install({ time: new Date(+NOW - 6000) });
    await page.goto(server.url);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#tabs button').nth(2).click();                   // Hours, where the clock is the hourglass
    await page.clock.pauseAt(new Date(+NOW - 1000));
    await page.clock.runFor(900);
    await page.evaluate(() => { window.__circles = []; });
    await page.clock.runFor(100 + at);
    const picture = await page.evaluate(([size, radius, scale]) => {
      const c = window.__circles.reduce((a, b) => (b.r > a.r ? b : a));
      const cv = document.getElementById('cv'), k = radius * scale / c.r, n = size * scale;
      const pic = document.createElement('canvas'); pic.width = pic.height = n;
      const g = pic.getContext('2d');
      g.beginPath(); g.arc(n / 2, n / 2, radius * scale + 3 * k, 0, Math.PI * 2); g.clip();   // the circle and its line, nothing round it
      g.drawImage(cv, c.x - n / 2 / k, c.y - n / 2 / k, n / k, n / k, 0, 0, n, n);
      return pic.toDataURL('image/png');
    }, [SIZE, RADIUS, SCALE]);
    await app.close();

    const ctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
    const banner = await ctx.newPage();
    await banner.goto(pathToFileURL(path.join(DIR, 'feature-graphic.html')).href);
    await banner.evaluate(([title, tagline, src]) => new Promise(done => {
      document.querySelector('h1').textContent = title;
      document.querySelector('p').textContent = tagline;
      const img = document.getElementById('picture'); img.onload = done; img.src = src;
    }), [title, tagline, picture]);
    await banner.evaluate(() => document.fonts.ready);
    await banner.screenshot({ path: out });
    // what the banner shows, and whether the text fits in its height
    const shown = await banner.evaluate(() => { const t = document.querySelector('.text');
      return { title: t.querySelector('h1').textContent, tagline: t.querySelector('p').textContent, fits: t.scrollHeight <= t.clientHeight }; });
    await ctx.close();
    return shown;
  } finally {
    await browser.close();
    await server.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { title, tagline } = await makeFeatureGraphic();
  console.log(`Wrote feature-graphic.png: "${title}", "${tagline}".`);
}
