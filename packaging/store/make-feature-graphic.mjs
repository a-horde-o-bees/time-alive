// Draws feature-graphic.png, the banner at the top of the Play listing: feature-graphic.html with the title and short
// description from text/. The Play listing workflow draws it before every send, so the banner always says what the
// listing's text says; nothing else keeps a copy of either. To see it:   node packaging/store/make-feature-graphic.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from '../../test/browser.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));

export async function makeFeatureGraphic(out = path.join(DIR, 'feature-graphic.png')) {
  const text = name => fs.readFileSync(path.join(DIR, 'text', name), 'utf8').trim();
  const [title, tagline] = [text('title.txt'), text('short-description.txt')];
  const browser = await launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 });
    const banner = await ctx.newPage();
    await banner.goto(pathToFileURL(path.join(DIR, 'feature-graphic.html')).href);
    await banner.evaluate(([title, tagline]) => {
      document.querySelector('h1').textContent = title;
      document.querySelector('p').textContent = tagline;
    }, [title, tagline]);
    await banner.evaluate(() => document.fonts.ready);
    await banner.screenshot({ path: out });
    // what the banner shows, and whether the text fits in its height
    const shown = await banner.evaluate(() => { const t = document.querySelector('.text');
      return { title: t.querySelector('h1').textContent, tagline: t.querySelector('p').textContent, fits: t.scrollHeight <= t.clientHeight }; });
    await ctx.close();
    return shown;
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { title, tagline } = await makeFeatureGraphic();
  console.log(`Wrote feature-graphic.png: "${title}", "${tagline}".`);
}
