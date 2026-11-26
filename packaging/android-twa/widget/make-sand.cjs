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
  const part = (d, attrs) => d ? `    <path android:pathData="${d}" ${attrs} />\n` : '';
  fs.writeFileSync(path.join(res, 'drawable', `widget_sand_${String(k).padStart(2, '0')}.xml`),
    `<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by make-sand.cjs: the hourglass at second ${k}. -->\n` +
    `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="200dp" android:height="200dp" android:viewportWidth="1000" android:viewportHeight="1000">\n` +
    part(glass, `android:strokeColor="@color/widget_ink" android:strokeWidth="${n(1000 / 320 * 1.25)}" android:strokeLineJoin="round"`) +
    part(above, `android:fillColor="@color/widget_ink"`) +
    part(fallen, `android:strokeColor="@color/widget_ink" android:strokeAlpha="0.42" android:strokeWidth="${n(line)}"`) +
    part(now, `android:fillColor="@color/widget_now"`) + `</vector>\n`);
}
const frames = Array.from({ length: 60 }, (_, k) =>
  `        <ImageView android:layout_width="match_parent" android:layout_height="match_parent" android:scaleType="fitCenter" android:src="@drawable/widget_sand_${String(k).padStart(2, '0')}" android:importantForAccessibility="no" />`).join('\n');
fs.writeFileSync(path.join(res, 'layout', 'widget_time_circle.xml'), `<?xml version="1.0" encoding="utf-8"?>
<!-- Made by make-sand.cjs. The rings are one picture, redrawn by TimeCircleWidget. Over it sit the two
     things the home screen keeps moving by itself: the sand, sixty pictures shown one a second, and the
     digital time. Only the one that belongs to the chosen display is made visible. -->
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root" android:layout_width="match_parent" android:layout_height="match_parent"
    android:background="@drawable/widget_bg" android:padding="@dimen/widget_padding">
    <ImageView android:id="@+id/widget_rings" android:layout_width="match_parent" android:layout_height="match_parent"
        android:scaleType="fitCenter" android:contentDescription="@string/widget_time_circle" />
    <ViewFlipper android:id="@+id/widget_sand" android:layout_width="match_parent" android:layout_height="match_parent"
        android:autoStart="true" android:flipInterval="1000" android:visibility="gone">
${frames}
    </ViewFlipper>
    <LinearLayout android:id="@+id/widget_digital" android:layout_width="wrap_content" android:layout_height="wrap_content"
        android:layout_gravity="center" android:gravity="center_horizontal" android:orientation="vertical" android:visibility="gone">
        <TextClock android:id="@+id/widget_digits" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:format12Hour="h:mm" android:format24Hour="HH:mm" android:fontFamily="@font/bricolage_medium"
            android:includeFontPadding="false" android:textColor="@color/widget_ink" />
        <TextClock android:id="@+id/widget_ampm" android:layout_width="wrap_content" android:layout_height="wrap_content"
            android:format12Hour="a" android:format24Hour="a" android:fontFamily="@font/bricolage_medium"
            android:includeFontPadding="false" android:textColor="@color/widget_muted" />
    </LinearLayout>
</FrameLayout>
`);
console.log('Wrote 60 sand pictures and the widget layout.');
