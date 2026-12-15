// What the browser tests share: public/ served over HTTP as Cloudflare serves it, and a headless Chrome page with the
// clock, time zone and language fixed, so what the app shows can be worked out in advance.
//
// Chrome is the one already on the machine: Playwright's own copy where one is installed (PLAYWRIGHT_BROWSERS_PATH),
// otherwise the installed Google Chrome, which GitHub's runners have. playwright-core never downloads a browser.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

// public/ as Cloudflare's assets serve it: / is index.html, /privacy is privacy.html, anything else missing is 404.html
export function serve() {
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const tries = p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html'];
    for (const t of tries) {
      const file = path.join(PUBLIC, path.normalize(t));
      if (file.startsWith(PUBLIC) && fs.existsSync(file) && fs.statSync(file).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        return res.end(fs.readFileSync(file));
      }
    }
    res.writeHead(404, { 'content-type': TYPES['.html'] });
    res.end(fs.readFileSync(path.join(PUBLIC, '404.html')));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}/`,
    close: () => new Promise(r => server.close(r)),
  })));
}

export async function launch() {
  try { return await chromium.launch(); }
  catch (e) {
    if (!/Executable doesn't exist/i.test(e.message)) throw e;
    return chromium.launch({ channel: 'chrome' });
  }
}

// A page in a fresh profile: English (US), UTC, a phone-sized window, the clock stopped at `now` (a Date), and no
// service worker, so every load reads the files as they are. Errors in the page fail the test that made it.
export async function openPage(browser, url, { now } = {}) {
  const context = await browser.newContext({
    locale: 'en-US', timezoneId: 'UTC', viewport: { width: 400, height: 800 }, serviceWorkers: 'block',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  if (now) await page.clock.setFixedTime(now);
  await page.goto(url);
  return { page, context, errors };
}
