// Draws the app icon and writes every size the site and the store need.
//   node packaging/store/make-icon.cjs
// Needs Playwright, as make-assets.cjs does. The Android package's own launcher icon is made by
// Bubblewrap from the live icon-512.png and icon-maskable-512.png, so it changes with the next
// `bubblewrap update` after these are deployed.
//
// The picture is the app's hourglass on a 5 by 9 grid of blocks: a V of sand above with the block
// that is about to fall in the now colour, and the heap below. The glass slopes in at 45 degrees.
// Its inside bends at the corners and shoulders share the blocks' corner radius; the waist is a
// wider curve, rounded just enough to let one block through.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', 'public', 'icons');
const BG = '#13152A', INK = '#E6E8F5', NOW = '#FF5470';
const COLS = 5, ROWS = 9, STRAIGHT = 2;        // rows of straight wall at each end before the glass slopes in
const HEIGHT = 392, LINE = 13, GAP = 0.2;      // overall height on a 512 canvas; wall thickness; gap as a share of a block
// [row, column, is it the falling block]
const BLOCKS = [
  [1, 0], [1, 4], [2, 1], [2, 3], [3, 2, true],
  [6, 2], [7, 1], [7, 2], [7, 3], [8, 0], [8, 1], [8, 2], [8, 3], [8, 4],
];

function glyph() {
  const p = (HEIGHT - 2 * LINE) / (ROWS + GAP * 0.9), g = p * GAP / (1 + GAP), s = p - g, r = s * 0.22, c = 256;
  const y = i => c + (i - (ROWS - 1) / 2) * p, x = j => c + (j - (COLS - 1) / 2) * p;
  const top = y(0) - s / 2 - g - LINE / 2, bot = y(ROWS - 1) + s / 2 + g + LINE / 2;
  const W = COLS * p / 2 + g / 2 + LINE / 2, yS = y(STRAIGHT - 1) + s / 2 + g / 2;
  // The walls slope at 45 degrees, so they would meet this far from the centre line if the waist were a point
  const n = W - (c - yS);
  const pts = [[c - W, top], [c + W, top], [c + W, yS], [c + n, c], [c + W, 2 * c - yS], [c + W, bot], [c - W, bot], [c - W, 2 * c - yS], [c - n, c], [c - W, yS]];
  // The waist is opened by rounding it, not by moving the walls: a curve between two walls at right
  // angles stands 0.414 of its radius clear of where they would meet. The radius is the one that leaves
  // room for a block with half a gap each side.
  const R = r + LINE / 2, Rw = (s / 2 + g / 2 + LINE / 2 - n) / (Math.SQRT2 - 1);
  let d = '';
  pts.forEach((b, i) => {
    const R0 = i === 3 || i === 8 ? Rw : R;
    const a = pts[(i + pts.length - 1) % pts.length], e = pts[(i + 1) % pts.length];
    let ux = a[0] - b[0], uy = a[1] - b[1], vx = e[0] - b[0], vy = e[1] - b[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); ux /= lu; uy /= lu; vx /= lv; vy /= lv;
    const phi = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
    const t = Math.min(R0 / Math.tan(phi / 2), lu / 2, lv / 2), rr = t * Math.tan(phi / 2);
    const sweep = (b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0]) > 0 ? 1 : 0;
    d += `${i ? 'L' : 'M'}${(b[0] + ux * t).toFixed(2)},${(b[1] + uy * t).toFixed(2)} A${rr.toFixed(2)},${rr.toFixed(2)} 0 0 ${sweep} ${(b[0] + vx * t).toFixed(2)},${(b[1] + vy * t).toFixed(2)} `;
  });
  let out = `<path d="${d}Z" fill="none" stroke="${INK}" stroke-width="${LINE}"/>`;
  for (const [ri, ci, now] of BLOCKS)
    out += `<rect x="${(x(ci) - s / 2).toFixed(1)}" y="${(y(ri) - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="${r.toFixed(1)}" fill="${now ? NOW : INK}"/>`;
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
