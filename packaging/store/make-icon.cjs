// Draws the app icon and writes every size the site and the store need.
//   node packaging/store/make-icon.cjs
// Needs Playwright, as make-assets.cjs does. The Android package's own launcher icon is made by
// Bubblewrap from the live icon-512.png and icon-maskable-512.png, so it changes with the next
// `bubblewrap update` after these are deployed.
//
// The picture is the app in nine boxes, in its default look (crossing off): three rows of three,
// read like a page. The first four have passed and are crossed off. The fifth, in the middle, is now:
// it is in the now colour and fully crossed. The last four are still ahead: empty, and faint as the
// app draws time not yet reached.
//   - A box is drawn the way the app draws one: a rounded outline with nothing inside it, and for a
//     unit that has passed an X of two round-ended strokes. The lines are much heavier than the
//     app's, which are hairlines at this size, so the icon still reads on a home screen.
//   - The outline is laid on the inside of the box's edge, so every box is exactly BOX of its cell
//     whatever the line's weight.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', 'public', 'icons');
const BG = '#171717', INK = '#E9E9E9', NOW = '#FF413C';
const N = 3, SIZE = 340;                       // boxes a side; the grid's width on a 512 canvas
const BOX = 0.74;                              // a box's share of its cell
const CORNER = 0.19, LINE = 0.13;              // a box's corner radius and the weight of its outline, as shares of the box
const ARM = 0.2, STROKE = 0.2;                 // the X: how far each stroke runs from the centre, and its weight, as shares of the box
const AHEAD = 0.42;                            // how strongly a box still ahead is drawn, as in the app

function glyph() {
  const cell = SIZE / N, s = cell * BOX, h = s / 2, lw = s * LINE, r = s * CORNER, q = s * ARM, first = 256 - SIZE / 2 + cell / 2;
  const f = v => v.toFixed(2);
  let out = '';
  for (let i = 0; i < N * N; i++) {
    const x = first + (i % N) * cell, y = first + Math.floor(i / N) * cell, now = i === (N * N - 1) / 2, passed = i < (N * N - 1) / 2;
    const col = now ? NOW : INK;
    out += `<rect x="${f(x - h + lw / 2)}" y="${f(y - h + lw / 2)}" width="${f(s - lw)}" height="${f(s - lw)}" rx="${f(r - lw / 2)}" fill="none" stroke="${col}" stroke-width="${f(lw)}"${now || passed ? '' : ` opacity="${AHEAD}"`}/>`;
    if (now || passed) out += `<path d="M${f(x - q)},${f(y - q)}L${f(x + q)},${f(y + q)}M${f(x - q)},${f(y + q)}L${f(x + q)},${f(y - q)}" fill="none" stroke="${col}" stroke-width="${f(s * STROKE)}" stroke-linecap="round"/>`;
  }
  return out;
}
// rounded: the icon carries its own rounded corners; otherwise the background runs edge to edge and
// the launcher cuts its own shape, so the picture is scaled to stay inside the part every shape keeps
function svg(rounded, scale) {
  const bg = rounded ? `<rect width="512" height="512" rx="112" fill="${BG}"/>` : `<rect width="512" height="512" fill="${BG}"/>`;
  const body = scale === 1 ? glyph() : `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${glyph()}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${body}</svg>\n`;
}
(async () => {
  fs.writeFileSync(path.join(OUT, 'icon.svg'), svg(true, 1));
  const browser = await chromium.launch();
  const shot = async (name, size, markup) => {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`);
    await page.screenshot({ path: path.join(OUT, name), omitBackground: true });
    await page.close();
  };
  await shot('icon-512.png', 512, svg(true, 1));
  await shot('icon-192.png', 192, svg(true, 1));
  await shot('icon-maskable-512.png', 512, svg(false, 0.78));
  await shot('apple-touch-icon.png', 180, svg(false, 0.9));
  await browser.close();
  console.log('Wrote icon.svg and four PNGs to public/icons.');
})();
