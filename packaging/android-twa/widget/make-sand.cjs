// Writes the widget's hourglass: sixty still pictures, one for each second of a minute, and the widget
// layout that shows them one a second.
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

fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
for (let k = 0; k < 60; k++) {
  const sec = SAND.seconds[k];
  const above = sec.start.filter(q => q.id !== sec.dropId).map(q => full(top(q.r, q.c))).join('');
  const fallen = SAND.drops.slice(0, k).map(d => hollow(bottom(...d.rest))).join('');
  const now = full(bottom(...SAND.drops[k].rest));
  // Each picture is drawn in one flat colour and tinted by the widget, so a widget can have colours of
  // its own: one set for everything in the main colour, one for the square in the now colour.
  const part = (d, attrs) => d ? `    <path android:pathData="${d}" ${attrs} />\n` : '';
  const vector = (name, what, body) => fs.writeFileSync(path.join(res, 'drawable', `${name}_${String(k).padStart(2, '0')}.xml`),
    `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs: ${what} at second ${k}. -->\n` +
    `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="200dp" android:height="200dp" android:viewportWidth="1000" android:viewportHeight="1000">\n` + body + `</vector>\n`);
  vector('widget_sand_ink', 'the glass and its sand',
    part(glass, `android:strokeColor="#FFFFFF" android:strokeWidth="${n(1000 / 320 * 1.25)}" android:strokeLineJoin="round"`) +
    part(above, `android:fillColor="#FFFFFF"`) +
    part(fallen, `android:strokeColor="#FFFFFF" android:strokeAlpha="0.42" android:strokeWidth="${n(line)}"`));
  vector('widget_sand_now', "this second's square", part(now, `android:fillColor="#FFFFFF"`));
}
const sandFlipper = kind => `        <ViewFlipper android:id="@+id/widget_sand_${kind}" android:layout_width="match_parent" android:layout_height="match_parent"
            android:autoStart="true" android:flipInterval="1000" android:visibility="gone">
${Array.from({ length: 60 }, (_, k) => `            <ImageView android:id="@+id/widget_sand_${kind}_${String(k).padStart(2, '0')}" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitCenter" android:src="@drawable/widget_sand_${kind}_${String(k).padStart(2, '0')}" android:importantForAccessibility="no" />`).join('\n')}
        </ViewFlipper>`;

// The current minute's box, draining. The rings are redrawn only once a minute, so this box is not in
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
    const left = `M${n(x - h + f * sm)},${n(y - h)}H${n(x + h)}V${n(y + h)}H${n(x - h + f * sm)}z`;   // what is left: the side time has not reached
    const name = `widget_minute_${kind}_${String(k).padStart(2, '0')}`;
    fs.writeFileSync(path.join(res, 'drawable', `${name}.xml`),
      `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs: the current minute's box, ${Math.round(f * 100)}% gone. -->\n` +
      `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="200dp" android:height="200dp" android:viewportWidth="1000" android:viewportHeight="1000">\n` +
      `    <group>\n        <clip-path android:pathData="${outline}" />\n        <path android:pathData="${left}" android:fillColor="#FFFFFF" />\n    </group>\n` +
      `    <path android:pathData="${outline}" android:strokeColor="#FFFFFF" android:strokeWidth="${n(lw)}" android:strokeLineJoin="round" />\n</vector>\n`);
    fs.writeFileSync(path.join(res, 'drawable', `${name}_turn.xml`),
      `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs. Its level, 0 to 10000, is how far round the ring it is turned. -->\n` +
      `<rotate xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@drawable/${name}"\n    android:fromDegrees="0" android:toDegrees="360" android:pivotX="50%" android:pivotY="50%" />\n`);
  }
}
const minuteFlipper = kind => `    <ViewFlipper android:id="@+id/widget_minute_${kind}" android:layout_width="match_parent" android:layout_height="match_parent"
        android:autoStart="true" android:flipInterval="${60000 / MINUTE_STEPS}" android:visibility="gone">
${Array.from({ length: MINUTE_STEPS }, (_, k) => `        <ImageView android:id="@+id/widget_minute_${kind}_${String(k).padStart(2, '0')}" android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitCenter" android:src="@drawable/widget_minute_${kind}_${String(k).padStart(2, '0')}_turn" android:importantForAccessibility="no" />`).join('\n')}
    </ViewFlipper>`;

fs.writeFileSync(path.join(res, 'layout', 'widget_time_circle.xml'), `<?xml version="1.0" encoding="utf-8"?>
<!-- Made by make-sand.cjs. The rings are one picture, redrawn by TimeCircleWidget. Over it sit the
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
${minuteFlipper('glass')}
${minuteFlipper('clock')}
${sandFlipper('ink')}
${sandFlipper('now')}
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
console.log('Wrote 60 sand pictures, the draining minute box and the widget layout.');
