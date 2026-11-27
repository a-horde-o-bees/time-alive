// Draws the app icon and writes every size the site and the store need.
//   node packaging/store/make-icon.cjs
// Needs Playwright, as make-assets.cjs does. The Android package's own launcher icon is made by
// Bubblewrap from the live icon-512.png and icon-maskable-512.png, so it changes with the next
// `bubblewrap update` after these are deployed.
//
// The picture is the app's hourglass, drawn by the same rules as drawHourglass in public/index.html,
// five blocks across instead of nine: a V of sand above with the block at the neck in the now colour,
// and the heap below.
//   - Each bulb's rows start at the waist: one cell, then three, then five, so the sand steps out
//     one cell per row and the glass can slope at exactly 45 degrees beside it.
//   - The glass keeps one clearance from the sand everywhere, along its straight walls, its flat ends
//     and its slopes: twice the gap between two blocks. That also sets the width of the waist.
//     Nothing is tuned by eye. (The app, with its hairline glass, leaves a little more.) The
//     glass bends round a block about the centre of that block's own rounded corner.
//   - The two bulbs are NECK of a cell apart.
// The app draws the glass as a hairline. Here it is a thick line, laid on the outside of that
// hairline, so the inside edge of the glass is where the app's line would be.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', 'public', 'icons');
const BG = '#171717', INK = '#E9E9E9', NOW = '#FF413C';
const HALF = 2, ROWS = 4;                      // cells either side of the centre column; rows in each bulb
const BOX = 0.8, NECK = 0.6, CORNER = 0.15;    // a block's share of its cell; the bulbs' distance apart; a block's corner radius, in cells
const CLEAR = 2 * (1 - BOX);                   // from a block's edge to the inside of the glass, in cells
const HEIGHT = 392, LINE = 13;                 // overall height on a 512 canvas; thickness of the glass
// [row counted from the waist, column counted from the centre]
const ABOVE = [[0, 0, true], [1, -1], [1, 1], [2, -2], [2, 2]];      // true: the block about to fall
const BELOW = [[1, 0], [2, -1], [2, 0], [2, 1], [3, -2], [3, -1], [3, 0], [3, 1], [3, 2]];

function glyph() {
  const edge = (1 - BOX) / 2;                  // from a cell's edge to its block's
  const end = NECK / 2 + ROWS - edge + CLEAR;  // the flat end's distance from the waist, in cells
  const cs = (HEIGHT - LINE) / (2 * end), s = cs * BOX, r = cs * CORNER, c = 256, h = LINE / 2;
  // The inside of the glass: chamber wall, flat end, and half-width at the waist. Beside a slope the
  // sand's nearest point is a block's rounded corner, so the clearance is kept from that curve, not from
  // the square corner it replaces: the slope runs CLEAR + r from the centre of the corner's curve. The
  // blocks up the slope step one cell out per row, so it is the same distance from every one of them.
  const xs = (HALF + BOX / 2 + CLEAR) * cs, yt = end * cs;
  const xw = (BOX / 2 - (NECK / 2 + edge)) * cs - 2 * r + (CLEAR * cs + r) * Math.SQRT2;
  // the thick line's centre, half a line outside it; a 45 degree wall moves out by root two of that along x
  const X = xs + h, Y = yt + h, Xw = xw + h * Math.SQRT2, Ys = X - Xw;
  const pts = [[-X, -Y], [X, -Y], [X, -Ys], [Xw, 0], [X, Ys], [X, Y], [-X, Y], [-X, Ys], [-Xw, 0], [-X, -Ys]];
  // Every bend has one radius on the inside edge: a block's own corner radius plus the clearance, so a
  // corner or shoulder curves round the block in it about the centre of that block's rounded corner.
  // The thick line's centre is half a line outside the inside edge at the corners and shoulders, where
  // the inside edge is the inside of the bend, and half a line inside it at the waist.
  const rb = r + CLEAR * cs, rc = rb + h, rsh = rc, rw = Math.max(1, rb - h);
  const radii = [rc, rc, rsh, rw, rsh, rc, rc, rsh, rw, rsh];
  let d = '';
  pts.forEach((b, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], e = pts[(i + 1) % pts.length];
    let ux = a[0] - b[0], uy = a[1] - b[1], vx = e[0] - b[0], vy = e[1] - b[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); ux /= lu; uy /= lu; vx /= lv; vy /= lv;
    const phi = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy)));
    const t = Math.min(radii[i] / Math.tan(phi / 2), lu / 2, lv / 2), rr = t * Math.tan(phi / 2);
    const sweep = (b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0]) > 0 ? 1 : 0;
    d += `${i ? 'L' : 'M'}${(c + b[0] + ux * t).toFixed(2)},${(c + b[1] + uy * t).toFixed(2)} A${rr.toFixed(2)},${rr.toFixed(2)} 0 0 ${sweep} ${(c + b[0] + vx * t).toFixed(2)},${(c + b[1] + vy * t).toFixed(2)} `;
  });
  let out = `<path d="${d}Z" fill="none" stroke="${INK}" stroke-width="${LINE}"/>`;
  const block = (row, col, up, now) => {
    const x = c + col * cs, y = c + (up ? -1 : 1) * (NECK / 2 + row + 0.5) * cs;
    out += `<rect x="${(x - s / 2).toFixed(1)}" y="${(y - s / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" rx="${r.toFixed(1)}" fill="${now ? NOW : INK}"/>`;
  };
  for (const [row, col, now] of ABOVE) block(row, col, true, now);
  for (const [row, col] of BELOW) block(row, col, false, false);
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
