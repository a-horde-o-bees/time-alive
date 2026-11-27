// Writes the widget's hourglass: sixty still pictures, one for each second of a minute, and the widget
// layouts that show them one a second. Everything is written three times, once for each box style a
// widget can have (the app's Shapes setting): cross, draining and filling.
//   node packaging/android-twa/widget/make-sand.cjs
// A widget cannot animate, but the home screen will step through a fixed set of pictures by itself, so
// the sand is shipped as pictures. They are taken from the app's own sand (the SAND table in
// public/index.html) and drawn by the app's own rules for the glass (drawHourglass), so rerun this if
// either changes. In each picture the square for that second is shown where it comes to rest.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..', '..'), res = path.join(__dirname, 'src', 'main', 'res');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const from = html.indexOf('  const SHW = 4'), sand = html.indexOf('const SAND = (() => {'), to = html.indexOf('\n  })();', sand) + 8;
const { SAND, SHW, SROWS } = new Function(html.slice(from, to) + '; return { SAND, SHW, SROWS };')();

// The picture is 1000 units square and the circle in it has ClockRenderer.radius(1000); the glass takes
// GLASS_ROOM of that, as in the app.
const C = 500, D = 500 - 1000 * 0.012, ROOM = D * 0.585;
const BOXK = 0.8, NECKK = 0.6, CLEARK = 2 * (1 - BOXK), CORNERK = 0.15, edgeK = (1 - BOXK) / 2;
const wallK = SHW + BOXK / 2 + CLEARK, endK = NECKK / 2 + SROWS - edgeK + CLEARK;
const waistK = BOXK / 2 - (NECKK / 2 + edgeK) - 2 * CORNERK + (CLEARK + CORNERK) * Math.SQRT2;
const cs = ROOM / Math.hypot(wallK, endK), s = cs * BOXK, corner = cs * CORNERK, neck = cs * NECKK, line = cs * 0.075;
const n = v => +v.toFixed(1);
const top = (r, c) => [C + c * cs, C - (neck / 2 + (r + 0.5) * cs)], bottom = (r, c) => [C + c * cs, C + (neck / 2 + (r + 0.5) * cs)];
// a rounded square centred on (x, y), w across
const square = ([x, y], w, r) => `M${n(x - w / 2 + r)},${n(y - w / 2)}h${n(w - 2 * r)}a${n(r)},${n(r)} 0 0 1 ${n(r)},${n(r)}v${n(w - 2 * r)}a${n(r)},${n(r)} 0 0 1 ${n(-r)},${n(r)}h${n(2 * r - w)}a${n(r)},${n(r)} 0 0 1 ${n(-r)},${n(-r)}v${n(2 * r - w)}a${n(r)},${n(r)} 0 0 1 ${n(r)},${n(-r)}z`;
const full = p => square(p, s + line, corner + line / 2), hollow = p => square(p, s, corner);
// The X drawn across a box as it passes (drawX in the app): one stroke, then the other, both from the
// side time comes from. f is how much is drawn.
const cross = ([x, y], w, f = 1) => {
  const q = w / 4, p1 = Math.min(1, f * 2), p2 = Math.max(0, f * 2 - 1);
  return `M${n(x - q)},${n(y - q)}L${n(x - q + 2 * q * p1)},${n(y - q + 2 * q * p1)}` + (p2 > 0 ? `M${n(x - q)},${n(y + q)}L${n(x - q + 2 * q * p2)},${n(y + q - 2 * q * p2)}` : '');
};
const CROSS_LINE = 0.2125;                                // the X's thickness as a share of its box
const STYLES = ['cross', 'draining', 'filling'];          // ClockRenderer.STYLES, in the same order
const dim = 'android:strokeAlpha="0.42" ';                // an empty box that is not the current one

const xs = wallK * cs, yt = endK * cs, xw = waistK * cs, ys = xs - xw, bend = (CLEARK + CORNERK) * cs;
const pts = [[-xs, -yt], [xs, -yt], [xs, -ys], [xw, 0], [xs, ys], [xs, yt], [-xs, yt], [-xs, ys], [-xw, 0], [-xs, -ys]];
let glass = '';
pts.forEach((b, i) => {
  const a = pts[(i + 9) % 10], e = pts[(i + 1) % 10];
  let ux = a[0] - b[0], uy = a[1] - b[1], vx = e[0] - b[0], vy = e[1] - b[1];
  const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); ux /= lu; uy /= lu; vx /= lv; vy /= lv;
  const phi = Math.acos(ux * vx + uy * vy), t = Math.min(bend / Math.tan(phi / 2), lu / 2, lv / 2), r = t * Math.tan(phi / 2);
  const sweep = (b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0]) > 0 ? 1 : 0;
  glass += `${i ? 'L' : 'M'}${n(C + b[0] + ux * t)},${n(C + b[1] + uy * t)}A${n(r)},${n(r)} 0 0 ${sweep} ${n(C + b[0] + vx * t)},${n(C + b[1] + vy * t)}`;
});
glass += 'z';

// The Hourglass widget's crossing-off look is drawn by a font instead of these pictures, and the font
// is built from the same sand: make-rings-font.py runs this file with --geometry and reads the numbers.
if (process.argv.includes('--geometry')) {
  const outline = [];                                     // the glass as a closed run of points, each bend sampled along its arc
  pts.forEach((b, i) => {
    const a = pts[(i + 9) % 10], e = pts[(i + 1) % 10];
    let ux = a[0] - b[0], uy = a[1] - b[1], vx = e[0] - b[0], vy = e[1] - b[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); ux /= lu; uy /= lu; vx /= lv; vy /= lv;
    const phi = Math.acos(ux * vx + uy * vy), t = Math.min(bend / Math.tan(phi / 2), lu / 2, lv / 2), r = t * Math.tan(phi / 2);
    const bx = ux + vx, by = uy + vy, bl = Math.hypot(bx, by), dist = r / Math.sin(phi / 2), cx = b[0] + bx / bl * dist, cy = b[1] + by / bl * dist;
    const a0 = Math.atan2(b[1] + uy * t - cy, b[0] + ux * t - cx);
    let da = Math.atan2(b[1] + vy * t - cy, b[0] + vx * t - cx) - a0;
    while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 6; k++) outline.push([C + cx + r * Math.cos(a0 + da * k / 6), C + cy + r * Math.sin(a0 + da * k / 6)]);
  });
  const seconds = SAND.seconds.map((sec, k) => ({
    above: sec.start.filter(q => q.id !== sec.dropId).map(q => top(q.r, q.c)),
    fallen: SAND.drops.slice(0, k).map(d => bottom(...d.rest)),
    now: bottom(...SAND.drops[k].rest),
  }));
  process.stdout.write(JSON.stringify({ s, corner, line, glass: outline, glassWidth: 1000 / 320 * 1.25, seconds }));
  return;                                                 // not process.exit, which can cut a long answer short
}

fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
for (const f of fs.readdirSync(path.join(res, 'drawable'))) if (/^widget_(sand|minute)_/.test(f)) fs.unlinkSync(path.join(res, 'drawable', f));
for (let k = 0; k < 60; k++) {
  const sec = SAND.seconds[k];
  const above = sec.start.filter(q => q.id !== sec.dropId).map(q => top(q.r, q.c));
  const fallen = SAND.drops.slice(0, k).map(d => bottom(...d.rest));
  const now = bottom(...SAND.drops[k].rest);
  // Each picture is drawn in one flat colour and tinted by the widget, so a widget can have a colour of
  // its own: one set for everything in ink, one for the square in the now colour.
  const part = (d, attrs) => d ? `    <path android:pathData="${d}" ${attrs} />\n` : '';
  const fill = pts => part(pts.map(full).join(''), `android:fillColor="#FFFFFF"`);
  const empty = (pts, faint) => part(pts.map(hollow).join(''), `android:strokeColor="#FFFFFF" ${faint ? dim : ''}android:strokeWidth="${n(line)}"`);
  const crossed = pts => empty(pts, false) + part(pts.map(q => cross(q, s)).join(''), `android:strokeColor="#FFFFFF" android:strokeWidth="${n(s * CROSS_LINE)}" android:strokeLineCap="round"`);
  const vector = (name, what, body) => fs.writeFileSync(path.join(res, 'drawable', `${name}_${String(k).padStart(2, '0')}.xml`),
    `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs: ${what} at second ${k}. -->\n` +
    `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="200dp" android:height="200dp" android:viewportWidth="1000" android:viewportHeight="1000">\n` + body + `</vector>\n`);
  const glassPath = part(glass, `android:strokeColor="#FFFFFF" android:strokeWidth="${n(1000 / 320 * 1.25)}" android:strokeLineJoin="round"`);
  // sand still to fall, then sand fallen: empty and crossed off, full and emptied, or empty and filled
  vector('widget_sand_ink_cross', 'the glass and its sand, crossed off', glassPath + empty(above, true) + crossed(fallen));
  vector('widget_sand_ink_draining', 'the glass and its sand, draining', glassPath + fill(above) + empty(fallen, true));
  vector('widget_sand_ink_filling', 'the glass and its sand, filling', glassPath + empty(above, true) + fill(fallen));
  // this second's square, where it comes to rest: a full square, or for cross an empty one with its X
  vector('widget_sand_now_box', "this second's square", fill([now]));
  vector('widget_sand_now_cross', "this second's square, crossed off", crossed([now]));
}
const sandFlipper = (kind, style) => `        <ViewFlipper android:id="@+id/widget_sand_${kind}" android:layout_width="match_parent" android:layout_height="match_parent"
            android:autoStart="true" android:flipInterval="1000" android:visibility="gone">
${Array.from({ length: 60 }, (_, k) => `            <ImageView android:id="@+id/widget_sand_${kind}_${String(k).padStart(2, '0')}" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitCenter" android:src="@drawable/widget_sand_${kind}_${style}_${String(k).padStart(2, '0')}" android:importantForAccessibility="no" />`).join('\n')}
        </ViewFlipper>`;

// The current minute's box, as it passes. The rings are redrawn only once a minute, so this box is not in
// that picture: it is shown by a second set of still pictures, MINUTE_STEPS of them, one every
// 60 / MINUTE_STEPS seconds. Each picture draws the box at the top of the minutes ring; the widget turns
// the whole picture to the right minute by setting its level (a <rotate> drawable turns by its level).
// The ring sits at a different radius on the hourglass display than on the two clock displays.
const MINUTE_STEPS = 12;
const TAU = Math.PI * 2, K24 = TAU / 24 * 0.7, K60 = TAU / 60 * 0.76, HOUR_CELL = 0.76;
const gp = D * 0.052, rh = (D - gp) / (1 + HOUR_CELL * K24 / 2), sh = HOUR_CELL * K24 * rh;
const minuteRing = {
  glass: (() => { const r1 = rh - sh / 2 - gp, r2 = D * 0.585, rm = (r1 + r2) / 2; return { rm, sm: Math.min(K60 * rm, r1 - r2 - 2 * gp) }; })(),
  clock: (() => { const g = D * 0.062, rm = (rh - sh / 2 - g) / (1 + K60 / 2); return { rm, sm: K60 * rm }; })(),
};
for (const [kind, { rm, sm }] of Object.entries(minuteRing)) {
  const h = sm / 2, rc = sm * 0.1875, lw = Math.max(1000 / 320, sm * 0.09375), x = C, y = C - rm;
  const outline = square([x, y], sm, rc);
  for (let k = 0; k < MINUTE_STEPS; k++) {
    const f = (k + 0.5) / MINUTE_STEPS;                    // how much of the minute has gone, at the middle of this step
    // draining: what is left is the side time has not reached. filling: what is filled is the side it has.
    const rect = (x0, x1) => `M${n(x0)},${n(y - h)}H${n(x1)}V${n(y + h)}H${n(x0)}z`;
    const inside = d => `    <group>\n        <clip-path android:pathData="${outline}" />\n        <path android:pathData="${d}" android:fillColor="#FFFFFF" />\n    </group>\n`;
    const body = {
      cross: `    <path android:pathData="${cross([x, y], sm, f)}" android:strokeColor="#FFFFFF" android:strokeWidth="${n(sm * CROSS_LINE)}" android:strokeLineCap="round" />\n`,
      draining: inside(rect(x - h + f * sm, x + h)),
      filling: inside(rect(x - h, x - h + f * sm)),
    };
    for (const style of STYLES) {
      const name = `widget_minute_${kind}_${style}_${String(k).padStart(2, '0')}`;
      fs.writeFileSync(path.join(res, 'drawable', `${name}.xml`),
        `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs: the current minute's box, ${style}, ${Math.round(f * 100)}% gone. -->\n` +
        `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="200dp" android:height="200dp" android:viewportWidth="1000" android:viewportHeight="1000">\n` + body[style] +
        `    <path android:pathData="${outline}" android:strokeColor="#FFFFFF" android:strokeWidth="${n(lw)}" android:strokeLineJoin="round" />\n</vector>\n`);
      fs.writeFileSync(path.join(res, 'drawable', `${name}_turn.xml`),
        `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs. Its level, 0 to 10000, is how far round the ring it is turned. -->\n` +
        `<rotate xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@drawable/${name}"\n    android:fromDegrees="0" android:toDegrees="360" android:pivotX="50%" android:pivotY="50%" />\n`);
    }
  }
}
const minuteFlipper = (kind, style) => `    <ViewFlipper android:id="@+id/widget_minute_${kind}" android:layout_width="match_parent" android:layout_height="match_parent"
        android:autoStart="true" android:flipInterval="${60000 / MINUTE_STEPS}" android:visibility="gone">
${Array.from({ length: MINUTE_STEPS }, (_, k) => `        <ImageView android:id="@+id/widget_minute_${kind}_${String(k).padStart(2, '0')}" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitCenter" android:src="@drawable/widget_minute_${kind}_${style}_${String(k).padStart(2, '0')}_turn" android:importantForAccessibility="no" />`).join('\n')}
    </ViewFlipper>`;

for (const f of fs.readdirSync(path.join(res, 'layout'))) if (/^widget_time_circle(_(cross|draining|filling))?\.xml$/.test(f)) fs.unlinkSync(path.join(res, 'layout', f));
// One layout for each box style, the same but for the pictures it shows. TimeCircleWidget picks the layout.
for (const style of STYLES) fs.writeFileSync(path.join(res, 'layout', `widget_time_circle_${style}.xml`), `<?xml version="1.0" encoding="utf-8"?>
<!-- Made by make-sand.cjs, for widgets whose boxes are ${style}. The rings are one picture, redrawn by TimeCircleWidget. Over it sit the
     things the home screen keeps moving by itself: the current minute's box, twelve pictures shown one
     every five seconds; the sand, sixty pictures shown one a second; and the digital time. Only those
     that belong to the widget's display are made visible. The pictures and the background are drawn in
     white and tinted to the widget's colours. -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root" android:layout_width="match_parent" android:layout_height="match_parent">
    <ImageView android:id="@+id/widget_bg" android:layout_width="match_parent" android:layout_height="match_parent"
        android:scaleType="fitXY" android:src="@drawable/widget_bg" android:importantForAccessibility="no" />
    <FrameLayout android:layout_width="match_parent" android:layout_height="match_parent" android:padding="@dimen/widget_padding">
        <ImageView android:id="@+id/widget_rings" android:layout_width="match_parent" android:layout_height="match_parent"
            android:scaleType="fitCenter" android:contentDescription="@string/widget_time_circle" />
${minuteFlipper('glass', style)}
${minuteFlipper('clock', style)}
${sandFlipper('ink', style)}
${sandFlipper('now', style === 'cross' ? 'cross' : 'box')}
        <!-- Each is centred by itself; TimeCircleWidget pads them into place, the digits dead centre and
             AM or PM beneath. -->
        <TextClock android:id="@+id/widget_digits" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:layout_gravity="center" android:format12Hour="h:mm" android:format24Hour="HH:mm"
            android:fontFamily="@font/widget_digits" android:includeFontPadding="false"
            android:textColor="@color/widget_ink" android:visibility="gone" />
        <TextClock android:id="@+id/widget_ampm" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:layout_gravity="center" android:format12Hour="a" android:format24Hour="a"
            android:fontFamily="@font/widget_digits" android:includeFontPadding="false"
            android:textColor="@color/widget_muted" android:visibility="gone" />
    </FrameLayout>
</FrameLayout>
`);
console.log('Wrote the sand, the minute box and a widget layout for each of ' + STYLES.join(', ') + '.');
